# LEO

LEO is a two-wheeled robot with legs. He balances, talks, shows feelings with his eyes, and is being taught to follow people. A final year project by Adedeji Techs.

![LEO's faces](docs/leo_faces.png)

**Status, December 2026:** 3D design, simulation and a first version of all the code are done. **The main board code compiles online (GitHub Actions, 23 December 2026: 85% of program space, 33% of memory). The head code also compiles online (ESP-IDF 6.1, 3% of the app slot free; "Hey Leo", the offline phrases and the person, face, owner and hand sign models are built in but not tried). Nothing has been run on a real board.**

## Continue on a new laptop

```
git clone https://github.com/dejiguru/wheel-legged-lab-assistant-sim.git
```

1. Read [START_HERE.md](START_HERE.md), then [docs/PROGRESS.md](docs/PROGRESS.md) (what is done, what is checked, what is next).
2. Using an AI assistant? Open this folder in it and tell it to read [AGENTS.md](AGENTS.md) first.
3. Install only what you need:

| For | Install |
|---|---|
| The demos and tests | Node.js |
| 3D parts | OpenSCAD, and your slicer |
| Main ESP32 code | Arduino IDE, ESP32 core 3.x, library "VL53L0X" by Pololu |
| P4 head code | ESP-IDF 6.0.1 or newer (large download); see [firmware/head_leo/README.md](firmware/head_leo/README.md) |
| Training the networks | Python 3.12 |

Check that everything arrived:

```
node tools/firmware_test/run.js
node tools/firmware_test/link_test.js
node tools/firmware_test/brain_test.js
node tools/firmware_test/conditions.js terrain
node tools/firmware_test/check_words.js
```

## What to print

Easiest: print the four ready-made plates in `print_plates/` once each (256 x 256 mm bed). Settings are in `print_plates/READ_ME_FIRST.txt`; `tools/make_plates.py` makes the plates again after a part changes. The plates hold the v7 body and lid. The single parts:

| Part | File | How many |
|---|---|---|
| Torso | `stl_v7/torso_v7.stl` (lies on its front face) | 1 |
| Torso lid | `stl_v7/torso_lid_v7.stl` (lies on its rear face; the old lid does not fit v7) | 1 |
| Head front | `stl_v7/head_front_v2_light.stl` (same outside, thinner side walls) | 1 |
| Head back cover | `stl_v6/head_back_cover_v2.stl` | 1 |
| Screen bars | `stl_v6/head_screen_bars_BOTH.stl` | 1 (both are in the file) |
| Get-up skids | `stl_v6/get_up_skids_BOTH.stl` | 1 (both are in the file) |
| Knee spacers | `stl_v6/knee_spacers_ALL_4.stl` | 1 (all four are in the file) |
| Thighs (stronger, solid) | `stl/thigh_link_left.stl`, `stl/thigh_link_right.stl` | 1 each |
| Shins (stronger, solid) | `stl/shin_motor_mount_left.stl`, `stl/shin_motor_mount_right.stl` | 1 each |
| Tie rods | `stl_v6/tie_rods_BOTH.stl` | 1 (both are in the file) |
| Rear tray | `stl_v7/rear_tray_v7.stl` (same bolts, 35 % less plastic) | 1 |
| Clip test | `stl_v6/clip_test.stl` | 1, print this first |

The legs were made stronger: picture and stress results in [docs/LEG_STRENGTH.md](docs/LEG_STRENGTH.md).

![Old legs left, stronger legs right](docs/leg_strength.png)

`tools/make_pairs.py` makes the "BOTH" files from the single parts; run it again if one of those parts changes. The other files in `stl/` and everything in `cad/` belong to the older v4 body.

## Not in this repo

- The video, voice model, old backups and training recordings (large; `tools/stance_net/2_make_drives.js` makes the recordings again)
- `ai_bridge/virtual_device.json` and other files with private device numbers. Never add them: this repo is public.

`controllers/`, `worlds/` and `webots.yaml` are the older Webots simulation.
