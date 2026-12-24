// Put the AI models in here, one at a time. This is the only file to edit for a new model.
//
// The models are Espressif's, from https://github.com/espressif/esp-dl (folder "models"):
//   AiSlot::Person   pedestrian_detect        "follow me", "come here"                      LOADED
//   AiSlot::Face     human_face_detect        his eyes look at you                          LOADED
//   AiSlot::Owner    human_face_recognition   owner or guest, saved faces in /faces         LOADED
//   AiSlot::Hand     hand_detect + hand_gesture_recognition  9 hand signs, see leo_words.cc     LOADED
//   AiSlot::Motion   compares two pictures    ready, but nothing uses it yet
//   AiSlot::Objects  coco_detect              off: its file goes on an SD card, and no code opens the card yet.
//                                             "What is this?" is answered by Xiaozhi's picture model instead.
//
// The components are added to Xiaozhi by tools/head_build/prepare.py.
// Compiled only: how well they see, and how long they take, is not tried on the board yet.
#include "leo_ai.h"

#include <sys/stat.h>

#include <coco_detect.hpp>
#include <dl_image_define.hpp>
#include <esp_log.h>
#include <esp_spiffs.h>
#include <hand_detect.hpp>
#include <hand_gesture_recognition.hpp>
#include <human_face_detect.hpp>
#include <human_face_recognition.hpp>
#include <pedestrian_detect.hpp>

#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstring>
#include <list>
#include <mutex>
#include <vector>

#define TAG "LeoModels"

