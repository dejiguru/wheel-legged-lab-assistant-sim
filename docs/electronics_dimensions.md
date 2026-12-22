# Electronics Dimensions & CAD Fit Check (`robot_assembly.scad`)

Researched datasheet / vendor dimensions for every electronic component in the locked hardware stack (see `AGENTS.md`), compared against `robot_assembly.scad`. All dimensions in millimetres unless noted.

> **Rule of thumb used in CAD:** where a datasheet and a vendor listing disagree, the CAD envelope takes the larger value so printed parts clear the worst variant. Each deviation is called out below.

---

## 1. Head Unit

### Guition `JC4880P443C-I-W` 4.3" ESP32-P4 + ESP32-C6 smart display (portrait)

| Item | Researched value | Source |
|---|---|---|
| Bare module footprint (portrait) | **117.01 × 69.41** (W × H in portrait = 69.41 × 117.01) | Guition official spec V1.0, p.4 "Module size 117.01 × 69.41 mm" |
| Front face with protective case | **114.40 × 66.80** | Guition spec (with-shell SKU `JC4880P443C_I_W_Y`) / LaskaKit listing |
| Overall depth with case | **13.8** | Make Electronics product listing (`3me3072`) |
| Active display area | **93.60 × 56.16** (portrait) | Guition spec p.4 "Effective display area 93.60 × 56.16 mm" |
| Resolution / panel | 480 × 800 IPS, ST7701S, 2-lane MIPI-DSI, GT911 touch (I2C 0x5D) | Guition spec p.4; Revoltn `ESP32-P4-Display-Projects` board README |
| Compute / memory | ESP32-P4 (dual-core RISC-V, 360 MHz spec / 400 MHz on rev v3), 768 KB HP L2MEM, 32 MB PSRAM, 16 MB flash, ESP32-C6 Wi-Fi 6 / BLE radio | Guition spec p.3–4; Revoltn README |
| Audio | ES8311 codec + NS4150 class-D amp + onboard analog mic; speaker on **MX1.25 2P** | Revoltn README / schematic transcripts |
| Camera port | **FPC2**, 15-pin 0.3 mm pitch, 2 lanes + clock, SCCB at 0x36 (shared I2C GPIO7/8) | sascha432/esp32-hassctrl doc; Revoltn README |
| Headers | **2×13, 2.54 mm** pitch (JP1) | sascha432/esp32-hassctrl doc; LaskaKit listing |
| Power / mass | 5 V, ~320 mA typical; ~120 g with shell | Guition spec p.4 |
| Mounting holes (official drawing) | **4x O2.0 mm** on a **108.0 x 60.0 mm** rectangle, inset **4.505 mm** from the 117.01 mm edges and **4.705 mm** from the 69.41 mm edges (portrait: 60 mm across Y, 108 mm along Z) | Guition official 3-Structure_Diagram/JC4880P443C_I_W_Y.pdf (back view, 4*D2, 108/60/4.5/4.7) |

**CAD status — FIXED**
- `screen_pcb_w = 69.41`, `screen_pcb_h = 117.01`, `screen_pcb_t = 13.8` (was using only the 66.8 × 114.4 front-with-case footprint, no depth).
- `screen_act_w = 56.16`, `screen_act_h = 93.60`.
- Head helmet enlarged to **144 × 138 × 92 mm** (`head_w`, `head_h`, `head_d`); **4 mm** visor bezel (`126 × 118 × 4 mm` in v2, was 6 mm).
- Pocket is now `screen_pcb_t + 1.2 = 15.0` deep × `70.91` wide × `118.51` tall at `x = 32.0` (spans **x 24.5…39.5**). Module envelope sits at `screen_mod_x = 32.1`, spans **x 25.2…39.0** → **0.7 mm rear gap, 0.5 mm bezel overlap, 0.75 mm side clearance** per side.
- Module front face is `screen_face_x = 39.0` (flush with the visor-bezel back). The bezel front is `x = 44.0` (v2 4 mm bezel), so the active glass is **recessed 5 mm** behind the visor face — a deliberate visor look, not a collision.
- Active window is framed **+0.6 mm per side** around the 56.16 × 93.60 active area (`57.36 × 94.80`, r = 8) so the rounded-corner window never clips active pixels or the touch edges.
- Assume `13.8 mm` depth is the front-of-glass to back-of-PCB envelope; the front face with case is smaller than the bare PCB footprint, so using the bare footprint through the full depth is conservative.

### OV02C10 2 MP MIPI-CSI camera (factory option fitted to FPC2)

