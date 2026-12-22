// What LEO feels: his lean from the motion sensor, and what the two lasers see.
// No hardware in here, so tools/firmware_test/run.js can test it. Keep the code simple (see leo_control.h).
#pragma once
#include <math.h>
#include "leo_control.h"

// Lean angle from gyro + accelerometer. The gyro is fast but drifts; the accelerometer is right on average.
class LeanFilter {
 public:
  float angle = 0, rate = 0;              // degrees, degrees per second

  void begin(float accAngle, float gyroBias) { angle = accAngle; bias_ = gyroBias; }
  // accAngle: angle from the accelerometer (deg), gyro: deg/s, force: size of the acceleration in g,
  // trust: LeoControl::trustAcc()
  void step(float accAngle, float gyro, float force, float trust) {
    rate = gyro - bias_;
    const float e = accAngle - angle;
    const bool calm = force > 0.95f && force < 1.05f && trust > 0;
    angle += rate * DT;
    if (calm) { angle += 0.5f * trust * e * DT; bias_ -= 0.01f * limit(e, 2) * DT; }
  }

 private:
  float bias_ = 0;
};

// The two lasers. Distances in mm; 0 = no answer from the sensor, 8000 or more = nothing in reach.
class Lasers {
 public:
  bool thingAhead = false;                // front laser: something is close
  bool drop = false;                      // floor laser: a hole or stairs
  bool lowThing = false;                  // floor laser: something low on the floor
  float front = 8190, floorAway = 0, floorStep = 0;     // floorStep: mm, + = the floor ahead is lower
  float stopAt = 300;                     // mm, front laser (tuning page)

  bool blocked() const { return thingAhead || drop || lowThing; }

  void sawFront(float mm, float speed) {
    if (mm <= 0) return;
    front = mm;
    const float reach = stopAt + 250 * fmaxf(speed, 0);                       // look further when driving faster
    if (mm < reach) nearCount_ = nearCount_ < 3 ? nearCount_ + 1 : 3; else nearCount_ = mm > reach + 200 ? 0 : nearCount_;     // 200: after braking he rolls back a little; that must not count as "clear"
    thingAhead = nearCount_ >= (mm < stopAt ? 1 : 2);
  }

  // The floor laser looks 48.4 degrees down from the bottom front of the torso.
  void sawFloor(float mm, float leanDeg, float crouch) {
    if (mm <= 0) return;
    floorAway = mm;
    const float a = leanDeg * RAD, down = 48.4f * RAD + a;
    const float height = 33.5f + (legHeight(crouch) - 24) * cosf(a) - 51.5f * sinf(a);       // laser above the floor
    floorStep = (mm > 2000 ? 2000 : mm) * sinf(down) - height;
    deepCount_ = floorStep > 60 ? deepCount_ + 1 : 0;
    highCount_ = floorStep < -50 ? highCount_ + 1 : 0;
    if (deepCount_ > 1) drop = true; else if (deepCount_ == 0) drop = false;
    if (highCount_ > 1) lowThing = true; else if (highCount_ == 0) lowThing = false;
  }

 private:
  int nearCount_ = 0, deepCount_ = 0, highCount_ = 0;
};
