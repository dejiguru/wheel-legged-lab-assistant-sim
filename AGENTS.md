# Project Memory & OpenCode Handoff (`AGENTS.md`)

This folder (`C:\Users\Admin\.gemini\antigravity\scratch\wheel_legged_lab_assistant`) is the active workspace for the user's **Final Year Project: Wheel-Legged Self-Balancing AI Laboratory Assistant**.

## 0. Current state: read this first (22 December 2026)

This part is newer than everything below it. Where they differ, this part is right.

**Read next:** `START_HERE.md`, `docs/PROGRESS.md`, `docs/HOW_THE_BOARDS_TALK.md` (the contract between the two boards), `docs/WIRING.md`.

**The robot**
- His name is **LEO**, male ("he"), by Adedeji Techs. Do not use the names Ella or Titan in new work.
- Current body: **v7 torso and lid, v2 head** (`torso_v7.scad`, which builds on `torso_v6.scad`, and `head_v2.scad`; v7 = v6 inside, with the look of the head), legs and tray from v4 (`robot_assembly.scad`). The list of files to print is in `README.md`. v5 was dropped.
- Two boards: main ESP32 (balance, wheels, legs, lasers) and the ESP32-P4 head (voice, eyes, camera, joystick page). The head gives goals; the main board keeps him safe and standing by itself.
- The head board is not bought yet. **The main board code compiles online (GitHub Actions, 23 December 2026: 85% of program space, 33% of memory). The head code also compiles online (ESP-IDF 6.1, 3% of the app slot free; "Hey Leo", the offline phrases and the person, face, owner and hand sign models are built in but not tried). Nothing has been run on a real board.** `.github/workflows/build.yml` compiles and tests on every push. Say so honestly; "passes" means in the simulation.

**The code**

| Where | What |
|---|---|
| `firmware/base_esp32_balance/leo_control.h`, `leo_sense.h`, `turn_control.h`, `stance_net.h`, `nn_weights_333rpm.h` | Balance, both neural networks, falling and getting up. No hardware calls, so the simulation runs these same files |
| `firmware/base_esp32_balance/base_esp32_balance.ino`, `config.h`, `settings.h`, `head_link.h`, `tuner.h`, `tuner_page.h` | Hardware, settings, serial line, phone tuning page |
| `firmware/head_leo/` | The head, as a board folder for Xiaozhi. `leo_head.h` and `leo_ai.h` are the shared interfaces, `leo_brain.cc` decides, `leo_words.cc` holds the offline phrases and hand signs, `leo_ai_models.cc` is where AI models get loaded |
| `ai_bridge/leo_server.mjs`, `leo_app.html`, `start_leo.bat` | Talk with LEO in the browser through Xiaozhi. Reads his tools, camera texts and face from the head code, so change them there. `bridge_server.mjs`, `xiaozhi_opus_client.mjs` and `titan_web_app.html` are the old version |
| `firmware/base_esp32_balance/uart_cmd_parser.h`, `firmware/head_xiaozhi_mcp/` | Old drafts, not used |

**After a change, run**
- balance headers: `node tools/firmware_test/run.js` (all must pass)
- messages between the boards (either side): `node tools/firmware_test/link_test.js`, and `link_test.js broken` after changing the test itself
- his decisions (`leo_brain.cc`): `node tools/firmware_test/brain_test.js`
- balance code, harder: `node tools/firmware_test/conditions.js` with `terrain`, `robots`, `pushes`, `limits` or `body`
- print plates: pushing them slices them online (`slice.yml`, `tools/slice_plates.py`): time, grams and support are in the log
- body: `node tools/check_body.js` new torso, old torso, new lid (print files)
- phrases or hand signs: `node tools/firmware_test/check_words.js`
- faces: `node tools/face_demo/check.js`
- pages: `tuner_demo.js` and `tools/manual_demo/server.js` show them with a simulated robot

**Rules that are easy to break**
- Turn: + is LEFT. Lean: + is forward. MOVE and TURN run out after 0.5 s and must be repeated.
- He stops for the lasers in every mode, manual too. No laser looks back, so reverse stays slow.
- The two 5 V supplies are never joined. GPIO 35 of the head is never used.
- No temperature readings anywhere: the owner does not want them.
- Xiaozhi allows one line per device: never run two servers (or a server and a test script) on the bound test device, they throw each other out.
- One brain: the chat model owns the talk and calls `self.camera.take_photo` as his own eyes (text in `prepare.py`, question in `leo_camera.cc`). Do not send pictures around the chat. Xiaozhi decides when the user has finished speaking (listen mode "auto").
- The `coco_detect` object model is off: its file would go on an SD card and no code opens the card. Nothing uses it.
- The repo is public: no device numbers, keys, Wi-Fi passwords or photos. Ask before every push.
- The owner often dictates by voice and likes short, simple explanations. Mobile data is limited: ask before large downloads.