| Item | Researched value | Source |
|---|---|---|
| Sensor | OmniVision **OV02C10**, 2 MP, 1920 × 1080 @ 60 fps max, 1.116 µm pixel, 10-bit RAW, 1/2-lane MIPI-CSI | OV02C10 Product Brief v1.1 |
| Lens assembly | **5.50 × 3.60 × 2.80** | OV02C10 Product Brief v1.1 |
| Sensor package | 4.4 × 2.4 × 1.0 (bare VL-family style package; separate from lens) | Product brief |
| Reference camera module PCB | ~**25.0 × 8.0** (KLT-MFA98-OV02C10 class) | Vendor module drawing |
| Guition factory camera module | **Not published** — only camera aperture and lens are modelled; check the supplied camera module against the 25 × 8 mm class reference before printing the forehead/bezel | — |
| Bus | SCCB 7-bit address **0x36**, self-clocked (no XCLK/PDN/RESET from P4), 15-pin FPC2 | Revoltn README; sascha432 doc |

**CAD status — UPDATED / PARTIALLY UNCONFIRMED**
- Forehead aperture in bezel is a Ø8 → Ø10 tapered bore along X at **z = 50.8** (8 mm above the active-area top at z = 42.8; bezel top at z = 55.0), leaving a **3.4 mm web** between the camera bore and the screen window and ~1.5 mm bezel material above the lens.
- Preview lens: Ø5.5 mm barrel, 3.2 mm front glass, tip proud of the bezel at `head_camera_x = 45.0` (`x 42.5…47.85`). `camera_lens_d = 5.5`.
- The Guition camera PCB is not drawn (dimensions unpublished); the aperture accepts the lens and the printed brow/bezel can be trimmed once the factory module is measured.

### 2030 cavity speaker (8 Ω, 2 W, chin-facing)

| Item | Researched value | Source |
|---|---|---|
| Format | **2030 cavity speaker** (20 × 30 mm face, built-in sound cavity) | Waveshare product listings |
| Body, 4-pin PH1.25 variant | **20 × 30 × 5.5**, 8 Ω ±15 %, 2 W, 0–20 kHz, ≈150 mm lead, ~6 g | Waveshare SKU 27745 |
| Body, Type B 2-pin PH1.25 variant | **20 × 30 × 6.8**, 8 Ω ±20 %, 2 W, 0–20 kHz, ≈120 mm lead, ~5 g | Waveshare SKU 27859 |
| CAD envelope | **20 (X) × 30 (Y) × 6.8 (Z)** — conservative max thickness | Max of the two variants |
| Board header | Guition `JC4880P443C` speaker header **MX1.25 2P**, ES8311 codec + NS4150 amp | Guition spec / Revoltn README |

**CAD status — ADDED**
- `speaker_w = 20.0`, `speaker_l = 30.0`, `speaker_h = 6.8` (5.5 mm 4-pin variant also fits). Older 52 mm wide grille slots were replaced to match the 2030 footprint.
- Mounted **inside the head cavity on its floor, facing downward**: head-local centre `(x = 11.0, y = 0, z = −60.58)` → spans **x 1…21, y ±15, z −63.98…−57.18**. The cavity floor there spans x −14…38, y ±45 (≈ 52 × 90 mm), so the speaker sits well inside it and clear of the display pocket (x 24.5…39.5; 1.5 mm gap).
- Four **corner retainer posts** (2.4 × 2.4 × 9 mm) at x = −0.5 / +22.5, y = ±16.5, z −65.48…−56.48: 0.3 mm clearance around the speaker footprint (clear span 0.7…21.3 × ±15.3), 0.7 mm above the 6.8 mm envelope, anchored 1.5 mm into the solid floor; front posts end at x = 23.7 (0.8 mm short of the screen pocket wall at x = 24.5).
- **Chin grille (v3.3 C3):** 5 through-slots, each **12 (X) × 2.6 (Y) mm**, spaced 5.5 mm at y = −11, −5.5, 0, +5.5, +11, cut z −71…−53 through the 3 mm chin floor (outer bottom z = −66.98, inner cavity floor z = −63.98). Slot field is **x 7…19, y ±12.3** (centre x = 13), inside the 20 × 30 speaker face (x 1…21; 6 mm rear / 2 mm front margin). The rear slot edge clears the neck tongue root (x ≤ 5.59 at the underside) by **1.41 mm** (0.81 mm at the cavity floor), so every slot is fully open — no fused/blind rear notch.
- **Assembly:** the speaker (20 × 30 × 6.8) passes through the 69.41 × 117.01 mm screen opening/pocket and drops onto the cavity floor before the display module is seated.
- **Connector check:** Guition uses **MX1.25 2P** (1.25 mm pitch, 2-pin), while the Waveshare 4-pin 2030 uses PH1.25 4-pin (Type B uses PH1.25 2-pin). Same 1.25 mm pitch family, but confirm your kit's speaker plug is a 2-pin 1.25 mm plug (or re-pin/re-terminate the cable) before first power-up.

### Upward and front range sensors — GY-530 VL53L0X ToF carriers (×2, front chin + top brow)

| Item | Researched value | Source |
|---|---|---|
| Bare VL53L0X sensor | **4.4 × 2.4 × 1.0** | ST VL53L0X datasheet |
| Common GY-530 breakout | **25.0 × 10.7 × 4** (some listings 18 × 13 × 2; Pololu carrier 13 × 18 × 2) | GY-530 vendor listings; Pololu #2490 |

