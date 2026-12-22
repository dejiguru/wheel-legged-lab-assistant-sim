# LEO's brain: how he balances, senses, thinks and talks as one robot

Design only, written 2026-12-22. No code has been changed and none of this has run on the robot.

## The idea

A person does not think about balancing while talking. The spine does the fast work, the brain does the slow work, and habits sit in between. LEO is built the same way, in three levels. **Each level keeps working if the one above it stops.**

| Level | Like a person's | Runs on | Reacts in | Job |
|---|---|---|---|---|
| 1. Reflexes | spine | base ESP32 | 2 ms | balance, slope and load sense, stop for obstacles, get up |
| 2. Habits and senses | instinct, eyes, ears | ESP32-P4 head | about 0.1 s | see people, follow, look at you, eyes, wake word |
| 3. Mind | thinking and speech | Xiaozhi server | about 1 to 3 s (estimate) | conversation, choosing what to do, describing pictures |

```mermaid
flowchart TB
  You((You))
  subgraph MIND["3. MIND - Xiaozhi server"]
    LLM["Speech to text, language model, voice"]
    VLM["Picture description"]
  end
  subgraph HEAD["2. HEAD - ESP32-P4"]
    EARS["Ears: wake word, sound clean-up"]
    EYES["Eyes: person, face, hand, object"]
    WORLD["World memory: who, where, distance, battery"]
    TOOLS["MCP tools: what LEO can do"]
    BOSS["Behaviour manager: one boss decides"]
    FACE["Screen face and speaker"]
  end
  subgraph BASE["1. BODY - base ESP32"]
    REFLEX["Balance 500 times per second, obstacle stop, get up"]
    MOTORS["Wheels and legs"]
  end
  You -->|voice| EARS --> LLM
  LLM -->|chooses a tool| TOOLS --> BOSS
  LLM -->|voice and emotion| FACE --> You
  You -->|seen by camera| EYES --> WORLD --> BOSS
  EYES -->|one photo when asked| VLM --> LLM
  WORLD -->|read by tools| TOOLS
  BOSS -->|MOVE, TURN, CROUCH| REFLEX --> MOTORS
  REFLEX -->|lean, speed, distance, battery, fallen| WORLD
```

> **First version of the code written (22 December 2026):** `firmware/head_leo/` and `firmware/base_esp32_balance/`. The exact messages and pins are in `HOW_THE_BOARDS_TALK.md`; where this page differs, that one is right. New since this page: a touch sensor on the head, eyes as the normal screen, and manual control from a phone.

## The parts in the head

1. **Ears.** Always listening for the wake word on the chip. After it, Xiaozhi streams your voice to the server.
2. **Eyes.** One camera task runs one model at a time. It chooses the model from what LEO is doing.
3. **World memory.** A small table everyone reads: who is in view, are they the owner, where in the picture, front distance, battery, slope, load, fallen or not. Each entry has a time, so old information is ignored.
4. **MCP tools.** The list of things Xiaozhi may ask for.
5. **Behaviour manager.** The only part that may send movement to the body. This stops two parts from pulling LEO in different directions.
6. **Face.** Eyes look at the person. Xiaozhi sends an emotion with each answer, and the eyes and body show it.

## The most important rule: Xiaozhi gives goals, not motor commands

The server is slow and the internet can drop. So Xiaozhi says "follow the owner" once, and the head does it many times per second by itself. It never drives the wheels directly.

Movement commands expire after 0.5 s in the base code (`base_esp32_balance.ino`). The behaviour manager must repeat them about 5 times per second. If the head crashes, LEO stops and keeps balancing.

## Who wins when two things want control

1. Safety: obstacle, falling, low battery, tilt
2. "Stop", from anyone, by voice or open palm
3. The job you gave him
4. Social: turn to the person speaking
5. Idle: blink, look around, shift weight

## MCP tools for Xiaozhi

