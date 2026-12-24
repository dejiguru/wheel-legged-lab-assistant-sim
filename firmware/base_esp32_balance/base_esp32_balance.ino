// LEO's main board (ESP32 NodeMCU-32S, Arduino ESP32 core 3.x). Library needed: "VL53L0X" by Pololu.
//
//   balance task, core 1, 500 times a second: sensors -> lean filters -> LeoControl -> motors and legs
//   loop(), low priority: serial lines (head_link.h) and the tuning page (tuner.h)
//
// Only the balance task touches control, the filters, the lasers and the settings in use (see leo_app.h).
#include <Arduino.h>
#include <Wire.h>
#include <Preferences.h>
#include <VL53L0X.h>
#include <driver/pulse_cnt.h>
#include <math.h>
#include <string.h>

#include "config.h"
#include "leo_app.h"
#include "leo_control.h"
#include "leo_sense.h"
#include "head_link.h"
#include "tuner.h"

static_assert(configTICK_RATE_HZ == 1000, "the balance task needs a 1 ms tick");

// ---------------------------------------------------------------- what the balance task owns
static LeoControl control;
static LeanFilter pitchFilter, rollFilter;
static Lasers eyes;
static Preferences prefs;

static float value[SETTINGS];                 // settings in use
static uint32_t dirtyBits = 0;                // settings that differ from the stored ones (one bit each)
static uint32_t saveBits = 0;                 // settings waiting to be written
static bool batteryEmpty = false;

struct Laser { VL53L0X dev; bool started = false, ok = false, reported = false; uint32_t lastMs = 0; };
static Laser laser[2];                        // 0 = front, 1 = floor
static int laserNow = 0, laserPhase = 0;

static pcnt_unit_handle_t encoder[2];         // 0 = left, 1 = right
static int rawCount[2] = {0, 0};
static int32_t wheelCount[2] = {0, 0};        // + = forward

static bool imuOk = false, gyroReady = false, restartFilters = false;
static int imuFails = 0;
static float gyroBias[3] = {0, 0, 0};

static bool moving = false, turning = false;  // a MOVE or TURN that can run out
static uint32_t moveMs = 0, turnMs = 0;
static float testPower[2] = {0, 0};
static uint32_t testStartMs = 0;
static bool testRunning = false;

static float volts = 0, voltsSmooth = 0;

// ---------------------------------------------------------------- what is shared with other tasks
static QueueHandle_t orderQueue = nullptr;
static portMUX_TYPE liveMux = portMUX_INITIALIZER_UNLOCKED;
static Live live = {};

static Sample record[RECORD_LEN];
static int recordNext = 0, recordUsed = 0;
static bool recording = false;
static GraphPoint graph[100];
static uint32_t graphCount = 0;               // points made since power on

bool sendOrder(OrderId id, float v, uint8_t index) {
  if (!orderQueue) return false;
  const Order o = {id, index, v};
  return xQueueSend(orderQueue, &o, 0) == pdTRUE;
}

Live readLive() {
  portENTER_CRITICAL(&liveMux);
  const Live copy = live;
  portEXIT_CRITICAL(&liveMux);
  return copy;
}

int recordCount() { return recordUsed; }
bool recordRunning() { return recording; }

Sample recordAt(int i) {
  Sample s = {};
  portENTER_CRITICAL(&liveMux);
  if (i >= 0 && i < recordUsed) s = record[(recordNext - recordUsed + i + RECORD_LEN) % RECORD_LEN];
  portEXIT_CRITICAL(&liveMux);
  return s;
}

// seq runs from 0 to graphSeq() - 1; only the last 100 are still there
uint32_t graphSeq() { return graphCount; }

GraphPoint graphAt(uint32_t seq) {
  portENTER_CRITICAL(&liveMux);
  const GraphPoint p = graph[seq % 100];
  portEXIT_CRITICAL(&liveMux);
  return p;
}

