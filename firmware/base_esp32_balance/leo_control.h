// LEO's reflexes: balance, driving, turning, leg levelling, gestures, falling and getting up.
// No hardware in here. tools/firmware_test/run.js translates this file to JavaScript and drives the simulated robot with it,
// so keep the code simple: plain numbers, no pointers, no library calls except math.
//
// Directions: lean + = forward, roll + = left side up, turn + = left, wheels + = forward.
#pragma once
#include <math.h>
#include "nn_weights_333rpm.h"
#include "balance_angles.h"
#include "stance_net.h"
#include "turn_control.h"

constexpr float DT = 0.002f;                  // one balance step, seconds
constexpr float RAD = 0.01745329f;
constexpr float WHEEL_R = 0.0335f;            // m
constexpr float COUNTS = 1320.0f;             // encoder counts per wheel turn
constexpr float BACK_EMF = 0.344f;            // V per rad/s of the wheel
constexpr float LEG_TALL = 36.0f;             // crouch angle: 36 = tall ... 70 = folded
constexpr float LEG_LOW = 70.0f;
constexpr float TRACK_MM = 240.0f;            // between the wheels
constexpr int LAG = 20;                       // the wheel speed is measured over 20 steps

enum LeoState { REST = 0, BALANCING = 1, FALLEN = 2, GETTING_UP = 3 };
enum LeoMove { NO_MOVE = 0, SWAY = 1, BOUNCE = 2, DANCE = 3 };
enum LeoEvent { EV_NONE = 0, EV_BALANCING = 1, EV_FALLEN = 2, EV_UP = 3, EV_GETUP_FAILED = 4, EV_STALL = 5, EV_LIFTED = 6, EV_DONE = 7 };

inline float limit(float v, float most) { return v > most ? most : v < -most ? -most : v; }
inline float between(float v, float lo, float hi) { return v < lo ? lo : v > hi ? hi : v; }

// --- the legs: the four-bar linkage of the CAD ---
inline float legHeight(float crouch) {        // wheel axle to hip, mm
  const float c = crouch * RAD, kx = -105 * sinf(c), kz = -105 * cosf(c), vx = 34 - kx, vz = -23.9f - kz;
  const float d = sqrtf(vx * vx + vz * vz), a = (484 - 115.7f * 115.7f + d * d) / (2 * d), h = sqrtf(484 - a * a);
  const float shin = atan2f(a / d * vx + h / d * vz, -(a / d * vz - h / d * vx));
  return 105 * cosf(c) + 115 * cosf(shin);
}
static const float TALL_MM = legHeight(LEG_TALL), LOW_MM = legHeight(LEG_LOW);
// The other way round. A straight line between the ends is nearly right; each round draws a shorter one.
// This runs three times in every balance step, so it must be quick (halving needed 14 rounds).
inline float crouchFor(float height) {
  if (height >= TALL_MM) return LEG_TALL;
  if (height <= LOW_MM) return LEG_LOW;
  float lo = LEG_TALL, hi = LEG_LOW, hLo = TALL_MM, hHi = LOW_MM, mid = lo;
  for (int i = 0; i < 4; i++) {
    mid = lo + (hLo - height) / (hLo - hHi) * (hi - lo);
    const float h = legHeight(mid);
    if (fabsf(h - height) < 0.005f) return mid;
    if (h > height) { lo = mid; hLo = h; } else { hi = mid; hHi = h; }
  }
  return mid;
}

inline float balanceNet(float tilt, float rate, float pos, float speed, float share) {      // answer in % of motor power
  const float in[5] = {tilt, rate, pos, speed, share};
  float x[5], a[24], b[24], y = NN_B2[0];
  for (int r = 0; r < 5; r++) x[r] = (in[r] - NN_OFFSET[r]) / NN_SCALE[r];      // once, not once per neuron: dividing is slow
  for (int c = 0; c < 24; c++) { float t = NN_B0[c]; for (int r = 0; r < 5; r++) t += x[r] * NN_W0[r][c]; a[c] = tanhf(t); }
  for (int c = 0; c < 24; c++) { float t = NN_B1[c]; for (int r = 0; r < 24; r++) t += a[r] * NN_W1[r][c]; b[c] = tanhf(t); }
  for (int r = 0; r < 24; r++) y += b[r] * NN_W2[r][0];
  return 100 * y;
}