| You say | Tool | What the head does |
|---|---|---|
| "Follow me" | `follow_person` | Track you, keep about 1 m away |
| "Come here" | `come_to_me` | Find you, drive up, stop near you |
| "Go forward two metres", "turn left" | `move_distance`, `turn_angle` | Use wheel encoders and gyro, stop at obstacles |
| "Go to the workbench" | `go_to_marker` | Look for that place's QR card and drive to it |
| "Start detecting" / "stop detecting" | `watch_for` | Report people, a hand sign or movement |
| "What is this?" | `take_photo` | One picture to the server, then he answers |
| "Who am I?" | `who_is_here` | Read the face result |
| "Remember me, I am ..." | `enroll_person` | Save a face, owner only |
| "Carry this" | `cargo_mode` | Get ready for the load; the stance network feels the weight |
| "Dance", "crouch", "stand up", "sleep" | `do_action` | Body actions |
| "How are you?" | `get_status` | Battery, slope, load, last problem |
| "Stop" | `stop` | Always allowed |

Every tool answers at once with "started", "not allowed" or "cannot, because...". LEO says that honestly instead of pretending. When a job ends, the result goes into world memory so he can tell you.

**Owner check.** The head decides who may move him, not the language model. Guests can talk, ask questions and say stop.

## What he is doing decides which AI runs

| State | Eyes | Ears | Body |
|---|---|---|---|
| Sleeping | movement only | wake word | crouched |
| Idle | find faces, 3 per second | wake word | small movements, looks at you |
| Talking | find faces, 3 per second | sound clean-up + stream | turns to you, shows emotion |
| Following | find person, about 8 to 10 per second | wake word + "stop" | drives |
| Looking | one large model or one photo | paused if needed | stands still |
| Fallen | off | wake word | gets up, then says so |

### Is 360 MHz enough?

Yes, because the P4 does not balance the robot and the models take turns. Rough plan, from Espressif's 400 MHz numbers with some time added:

- Core 0: Xiaozhi, sound (about 25 to 30 %), screen, Wi-Fi link
- Core 1: camera and vision. Finding a person takes about 60 ms, so 8 per second uses about half of it.

These are estimates. Measure them on the board before promising a number in the thesis.

## Examples, step by step

**"Hey Leo, follow me."**
1. The chip hears the wake word. The eyes open wide at once, before the internet is involved.
2. The voice goes to Xiaozhi. It chooses `follow_person` and says "Okay, I am behind you."
3. The head checks that you are the owner, then finds and tracks you.
4. Your place in the picture gives the turn; the size of your box gives the speed.
5. A chair gets in the way: the laser stops him in the base, without asking anyone. He says "Something is in my way."
6. He loses you: he stops, looks left and right, then says he lost you.

**"What is this?"** He stops, takes one photo, the server describes it, he answers.

**Someone pushes him over.** The base stops the motors, the skids catch him, he gets up. Then the head hears `FALLEN` and shows a surprised face.

**The internet goes off.** He still balances, follows, reacts to hand signs and stops. He plays a recorded "I cannot reach my mind right now." Free conversation waits.

## Making him feel alive

- **React first, answer later.** Eyes and a small sound react immediately, so the wait for the server feels natural.
- **Look at who is speaking.** Eyes first, then the body.
- **Never perfectly still.** Blinks, small glances, a slow weight shift.
- **Feelings from real signals.** Low battery is tired, a heavy load is effort, a push is surprise, seeing the owner is happy. These are real sensor values, not acting. That fits the thesis: he feels his world.
- **He can speak first.** When he sees the owner after a while, he greets them. Start with recorded phrases. Xiaozhi's firmware has a function that starts a conversation with a text (`WakeWordInvoke`), but the server may refuse some texts, so test it.

## What he cannot do with this hardware

