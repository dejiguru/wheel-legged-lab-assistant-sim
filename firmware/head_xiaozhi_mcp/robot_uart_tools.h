#pragma once
// ============================================================================
// robot_uart_tools.h — Xiaozhi-ESP32 MCP -> Base ESP32 UART (115200 baud)
// Target: Guition JC4880P443C (ESP32-P4 + C6 + OV02C10 Camera)
//
// Drop this into your xiaozhi-esp32 board file and call:
//   robot_uart::Init(UART_NUM_1, /*tx_pin=*/GPIO_NUM_4, /*rx_pin=*/GPIO_NUM_5);
//   robot_uart::RegisterMcpTools();
// (Verify free JP1 header TX/RX GPIOs on your exact JC4880P443C revision!)
//
// VLM & On-Device Recognition note:
//   - Cloud VLM ("What is this resistor/tool?") uses xiaozhi-esp32's built-in
//     camera->Explain(prompt) tool over OV02C10 MIPI-CSI automatically.
//   - Fast on-device face / owner-vs-guest / obstacle recognition runs locally
//     on ESP32-P4 via ESP-DL (separate FreeRTOS task, never blocks balance).
// ============================================================================

#include <cstdio>
#include <cstring>
#include <string>
#include "driver/uart.h"
#include "esp_log.h"
#include "mcp_server.h"  // from xiaozhi-esp32