**Next steps, in order:** buy and test the head board; compile and test the main ESP32 (sensors, motor directions, then balance with the tuning page); compile the head and test one part at a time; test the person and face models ("follow me", owner recognition).

## 1. Proposed Thesis Title
> **Design and Implementation of an Embodied AI Wheel-Legged Self-Balancing Laboratory Assistant with On-Device Vision and Cloud-Assisted Natural Language Reasoning**

## 2. Locked-In Hardware Stack (Finalized)
- **Head / AI / Display / Vision / Audio:**
  - **Guition 4.3" `JC4880P443C`** (`ESP32-P4` 400 MHz + `16 MB Flash` + `32 MB PSRAM` + onboard `ESP32-C6` Wi-Fi 6/BLE)
  - **`480 × 800` IPS Portrait Touch Screen** (`ST7701S` MIPI-DSI + `GT911` touch) — acts as the robot's animated eyes/face
  - **Factory `OV02C10` 2 MP MIPI-CSI Camera** mounted at the top forehead above the portrait screen
  - **Onboard `ES8311` Audio Codec + Mic** + **`8Ω 2W` speaker** (`MX 1.25 2P`)
- **Base Balance Controller:**
  - **`ESP32 NodeMCU-32S`** (38-pin DIP-38, 2 × 19 pins, `48.26 × 25.4 mm`, 3.3 V) — communicates with Guition `ESP32-P4` over **UART (`115200` baud)**
  - **`MPU-6050`** (GY-521) 6-axis IMU mounted flat in the torso
  - **`2× VL53L0X`** Time-of-Flight lasers (1 torso front for obstacles, 1 torso bottom front looking 48 deg down at the floor for stairs and edges) + **`TTP223`** touch sensor under the head roof
- **Wheels, Motors & Driver:**
  - **`2× JGB37-520` (`12V 333 RPM`, 30:1) Geared DC Motors with Quadrature Hall Encoders** (`Ø37 mm` gearbox, `7 mm` eccentric `6 mm` D-shaft, 6× M3 face mount on `Ø31 mm` PCD; ~1320 counts per wheel turn — verify PPR on your units)
  - **`1× XY-160D`** Dual H-Bridge MOSFET Driver (optocoupler-isolated, 3.3V compatible, keep PWM `1–10 kHz`; 333 RPM motor stall ≈3 A/ch)
  - **`2× 6 mm` to `12 mm` metal hex shaft couplings** + **`2× 67 mm × 28 mm` soft rubber robot wheels**
- **Legs & Mechanical:**
  - **`2× 35 kg` (`180°`) metal-gear digital hip servos** (`40.5 × 20.5 × 40 mm`, run at `6.0 V`)
  - **`2× 608ZZ` bearings** (`8 × 22 × 7 mm`) in knees + `M8 × 45 mm` knee bolts + **5 mm inner-race sleeve** (sleeve passes through the `Ø13 mm` thigh wall bore so the bolt clamps ONLY the 608ZZ inner race; `7.5 mm` spacer outboard); `M4` bolts for 4-bar tie-rods & manual-tilt neck clevis
  - **Scaled `~2×` Rabot 4-bar bellcrank knee geometry:** `105 mm` thigh, `115 mm` shin, standing height `~47.5 cm`, crouched `~39 cm`
  - **Rear Cargo Tray:** `140 × 105 × 20 mm` at `X = -59 mm`, rated for **`300–400 g` payload**
  - **Estimated Weight (v6 torso + v2 head, from STLs + listed/estimated electronics):** **`~2.02 kg` empty**, **`~2.37 kg` with `350 g` cargo**; centre of mass `171 mm` / `194 mm` above the axle at 36 deg crouch. Not weighed yet. Cargo moves the balance angle about `+2.6 deg` (lean forward).
- **Power (3S LiPo Multi-Rail):**
  - **`3S 2200–2600 mAh` LiPo (`11.1 V`)** in front-lower torso (`X = +30 mm` to counterbalance rear tray)
  - **`1× 5A+ UBEC` (`6.0 V`)** dedicated to `2× 35 kg` leg servos
  - **`2× 5V 3A` Buck Converters** (1 for Guition P4, 1 for Base ESP32) + `470–1000 µF` caps on `XY-160D`

