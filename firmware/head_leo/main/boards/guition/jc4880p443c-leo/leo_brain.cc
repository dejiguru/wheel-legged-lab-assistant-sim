// Who is in charge. The language model gives goals; this file carries them out.
// See "Who is in charge" in docs/HOW_THE_BOARDS_TALK.md. Turn: positive = left.
#include "leo_ai.h"
#include "leo_head.h"
#include "application.h"
#include "mcp_server.h"

#include <esp_random.h>
#include <esp_timer.h>
#include <freertos/FreeRTOS.h>
#include <freertos/task.h>

#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <mutex>

namespace {

enum class Goal { None, Drive, Turn, Come, Follow, Look, Gesture, Touch };
enum class Fall { None, Waiting, Trying };
enum TouchMove { kSway, kBounce, kPeek };   // the three answers to a pat on the head

const int64_t kSecond = 1000000;
// How wide the person looks when he is near enough (about 1 m; it depends on the lens, tune on the robot).
// Not the height: closer than 3 m the head and the feet are outside the picture, so it says nothing there.
const float kNearWidth = 0.38f;
const int kNearMm = 800;                // or the front laser says so
const int64_t kBlockedWait = 10 * kSecond;  // following: how long he waits for the way to be free again
const float kLookTurns[] = {60, -120, 60};

std::atomic<bool> tapped{false};          // set by the touch task, used by the brain task
std::atomic<bool> manual_note_up{false};  // the address and PIN are on screen: do not cover them

// Everything below is used by several tasks: only touch it while holding `lock`.
std::mutex lock;
Mode mode = Mode::Autonomous;
Goal goal = Goal::None;
int64_t goal_end = 0;                   // every goal has a time limit
bool goal_forward = false;              // this goal drives forward
std::string last_result = "nothing yet";
std::string last_problem = "none";
float eyes_x = 0;                       // where the eyes were last told to look

bool person_seen = false;
float person_x = 0, person_width = 0;
int64_t person_us = 0, last_seen_us = 0;
float last_side = 0;
int64_t blocked_us = 0;                 // since when the way to the person is blocked, 0 = free

int look_step = 0;
bool look_saw_someone = false;
int64_t look_next = 0;

int touch_move = -1, touch_step = 0;
int64_t touch_next = 0, calm_until = 0;
int64_t older_tap = 0, newer_tap = 0;

Fall fall = Fall::None;
int64_t fall_us = 0, stable_us = 0;
int fall_tries = 0;

int64_t Now() { return esp_timer_get_time(); }

// The face functions are never called directly from here while `lock` is held: the screen code
// has its own lock and may ask the brain things. Xiaozhi's main task runs them a moment later.

// A feeling and, if wanted, a short line under the eyes.
void Show(const char* feeling, const std::string& note, int ms = 4000) {
    const std::string f = feeling;
    const std::string line = manual_note_up ? std::string() : note;
    Application::GetInstance().Schedule([f, line, ms]() {
        FaceSet(f, ms);
        if (!line.empty()) {
            FaceNote(line, ms / 1000);
        }
    });
}

// Move the eyes: x -1 = his left, 1 = his right.
void Look(float x) {
    x = roundf(x * 5) / 5;               // only bother the screen for real changes
    if (x == eyes_x) {
        return;
    }
    eyes_x = x;
    Application::GetInstance().Schedule([x]() { FaceLook(x, 0); });
}

void SendNumber(const char* word, float value) {
    char line[24];
    snprintf(line, sizeof(line), "%s %.2f", word, value);
    LinkSend(line);
}

// --- the functions below expect `lock` to be held ---

void EndGoal(const std::string& result, bool send_stop) {
    if (goal == Goal::None) {
        return;
    }
    if (goal != Goal::Touch) {
        last_result = result;            // a pat on the head is not a job
    }
    goal = Goal::None;
    Look(0);
    if (send_stop) {
        LinkSend("STOP");
    }
}

void StartGoal(Goal g, float seconds, bool forward) {
    LinkSend("STOP");                    // ends whatever he was doing before
    Look(0);
    goal = g;
    goal_forward = forward;
    goal_end = Now() + static_cast<int64_t>(seconds * kSecond);
    if (g != Goal::Touch) {
        last_result = "still going";
    }
}

// The main board refuses to drive forward.
bool Blocked(const BodyState& b) { return b.ahead || b.drop || b.low || b.blind; }

// Lying down. After a fall the state stays "fallen" when somebody picks him up, so the lean tells it.
bool Lying(const BodyState& b) { return b.state == 2 && fabsf(b.lean) > 35; }

// Empty = he may move. Otherwise the reason why not.
std::string WhyNotMove(bool forward) {
    if (mode == Mode::Manual) return "manual control is on";
    if (!LinkAlive()) return "my main board is not connected, so I cannot move";
    const BodyState b = LinkState();
    if (b.state == 2) return "I have fallen over";
    if (b.state == 3) return "I am still getting up";
    if (b.state != 1) return "my motors are off; hold me upright and still, and ask me to stand up";
    if (forward && b.ahead) return "something is in front of me";
    if (forward && b.drop) return "there is a drop in front of me";
    if (forward && b.low) return "there is something low in front of me";
    if (forward && b.blind) return "one of my distance lasers does not work, so I do not drive forward";
    return "";
}

// The owner check. It starts by itself once a face model is loaded and an owner is saved.
// Everybody may talk to him, and everybody may say stop.
std::string NotOwner() {
    if (!AiReady(AiSlot::Owner) || !AiOwnerSaved() || AiSeesOwner()) return "";
    return "only my owner may move me, and I do not see my owner right now";
}

// Somebody patted his head once.
void Pat() {
    const int64_t now = Now();
    if (older_tap != 0 && now - older_tap < 5 * kSecond) {   // third pat within 5 s
        older_tap = newer_tap = 0;
        calm_until = now + 10 * kSecond;
        Show("dizzy", "", 4000);
        return;
    }
    older_tap = newer_tap;
    newer_tap = now;

    static const char* const kFeelings[] = {"happy", "love", "surprised"};
    Show(kFeelings[esp_random() % 3], "", 2500);

    if (now < calm_until || goal != Goal::None || fall != Fall::None || !WhyNotMove(false).empty()) {
        return;                          // only the face reacts
    }
    // a random move, never the same twice in a row
    touch_move = touch_move < 0 ? esp_random() % 3 : (touch_move + 1 + esp_random() % 2) % 3;
    if (touch_move == kSway) {
        StartGoal(Goal::Touch, 2, false);
        LinkSend("SWAY");
    } else if (touch_move == kBounce) {
        StartGoal(Goal::Touch, 3, false);
        LinkSend("BOUNCE");
    } else {
        StartGoal(Goal::Touch, 5, false);
        LinkSend("TURNBY 15");
        Look(-1);
        touch_step = 1;
        touch_next = now + 3 * kSecond / 2;
    }
}

// Second half of the small look: turn back.
void PeekNext() {
    if (touch_step == 1) {
        LinkSend("TURNBY -15");
        Look(1);
        touch_step = 2;
        touch_next = Now() + 3 * kSecond / 2;
    } else {
        EndGoal("", false);
    }
}

// Follow and come to me: keep the person in the middle and at a good distance.
void PersonStep() {
    const int64_t now = Now();
    if (person_seen && now - person_us < 700000) {
        last_seen_us = now;
        last_side = person_x;
        Look(person_x);
        const float turn = fabsf(person_x) > 0.15f ? std::clamp(-0.6f * person_x, -0.5f, 0.5f) : 0.0f;
        const BodyState b = LinkState();
        const bool centred = fabsf(person_x) < 0.35f;
        const bool near = person_width > kNearWidth - 0.04f || (centred && b.front > 0 && b.front < kNearMm);
        float speed = 0;                 // never backwards: there is no laser behind
        if (!near && fabsf(person_x) < 0.5f) {
            speed = std::min(0.3f, (kNearWidth - person_width) * 1.5f);
        }
        if (goal == Goal::Come && near && centred) {
            EndGoal("I reached you", true);
            Show("happy", "Here I am");
            return;
        }
        SendNumber("MOVE", speed);
        SendNumber("TURN", turn);
        return;
    }
    // lost: stop, then turn towards where the person was last
    if (now - last_seen_us > 14 * kSecond) {      // time for one full turn
        EndGoal("I lost sight of you and gave up", true);
        Show("sad", "I lost you");
        return;
    }
    float turn = 0;
    if (now - last_seen_us > kSecond / 2) {
        turn = last_side > 0 ? -0.3f : 0.3f;
        Look(last_side > 0 ? 1.0f : -1.0f);
    }
    SendNumber("MOVE", 0);
    SendNumber("TURN", turn);
}

void LookStep() {
    const int64_t now = Now();
    if (now < look_next) {
        return;                          // turning, or standing and looking
    }
    if (look_step == 3) {
        EndGoal(look_saw_someone ? "I looked around and saw a person" : "I finished looking around", true);
        return;
    }
    SendNumber("TURNBY", kLookTurns[look_step]);
    Look(kLookTurns[look_step] > 0 ? -1.0f : 1.0f);
    look_step++;
    look_next = now + 6 * kSecond;       // DONE shortens this
}

// Fallen: wait 2 s, try to get up, at most twice, then ask for help.
void FallStep() {
    const int64_t now = Now();
    if (fall == Fall::None) {
        // after 10 s of good balance the next fall gets two new tries
        if (fall_tries > 0 && LinkAlive() && LinkState().state == 1) {
            if (stable_us == 0) stable_us = now;
            if (now - stable_us > 10 * kSecond) fall_tries = 0;
        } else {
            stable_us = 0;
        }
        return;
    }
    stable_us = 0;
    if (mode == Mode::Manual || !LinkAlive()) {
        return;
    }
    if (fall == Fall::Waiting && now - fall_us > 2 * kSecond) {
        const BodyState b = LinkState();
        if (!Lying(b)) {                 // somebody picked him up: no wheels turning in their hands
            fall = Fall::None;
            if (b.state == 2) Show("surprised", "Hold me upright and say stand up", 10000);
        } else if (fall_tries >= 2) {
            fall = Fall::None;
            last_problem = "fallen and could not get up";
            Show("sad", "Please help me up", 30000);
        } else {
            LinkSend("GETUP");
            fall_tries++;
            fall = Fall::Trying;
            fall_us = now;
        }
    } else if (fall == Fall::Trying && now - fall_us > 8 * kSecond) {
        fall = Fall::Waiting;            // no answer came
        fall_us = now;
    }
}

void Tick() {
    std::lock_guard<std::mutex> guard(lock);
    FallStep();
    if (tapped.exchange(false)) {
        Pat();
    }
    if (goal == Goal::None) {
        return;
    }
    if (!LinkAlive()) {
        EndGoal("I lost the connection to my main board", true);
        return;
    }
    const BodyState b = LinkState();
    // On the way to a person he waits when something is in between; the main board keeps him from driving into it.
    if (!Blocked(b)) blocked_us = 0; else if (blocked_us == 0) blocked_us = Now();
    if (b.state != 1) {
        EndGoal("stopped because I am not balancing", true);
    } else if (goal == Goal::Drive && goal_forward && Blocked(b)) {
        EndGoal("stopped early: the way ahead is not safe", true);
    } else if (goal_forward && blocked_us != 0 && Now() - blocked_us > kBlockedWait) {
        EndGoal("gave up: the way to you stayed blocked", true);
        Show("sad", "I cannot get to you");
    } else if (Now() > goal_end) {
        EndGoal(goal == Goal::Gesture ? "done" : "stopped because it took too long", true);
    } else if (goal == Goal::Follow || goal == Goal::Come) {
        PersonStep();
    } else if (goal == Goal::Look) {
        LookStep();
    } else if (goal == Goal::Touch && touch_move == kPeek && Now() > touch_next) {
        PeekNext();
    }
}

// A line "EVENT name" from the main board.
void OnEvent(const std::string& name) {
    std::lock_guard<std::mutex> guard(lock);
    if (name == "DONE") {
        if (goal == Goal::Look) {
            Look(0);
            look_next = Now() + 3 * kSecond / 2;   // stand and look for a moment
        } else if (goal == Goal::Touch && touch_move == kPeek) {
            PeekNext();
        } else if (goal == Goal::Drive || goal == Goal::Turn) {
            const BodyState b = LinkState();
            const bool blocked = goal_forward && Blocked(b);
            EndGoal(blocked ? "stopped early: the way ahead is not safe" : "done", false);
        }
    } else if (name == "FALLEN") {
        EndGoal("I fell over", true);
        last_problem = "fell over";
        fall = Fall::Waiting;
        fall_us = Now();
        Show("sad", "I fell over");
    } else if (name == "UP") {
        fall = Fall::None;
        Show("happy", "I am up again");
    } else if (name == "BALANCING") {
        fall = Fall::None;
        Show("neutral", "");
    } else if (name == "GETUP_FAILED") {
        if (fall == Fall::Trying) {
            fall = Fall::Waiting;
            fall_us = Now();
        }
    } else if (name == "OBSTACLE" || name == "LOW_THING" || name == "DROP") {
        const bool drop = name == "DROP";
        last_problem = drop ? "found a drop ahead" : "something was in the way";
        if (goal == Goal::Drive && goal_forward) {      // turning may carry on, and following waits (see Tick)
            EndGoal(last_problem, true);
        }
        Show(drop ? "scared" : "surprised", drop ? "Edge ahead, I stopped" : "Something is in my way");
    } else if (name == "LIFTED") {       // motors stay off until "stand up" sends ON
        EndGoal("I was picked up", true);
        last_problem = "picked up, motors off";
        fall = Fall::None;
        Show("surprised", "Put me down, hold me upright and say stand up", 10000);
    } else if (name == "STALL") {        // the same here
        EndGoal("my wheels were stuck", true);
        last_problem = "wheels stuck, motors off";
        fall = Fall::None;
        Show("surprised", "Wheels stuck. Free me, hold me upright and say stand up", 10000);
    } else if (name == "LOW_BATTERY") {
        EndGoal("stopped because the battery is low", true);
        last_problem = "battery low";
        Show("sleepy", "Battery low, please charge me", 15000);
    } else if (name == "SENSOR_LOST") {
        EndGoal("stopped because a sensor stopped working", true);
        last_problem = "a sensor stopped working";
        Show("sad", "A sensor stopped working", 10000);
    } else if (name == "CALIBRATED") {
        Show("happy", "Balance saved");
    } else if (name == "NOT_CALIBRATED") {
        Show("sad", "Balance not saved");
    }
}

void BrainTask(void*) {
    bool camera_wanted = false;
    while (true) {
        Tick();
        bool want;
        {
            std::lock_guard<std::mutex> guard(lock);
            want = goal == Goal::Follow || goal == Goal::Come || goal == Goal::Look;
        }
        if (want != camera_wanted) {     // CameraWant counts users, so call it only on a change
            camera_wanted = want;
            CameraWant(want, false);
        }
        vTaskDelay(pdMS_TO_TICKS(50));   // 20 times a second: he answers a new picture sooner
    }
}

// --- what the voice tools do ---

ToolResult Refuse(const std::string& why) {
    return std::unexpected("Cannot: " + why);
}

ToolResult DriveBy(float metres) {
    const std::string stranger = NotOwner();
    if (!stranger.empty()) return Refuse(stranger);
    std::lock_guard<std::mutex> guard(lock);
    const std::string why = WhyNotMove(metres > 0);
    if (!why.empty()) return Refuse(why);
    if (fabsf(metres) < 0.05f) return Refuse("that distance is too small");
    StartGoal(Goal::Drive, fabsf(metres) / 0.1f + 6, metres > 0);
    SendNumber("DIST", metres);
    return std::string("Started driving. It is not finished yet; get_status tells how it ended.");
}

ToolResult MoveDistance(const PropertyList& properties) {
    return DriveBy(static_cast<float>(properties["metres"].value<double>()));
}

ToolResult TurnBy(float degrees) {
    const std::string stranger = NotOwner();
    if (!stranger.empty()) return Refuse(stranger);
    std::lock_guard<std::mutex> guard(lock);
    const std::string why = WhyNotMove(false);
    if (!why.empty()) return Refuse(why);
    if (fabsf(degrees) < 1) return Refuse("that angle is too small");
    StartGoal(Goal::Turn, fabsf(degrees) / 30 + 5, false);
    SendNumber("TURNBY", degrees);
    Look(degrees > 0 ? -1.0f : 1.0f);
    return std::string("Started turning.");
}

ToolResult TurnAngle(const PropertyList& properties) {
    return TurnBy(static_cast<float>(properties["degrees"].value<double>()));
}

ToolResult StartPersonGoal(Goal g) {
    const std::string stranger = NotOwner();
    if (!stranger.empty()) return Refuse(stranger);
    std::lock_guard<std::mutex> guard(lock);
    if (!AiReady(AiSlot::Person)) {
        return Refuse("I cannot follow or come to people yet: my person detector is not ready");
    }
    // Something in front is no reason to refuse: it may be the person who asks. A dead laser is.
    const std::string why = WhyNotMove(LinkState().blind);
    if (!why.empty()) return Refuse(why);
    blocked_us = 0;
    StartGoal(g, g == Goal::Follow ? 300 : 40, true);
    last_seen_us = Now();
    last_side = 0;
    return std::string(g == Goal::Follow ? "Started following. I will say on screen if I lose you."
                                         : "Looking for you and coming over. Not there yet.");
}

ToolResult StartLooking() {
    const std::string stranger = NotOwner();
    if (!stranger.empty()) return Refuse(stranger);
    std::lock_guard<std::mutex> guard(lock);
    const std::string why = WhyNotMove(false);
    if (!why.empty()) return Refuse(why);
    StartGoal(Goal::Look, 30, false);
    look_step = 0;
    look_saw_someone = false;
    look_next = Now();
    return std::string(AiReady(AiSlot::Person)
        ? "Started looking around. get_status tells whether I saw a person."
        : "Started turning to look around. I cannot recognise people by myself yet; take a photo to describe what is there.");
}

ToolResult LookAround(const PropertyList&) { return StartLooking(); }

ToolResult Act(const std::string& action) {
    const std::string stranger = NotOwner();
    if (!stranger.empty()) return Refuse(stranger);
    std::lock_guard<std::mutex> guard(lock);
    if (mode == Mode::Manual) return Refuse("manual control is on");
    if (!LinkAlive()) return Refuse("my main board is not connected, so I cannot move");
    const BodyState b = LinkState();

    if (action == "get_up" || (action == "stand" && Lying(b))) {
        if (b.state != 2) return Refuse("I am not lying down");
        LinkSend("GETUP");
        fall = Fall::Trying;
        fall_tries = 1;
        fall_us = Now();
        return std::string("Trying to get up.");
    }
    if (action == "crouch") {
        if (b.state == 2 || b.state == 3) return Refuse("I have fallen over or am getting up");
        LinkSend("CROUCH");
        return std::string("Crouching down.");
    }
    if (action == "stand") {
        if (b.state == 3) return Refuse("I am still getting up");
        fall = Fall::None;               // somebody holds him: no getting up by himself
        LinkSend("ON");                  // allow balancing again, for example after being picked up
        LinkSend("STAND");
        if (!b.enabled || b.state != 1) {
            return std::string("My motors are allowed again. Tell the user to hold me upright and still "
                               "for one second; I am not balancing until then.");
        }
        return std::string("Standing up to normal height.");
    }

    float seconds = 0;                   // how long the main board's gesture lasts, plus a little
    std::string command;
    if (action == "sway") { seconds = 7; command = "SWAY"; }
    else if (action == "bounce") { seconds = 3; command = "BOUNCE"; }
    else if (action == "dance") { seconds = 10; command = "DANCE"; }
    else return Refuse("I only know sway, bounce, dance, crouch, stand and get_up");

    const std::string why = WhyNotMove(false);
    if (!why.empty()) return Refuse(why);
    StartGoal(Goal::Gesture, seconds, false);
    LinkSend(command);
    return "Started the " + action + ".";
}

ToolResult DoAction(const PropertyList& properties) { return Act(properties["action"].value<std::string>()); }

ToolResult Carry(int grams) {
    if (!LinkAlive()) return Refuse("my main board is not connected");
    LinkSend("CARGO " + std::to_string(grams));
    return "Told my body there are " + std::to_string(grams) + " grams on the tray.";
}

ToolResult CargoMode(const PropertyList& properties) { return Carry(properties["grams"].value<int>()); }

std::string Distance(int mm) {
    if (mm == 0) return "sensor not working";
    if (mm >= 8190) return "nothing in reach";
    return std::to_string(mm) + " mm";
}

ToolResult GetStatus(const PropertyList&) {
    std::lock_guard<std::mutex> guard(lock);
    std::string s = mode == Mode::Manual ? "mode: manual control. " : "mode: autonomous. ";
    s += "last job: " + last_result + ". last problem: " + last_problem + ". ";
    s += "AI models in my head: " + AiReport() + ". ";
    if (!LinkAlive()) {
        return s + "Main board: NOT connected, so battery and sensors are unknown and I cannot move.";
    }
    const BodyState b = LinkState();
    static const char* const kStates[] = {"resting with motors off", "balancing", "fallen", "getting up"};
    s += std::string("body: ") + (b.state >= 0 && b.state <= 3 ? kStates[b.state] : "unknown") + ". ";
    char text[120];
    if (b.batt > 0) {
        snprintf(text, sizeof(text), "battery: %.1f volts. ", b.batt);
        s += text;
    } else {
        s += "battery: unknown. ";
    }
    s += "front laser: " + Distance(b.front) + ". floor laser: " + Distance(b.floor) + ". ";
    if (b.ahead) s += "blocked: something ahead. ";
    if (b.drop) s += "blocked: drop ahead. ";
    if (b.low) s += "blocked: low thing ahead. ";
    if (b.blind) s += "blocked: a laser does not work, so no driving forward. ";
    snprintf(text, sizeof(text), "slope: %.0f degrees. load estimate: %.0f grams.", b.slope, b.load);
    s += text;
    return s;
}

ToolResult WhoIsHere(const PropertyList&) {
    if (!AiReady(AiSlot::Owner)) return Refuse("I cannot recognise faces yet: that model is not loaded");
    if (!AiOwnerSaved()) return std::string("I have not learned my owner's face yet.");
    return std::string(AiSeesOwner() ? "I see my owner." : "I do not see my owner.");
}

ToolResult EnrollOwner(const PropertyList&) {
    if (!AiReady(AiSlot::Owner)) return Refuse("I cannot recognise faces yet: that model is not loaded");
    if (AiOwnerSaved() && !AiSeesOwner()) return Refuse("only my owner may change that, and I do not see my owner");
    if (!AiEnrollOwner()) return Refuse("I could not see your face clearly; look at me and try again");
    return std::string("I saved this face as my owner.");
}

ToolResult SwitchManual(bool on) {
    if (!on) {
        BrainSetMode(Mode::Autonomous);
        return std::string("Manual control is off. I am autonomous again.");
    }
    const std::string stranger = NotOwner();
    if (!stranger.empty()) return Refuse(stranger);
    const std::string url = ManualUrl();
    if (url.empty()) return Refuse("the joystick page is not running, I may have no Wi-Fi");
    BrainSetMode(Mode::Manual);
    return "Manual control is on. Open " + url + " on a phone on the same Wi-Fi and enter PIN " + ManualPin() + ".";
}

ToolResult ManualControl(const PropertyList& properties) { return SwitchManual(properties["on"].value<bool>()); }

ToolResult OpenScreen(const std::string& name, int seconds) {
    Screen screen;
    if (name == "eyes") screen = Screen::Eyes;
    else if (name == "chat") screen = Screen::Chat;
    else if (name == "status") screen = Screen::Status;
    else if (name == "camera") screen = Screen::Camera;
    else if (name == "clock") screen = Screen::Clock;
    else return Refuse("the screens are eyes, chat, status, camera and clock");
    ScreenShow(screen, seconds);
    return "Showing the " + name + " screen.";
}

ToolResult ShowScreen(const PropertyList& properties) {
    return OpenScreen(properties["screen"].value<std::string>(), properties["seconds"].value<int>());
}

ToolResult MakeFace(const std::string& feeling) {
    if (!FaceSet(feeling, 5000)) return Refuse("I do not have that face");
    return "Showing a " + feeling + " face.";
}

ToolResult SetFace(const PropertyList& properties) { return MakeFace(properties["feeling"].value<std::string>()); }

// One action from leo_words.cc, in Xiaozhi's main task (like the voice tools).
ToolResult Do(const std::string& action) {
    const size_t space = action.find(' ');
    const std::string verb = action.substr(0, space);
    const std::string rest = space == std::string::npos ? "" : action.substr(space + 1);
    const float number = strtof(rest.c_str(), nullptr);
    if (verb == "follow") return StartPersonGoal(Goal::Follow);
    if (verb == "come") return StartPersonGoal(Goal::Come);
    if (verb == "look") return StartLooking();
    if (verb == "forward") return DriveBy(number);
    if (verb == "back") return DriveBy(-number);
    if (verb == "turn") return TurnBy(number);
    if (verb == "act") return Act(rest);
    if (verb == "cargo") return Carry(static_cast<int>(number));
    if (verb == "manual") return SwitchManual(rest == "on");
    if (verb == "screen") return OpenScreen(rest, 30);
    if (verb == "face") return MakeFace(rest);
    return Refuse("I do not know that action");
}

}  // namespace

