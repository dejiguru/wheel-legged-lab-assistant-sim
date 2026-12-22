#pragma once
// ============================================================================
// uart_cmd_parser.h — Non-blocking Base ESP32 UART Command Receiver (115200)
// Receives newline-terminated commands from Guition ESP32-P4 (xiaozhi MCP)
// without stalling the 200-500 Hz self-balancing PID loop.
// ============================================================================

#include <Arduino.h>

enum class RobotGesture : uint8_t { NONE, SWAY, BOUNCE, DANCE };

struct RobotCommandState {
    float targetSpeed = 0.0f;       // m/s (-0.50 .. +0.50)
    float targetTurn  = 0.0f;       // -1.00 .. +1.00
    float targetCrouchDeg = 42.0f;  // 36 deg tall, 42-45 nominal, 62 crouch
    bool cargoMode = false;         // shifts balance pitch ~1.4 deg forward
    bool awake = true;              // false = parked low crouch rest mode
    bool obstacleStop = false;      // true when ToF sensor triggered local STOP
    RobotGesture gesture = RobotGesture::NONE;
    unsigned long lastMoveMs = 0;
};

struct RobotTelemetry {
    float pitchDeg = 0.0f;
    float velMps   = 0.0f;
    float battV    = 11.4f;
    uint16_t tofMm = 1200;          // VL53L0X / VL53L1X front distance (mm)
    bool obstacle  = false;
    bool stall     = false;
};

class UartCmdParser {
public:
    void begin(HardwareSerial& serial, int rxPin, int txPin, unsigned long baud = 115200) {
        ser_ = &serial;
        ser_->begin(baud, SERIAL_8N1, rxPin, txPin);
        buf_.reserve(48);
    }

    // Fast local ToF reflex (call every sensor read, NEVER waits for cloud!)
    void applyTofSafety(RobotCommandState& st, RobotTelemetry& telem, uint16_t tofMm, uint16_t stopMm = 250) {
        telem.tofMm = tofMm;
        const bool blocked = (tofMm > 0 && tofMm < stopMm);
        telem.obstacle = blocked;
        if (blocked && st.targetSpeed > 0.0f) {
            st.targetSpeed = 0.0f;
            st.obstacleStop = true;
            sendEvent("OBSTACLE", tofMm);
        } else if (!blocked) {
            st.obstacleStop = false;
        }
    }

    // Send 5-10 Hz telemetry summary back to Guition ESP32-P4 head
    void sendTelemetry(const RobotTelemetry& t) {
        if (!ser_) return;
        char line[96];
        snprintf(line, sizeof(line),
                 "TELEM pitch=%.1f vel=%.2f batt=%.1f tof=%u obst=%d stall=%d\n",
                 t.pitchDeg, t.velMps, t.battV, (unsigned)t.tofMm,
                 t.obstacle ? 1 : 0, t.stall ? 1 : 0);
        ser_->print(line);
    }

    // Send immediate alert line (e.g. OBSTACLE, STALL, LOW_BATT, FALLEN)
    void sendEvent(const char* name, int value) {
        if (!ser_ || !name) return;
        char line[48];
        snprintf(line, sizeof(line), "EVENT %s %d\n", name, value);
        ser_->print(line);
    }

    // Call every loop iteration (non-blocking)
    void poll(RobotCommandState& st) {
        if (!ser_) return;
        while (ser_->available() > 0) {
            char c = static_cast<char>(ser_->read());
            if (c == '\r') continue;
            if (c == '\n') {
                if (buf_.length() > 0) {
                    applyLine(buf_, st);
                    buf_ = "";
                }
            } else if (buf_.length() < 47) {
                buf_ += c;
            }
        }
        // Safety watchdog: stop driving if MOVE/TURN stops refreshing after 1.5 s
        if ((fabsf(st.targetSpeed) > 0.01f || fabsf(st.targetTurn) > 0.01f) &&
            (millis() - st.lastMoveMs > 1500UL)) {
            st.targetSpeed = 0.0f;
            st.targetTurn = 0.0f;
        }
    }

private:
    HardwareSerial* ser_ = nullptr;
    String buf_;

    static void applyLine(const String& raw, RobotCommandState& st) {
        String s = raw;
        s.trim();
        s.toUpperCase();

        if (s.startsWith("MOVE ")) {
            st.targetSpeed = constrain(s.substring(5).toFloat(), -0.50f, 0.50f);
            st.lastMoveMs = millis();
        } else if (s.startsWith("TURN ")) {
            st.targetTurn = constrain(s.substring(5).toFloat(), -1.0f, 1.0f);
            st.lastMoveMs = millis();
        } else if (s == "CROUCH") {
            st.targetCrouchDeg = 58.0f;
            st.gesture = RobotGesture::NONE;
        } else if (s == "STAND") {
            st.targetCrouchDeg = 40.0f;
            st.gesture = RobotGesture::NONE;
        } else if (s == "SWAY") {
            st.gesture = RobotGesture::SWAY;
        } else if (s == "BOUNCE") {
            st.gesture = RobotGesture::BOUNCE;
        } else if (s == "DANCE") {
            st.gesture = RobotGesture::DANCE;
        } else if (s == "CARGO_MODE 1") {
            st.cargoMode = true;
        } else if (s == "CARGO_MODE 0") {
            st.cargoMode = false;
        } else if (s == "WAKE") {
            st.awake = true;
            st.targetSpeed = 0.0f;
            st.targetTurn = 0.0f;
            st.targetCrouchDeg = 40.0f;
            st.gesture = RobotGesture::BOUNCE;
        } else if (s == "SLEEP") {
            st.awake = false;
            st.targetSpeed = 0.0f;
            st.targetTurn = 0.0f;
            st.targetCrouchDeg = 60.0f;
            st.gesture = RobotGesture::NONE;
        } else if (s == "STOP") {
            st.targetSpeed = 0.0f;
            st.targetTurn = 0.0f;
            st.gesture = RobotGesture::NONE;
        }
    }
};
