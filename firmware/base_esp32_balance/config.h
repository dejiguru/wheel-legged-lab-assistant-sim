// Everything that depends on how LEO is wired and built. The pins are those of docs/HOW_THE_BOARDS_TALK.md.
#pragma once
#include <Arduino.h>

// --- Wi-Fi of the tuning page ---
constexpr const char *TUNER_WIFI_NAME = "LEO-TUNE";
// >>>>>>>>>>  CHANGE THIS PASSWORD before you use LEO (at least 8 characters)  <<<<<<<<<<
constexpr const char *TUNER_WIFI_PASSWORD = "CHANGE-ME-123";
constexpr bool TUNE_AT_BOOT = true;             // start the tuning Wi-Fi at power on (TUNE 0 switches it off)

// --- motor driver XY-160D ---
constexpr int PIN_ENA = 25, PIN_IN1 = 26, PIN_IN2 = 27;     // left
constexpr int PIN_ENB = 14, PIN_IN3 = 13, PIN_IN4 = 18;     // right
constexpr int MOTOR_PWM_HZ = 4000;              // the driver's optocouplers need 1 to 10 kHz
constexpr int MOTOR_PWM_BITS = 10;              // power 0..1023

// --- leg servos ---
constexpr int PIN_SERVO_L = 32, PIN_SERVO_R = 19;
constexpr int SERVO_HZ = 50, SERVO_BITS = 14;
constexpr float SERVO_MIN_US = 500, SERVO_MAX_US = 2500;            // 180 degrees
constexpr float SERVO_US_PER_DEG = (SERVO_MAX_US - SERVO_MIN_US) / 180.0f;
// How to measure the next values (motors off, robot on a stand, legs free to move, trims at 0):
//  1. Before you screw on the servo horns, power up. Each servo now gets the pulse for crouch 40.
//  2. SERVO_REF_CROUCH: the crouch angle (thigh from vertical, 36 tall .. 70 folded) that SERVO_*_CENTRE_US stands for.
//     Send HEIGHT 50 (the middle of the range) and fit each horn so that the thigh is 50 degrees from vertical.
//  3. SERVO_*_CENTRE_US: if the horn's teeth do not allow the exact angle, change this pulse (about 11 us = 1 degree),
//     or use the trim sliders for small errors.
//  4. SERVO_*_DIR: send CROUCH. The leg must fold. If it stretches instead, change the sign of that side.
//     The two servos sit mirrored, so the signs are normally opposite.
constexpr float SERVO_REF_CROUCH = 50.0f;
constexpr float SERVO_L_CENTRE_US = 1500, SERVO_R_CENTRE_US = 1500;
constexpr float SERVO_L_DIR = 1, SERVO_R_DIR = -1;

// --- wheel encoders (34..39 have no internal pull-up) ---
constexpr int PIN_ENC_LA = 34, PIN_ENC_LB = 35;
constexpr int PIN_ENC_RA = 36, PIN_ENC_RB = 39;
constexpr int ENC_LIMIT = 30000;                // the hardware counter wraps here and the driver adds it up
constexpr int ENC_GLITCH_NS = 1000;             // shorter pulses are noise

// --- I2C: motion sensor and both lasers ---
constexpr int PIN_SDA = 21, PIN_SCL = 22;
constexpr uint32_t I2C_HZ = 400000;
constexpr uint16_t I2C_WAIT_MS = 5;              // give up on a stuck transfer after this
constexpr uint8_t MPU_ADDR = 0x68;
constexpr int PIN_XSHUT_FRONT = 4, PIN_XSHUT_FLOOR = 23;
constexpr uint8_t LASER_FRONT_ADDR = 0x30, LASER_FLOOR_ADDR = 0x31;
constexpr uint32_t LASER_BUDGET_US = 33000;
constexpr uint32_t LASER_SILENT_MS = 300;       // silent this long = not working

// --- battery: 100k from the battery to the pin, 22k from the pin to ground ---
constexpr int PIN_BATTERY = 33;
constexpr float BATTERY_DIVIDER = (100.0f + 22.0f) / 22.0f;         // compare with a multimeter and correct
constexpr float BATTERY_NOT_WIRED = 5.0f;       // below this there is no battery wire
constexpr float BATTERY_LOW = 10.5f;            // warn
constexpr float BATTERY_EMPTY = 9.6f;           // drive slowly
constexpr float BATTERY_EMPTY_SPEED = 0.1f;     // m/s

// --- the line to the head, and USB ---
constexpr int PIN_HEAD_RX = 16, PIN_HEAD_TX = 17;
constexpr uint32_t BAUD = 115200;
constexpr uint32_t COMMAND_TIMEOUT_MS = 500;    // MOVE and TURN run out after this