// ---------------------------------------------------------------- motors (XY-160D)
static void motorsBegin() {                   // the very first thing at power on: all off
  const int pins[6] = {PIN_ENA, PIN_IN1, PIN_IN2, PIN_ENB, PIN_IN3, PIN_IN4};
  for (int i = 0; i < 6; i++) { pinMode(pins[i], OUTPUT); digitalWrite(pins[i], LOW); }
  ledcAttach(PIN_ENA, MOTOR_PWM_HZ, MOTOR_PWM_BITS);
  ledcAttach(PIN_ENB, MOTOR_PWM_HZ, MOTOR_PWM_BITS);
  ledcWrite(PIN_ENA, 0);
  ledcWrite(PIN_ENB, 0);
}

static void motor(int en, int inA, int inB, float percent) {       // -100..100, + = forward
  percent = limit(percent, 100);
  digitalWrite(inA, percent > 0 ? HIGH : LOW);
  digitalWrite(inB, percent < 0 ? HIGH : LOW);
  ledcWrite(en, (uint32_t)(fabsf(percent) * ((1 << MOTOR_PWM_BITS) - 1) / 100.0f));
}

static void motors(float left, float right) {
  motor(PIN_ENA, PIN_IN1, PIN_IN2, value[S_FLIP_ML] > 0.5f ? -left : left);
  motor(PIN_ENB, PIN_IN3, PIN_IN4, value[S_FLIP_MR] > 0.5f ? -right : right);
}

// ---------------------------------------------------------------- leg servos
static void servo(int pin, float centreUs, float dir, float crouchDeg) {
  const float us = between(centreUs + dir * (crouchDeg - SERVO_REF_CROUCH) * SERVO_US_PER_DEG, SERVO_MIN_US, SERVO_MAX_US);
  ledcWrite(pin, (uint32_t)(us * SERVO_HZ * (1 << SERVO_BITS) / 1000000.0f));     // pulse as a part of the 20 ms
}

static void servos() {
  servo(PIN_SERVO_L, SERVO_L_CENTRE_US, SERVO_L_DIR, control.legL + value[S_TRIM_L]);
  servo(PIN_SERVO_R, SERVO_R_CENTRE_US, SERVO_R_DIR, control.legR + value[S_TRIM_R]);
}

// ---------------------------------------------------------------- encoders (hardware pulse counter, x4)
// The driver adds up the overflows in its interrupt. Registering a callback makes sure that interrupt is switched on.
static bool onCounterLimit(pcnt_unit_handle_t, const pcnt_watch_event_data_t *, void *) { return false; }

static void encoderBegin(int i, int pinA, int pinB) {
  pcnt_unit_config_t unit = {};
  unit.low_limit = -ENC_LIMIT;
  unit.high_limit = ENC_LIMIT;
  unit.flags.accum_count = 1;
  ESP_ERROR_CHECK(pcnt_new_unit(&unit, &encoder[i]));

  pcnt_glitch_filter_config_t filter = {};
  filter.max_glitch_ns = ENC_GLITCH_NS;
  ESP_ERROR_CHECK(pcnt_unit_set_glitch_filter(encoder[i], &filter));

  // two channels, each counting the edges of one wire and looking at the other: 4 counts per pulse
  pcnt_chan_config_t configA = {}, configB = {};
  configA.edge_gpio_num = pinA; configA.level_gpio_num = pinB;
  configB.edge_gpio_num = pinB; configB.level_gpio_num = pinA;
  pcnt_channel_handle_t a, b;
  ESP_ERROR_CHECK(pcnt_new_channel(encoder[i], &configA, &a));
  ESP_ERROR_CHECK(pcnt_new_channel(encoder[i], &configB, &b));
  pcnt_channel_set_edge_action(a, PCNT_CHANNEL_EDGE_ACTION_DECREASE, PCNT_CHANNEL_EDGE_ACTION_INCREASE);
  pcnt_channel_set_level_action(a, PCNT_CHANNEL_LEVEL_ACTION_KEEP, PCNT_CHANNEL_LEVEL_ACTION_INVERSE);
  pcnt_channel_set_edge_action(b, PCNT_CHANNEL_EDGE_ACTION_INCREASE, PCNT_CHANNEL_EDGE_ACTION_DECREASE);
  pcnt_channel_set_level_action(b, PCNT_CHANNEL_LEVEL_ACTION_KEEP, PCNT_CHANNEL_LEVEL_ACTION_INVERSE);

  pcnt_unit_add_watch_point(encoder[i], ENC_LIMIT);
  pcnt_unit_add_watch_point(encoder[i], -ENC_LIMIT);
  pcnt_event_callbacks_t calls = {};
  calls.on_reach = onCounterLimit;
  ESP_ERROR_CHECK(pcnt_unit_register_event_callbacks(encoder[i], &calls, nullptr));
  ESP_ERROR_CHECK(pcnt_unit_enable(encoder[i]));
  pcnt_unit_clear_count(encoder[i]);
  pcnt_unit_start(encoder[i]);
}