class LeoControl {
 public:
  // --- what LEO is asked to do ---
  float askSpeed = 0;            // m/s, + = forward
  float askCrouch = 40;          // degrees
  float cargoGrams = 0;          // used when the stance network is off
  bool smart = true;             // the stance network feels the slope and the load
  bool level = true;             // legs keep the body level
  bool blockedAhead = false;     // set by the lasers: no driving forward
  float speedCap = 0.3f;         // m/s; faster than 0.3 he does not stop in time at stairs
  float base = 0.3f;             // lean angle at which the empty, tall robot balances (measured with CAL)
  bool enabled = true;           // false: motors stay off, whatever the lean

  // --- settings of the tuning page; these are the values of the simulation ---
  float strength = 1.0f;         // how strongly he reacts: multiplies the answer of the balance network
  float damping = 0.0f;          // extra % of motor power per degree/second of tilt rate
  float hold = 91.7f;            // how hard he returns to his place, % per metre-second
  float accel = 0.4f;            // m/s2, speeding up and slowing down
  float levelGain = 8.0f;        // how fast the legs answer to a sideways tilt
  float swayDeg = 8.0f;          // size of the sway

  // --- what LEO says back ---
  int state = REST;
  int event = EV_NONE;           // read it, then set it to EV_NONE
  float left = 0, right = 0;     // motor power, %
  float legL = 40, legR = 40;    // crouch angle of each leg, degrees
  float speed = 0, tilt = 0, slopeDeg = 0, loadGrams = 0, crouch = 40;
  TurnControl turn;

  // --- commands ---
  void drive(float metres) { wayLeft_ = metres; busy_ = true; }
  void turnBy(float deg) { turn.turnBy(deg); busy_ = true; }
  void perform(int m) { move_ = m; moveT_ = 0; }
  void stop() { askSpeed = 0; wayLeft_ = 0; move_ = NO_MOVE; busy_ = false; const float s = 0; turn.setRate(s); turn.turnBy(-turn.remaining()); }
  void getUp() { if (state == FALLEN && fabsf(speed) < 0.05f) { state = GETTING_UP; side_ = tilt > 0 ? 1.0f : -1.0f; upWait_ = 0.4f; upT_ = 0; wanted_ = askCrouch; } }
  void rest() { state = REST; stillT_ = 0; left = right = 0; stop(); }
  // how much the lean filter may believe the accelerometer: not at all while he throws himself up,
  // a lot while he lies still
  float trustAcc() const { return (state == GETTING_UP && upT_ > 0) || slowRise_ > 1.5f ? 0.0f : state == FALLEN || state == GETTING_UP ? 8.0f : 1.0f; }
  bool canCalibrate() const { return state == BALANCING && calmT_ > 8 && fabsf(calmSpeed_) < 0.02f; }
  float calibrated() const { return base + calmLean_; }          // averages of about 3 s: stand empty on a flat floor for 10 s first

  // One balance step. lean, roll: degrees; rates: degrees per second; counts: both wheels added; volts: battery
  void step(float lean, float leanRate, float roll, float yawRate, float counts, float volts) {
    const float mpc = 6.2831853f * WHEEL_R / COUNTS;
    if (first_) { for (int i = 0; i <= LAG; i++) past_[i] = counts; at_ = 0; first_ = false; offset_ = balanceAngleOffsetDeg(leg_, cargoGrams); hold_ = 0; }
    past_[at_] = counts; at_ = at_ == LAG ? 0 : at_ + 1;                       // now past_[at_] is LAG steps old
    speed = (counts - past_[at_]) * 0.5f * mpc / (LAG * DT) + WHEEL_R * leanRate * RAD;
    const float x = counts * 0.5f * mpc + WHEEL_R * lean * RAD;
    if (volts < 7) volts = 11.1f;                                             // no battery wire connected

    moveLegs(roll);
    const float load = smart ? loadGrams : cargoGrams;
    offset_ += limit(balanceAngleOffsetDeg(crouch, state == BALANCING ? load : 0) - offset_, 8 * DT);
    tilt = lean - base - offset_;

    float u = 0;
    if (state == REST) {                                                      // waits until somebody holds it upright and still
      stillT_ = fabsf(tilt) < 6 && fabsf(leanRate) < 6 && enabled ? stillT_ + DT : 0;
      if (stillT_ > 1) { takeOver(x); event = EV_BALANCING; }
    } else if (state == BALANCING) {
      u = balance(lean, leanRate, x, volts);
      watch(u, leanRate);
    } else if (state == GETTING_UP) u = rise(x);
    if (state != BALANCING) { turn.reset(); set_ = 0; }

    stanceFeel(sense_, command_ - 100 * BACK_EMF * (speed / WHEEL_R - leanRate * RAD) / 11.1f, lean - base - balanceAngleOffsetDeg(crouch, 0), speed, leanRate, DT);
    calmT_ = state == BALANCING && set_ == 0 && turn.remaining() == 0 ? calmT_ + DT : 0;
    if (calmT_ == 0) calmLean_ = calmSpeed_ = 0;
    calmLean_ += DT / 3 * (lean - base - balanceAngleOffsetDeg(crouch, 0) - calmLean_);
    calmSpeed_ += DT / 3 * (speed - calmSpeed_);
    think();
    command_ = u;
    const float diff = state == BALANCING ? turn.update(yawRate * RAD, u, DT) : 0;
    left = u - diff; right = u + diff;
    if (state == REST || state == FALLEN) left = right = 0;
  }

