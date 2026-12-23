# Where we stopped (22 December 2026)

The main board code compiles online (GitHub Actions, 23 December 2026: 85% of program space, 33% of memory). The head code also compiles online (ESP-IDF 6.1, 3% of the app slot free; "Hey Leo", the offline phrases and the person, face, owner and hand sign models are built in but not tried). Nothing has been run on a real board. Pushed to GitHub on 22 December 2026.

## Done
- Torso with the floor laser, head with the touch sensor (print files in `Downloads\ROBOT_STL`).
- Wiring and messages: `docs/WIRING.md`, `docs/HOW_THE_BOARDS_TALK.md`.
- Balance code with both neural networks: passes all simulation tests, including calibration and holding the stick against a wall.
- Read through: main ESP32 program, tuning page server, P4 board, link, brain (touch, voice tools), joystick server, camera, eyes and screens.
- Demos run with the simulated robot: tuning page and joystick page (joystick: PIN, driving, picture, stop when silent).

## Not checked
- Eyes demo page (`tools/face_demo/index.html`): swipe, hold and "pat his head" buttons. All 20 feelings are in `docs/leo_faces.png`.
- Joystick page: its buttons, reconnect, iPad and portrait sizes.
- Needs the real board: camera picture (colours, upside down), video smoothness, screen, sound, GPIO 30 on plug JP1.

## Not written yet
- The AI models themselves. The slots are ready in `leo_ai.h` / `leo_ai.cc`; load models in `leo_ai_models.cc` (table in `firmware/head_leo/README.md`). Until then "follow me" and "come here" answer "not ready", and anyone who talks to him can move him.
- Nothing uses the Motion and Objects slots yet. Offline phrases and hand signs are listed in `leo_words.cc` (check: `node tools/firmware_test/check_words.js`); they need the MultiNet and hand models.
- Wake word "Hey Leo": chosen in menuconfig when building, not tried yet.
