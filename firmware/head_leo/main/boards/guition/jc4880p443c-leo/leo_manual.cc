// The joystick page: port 80 serves the page and the control socket /ws, port 81 the pictures /pic.
// Two servers, because each has its own task: a slow picture can never hold up a STOP.
// tools/manual_demo/server.js does the same on a PC; change both together.
// Compiles. NOT TRIED ON THE BOARD YET.
#include "sdkconfig.h"

#include <unistd.h>

#include <atomic>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <mutex>

#include <esp_http_server.h>
#include <esp_log.h>
#include <esp_netif.h>
#include <esp_random.h>
#include <esp_timer.h>
#include <freertos/FreeRTOS.h>
#include <freertos/task.h>

#include "leo_head.h"
#include "leo_manual_page.h"

#ifndef CONFIG_HTTPD_WS_SUPPORT
#error "The joystick page needs CONFIG_HTTPD_WS_SUPPORT=y"
#endif

#define TAG "LeoManual"

namespace {

constexpr int kPicPort = 81;
constexpr float kForward = 0.3f, kBackward = 0.15f, kTurn = 0.6f;   // full joystick
constexpr int64_t kSilentUs = 300000;           // no joystick message: STOP
constexpr int64_t kGoneUs = 10000000;           // no driver: back to Autonomous
constexpr int64_t kBusyUs = 3000000;            // a driver this fresh cannot be pushed out
constexpr int kTries = 5;                       // wrong PINs before a pause

httpd_handle_t s_control = nullptr;
httpd_handle_t s_pictures = nullptr;
bool s_started = false;

std::mutex s_lock;                              // guards everything down to s_locks
int s_driver = -1;                              // socket of the one driver
bool s_had_driver = false;                      // stays true after he leaves, for the 10 s rule
int64_t s_seen = 0;                             // last message of the driver
int64_t s_command = 0;                          // last joystick message that drove
bool s_driving = false;                         // STOP is still owed if the messages end
int64_t s_zero_until = 0;                       // keep sending zeros this long after letting go
char s_token[9] = "";                           // the picture socket must show this
bool s_camera_on = false;
int64_t s_picture_asked = 0;
int64_t s_locked_until = 0;
int s_wrong = 0;
int s_locks = 0;

std::atomic<bool> s_telemetry_queued{false};

esp_err_t Reply(httpd_req_t* req, const char* text) {
    httpd_ws_frame_t frame = {};
    frame.final = true;
    frame.type = HTTPD_WS_TYPE_TEXT;
    frame.payload = reinterpret_cast<uint8_t*>(const_cast<char*>(text));
    frame.len = strlen(text);
    return httpd_ws_send_frame(req, &frame);
}

// One short text message from a socket. Empty text for anything else.
esp_err_t Receive(httpd_req_t* req, char* text, size_t size) {
    text[0] = 0;
    httpd_ws_frame_t frame = {};
    if (httpd_ws_recv_frame(req, &frame, 0) != ESP_OK) return ESP_FAIL;      // length first
    if (frame.len >= size) return ESP_FAIL;
    frame.payload = reinterpret_cast<uint8_t*>(text);
    if (frame.len > 0 && httpd_ws_recv_frame(req, &frame, frame.len) != ESP_OK) return ESP_FAIL;
    text[frame.type == HTTPD_WS_TYPE_TEXT ? frame.len : 0] = 0;
    return ESP_OK;
}

esp_err_t CheckPin(httpd_req_t* req, const char* text) {
    const int fd = httpd_req_to_sockfd(req);
    const int64_t now = esp_timer_get_time();
    const bool take = strstr(text, " take") != nullptr;      // typed by hand: also switch to Manual
    char answer[96];
    bool ok = false;
    {
        std::lock_guard<std::mutex> hold(s_lock);
        if (now < s_locked_until) {
            snprintf(answer, sizeof(answer), "{\"t\":\"locked\",\"s\":%d}", (int)((s_locked_until - now) / 1000000) + 1);
        } else if (std::string(text + 4).substr(0, 4) != ManualPin()) {
            if (++s_wrong >= kTries) {
                s_wrong = 0;
                s_locked_until = now + 60000000LL * ++s_locks;          // 1 minute, then 2, 3 ...
                snprintf(answer, sizeof(answer), "{\"t\":\"locked\",\"s\":%d}", 60 * s_locks);
            } else {
                snprintf(answer, sizeof(answer), "{\"t\":\"bad\",\"left\":%d}", kTries - s_wrong);
            }
        } else if (s_driver >= 0 && s_driver != fd && now - s_seen < kBusyUs) {
            snprintf(answer, sizeof(answer), "{\"t\":\"busy\"}");
        } else {
            if (s_driver >= 0 && s_driver != fd) httpd_sess_trigger_close(s_control, s_driver);
            s_driver = fd;
            s_had_driver = true;
            s_seen = now;
            s_wrong = 0;
            snprintf(s_token, sizeof(s_token), "%08lx", (unsigned long)esp_random());
            snprintf(answer, sizeof(answer), "{\"t\":\"ok\",\"token\":\"%s\",\"picPort\":%d}", s_token, kPicPort);
            ok = true;
        }
    }
    if (ok && take) BrainSetMode(Mode::Manual);
    return Reply(req, answer);
}

void Joystick(const char* text) {                // "d speed turn", both -1..1, + = forward, left
    float speed = 0, turn = 0;
    if (sscanf(text + 2, "%f %f", &speed, &turn) != 2 || !std::isfinite(speed) || !std::isfinite(turn)) return;
    if (BrainMode() != Mode::Manual) return;
    speed = std::fmax(-1.0f, std::fmin(1.0f, speed));
    turn = std::fmax(-1.0f, std::fmin(1.0f, turn));
    const int64_t now = esp_timer_get_time();
    std::lock_guard<std::mutex> hold(s_lock);
    s_command = now;
    s_driving = true;
    if (speed != 0 || turn != 0) s_zero_until = now + 500000;
    if (now >= s_zero_until) return;             // hands off: stay quiet, so gestures are not disturbed
    char line[64];
    snprintf(line, sizeof(line), "MOVE %.2f", speed * (speed > 0 ? kForward : kBackward));
    LinkSend(line);
    snprintf(line, sizeof(line), "TURN %.2f", turn * kTurn);
    LinkSend(line);
}

void Button(const char* name) {
    if (strcmp(name, "STOP") == 0) {             // always, in any mode
        {
            std::lock_guard<std::mutex> hold(s_lock);
            s_zero_until = 0;
        }
        LinkSend("STOP");
        BrainStop();
        return;
    }
    if (strcmp(name, "AUTO") == 0) { BrainSetMode(Mode::Autonomous); return; }
    if (strcmp(name, "MANUAL") == 0) { BrainSetMode(Mode::Manual); return; }
    if (BrainMode() != Mode::Manual) return;

    static const char* const allowed[] = {"CROUCH", "STAND", "SWAY", "BOUNCE", "DANCE", "GETUP", "ON", "OFF"};
    for (const char* one : allowed) {
        if (strcmp(name, one) == 0) { LinkSend(one); return; }
    }
    int degrees = 0;
    if (sscanf(name, "HEIGHT %d", &degrees) == 1 && degrees >= 36 && degrees <= 62) {
        char line[16];
        snprintf(line, sizeof(line), "HEIGHT %d", degrees);
        LinkSend(line);
    }
}

esp_err_t OnControl(httpd_req_t* req) {
    if (req->method == HTTP_GET) return ESP_OK;              // the opening handshake
    char text[48];
    if (Receive(req, text, sizeof(text)) != ESP_OK) return ESP_FAIL;
    if (strncmp(text, "pin ", 4) == 0) return CheckPin(req, text);
    {
        std::lock_guard<std::mutex> hold(s_lock);
        if (httpd_req_to_sockfd(req) != s_driver) return ESP_OK;     // nothing else without the PIN
        s_seen = esp_timer_get_time();
    }
    if (strncmp(text, "d ", 2) == 0) {
        Joystick(text);
    } else if (strncmp(text, "b ", 2) == 0) {
        Button(text + 2);
    } else if (strncmp(text, "p ", 2) == 0) {
        long at = 0;
        if (sscanf(text + 2, "%ld", &at) == 1) {
            char answer[48];
            snprintf(answer, sizeof(answer), "{\"t\":\"pong\",\"at\":%ld}", at);
            return Reply(req, answer);
        }
    }
    return ESP_OK;
}

// The page asks "n <token>" after it has shown the last picture, so none ever queue up.
esp_err_t OnPicture(httpd_req_t* req) {
    if (req->method == HTTP_GET) return ESP_OK;
    static int64_t sent = 0;                                 // only the picture server's task uses this
    char text[24];
    if (Receive(req, text, sizeof(text)) != ESP_OK) return ESP_FAIL;
    if (strncmp(text, "n ", 2) != 0) return ESP_OK;
    {
        std::lock_guard<std::mutex> hold(s_lock);
        if (s_token[0] == 0 || strcmp(text + 2, s_token) != 0) return ESP_FAIL;
        s_picture_asked = esp_timer_get_time();
        if (!s_camera_on) {
            s_camera_on = true;
            CameraWant(true);
        }
    }
    std::shared_ptr<const Jpeg> picture;
    for (int i = 0; i < 40; i++) {                           // wait up to 0.4 s for a new one
        picture = CameraLatest();
        if (picture && !picture->data.empty() && picture->us != sent) break;
        picture.reset();
        vTaskDelay(pdMS_TO_TICKS(10));
    }
    if (!picture) return Reply(req, "0");                    // none yet: ask again
    sent = picture->us;
    httpd_ws_frame_t frame = {};
    frame.final = true;
    frame.type = HTTPD_WS_TYPE_BINARY;
    frame.payload = const_cast<uint8_t*>(picture->data.data());
    frame.len = picture->data.size();
    return httpd_ws_send_frame(req, &frame);
}

esp_err_t OnPage(httpd_req_t* req) {
    httpd_resp_set_type(req, "text/html; charset=utf-8");
    httpd_resp_set_hdr(req, "Cache-Control", "no-store");
    return httpd_resp_send(req, kManualPage, HTTPD_RESP_USE_STRLEN);
}

void OnClose(httpd_handle_t, int fd) {
    {
        std::lock_guard<std::mutex> hold(s_lock);
        if (fd == s_driver) s_driver = -1;                   // the 10 s count goes on from s_seen
    }
    close(fd);                                               // with close_fn set, this is our job
}

// Runs in the control server's task.
void SendTelemetry(void*) {
    s_telemetry_queued = false;
    int fd;
    {
        std::lock_guard<std::mutex> hold(s_lock);
        fd = s_driver;
    }
    if (fd < 0 || httpd_ws_get_fd_info(s_control, fd) != HTTPD_WS_CLIENT_WEBSOCKET) return;
    static char json[256];
    const BodyState b = LinkState();
    snprintf(json, sizeof(json),
             "{\"t\":\"tel\",\"alive\":%d,\"state\":%d,\"batt\":%.1f,\"speed\":%.2f,\"lean\":%.1f,\"roll\":%.1f,"
             "\"crouch\":%.0f,\"front\":%d,\"ahead\":%d,\"drop\":%d,\"low\":%d,\"en\":%d,\"manual\":%d}",
             LinkAlive(), b.state, b.batt, b.speed, b.lean, b.roll, b.crouch, b.front, b.ahead, b.drop, b.low,
             b.enabled, BrainMode() == Mode::Manual);
    httpd_ws_frame_t frame = {};
    frame.final = true;
    frame.type = HTTPD_WS_TYPE_TEXT;
    frame.payload = reinterpret_cast<uint8_t*>(json);
    frame.len = strlen(json);
    if (httpd_ws_send_frame_async(s_control, fd, &frame) != ESP_OK) httpd_sess_trigger_close(s_control, fd);
}

bool StartServers() {
    if (s_control == nullptr) {
        httpd_config_t config = HTTPD_DEFAULT_CONFIG();
        config.server_port = 80;
        config.ctrl_port = 32768;
        config.stack_size = 8192;                // BrainSetMode and BrainStop run in this task
        config.max_open_sockets = 4;
        config.lru_purge_enable = true;
        config.send_wait_timeout = 1;            // a lost phone may not hold the task for long
        config.recv_wait_timeout = 2;
        config.close_fn = OnClose;
        if (httpd_start(&s_control, &config) != ESP_OK) {
            s_control = nullptr;
            return false;
        }
        httpd_uri_t page = {};
        page.uri = "/";
        page.method = HTTP_GET;
        page.handler = OnPage;
        httpd_register_uri_handler(s_control, &page);
        httpd_uri_t ws = {};
        ws.uri = "/ws";
        ws.method = HTTP_GET;
        ws.handler = OnControl;
        ws.is_websocket = true;
        httpd_register_uri_handler(s_control, &ws);
    }
    if (s_pictures == nullptr) {
        httpd_config_t config = HTTPD_DEFAULT_CONFIG();
        config.server_port = kPicPort;
        config.ctrl_port = 32769;                // each server needs its own
        config.stack_size = 4096;
        config.max_open_sockets = 2;
        config.lru_purge_enable = true;
        config.send_wait_timeout = 2;
        config.recv_wait_timeout = 2;
        if (httpd_start(&s_pictures, &config) != ESP_OK) {
            s_pictures = nullptr;
            return false;
        }
        httpd_uri_t pic = {};
        pic.uri = "/pic";
        pic.method = HTTP_GET;
        pic.handler = OnPicture;
        pic.is_websocket = true;
        httpd_register_uri_handler(s_pictures, &pic);
    }
    return true;
}

// Waits for Wi-Fi, starts the servers, then watches the clock twenty times a second.
void ManualTask(void*) {
    while (ManualUrl().empty() || !StartServers()) vTaskDelay(pdMS_TO_TICKS(1000));
    ESP_LOGI(TAG, "joystick page at %s", ManualUrl().c_str());
    int turns = 0;
    while (true) {
        vTaskDelay(pdMS_TO_TICKS(50));
        const int64_t now = esp_timer_get_time();
        const bool manual = BrainMode() == Mode::Manual;
        bool gone = false, connected = false;
        {
            std::lock_guard<std::mutex> hold(s_lock);
            if (s_driving && (!manual || now - s_command > kSilentUs)) {
                if (manual) LinkSend("STOP");                // in Autonomous the brain is in charge
                s_driving = false;
                s_zero_until = 0;
            }
            if (s_had_driver && now - s_seen > kGoneUs) {
                if (s_driver >= 0) httpd_sess_trigger_close(s_control, s_driver);
                s_driver = -1;
                s_had_driver = false;
                s_token[0] = 0;
                gone = true;
            }
            if (s_camera_on && now - s_picture_asked > 3000000) {
                s_camera_on = false;
                CameraWant(false);
            }
            connected = s_driver >= 0;
        }
        if (gone && manual) BrainSetMode(Mode::Autonomous);
        if (++turns % 4 == 0 && connected && !s_telemetry_queued.exchange(true)) {       // 5 times a second
            if (httpd_queue_work(s_control, SendTelemetry, nullptr) != ESP_OK) s_telemetry_queued = false;
        }
    }
}

}  // namespace

void ManualStart() {
    if (s_started) return;
    s_started = xTaskCreate(ManualTask, "leo_manual", 6144, nullptr, 5, nullptr) == pdPASS;
}

std::string ManualUrl() {
    esp_netif_t* netif = esp_netif_get_handle_from_ifkey("WIFI_STA_DEF");
    esp_netif_ip_info_t info = {};
    if (netif == nullptr || !esp_netif_is_netif_up(netif) || esp_netif_get_ip_info(netif, &info) != ESP_OK ||
        info.ip.addr == 0) {
        return "";
    }
    char url[32];
    snprintf(url, sizeof(url), "http://" IPSTR "/", IP2STR(&info.ip));
    return url;
}

std::string ManualPin() {
    static const std::string pin = [] {
        char digits[5];
        snprintf(digits, sizeof(digits), "%04u", (unsigned)(esp_random() % 10000));
        return std::string(digits);
    }();
    return pin;
}

bool ManualConnected() {
    std::lock_guard<std::mutex> hold(s_lock);
    return s_driver >= 0 && esp_timer_get_time() - s_seen < kBusyUs;
}
