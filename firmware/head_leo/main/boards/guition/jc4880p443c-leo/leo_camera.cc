// The camera: V4L2 frames (RGB565) -> PPA (shrink and flip) -> hardware JPEG -> newest picture.
// Compiles. NOT TRIED ON THE BOARD YET.
#include "sdkconfig.h"

#include <errno.h>
#include <fcntl.h>
#include <sys/ioctl.h>
#include <sys/mman.h>
#include <unistd.h>

#include <atomic>
#include <cstring>

#include <esp_log.h>
#include <esp_timer.h>
#include <freertos/FreeRTOS.h>
#include <freertos/task.h>

#include "driver/i2c_master.h"
#include "driver/jpeg_encode.h"
#include "driver/ppa.h"
#include "esp_video_device.h"
#include "esp_video_init.h"
#include "linux/videodev2.h"

#include "board.h"
#include "leo_camera.h"
#include "system_info.h"

#define TAG "LeoCamera"

namespace {

constexpr int kWidth = 640;                     // pictures are shrunk to about this width
constexpr int kQuality = 55;                    // JPEG quality
constexpr int64_t kEveryUs = 66000;             // at most 15 pictures a second
constexpr int64_t kRestAfterUs = 2000000;       // keep the sensor on a moment after the last user
constexpr size_t kJpegMax = 160 * 1024;
constexpr int kBuffers = 2;
// Put before every question to Xiaozhi's picture model, so the chat model gets short, plain facts.
constexpr char kEyes[] =
    "You are the eyes of LEO, a small robot. Look at his camera picture and report only what helps answer this, "
    "in plain English, in at most two short sentences. If you cannot tell, say so. Question: ";
constexpr int kSettleFrames = 10;               // thrown away after waking, while brightness settles

// How the camera sits in the head. Change here if the picture is upside down or mirrored.
std::atomic<bool> s_flip{true};
std::atomic<bool> s_mirror{false};
std::atomic<bool> s_swap{false};                // true if the colours look completely wrong (byte order)

std::atomic<int> s_want{0};                     // everybody
std::atomic<int> s_want_jpeg{0};                // those who need the JPEG too
TaskHandle_t s_task = nullptr;
std::mutex s_lock;
std::shared_ptr<const Jpeg> s_latest;

// Only the camera task touches these.
int s_fd = -1;
void* s_map[kBuffers] = {};
size_t s_map_len[kBuffers] = {};
int s_in_w = 0, s_in_h = 0;                     // sensor size
int s_step = 16;                                // PPA scale in 1/16 steps
int s_out_w = 0, s_out_h = 0;                   // picture size (multiples of 16 for the JPEG engine)
int s_block_w = 0, s_block_h = 0;               // the part of the sensor picture that is used
ppa_client_handle_t s_ppa = nullptr;
jpeg_encoder_handle_t s_jpeg = nullptr;
// The small pictures. The AI models read them in place, so one is only reused when nobody holds it.
constexpr int kPool = 4;
std::shared_ptr<uint8_t> s_pool[kPool];
size_t s_small_size = 0;
uint8_t* s_out = nullptr;
size_t s_out_size = 0;

void CloseCamera() {
    if (s_fd < 0) return;
    int type = V4L2_BUF_TYPE_VIDEO_CAPTURE;
    ioctl(s_fd, VIDIOC_STREAMOFF, &type);
    for (int i = 0; i < kBuffers; i++) {
        if (s_map[i] != nullptr) munmap(s_map[i], s_map_len[i]);
        s_map[i] = nullptr;
    }
    close(s_fd);
    s_fd = -1;
}

bool OpenCamera() {
    s_fd = open(ESP_VIDEO_MIPI_CSI_DEVICE_NAME, O_RDWR);
    if (s_fd < 0) {
        ESP_LOGE(TAG, "open camera failed, errno=%d", errno);
        return false;
    }
    struct v4l2_format format = {};
    format.type = V4L2_BUF_TYPE_VIDEO_CAPTURE;
    if (ioctl(s_fd, VIDIOC_G_FMT, &format) != 0) {
        ESP_LOGE(TAG, "VIDIOC_G_FMT failed");
        CloseCamera();
        return false;
    }
    s_in_w = format.fmt.pix.width;
    s_in_h = format.fmt.pix.height;
    format.fmt.pix.pixelformat = V4L2_PIX_FMT_RGB565;
    if (ioctl(s_fd, VIDIOC_S_FMT, &format) != 0) {
        ESP_LOGE(TAG, "the camera does not give RGB565");
        CloseCamera();
        return false;
    }
    struct v4l2_requestbuffers req = {};
    req.count = kBuffers;
    req.type = V4L2_BUF_TYPE_VIDEO_CAPTURE;
    req.memory = V4L2_MEMORY_MMAP;
    if (ioctl(s_fd, VIDIOC_REQBUFS, &req) != 0) {
        ESP_LOGE(TAG, "VIDIOC_REQBUFS failed");
        CloseCamera();
        return false;
    }
    for (int i = 0; i < kBuffers; i++) {
        struct v4l2_buffer buf = {};
        buf.type = V4L2_BUF_TYPE_VIDEO_CAPTURE;
        buf.memory = V4L2_MEMORY_MMAP;
        buf.index = i;
        if (ioctl(s_fd, VIDIOC_QUERYBUF, &buf) != 0) {
            ESP_LOGE(TAG, "VIDIOC_QUERYBUF failed");
            CloseCamera();
            return false;
        }
        void* start = mmap(NULL, buf.length, PROT_READ | PROT_WRITE, MAP_SHARED, s_fd, buf.m.offset);
        if (start == nullptr || start == reinterpret_cast<void*>(-1)) {
            ESP_LOGE(TAG, "mmap failed");
            CloseCamera();
            return false;
        }
        s_map[i] = start;
        s_map_len[i] = buf.length;
        if (ioctl(s_fd, VIDIOC_QBUF, &buf) != 0) {
            ESP_LOGE(TAG, "VIDIOC_QBUF failed");
            CloseCamera();
            return false;
        }
    }
    int type = V4L2_BUF_TYPE_VIDEO_CAPTURE;
    if (ioctl(s_fd, VIDIOC_STREAMON, &type) != 0) {
        ESP_LOGE(TAG, "VIDIOC_STREAMON failed");
        CloseCamera();
        return false;
    }
    return true;
}

// Sizes and buffers, once, when the sensor size is known.
bool Prepare() {
    if (s_out != nullptr) return true;
    if (s_in_w < 16 || s_in_h < 16) return false;
    s_step = (kWidth * 16 + s_in_w - 1) / s_in_w;           // round up, so the picture is not under 640
    if (s_step > 16) s_step = 16;
    if (s_step < 1) s_step = 1;
    s_out_w = (s_in_w * s_step / 16) & ~15;
    s_out_h = (s_in_h * s_step / 16) & ~15;
    s_block_w = (s_out_w * 16 + s_step - 1) / s_step;
    s_block_h = (s_out_h * 16 + s_step - 1) / s_step;

    if (s_ppa == nullptr) {
        ppa_client_config_t client = {};
        client.oper_type = PPA_OPERATION_SRM;
        client.max_pending_trans_num = 1;
        if (ppa_register_client(&client, &s_ppa) != ESP_OK) return false;
    }
    if (s_jpeg == nullptr) {
        jpeg_encode_engine_cfg_t engine = {};
        engine.timeout_ms = 100;
        if (jpeg_new_encoder_engine(&engine, &s_jpeg) != ESP_OK) return false;
    }
    // All buffers come from PSRAM, aligned as the hardware wants.
    for (auto& small : s_pool) {
        if (small) continue;
        jpeg_encode_memory_alloc_cfg_t mem = {};
        mem.buffer_direction = JPEG_ENC_ALLOC_INPUT_BUFFER;
        auto* p = static_cast<uint8_t*>(jpeg_alloc_encoder_mem(s_out_w * s_out_h * 2, &mem, &s_small_size));
        if (p == nullptr) return false;
        small = std::shared_ptr<uint8_t>(p, [](uint8_t*) {});    // kept for good
    }
    jpeg_encode_memory_alloc_cfg_t mem = {};
    mem.buffer_direction = JPEG_ENC_ALLOC_OUTPUT_BUFFER;
    s_out = static_cast<uint8_t*>(jpeg_alloc_encoder_mem(kJpegMax, &mem, &s_out_size));
    ESP_LOGI(TAG, "sensor %dx%d, pictures %dx%d", s_in_w, s_in_h, s_out_w, s_out_h);
    return s_out != nullptr;
}

void Publish(const void* frame, bool with_jpeg) {
    std::shared_ptr<uint8_t> small;
    for (const auto& p : s_pool) {
        if (p.use_count() == 1) {
            small = p;
            break;
        }
    }
    if (!small) return;                          // all in use: skip this picture
    ppa_srm_oper_config_t srm = {};
    srm.in.buffer = frame;
    srm.in.pic_w = s_in_w;
    srm.in.pic_h = s_in_h;
    srm.in.block_w = s_block_w;
    srm.in.block_h = s_block_h;
    srm.in.block_offset_x = (s_in_w - s_block_w) / 2;
    srm.in.block_offset_y = (s_in_h - s_block_h) / 2;
    srm.in.srm_cm = PPA_SRM_COLOR_MODE_RGB565;
    srm.out.buffer = small.get();
    srm.out.buffer_size = s_small_size;
    srm.out.pic_w = s_out_w;
    srm.out.pic_h = s_out_h;
    srm.out.srm_cm = PPA_SRM_COLOR_MODE_RGB565;
    srm.rotation_angle = PPA_SRM_ROTATION_ANGLE_0;
    srm.scale_x = s_step / 16.0f;
    srm.scale_y = s_step / 16.0f;
    srm.mirror_x = s_mirror.load();
    srm.mirror_y = s_flip.load();
    srm.byte_swap = s_swap.load();
    srm.mode = PPA_TRANS_MODE_BLOCKING;
    if (ppa_do_scale_rotate_mirror(s_ppa, &srm) != ESP_OK) {
        ESP_LOGW(TAG, "shrinking the picture failed");
        return;
    }

    auto picture = std::make_shared<Jpeg>();
    if (with_jpeg) {
        jpeg_encode_cfg_t cfg = {};
        cfg.width = s_out_w;
        cfg.height = s_out_h;
        cfg.src_type = JPEG_ENCODE_IN_FORMAT_RGB565;
        cfg.sub_sample = JPEG_DOWN_SAMPLING_YUV420;
        cfg.image_quality = kQuality;
        uint32_t size = 0;
        if (jpeg_encoder_process(s_jpeg, &cfg, small.get(), s_out_w * s_out_h * 2, s_out, s_out_size, &size) !=
                ESP_OK || size == 0) {
            ESP_LOGW(TAG, "JPEG encoding failed");
            return;
        }
        picture->data.assign(s_out, s_out + size);
    }
    picture->raw = small;
    picture->width = s_out_w;
    picture->height = s_out_h;
    picture->us = esp_timer_get_time();
    std::lock_guard<std::mutex> hold(s_lock);
    s_latest = picture;                          // whoever still holds the old one keeps it alive
}

void CameraTask(void*) {
    int64_t wanted_at = 0, sent_at = 0;
    int skip = 0;
    while (true) {
        const int64_t now = esp_timer_get_time();
        if (s_want.load() > 0) wanted_at = now;
        if (s_want.load() == 0 && (s_fd < 0 || now - wanted_at > kRestAfterUs)) {
            CloseCamera();                       // sensor and encoder rest
            {
                std::lock_guard<std::mutex> hold(s_lock);
                s_latest.reset();
            }
            ulTaskNotifyTake(pdTRUE, portMAX_DELAY);
            continue;
        }
        if (s_fd < 0) {
            if (!OpenCamera() || !Prepare()) {
                CloseCamera();
                vTaskDelay(pdMS_TO_TICKS(1000));
                continue;
            }
            skip = kSettleFrames;
        }
        struct v4l2_buffer buf = {};
        buf.type = V4L2_BUF_TYPE_VIDEO_CAPTURE;
        buf.memory = V4L2_MEMORY_MMAP;
        if (ioctl(s_fd, VIDIOC_DQBUF, &buf) != 0) {          // waits for the next frame
            ESP_LOGE(TAG, "VIDIOC_DQBUF failed");
            CloseCamera();
            vTaskDelay(pdMS_TO_TICKS(500));
            continue;
        }
        if (skip > 0) {
            skip--;
        } else if (buf.index < kBuffers && esp_timer_get_time() - sent_at >= kEveryUs - 5000) {
            sent_at = esp_timer_get_time();
            Publish(s_map[buf.index], s_want_jpeg.load() > 0);
        }
        if (ioctl(s_fd, VIDIOC_QBUF, &buf) != 0) ESP_LOGE(TAG, "VIDIOC_QBUF failed");
        vTaskDelay(1);
    }
}

LeoCamera s_camera;

}  // namespace