void BrainSeesPerson(bool seen, float x, float width) {
    std::lock_guard<std::mutex> guard(lock);
    person_seen = seen;
    if (seen) {
        person_x = x;
        person_width = width;
        person_us = Now();
        if (goal == Goal::Look) look_saw_someone = true;
    }
}

// What the eyes (the AI models) should do now.
EyesJob BrainEyesJob() {
    const BodyState b = LinkState();
    std::lock_guard<std::mutex> guard(lock);
    if (mode == Mode::Manual || b.state == 2 || b.state == 3) return EyesJob::Nothing;
    if (goal == Goal::None) return EyesJob::Meet;
    const bool person = goal == Goal::Follow || goal == Goal::Come || goal == Goal::Look;
    return person ? EyesJob::Track : EyesJob::Busy;                  // an open palm must stop any job
}

// A word heard without the internet, or a hand sign. From any task.
void BrainDo(const std::string& action, const std::string& why) {
    if (action == "stop") {              // at once, not after what the main task is doing
        BrainStop();
        Show("neutral", "Stopped");
        return;
    }
    Application::GetInstance().Schedule([action, why]() {
        const ToolResult result = Do(action);
        const bool manual_on = action == "manual on" && result.has_value();     // the PIN stays on screen
        if (!manual_on) FaceNote(result.has_value() ? why : result.error(), 4);
    });
}