// We add up the changes, so flipping a counter on the page does not make the position jump.
static void readEncoders() {
  for (int i = 0; i < 2; i++) {
    int now = rawCount[i];
    pcnt_unit_get_count(encoder[i], &now);
    const int change = now - rawCount[i];
    rawCount[i] = now;
    wheelCount[i] += value[i == 0 ? S_FLIP_EL : S_FLIP_ER] > 0.5f ? -change : change;
  }
}

// ---------------------------------------------------------------- motion sensor MPU-6050
static bool mpuWrite(uint8_t reg, uint8_t v) {
  Wire.beginTransmission(MPU_ADDR);
  Wire.write(reg);
  Wire.write(v);
  return Wire.endTransmission() == 0;
}

static bool mpuStart() {
  return mpuWrite(0x6B, 0x09)          // wake up, use the gyro's clock, unused sensor off
      && mpuWrite(0x19, 0x00)          // 1000 samples a second
      && mpuWrite(0x1A, 0x02)          // low-pass filter about 94 Hz
      && mpuWrite(0x1B, 0x08)          // gyro +-500 deg/s
      && mpuWrite(0x1C, 0x08);         // accelerometer +-4 g
}

// acc in g, gyro in deg/s, in the sensor's axes
static bool mpuRead(float acc[3], float gyro[3]) {
  Wire.beginTransmission(MPU_ADDR);
  Wire.write((uint8_t)0x3B);
  if (Wire.endTransmission(false) != 0) return false;
  if (Wire.requestFrom(MPU_ADDR, (size_t)14) != 14) return false;
  uint8_t b[14];
  for (int i = 0; i < 14; i++) b[i] = Wire.read();
  for (int i = 0; i < 3; i++) {
    acc[i] = (int16_t)((b[2 * i] << 8) | b[2 * i + 1]) / 8192.0f;
    gyro[i] = (int16_t)((b[8 + 2 * i] << 8) | b[9 + 2 * i]) / 65.5f;          // bytes 6 and 7 are not used
  }
  // all zero: the sensor lost power for a moment and is asleep again, so count it as not answering
  return acc[0] != 0 || acc[1] != 0 || acc[2] != 0;
}

// Which way is which. The sensor lies flat: X forward, Y left, Z up. Turning about an axis is positive by the
// right-hand rule (thumb along the axis, the fingers show the + direction).
//   lean + = forward:     about +Y, the top (Z) goes towards the front (X). So lean rate = +gyro Y.
//                         Leaning forward by L, the accelerometer reads x = -sin L, z = cos L: L = atan2(-x, z).
//   roll + = left side up: about +X, the left side (Y) goes up. So roll rate = +gyro X.
//                         Rolled by R it reads y = sin R, z = cos R: R = atan2(y, z). We use sqrt(x*x + z*z) instead
//                         of z, so the roll stays near 0 (and not noisy) when he lies on his face or back.
//   turn + = left:        about +Z (seen from above, anticlockwise). So yaw rate = +gyro Z.
// atan2 works over the full circle for the lean, so lying on face or back is measured correctly.
static float accLean(const float a[3]) { return (value[S_FLIP_PITCH] > 0.5f ? -1 : 1) * atan2f(-a[0], a[2]) / RAD; }
static float accRoll(const float a[3]) { return (value[S_FLIP_ROLL] > 0.5f ? -1 : 1) * atan2f(a[1], sqrtf(a[0] * a[0] + a[2] * a[2])) / RAD; }