**CAD status — FIXED**
- `tof_l = 25.0`, `tof_w = 10.7`, `tof_t = 4.0` (was 11 mm wide).
- **Front chin pod:** cutout 26 (Y) × 13 (Z) × 22 (X) at `z = torso_cz − 34`; module envelope 25 × 10.7 × 4 sits inside with ≥ 0.65 mm clearance and a 3 mm protective recess behind the cowling tip, facing +X.
- **Top brow pod:** pod hull at `brow_pod_x = 19.0`, `brow_pod_z = 60.64`; cutout `15 × 27 × 14.14` (Z = 58.5..72.64) clears the 10.7 × 25 carrier, module sits 1 mm proud of the pod top for a clear upward view. Two Ø6.8 × 5.14 mm bosses with blind Ø2.7 pilots stand on the 2.5 mm pocket floor at Y = ±9.75 (M3 × 6, ~4.4 mm engagement on a 1.6 mm PCB). **v3.4 C4:** one full-width rear wire trench through the pod floor (X = 11.5…15.1, Y = −12…+12, Z = 55…59, r = 1.3; 3.6 × 24 mm) runs 1.45 mm under the PCB rear edge (X = 13.65) so the GY-530 harness drops straight into the head cavity from either Y-end header; 0.5 mm clear of the Ø6.8 bosses (X ≥ 15.6). Replaces the v3.3 3 × 5 mm corner slots.

---

## 2. Base Balance Electronics

### Ai-Thinker ESP32 NodeMCU-32S

| Item | Researched value | Source |
|---|---|---|
| PCB | **48.26 × 25.4 × ~3** (DIP-38: 2 × 19 pins, 2.54 mm pitch; 45.72 mm pin span) | Ai-Thinker NodeMCU-32S datasheet / board drawing |
| Logic / radio | ESP32, 3.3 V logic, 2.4 GHz Wi-Fi + BLE, micro-USB | Ai-Thinker datasheet |

**CAD status — FIXED**
- `mcu_l = 48.26`, `mcu_w = 25.4`, `mcu_t = 3.0`; preview adds 2 × 19 socket/header strips at 2.54 mm pitch (45.72 mm long, 8 mm high).
- **Note:** the Ai-Thinker NodeMCU-32S board is the **38-pin** (2 × 19) 2.54 mm version measured above; CAD and `AGENTS.md` follow the 38-pin datasheet.

### GY-521 MPU-6050 6-axis IMU

| Item | Researched value | Source |
|---|---|---|
| Breakout PCB | **21 × 16**; ~3 mm PCB + components + 8-pin 2.54 mm header | GY-521 vendor mechanical drawing |

**CAD status — MATCH** (`imu_l = 21.0`, `imu_w = 16.0`, `imu_t = 3.0`; PCB only, header not drawn). Mounted flat in the upper electronics bay at torso-local `(0, 8, +4)` — clear of NodeMCU (`y −34.7…−9.3`) and UBEC (`z 15…25`).

### XY-160D dual H-bridge motor driver

| Item | Researched value | Source |
|---|---|---|
| PCB outline | **55 × 55** (datasheet drawing 54.99 × 54.99) | Handsontec XY-160D datasheet (Mechanical Dimension drawing) |
| Height | **13** per Handsontec datasheet vs **16** per several vendor listings | Handsontec datasheet; Robot Pi Shop / gramaziokohler XY-160D doc |
| Mounting holes | **M3 (3.0 mm)** at **≈48.0–48.2 mm square grid** (≈3.4 mm from PCB edge), measured from the Handsontec drawing | Measured from Handsontec drawing |
| Electrical | 6.5–27 V motor supply, 7 A continuous / 50 A peak per channel, 5 V logic | Handsontec datasheet; gramaziokohler doc |

**CAD status — FIXED / CONSERVATIVE**
- `driver_w = 55.0`, `driver_d = 55.0`, `driver_h = 16.0` — keeps the 16 mm vendor clearance envelope; the 13 mm datasheet body is 3 mm less tall, so the standoffs can be shortened by 3 mm if building to the Handsontec drawing.
- `driver_pitch = 48.2` → M3 standoffs moved from ±23.5 mm to **±24.1 mm** in X and Y, matching the datasheet drawing. Standoffs run z = −60…−52 and meet the board underside at `board_cz = −44`.
- Board sits at torso-local `(−17, 0, −44)` → spans x −44.5…10.5, y ±27.5, z −52…−36: inside the 100 × 118 mm cavity with ≥ 5.5 mm side clearance and 1.5 mm clear of the LiPo in X.

### 35 kg digital hip servos (×2, DS3235 class)