## 3. Existing Project Files
- `robot_assembly.scad` — Complete parametric OpenSCAD 3D model (portrait Guition helmet head, manual-tilt neck clevis, 4-bar bellcrank knee joints, rear tray, `show_electronics` preview, and `simulate` animation toggle). **v2 lightweight-strong revision + v3 mounting-hole fix** uses 3 mm shells, internal ribs/gussets and local bolt pads (`691.4 g` net printed in v3.4 vs `949.9 g` v1). v3 restores the 4× tray M3 holes/counterbores (drilled after ribs/pads) and replaces the motor-mount arc slots with the true JGB37-520 6× M3 `Ø31 mm` PCD face-mount pattern. **v3.1 hardware-audit fixes:** knee axle load path (C1), servo ear relief + `M3 × 16` ear screws (H1/H2), `M3 × 20` shin pinch bolts (H3), horn in the 71..75 gap with `Ø7.6` hub bore + re-seated `M3 × 14` horn screws (M1), tray ribs raised above the bolt heads (M2), brow ToF bosses `Ø6.8` on a 2.5 mm floor (M3), top-rear lid screws recessed 1.5 mm (M4), and the v3.2 fixes (C2: thigh knee end narrowed 26 → 22 mm so the tie-rod lower-pivot M4 nyloc clears the thigh at 70° crouch, +1.32 mm; M5: tray vertical ribs moved to X = -33/-3/27 so the 4× M3 bolt counterbores are clear of the rib lines; C3: chin grille slots shortened to 12 mm and shifted to X = 7..19 so they clear the neck tongue root by 1.41 mm and are fully open; C4: full-width wire trench in the brow ToF pod floor at X = 11.5..15.1, Y = −12..+12 (v3.4, replacing the v3.3 3 × 5 mm corner slots) so the GY-530 harness drops into the head cavity) — see `docs/HARDWARE_AUDIT_FIXES.md`. `full_assembly()` preview now shows **real modeled fasteners** (ISO 4762 SHCS, ISO 4014 hex bolts, washers, nyloc nuts, spacers, shaft couplings) at every joint; fasteners are preview-only and do not change any printable part STL. Head rear-cover counterbore roof is at `X=-30.5` with `4× M3×16` SHCS (heads recessed `0.5 mm`, visible/accessible from the rear). Original v1 preserved as `robot_assembly_v1_backup.scad` (`stl_v1_backup/`); pre-fix snapshot in `robot_assembly_v3_backup.scad` (`stl_v3_backup/`); v3.1 snapshot in `robot_assembly_v3.1_backup.scad` (`stl_v3.1_backup/`); v3.2 snapshot in `robot_assembly_v3.2_backup.scad` (`stl_v3.2_backup/`); v3.3 snapshot in `robot_assembly_v3.3_backup.scad` (`stl_v3.3_backup/`); current STLs in `stl/`; see `docs/LIGHTWEIGHT_V2_CHANGES.md`.
- **v5.1 (current):** `docs/V5_SUPPORT_FREE_TORSO.md` — support-free torso pass. The v4 floating under-ribs are gone; the cavity ceiling is a **67.4° sawtooth** (pitch 5.0, depth 6.0, ridges Z=60.9, tips Z=54.9) and every lid/tray boss is a 66° teardrop, stalactite cone or gusseted fin. Mid shelf is now **2 hatch-size drop-in halves** (`mid_shelf_a/b`, 96.6 × 61.6 × 11) on 3 pins + 1× M3×8 CSK each, locked by 2 bowtie keys (`shelf_keys.stl`); LiPo deck is a separate flat part (`lipo_deck.stl`, 41.5 × 117 × 7.5, 2× M3×8 CSK); rear tray rails are replaced by `tray_bracket.stl` (**print 2**, foot M3×14 FHCS into 4 new roof cones at X=−30/−20, Y=±40; tray M3×12 at X=−82/−42). Torso STL is now `248.68 g / 15,656 tris / 1 component` (was 265.45 g / 25,466). Orca 0.20 tree(auto) upright: support `53.6 g / 18.7 %` of print time (was `63.4 g / 21.1 %` in v5.0 and `73.9 g` in v5). Armor plates re-seated on the bed (Y 55..74, Z −64..−17); neck base buried in the roof; louvers 65°. `C:\Users\Admin\Downloads\ROBOT_STL\` refreshed with the **15 STLs / 17 printed parts** + README (`749.29 g` solid, `~24.7 h`, support `~2.5 h / 10.3 %`). `head_front.stl` re-exported from current CAD (`121.83 g / 5,890 tris`, sliced 6.9 g support); `thigh_link_left.stl` still pre-rotated (`rotate([180,0,0])`) so its 608ZZ pocket faces UP. Backups: `robot_assembly_v4.3_backup.scad`, `robot_assembly_v3.7_backup.scad`, `stl_v3.7_backup/`; test STLs in `_v4_test/`.
- `export_stls.bat` — Batch exports the 15 printable STLs (`torso`, `torso_lid`, `head_front`, `head_back_cover`, `rear_tray`, `thigh_link_left`, `thigh_link_right`, `shin_motor_mount_left`, `shin_motor_mount_right`, `tie_rod`, `lipo_deck`, `mid_shelf_a`, `mid_shelf_b`, `shelf_keys`, `tray_bracket`) via `part="..."`.
- `robot.xml` & `simulate_balance.py` — MuJoCo 3D physics model & Python PD balance controller.
- `webots_project/` — Also pushed to GitHub at `https://github.com/dejiguru/wheel-legged-lab-assistant-sim`.
- `docs/balance_sim.html` — Lightweight standalone 3D HTML5 Canvas physics simulator (overload/strain/crash testing).
- `docs/fyp_thesis_and_architecture.md` — Full thesis outline, 3-layer architecture, testing plan, and AliExpress BOM.
- `docs/custom_rabot_blueprint.md` & `docs/robot_gallery.md` — Reference notes & open-source robot comparisons.

