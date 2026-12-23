// Put the AI models in here, one at a time. This is the only file to edit for a new model.
//
// The models are Espressif's, from https://github.com/espressif/esp-dl (folder "models"):
//   AiSlot::Person   pedestrian_detect        "follow me", "come here"                      LOADED
//   AiSlot::Face     human_face_detect        his eyes look at you                          LOADED
//   AiSlot::Owner    human_face_recognition   owner or guest, saved faces in /faces         LOADED
//   AiSlot::Hand     hand_detect + hand_gesture_recognition  9 hand signs, see leo_words.cc     LOADED
//   AiSlot::Motion   motion_detect            slot only: nothing uses it yet
//   AiSlot::Objects  a small YOLO             slot only: nothing uses it yet
//
// The components are added to Xiaozhi by tools/head_build/prepare.py.
// Compiled only: how well they see, and how long they take, is not tried on the board yet.
#include "leo_ai.h"

#include <dl_image_jpeg.hpp>
#include <esp_heap_caps.h>
#include <esp_log.h>
#include <esp_spiffs.h>
#include <hand_detect.hpp>
#include <hand_gesture_recognition.hpp>
#include <human_face_detect.hpp>
#include <human_face_recognition.hpp>
#include <pedestrian_detect.hpp>

#include <atomic>
#include <cstring>
#include <list>
#include <mutex>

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

// The camera's JPEG as an RGB picture. Frees itself.
struct Picture {
    dl::image::img_t img{};
    explicit Picture(const Jpeg& jpeg) {
        const dl::image::jpeg_img_t in = {.data = (void*)jpeg.data.data(), .data_len = jpeg.data.size()};
        img = dl::image::sw_decode_jpeg(in, dl::image::DL_IMAGE_PIX_TYPE_RGB888);
    }
    ~Picture() { heap_caps_free(img.data); }
    Picture(const Picture&) = delete;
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
    return Biggest(s_face->run(p.img), p.img.width, p.img.height);
}

AiSeen WhoIsIt(const Jpeg& jpeg) {
    const Picture p(jpeg);
    if (!p || s_saved_faces == 0) return {};
    std::lock_guard<std::mutex> hold(s_face_lock);
    auto& faces = s_face->run(p.img);
    AiSeen seen = Biggest(faces, p.img.width, p.img.height);
    if (seen.found) seen.label = s_owner->recognize(p.img, faces).empty() ? "guest" : "owner";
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
}
