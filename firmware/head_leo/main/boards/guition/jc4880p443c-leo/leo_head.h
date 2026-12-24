// What the parts of the head's program share. See docs/HOW_THE_BOARDS_TALK.md.
#pragma once
#include <cstddef>
#include <cstdint>
#include <functional>
#include <memory>
#include <string>
#include <vector>

// --- the serial line to the main board (leo_link.cc) ---
struct BodyState {                      // the last TELEM line
  int64_t us = 0;                       // esp_timer time of that line; 0 = never
  int state = 0;                        // 0 resting, 1 balancing, 2 fallen, 3 getting up
  float lean = 0, roll = 0, yaw = 0, speed = 0, batt = 0, crouch = 40, slope = 0, load = 0;
  int front = 8190, floor = 0;          // mm
  bool ahead = false, drop = false, low = false, enabled = false;
  bool blind = false;                   // he does not drive forward because a laser gives no answer
};
void LinkStart();
void LinkSend(const std::string& line);                          // without the newline; from any task
BodyState LinkState();                                           // a safe copy
bool LinkAlive();                                                // a TELEM line came in the last second
void LinkOnEvent(std::function<void(const std::string&)> f);     // name only, for example "FALLEN"

// --- who is in charge (leo_brain.cc) ---
enum class Mode { Autonomous, Manual };
void BrainStart();
Mode BrainMode();
void BrainSetMode(Mode mode);                                    // also stops him; shows the PIN and address on the screen for Manual
void BrainStop();                                                // drop every goal and stop, from anywhere
void BrainRegisterTools();                                       // the voice tools (MCP)
void BrainTouched(int kind);                                     // 1 short touch, 2 long touch, 3 double touch

// --- face and screens (leo_face.cc); all callable from any task ---
// The class LeoDisplay (leo_face.h) replaces MipiLcdDisplay and has the same constructor. His eyes are the normal screen.
enum class Screen { Eyes, Chat, Status, Camera, Clock };         // Eyes = default
void ScreenShow(Screen s, int seconds = 0);                      // 0 = stay; otherwise back to Eyes after that time
Screen ScreenNow();
bool FaceSet(const std::string& feeling, int ms = 0);            // neutral happy love sad angry surprised thinking sleepy dizzy wink cool scared; 0 = stay
void FaceLook(float x, float y);                                 // where the eyes look: x -1 his left .. 1 his right, y -1 down .. 1 up
void FaceNote(const std::string& text, int seconds = 4);         // one short line under the eyes

// --- camera (leo_camera.cc): one owner of the sensor; voice, tracking and the joystick page all take frames from it ---
// raw: the same picture as RGB565, always there (the AI models read it directly).
// data: the JPEG, empty while nobody asked for JPEGs.
struct Jpeg { std::vector<uint8_t> data; int width = 0, height = 0; int64_t us = 0; std::shared_ptr<uint8_t> raw; };
bool CameraStart(void* i2c_bus);                                 // i2c_master_bus_handle_t
std::shared_ptr<const Jpeg> CameraLatest();                      // newest picture, may be null
void CameraWant(bool on, bool jpeg = true);                      // counts users; call off with the same jpeg as on. The sensor rests when nobody wants it

// --- joystick page (leo_manual.cc) ---
void ManualStart();                                              // starts the web server once Wi-Fi is up
std::string ManualUrl();                                         // for example http://192.168.1.23/  ; empty without Wi-Fi
std::string ManualPin();                                         // 4 digits, new at every power on
bool ManualConnected();
