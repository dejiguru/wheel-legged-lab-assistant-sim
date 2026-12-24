// The serial line to the main board. See docs/HOW_THE_BOARDS_TALK.md.
#include "leo_head.h"
#include "config.h"

#include <driver/uart.h>
#include <esp_log.h>
#include <esp_timer.h>
#include <freertos/FreeRTOS.h>
#include <freertos/task.h>

#include <atomic>
#include <cmath>
#include <cstdlib>
#include <cstring>
#include <mutex>

#define TAG "LeoLink"

namespace {

const uart_port_t kPort = UART_NUM_1;
const size_t kLongestLine = 255;

std::atomic<bool> ready{false};
std::mutex lock;   // protects body and listeners
BodyState body;
std::vector<std::function<void(const std::string&)>> listeners;

// text is what follows "TELEM ": words like key=value
void ReadTelemetry(char* text) {
    BodyState b;
    int known = 0;
    char* rest = nullptr;
    for (char* word = strtok_r(text, " ", &rest); word != nullptr; word = strtok_r(nullptr, " ", &rest)) {
        char* equals = strchr(word, '=');
        if (equals == nullptr) {
            return;   // a damaged line
        }
        *equals = '\0';
        char* end = nullptr;
        const float v = strtof(equals + 1, &end);
        if (equals[1] == '\0' || *end != '\0' || !std::isfinite(v)) {
            return;
        }
        if (strcmp(word, "state") == 0) b.state = static_cast<int>(v);
        else if (strcmp(word, "lean") == 0) b.lean = v;
        else if (strcmp(word, "roll") == 0) b.roll = v;
        else if (strcmp(word, "yaw") == 0) b.yaw = v;         // turn rate, degrees per second
        else if (strcmp(word, "speed") == 0) b.speed = v;
        else if (strcmp(word, "batt") == 0) b.batt = v;
        else if (strcmp(word, "front") == 0) b.front = static_cast<int>(v);
        else if (strcmp(word, "floor") == 0) b.floor = static_cast<int>(v);
        else if (strcmp(word, "ahead") == 0) b.ahead = v != 0;
        else if (strcmp(word, "drop") == 0) b.drop = v != 0;
        else if (strcmp(word, "low") == 0) b.low = v != 0;
        else if (strcmp(word, "crouch") == 0) b.crouch = v;
        else if (strcmp(word, "slope") == 0) b.slope = v;
        else if (strcmp(word, "load") == 0) b.load = v;
        else if (strcmp(word, "enabled") == 0) b.enabled = v != 0;
        else if (strcmp(word, "blind") == 0) b.blind = v != 0;
        else continue;
        known++;
    }
    if (known < 16) {
        return;   // letters were lost: better the old numbers than half of the new ones
    }
    b.us = esp_timer_get_time();
    std::lock_guard<std::mutex> guard(lock);
    body = b;
}

void ReadLine(char* line) {
    if (strncmp(line, "TELEM ", 6) == 0) {
        ReadTelemetry(line + 6);
    } else if (strncmp(line, "EVENT ", 6) == 0) {
        char* name = line + 6;
        name[strcspn(name, " ")] = '\0';
        ESP_LOGI(TAG, "event %s", name);
        std::vector<std::function<void(const std::string&)>> copy;
        {
            std::lock_guard<std::mutex> guard(lock);
            copy = listeners;
        }
        for (auto& f : copy) {
            f(name);   // outside the lock, so a listener may call LinkState()
        }
    }
}

void LinkTask(void*) {
    char line[kLongestLine + 1];
    size_t length = 0;
    bool too_long = false;
    uint8_t chunk[64];
    while (true) {
        const int n = uart_read_bytes(kPort, chunk, sizeof(chunk), pdMS_TO_TICKS(20));
        for (int i = 0; i < n; i++) {
            const char c = static_cast<char>(chunk[i]);
            if (c == '\n') {
                line[length] = '\0';
                if (!too_long && length > 0) {
                    ReadLine(line);
                }
                length = 0;
                too_long = false;
            } else if (c != '\r') {
                if (length < kLongestLine) {
                    line[length++] = c;
                } else {
                    too_long = true;   // throw the whole line away
                }
            }
        }
    }
}

}  // namespace

void LinkStart() {
    uart_config_t cfg = {};
    cfg.baud_rate = 115200;
    cfg.data_bits = UART_DATA_8_BITS;
    cfg.parity = UART_PARITY_DISABLE;
    cfg.stop_bits = UART_STOP_BITS_1;
    cfg.flow_ctrl = UART_HW_FLOWCTRL_DISABLE;
    cfg.source_clk = UART_SCLK_DEFAULT;
    if (uart_driver_install(kPort, 1024, 1024, 0, nullptr, 0) != ESP_OK ||
        uart_param_config(kPort, &cfg) != ESP_OK ||
        uart_set_pin(kPort, LEO_UART_TX_PIN, LEO_UART_RX_PIN, UART_PIN_NO_CHANGE, UART_PIN_NO_CHANGE) != ESP_OK) {
        ESP_LOGE(TAG, "serial line did not start");
        return;
    }
    ready = true;
    xTaskCreate(LinkTask, "leo_link", 4096, nullptr, 5, nullptr);
}

void LinkSend(const std::string& line) {
    if (!ready) {
        return;
    }
    // one write for the whole line, so lines from two tasks cannot mix
    // the first \n ends a half line, if there was one: a STOP must never be glued to it
    const std::string out = "\n" + line + "\n";
    uart_write_bytes(kPort, out.data(), out.size());
}

BodyState LinkState() {
    std::lock_guard<std::mutex> guard(lock);
    return body;
}

bool LinkAlive() {
    const BodyState b = LinkState();
    return b.us != 0 && esp_timer_get_time() - b.us < 1000000;
}

void LinkOnEvent(std::function<void(const std::string&)> f) {
    std::lock_guard<std::mutex> guard(lock);
    listeners.push_back(std::move(f));
}