void BrainStart() {
    LinkOnEvent(OnEvent);
    xTaskCreate(BrainTask, "leo_brain", 4096, nullptr, 4, nullptr);
}

Mode BrainMode() {
    std::lock_guard<std::mutex> guard(lock);
    return mode;
}

void BrainStop() {
    std::lock_guard<std::mutex> guard(lock);
    EndGoal("stopped", false);
    fall = Fall::None;                   // also cancels a waiting get-up
    tapped = false;
    LinkSend("STOP");
}

void BrainSetMode(Mode new_mode) {
    BrainStop();
    {
        std::lock_guard<std::mutex> guard(lock);
        mode = new_mode;
    }
    manual_note_up = new_mode == Mode::Manual;
    if (new_mode == Mode::Manual) {
        std::string address = ManualUrl();
        if (address.rfind("http://", 0) == 0) address.erase(0, 7);     // keep the line short
        if (!address.empty() && address.back() == '/') address.pop_back();
        const std::string line = address + "  PIN " + ManualPin();
        Application::GetInstance().Schedule([line]() {
            ScreenShow(Screen::Status);
            FaceSet("cool", 4000);
            FaceNote(line, 0);           // 0 = stays
        });
    } else {
        Application::GetInstance().Schedule([]() {
            ScreenShow(Screen::Eyes);
            FaceNote("Autonomous", 3);
        });
    }
}