// Measure what the gyro reads while he does not move: 1 second of stillness, start again if he moves.
static void calibrateGyro(const float acc[3], const float gyro[3]) {
  static int n = 0;
  static float sum[3], accSum[3], lo[3], hi[3];
  if (n == 0) for (int i = 0; i < 3; i++) { sum[i] = accSum[i] = 0; lo[i] = hi[i] = gyro[i]; }
  const float force = sqrtf(acc[0] * acc[0] + acc[1] * acc[1] + acc[2] * acc[2]);
  bool still = force > 0.9f && force < 1.1f;
  for (int i = 0; i < 3; i++) {
    lo[i] = fminf(lo[i], gyro[i]);
    hi[i] = fmaxf(hi[i], gyro[i]);
    if (hi[i] - lo[i] > 3.0f) still = false;
    sum[i] += gyro[i];
    accSum[i] += acc[i];
  }
  if (!still) { n = 0; return; }
  if (++n < 500) return;
  for (int i = 0; i < 3; i++) { gyroBias[i] = sum[i] / n; accSum[i] /= n; }
  pitchFilter.begin(accLean(accSum), 0);           // the bias is taken off before the filters, so 0 here
  rollFilter.begin(accRoll(accSum), 0);
  gyroReady = true;
  n = 0;
}

// ---------------------------------------------------------------- lasers
static void laserStart(Laser &l, int xshut, uint8_t address) {
  pinMode(xshut, INPUT);                           // let go: the sensor's own resistor switches it on
  delay(10);
  l.dev.setBus(&Wire);
  l.dev.setTimeout(100);
  if (!l.dev.init()) {                             // keep a broken one off, so it cannot disturb the other
    pinMode(xshut, OUTPUT);
    digitalWrite(xshut, LOW);
    return;
  }
  l.dev.setAddress(address);
  l.dev.setMeasurementTimingBudget(LASER_BUDGET_US);
  l.dev.startContinuous();
  l.started = true;
}

static void lasersBegin() {
  pinMode(PIN_XSHUT_FRONT, OUTPUT); digitalWrite(PIN_XSHUT_FRONT, LOW);        // both off first
  pinMode(PIN_XSHUT_FLOOR, OUTPUT); digitalWrite(PIN_XSHUT_FLOOR, LOW);
  delay(10);
  laserStart(laser[0], PIN_XSHUT_FRONT, LASER_FRONT_ADDR);
  laserStart(laser[1], PIN_XSHUT_FLOOR, LASER_FLOOR_ADDR);
}

// At most one short I2C job per balance step: ask "ready?", or read the distance, or clear the flag.
// (The library's own read function waits for the sensor, so it is not used.)
static void laserStep() {
  Laser &l = laser[laserNow];
  if (!l.started) { laserNow = 1 - laserNow; laserPhase = 0; return; }
  if (laserPhase == 0) {
    const uint8_t s = l.dev.readReg(VL53L0X::RESULT_INTERRUPT_STATUS);
    if (l.dev.last_status == 0 && s != 0xFF && (s & 0x07)) laserPhase = 1;
    else laserNow = 1 - laserNow;
  } else if (laserPhase == 1) {
    const uint16_t mm = l.dev.readReg16Bit(VL53L0X::RESULT_RANGE_STATUS + 10);
    if (l.dev.last_status == 0 && mm != 0xFFFF) {
      l.lastMs = millis();
      if (laserNow == 0) eyes.sawFront(mm, control.speed);
      else if (gyroReady) eyes.sawFloor(mm, pitchFilter.angle - control.base, control.crouch);   // needs his lean
    }
    laserPhase = 2;
  } else {
    l.dev.writeReg(VL53L0X::SYSTEM_INTERRUPT_CLEAR, 0x01);
    laserPhase = 0;
    laserNow = 1 - laserNow;
  }
}

