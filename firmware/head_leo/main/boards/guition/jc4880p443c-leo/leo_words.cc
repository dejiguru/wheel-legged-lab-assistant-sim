// What LEO understands WITHOUT the internet: spoken words and hand signs. Add a line = add a command.
// After a change run: node tools/firmware_test/check_words.js
// NOT COMPILED OR TRIED ON THE BOARD YET.
//
// The actions (carried out by Do() in leo_brain.cc; the owner check and the lasers count here too):
//   stop | follow | come | look | forward METRES | back METRES | turn DEGREES (+ = left)
//   act sway/bounce/dance/crouch/stand/get_up | cargo GRAMS | manual on/off | screen NAME | face NAME
#include "leo_ai.h"

#include <cstring>

namespace {

struct Line { const char* said; const char* action; };

// Small letters only, at most 300 lines. Everything except "stop" starts with his name,
// so that normal talking in the room does not move him.
const Line kWords[] = {
// WORDS BEGIN
    {"stop", "stop"},
    {"stop now", "stop"},
    {"leo stop", "stop"},
    {"leo wait", "stop"},
    {"leo stay there", "stop"},
    {"leo freeze", "stop"},

    {"leo follow me", "follow"},
    {"leo come with me", "follow"},
    {"leo come here", "come"},
    {"leo come to me", "come"},
    {"leo look around", "look"},

    {"leo go forward", "forward 0.5"},
    {"leo move forward", "forward 0.5"},
    {"leo go forward one meter", "forward 1"},
    {"leo go forward two meters", "forward 2"},
    {"leo go back", "back 0.3"},
    {"leo move back", "back 0.3"},
    {"leo turn left", "turn 90"},
    {"leo turn right", "turn -90"},
    {"leo turn around", "turn 180"},
    {"leo spin around", "turn 360"},

    {"leo stand up", "act stand"},
    {"leo stand tall", "act stand"},
    {"leo sit down", "act crouch"},
    {"leo crouch down", "act crouch"},
    {"leo get up", "act get_up"},
    {"leo dance for me", "act dance"},
    {"leo let us dance", "act dance"},
    {"leo sway for me", "act sway"},
    {"leo bounce for me", "act bounce"},

    {"leo carry this", "cargo 200"},
    {"leo i took it", "cargo 0"},
    {"leo tray is empty", "cargo 0"},

    {"leo manual control", "manual on"},
    {"leo joystick mode", "manual on"},
    {"leo drive yourself", "manual off"},
    {"leo automatic mode", "manual off"},

    {"leo show your eyes", "screen eyes"},
    {"leo show your face", "screen eyes"},
    {"leo show the time", "screen clock"},
    {"leo show the battery", "screen status"},
    {"leo show your status", "screen status"},
    {"leo show the camera", "screen camera"},
    {"leo show the chat", "screen chat"},

    {"leo smile for me", "face happy"},
    {"leo good job", "face love"},
    {"leo i love you", "face love"},
    {"leo be cool", "face cool"},
    {"leo look angry", "face angry"},
    {"leo wink at me", "face wink"},
    {"leo good night", "face sleepy"},
    {"leo bad robot", "face sad"},
// WORDS END
};

// The names are those of Espressif's hand_gesture_recognition model.
const Line kSigns[] = {
// SIGNS BEGIN
    {"five", "stop"},             // open palm: works at once; the others must be held for about 1.5 s
    {"one", "follow"},
    {"call", "come"},
    {"two", "act dance"},
    {"three", "act crouch"},
    {"four", "act stand"},
    {"ok", "face cool"},
    {"like", "face happy"},
    {"dislike", "face sad"},
// SIGNS END
};

template <size_t N>
const char* Find(const Line (&list)[N], const std::string& said) {
    for (const Line& line : list) {
        if (said == line.said) return line.action;
    }
    return nullptr;
}

}  // namespace

const char* LeoWord(int i) {
    return i >= 0 && i < static_cast<int>(sizeof(kWords) / sizeof(kWords[0])) ? kWords[i].said : nullptr;
}

void AiHeard(const std::string& words) {
    if (const char* action = Find(kWords, words)) BrainDo(action, words);
}

void AiSaw(const std::string& sign) {
    static std::string last;             // only the AI task calls this
    static int times = 0;
    times = sign == last ? times + 1 : 1;
    last = sign;
    const char* action = Find(kSigns, sign);
    if (action == nullptr) return;       // no hand, or a hand without a sign
    const int needed = strcmp(action, "stop") == 0 ? 1 : 3;
    if (times == needed) BrainDo(action, "Hand sign: " + sign);     // once, until the hand changes
}