## 4. Reference Codebases & User's Existing Backend
- **User's GitHub (`dejiguru`):** Has existing Render voice/LLM backend repos (`ella-pond`, `ella-voice-server`, `ella-voice-clean`, `ella`) for `STT → Fast LLM → TTS`.
- **Base ESP32 Balance Code to Adapt:** Combine `MaxMadeGG/Rabot--wheel-legged-self-balancing-robot` (`firmware/selfBalancingRobot/selfBalancingRobot.ino`: servos, `VL53L0X`, crouch, odometry) with `bagasarsya/Self-Balancing-Robot` (`ESP32` + `JGA25-370` encoder PID).
- **Head `ESP32-P4` Code to Adapt:** `78/xiaozhi-esp32` / `espressif2022/esp_sparkbot` (`ES8311` audio + `ESP-SR` + `LVGL` eyes + UART command bridge) + `ESP-DL` / `espdet_pico` for Owner-vs-Guest face recognition & obstacle avoidance.

## 5. Next Tasks for OpenCode
**First read `START_HERE.md` and `docs/PROGRESS.md`: they are newer than the list below. First versions of tasks 2 and 3 are written (`firmware/base_esp32_balance/`, `firmware/head_leo/`), not compiled.** After any change to the balance headers run `node tools/firmware_test/run.js`. No temperature readings anywhere. Do not push to GitHub until the user says so.
1. Inspect `dejiguru/ella-pond` (or `ella-voice-server`) if integrating the `Ella` Render server routes.
2. Write the **Base `ESP32` Arduino firmware** (`XY-160D` PWM + `JGB37-520` quadrature encoders + `MPU-6050` PID + `2× 35 kg` servos + `2× VL53L0X` + UART commands: `MOVE`, `TURN`, `CROUCH`, `STAND`, `SWAY`, `BOUNCE`, `CARGO_MODE`). Pending: `firmware/base_esp32_balance/config.h` and `docs/NEURAL_BALANCE_TUNING.md`.
3. Write/adapt the **Guition `JC4880P443C` `ESP32-P4` ESP-IDF firmware** (Display eyes first → `OV02C10` + `ESP-DL` Owner-vs-Guest & object tracking → `Ella` Wi-Fi 6 bridge → UART commands to Base ESP32).
4. Balance simulation is set to the v6 robot and the 333 RPM motors (`tools/balancer_model/robot_model.py`; old version in `robot_model_178rpm_backup.py`). Run `check_v6.py` to test it. 3D page with the real STLs, terrain, leg levelling, sway dance and get-up: `docs/robot_3d_sim.html` (built by `tools/viewer_3d/build_viewer.py`). Current bolt list: end of `docs/electronics_dimensions.md`. Get-up skids: `skids_v1.scad` (print 2, M3x14 into posts in `torso_v6.scad`). Smart stance network (feels slope and load, sets drive effort and safe speed): `tools/stance_net/`, firmware file `firmware/base_esp32_balance/stance_net.h` (not compiled or run on the ESP32 yet). Turning: `tools/turning/` (tuning and tests), firmware file `firmware/base_esp32_balance/turn_control.h` (also not compiled yet). The base firmware must set `theta_ref` with `firmware/base_esp32_balance/balance_angles.h` whenever crouch or cargo changes. Pending: weigh the real robot, measure motor stall torque, correct the table.