- **No map.** He cannot go to "the kitchen" from memory. He can go a distance, to a person, or to a QR card he can see.
- **No stair sensor.** His front laser does not see a drop. Plan: move the top sensor to the front, pointing at the floor. See `BUY_CHECK_AND_SENSORS.md`.
- **One microphone.** He cannot tell where a voice comes from. He finds the speaker by face.
- **Listening while talking is uncertain.** Xiaozhi's echo removal is not enabled for our board, and it needs a clean copy of the speaker signal. First version: he listens after he finishes speaking; the screen can interrupt him.
- **A photo of the owner may fool the face check.** Do not use it for anything important.

## What already exists

| Part | State |
|---|---|
| Balance, slope and load, turning, get-up | Works in simulation. Firmware headers written, never run on hardware |
| Xiaozhi conversation, MCP actions, picture questions | Computer version in `ai_bridge/`, using a virtual device and webcam |
| Head to base commands | Draft in `firmware/` |
| Eyes, person following, face check, behaviour manager, world memory | Not written |

## Things to fix when coding starts

1. **Xiaozhi needs ESP-IDF 6.0.1 or newer**, and pins ESP-SR 2.4.7. It supports the older P4 chip (Rev1). The camera was the biggest risk, but a ready driver exists: see "Camera on ESP-IDF 6" below. What is left to prove is camera and Xiaozhi running together.
2. **Our board is not in Xiaozhi.** It needs its own board folder (screen, touch, sound, camera, C6 Wi-Fi).
3. **UART pins.** The draft uses GPIO 4 and 5; GPIO 5 resets the screen. Use GPIO 28 (send) and 29 (receive), as in the assembly manual.
4. **Turn direction.** The draft says negative is left; the simulation and `turn_control.h` say positive is left. Pick one.
5. **`move` tool.** It sends one command, which expires after 1.5 s. Replace it with the goal tools above.
6. **Names.** `ai_bridge` still says "Titan" and "hey ella". Change to LEO.
7. **Wake word "Hey Leo".** Xiaozhi supports custom wake words on the P4 through the MultiNet speech model, without waiting for Espressif. English works in the model; test how often it triggers by mistake.

## Camera on ESP-IDF 6

The open project https://github.com/odudex/Kern supports the Guition JC4880P443C_I_W with its OV02C10 camera (checked 2026-12-22, by reading, not by building).

- It uses ESP-IDF 6.1.1, `esp_video` 2.6.0, `esp_cam_sensor` 2.7.0 and `esp_ipa` 2.5.0. Xiaozhi asks for ESP-IDF 6.0.1 or newer and `esp_video` 2.6 on the P4, so the versions fit.
- The driver is a separate folder, `components/esp_cam_ov02c10`. The board code is in `components/guition_43`. Kern is MIT; the driver file is Apache-2.0. Keep both notices and credit them.
- Its picture is 800 x 800 at 30 frames per second.
- It flips the picture upside down for a rear-facing camera. LEO's camera faces forward, so check this first if the picture is upside down.
- Kern keeps the Wi-Fi chip (C6) switched off, so it does not prove the camera and Wi-Fi together.
- The older P4 chip (v1.x) and the newer one (v3.x) need different builds. Read the chip version when the board arrives.

Before the board arrives: build Xiaozhi with this driver on GitHub's computers. That proves the parts compile together. It cannot prove the picture, memory use or speed.

## Build order

1. Board starts: screen, sound, Wi-Fi, Xiaozhi conversation
2. Camera on the same firmware (the main risk)
3. Link to the base, `stop`, `get_status`, simple actions
4. World memory and behaviour manager
5. Faces and eye contact, then the owner check
6. Follow
7. QR places, watching, speaking first

After step 3 he can already be shown: he talks and obeys. After step 6 he is the full robot.

## Sources

- Xiaozhi firmware: https://github.com/78/xiaozhi-esp32 (README, `docs/mcp-usage.md`, `docs/notify.md`, `main/Kconfig.projbuild`, `main/idf_component.yml`)
- Own server option: https://github.com/xinnan-tech/xiaozhi-esp32-server
- On-chip AI and board limits: `docs/P4_ONBOARD_AI.md`
