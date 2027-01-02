# LEO 2v2 — New PC Onboarding (Quick Start)

Everything you need to pick LEO `2v2` right back up on your new laptop from GitHub.

> **Video reminder:** `LEO_video.mp4` (`45 MB`) is NOT in GitHub. Before wiping/returning the old PC, copy it from `Videos\LEO\LEO_video.mp4`.

---

## 1. Clone & open

```bash
git clone https://github.com/dejiguru/wheel-legged-lab-assistant-sim.git
cd wheel-legged-lab-assistant-sim
```

If using an AI assistant (Antigravity / Claude / Codex), open this folder and tell it to read `ONBOARDING.md` and `AGENTS.md` first.

---

## 2. What to install (only what you need)

| For | Install |
|---|---|
| 3D viewers & tests | **Node.js** (LTS) — no `npm install` needed for tests |
| CAD editing / STL export | **OpenSCAD** (`2021.01+`) |
| Plate builder / slicing scripts | **Python 3.12+** with `numpy` |
| Main ESP32 firmware | **Arduino IDE** + ESP32 core `3.x` + `VL53L0X` by Pololu *(or use `.github/workflows/build.yml` online!)* |
| Slicing print plates online | Already set up in **`.github/workflows/slice_2v2.yml`** (PrusaSlicer on GitHub Actions) |

---

## 3. Where every `2v2` file lives

| What | Path |
|---|---|
| **Print plates (`256×256`, Bambu-safe)** | `print_plates_2v2/` (`1_PETG_2v2_legs_and_lid.stl`, `2_PETG_2v2_torso_arms_tray.stl`, `3_PETG_2v2_lid.stl`, `plates_2v2.png`, `READ_ME_FIRST.txt`) |
| **Individual `2v2` STLs** | `stl_2v2/` (`torso_2v2.stl`, `torso_lid_2v2.stl`, `screen_bezel_2v2.stl`, `rear_tray_2v2.stl`, `arm_claw_PRINT_L.stl`, legs, tie rods, knee spacers) |
| **OpenSCAD source (`2v2`)** | `torso_2v2.scad`, `skids_2v2_mini.scad`, `legs_2v2.scad`, `electronics_2v2.scad` |
| **3D robot simulator** | `docs/robot_3d_sim_2v2.html` *(open directly in Chrome/Edge — offline!)* |
| **3D perfboard viewer (`7×9 cm`)** | `docs/veroboard_2v2_3d.html` *(open in Chrome/Edge — glossy FR4, `INA219`, solder fillets & wire links!)* |
| **KiCad PCB (`90×70 mm`, 23 nets)** | `docs/kicad_2v2/leo_2v2_carrier.kicad_pcb` *(drag into [kicanvas.org](https://kicanvas.org) or import into [easyeda.com/editor](https://easyeda.com/editor) for 3D view)* |
| **Wiring guide (`INA219` included)** | `docs/WIRING.md` + `docs/wiring_power.svg` + `docs/wiring_signals.svg` |
| **Training report (`2v2` neural nets)** | `docs/TRAINING_REPORT_2V2.md` |
| **Base ESP32 firmware** | `firmware/base_esp32_balance/` (pins in `config.h`) |
| **Trained `2v2` neural networks** | `nn_weights_2v2_full.h` (`0x132a4c45`, 48×48 balance), `stance_net.h`, `getup_net.h` (`0xab9cb21e`), `event_net.h` (`0xeaa3913b`) |
| **Training weights & scripts** | `tools/balancer_model/weights/` (`full_2v2_mix48.json`, `getup_2v2.json`, `event_2v2.json`, etc.) |
| **Plate & slicer tools** | `tools/make_plates_2v2.py`, `tools/slice_plates_2v2.py`, `.github/workflows/slice_2v2.yml` |
| **Previous `v7` body (kept untouched)** | `print_plates/`, `stl_v7/`, `torso_v7.scad`, `head_v2.scad`, `docs/robot_3d_sim.html` |

---

## 4. Verified `2v2` print numbers (PrusaSlicer, PETG, 4 walls, tree/build-plate-only)

- **Plate 1 (`legs & bezel`, 20% gyroid):** `189 g` (`6.2 g` sup), `8h 17m`
- **Plate 2 (`torso, 2x spring-claw arms & tray`, 15% gyroid, 30°):** `524 g` (`85.2 g` sup), `24h 28m` *(at 20% threshold: `508 g`, `23h 23m`, arms/tray `0 g` support!)*
- **Plate 3 (`rear hatch lid`, 15%, NO support):** `44 g` (`0.0 g` sup), `1h 44m`
- **Total (all 3 plates, 30°):** **`757 g`** (`91.4 g` support), **`34h 28m`**
- **Spring-claw arm alone (`arm_claw_PRINT_L.stl`):** `38 g`, `1.4 g` sup, `1h 46m`

*(Order note for print services: **PETG, tree/organic supports, build plate only, don't support bridges, 4 walls, 15% gyroid (20% legs), DO NOT ROTATE**, no supports on Plate 3.)*

---

## 5. Quick sanity checks after cloning

```bash
node tools/firmware_test/run.js
node tools/firmware_test/brain_test.js
node tools/firmware_test/link_test.js   # known hairline miss: STOP after half a line (0.06 m/s)
```

---

## 6. Electronics & perfboard quick notes

- **Perfboard to buy:** `7 × 9 cm` double-sided FR4 plated PCB (`2.54 mm` pitch), `2× 19-pin` female headers (only ESP32 unplugs!), `2-pin` screw terminal (`12 V IN`), `22–24 AWG` solid-core tinned bus wire + insulated `24 AWG` wire.
- **MPU-6050:** bolt **rigidly directly on the torso shelf** (4 short wires to `J0` on the perfboard — NOT on the perfboard itself!).
- **`INA219` fuel gauge (`0x40`):** replaces the `100 kΩ + 22 kΩ` divider on `SDA=21 / SCL=22 / 3V3`.
  - **CRITICAL:** stock `INA219` has an **`R100` (`0.1 Ω`) shunt = `3.2 A` max**. Do **NOT** pass full motor + servo current (`5–15 A` peaks) through it — either sense `VIN+` with `VIN-` open / logic-only (`< 1 A`), or swap `R100` for an **`R010` (`0.01 Ω`, 2–3 W) shunt**.
- **Power rails:** keep **`5V_P4` (head)** and **`5V_ESP` (base)** **SEPARATE** (share `GND` only). Keep **Hobbywing 5A UBEC (6 V)** and **XY-160D** high-current wires (`14/16 AWG`) **off** the thin perfboard jumpers.

---

## 7. Next steps when you're on your new PC

1. *(Optional, before printing `torso_2v2`)* Update `torso_2v2.scad` upper shelf to a **flat `7 × 9 cm` 4-standoff perfboard mount** + vertical UBEC side pocket (currently molded snap clips + Mini560 side ledges).
2. Print `print_plates_2v2/` (remember to snap out the 2 small servo-hole ribs in `torso_2v2` after printing).
3. Switch `TUNER_WIFI_PASSWORD` in `firmware/base_esp32_balance/config.h` before flashing.
4. Switch battery voltage reading in `firmware/base_esp32_balance/leo_sense.h` from `GPIO 33` divider to `INA219` (`0x40`).
5. **Private files rule:** never commit `ai_bridge/virtual_device.json`, real Wi-Fi passwords, API keys, or photos — this repo is **public**.
