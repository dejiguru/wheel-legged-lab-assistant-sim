// The serial line to the head (docs/HOW_THE_BOARDS_TALK.md). The same commands also work from the USB serial monitor.
// Everything here runs in loop(), never in the balance task: it only sends Orders and reads copies of Live.
// Nothing waits, and there is no String: one line is collected in a small array.
#pragma once
#include <Arduino.h>
#include <math.h>
#include <stdlib.h>
#include <string.h>
#include "config.h"
#include "leo_app.h"
#include "leo_control.h"              // the gesture numbers

// --- events: the balance task only puts a number in a queue, loop() writes the text ---
enum HeadEvent : uint8_t {
  EVT_BALANCING, EVT_FALLEN, EVT_UP, EVT_GETUP_FAILED, EVT_STALL, EVT_LIFTED, EVT_DONE,
  EVT_OBSTACLE, EVT_DROP, EVT_LOW_THING, EVT_CLEAR, EVT_LOW_BATTERY, EVT_SENSOR_LOST, EVT_CALIBRATED, EVT_NOT_CALIBRATED
};
static const char *const EVENT_NAME[] = {
  "BALANCING", "FALLEN", "UP", "GETUP_FAILED", "STALL", "LIFTED", "DONE",
  "OBSTACLE", "DROP", "LOW_THING", "CLEAR", "LOW_BATTERY", "SENSOR_LOST", "CALIBRATED", "NOT_CALIBRATED"
};
static QueueHandle_t eventQueue = nullptr;

inline void pushEvent(HeadEvent e) { if (eventQueue) xQueueSend(eventQueue, &e, 0); }     // never waits

// --- reading ---
struct LineReader { char text[48]; uint8_t n = 0; bool tooLong = false; };
static LineReader headLine, usbLine;

inline void headBegin() {
  eventQueue = xQueueCreate(16, sizeof(HeadEvent));
  Serial2.setRxBufferSize(512);
  Serial2.setTxBufferSize(512);                       // so that writing a line does not wait
  Serial2.begin(BAUD, SERIAL_8N1, PIN_HEAD_RX, PIN_HEAD_TX);
}

// One command, for example "MOVE 0.2". Unknown words and missing numbers are ignored.
inline void handleLine(char *line) {
  float v = 0;
  bool has = false;
  char *space = strchr(line, ' ');
  if (space) {
    *space = 0;                                       // line is now just the word
    char *end;
    v = strtof(space + 1, &end);
    has = end != space + 1 && *end == 0 && isfinite(v);      // letters after the number: a damaged line
  }
  auto is = [line](const char *word) { return strcmp(line, word) == 0; };

  if (is("MOVE")) { if (has) sendOrder(O_MOVE, v); }
  else if (is("TURN")) { if (has) sendOrder(O_TURN, v); }
  else if (is("DIST")) { if (has) sendOrder(O_DIST, v); }
  else if (is("TURNBY")) { if (has) sendOrder(O_TURNBY, v); }
  else if (is("STOP")) sendOrder(O_STOP);
  else if (is("CROUCH")) sendOrder(O_HEIGHT, 58);
  else if (is("STAND")) sendOrder(O_HEIGHT, 40);
  else if (is("HEIGHT")) { if (has) sendOrder(O_HEIGHT, v); }
  else if (is("SWAY")) sendOrder(O_GESTURE, SWAY);
  else if (is("BOUNCE")) sendOrder(O_GESTURE, BOUNCE);
  else if (is("DANCE")) sendOrder(O_GESTURE, DANCE);
  else if (is("CARGO")) { if (has) sendOrder(O_CARGO, v); }
  else if (is("ON")) sendOrder(O_ON);
  else if (is("OFF")) sendOrder(O_OFF);
  else if (is("GETUP")) sendOrder(O_GETUP);
  else if (is("CAL")) sendOrder(O_CAL);
  else if (is("TUNE") && has) { if (v > 0.5f) tunerBegin(); else tunerStop(); }
}

inline void readLines(Stream &port, LineReader &r) {
  for (int i = 0; i < 128 && port.available() > 0; i++) {       // a limit, so loop() is never held here
    const char c = (char)port.read();
    if (c == '\n') {
      if (!r.tooLong && r.n > 0) { r.text[r.n] = 0; handleLine(r.text); }
      r.n = 0;
      r.tooLong = false;
    } else if (c != '\r') {
      if (r.n < sizeof(r.text) - 1) r.text[r.n++] = c; else r.tooLong = true;
    }
  }
}

// --- writing ---
inline void sendTelemetry() {
  const Live l = readLive();
  char text[240];
  const int n = snprintf(text, sizeof(text),
    "TELEM state=%d lean=%.1f roll=%.1f yaw=%.1f speed=%.2f batt=%.1f front=%d floor=%d ahead=%d drop=%d low=%d "
    "crouch=%.0f slope=%.0f load=%.0f enabled=%d blind=%d\n",
    l.state, l.lean, l.roll, l.yaw, l.speed, l.volts, (int)l.front, (int)l.floor, (int)l.ahead, (int)l.drop, (int)l.low,
    l.crouch, l.slope, l.load, (int)l.enabled, (int)l.blind);
  if (n > 0 && n < (int)sizeof(text)) Serial2.write((const uint8_t *)text, n);
}

// Call often from loop().
inline void headLoop() {
  readLines(Serial2, headLine);
  readLines(Serial, usbLine);

  HeadEvent e;
  while (eventQueue && xQueueReceive(eventQueue, &e, 0) == pdTRUE) {
    Serial2.printf("\nEVENT %s\n", EVENT_NAME[e]);      // the first \n ends a half line, if there was one
    Serial.printf("EVENT %s\n", EVENT_NAME[e]);
  }

  static uint32_t last = 0;
  if (millis() - last >= 100) { last = millis(); sendTelemetry(); }
}
