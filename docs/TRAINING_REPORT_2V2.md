# LEO 2v2 Training & Verification Report

**Date:** 2026-12-30  
**Scope:** Simulation-only training, compact mini-skid CAD, bug fixes, and firmware integration for the `2v2` no-neck robot (`90/95 mm` legs, `1.837 kg` empty / `2.187 kg` with `350 g` cargo, `2× JGB37-520 12 V 333 RPM`).  
**Note:** Nothing has been run on physical boards yet. Re-measure real mass, encoder `PPR`, stall torque, and gearbox backlash once assembled, then retrain.

---

## 1. Critical Bugs Found & Fixed

1. **`tools/viewer_3d/physics.js` — `clampTo()` silently ignored the 3rd argument**
   - `clampTo(v, l)` only took 2 arguments, so calls like `clampTo(this.guess.slope, -25, 25)`, `clampTo(this.cargo, 0, 1)`, `clampTo(this.crouch, 36, 70)`, and `clampTo(this.vBat, 10.4, 12.6)` pinned **`slope = +25°`**, **`cargo = 0`**, **`crouch = 36`**, and **`volts = 10.4 V`** whenever `smart = true`.
   - Fixed to accept both `(v, l)` and `(v, lo, hi)`.
   - Impact: 3D simulator `idle 0g` (`smart=true`) dropped from `1.15 m / 7.2°` to **`0.002 m / 0.8°`**; `drive flat 0g` dropped from `4.91 m` to **`2.35 m`** (`0.293 m/s`).

2. **`tools/viewer_3d/physics.js` — `touchFloor()` gearbox spring explosion**
   - Clamping `s[0]` on ground contact shifted wheel angle `s[2]` without shifting motor rotor `s[4]`, winding up the `80 Hz` backlash spring and causing fake `-30` to `-80 m/s` spikes on falls and bumps.
   - Fixed by moving `s[4]` with `s[2]` and using `4×` finer substeps while `slip` or `lying`.
   - Impact: `15 mm` bump with `350 g` cargo went from crashing at `-80 m/s` to passing smoothly (`2.22 m`, `maxTilt = 2.7°`).

3. **`firmware/base_esp32_balance/leo_control.h` — `LeanFilter` forward-accel lag**
   - Added `accelHold_` (`0.15 s`) to pause accelerometer updates during forward acceleration (never delays emergency braking).
   - Added inverted-pendulum-safe doorstep/kerb forward-lean assist (`bumpBoost_`, max `2.2°`, disabled when laser-blocked or tilted past `10°`).

4. **`torso_2v2.scad` — invisible `TTP223` touch slot**
   - Old `v2_touch_slot()` (`Z = 59.0..64.6 mm`) stopped `0.25 mm` below the real inner roof ceiling (`64.85 mm`), and the outer hex marker (`Z = 65.5..67.0 mm`) was buried inside the solid roof (`64.85..68.85 mm`).
   - Rebuilt with exact sloped roof frame (`v2_roof_frame()`), uniform **`1.49–1.50 mm`** sensing wall, twin retention rails (`Y = ±5.2 mm`), and visible `0.80 mm`-deep outer hex ring.

---

## 2. Compact `2v2` Mini-Skid (`skids_2v2_mini.scad`)