namespace robot_uart {

static constexpr const char* kTag = "RobotUART";
static uart_port_t g_uart = UART_NUM_1;
static bool g_ready = false;

struct RobotTelemetry {
    float pitch_deg = 0.0f;
    float vel_mps   = 0.0f;
    float batt_v    = 11.4f;
    int tof_mm      = 1200;
    bool obstacle   = false;
    bool stall      = false;
};
static RobotTelemetry g_telem;
static std::string g_rx_buf;

inline void Init(uart_port_t port, int tx_pin, int rx_pin, int baud = 115200) {
    g_uart = port;
    uart_config_t cfg = {};
    cfg.baud_rate = baud;
    cfg.data_bits = UART_DATA_8_BITS;
    cfg.parity    = UART_PARITY_DISABLE;
    cfg.stop_bits = UART_STOP_BITS_1;
    cfg.flow_ctrl = UART_HW_FLOWCTRL_DISABLE;
    cfg.source_clk = UART_SCLK_DEFAULT;
    ESP_ERROR_CHECK(uart_driver_install(g_uart, 512, 512, 0, nullptr, 0));
    ESP_ERROR_CHECK(uart_param_config(g_uart, &cfg));
    ESP_ERROR_CHECK(uart_set_pin(g_uart, tx_pin, rx_pin, UART_PIN_NO_CHANGE, UART_PIN_NO_CHANGE));
    g_ready = true;
    ESP_LOGI(kTag, "UART ready on port=%d TX=%d RX=%d @ %d", (int)g_uart, tx_pin, rx_pin, baud);
}

inline bool SendLine(const char* cmd) {
    if (!g_ready || !cmd) return false;
    std::string line(cmd);
    if (line.empty() || line.back() != '\n') line.push_back('\n');
    int written = uart_write_bytes(g_uart, line.data(), line.size());
    ESP_LOGI(kTag, "TX -> Base ESP32: %s", cmd);
    return written == static_cast<int>(line.size());
}

// Call periodically from a lightweight FreeRTOS task to read TELEM / EVENT lines from Base ESP32
inline void PollTelemetry() {
    if (!g_ready) return;
    uint8_t ch;
    while (uart_read_bytes(g_uart, &ch, 1, 0) == 1) {
        if (ch == '\r') continue;
        if (ch == '\n') {
            if (g_rx_buf.rfind("TELEM ", 0) == 0) {
                int obst = 0, stall = 0;
                sscanf(g_rx_buf.c_str(),
                       "TELEM pitch=%f vel=%f batt=%f tof=%d obst=%d stall=%d",
                       &g_telem.pitch_deg, &g_telem.vel_mps, &g_telem.batt_v,
                       &g_telem.tof_mm, &obst, &stall);
                g_telem.obstacle = (obst != 0);
                g_telem.stall = (stall != 0);
            } else if (g_rx_buf.rfind("EVENT ", 0) == 0) {
                ESP_LOGW(kTag, "Base Alert: %s", g_rx_buf.c_str());
            }
            g_rx_buf.clear();
        } else if (g_rx_buf.size() < 95) {
            g_rx_buf.push_back(static_cast<char>(ch));
        }
    }
}

// Call directly from xiaozhi-esp32's ESP-SR wake-word callback for instant reaction
inline void OnWakeWord() {
    SendLine("WAKE");
}

inline void RegisterMcpTools() {
    auto& mcp = McpServer::GetInstance();

    mcp.AddTool(
        "self.robot.move",
        "Drive the self-balancing robot forward or backward. speed is in m/s from -0.50 to 0.50 (0 stops).",
        PropertyList({Property("speed", kPropertyTypeNumber, 0.25, -0.50, 0.50)}),
        [](const PropertyList& props) -> ReturnValue {
            double speed = props["speed"].value<double>();
            char buf[32];
            snprintf(buf, sizeof(buf), "MOVE %.2f", speed);
            SendLine(buf);
            return std::string("Sent ") + buf;
        });

    mcp.AddTool(
        "self.robot.turn",
        "Turn the robot left (negative) or right (positive). rate from -1.0 to 1.0.",
        PropertyList({Property("rate", kPropertyTypeNumber, 0.50, -1.0, 1.0)}),
        [](const PropertyList& props) -> ReturnValue {
            double rate = props["rate"].value<double>();
            char buf[32];
            snprintf(buf, sizeof(buf), "TURN %.2f", rate);
            SendLine(buf);
            return std::string("Sent ") + buf;
        });

    mcp.AddTool("self.robot.crouch", "Lower the robot legs into a crouched stance.",
        PropertyList(), [](const PropertyList&) -> ReturnValue {
            SendLine("CROUCH");
            return true;
        });

    mcp.AddTool("self.robot.stand", "Raise the robot legs to normal standing height.",
        PropertyList(), [](const PropertyList&) -> ReturnValue {
            SendLine("STAND");
            return true;
        });

    mcp.AddTool("self.robot.sway", "Gently sway left and right as a playful gesture.",
        PropertyList(), [](const PropertyList&) -> ReturnValue {
            SendLine("SWAY");
            return true;
        });

    mcp.AddTool("self.robot.bounce", "Do a small vertical knee bounce gesture.",
        PropertyList(), [](const PropertyList&) -> ReturnValue {
            SendLine("BOUNCE");
            return true;
        });

    mcp.AddTool(
        "self.robot.cargo_mode",
        "Enable (true) or disable (false) forward CG trim when carrying items on the rear tray.",
        PropertyList({Property("enabled", kPropertyTypeBoolean, true)}),
        [](const PropertyList& props) -> ReturnValue {
            bool on = props["enabled"].value<bool>();
            SendLine(on ? "CARGO_MODE 1" : "CARGO_MODE 0");
            return on ? "CARGO_MODE enabled" : "CARGO_MODE disabled";
        });

    mcp.AddTool("self.robot.wake_up", "Wake the robot up: raise to alert standing height and do a quick perk bounce.",
        PropertyList(), [](const PropertyList&) -> ReturnValue {
            SendLine("WAKE");
            return "Robot waking up";
        });

    mcp.AddTool("self.robot.sleep", "Put the robot into a safe crouched rest/sleep stance and stop motion.",
        PropertyList(), [](const PropertyList&) -> ReturnValue {
            SendLine("SLEEP");
            return "Robot entering sleep stance";
        });

    mcp.AddTool("self.robot.stop", "Immediately stop moving and hold upright balance in place.",
        PropertyList(), [](const PropertyList&) -> ReturnValue {
            SendLine("STOP");
            return true;
        });

    mcp.AddTool("self.robot.get_status",
        "Read live robot sensor telemetry including front ToF obstacle distance (mm), obstacle flag, pitch angle, speed, battery voltage, and stall status.",
        PropertyList(), [](const PropertyList&) -> ReturnValue {
            char buf[160];
            snprintf(buf, sizeof(buf),
                     "{\"tof_mm\":%d,\"obstacle\":%s,\"pitch_deg\":%.1f,\"vel_mps\":%.2f,\"batt_v\":%.1f,\"stall\":%s}",
                     g_telem.tof_mm, g_telem.obstacle ? "true" : "false",
                     g_telem.pitch_deg, g_telem.vel_mps, g_telem.batt_v,
                     g_telem.stall ? "true" : "false");
            return std::string(buf);
        });
}

}  // namespace robot_uart
