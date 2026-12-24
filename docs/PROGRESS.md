# Where we stopped (22 December 2026)

The main board code compiles online (GitHub Actions, 23 December 2026: 85% of program space, 33% of memory). The head code also compiles online (ESP-IDF 6.1, 3% of the app slot free; "Hey Leo", the offline phrases and the person, face, owner and hand sign models are built in but not tried). Nothing has been run on a real board. Pushed to GitHub on 22 December 2026.

## Done
- Torso with the floor laser, head with the touch sensor (print files in `Downloads\ROBOT_STL`).
- Wiring and messages: `docs/WIRING.md`, `docs/HOW_THE_BOARDS_TALK.md`.
- Balance code with both neural networks: passes all simulation tests, including calibration and holding the stick against a wall.
- Read through: main ESP32 program, tuning page server, P4 board, link, brain (touch, voice tools), joystick server, camera, eyes and screens.
- Demos run with the simulated robot: tuning page and joystick page (joystick: PIN, driving, picture, stop when silent).

- Browser talk with LEO through Xiaozhi (`ai_bridge/start_leo.bat`): voice, camera, tools and long silences tested with computer-made speech, 24 December 2026. Sound goes compressed (Opus) both ways, so it also fits a phone's mobile connection; phones play louder. The same camera texts are now in the head code; those head changes are not compiled yet.

- Both boards' real message code joined on the PC (`tools/firmware_test/link_test.js`), 24 December 2026: every command and event, cut cable, damaged lines, dead laser, fall and get-up. Fixed in both firmwares: damaged lines could give wrong numbers; STOP could be lost behind half a line; the head did not know that a dead laser stops him driving (`blind`). By reading only: after a fall "stand up" works when somebody holds him upright, and he does not try to get up in somebody's hands. **These changes, on both boards, are not compiled yet.** One lost digit inside a number still cannot be noticed (the lines have no checksum); the next line, 0.1 s later, corrects it.

- Harder simulations with the real code, 24 December 2026 (`conditions.js`, `brain_test.js`; all in simulation, nothing on a real robot):
  - 20 floors x empty, 350 g, 350 g with a low battery; random robots that differ from the plan; pushes at 13 bad moments.
  - His limits at 0.3 m/s: clean rubber on a good floor climbs an 18 mm step, dusty floor 15 mm, slippery floor 8 mm. Ramps of 22 deg even when slippery. Stones with sides of 45 deg are too much for these wheels.
  - Weight and CAD: no change needed. Weight 15 mm higher takes about 9 % harder pushes, 15 mm lower 10 % less. Wheels of 80 mm do not climb better (grip is the limit) and are worse on slippery ramps.
  - Changed in the balance code: he starts when held within 6 deg of upright (was 3: 14 of 120 random robots never started); the leg calculation needs 64 % fewer sine calls per step, same answers within 0.01 deg. Other strengths and dampings, and the networks, were not better than what we have, so no new training.
  - Changed in the head: "come here" ended about 3 m away and "follow me" trailed 3 to 4 m behind, because the height of the box says nothing up close. He now uses its width and the front laser and stops at about 1 m (0.9 to 1.4 m, depending on the lens, which we do not know yet: `kNearWidth` in `leo_brain.cc`). He waits up to 10 s when somebody steps in between, and looks one full turn round before he gives up.
  - Both boards compile online with these changes (24 December 2026). Not run on a real board.

- Body v7, 24 December 2026 (`torso_v7.scad`): the v6 body with the cut corners, face lines, slashes and fins of the head. Same mounting points, shelf, battery deck and sensors. Checked on the print files with `tools/check_body.js`: one closed piece, all holes as in v6, no part touches the shell, nothing stands out toward the legs. About 3 % more plastic than v6. New lid too (the v6 lid pads stuck 0.5 mm into the body; fixed in v7). The plates in `print_plates/` hold v7. Sliced online with PrusaSlicer (`slice.yml`): plate 1 264 g, 12 h 41; plate 2 429 g, 19 h 07; plate 3 232 g, 9 h 19; plate 4 58 g, 2 h 22; together about 983 g and 43.5 h, of it 43 g support. The body alone needs 32 g support (v6: 31 g), the lid 3 g (old lid: 7.5 g). Not printed.

## Not checked
- Eyes demo page (`tools/face_demo/index.html`): swipe, hold and "pat his head" buttons. All 20 feelings are in `docs/leo_faces.png`.
- Joystick page: its buttons, reconnect, iPad and portrait sizes.
- Needs the real board: camera picture (colours, upside down), video smoothness, screen, sound, GPIO 30 on plug JP1.

## Not written yet
- The AI models themselves. The slots are ready in `leo_ai.h` / `leo_ai.cc`; load models in `leo_ai_models.cc` (table in `firmware/head_leo/README.md`). Until then "follow me" and "come here" answer "not ready", and anyone who talks to him can move him.
- Nothing uses the Motion and Objects slots yet. Offline phrases and hand signs are listed in `leo_words.cc` (check: `node tools/firmware_test/check_words.js`); they need the MultiNet and hand models.
- Wake word "Hey Leo": chosen in menuconfig when building, not tried yet.
