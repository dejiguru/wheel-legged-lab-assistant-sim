// Turning left and right. Gains tuned in simulation (tools/turning/tune_turn.js) on 8 different robots; not run on hardware yet.
// Call update() in every balance step, after the balance command is known. Then: left motor = balance - diff, right motor = balance + diff.
// + = turn left. The gyro's Z axis points up; if the robot spins faster and faster, the sign of yawRate is wrong.
#pragma once
#include <math.h>

class TurnControl {
 public:
  static constexpr float MAX_RATE = 2.0f, MAX_ACC = 6.0f;        // rad/s, rad/s2   (2 rad/s = 115 deg/s)
  float kp = 30.0f, ki = 200.0f;                                 // % per rad/s, % per rad of heading error (tuning page)
  static constexpr float FF_RATE = 11.10f, FF_START = 2.52f;     // % per rad/s for the motors' speed, % against their friction (11.1 V)

  void setRate(float radS) { asked_ = lim(radS, MAX_RATE); if (radS != 0) left_ = 0; }     // TURN -1..1: setRate(value * MAX_RATE)
  void turnBy(float deg) { left_ += deg * 0.01745329f; }                                   // for example 90 = a quarter turn left
  bool turning() const { return left_ != 0 || set_ != 0; }
  float remaining() const { return left_ * 57.29578f; }                                   // degrees of turnBy() still to do
  void reset() { asked_ = left_ = set_ = err_ = 0; }                                       // call after a fall

  // yawRate: gyro Z in rad/s, balance: balance command in %, dt in seconds. Returns the motor difference in %.
  float update(float yawRate, float balance, float dt) {
    float want = asked_;
    if (left_ != 0) {
      const float a = fabsf(left_), v = sqrtf(1.6f * MAX_ACC * a);
      if (a < 0.004f) left_ = want = 0; else want = copysignf(v < MAX_RATE ? v : MAX_RATE, left_);
    }
    set_ += lim(want - set_, MAX_ACC * dt);
    if (left_ != 0) left_ -= set_ * dt;
    const float e = set_ - yawRate, room = 100.0f - fabsf(balance);                        // balance comes first
    err_ = lim(err_ + e * dt, 0.35f);
    return lim(FF_RATE * set_ + FF_START * tanhf(8 * set_) + kp * e + ki * err_, room > 0 ? room : 0);
  }
  // how far to lean into the corner, degrees (+ = left side up): add it to the target of the leg levelling
  float bankDeg(float speed) const { return -57.29578f * atanf(speed * set_ / 9.81f); }

 private:
  static float lim(float v, float l) { return v > l ? l : v < -l ? -l : v; }
  float asked_ = 0, left_ = 0, set_ = 0, err_ = 0;
};