namespace {

constexpr char kFaceFile[] = "/faces/owner.db";

PedestrianDetect* s_person = nullptr;
HumanFaceDetect* s_face = nullptr;
HumanFaceRecognizer* s_owner = nullptr;
std::mutex s_face_lock;                    // saving a face comes from another task than the AI one
std::atomic<int> s_saved_faces{0};
HandDetect* s_hand = nullptr;
HandGestureRecognizer* s_sign = nullptr;
COCODetect* s_coco = nullptr;

// The faces found last, and in which picture. WhoIsIt() uses them again only for that same picture:
// in a newer one the face has moved, and the wrong spot could turn the owner into a guest.
std::list<dl::detect::result_t> s_last_faces;
int64_t s_last_faces_us = -1;

// Lightweight zero-flash motion detector (subsampled luma frame-diff)
std::vector<uint8_t> s_prev_luma;
int s_prev_w = 0, s_prev_h = 0;

static const char* kCocoNames[80] = {
    "person", "bicycle", "car", "motorcycle", "airplane", "bus", "train", "truck", "boat", "traffic light",
    "fire hydrant", "stop sign", "parking meter", "bench", "bird", "cat", "dog", "horse", "sheep", "cow",
    "elephant", "bear", "zebra", "giraffe", "backpack", "umbrella", "handbag", "tie", "suitcase", "frisbee",
    "skis", "snowboard", "sports ball", "kite", "baseball bat", "baseball glove", "skateboard", "surfboard",
    "tennis racket", "bottle", "wine glass", "cup", "fork", "knife", "spoon", "bowl", "banana", "apple",
    "sandwich", "orange", "broccoli", "carrot", "hot dog", "pizza", "donut", "cake", "chair", "couch",
    "potted plant", "bed", "dining table", "toilet", "tv", "laptop", "mouse", "remote", "keyboard", "cell phone",
    "microwave", "oven", "toaster", "sink", "refrigerator", "book", "clock", "vase", "scissors", "teddy bear",
    "hair drier", "toothbrush"
};

// The camera's raw picture as the models want it. Nothing is copied or unpacked.
struct Picture {
    dl::image::img_t img{};
    explicit Picture(const Jpeg& p) {
        img.data = p.raw.get();
        img.width = p.width;
        img.height = p.height;
        img.pix_type = dl::image::DL_IMAGE_PIX_TYPE_RGB565LE;
    }
    explicit operator bool() const { return img.data != nullptr; }
};
// The biggest box = the nearest one.
AiSeen Biggest(const std::list<dl::detect::result_t>& found, int width, int height) {
    AiSeen seen;
    const dl::detect::result_t* best = nullptr;
    for (const auto& r : found) {
        if (!best || r.box_area() > best->box_area()) best = &r;
    }
    if (!best) return seen;
    seen.found = true;
    seen.x = (best->box[0] + best->box[2]) / static_cast<float>(width) - 1.0f;
    seen.y = 1.0f - (best->box[1] + best->box[3]) / static_cast<float>(height);
    seen.size = (best->box[3] - best->box[1]) / static_cast<float>(height);
    seen.width = (best->box[2] - best->box[0]) / static_cast<float>(width);
    return seen;
}

AiSeen FindPerson(const Jpeg& jpeg) {
    const Picture p(jpeg);
    if (!p) return {};
    return Biggest(s_person->run(p.img), p.img.width, p.img.height);
}

AiSeen FindFace(const Jpeg& jpeg) {
    const Picture p(jpeg);
    if (!p) return {};
    std::lock_guard<std::mutex> hold(s_face_lock);
    auto& faces = s_face->run(p.img);
    s_last_faces = faces;
    s_last_faces_us = jpeg.us;
    return Biggest(faces, p.img.width, p.img.height);
}

AiSeen WhoIsIt(const Jpeg& jpeg) {
    const Picture p(jpeg);
    if (!p || s_saved_faces == 0) return {};
    std::lock_guard<std::mutex> hold(s_face_lock);
    if (s_last_faces_us != jpeg.us) {
        s_last_faces = s_face->run(p.img);
        s_last_faces_us = jpeg.us;
    }
    AiSeen seen = Biggest(s_last_faces, p.img.width, p.img.height);
    if (seen.found) seen.label = s_owner->recognize(p.img, s_last_faces).empty() ? "guest" : "owner";
    return seen;
}

bool SaveFace(const Jpeg& jpeg) {
    const Picture p(jpeg);
    if (!p) return false;
    std::lock_guard<std::mutex> hold(s_face_lock);
    auto& faces = s_face->run(p.img);
    if (faces.empty() || s_owner->enroll(p.img, faces) != ESP_OK) return false;
    s_saved_faces = s_owner->get_num_feats();
    return true;
}

bool SomebodySaved() { return s_saved_faces > 0; }

// The nearest hand and what it shows. An unsure reading is ignored, except the open palm: that means stop.
AiSeen ReadHand(const Jpeg& jpeg) {
    const Picture p(jpeg);
    if (!p) return {};
    const auto& hands = s_hand->run(p.img);
    AiSeen seen = Biggest(hands, p.img.width, p.img.height);
    if (!seen.found) return seen;
    const dl::detect::result_t* nearest = nullptr;
    for (const auto& h : hands) {
        if (!nearest || h.box_area() > nearest->box_area()) nearest = &h;
    }
    const auto signs = s_sign->recognize(p.img, {*nearest});
    if (signs.empty()) return seen;
    const bool stop = strcmp(signs[0].cat_name, "five") == 0;
    if (stop || (nearest->score >= 0.5f && signs[0].score >= 0.7f)) seen.label = signs[0].cat_name;
    return seen;
}

AiSeen DetectMotion(const Jpeg& jpeg) {
    const Picture p(jpeg);
    if (!p) return {};
    const int step = 8;
    const int gw = p.img.width / step;
    const int gh = p.img.height / step;
    if (gw <= 0 || gh <= 0) return {};
    const uint16_t* px = static_cast<const uint16_t*>(p.img.data);
    std::vector<uint8_t> cur(gw * gh);
    for (int gy = 0; gy < gh; gy++) {
        for (int gx = 0; gx < gw; gx++) {
            const uint16_t c = px[(gy * step) * p.img.width + (gx * step)];
            const uint8_t r = ((c >> 11) & 0x1F) << 3;
            const uint8_t g = ((c >> 5) & 0x3F) << 2;
            const uint8_t b = (c & 0x1F) << 3;
            cur[gy * gw + gx] = static_cast<uint8_t>((r + g + g + b) >> 2);
        }
    }
    if (s_prev_w != gw || s_prev_h != gh || s_prev_luma.size() != cur.size()) {
        s_prev_luma = std::move(cur);
        s_prev_w = gw;
        s_prev_h = gh;
        return {};
    }
    int moved = 0;
    long sx = 0, sy = 0;
    for (int gy = 0; gy < gh; gy++) {
        for (int gx = 0; gx < gw; gx++) {
            const int idx = gy * gw + gx;
            if (std::abs(static_cast<int>(cur[idx]) - static_cast<int>(s_prev_luma[idx])) > 26) {
                moved++;
                sx += gx;
                sy += gy;
            }
        }
    }
    s_prev_luma = std::move(cur);
    AiSeen seen;
    const float ratio = static_cast<float>(moved) / static_cast<float>(gw * gh);
    if (ratio >= 0.04f) {
        seen.found = true;
        seen.x = (static_cast<float>(sx) / moved) / gw * 2.0f - 1.0f;
        seen.y = 1.0f - (static_cast<float>(sy) / moved) / gh * 2.0f;
        seen.size = std::min(1.0f, ratio * 3.0f);
        seen.label = "motion";
    }
    return seen;
}

AiSeen FindObjects(const Jpeg& jpeg) {
    const Picture p(jpeg);
    if (!p || !s_coco) return {};
    auto& items = s_coco->run(p.img);
    AiSeen seen = Biggest(items, p.img.width, p.img.height);
    if (!seen.found) return seen;
    std::string labels;
    for (const auto& r : items) {
        if (r.score < 0.45f || r.category < 0 || r.category >= 80) continue;
        const char* name = kCocoNames[r.category];
        if (labels.find(name) != std::string::npos) continue;
        if (!labels.empty()) labels += ", ";
        labels += name;
        if (labels.size() > 60) break;
    }
    seen.label = labels;
    return seen;
}

bool MountFaces() {
    const esp_vfs_spiffs_conf_t conf = {
        .base_path = "/faces",
        .partition_label = "faces",
        .max_files = 2,
        .format_if_mount_failed = true,            // empty on the first start
    };
    return esp_vfs_spiffs_register(&conf) == ESP_OK;
}

}  // namespace

void AiInstallModels() {
    s_person = new PedestrianDetect();
    AiInstall(AiSlot::Person, FindPerson);

    s_face = new HumanFaceDetect();
    AiInstall(AiSlot::Face, FindFace);

    if (MountFaces()) {
        s_owner = new HumanFaceRecognizer(kFaceFile);
        s_saved_faces = s_owner->get_num_feats();
        AiInstall(AiSlot::Owner, WhoIsIt);
        AiInstallEnroll(SaveFace, SomebodySaved);
    } else {
        ESP_LOGE(TAG, "no storage for faces: owner recognition is off");
    }
    s_hand = new HandDetect();
    s_sign = new HandGestureRecognizer();
    AiInstall(AiSlot::Hand, ReadHand);

    AiInstall(AiSlot::Motion, DetectMotion);

    // Without its file the model would crash at the first picture, so then the slot stays empty.
    struct stat file;
    if (stat("/sdcard/" CONFIG_COCO_DETECT_MODEL_SDCARD_DIR "/coco_detect_yolo11n_s8_v1.espdl", &file) == 0) {
        s_coco = new COCODetect();
        AiInstall(AiSlot::Objects, FindObjects);
    }
}
