// Runs the AI models one at a time. What LEO is doing decides which ones may run.
// NOT COMPILED OR TRIED ON THE BOARD YET.
#include "leo_ai.h"

#include <esp_log.h>
#include <esp_timer.h>
#include <freertos/FreeRTOS.h>
#include <freertos/task.h>

#include <mutex>

#define TAG "LeoAi"

namespace {

// every_ms: how often it runs while he meets people / while he follows (0 = not then)
struct SlotInfo { const char* name; int meet_ms, track_ms; };
const SlotInfo kSlot[kAiSlots] = {
    {"person", 0, 100},
    {"face", 330, 0},
    {"owner", 3000, 0},
    {"hand signs", 700, 700},
    {"motion", 0, 0},             // for sleeping, later
    {"objects", 0, 0},            // only when asked, later
};

std::mutex s_lock;                               // guards everything here; never held while a model or the brain runs
AiModel s_model[kAiSlots];
std::function<bool(const Jpeg&)> s_save;
std::function<bool()> s_saved;
int64_t s_owner_us = 0;                          // when the owner was last recognised, 0 = never

void Use(AiSlot slot, const AiSeen& seen) {
    if (slot == AiSlot::Person) {
        BrainSeesPerson(seen.found, seen.x, seen.size);
    } else if (slot == AiSlot::Face) {
        FaceLook(seen.found ? seen.x : 0, seen.found ? seen.y : 0);           // his eyes follow your face
    } else if (slot == AiSlot::Owner) {
        if (!seen.found) return;
        std::lock_guard<std::mutex> hold(s_lock);
        s_owner_us = seen.label == "owner" ? esp_timer_get_time() : 0;
    } else if (slot == AiSlot::Hand) {
        AiSaw(seen.found ? seen.label : "");
    }
}

void AiTask(void*) {
    int64_t next[kAiSlots] = {};
    bool camera = false;
    while (true) {
        vTaskDelay(pdMS_TO_TICKS(20));
        const EyesJob job = BrainEyesJob();
        const int64_t now = esp_timer_get_time() / 1000;
        int pick = -1;                           // the installed model that has waited longest
        bool any = false;
        AiModel model;
        {
            std::lock_guard<std::mutex> hold(s_lock);
            for (int i = 0; i < kAiSlots; i++) {
                const int every = job == EyesJob::Meet ? kSlot[i].meet_ms : job == EyesJob::Track ? kSlot[i].track_ms : 0;
                if (!s_model[i] || every == 0) continue;
                any = true;
                if (now >= next[i] && (pick < 0 || next[i] < next[pick])) pick = i;
            }
            if (pick >= 0) {
                model = s_model[pick];
                next[pick] = now + (job == EyesJob::Meet ? kSlot[pick].meet_ms : kSlot[pick].track_ms);
            }
        }
        if (any != camera) {                     // the camera rests when no model needs it
            camera = any;
            CameraWant(any);
        }
        if (!model) continue;
        const auto picture = CameraLatest();
        if (!picture || esp_timer_get_time() - picture->us > 500000) continue;
        Use(static_cast<AiSlot>(pick), model(*picture));
    }
}

}  // namespace

void AiInstall(AiSlot slot, AiModel model) {
    std::lock_guard<std::mutex> hold(s_lock);
    s_model[static_cast<int>(slot)] = std::move(model);
}

bool AiReady(AiSlot slot) {
    std::lock_guard<std::mutex> hold(s_lock);
    return static_cast<bool>(s_model[static_cast<int>(slot)]);
}

std::string AiReport() {
    std::string text;
    for (int i = 0; i < kAiSlots; i++) {
        text += std::string(i ? ", " : "") + kSlot[i].name + (AiReady(static_cast<AiSlot>(i)) ? ": ready" : ": not loaded");
    }
    return text;
}

void AiInstallEnroll(std::function<bool(const Jpeg&)> save, std::function<bool()> somebody_saved) {
    std::lock_guard<std::mutex> hold(s_lock);
    s_save = std::move(save);
    s_saved = std::move(somebody_saved);
}

bool AiOwnerSaved() {
    std::function<bool()> saved;
    {
        std::lock_guard<std::mutex> hold(s_lock);
        saved = s_saved;
    }
    return saved && saved();
}

bool AiEnrollOwner() {
    std::function<bool(const Jpeg&)> save;
    {
        std::lock_guard<std::mutex> hold(s_lock);
        save = s_save;
    }
    const auto picture = CameraLatest();
    if (!save || !picture || esp_timer_get_time() - picture->us > 1000000) return false;
    return save(*picture);
}

bool AiSeesOwner() {
    std::lock_guard<std::mutex> hold(s_lock);
    return s_owner_us != 0 && esp_timer_get_time() - s_owner_us < 20000000;
}

void AiStart() {
    AiInstallModels();
    ESP_LOGI(TAG, "%s", AiReport().c_str());
    // below the sound and the serial line, so a slow model can never hold those up
    xTaskCreatePinnedToCore(AiTask, "leo_ai", 8192, nullptr, 2, nullptr, 1);
}
