# LEO: start here

LEO is a two-wheeled robot with legs that balances, talks and follows people. By Adedeji Techs.

**Status, 2026-12-22:** design, simulation and a first version of all code are done. The head board is not bought yet. The main board code compiles online (GitHub Actions, 23 December 2026: 85% of program space, 33% of memory). The head code also compiles online (ESP-IDF 6.1, 3% of the app slot free; "Hey Leo", the offline phrases and the person, face, owner and hand sign models are built in but not tried). Nothing has been run on a real board.

**New here, or a new laptop?** `README.md` says what to install. An AI assistant should read `AGENTS.md`, part 0, first.

## Read in this order

1. `docs/BUY_CHECK_AND_SENSORS.md` - should I buy the board, and which sensors
2. `docs/LEO_BRAIN_ARCHITECTURE.md` - how he balances, sees, thinks and talks
3. `docs/P4_ONBOARD_AI.md` - AI that can run inside the head
4. `docs/WIRING.md` - every wire, with two diagrams
5. `docs/HOW_THE_BOARDS_TALK.md` - pins and messages between the head and the main board
6. `docs/ENGINEERING_AND_ASSEMBLY_MANUAL.md` - wiring and assembly (written for an older body; for wiring use WIRING.md)
7. `docs/electronics_dimensions.md` - part sizes, and the current bolt list at the end

## Where things are

| Folder or file | What it is |
|---|---|
| `torso_v7.scad` (body, F5 shows it with the head), `torso_v6.scad` (its inside), `head_v2.scad`, `robot_v6_full.scad`, `skids_v1.scad`, `knee_spacers.scad` | Current 3D design |
| `docs/robot_3d_sim.html` | 3D simulation: open it in a browser |
| `tools/` | Simulation, tuning and network training |
| `firmware/base_esp32_balance/` | Main ESP32: balance, both neural networks, lasers, tuning page. Arduino IDE, library "VL53L0X" by Pololu |
| `firmware/head_leo/` | P4 head: voice, eyes, screens, touch, camera, joystick page. ESP-IDF; start with its README |
| `firmware/base_esp32_balance/uart_cmd_parser.h`, `firmware/head_xiaozhi_mcp/` | Old drafts, not used any more |
| `docs/PROGRESS.md` | What is done, what is checked, what is next |
| `ai_bridge/` | Xiaozhi on the PC: `node ai_bridge/bridge_server.mjs`, then open http://127.0.0.1:8787 |

## Try it on a PC (needs Node.js)

| Command | Then open |
|---|---|
| `node tools/firmware_test/tuner_demo.js` | http://localhost:8123 - tuning page |
| `node tools/manual_demo/server.js` | http://localhost:8124 - joystick page, PIN 1234 |
| - | `tools/face_demo/index.html` - his eyes and screens |

## Next steps

1. Buy the board and test it while it can be returned
2. Change the Wi-Fi password in `firmware/base_esp32_balance/config.h`
3. Compile and test the main ESP32 code: sensors, motor directions, then balance with the tuning page
4. Compile the head code and test one part at a time: screen, sound, touch, serial line, camera, joystick page
5. Add the person detector, then follow and "come to me" can work
