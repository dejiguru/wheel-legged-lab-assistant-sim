// The tuning page's web server: LEO makes his own Wi-Fi, the page is at http://192.168.4.1
// It runs from loop() at low priority. It only reads copies (readLive) and sends orders, so it cannot disturb balancing.
#pragma once
#include <WiFi.h>
#include <WebServer.h>
#include <stdarg.h>
#include "leo_app.h"
#include "config.h"           // TUNER_WIFI_NAME, TUNER_WIFI_PASSWORD (8 letters or more)
#include "tuner_page.h"

namespace tuner {

WebServer server(80);
bool running = false, routed = false;

// Answers are sent in small pieces, so no big String is ever built.
char buf[1024];
size_t used = 0;

void flushOut() {
  if (used) server.sendContent(buf, used);
  used = 0;
}
void add(const char *format, ...) {                  // one call must stay under 256 letters
  if (used > sizeof(buf) - 256) flushOut();
  va_list a;
  va_start(a, format);
  const int n = vsnprintf(buf + used, sizeof(buf) - used, format, a);
  va_end(a);
  if (n > 0) used += (size_t)n < sizeof(buf) - used ? (size_t)n : sizeof(buf) - used - 1;
}
void begin(const char *type) {
  used = 0;
  server.sendHeader("Cache-Control", "no-store");
  server.setContentLength(CONTENT_LENGTH_UNKNOWN);
  server.send(200, type, "");
}
void finish() {
  flushOut();
  server.sendContent("");                            // the empty piece ends the answer
}

float num(float v) { return isfinite(v) ? v : 0; }   // "nan" is not allowed in JSON
const char *yes(bool b) { return b ? "true" : "false"; }

void sendPage() { server.send_P(200, "text/html", TUNER_PAGE); }

// The texts in settings.h must not contain " or \ .
void sendSettings() {
  const Live d = readLive();
  begin("application/json");
  add("{\"demo\":false,\"settings\":[");
  for (int i = 0; i < SETTINGS; i++) {
    const Setting &s = SETTING[i];
    add("%s{\"key\":\"%s\",\"group\":\"%s\",", i ? "," : "", s.key, s.group);
    add("\"label\":\"%s\",\"help\":\"%s\",", s.label, s.help);
    add("\"lo\":%.6g,\"hi\":%.6g,\"step\":%.6g,\"start\":%.6g,\"value\":%.6g}", s.lo, s.hi, s.step, s.start, num(d.setting[i]));
  }
  add("]}");
  finish();
}

void sendLive() {
  const Live d = readLive();
  begin("application/json");
  add("{\"ms\":%lu,\"state\":%d,\"enabled\":%s,\"saved\":%s,", (unsigned long)d.ms, d.state, yes(d.enabled), yes(d.saved));
  add("\"savePending\":%s,\"ahead\":%s,\"drop\":%s,\"low\":%s,", yes(d.savePending), yes(d.ahead), yes(d.drop), yes(d.low));
  add("\"imuOk\":%s,\"frontOk\":%s,\"floorOk\":%s,", yes(d.imuOk), yes(d.frontOk), yes(d.floorOk));
  add("\"lean\":%.2f,\"tilt\":%.2f,\"roll\":%.2f,\"yaw\":%.1f,", num(d.lean), num(d.tilt), num(d.roll), num(d.yaw));
  add("\"speed\":%.3f,\"left\":%.1f,\"right\":%.1f,\"volts\":%.2f,", num(d.speed), num(d.left), num(d.right), num(d.volts));
  add("\"front\":%.0f,\"floor\":%.0f,\"crouch\":%.1f,\"slope\":%.1f,", num(d.front), num(d.floor), num(d.crouch), num(d.slope));
  add("\"load\":%.0f,\"legL\":%.1f,\"legR\":%.1f,", num(d.load), num(d.legL), num(d.legR));
  add("\"countL\":%ld,\"countR\":%ld,", (long)d.countL, (long)d.countR);
  add("\"rec\":%d,\"recording\":%s,\"set\":[", recordCount(), yes(recordRunning()));
  for (int i = 0; i < SETTINGS; i++) add("%s%.6g", i ? "," : "", num(d.setting[i]));

  // graph points the page has not seen yet; only 90 of the 100 kept, so none is overwritten while we read
  const uint32_t now = graphSeq(), oldest = now > 90 ? now - 90 : 0;
  uint32_t from = strtoul(server.arg("after").c_str(), nullptr, 10);
  if (from < oldest || from > now) from = oldest;    // from > now: the board was restarted
  add("],\"seq\":%lu,\"points\":[", (unsigned long)now);
  for (uint32_t q = from; q < now; q++) {
    const GraphPoint p = graphAt(q);
    add("%s[%.2f,%.3f,%.1f]", q > from ? "," : "", num(p.lean), num(p.speed), num(p.power));
  }
  add("]}");
  finish();
}

void refuse(int code, const char *why) {
  char a[120];
  snprintf(a, sizeof(a), "{\"ok\":false,\"why\":\"%s\"}", why);
  server.send(code, "application/json", a);
}

bool readNumber(const char *name, float &out) {
  const String s = server.arg(name);
  char *end = nullptr;
  out = strtof(s.c_str(), &end);
  return s.length() && *end == 0 && isfinite(out);
}

// Only these orders are taken from the page, each inside its limits.
void takeOrder() {
  const String name = server.arg("name");
  float value = 0, index = 0;
  if (!readNumber("value", value) || !readNumber("index", index)) return refuse(400, "Not a number.");
  if (index < 0 || index > 255 || index != (int)index) return refuse(400, "Wrong index.");
  const int i = (int)index;
  OrderId id;

  if (name == "on") id = O_ON;
  else if (name == "off") id = O_OFF;
  else if (name == "save") id = O_SAVE;
  else if (name == "cal") id = O_CAL;
  else if (name == "getup") id = O_GETUP;
  else if (name == "stop") id = O_STOP;
  else if (name == "height") {
    if (value < 36 || value > 62) return refuse(400, "Height is 36 to 62.");
    id = O_HEIGHT;
  } else if (name == "gesture") {
    if (value != 1 && value != 2 && value != 3) return refuse(400, "Unknown gesture.");
    id = O_GESTURE;
  } else if (name == "test") {
    if (i > 1 || value < -30 || value > 30) return refuse(400, "Wrong motor test.");
    const Live d = readLive();
    if (d.state != 0 || d.enabled) return refuse(400, "Press Motors off first.");
    id = O_TEST_MOTOR;
  } else if (name == "set") {
    if (i >= SETTINGS) return refuse(400, "Unknown setting.");
    const Setting &s = SETTING[i];
    if (value < s.lo - 0.001f || value > s.hi + 0.001f) return refuse(400, "Outside the limits.");
    if (s.lo == 0 && s.hi == 1 && s.step == 1 && value != 0 && value != 1) return refuse(400, "This is on or off.");
    value = value < s.lo ? s.lo : value > s.hi ? s.hi : value;
    id = O_SET;
  } else return refuse(400, "Unknown order.");

  if (!sendOrder(id, value, (uint8_t)i)) return refuse(503, "LEO is busy, try again.");
  server.send(200, "application/json", "{\"ok\":true}");
}

// The last 10 seconds as a table, read sample by sample, so no big buffer is needed.
// While recording runs the ring moves under our feet, so we only send it when it stands still.
void sendRecording() {
  if (recordRunning()) {
    server.send(503, "text/plain", "He is still recording. Hold him, press Motors off, wait a second and try again.");
    return;
  }
  const int n = recordCount();
  server.sendHeader("Content-Disposition", "attachment; filename=leo_recording.csv");
  begin("text/csv");
  add("time_s,lean_deg,lean_rate_dps,side_tilt_deg,turn_rate_dps,speed_mps,left_percent,right_percent,battery_v,crouch_deg,count_left,count_right\n");
  int32_t countL = 0, countR = 0;                    // counted from the first row
  int16_t wasL = 0, wasR = 0;
  // stops early if he starts balancing again while we send: that wipes the recording
  for (int i = 0; i < n && !recordRunning() && server.client().connected(); i++) {
    const Sample s = recordAt(i);
    if (i) {                                         // only the lowest 16 bits are stored: add up the small steps
      countL += (int16_t)(s.countL - wasL);
      countR += (int16_t)(s.countR - wasR);
    }
    wasL = s.countL;
    wasR = s.countR;
    add("%.3f,%.2f,%.1f,%.2f,%.1f,", i * 0.004f, s.lean / 100.0f, s.rate / 10.0f, s.roll / 100.0f, s.yaw / 10.0f);
    add("%.3f,%.2f,%.2f,%.3f,%.2f,", s.speed / 1000.0f, s.left / 100.0f, s.right / 100.0f, s.volts / 1000.0f, s.crouch / 100.0f);
    add("%ld,%ld\n", (long)countL, (long)countR);
  }
  finish();
}

}  // namespace tuner

void tunerBegin() {
  using namespace tuner;
  if (running) return;
  WiFi.mode(WIFI_AP);
  if (!WiFi.softAP(TUNER_WIFI_NAME, TUNER_WIFI_PASSWORD)) return;    // address: 192.168.4.1
  if (!routed) {                                     // only once, also after stop and begin
    server.on("/", HTTP_GET, sendPage);
    server.on("/settings", HTTP_GET, sendSettings);
    server.on("/live", HTTP_GET, sendLive);
    server.on("/order", HTTP_POST, takeOrder);
    server.on("/recording.csv", HTTP_GET, sendRecording);
    server.onNotFound([]() { tuner::server.send(404, "text/plain", "Not found"); });
    routed = true;
  }
  server.begin();
  running = true;
}

void tunerStop() {
  if (!tuner::running) return;
  tuner::server.stop();
  WiFi.softAPdisconnect(true);
  WiFi.mode(WIFI_OFF);
  tuner::running = false;
}

void tunerLoop() {
  if (tuner::running) tuner::server.handleClient();
}