// Decides whether he may drive forward, and tells the head what changed.
static void laserRules() {
  for (int i = 0; i < 2; i++) {
    Laser &l = laser[i];
    l.ok = l.started && millis() - l.lastMs < LASER_SILENT_MS;
    if (!l.ok && !l.reported) { l.reported = true; pushEvent(EVT_SENSOR_LOST); }
  }
  const bool floorOn = value[S_FLOOR] > 0.5f;
  const bool ahead = eyes.thingAhead;
  const bool drop = floorOn && laser[1].ok && eyes.drop;
  const bool low = floorOn && laser[1].ok && eyes.lowThing;
  control.blockedAhead = ahead || drop || low || !laser[0].ok || (floorOn && !laser[1].ok);

  static bool wasAhead = false, wasDrop = false, wasLow = false;
  if (ahead && !wasAhead) pushEvent(EVT_OBSTACLE);
  if (drop && !wasDrop) pushEvent(EVT_DROP);
  if (low && !wasLow) pushEvent(EVT_LOW_THING);
  if (!ahead && !drop && !low && (wasAhead || wasDrop || wasLow)) pushEvent(EVT_CLEAR);
  wasAhead = ahead; wasDrop = drop; wasLow = low;
}

// ---------------------------------------------------------------- battery
static void batteryStep() {                        // 50 times a second
  const float now = analogReadMilliVolts(PIN_BATTERY) * 0.001f * BATTERY_DIVIDER;
  voltsSmooth += 0.05f * (now - voltsSmooth);
  volts = voltsSmooth < BATTERY_NOT_WIRED ? 0 : voltsSmooth;

  static int lowN = 0, emptyN = 0;
  static bool warned = false;
  lowN = volts > 0 && volts < BATTERY_LOW ? lowN + 1 : 0;
  emptyN = volts > 0 && volts < BATTERY_EMPTY ? emptyN + 1 : 0;
  if (lowN >= 250 && !warned) { warned = true; pushEvent(EVT_LOW_BATTERY); }
  if (emptyN >= 250 && !batteryEmpty) {            // stays until power off: a tired battery bounces back a little
    batteryEmpty = true;
    control.speedCap = fminf(value[S_SPEED], BATTERY_EMPTY_SPEED);    // slow, not off: off would make him fall
  }
}

// ---------------------------------------------------------------- settings
static void applySetting(int id, float v) {
  if (id < 0 || id >= SETTINGS || !isfinite(v)) return;
  v = between(v, SETTING[id].lo, SETTING[id].hi);
  if ((id == S_FLIP_PITCH || id == S_FLIP_ROLL) && v != value[id]) restartFilters = true;
  value[id] = v;
  switch (id) {
    case S_BASE: control.base = v; break;
    case S_STRENGTH: control.strength = v; break;
    case S_DAMPING: control.damping = v; break;
    case S_HOLD: control.hold = v; break;
    case S_SMART: control.smart = v > 0.5f; break;
    case S_SPEED: control.speedCap = batteryEmpty ? fminf(v, BATTERY_EMPTY_SPEED) : v; break;
    case S_ACCEL: control.accel = v; break;
    case S_STOP: eyes.stopAt = v; break;
    case S_TURN_P: control.turn.kp = v; break;
    case S_TURN_I: control.turn.ki = v; break;
    case S_LEVEL: control.levelGain = v; break;
    case S_SWAY: control.swayDeg = v; break;
    default: break;                                // trims, flips, floor and auto are read where they are used
  }
}