bool CameraStart(void* i2c_bus) {
    if (s_task != nullptr) return true;
    esp_video_init_csi_config_t csi = {};
    csi.sccb_config.init_sccb = false;                       // the I2C bus is shared with sound and touch
    csi.sccb_config.i2c_handle = static_cast<i2c_master_bus_handle_t>(i2c_bus);
    csi.sccb_config.freq = 400000;
    csi.reset_pin = GPIO_NUM_NC;
    csi.pwdn_pin = GPIO_NUM_NC;
    esp_video_init_config_t config = {};
    config.csi = &csi;
    if (esp_video_init(&config) != ESP_OK) {
        ESP_LOGE(TAG, "esp_video_init failed");
        return false;
    }
    int fd = open(ESP_VIDEO_MIPI_CSI_DEVICE_NAME, O_RDWR);   // is the sensor really there?
    if (fd < 0) {
        ESP_LOGE(TAG, "no camera found");
        return false;
    }
    close(fd);
    if (xTaskCreate(CameraTask, "leo_camera", 6144, nullptr, 4, &s_task) != pdPASS) {
        s_task = nullptr;
        return false;
    }
    return true;
}

std::shared_ptr<const Jpeg> CameraLatest() {
    std::lock_guard<std::mutex> hold(s_lock);
    return s_latest;
}