 private:
  void takeOver(float x) { state = BALANCING; fresh_ = true; integral_ = 0; trim_ = 0; pull_ = held_ = 0; hold_ = x; set_ = 0; leanT_ = fastT_ = stallT_ = 0; loadGrams = 0; thinkT_ = 0; }

  // The balance law of the simulation: the network plus slow position control
  float balance(float lean, float rate, float x, float volts) {
    float ask = askSpeed;
    if (wayLeft_ != 0) {                                                      // a distance: slow down in time
      const float v = sqrtf(accel * fabsf(wayLeft_));
      ask = wayLeft_ > 0 ? fminf(v, 0.3f) : -fminf(v, 0.3f);
      wayLeft_ -= speed * DT;
      if (fabsf(wayLeft_) < 0.01f) { wayLeft_ = 0; ask = 0; }
    }
    if (blockedAhead && ask > 0) { ask = 0; if (wayLeft_ > 0) wayLeft_ = 0; }
    if (busy_ && wayLeft_ == 0 && turn.remaining() == 0 && set_ == 0) { busy_ = false; event = EV_DONE; }
    const float cap = smart ? fminf(speedCap, safe_) : speedCap;
    if (ask < -0.15f) ask = -0.15f;                                          // no laser at the back
    set_ += limit(limit(ask, cap) - set_, (blockedAhead && set_ > 0 ? 4.0f : accel) * DT);
    const bool driving = set_ != 0;
    if (driving || wasDriving_) hold_ = x;
    wasDriving_ = driving;

    const float motor = command_ - 100 * BACK_EMF * ((speed - WHEEL_R * rate * RAD) / WHEEL_R) / volts;
    pull_ += (1 - expf(-DT / 0.05f)) * (motor - pull_);
    held_ = fmaxf(fabsf(pull_), held_ * expf(-DT / 0.15f));
    const float share = between((held_ - 8) / 8, 0, 1);
    if (fresh_) { lowTilt_ = 0; lowRate_ = rate; lowSpeed_ = speed; fresh_ = false; }
    const float g = 1 - expf(-DT / 0.15f);
    lowTilt_ += g * (tilt - lowTilt_); lowRate_ += g * (rate - lowRate_); lowSpeed_ += g * (speed - lowSpeed_);
    const float v = lowSpeed_ + (0.15f * lowTilt_ - 0.033111f * (rate - lowRate_)) / 6.828f - set_;
    const float pos = limit(x - hold_, 0.1f);
    const float law = strength * balanceNet(tilt, rate, pos, v, share) + damping * rate;
    integral_ = limit(integral_ + hold * pos * DT, 100);
    trim_ += limit((smart ? trimAsk_ : 0) - trim_, 60 * DT);
    const float forward = 100 * BACK_EMF * (set_ / WHEEL_R) / volts;
    return limit(law + integral_ + forward + trim_, 100);
  }

  // Falls, blocked wheels, and being picked up
  void watch(float u, float rate) {
    leanT_ = fabsf(tilt) > 25 ? leanT_ + DT : 0;
    if (fabsf(tilt) > 35 || leanT_ > 0.5f) { state = FALLEN; event = EV_FALLEN; stop(); return; }
    fastT_ = fabsf(speed) > 0.95f ? fastT_ + DT : 0;                          // wheels in the air run at full speed
    if (fastT_ > 0.5f) { enabled = false; rest(); event = EV_LIFTED; return; }      // in somebody's hands: stay off until ON
    const float rim = speed - WHEEL_R * rate * RAD;
    stallT_ = fabsf(u) > 90 && fabsf(rim) < 0.02f ? stallT_ + DT : 0;
    if (stallT_ > 0.6f) { enabled = false; rest(); event = EV_STALL; }
  }