- **Why a skid is physically required:** Even optimal multi-rocking cannot lift `2v2` from a `75°` face-plant without skids (`0 g`: best `72.7°`; `350 g`: best `66.5°`). Combined `333 RPM` stall torque is `~1.00 N·m` vs `1.64–2.13 N·m` gravity torque at `75°`.
- **New compact design:** `skids_2v2_mini.scad` → `stl_2v2/skids_2v2_mini.stl` (`Simple: yes`, 1 solid manifold body, `1,336` tris, `~42.3 g` solid / `~25–30 g` printed each).
  - Drops **`27 mm`** below `torso_2v2` bottom (`Z = -64 → -91 mm`, less than half of `v6`'s `59 mm`).
  - Rounded `r = 7.5 mm` tips at `X = ±90 mm` give an exact **`29.1°` folded rest angle**.
  - Ground clearance: **`102.5 mm`** standing (`36°`), **`42.2 mm`** folded (`70°`).
  - Mounts onto existing `torso_2v2` bottom M3 holes (`X = [-28, +34], Y = ±34 mm`).

---

## 3. All 4 Trained Neural Networks

| Network | File | ID | Shape (params) | Result |
|---|---|---|---|---|
| **Balance** | `nn_weights_2v2_full.h` | `0x132a4c45` | `9 → 48 → 48 → 2` (2,930) | Score **`2.117`** (kept over seed-2 `2.989` and `32×32` `2.960`) |
| **Smart Stance** | `stance_net.h` | retrained `2v2` | `9 → 24 → 24 → 5` (965) | `35,638` train / `3,960` test rows; slope `1.35°`, load `0.055 × 350 g` (`~19 g`), safe speed `0.007 m/s` median error |
| **Auto Get-Up v2** | `getup_net.h` | `0xab9cb21e` | `7 → 16 → 2` (162) | **`14/16`** multi-surface (`100%` on flat, rough, `5°` ramp, cables across `0–350 g` & `10.4–12.6 V`; `slick mu=0.35` struggles) |
| **Event Classifier v2** | `event_net.h` | `0xeaa3913b` | `6 → 16 → 5` (197) | **`1464/1477` (`99.12%`)** held-out accuracy on real physics rollouts (`NORMAL 99.7%`, `LIFTED 100%`, `STUCK 100%`, `SLIPPING 92.5%`, `PUSHED 100%`) |

*(Old `v6` stance backup preserved in `firmware/base_esp32_balance/stance_net_v6_backup.h` and `tools/stance_net/stance_v6_backup.json`.)*

---

## 4. Built Simulator & Gestures

- **`docs/robot_3d_sim_2v2.html`**: `29` STL parts (including `torso_2v2.stl` + `skids_2v2_mini.stl`), **`49,816` triangles**, **`1.33 MB`**.
- **Embedded nets:** `NN=0x132a4c45`, `GETUP=0xab9cb21e`, `EVT=0xeaa3913b`, plus retrained `2v2` `stance_net`.
- **Features added:** **Auto get-up (neural network)** checkbox (on by default, `1.2 s` delay, max 3 tries), live **Motion** readout (`Normal / Lifted / Stuck / Slipping / Pushed`), and **5 balance-safe gestures** (`Bow`, `Nod`, `Wiggle`, `Startle`, `Sleepy`) in both `leo_control.h` and the 3D simulator.

---

## 5. Final Verification Results

| Suite | Result | Key numbers |
|---|---|---|
| `node tools/firmware_test/run.js` | **`all passed`** | `stands still: 0.0 cm`, `noisy sensors: 0.0°`, `feels 0 g: 3 g`, `feels 350 g: 342 g`, `stairs 0.3 m/s: 4 cm`, `stairs 0.35 m/s: 2 cm`, `6/6` get-ups (`events 1,2,3`) |
| `node tools/firmware_test/brain_test.js` | **`ALL OK`** | `falls: gets up by himself: true`, `picked up after a fall: 0 times` |
| `node tools/firmware_test/link_test.js` | **`24/25`** | Only hairline miss: `STOP after half a line: speed 0.06 m/s` |
| 3D Sim E2E (HTML-embedded data) | **`24/24`** | Idle `0.002/-0.001 m`, flat drive `2.35/2.05 m`, `10°` ramp `2.20 m`, `15 mm` bump `2.22/2.22 m`, `10/10` gestures (`≤ 4.2°`), **`7/7` auto get-ups** (incl. `350 g` at `10.4 V`, face & back, `±0.5°`) |
| `conditions.js pushes` (previous run) | **`12/13`** | Only `WEAK`: `push while slippery` (`0.22 / 0.41 N·s`) |
| `conditions.js terrain` (pre-clampTo fix) | **`56/60` (0 falls)** | `flat 2.41 m`, `flat+350g 2.43 m`, `flat+350g lo 2.37 m`; `15 mm` vertical kerb stops safely with `350 g` cargo at true `0.30 m/s` |

---

## 6. Pending Until Real Hardware Arrives

- Weigh built `2v2` robot; measure real encoder `PPR`, stall torque, and backlash; retrain `lqr_grid.py` → `nn_full.py` → `stance_net` → `getup_net`.
- `ESP32-P4` head camera: add **`90°` frame rotation** and optional **`5.5 cm` parallax offset** for the side-mounted `OV02C10`.
- Test Arduino/ESP-IDF compiles via GitHub Actions before flashing (ask before pushing to the public repo).