static void loadSettings() {
  prefs.begin("leo", false);
  for (int i = 0; i < SETTINGS; i++)
    applySetting(i, prefs.isKey(SETTING[i].key) ? prefs.getFloat(SETTING[i].key, SETTING[i].start) : SETTING[i].start);
  control.enabled = value[S_AUTO] > 0.5f;
  restartFilters = false;
}

// Writing flash stops the processor for a moment, so only while he does not balance, and one setting per step.
static void saveStep() {
  if (saveBits == 0 || control.state == BALANCING || control.state == GETTING_UP) return;
  for (int i = 0; i < SETTINGS; i++) {
    const uint32_t bit = 1UL << i;
    if (!(saveBits & bit)) continue;
    prefs.putFloat(SETTING[i].key, value[i]);
    saveBits &= ~bit;
    dirtyBits &= ~bit;
    return;
  }
}

// ---------------------------------------------------------------- orders
static void obey(const Order &o) {
  const float v = o.value;
  if (!isfinite(v)) return;
  switch (o.id) {
    case O_MOVE: control.askSpeed = limit(v, 0.5f); moving = true; moveMs = millis(); break;
    case O_TURN: control.turn.setRate(limit(v, 1) * TurnControl::MAX_RATE); turning = true; turnMs = millis(); break;
    case O_DIST: if (control.state == BALANCING) control.drive(limit(v, 5)); break;
    case O_TURNBY: if (control.state == BALANCING) control.turnBy(limit(v, 720)); break;
    case O_STOP: control.stop(); moving = turning = false; break;
    case O_HEIGHT: control.askCrouch = between(v, LEG_TALL, 62); break;
    case O_GESTURE: { const int m = (int)v; if (m >= SWAY && m <= DANCE) control.perform(m); break; }
    case O_CARGO: control.cargoGrams = between(v, 0, 1000); break;
    case O_ON:
      control.enabled = true;
      if (control.state == FALLEN) control.rest();          // so that he can be stood up by hand again
      break;
    case O_OFF: control.enabled = false; control.rest(); moving = turning = false; break;
    case O_GETUP:
      if (!control.enabled || !gyroReady || !imuOk) break;
      if (control.state == REST && fabsf(control.tilt) > 35) control.state = FALLEN;     // powered on while lying down
      control.getUp();
      break;
    case O_CAL: {
      const float base = control.calibrated();
      if (control.canCalibrate() && base >= SETTING[S_BASE].lo && base <= SETTING[S_BASE].hi) {
        applySetting(S_BASE, base);
        dirtyBits |= 1UL << S_BASE;
        saveBits |= 1UL << S_BASE;                 // written as soon as he does not balance
        pushEvent(EVT_CALIBRATED);
      } else pushEvent(EVT_NOT_CALIBRATED);
      break;
    }
    case O_SET:
      if (o.index < SETTINGS) {
        const float before = value[o.index];
        applySetting(o.index, v);
        if (value[o.index] != before) dirtyBits |= 1UL << o.index;
      }
      break;
    case O_SAVE: saveBits |= dirtyBits; break;
    case O_TEST_MOTOR:
      if (control.state == REST && !control.enabled && o.index < 2) {
        testPower[0] = testPower[1] = 0;
        testPower[o.index] = limit(v, 30);
        testStartMs = millis();
        testRunning = true;
      }
      break;
  }
}

// ---------------------------------------------------------------- what the others get to see
static int16_t pack(float v) { return (int16_t)lroundf(between(v, -32768, 32767)); }

