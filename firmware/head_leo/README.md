# LEO's head firmware

A board folder for the Xiaozhi voice assistant. **It compiles on GitHub (`.github/workflows/head.yml`, ESP-IDF 6.1; `tools/head_build/prepare.py` does steps 1 to 4), but has not run on a board.** Flash layout: `partitions/leo_16m.csv`, one 10.3 MB app slot (3% free, the vision models are inside it), 5.5 MB for voice models (5.2 MB used) and 64 KB for saved faces. Only one app slot, so new firmware goes in by USB, not over Wi-Fi.

## Build (needs ESP-IDF 6.0.1 or newer)

1. Get https://github.com/78/xiaozhi-esp32 and copy `main/boards/guition/jc4880p443c-leo` into its `main/boards/guition/`.
2. In `main/Kconfig.projbuild`, inside `choice BOARD_TYPE`, add:

```kconfig
    config BOARD_TYPE_GUITION_JC4880P443C_LEO
        bool "Guition JC4880P443C (LEO)"
        depends on IDF_TARGET_ESP32P4
```

3. In `main/CMakeLists.txt`, add to the board chain:

```cmake
elseif(CONFIG_BOARD_TYPE_GUITION_JC4880P443C_LEO)
    set(BOARD_DIR "guition/jc4880p443c-leo")
    set(BUILTIN_TEXT_FONT font_noto_sans_basic_30_4)
    set(BUILTIN_ICON_FONT font_material_symbols_30_4)
    set(DEFAULT_EMOJI_COLLECTION noto-color-emoji_64)
```

4. Camera driver: copy `components/esp_cam_ov02c10` from https://github.com/odudex/Kern (keep its licence) into `components/`. In its `CMakeLists.txt` and `project_include.cmake`, change `CONFIG_KERN_BOARD_GUITION_43` to `CONFIG_BOARD_TYPE_GUITION_JC4880P443C_LEO`.
   If the build cannot find `esp_http_server.h`, add `esp_http_server` to `PRIV_REQUIRES` in `main/CMakeLists.txt`.
5. Build and flash:

```
python scripts/build.py guition/jc4880p443c-leo
idf.py flash monitor
```

These settings are for the older P4 chip (v1.x). For v3.x, remove the two `REV` lines in `config.json`.

## Voice and wake word

Listening, talking and the conversation are Xiaozhi's own code. The board folder only gives it the microphone and speaker.
The wake word is "Hey Leo", set in the board's `config.json` (custom wake word, English MultiNet 7). Not tried on a board yet.

## AI models on the head

`leo_ai_models.cc` is the only file to edit: load a model there and its slot starts working. Until then LEO says he cannot do it yet. Person, Face, Owner and Hand are loaded (Espressif's models, compiled, not tried). To save the owner, look at him and ask him to remember you as his owner.

| Slot | What starts working |
|---|---|
| Person | "Follow me", "come here" |
| Face | His eyes look at you |
| Owner | "Who am I?", saving the owner, and only the owner may move him |
| Hand | 9 hand signs (list in `leo_words.cc`), open palm = stop |
| Motion, Objects | Slot only, nothing uses them yet |

How the vision saves time: the models read the camera's raw picture directly (JPEGs are made only for the joystick page, the camera screen and "what do you see"); the person model runs only while he follows, comes or looks around; during other moves only hand signs run (open palm = stop); the owner check waits until a face is seen; after 20 s with nobody in view he looks 3 times less often. The timings are in `leo_ai.cc`.

## Offline command words

The list is in `leo_words.cc`: one line = one phrase and what it does. Check it with `node tools/firmware_test/check_words.js`.
Xiaozhi's custom wake word already listens for a list of phrases, but only acts on the wake word. Three small changes in its `main/audio/wake_words/custom_wake_word.cc` add ours:

1. Under the `#include` lines:

```cpp
const char* LeoWord(int i);
void AiHeard(const std::string& words);
```

2. In `Initialize`, just before `esp_mn_commands_clear();`:

```cpp
for (int i = 0; LeoWord(i) != nullptr; i++) commands_.push_back({LeoWord(i), LeoWord(i), "leo"});
```

3. In `FeedSamples`, turn `if (command.action == "wake") { ... }` into the same with this after its closing brace:

```cpp
else if (command.action == "leo") { AiHeard(command.text); }
```

`tools/head_build/prepare.py` makes these changes and `config.json` picks the model. The phrases work while he waits for his name. During a conversation Xiaozhi's server hears you instead.

## Head touch sensor (GPIO 30)

Tap: face and a small move. Three taps in 5 s: dizzy. Hold 1 s: stop. Double tap: start or stop listening.

## Untested

- Everything on the board: screen timing, sound, screen touch (reset on GPIO 3), camera, Wi-Fi, the serial link.
- Follow and "come to me": the person model looks for a whole person. LEO is short, so tilt his head up and test how close you can stand.
- All speeds, distances and time limits are guesses to tune on the robot.
- Until an owner face is saved, anyone who talks to him can move him. A photo of the owner may fool face recognition.
