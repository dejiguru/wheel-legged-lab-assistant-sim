// What the parts of the main board's program share: orders going in, live values and the recording coming out.
//
// Only the balance task (core 1) touches LeoControl, LeanFilter, Lasers and the settings in use. Everybody else
// (serial line, web page) sends an Order and reads a copy of Live. So nothing can disturb a balance step.
#pragma once
#include <Arduino.h>
#include "settings.h"

enum OrderId : uint8_t {
  O_MOVE, O_TURN, O_DIST, O_TURNBY, O_STOP, O_HEIGHT, O_GESTURE, O_CARGO, O_ON, O_OFF, O_GETUP, O_CAL,
  O_SET,           // index = SettingId, value = new value; used at once, not yet stored
  O_SAVE,          // store all settings; waits until he is not balancing, because writing flash stops the processor for a moment
  O_TEST_MOTOR,    // index 0 left, 1 right; value = power -30..30 %, for 1 second. Only while the motors are off
};
struct Order { OrderId id; uint8_t index; float value; };
bool sendOrder(OrderId id, float value = 0, uint8_t index = 0);        // from any task; false if the queue is full

struct Live {
  uint32_t ms;
  int state;                                    // LeoState
  bool enabled, saved, savePending, ahead, drop, low, imuOk, frontOk, floorOk;
  bool blind;                                   // he does not drive forward because a laser gives no answer
  float lean, tilt, roll, yaw, speed, left, right, volts, front, floor, crouch, slope, load;
  float legL, legR;
  int32_t countL, countR;                       // encoder counts since power on, + = forward
  float setting[SETTINGS];                      // values in use now
};
Live readLive();                                // a safe copy, from any task

// The recording: every 4 ms while he balances, falls or gets up. It is a ring, so it always holds the last 10 seconds.
// It stops 1 second after a fall and stays until he balances again: a failed try is never lost.
struct Sample { int16_t lean, rate, roll, yaw, speed, left, right, volts, crouch, countL, countR; };
// scale: lean x100, rate x10, roll x100, yaw x10, speed x1000 (m/s), left and right x100 (%), volts x1000, crouch x100, counts: lowest 16 bits
constexpr int RECORD_LEN = 2500;
int recordCount();                              // how many samples are stored
bool recordRunning();
Sample recordAt(int i);                         // 0 = oldest

// For the graphs: a small ring filled every 20 ms, always. seq counts up for ever; the last 100 are kept.
struct GraphPoint { float lean, speed, power; };
uint32_t graphSeq();
GraphPoint graphAt(uint32_t seq);

void tunerBegin();                              // starts Wi-Fi and the page (tuner.h)
void tunerStop();
void tunerLoop();                               // called often from loop(), core 1, low priority