static void recordStep(float yawRate, float left, float right) {      // every 4 ms
  static int tail = 0;
  static bool wasRecording = false;
  const bool active = control.state == BALANCING || control.state == GETTING_UP;
  if (active) tail = 250; else if (tail > 0) tail--;                 // 1 second more after a fall
  const bool on = active || tail > 0;

  portENTER_CRITICAL(&liveMux);
  if (on && !wasRecording && control.state == BALANCING) recordUsed = recordNext = 0;      // a new try
  recording = on;
  if (on) {
    Sample &s = record[recordNext];
    s.lean = pack(pitchFilter.angle * 100);
    s.rate = pack(pitchFilter.rate * 10);
    s.roll = pack(rollFilter.angle * 100);
    s.yaw = pack(yawRate * 10);
    s.speed = pack(control.speed * 1000);
    s.left = pack(left * 100);
    s.right = pack(right * 100);
    s.volts = pack(volts * 1000);
    s.crouch = pack(control.crouch * 100);
    s.countL = (int16_t)(wheelCount[0] & 0xFFFF);
    s.countR = (int16_t)(wheelCount[1] & 0xFFFF);
    recordNext = (recordNext + 1) % RECORD_LEN;
    if (recordUsed < RECORD_LEN) recordUsed++;
  }
  portEXIT_CRITICAL(&liveMux);
  wasRecording = on;
}

static void publish(float yawRate, float left, float right) {
  Live l = {};
  l.ms = millis();
  l.state = control.state;
  l.enabled = control.enabled;
  l.saved = dirtyBits == 0;
  l.savePending = saveBits != 0;
  l.ahead = eyes.thingAhead;
  l.drop = value[S_FLOOR] > 0.5f && laser[1].ok && eyes.drop;
  l.low = value[S_FLOOR] > 0.5f && laser[1].ok && eyes.lowThing;
  l.blind = control.blockedAhead && !(l.ahead || l.drop || l.low);
  l.imuOk = imuOk;
  l.frontOk = laser[0].ok;
  l.floorOk = laser[1].ok;
  l.lean = pitchFilter.angle;
  l.tilt = control.tilt;
  l.roll = rollFilter.angle;
  l.yaw = yawRate;
  l.speed = control.speed;
  l.left = left;
  l.right = right;
  l.volts = volts;
  l.front = laser[0].ok ? eyes.front : 0;
  l.floor = laser[1].ok ? eyes.floorAway : 0;
  l.crouch = control.crouch;
  l.slope = control.slopeDeg;
  l.load = control.loadGrams;
  l.legL = control.legL;
  l.legR = control.legR;
  l.countL = wheelCount[0];
  l.countR = wheelCount[1];
  memcpy(l.setting, value, sizeof(value));
  portENTER_CRITICAL(&liveMux);
  live = l;
  portEXIT_CRITICAL(&liveMux);
}