void CameraWant(bool on, bool jpeg) {
    auto count = [on](std::atomic<int>& users) {
        if (on) {
            users.fetch_add(1);
            return;
        }
        int n = users.load();
        while (n > 0 && !users.compare_exchange_weak(n, n - 1)) {
        }
    };
    if (jpeg) count(s_want_jpeg);
    count(s_want);
    if (on && s_task != nullptr) xTaskNotifyGive(s_task);
}

Camera* LeoCameraObject() { return &s_camera; }

void LeoCamera::SetExplainUrl(const std::string& url, const std::string& token) {
    std::lock_guard<std::mutex> hold(lock_);
    url_ = url;
    token_ = token;
}

bool LeoCamera::Capture() {
    if (s_task == nullptr) {
        ESP_LOGE(TAG, "Capture failed: the camera did not start");
        return false;
    }
    const int64_t from = esp_timer_get_time();
    CameraWant(true);
    std::shared_ptr<const Jpeg> picture;
    for (int i = 0; i < 100 && !picture; i++) {              // at most 3 seconds
        vTaskDelay(pdMS_TO_TICKS(30));
        auto latest = CameraLatest();
        if (latest && latest->us > from && !latest->data.empty()) picture = latest;
    }
    CameraWant(false);
    std::lock_guard<std::mutex> hold(lock_);
    shot_ = picture;
    return picture != nullptr;
}