| Item | Researched value | Source |
|---|---|---|
| Case (datasheet) | **40 × 20 × 38.5** | DSSERVO DS3235-270 datasheet |
| Case (vendor variants) | 40 × 20 × 40.5 / 40.5 × 20.5 × 40.5 / 40 × 20 × 38.5 | AliExpress / vendor listings |
| CAD envelope | **40.5 L (X) × 20.5 W (Z) × 40.0 H (along spline, Y)** + **4.0 mm** spline / horn end (5.0 mm station `servo_spline`) | Conservative union of variants |
| Spline / horn | 25T metal spline, ~60 g, 5–7.4 V (spec 1.9–2.3 A stall) | DS3235 datasheet |

**CAD status — FIXED**
- `servo_l = 40.5`, `servo_w = 20.5`, `servo_h = 40.0`, `servo_spline = 5.0`.
- Servo case spans |y| 31.0 → 71.0. 25T spline (z 40 → 43.5 local) fills |y| 71 → 74.5; the metal horn (Ø22 × 2.5, z 41.5 → 44.0) sits in the **71..75 mm gap** and bears on the hip hub inboard face at |y| = 75.0 (hub centre bore is Ø7.6, so the spline and the horn's centre screw head clear). The 4 horn screws are seated on the hub outer face at |y| = 87.
- Torso servo pockets changed from 39.5 mm to **`servo_h + 0.8 = 40.8` through-depth** and **`servo_l + 0.8 × servo_w + 0.8 = 41.3 × 21.3`** cross-section → 0.4 mm radial clearance, cut through side wall and armour bezel.
- `servo_35kg_ref()` rebuilt from exact variables (13 mm bottom + 14 mm red mid + 13 mm top = 40 mm case; Ø7 × 3.5 spline, Ø22 × 2.5 horn).
- **H1/H2:** the side armour has a 55 × 21 × 3 mm ear/flange relief pocket at |y| = 68..71 (`servo_ear_relief = true`), and the 8 ear screws are **M3 × 16** (tip |y| = 58, 7.0 mm thread in the Ø2.8 pilot at |y| = 57..65). Verify your servo's flange plane before printing.

### JGB37-520 12 V 333 RPM 30:1 geared DC motor with quadrature Hall encoder (×2)

| Item | Researched value | Source |
|---|---|---|
| Gearbox | **Ø37 mm** round spur gearbox; **6× M3 tapped holes on a Ø31 mm PCD centered on the gearbox**; tapped depth is not stated on the supplier drawing (`ink.parts` record lists ≈3 mm) | Open Impulse / `ink.parts` JGB37-520 drawing & frame data; The Engineering Projects JGB37-520 reference tables |
| Motor can | **Ø33 × 22.7 mm** 520 brushed motor | `ink.parts` JGB37-520 frame (`can-diameter 33`, `motor-length 22.7`) |
| Output shaft | **Ø6 mm D-shaft**, 15.5 mm projection beyond a **Ø12 mm × 6 mm** pilot boss (21.5 mm total from mounting face); 12 mm flat, 5.5 mm across flat; **7 mm eccentric** from gearbox center | Open Impulse / `ink.parts` supplier drawing; The Engineering Projects reference tables |
| Mounting pattern | Shaft is offset **+7 mm** from gearbox center. Relative to the gearbox center, the 6 holes are at **0°/60°/120°/180°/240°/300°** in the supplier front view (shaft toward +Y), which is **±30°/±90°/±150°** from the gearbox→shaft direction. CAD puts the shaft along local `+X`, so holes sit at **30°/90°/150°/210°/270°/330°** around `gb_x = 108` | Derived from `ink.parts` tap coordinates `(15.5, 7)`, `(7.75, 20.423)`, `(-7.75, 20.423)`, `(-15.5, 7)`, `(-7.75, -6.423)`, `(7.75, -6.423)` about the output axis; matches the front-view drawing |
| Gearbox length / mass | **L = 19 mm** at 6.25:1 (30:1 is longer); reference mass **144 g** (6.25:1, non-encoder) | `ink.parts` JGB37-520-12V-6.25to1 frame data |
| Torque / current (333 RPM 30:1) | Stall **4.8 kg·cm = 0.47 N·m at 3 A**; rated **3.3 kg·cm = 0.32 N·m at 250 RPM** (≤4 W) | Yahboom `MD520Z30_12V` table, recorded in [`BRUSHED_MOTOR_BENCHMARKS.md`](BRUSHED_MOTOR_BENCHMARKS.md) |
| Encoder | Quadrature Hall, **11 PPR × 4 edges × 30:1 = 1320 counts per wheel revolution** on the Yahboom 333 RPM `MD520Z30_12V`; some vendors list other PPR (e.g. 20 PPR), so count edges on your actual unit | Yahboom 520 / MicroROS constants, recorded in `BRUSHED_MOTOR_BENCHMARKS.md` |

**CAD status — MATCH** (`motor_d = 37.4` print clearance for the Ø37–37.4 gearbox, `motor_len = 62.0` envelope for gearbox + 520 motor + Hall encoder housing, `motor_offset = 7.0`; collar bore `37.6` / OD `47.0`; flange floor `Z=-5..+1` with 6× `Ø3.4` through-holes + `Ø6.2` counterbores on the `Ø31 mm` PCD and a `Ø12.4 mm` output-boss bore at wheel axle `X=115`). **Measure the actual 30:1 encoder motor overall length against the 62 mm envelope and check the tapped-hole depth before choosing face-screw length — use M3 × 6 mm with the 3.5 mm plate under each head (≈2.5 mm engagement) and never bottom screws in the gearbox.**

### Wheels, couplings, bearings (mechanical)

| Item | Researched value | Source |
|---|---|---|
| Wheels | **Ø67 × 28 mm** soft rubber, 12 mm hex hub | AGENTS.md locked BOM |
| Couplings | **6 mm → 12 mm** metal hex shaft couplings | AGENTS.md locked BOM |
| Knee bearings | 608ZZ, **8 × 22 × 7 mm** | AGENTS.md BOM |
| Axle bolts | M8 × 45 mm knee axle + 5 mm inner-race sleeve; M4 tie-rod pivots | AGENTS.md BOM |

**CAD status — MATCH** (`wheel_d = 67`, `wheel_w = 28`, `wheel_y = 120` spans 106..134; `bearing_od = 22.2` press-fit, `bearing_h = 7.0`, `axle_hole_d = 8.2`). **Knee load path (C1):** the thigh inboard wall (`|y| = 75..79.6`) has a Ø13 clearance bore; a 5 mm Ø12/ID8.4 sleeve (`|y| = 75..80`) passes through it and bears on the 608ZZ **inner race** only, while the outer race stays free in its Ø22.4 pocket (0.4 mm float). Clamp path: shin hub (10) + 7.5 spacer + inner race (7) + sleeve (5) = 29.5 mm, closed by the M8 × 45 bolt + nyloc.

---

## 3. Power System

### 3S 2200–2600 mAh LiPo (11.1 V)

| Item | Researched value | Source |
|---|---|---|
| Pack envelope | **101–108 × 33–35 × 22–25**; common 2200–2600 mAh packs ≈ **105 × 34 × 24**, 151–184 g, 25–50 C, XT60 + JST-XH balance | Vendor listings (Turnigy / Gens ace / CNHL class) |

**CAD status — MATCH (nominal)** (`lipo_l = 105`, `lipo_w = 34`, `lipo_h = 24`). Mounted across the front-lower bay: rotated so 34 mm lies along X (x 12…46), 105 mm along Y (±52.5), z −40…−16. Measure the actual pack before printing; increase `lipo_h/lipo_l` if a 25 mm-thick or 108 mm-long pack is bought — the cavity has 8 mm side margin but only ~4 mm front margin.

### Hobbywing 5A UBEC (6 V rail for the 2 × 35 kg servos)

| Item | Researched value | Source |
|---|---|---|
| Envelope | **50 × 17 × 10**, 21 g | Hobbywing official UBEC 5A product page |
| Rating | 2–8S LiPo input, 5.0 / 6.0 / 7.4 V output selectable, 5 A continuous / 15 A peak | Hobbywing product page |

**CAD status — FIXED** (`ubec_l = 50`, `ubec_w = 17`, `ubec_h = 10`; was 43 × 21 × 13). Moved to torso-local `x = −23` so it spans x −48…+2 (2 mm from the rear cavity wall; was touching/overhanging at −50), y 15.5…32.5, z 15…25.

### Mini560 5 V 3 A synchronous buck converters (×2)

| Item | Researched value | Source |
|---|---|---|
| Non-PRO Mini560 | **29 × 18 × 5.4** | Mini560 datasheet (DE077/DE080) |
| Mini560 PRO | **33 × 18 × 5.4** (if PRO variant is used, change `buck_l` to 33) | Same datasheet family |
| Rating | 5 V fixed, 3 A continuous (heatsink advised near max), up to 5 A peak, 7–20 V in (PRO 7–32 V) | Mini560 datasheet |

**CAD status — FIXED** (`buck_l = 29`, `buck_w = 18`, `buck_h = 5.4`; was 22 × 17 × 5). Two units sit side-by-side at torso-local `x = −28` (x −42.5…−13.5), `y = −18` and `+8` (y −27…−9 and −1…+17), z 31.3…36.7 — above the NodeMCU/UBEC with ≥ 3.8 mm vertical clearance and inside the cavity taper (≥ 6 mm to the wall).

---

## 4. Clearance Summary (Head & Torso)

| Check | Value | Result |
|---|---|---|
| Head module (13.8 mm) vs pocket (15.0 mm) | 0.7 rear + 0.5 front bezel overlap | Fits; module front flush with bezel back, glass recessed 6 mm |
| Head module (69.41 × 117.01) vs pocket (70.91 × 118.51) | 0.75 mm per side, 0.75 mm top/bottom | Fits |
| Active window (57.36 × 94.80) vs active area (56.16 × 93.60) | +0.6 mm per side | Full active area visible; window inside 66.8 × 114.4 front case |
| Camera bore (Ø9.0–9.28 at bezel) vs lens (Ø5.5) | ≥ 1.7 mm radial | Clear; 3.4 mm web to screen window |
| Camera z 50.8 + lens r 2.75 = 53.55 vs bezel top 55.0 | 1.45 mm | Clear |
| 2030 speaker 20 × 30 × 6.8 vs head cavity floor ≈ 52 × 90 | footprint x 1…21, y ±15 | Fits flat on floor (z −63.98…−57.18) |
| 2030 speaker vs display pocket x 24.5…39.5 | 1.5 mm gap (speaker max x = 21) | Clear |
| Corner posts at x −0.5/+22.5, y ±16.5 vs speaker | 0.3 mm clearance; top 0.7 mm above 6.8 mm body; front posts end at x = 23.7 | Retains 5.5 or 6.8 mm variant; clears pocket wall (24.5) |
| Chin grille slot field x 7…19, y ±12.3 vs speaker 20 × 30 | 2 mm front / 6 mm rear inside footprint; through 3 mm floor; 1.41 mm clear of neck tongue | Acoustic path open; no tongue fusion |
| Brow ToF wire trench X 11.5…15.1, Y ±12 vs Ø6.8 bosses X 15.6…22.4 | 0.5 mm wall; through 2.52 mm pod floor | GY-530 harness exits into head cavity |
| Module x 25.2…39.0 vs head cavity x −22…38 | Cavity air extends behind the pocket | No solid-wall intersection: the module's rear 12.8 mm sits in the head cavity. Add a small retention lip/bracket or foam pad behind the module in the print. |
| XY-160D 48.2 mm hole grid vs standoffs | ±24.1 mm | Match |
| LiPo x 12…46 vs XY-160D x −44.5…10.5 | 1.5 mm gap | Clear |
| UBEC x −48…+2 vs cavity x −50…+50 | 2 mm rear gap | Clear |
| Mini560 z 31.3…36.7 vs NodeMCU header top z 27.5 | 3.8 mm | Clear |
| Servo case |y| 31…71 + horn to 76 vs pocket through 75.9 and thigh face 76.0 | 0.4 mm radial; horn flush to thigh | Fits |
| Front ToF 25 × 10.7 vs chin cutout 26 × 13 | 0.65–1.15 mm + 3 mm recess | Clear |
| Brow ToF 25 × 10.7 vs cutout 27 × 15 | 1.0–2.15 mm | Clear |

---

## 5. Open Items / Still Needs Physical Measurement

1. **Guition factory OV02C10 camera module** — exact PCB/connector envelope is unpublished. Reference class is 25 × 8 mm; forehead opening only guarantees the 5.5 mm lens. Measure the supplied camera before printing the final visor if the PCB must be enclosed.
2. **XY-160D height** — 13 mm (Handsontec drawing) vs 16 mm (several vendors). CAD keeps 16 mm as a conservative envelope; shorten standoffs by 3 mm if using the 13 mm board/headers.
3. **XY-160D hole grid** — measured as 48.0–48.2 mm from the drawing; confirm on the received board before printing the four inner standoffs.
4. **NodeMCU-32S pin count** — resolved: Ai-Thinker datasheet is 38-pin (2 × 19, 48.26 × 25.4 mm); CAD and `AGENTS.md` now both follow the 38-pin board. If a different 30-pin clone is bought, swap to its footprint.
5. **35 kg servo exact variant** — datasheet 40 × 20 × 38.5 mm; CAD takes the larger 40.5 × 20.5 × 40.0 mm variant envelope. If the DS3235 arrives at 38.5 mm height, adjust `servo_h` (the `servo_y` station follows it) so the case top stays at |y| = 71 and the 2.5 mm horn still fills the 71..75 mm gap. The servo mounting-ear/flange position and thickness are NOT published in the vendor drawings — measure them on your unit before printing `torso.stl` (see `docs/HARDWARE_AUDIT_FIXES.md` H1).
6. **Mini560 vs Mini560 PRO** — CAD models the 29 mm non-PRO. For PRO (33 mm), change `buck_l` to 33 and shift preview x from −28 to −30.
7. **LiPo pack** — 105 × 34 × 24 mm nominal; 2600 mAh packs run up to 108 × 35 × 25 mm. Check the purchased pack.
8. **2030 speaker plug / variant** — body dimensions confirmed (20 × 30 × 5.5–6.8 mm); confirm whether the supplied speaker is the 5.5 mm 4-pin or 6.8 mm 2-pin PH1.25 version and that its plug matches the Guition board's MX1.25 2P header.
9. **GUI/architecture doc** — `docs/fyp_thesis_and_architecture.md` still contains earlier BLDC/FOC/AS5600/MKS text; `AGENTS.md` and `robot_assembly.scad` are the current locked source of truth.

---

## Sources

- Guition JC4880P443C official specification V1.0 (LaskaKit mirror): https://laskakit.cz/user/related_files/jc4880p443c_i_w_specifications-en-v1-0.pdf
- LaskaKit product page (front with case 114.40 × 66.80, module variants): https://www.laskakit.cz/guition-jc4880p443c-i-w-y-esp32-p4-c6-vyvojovy-modul-s-displejem-4-3--480x800
- Make Electronics listing (depth 13.8 mm): https://make.net.za/product/3me3072
- Revoltn ESP32-P4-Display-Projects — Guition JC4880P443C hardware notes: https://github.com/revoltn/ESP32-P4-Display-Projects/blob/main/devices/guition-jc4880p443c/README.md
- sascha432/esp32-hassctrl — JC4880P443C specs, JP1 2×13 header, FPC2 camera: https://github.com/sascha432/esp32-hassctrl/blob/master/docs/devices/JC4880P443C/JC4880P443C.md
- OmniVision OV02C10 Product Brief v1.1: https://www.ovt.com/wp-content/uploads/2022/11/OV02C-PB-v1.1-WEB.pdf
- Waveshare 2030 Cavity Speaker, 8 Ω 2 W, 4-pin PH1.25 (20 × 30 × 5.5 mm, SKU 27745): https://www.waveshare.com/8ohm-2w-speaker.htm
- Waveshare 2030 Cavity Speaker Type B, 8 Ω 2 W, 2-pin PH1.25 (20 × 30 × 6.8 mm, SKU 27859): https://www.waveshare.com/product/accessories/8ohm-2w-speaker-b.htm
- Handsontec XY-160D datasheet: https://www.handsontec.com/dataspecs/module/7A-160W%20motor%20control.pdf
- XY-160D vendor doc (55 × 55 × 16, 32 g, M3): https://github.com/gramaziokohler/clamp_electronics/blob/master/doc/motor_driver/motor_driver_XY160D.md
- DSSERVO DS3235-270 datasheet (40 × 20 × 38.5 mm, 60 g): https://hajim.rochester.edu/me/sites/kelley/me240/DS3235-270_datasheet.pdf
- Hobbywing UBEC 5A: https://www.hobbywing.com/products/ubec-5a93
- Mini560 datasheet (DE077–DE080): https://robu-prod-media.s3.ap-south-1.amazonaws.com/uploads/2021/11/DE077-DE080.pdf
- ST VL53L0X datasheet / GY-530 breakout listings (25 × 10.7 × 4 mm)
- Ai-Thinker NodeMCU-32S datasheet (48.26 × 25.4 mm, 2 × 19 pins, 2.54 mm)
- Open Impulse / `ink.parts` JGB37-520 supplier drawing & frame data (Ø37 gearbox, 6× M3 on Ø31 mm PCD, 7 mm shaft offset, Ø12 × 6 mm pilot, Ø6 D-shaft 15.5 mm, Ø33 × 22.7 mm can, ≈3 mm tapped depth): https://ink.parts/dc-motor/JGB37-520-12V-6.25to1 and https://www.openimpulse.com/blog/wp-content/uploads/wpsc/downloadables/JGB37-520-Technical-Drawing.png
- The Engineering Projects JGB37-520 reference tables (mechanical outline, Ø31 mm pitch circle, 7 mm shaft offset): https://theengineeringprojects.com/component/jgb37-520/reference-tables
- Yahboom 520 333 RPM motor table (stall 4.8 kg·cm / 3 A) and MicroROS wheel/encoder constants (67.5 mm wheel, 1320 counts/turn): https://yahboom.net/study/L-MD520/14210 and http://yahboom.net/study/microros-v2/20208

---

## Bolts, nuts, washers and bearings (v6 torso + v2 head)

This is the current list. It replaces the screw table in `ENGINEERING_AND_ASSEMBLY_MANUAL.md` where they differ. Lengths are measured under the head. All sizes are taken from the CAD, not from a finished build.

### Shopping list

| Item | Quantity | Buy (with spares) |
| :--- | :---: | :---: |
| M3 x 4 socket head screw | 2 | 5 |
| M3 x 6 socket head screw | 14 | 20 |
| M3 x 10 socket head screw | 10 | 15 |
| M3 x 12 socket head screw | 8 | 12 |
| M3 x 14 socket head screw | 12 | 16 |
| M3 x 16 socket head screw | 12 | 16 |
| M3 x 20 socket head screw | 2 | 4 |
| M2 x 10 socket head screw | 4 | 8 |
| M3 hex nut (5.5 mm wide, 2.4 mm thick) | 10 | 15 |
| M3 nylon washer | 4 | 10 |
| M4 x 20 hex bolt | 2 | 3 |
| M4 x 25 hex bolt | 2 | 3 |
| M4 x 45 hex bolt | 1 | 2 |
| M4 nyloc nut (7 mm wide, 5 mm thick) | 5 | 8 |
| M4 washer (9 mm outside, 0.8-1.0 mm thick) | 10 | 15 |
| M4 shim washer, 0.5 mm thick | 2 | 4 |
| M8 x 45 hex bolt | 2 | 2 |
| M8 nyloc nut (13 mm wide, 8 mm thick) | 2 | 3 |
| M8 washer (16 mm outside, 1.6 mm thick) | 4 | 6 |
| 608ZZ bearing (8 x 22 x 7 mm) | 2 | 2 |
| Knee spacer, 8.4 mm inside, 12 mm outside, 7.5 mm long | 2 | print or steel tube |
| Knee sleeve, 8.4 mm inside, 12 mm outside, 5 mm long | 2 | print or steel tube |
| 25T round metal servo horn, 4 x M3 holes on a 15 mm circle, 2.5 mm thick or less at the holes | 2 | 2 |
| 6 mm to 12 mm hex wheel coupling, with its grub screw and wheel screw | 2 | 2 |

### Where each one goes

| Place | Screws | Nuts and washers |
| :--- | :--- | :--- |
| Rear lid to torso, back | 4 x M3 x 12 | none, into plastic |
| Rear lid to torso, top | 2 x M3 x 10 | none, into plastic |
| Tray to torso rails | 4 x M3 x 12 | none, into plastic |
| Head back cover to head front | 4 x M3 x 16 | none, into plastic |
| Two screen bars to head front | 4 x M3 x 10 | none, into plastic |
| Screen bars into the screen's corner holes | 4 x M2 x 10 | none. Check the hole depth on the real screen first |
| Motor driver XY-160D to torso floor | 4 x M3 x 10 | 4 M3 nylon washers under the heads |
| Motion sensor MPU-6050 to shelf | 2 x M3 x 4 | none. The hole is only 2.5 mm deep, so M3 x 6 needs it drilled deeper (2.5 mm drill) |
| Front distance sensor to torso | 2 x M3 x 6 | none. Not longer: the front wall is close behind |
| Hip servos to torso, 4 each | 8 x M3 x 16 | 8 M3 hex nuts on the inside of the servo ears |
| Servo horns to thighs, 4 each | 8 x M3 x 14 | none, into the metal horn. Measure the horn's thread depth |
| Get-up skids to torso floor, 2 each | 4 x M3 x 14, from below | none, into the plastic posts. If your torso was printed before the posts were added: drill 3.4 mm holes and use an M3 nut and washer inside |
| Horn centre screws | 2, supplied with the servos | none |
| Motor clamps on the shins | 2 x M3 x 20 | 2 M3 hex nuts in the pockets |
| Wheel motors to shins, 6 each | 12 x M3 x 6 | none. The motor's threads are only about 3 mm deep |
| Neck pivot | 1 x M4 x 45 | 1 M4 nyloc, 2 M4 washers |
| Tie rod, top end, each side | 1 x M4 x 20 | 1 M4 nyloc pushed into the torso slot from below, 1 M4 washer under the head, 1 x 0.5 mm shim between torso and rod |
| Tie rod, bottom end, each side | 1 x M4 x 25 | 1 M4 nyloc, 2 M4 washers, 1 more M4 washer (1.0 mm) between rod and shin |
| Knee, each side | 1 x M8 x 45 | 1 M8 nyloc, 2 M8 washers, 608ZZ, spacer, sleeve |

No screws: the ESP32, both Mini560 converters and the UBEC click into clips, and the top distance sensor slides into rails. The battery needs one strap up to 20 mm wide.

### Knee order, from the outside in

Bolt head, M8 washer, shin, 7.5 mm spacer, 608ZZ bearing in the thigh, 5 mm sleeve, M8 washer, M8 nyloc. Do not leave out the 5 mm sleeve: without it the bolt squeezes the bearing and the knee locks.

### Leg clearance

- Checked in the CAD from 10 to 70 degrees of crouch, both legs: thigh, shin, tie rod, tie rod nut, servo and torso do not touch.
- Tightest place: the bottom tie rod nut passes the thigh with about 1.3 mm to spare at 70 degrees. Keep the bolt head on the outside and use no thicker washer on the inside.
- Tighten the M4 tie rod nuts only until the play is gone, so the rod still turns by hand.
- Turn each leg by hand through its full travel before powering the servos.

### Battery beeper (generic 1-8S LiPo alarm with display)

- Quantity 1. Typical size about 40 x 25 x 11 mm and 10 g; measure yours. It plugs into the battery's 4-pin balance plug.
- Set it to **3.5 V per cell** (10.5 V for the whole 3S pack). When it beeps, sit the robot down and charge.
- If it beeps only during hard driving and stops again at rest, 3.4 V is still fine. Do not go below 3.3 V.
- Pin 1 of the beeper (marked "-") goes to the black wire of the balance plug. Read the markings on yours.
- Place it behind the 26 x 14 mm window of the rear lid, so you can read it and hear it. Fix it with double-sided tape or Velcro so it cannot touch the boards, and leave the holes of the buzzers open.
- Unplug it when the robot is stored: it keeps drawing a little from the battery. Store the battery at about 3.8 V per cell.