// ---------------------------------------------------------------- the balance task
static void balanceStep(uint32_t n) {
  Order o;
  for (int i = 0; i < 16 && xQueueReceive(orderQueue, &o, 0) == pdTRUE; i++) obey(o);
  if (moving && millis() - moveMs > COMMAND_TIMEOUT_MS) { control.askSpeed = 0; moving = false; }
  if (turning && millis() - turnMs > COMMAND_TIMEOUT_MS) { control.turn.setRate(0); turning = false; }

  float acc[3], gyro[3], yawRate = 0;
  const bool got = mpuRead(acc, gyro);
  readEncoders();
  if (n % 10 == 0) batteryStep();

  if (got) {
    imuFails = 0;
    if (!imuOk) { imuOk = true; restartFilters = true; }
  } else if (imuFails < 5 && ++imuFails == 5) {      // 5 times in a row: motors off
    imuOk = false;
    control.rest();
    pushEvent(EVT_SENSOR_LOST);
  }
  if (imuFails >= 5 && n % 250 == 0) {               // try to start it again (allowed to be slow: motors are off)
    Wire.end();
    Wire.begin(PIN_SDA, PIN_SCL, I2C_HZ);
    Wire.setTimeOut(I2C_WAIT_MS);
    mpuStart();
  }

  if (got && !gyroReady) calibrateGyro(acc, gyro);
  else if (got) {
    const float signLean = value[S_FLIP_PITCH] > 0.5f ? -1 : 1;
    const float signRoll = value[S_FLIP_ROLL] > 0.5f ? -1 : 1;
    const float signYaw = value[S_FLIP_YAW] > 0.5f ? -1 : 1;
    if (restartFilters) {
      pitchFilter.begin(accLean(acc), 0);
      rollFilter.begin(accRoll(acc), 0);
      restartFilters = false;
    }
    const float force = sqrtf(acc[0] * acc[0] + acc[1] * acc[1] + acc[2] * acc[2]);
    const float trust = control.trustAcc();
    pitchFilter.step(accLean(acc), signLean * (gyro[1] - gyroBias[1]), force, trust);
    rollFilter.step(accRoll(acc), signRoll * (gyro[0] - gyroBias[0]), force, trust);
    yawRate = signYaw * (gyro[2] - gyroBias[2]);

    control.step(pitchFilter.angle, pitchFilter.rate, rollFilter.angle, yawRate, (float)(wheelCount[0] + wheelCount[1]), volts);

    if (control.event != EV_NONE) {
      // EV_BALANCING .. EV_DONE are in the same order as EVT_BALANCING .. EVT_DONE
      pushEvent((HeadEvent)(control.event - EV_BALANCING));
      control.event = EV_NONE;
    }
  }

  laserStep();
  laserRules();

  // motors: the balance answer, or a test from the page, or off
  float left = 0, right = 0;
  if (testRunning && (millis() - testStartMs >= 1000 || control.state != REST || control.enabled)) testRunning = false;
  if (testRunning) { left = testPower[0]; right = testPower[1]; }
  else if (gyroReady && imuOk) { left = control.left; right = control.right; }
  motors(left, right);
  servos();

  if (n % 2 == 0) recordStep(yawRate, left, right);
  if (n % 10 == 0) {
    portENTER_CRITICAL(&liveMux);
    graph[graphCount % 100] = {pitchFilter.angle, control.speed, (left + right) / 2};
    graphCount++;
    portEXIT_CRITICAL(&liveMux);
  }
  publish(yawRate, left, right);
  saveStep();
}

static void balanceTask(void *) {
  laser[0].lastMs = laser[1].lastMs = millis();      // give the lasers their 300 ms from now
  TickType_t wake = xTaskGetTickCount();
  for (uint32_t n = 0;; n++) {
    // exactly every 2 ms; if a step ran late (flash, sensor restart), do not hurry to catch up
    if (xTaskDelayUntil(&wake, pdMS_TO_TICKS(2)) == pdFALSE) wake = xTaskGetTickCount();
    balanceStep(n);
  }
}

// ---------------------------------------------------------------- start
void setup() {
  motorsBegin();
  Serial.begin(BAUD);
  orderQueue = xQueueCreate(32, sizeof(Order));
  headBegin();
  loadSettings();
  if (!stanceSelfTest()) Serial.println("WARNING: the stance network gives wrong answers");

  Wire.begin(PIN_SDA, PIN_SCL, I2C_HZ);
  Wire.setTimeOut(I2C_WAIT_MS);
  imuOk = mpuStart();
  if (!imuOk) Serial.println("WARNING: the motion sensor does not answer");
  lasersBegin();

  encoderBegin(0, PIN_ENC_LA, PIN_ENC_LB);
  encoderBegin(1, PIN_ENC_RA, PIN_ENC_RB);

  voltsSmooth = analogReadMilliVolts(PIN_BATTERY) * 0.001f * BATTERY_DIVIDER;

  ledcAttach(PIN_SERVO_L, SERVO_HZ, SERVO_BITS);
  ledcAttach(PIN_SERVO_R, SERVO_HZ, SERVO_BITS);
  servos();

  xTaskCreatePinnedToCore(balanceTask, "balance", 8192, nullptr, configMAX_PRIORITIES - 2, nullptr, 1);
  WiFi.persistent(false);                      // Wi-Fi settings are not written to flash (that would pause the balance)
  if (TUNE_AT_BOOT) tunerBegin();
}

void loop() {
  headLoop();
  tunerLoop();
  delay(2);
}