bool LeoCamera::SetHMirror(bool enabled) {
    s_mirror = enabled;
    return true;
}

bool LeoCamera::SetVFlip(bool enabled) {
    s_flip = enabled;
    return true;
}

bool LeoCamera::SetSwapBytes(bool enabled) {
    s_swap = enabled;
    return true;
}

std::expected<std::string, std::string> LeoCamera::Explain(const std::string& question) {
    std::string url, token;
    {
        std::lock_guard<std::mutex> hold(lock_);
        url = url_;
        token = token_;
    }
    return Explain(question, url, token);
}

// The same request as EspVideo::Explain (multipart form: "question" and "file"),
// but the JPEG is already made.
std::expected<std::string, std::string> LeoCamera::Explain(const std::string& question,
                                                           const std::string& url,
                                                           const std::string& token) {
    if (url.empty()) {
        return std::unexpected("Image explain URL or token is not set");
    }
    std::shared_ptr<const Jpeg> picture;
    {
        std::lock_guard<std::mutex> hold(lock_);
        picture = shot_;
    }
    if (!picture) picture = CameraLatest();
    if (!picture || picture->data.empty()) {
        return std::unexpected("Failed to encode image to JPEG");
    }

    std::string boundary = "----ESP32_CAMERA_BOUNDARY";
    std::string body;
    body += "--" + boundary + "\r\n";
    body += "Content-Disposition: form-data; name=\"question\"\r\n\r\n";
    body += kEyes + question + "\r\n";
    body += "--" + boundary + "\r\n";
    body += "Content-Disposition: form-data; name=\"file\"; filename=\"camera.jpg\"\r\n";
    body += "Content-Type: image/jpeg\r\n\r\n";
    body.append(reinterpret_cast<const char*>(picture->data.data()), picture->data.size());
    body += "\r\n--" + boundary + "--\r\n";

    auto network = Board::GetInstance().GetNetwork();
    auto http = network->CreateHttp(3);
    http->SetHeader("Device-Id", SystemInfo::GetMacAddress().c_str());
    http->SetHeader("Client-Id", Board::GetInstance().GetUuid().c_str());
    if (!token.empty()) {
        http->SetHeader("Authorization", "Bearer " + token);
    }
    http->SetHeader("Content-Type", "multipart/form-data; boundary=" + boundary);
    http->SetContent(std::move(body));
    if (auto opened = http->Open("POST", url); !opened) {
        ESP_LOGE(TAG, "Failed to upload photo: %s", opened.error().ToString().c_str());
        http->Close();
        return std::unexpected("Failed to upload photo");
    }

    auto status_code = http->GetStatusCode();
    if (!status_code) {
        ESP_LOGE(TAG, "Failed to read HTTP status: %s", status_code.error().ToString().c_str());
        http->Close();
        return std::unexpected("Failed to upload photo");
    }
    if (*status_code != 200) {
        ESP_LOGE(TAG, "Failed to upload photo, status code: %d", *status_code);
        http->Close();
        return std::unexpected("Failed to upload photo");
    }

    std::string result = http->ReadAll();
    http->Close();
    ESP_LOGI(TAG, "Explain: picture %d bytes, question=%s", (int)picture->data.size(), question.c_str());
    return result;
}