void BrainTouched(int kind) {
    if (kind == 3) {
        Application::GetInstance().ToggleChatState();
    } else if (kind == 2) {
        BrainStop();
        Show("neutral", LinkAlive() ? "Stopped" : "My body is not connected");
    } else if (kind == 1) {
        tapped = true;                   // the brain task reacts
    }
}

void BrainRegisterTools() {
    auto& mcp = McpServer::GetInstance();

    mcp.AddTool("self.robot.move_distance",
        "Drive the robot straight by a distance. Positive metres = forward, negative = backward. "
        "Use for 'go forward one metre' or 'back up a bit'. The answer only says it started, not that he arrived.",
        PropertyList({Property("metres", kPropertyTypeNumber, -3.0, 3.0)}), MoveDistance);

    mcp.AddTool("self.robot.turn_angle",
        "Turn on the spot. Positive degrees = LEFT, negative = RIGHT. 'Turn around' is 180.",
        PropertyList({Property("degrees", kPropertyTypeNumber, -360.0, 360.0)}), TurnAngle);

    mcp.AddTool("self.robot.stop",
        "Stop all driving, turning, following and dancing at once. Use whenever the user says stop or wait.",
        PropertyList(), [](const PropertyList&) -> ToolResult {
            BrainStop();
            if (!LinkAlive()) return std::string("My main board is not connected, so I am not moving.");
            return std::string("Stop sent.");
        });

    mcp.AddTool("self.robot.follow_person",
        "Keep following the person in front of the camera until told to stop. Use for 'follow me'. "
        "It may answer that it is not ready; then say so honestly.",
        PropertyList(), [](const PropertyList&) -> ToolResult { return StartPersonGoal(Goal::Follow); });

    mcp.AddTool("self.robot.come_to_me",
        "Drive up to the person the camera sees and stop near them. Use for 'come here'. "
        "It may answer that it is not ready; then say so honestly.",
        PropertyList(), [](const PropertyList&) -> ToolResult { return StartPersonGoal(Goal::Come); });

    mcp.AddTool("self.robot.do_action",
        "A body action. action is one of: sway, bounce, dance, crouch (legs low), "
        "stand (normal height; also switches the motors on again after he was picked up or a wheel stuck), "
        "get_up (only after a fall).",
        PropertyList({Property("action", kPropertyTypeString)}), DoAction);

    mcp.AddTool("self.robot.cargo_mode",
        "Tell the robot how many grams were put on its rear tray (0 when emptied). Use for 'carry this'.",
        PropertyList({Property("grams", kPropertyTypeInteger, 0, 400)}), CargoMode);

    mcp.AddTool("self.robot.get_status",
        "Read the robot's real state: battery, standing or fallen, obstacles, how the last job ended, "
        "and the distance to what is in front (use this for 'how far', not the eyes). "
        "Always call this before answering such questions; never guess.",
        PropertyList(), GetStatus);

    mcp.AddTool("self.robot.who_is_here",
        "Tell whether the robot sees its owner. Use for 'who am I' or 'do you know me'. Never guess a name.",
        PropertyList(), WhoIsHere);

    mcp.AddTool("self.robot.enroll_owner",
        "Save the face now in front of the camera as the robot's owner. Use only when the user clearly asks "
        "to be remembered as the owner.",
        PropertyList(), EnrollOwner);

    mcp.AddTool("self.robot.manual_control",
        "Turn joystick control from a phone on (on=true) or go back to autonomous (on=false). "
        "Use for 'manual control' or 'autonomous'. When turning on, tell the user the address and PIN from the answer.",
        PropertyList({Property("on", kPropertyTypeBoolean)}), ManualControl);

    mcp.AddTool("self.robot.look_around",
        "Turn left and right on the spot to look around. Use for 'look around'. It does not describe what is seen; "
        "take a photo for that.",
        PropertyList(), LookAround);

    mcp.AddTool("self.robot.show_screen",
        "Change what the face screen shows: eyes, chat, status, camera or clock. The eyes are the normal screen: "
        "go back to eyes when the user is done. seconds = how long before returning to the eyes by itself (0 = stay).",
        PropertyList({Property("screen", kPropertyTypeString),
                      Property("seconds", kPropertyTypeInteger, 0, 0, 3600)}),
        ShowScreen);

    mcp.AddTool("self.robot.set_face",
        "Show a feeling with the eyes for a few seconds. feeling is one of: neutral, happy, love, sad, angry, "
        "surprised, thinking, sleepy, dizzy, wink, cool, scared. The eyes are the normal screen: if another screen "
        "is showing, call show_screen with eyes so the face can be seen.",
        PropertyList({Property("feeling", kPropertyTypeString)}), SetFace);
}
