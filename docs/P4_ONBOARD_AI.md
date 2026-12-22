# AI that runs on LEO's head (ESP32-P4, no internet)

Checked online on 2026-12-22. Nothing here has been run on our board yet.

**About the speeds.** They are Espressif's own numbers, measured at 400 MHz. A tested board of our model has the older v1.3 chip, which runs at 360 MHz with slower memory, so expect somewhat longer times. They are also for one model running alone. Several models share the same two cores.

## Use these on LEO

| Feature | Library / model | Time on P4 | Size | What LEO does with it |
|---|---|---|---|---|
| Wake word | ESP-SR, WakeNet10 | always on, 5.4 % of one core | 466 KB PSRAM | Wakes when called |
| Offline voice commands | ESP-SR, MultiNet7 English (up to 300 phrases) | 8 ms per 32 ms of sound | 2.9 MB PSRAM | "come here", "stop", "dance", "follow me" |
| Sound clean-up, speech detection | ESP-SR, AFE (1 microphone) | 25 % of one core, wake word included | about 1 MB PSRAM | Hears better over noise and his own speaker |
| Find a person | ESP-DL, `pedestrian_detect` | 50 ms (about 20 per second) | 425 KB | First half of "follow me" |
| Same person or not | ESP-DL, `person_reid` | not published | 421 KB | Keeps following the right person |
| Find faces | ESP-DL, `human_face_detect` (MSR + MNP) | about 14 ms + 2.5 ms per candidate | 187 KB | Eyes look at you |
| Know whose face | ESP-DL, `human_face_recognition` (MFN) | 84 ms | 1.3 MB | Owner or guest |
| Know whose voice | ESP-DL, `speaker_verification` (3 s) | 152 ms | 2.8 MB | Obey only the owner |
| Hand signs | ESP-DL, `hand_detect` + `hand_gesture_recognition` | 48 + 25 ms | 1.5 MB | five = stop, like = yes, and so on |
| Movement in view | ESP-DL, `motion_detect` | 7 to 22 ms at 640x360 | no model | Wake up when someone passes (listed for newer chips, test on ours) |
| Follow one target | ESP-WHO `object_tracking` example (ByteTrack + PID) | not published | code only | Ready example for faces; adapt it to people and wheels |

## Works, but slow

| Feature | Model | Time | Use |
|---|---|---|---|
| 80 everyday objects (chair, bottle, person...) | YOLO11n 320 | 0.32 s | Look once when asked, not while driving |
| Same, better accuracy | YOLO11n 640 / YOLO26n 512 | 1.4 s / 0.95 s | Only when standing still |
| Body pose | YOLO11n-pose | 1.6 s | Too slow for live control |
| Object outlines | YOLO11n-seg | 1.9 s | Not useful here |
| Read text | PP-OCRv6 | 2.3 s + about 0.2 s per line | Read a label when asked |
| QR codes | ESP-WHO `qrcode_recognition` | not published | Location or command cards |

## Not available ready-made

- **Obstacle avoidance from the camera.** There is no ready model. Use the VL53L0X laser for stopping; it already has a reflex in `uart_cmd_parser.h`. YOLO can name what is in the way.
- **Rubbish detection.** There is no ready model. ESP-Detection can train one (about 50 ms at 224x224), but it needs labelled photos and a stronger computer or free cloud GPU.
- **Offline English speech.** Espressif's speech synthesis is Chinese only. Use recorded phrases, or the server for free speech.
- **Sound direction.** It needs 2 or more microphones; the board has one.
- **Chat like ChatGPT.** This stays on the server. No source found for a useful one on the P4.

## Limits of our board (Guition JC4880P443C)

1. **Chip version.** Read it first: `esptool chip_id`. For v1.x set `CONFIG_ESP32P4_SELECTS_REV_LESS_V3=y` and `CONFIG_ESP32P4_REV_MIN_100=y`. Builds for v1.x and v3.x are not interchangeable.
2. **Camera driver.** Espressif's public list does not have our OV02C10. The driver is `esp_cam_sensor` 2.1.0 inside Guition's own demo package (295 MB). Someone has it working on this board: 1920x1080 at 30 fps, one lane.
3. **Camera and touch and sound chip share one I2C bus** (GPIO 7/8). Use one driver for all.
4. **Echo.** To hear you while he talks, the sound clean-up needs a copy of what the speaker plays. Not confirmed on this board. Simple first version: do not listen while speaking.
5. **Memory.** 32 MB PSRAM is enough: the camera and screen use about 9 MB in the tested project. Flash is 16 MB; the models in the first table add up to about 7 MB without the speech models. Extra models can go on a microSD card (slot not tested by that author).
6. **Link to the base ESP32.** The example pins in `firmware/head_xiaozhi_mcp/robot_uart_tools.h` (TX 4, RX 5) are wrong for this board: GPIO 5 resets the screen. Use GPIO 28 (send) and 29 (receive) on JP1, as in the assembly manual.

## How to run them together

Do not run everything at once. Balance stays on the other ESP32, so a slow model can never make him fall.

| State | Runs |
|---|---|
| Always | Wake word, sound clean-up |
| Idle | Face finding a few times per second, eyes follow you |
| After the wake word | Voice commands, then owner check by face or voice |
| Following | Person finding + tracking about 10 times per second; laser stops him |
| Asked "what is this?" | One YOLO or text-reading picture while standing |

For following: the person's left-right position in the picture sets `TURN`, and the box height sets `MOVE`. If the person is lost, send `STOP`. The base already stops by itself after 1.5 s without commands.

## Wake word "Hey Leo"

It is not in Espressif's ready list. Ready English ones include "Hi ESP", "Jarvis", "Hey Buddy", "Hey Nova" and "Hi Jason". A free one can be requested at https://github.com/espressif/esp-sr/issues/88 with a link to an ongoing project or more than five likes. They recommend 3 to 5 syllables, so "Hey Leo" (3) fits. Xiaozhi can also use a custom wake word on the P4 through MultiNet, so "Hey Leo" may work without a request. Test it first.

## Build order

1. Screen eyes + reading the chip version
2. UART link to the base
3. Microphone + wake word + voice commands
4. Camera + face finding
5. Person finding + follow
6. Owner by face, then hand signs
7. Server chat

LEO uses Xiaozhi, which needs ESP-IDF 6.0.1 or newer and ESP-SR 2.4.7. ESP-DL and ESP-WHO also support IDF 6. Because of that ESP-SR version, the newest speech features above (WakeNet10, AFE V3 numbers) are not in Xiaozhi yet; it uses the older ones. The open project odudex/Kern has an OV02C10 driver for this exact board on ESP-IDF 6.1.1 (see the camera section of LEO_BRAIN_ARCHITECTURE.md).

## Sources

- ESP-DL and its model pages: https://github.com/espressif/esp-dl/tree/master/models
- ESP-WHO: https://github.com/espressif/esp-who
- ESP-SR: https://docs.espressif.com/projects/esp-sr/en/latest/
- ESP-Detection: https://github.com/espressif/esp-detection
- Camera sensor list: https://github.com/espressif/esp-video-components/tree/master/esp_cam_sensor
- Tests on our exact board: https://github.com/revoltn/ESP32-P4-Display-Projects/tree/main/devices/guition-jc4880p443c