  // Getting up: fold the legs, roll away for a run-up, then full power towards the side it lies on. Needs the skids.
  float rise(float x) {
    if (fabsf(leg_ - LEG_LOW) > 0.05f) return 0;
    upWait_ -= DT;
    if (upWait_ > 0) return 0;
    upT_ += DT;
    if (tilt * side_ < 20) { takeOver(x); slowRise_ = 3; event = EV_UP; return side_ * 100; }
    if (upT_ < 0.5f) return -100 * side_;
    if (upT_ > 1.5f) { state = FALLEN; event = EV_GETUP_FAILED; return 0; }
    return side_ * 100;
  }

  void think() {                                                              // ten times a second
    if (state != BALANCING) { slopeDeg = 0; loadGrams = 0; trimAsk_ = 0; safe_ = 0.45f; return; }
    thinkT_ += DT;
    if (!smart || thinkT_ < 0.5f) return;
    ticks_++;
    if (ticks_ < 50) return;
    ticks_ = 0;
    const StanceAnswer a = stanceThink(sense_, crouch, set_);
    slopeDeg = a.slopeDeg; loadGrams = a.cargoGrams; trimAsk_ = a.trimPercent; safe_ = a.safeSpeed;
  }

  void moveLegs(float roll) {
    float goal = between(askCrouch, LEG_TALL, 62), swayNow = 0;
    if (state == GETTING_UP) goal = LEG_LOW;
    if (slowRise_ > 0) { slowRise_ -= DT; goal = LEG_LOW; }                    // balance first, then stand up
    if (move_ != NO_MOVE && state == BALANCING) {
      moveT_ += DT;
      const float length = move_ == BOUNCE ? 2.4f : move_ == SWAY ? 6.4f : 9.6f;
      if (move_ != BOUNCE) swayNow = 1;
      if (move_ != SWAY) goal = between(goal + 7 + 7 * sinf(6.2831853f * moveT_ / 1.2f - 1.5707963f), LEG_TALL, 62);
      if (moveT_ > length) move_ = NO_MOVE;
    } else move_ = NO_MOVE;
    if (state != FALLEN) leg_ += limit(goal - leg_, 20 * DT);

    sway_ += limit(swayNow - sway_, DT);
    swayT_ = sway_ > 0 ? swayT_ + DT : 0;
    const bool levelling = level && state == BALANCING;
    const float bank = levelling ? turn.bankDeg(speed) * RAD : 0, big = swayDeg * RAD, w = 6.2831853f / 1.6f;      // one sway in 1.6 s
    const float seenLean = bank + sway_ * big * sinf(w * fmaxf(0, swayT_ - 0.012f)), lean = bank + sway_ * big * sinf(w * swayT_);
    if (levelling) diff_ = limit(diff_ - levelGain * TRACK_MM * sinf(roll * RAD - seenLean) * DT, TALL_MM - LOW_MM);
    else diff_ -= limit(diff_, 60 * DT);
    const float half = (diff_ + TRACK_MM * tanf(lean)) / 2, need = fmaxf(fabsf(half), sway_ * TRACK_MM * tanf(big) / 2 + fabsf(diff_) / 2);
    const float mid = fmaxf(LOW_MM + need, fminf(TALL_MM - need, legHeight(leg_)));
    legL += limit(crouchFor(mid + half) - legL, 120 * DT);
    legR += limit(crouchFor(mid - half) - legR, 120 * DT);
    crouch = crouchFor((legHeight(legL) + legHeight(legR)) / 2);
  }

  float past_[LAG + 1] = {0};
  StanceSense sense_;
  int at_ = 0, move_ = NO_MOVE, ticks_ = 0;
  bool first_ = true, fresh_ = true, wasDriving_ = false, busy_ = false;
  float leg_ = 40, offset_ = 0, command_ = 0, pull_ = 0, held_ = 0, integral_ = 0, trim_ = 0, trimAsk_ = 0, safe_ = 0.45f;
  float lowTilt_ = 0, lowRate_ = 0, lowSpeed_ = 0, hold_ = 0, set_ = 0, wayLeft_ = 0, wanted_ = 40;
  float stillT_ = 0, leanT_ = 0, fastT_ = 0, stallT_ = 0, side_ = 1, upWait_ = 0, upT_ = 0, slowRise_ = 0, thinkT_ = 0;
  float calmT_ = 0, calmLean_ = 0, calmSpeed_ = 0;
  float moveT_ = 0, sway_ = 0, swayT_ = 0, diff_ = 0;
};
