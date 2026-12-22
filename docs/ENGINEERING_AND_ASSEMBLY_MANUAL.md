# Engineering, Wiring & Assembly Manual

**Project:** Wheel-Legged Self-Balancing AI Laboratory Assistant (`robot_assembly.scad`)  
**Mechanical Baseline:** Scaled `~2×` Rabot 4-Bar Bellcrank Architecture (`256 × 256 × 256 mm` Bambu Lab A1 Printable)  
**Target Firmware Stack:** Base `ESP32 NodeMCU-32S` (Real-Time Balance) + Head `Guition JC4880P443C` (`ESP32-P4 + C6` Vision/HMI/Voice)

> [!IMPORTANT]
> **Source of Truth:** Every fastener count, hole location, cutout, and component placement in this manual is aligned with [robot_assembly.scad](file:///C:/Users/Admin/.gemini/antigravity/scratch/wheel_legged_lab_assistant/robot_assembly.scad) and [electronics_dimensions.md](file:///C:/Users/Admin/.gemini/antigravity/scratch/wheel_legged_lab_assistant/docs/electronics_dimensions.md). Do **not** power on the assembled robot until you complete **Section 5 (First Power-On Smoke Test)** and **Section 6 (PID Safety-Tether Checklist)**.

---

## 1. Exact Fastener & Hardware Bill of Materials (BOM)

### 1.1 M3 Socket Head Cap Screws (SHCS) — Exact CAD Count (`66 Core + 2 Optional = 68 Total`)

All printed pilot bores in [robot_assembly.scad](file:///C:/Users/Admin/.gemini/antigravity/scratch/wheel_legged_lab_assistant/robot_assembly.scad) are `Ø2.7–2.8 mm` (self-tapping directly into PETG/PLA) unless marked with a hex nut trap or tapped metal horn. Buy a box of **M3 SHCS (4/6/8/10/12/14/16/20 mm)** plus spares.

| Subsystem / Joint | Qty | Spec | CAD Coordinates / Feature in `robot_assembly.scad` | Notes |
| :--- | :---: | :--- | :--- | :--- |
| **`torso_lid` → `torso` (Rear)** | **4** | `M3 × 12 mm` | `Y = ±46`, `Z = -42 / +40`, `Ø3.4` through + `Ø6.4` counterbore | Captures rear hatch into torso wall bosses (`Ø2.8` pilot) |
| **`torso_lid` → `torso` (Top-Rear)** | **2** | `M3 × 10 mm` | `X = -10.5`, `Y = ±24`, `Z = 61.0` (under-head seat; counterbore cuts `59.5..65`), `Ø6.4` top counterbore | Locks upper service deck between rear tray rails. Heads sit recessed **`1.5 mm`** below the `Z = 64` deck top; `~7 mm` thread in the torso boss |
| **`rear_tray` → `torso` Rails** | **4** | `M3 × 12 mm` | Tray `X = -23 / +17`, `Y = ±40` (`Ø6.2` counterbore) | Mates over `X = -62, Y = ±40` alignment ribs |
| **`head_back_cover` → `head_front`** | **4** | `M3 × 16 mm` | `Y = ±42.5 Z = +38`; `Y = ±35.5 Z = -38` (`Ø6.4` counterbore, roof at `X = -30.5`, heads `0.5 mm` below rear face) | Closes helmet shell over 4 stepped alignment tabs; `5.5 mm` thread engagement in `head_front` pilot bores (`Ø2.8` pilot floor at `X = -11.5`; `M3 × 18` would give `7.5 mm` if ever needed). Access from the rear of the helmet with a `2.5 mm` hex key. |
| **`Guition JC4880P443C` Retainers** | **4** | `M3 × 8 mm` | Boss `X = 25.2..41.5`, `Y = ±38.905`, `Z = -52 / +44` (`Ø2.8` pilot) | **Use 4× M3 wide/fender washers** (`OD ~9 mm`) to clamp case edge. `M3 × 8` tip at `X = 33.2`; do not exceed `~12 mm` shank |
| **Top Brow `VL53L0X` (`GY-530`)** | **2** | `M3 × 6 mm` | `brow_pod_x = 19.0`, `Y = ±9.75` (`19.5 mm` pitch), bosses `Ø6.8` on the `Z = 58.5` pocket floor | Blind `Ø2.7` pilot (`5.14 mm` deep): `M3 × 6` gives `~4.4 mm` engagement on a `1.6 mm` GY-530 PCB (tip clears the pilot floor by `0.7 mm`). Check PCB hole ID; ream gently to `3.0 mm` if tight |
| **Front Chin `VL53L0X` (`GY-530`)** | **2** | `M3 × 6 mm` | Boss centre `X = 56.0` (`52..60`), `Y = ±9.75`, `Z = -34`; module envelope `X = 60..64` | Inside front lower sensor cowling. Pilot is blind (`~7 mm` usable) |
| **`XY-160D` Motor Driver → Floor** | **4** | `M3 × 10 mm` | `X = -14.5 ± 24.1`, `Y = ±24.1`, `Z = -56.5` (`48.2 mm` grid) | **Use 4× M3 nylon washers** under heads to prevent trace shorts |
| **`ESP32 NodeMCU-32S` → `-Y` Wing** | **4** | `M3 × 8 mm` | `X = -19 ± 10.2`, `Y = -34 ± 21.6`, `Z = +12.5` (`8 mm` standoffs) | Use nylon washers; some clones have `Ø2.5` holes (use `M2.5` or ream gently) |
| **`GY-521 MPU-6050` → Shelf** | **2** | `M3 × 6 mm` | `X = +24`, `Y = ±7.6` (`15.2 mm` pitch), `Z = +9.5` | **Use 2× M3 nylon washers**; verify board sits dead-flat against stop |
| **`Hobbywing 5A UBEC` Clamp** | **2** | `M3 × 10 mm` | `X = -16`, `Y = 30.5 / 53.5`, `Z = +11.5` (`+Y` wing) | Holds printed strap / zip-tie clamp over `50 × 17 × 10 mm` UBEC |
| **`2× Mini560` Buck Hold-Downs** | **2** | `M3 × 8 mm` | `X = +28`, `Y = ±22.5`, `Z = +11.5` (next to `±35` cradles) | **Use 2× M3 wide washers** overlapping PCB edge |
| **`2× 35 kg` Hip Servo Ears → Torso** | **8** | `M3 × 16 mm` | `X = ±24.5`, `Z = -36 ± 5` (`Ø3.2` armor → `Ø2.8` torso pilot `\|Y\| = 57..65`) | 4 screws per side through side armor bezel + servo flange. `M3 × 16` tips at `\|Y\| = 58` → **`7.0 mm`** thread engagement (the old `M3 × 12` reached only `3.0 mm`). Armour has a `\|Y\| = 68..71` relief pocket for the servo's integral mounting flange — **check your servo's flange plane** before printing (set `servo_ear_relief = false` if the tabs are at the case bottom) |
| **`2× 25T` Metal Horns → `thigh_link`** | **8** | `M3 × 14 mm` | `r = 7.5 mm` (`0°/90°/180°/270°`), `Ø3.1` through-holes; heads seat on the hip hub outer face (`\|Y\| = 87`) | Horn sits in the `71..75 mm` gap between servo case and hub face; `M3 × 14` passes through the `12 mm` hub and `2.5 mm` into the tapped `25T` horn (tip `\|Y\| = 73`, clears the servo case at `71`). Verify actual horn thickness/tap depth on your horns (+ center `M3` spline screw) |
| **`2× shin_motor_mount` Pinch Clamps** | **2** | `M3 × 20 mm` | Shin-local `X = 116.5` (`gb_x + 8.5`), `Z = 20` (`Ø3.4` bore + hex nut trap) | Pair with **2× M3 hex nuts** in recessed `6.4 mm` hex traps. `M3 × 20` tip at `X = 96.5`: fully through the nut (`99.5..101.9`) and `3 mm` proud, clearing the `Ø47` collar by `~4 mm` (the old `M3 × 16` engaged only `1.4 mm` of nut) |
| **`2× JGB37-520` Motors → `shin` Face Flange** | **12** | `M3 × 6 mm` | 6 per shin on `Ø31 mm` PCD at `30°/90°/150°/210°/270°/330°` around `(108, 0)`; `Ø3.4` through + `Ø6.2` counterbore on wheel face | Threads into the 6 tapped M3 holes on each gearbox face; 3.5 mm flange under head + ≈2.5 mm engagement. `ink.parts` lists ≈3 mm tapped depth (drawing gives none) — verify on the motor; never bottom screws. Install before wheels. |
| *Optional:* `XT60` Port Tie-Down | *(2)* | `M3 × 8 mm` | `torso_lid` `Y = 18 ± 17`, `Z = +39` (`Ø2.8` pilot) | Secures zip-tie / printed P-clamp for external `XT60` pigtail |
| **Total M3 Screws** | **66 (+2)** | — | **66 core + 2 optional = 68 M3 screws** | Plus **2× M3 hex nuts**, **6× M3 wide washers**, **8–10× M3 nylon washers** |

---

### 1.2 Structural Bolts, Bearings & Mechanical Hardware (Non-M3)

| Qty | Component | Exact Specification | Where Used & Spacing Notes |
| :---: | :--- | :--- | :--- |
| **1** | **M4 × 45 mm Hex/Socket Bolt + Nyloc Nut + 2× M4 Washers** | Steel, `Ø4 mm` | **Manual-Tilt Neck Clevis** (`torso` ears span `Y = ±18` = `36 mm` outer width). Tighten to friction-hold head tilt angle (`-10°` nominal). |
| **2** | **M4 × 20 mm Hex/Socket Bolts + Nyloc Nuts + 4× M4 Washers** | Steel, `Ø4 mm` | **4-Bar Tie-Rod Upper Pivots** (`tie_anchor` torso gussets `82.0..87.0` to `6 mm` `tie_rod` `87.5..93.5` at `\|Y\| = 90.5`, `0.5 mm` gap). Place thin `0.5 mm` shim/washer in `87.0..87.5` gap + washer under nut; stack `11.5 mm` + `0.8 mm` near washer + `0.8 mm` far washer + `5.0 mm` nyloc = `18.1 mm`, so `M4 x 20` leaves `~1.9 mm` thread past the nut; leave `~0.2 mm` axial play so rod pivots freely. |
| **2** | **M4 × 25 mm Hex/Socket Bolts + Nyloc Nuts + 4× M4 Washers** | Steel, `Ø4 mm` | **4-Bar Tie-Rod Lower Bellcrank Pivots** (`tie_rod` `87.5..93.5` to `shin` `94.5..104.5` at `crank_r = 22 mm`). **Put 1× M4 washer (`~1.0 mm`) in the `93.5..94.5 mm` gap** between rod and shin! The inboard `M4` nyloc sits at `\|Y\| = 81.1..86.3` beside the thigh link: the v3.2 22 mm thigh knee end gives `+5.27 mm` clearance at 62° crouch and `+1.32 mm` at 70° (old 26 mm taper rubbed above ~68.7°). |
| **2** | **M8 × 45 mm Bolts** + Nyloc Nuts + 4× M8 Washers | Steel, `Ø8 mm` | **Left & Right Knee Axles** — clamp path: shin hub `94.5..104.5` + **`7.5 mm` spacer** `87..94.5` + `608ZZ` **inner race** `80..87` + **`5 mm` sleeve** `75..80` = `29.5 mm` stack. The sleeve (`ID 8.4 / OD 12 mm`, printed or steel tube) passes through the `Ø13 mm` bore in the thigh inboard wall and bears on the inner race only; the outer race stays free in its `Ø22.4` pocket. `M8 × 45` tip reaches `\|Y\| = 61.1`, fully through the nyloc (`65.4..73.4`). **Never omit the 5 mm sleeve** — without it the bolt clamps through the bearing and locks the knee. |
| **2** | **`608ZZ` Ball Bearings** | `8 mm ID × 22 mm OD × 7 mm W` | Press-fit into outboard pockets (`Ø22.2 × 7.4 mm`) of `thigh_link_left` and `thigh_link_right`. |
| **2** | **Metal Shaft Couplings** | `6 mm ID → 12 mm Hex` | Adapts `JGB37-520` `6 mm` D-shafts to `12 mm` hex wheels (includes `M3/M4` grub screws + `M4` hub bolt; use blue threadlocker). |
| **2** | **Soft Rubber Robot Wheels** | `67 mm OD × 28 mm W`, `12 mm` hex | Coaxial with `JGB37-520` shafts (`wheel_y = ±120 mm`, spans `106..134 mm`). |
| **2** | **`25T` Round Aluminum Servo Horns** | `Ø20–22 mm`, `15 mm` (`r=7.5`) `4× M3` PCD, **`≤ 2.5 mm` thick at the screw holes** | Connects `35 kg` servo splines to `thigh_link_left/right`; the horn sits in the `71..75 mm` gap and bears on the hip hub inboard face (`\|Y\| = 75`). Plus 2× center `M3` spline screws (head clears the `Ø7.6` hub bore). Measure your horn's tapped depth before choosing the 4 horn screws. |
| **2** | **Velcro Battery Straps** | `20 mm W × 200–250 mm L` | Routed through the two `22 × 3.5 mm` cradle slots (`X=+29, Y=±16`). |
| **1** | **Non-Slip Mat** | `~120 × 85 × 2–3 mm` closed-cell foam/silicone | Sits on the `rear_tray` stiffening ribs (`Z = -4.0` cargo plane). The 4 M3 tray bolt heads top out at `Z = -4.5`, i.e. `0.5 mm` **below** the rib tops, so cargo never rests on a screw head. |

---

### 1.3 Electronics, Power, Protection & Wiring Hardware

| Qty | Component | Exact Specification / Rating | Mounting Location / Role |
| :---: | :--- | :--- | :--- |
| **1** | **Guition 4.3" Smart Display** | `JC4880P443C-I-W` (`ESP32-P4 + C6`, `480×800` IPS + `OV02C10` cam) | Recessed into `head_front` visor (`69.41 × 117.01 × 13.8 mm`). |
| **1** | **2030 Cavity Speaker** | `8 Ω 2 W`, `20 × 30 × 5.5–6.8 mm`, **`MX1.25 2P` plug** | Head cavity floor (`X=+11.0, Y=0, Z=-60.58`) above 5 chin slots. *(Verify/re-pin plug to `MX1.25 2P`!)* |
| **1** | **Base Balance MCU** | `ESP32 NodeMCU-32S` (`38-pin`, `48.26 × 25.4 mm`) | Torso `-Y` shelf wing (`X=-19, Y=-34, Z=+18`), USB facing `-Y`. |
| **1** | **6-Axis IMU Breakout** | `GY-521 MPU-6050` (`21 × 16 mm`, I2C `0x68`) | Torso front shelf (`X=+24, Y=0, Z=+12`), mounted dead-flat. |
| **2** | **ToF Laser Distance Modules** | `GY-530 VL53L0X` (`25 × 10.7 × 4 mm`) | Torso front (`0x30`) + torso bottom front, looking down at the floor (`0x31`). |
| **1** | **Dual H-Bridge Motor Driver** | `XY-160D` (`55 × 55 × 16 mm`, `7A` cont / `50A` peak/ch) | Torso bottom floor (`X=-14.5, Y=0, Z=-44`), `48.2 mm` grid. |
| **2** | **Geared DC Wheel Motors** | `JGB37-520` (`12V 333 RPM 30:1`, `Ø37 mm` gearbox, 7 mm eccentric 6 mm D-shaft, Hall encoder) | Clamped in `shin_motor_mount_left/right` (`Ø37.6` collar) + **6× M3 face bolts per shin** on `Ø31 mm` PCD. |
| **2** | **High-Torque Hip Servos** | `35 kg` (`DS3235` class, `180°`, `40.5 × 20.5 × 40 mm`, `6.0V`) | Torso side pockets (`\|Y\| = 31..71`), splines outboard. |
| **1** | **3S LiPo Battery Pack** | `11.1V` (`12.6V` max), `2200–2600 mAh`, `25C+`, `XT60` | Raised torso cradle (`X=+29, Z=-10.0`, `≤ 105 × 34 × 24 mm`). |
| **1** | **Servo Power UBEC** | `Hobbywing 5A UBEC` (set jumper to **`6.0 V`**; `5A` cont / `15A` peak) | Torso `+Y` shelf wing (`X=-16, Y=+42, Z=+13.5`). |
| **2** | **5V Logic Buck Converters** | `Mini560 5V 3A` synchronous buck (`29 × 18 × 5.4 mm`) | Torso front shelf (`X=+28, Y=±35, Z=+11.2`): #1 Head P4, #2 Base ESP32. |
| **1** | **Main Power Rocker Switch** | **`KCD1-101`** SPST Rocker (`13.2 × 19.6 mm` cutout, `10A+` DC) | Snapped into `torso_lid` rear port (`Y=-22, Z=+39`). |
| **1** | **Inline Blade Fuse + Holder** | `14–16 AWG` inline ATO/Mini blade fuse holder + **`15 A` fuse** | Between Main Switch output and Power Distribution Node (`14 AWG`). |
| **2** | **Bulk Decoupling Capacitors** | `470 µF – 1000 µF, 25 V` Low-ESR Electrolytic | Wired directly across `XY-160D` `+VM` and `PGND` screw terminals. |
| **1** | **XT60 Connector Set + Wire** | `1× XT60` male pigtail (`14 AWG`), optional `XT60` check tap / `3S` alarm | Accessible at `torso_lid` `26 × 14 mm` window (`Y=+18, Z=+39`). |
| **Lot** | **Silicone Wire & Connectors** | **14 AWG** (battery/switch/fuse/`XY-160D` in), **16 AWG** (UBEC/motors), **18–20 AWG** (`Mini560` 5V rails), **24–26 AWG** (UART/I2C/encoders/PWM) | Plus `Dupont 2.54 mm` housings (`2×13` for P4, `2×19` or pin-sockets for ESP32), `WAGO 221`/solder splice blocks, heat-shrink, zip ties. |

---

## 2. Complete Power Distribution & Wiring Map

> **Newer and simpler: [WIRING.md](WIRING.md), with pictures. If this page and WIRING.md differ, WIRING.md is right.**

### 2.1 Multi-Rail Power Architecture

Never share a single `5V` buck between the `35 kg` servos, the `Guition ESP32-P4`, and the `Base ESP32`. Servo stall currents (`1.9–2.3 A` each) and motor regenerative spikes must stay isolated from logic rails.

```mermaid
flowchart LR
    Bat["3S LiPo (11.1V nom / 12.6V max)\nXT60 + JST-XH Balance"] -->|"14 AWG"| SW["KCD1-101 Main Switch\n(torso_lid Y=-22, Z=+39)"]
    SW -->|"14 AWG"| Fuse["15A Inline Blade Fuse"]
    Fuse -->|"14 AWG"| Star["+11.1V / GND Star Node"]

    Star -->|"14 AWG + 2x 470-1000uF 25V Caps"| XY["XY-160D Power\n(6.5-27V / PGND)"]
    XY -->|"16 AWG OUT1-4"| Mot["2x JGB37-520 Motors\n(12V 333 RPM, 30:1)"]

    Star -->|"16 AWG"| UBEC["Hobbywing 5A UBEC\n(Jumper = 6.0V)"]
    UBEC -->|"16 AWG 6.0V"| Servos["2x 35kg Hip Servos\n(Red +6V / Brn GND)"]

    Star -->|"18-20 AWG"| Buck1["Mini560 #1 (5.0V 3A)"]
    Buck1 -->|"18-20 AWG 5.0V"| P4["Guition JC4880P443C\n(JP1 Pin 25 5V / Pin 5-6 GND)"]

    Star -->|"18-20 AWG"| Buck2["Mini560 #2 (5.0V 3A)"]
    Buck2 -->|"18-20 AWG 5.0V"| ESP["Base ESP32 NodeMCU-32S\n(5V/VIN / GND)"]
```

#### Wire Gauge & Rail Current Budget

| Rail / Segment | Voltage | Peak Current | Wire Gauge | Protection / Filtering |
| :--- | :---: | :---: | :---: | :--- |
| **LiPo `XT60` → `KCD1-101` → `15A` Fuse → Star Node** | `9.9 – 12.6 V` | `~10–15 A` | **14 AWG** silicone | `15 A` inline blade fuse |
| **Star Node → `XY-160D` (`6.5–27V +` / `PGND -`)** | `9.9 – 12.6 V` | `~4–8 A` peak | **14 AWG** silicone | `2× 470–1000 µF 25V` caps across `+VM / PGND` |
| **`XY-160D` (`OUT1/2`, `OUT3/4`) → `2× JGB37-520` (`M1/M2`)** | `±12 V` PWM | `~3 A` stall/ch | **16 AWG** silicone | Twist `M1/M2` pair to reduce EMI |
| **Star Node → `Hobbywing 5A UBEC` → `2× 35 kg` Servos** | **`6.0 V`** (jumper!) | `~4.6 A` stall | **16 AWG** silicone | UBEC internal OCP/thermal protection |
| **Star Node → `Mini560 #1` → `Guition JC4880P443C`** | `5.0 V` | `~0.35–0.8 A` | **18–20 AWG** silicone | Dedicated buck isolates speaker/backlight noise |
| **Star Node → `Mini560 #2` → `Base ESP32` (`5V/VIN`)** | `5.0 V` | `~0.25 A` | **18–20 AWG** silicone | Dedicated buck prevents balance-loop brownout |
| **UART / I2C / Encoders / Servo PWM / XY-160D Logic** | `3.3 V` | `< 30 mA` | **24–26 AWG** silicone | Keep `26 AWG` flexible bundle through neck |

> [!CAUTION]
> **XY-160D Optocoupler & Ground Rule:** Connect the `XY-160D` logic header **`+5V`** pin to the **Base ESP32 `3.3V` output** (the `XY-160D` optocouplers officially accept `3.3 V–6.5 V` logic) and **`GND`** (next to `IN1..IN4`) to **Base ESP32 `GND`**. **Do NOT jumper `GND` directly to `PGND` at the `XY-160D` board**—keeping high-current motor return (`PGND`) routed directly to the Star Node prevents ground bounce from resetting the ESP32.

---

### 2.2 Base `ESP32 NodeMCU-32S` (`38-Pin DIP-38`) Complete Pinout

This allocation uses zero SPI-flash pins (`GPIO 6–11`) and avoids boot-strapping traps (`GPIO 0, 2, 5, 12, 15`), while grouping left/right physical headers cleanly on the `NodeMCU-32S`.

| NodeMCU-32S Pin | Side | Peripheral / Target | Target Pin / Wire | Signal Spec & Critical Notes |
| :--- | :---: | :--- | :--- | :--- |
| **`5V (VIN)`** | Left | `Mini560 #2` Output | `+5.0V` (18–20 AWG) | Main regulated `5.0V` supply to Base ESP32 |
| **`GND`** | Left/Right | `Mini560 #2`, `XY-160D` Logic, `UBEC/Servos`, `Sensors`, `P4` | Common Logic `GND` | Shared 3.3V/5V logic ground reference |
| **`3V3`** | Left | `XY-160D` (`+5V` ref), `2× Encoders` (`VCC`), `2× VL53L0X` (`VIN`) | `3.3V` Logic Rail | **Power `JGB37-520` Hall encoders from `3.3V` ONLY!** (`5V`/`12V` will fry Hall sensors or ESP32 GPIOs). Power `GY-521 MPU-6050` `VCC` from the `5V` rail (its onboard 3.3V LDO outputs clean `3.3V` I2C pull-ups). |
| **`GPIO 25`** | Left | `XY-160D` Left Motor Speed | `ENA` | LEDC PWM Ch 0, **`2–5 kHz`** (stay within `1–10 kHz` optocoupler limit) |
| **`GPIO 26`** | Left | `XY-160D` Left Motor Dir A | `IN1` | Digital Output (`HIGH`/`LOW`) |
| **`GPIO 27`** | Left | `XY-160D` Left Motor Dir B | `IN2` | Digital Output (`LOW`/`HIGH`) |
| **`GPIO 14`** | Left | `XY-160D` Right Motor Speed | `ENB` | LEDC PWM Ch 1, **`2–5 kHz`** (stay within `1–10 kHz` optocoupler limit) |
| **`GPIO 13`** | Left | `XY-160D` Right Motor Dir A | `IN3` | Digital Output (`HIGH`/`LOW`) |
| **`GPIO 18`** | Right | `XY-160D` Right Motor Dir B | `IN4` | Digital Output (`LOW`/`HIGH`; avoids `GPIO 12` strapping!) |
| **`GPIO 32`** | Left | Left `35 kg` Hip Servo | Signal (Yellow/White) | LEDC PWM `50 Hz` (`500–2500 µs`); Servo power from `6.0V UBEC` |
| **`GPIO 33`** | Left | Battery voltage | Middle of `100k / 22k` divider | Analog input, about `2.3 V` at `12.6 V` |
| **`GPIO 34`** *(In-only)* | Left | Left `JGB37-520` Encoder A | `C1` | Hardware interrupt (`CHANGE`). *Add `10 kΩ` pull-up to `3.3V` if encoder PCB lacks onboard pull-ups.* |
| **`GPIO 35`** *(In-only)* | Left | Left `JGB37-520` Encoder B | `C2` | Hardware interrupt (`CHANGE`). *Add `10 kΩ` pull-up to `3.3V` if needed.* |
| **`GPIO 36 (VP)`** *(In-only)* | Left | Right `JGB37-520` Encoder A | `C1` | Hardware interrupt (`CHANGE`). *Add `10 kΩ` pull-up to `3.3V` if needed.* |
| **`GPIO 39 (VN)`** *(In-only)* | Left | Right `JGB37-520` Encoder B | `C2` | Hardware interrupt (`CHANGE`). *Add `10 kΩ` pull-up to `3.3V` if needed.* |
| **`GPIO 21`** | Right | Shared `I2C SDA` (`400 kHz`) | `MPU-6050` + `2× VL53L0X` `SDA` | Shared 3.3V I2C bus |
| **`GPIO 22`** | Right | Shared `I2C SCL` (`400 kHz`) | `MPU-6050` + `2× VL53L0X` `SCL` | Shared 3.3V I2C bus |
| **`GPIO 4`** | Right | Front Chin `VL53L0X` Reset | `XSHUT` | Reassigns Front ToF at boot from `0x29` → **`0x30`** |
| **`GPIO 23`** | Right | Floor `VL53L0X` Reset | `XSHUT` | Torso bottom front; reassigns the floor laser at boot from `0x29` → **`0x31`** |
| **`GPIO 16 (RX2)`** | Right | Guition `ESP32-P4` UART Link | `JP1 Pin 7` (`GPIO 28` TX) | `115200 baud` `3.3V` UART (Head → Base commands) |
| **`GPIO 17 (TX2)`** | Right | Guition `ESP32-P4` UART Link | `JP1 Pin 9` (`GPIO 29` RX) | `115200 baud` `3.3V` UART (Base → Head telemetry) |
| **`GPIO 19`** | Right | Right `35 kg` Hip Servo | Signal (Yellow/White) | LEDC PWM `50 Hz` (`500–2500 µs`); Servo power from `6.0V UBEC` |
| **`GPIO 1 / 3`** | Right | USB-UART0 Debug Bridge | Onboard Micro-USB / USB-C | Accessible via `-Y` torso debug window (`16 × 10 mm`) |

#### I2C Address Map (No Conflicts)
* **`0x68`**: `GY-521 MPU-6050` IMU (`AD0` left unconnected / `GND`).
* **`0x30`**: Front Chin `VL53L0X` (boot-held `XSHUT` by `GPIO 4`, then initialized & reassigned from `0x29` → `0x30`).
* **`0x31`**: Floor `VL53L0X` (boot-held `XSHUT` by `GPIO 23`, then initialized & reassigned from `0x29` → `0x31`).

#### `JGB37-520` 6-Pin Encoder Harness Verification
JGB37-520 encoder motors use a **6-pin JST-PH (2.0 mm)** pigtail. Wire colors and pin order vary by vendor/batch, so **verify continuity against the motor's rear PCB silkscreen before powering** (do not rely on color alone):
* **Motor `M1` / `M2`** (thicker power leads) → `XY-160D` `OUT1/OUT2` (Left) or `OUT3/OUT4` (Right).
* **Encoder `VCC`** → Base ESP32 **`3.3V`** (never `5V` or `12V` unless the encoder board is explicitly rated for it).
* **Encoder `GND`** → Base ESP32 **`GND`**.
* **Encoder `C1` (A)** & **`C2` (B)** → `GPIO 34/35` (Left) or `GPIO 36/39` (Right).
* **Counts per wheel turn:** Yahboom's 333 RPM `MD520Z30_12V` uses 11 PPR × 4 edges × 30:1 = **1320 counts per wheel revolution**; confirm your actual unit (hand-turn one wheel revolution and count edges) before tuning odometry or balance gains.

---

### 2.3 Head `Guition JC4880P443C` (`JP1` 2×13 Header & Internal Ports)

| Connector / Pin | Signal / Net | Connects To | Critical Engineering Notes |
| :--- | :--- | :--- | :--- |
| **`JP1 Pin 25`** | `5V` Power In | `Mini560 #1` `+5.0V` (`18–20 AWG`) | Powers `ESP32-P4`, `C6`, display, camera, and audio amp |
| **`JP1 Pin 5 & 6`** | `GND` | `Mini560 #1 GND` + Base ESP32 `GND` | Common logic ground across neck |
| **`JP1 Pin 7`** | `GPIO 28` (`UART TX`) | Base ESP32 `GPIO 16` (`RX2`) | Safe unencumbered P4 GPIO (`115200 baud`, `3.3V`) |
| **`JP1 Pin 9`** | `GPIO 29` (`UART RX`) | Base ESP32 `GPIO 17` (`TX2`) | Safe unencumbered P4 GPIO (`115200 baud`, `3.3V`) |
| **`MX1.25 2P`** | Speaker Out (`ES8311` + `NS4150`) | `2030` `8Ω 2W` Chin Speaker | **Check plug:** Type B 2-pin/4-pin `PH1.25` leads may need re-pinning into `MX1.25 2P` |
| **`FPC2` (15-pin 0.3 mm)** | MIPI-CSI + `SCCB 0x36` | Factory `OV02C10` Camera | Center lens in forehead `Ø8→10 mm` bezel bore (`Z = 50.8`) |
| **`JP1 Pins 20, 22, 24, 26`** | `C6_U0RXD/TXD/IO9/EN` | **DO NOT CONNECT** | Hardwired to onboard `ESP32-C6` Wi-Fi/BLE coprocessor |
| **`JP1 Pin 15`** | `GPIO 35` (`BOOT` strap) | **DO NOT CONNECT** | Pulling LOW at boot halts `ESP32-P4` startup |

---

## 3. Step-by-Step Mechanical & Electronics Assembly Sequence

### 3.1 Pre-Assembly Preparation
1. **Verify Print Clearances & Pre-Tap M3 Bores:** Test-thread an M3 screw into all `Ø2.7–2.8 mm` pilot holes before installing PCBs so you don't slip with a hex driver over delicate electronics.
2. **Set `UBEC` Output to `6.0 V`:** Check the physical jumper on the `Hobbywing 5A UBEC` and confirm it is on **`6.0 V`** (never `7.4 V` unless your exact servo variant is HV-rated, and never `5.0 V` which under-torques `35 kg` servos).
3. **Center Both `35 kg` Servos Before Installing Horns:** Temporarily power each servo from `6.0 V UBEC` + a servo tester or Base ESP32 sending `1500 µs` (`90°` neutral) so both splines sit at exact electrical mid-travel before bolting the legs.

---

### 3.2 Phase A — Head Sub-Assembly (`head_front` + `head_back_cover`)
1. **Seat the `2030` Speaker:** Drop the `20 × 30 × 5.5–6.8 mm` speaker face-down into the 4 corner retainer posts on the `head_front` cavity floor (`X = +11.0, Y = 0, Z = -60.58`; post clear span `20.6 × 30.6 mm`) directly over the 5 chin grille slots (`X = 7..19`). Plug its `MX1.25 2P` lead into the Guition speaker header (keep lead clear of the visor window).
2. **Mount `Guition JC4880P443C` + `OV02C10` Camera:** Seat the display face-down into the `head_front` visor pocket (`69.41 × 117.01 mm`), centering the `OV02C10` lens barrel inside the `Ø8→10 mm` forehead aperture (`Z = 50.8`). Secure the rear corners using **`4× M3 × 8 mm`** screws + **`4× M3 wide washers`** into the 4 bezel retainer posts (`X = 25.2..41.5`, `Y = ±38.905`).
3. **(Old head only. The new head has a TTP223 touch sensor that slides under the roof from behind.)** **Mount Top Brow `VL53L0X`:** Seat the `GY-530` carrier into the top brow pod (`brow_pod_x = 19.0`) facing straight upward (`+Z`), secure with **`2× M3 × 6 mm`** screws into the `Ø6.8` bosses (blind `Ø2.7` pilot, `~4.4 mm` engagement on the `1.6 mm` PCB — do not overtighten), and drop its 5-wire `26 AWG` harness (`3.3V, GND, SDA, SCL, XSHUT`) through the full-width rear wire trench in the pod floor (`X = 11.5..15.1`, `Y = −12..+12`, directly behind the PCB edge) into the head cavity.
4. **Attach & Route the Neck Harness:** Plug the `4-pin` (`5V, GND, P4_TX, P4_RX`) Dupont socket onto `JP1` (`Pins 25, 5/6, 7, 9`), bundle it gently with the 5-wire Brow ToF harness (`9` total `26 AWG` flexible wires), and feed the bundle down through the rear-exiting neck wire slot (`X = -5.2..+0.8` vertical, exiting `X = -20..-2` above the M4 neck bolt) in `head_front`.
5. **Close `head_back_cover`:** Align the 4 stepped perimeter tabs into `head_front` (`X = -20`) without pinching wires, and tighten **`4× M3 × 16 mm`** SHCS into the rear counterbores (`Y = ±42.5 Z = +38`; `Y = ±35.5 Z = -38`). The heads sit `0.5 mm` below the rear face so they are visible and reachable with a `2.5 mm` hex key from the back of the helmet; the shanks give `5.5 mm` thread engagement in `head_front`.

---

### 3.3 Phase B — Left & Right 4-Bar Leg Sub-Assemblies
Build left (`+Y`) and right (`-Y`) legs as mirrored pairs:
1. **Press `608ZZ` Bearings:** Press `1× 608ZZ` (`8 × 22 × 7 mm`) flush into the **outboard** knee pocket of `thigh_link_left` and `thigh_link_right` using a flat vise or bolt/washer press (do not hammer the inner race).
2. **Bolt `25T` Metal Servo Horns to Thighs:** Align each `25T` metal disc with the hip hub (`r = 7.5 mm` holes) and fasten from the hub **outer** face (`|Y| = 87`) with **`4× M3 × 14 mm`** screws per thigh (`8` total). The screws pass through the `12 mm` hub and engage `2.5 mm` into the tapped horn, which sits in the `71..75 mm` gap on the hub's inboard face (the hub centre bore is `Ø7.6` so the spline and the horn's centre screw clear). Confirm your horn is `≤ 2.5 mm` thick at the tapped holes — a thicker horn needs longer screws and will move the seat.
3. **Mount `JGB37-520` Motors into `shin_motor_mount`:** Insert each motor from the inboard side into the `Ø37.6 mm` collar with the gearbox face seated at `Z = +1` (wheel-side shoulder), the `Ø12 mm` output boss passing through the `Ø12.4 mm` bore at the wheel axle, and the encoder PCB facing inboard. Fasten **`6× M3 × 6 mm` SHCS per shin** from the wheel face through the `Ø31 mm` PCD counterbored holes into the gearbox face (`12` total; ≈2.5 mm engagement). Check the tapped depth on your motors first: if it is only ≈3 mm, do not use longer screws; use `M3 × 8 mm` only if the holes are confirmed ≥4.5 mm deep. Then insert **`1× M3 hex nut`** into each recessed hex trap and tighten **`1× M3 × 20 mm`** pinch bolt per shin (`2` total) until the motor cannot twist. The `20 mm` shank passes fully through the nut and protrudes `3 mm` clear of the collar.
4. **Install Couplings & Wheels:** Slide the `6 mm → 12 mm` hex coupling onto the `6 mm` D-shaft, tighten the grub screw onto the **flat** of the D-shaft (with blue threadlocker), and bolt on the `67 × 28 mm` wheel (`M4` hub screw).
5. **Assemble Knee & Lower 4-Bar Joint:**
   * **Knee axle (load path matters!):** press the `608ZZ` into the thigh pocket, then pass **`1× M8 × 45 mm`** bolt + washer from the outboard shin face through the `shin_motor_mount` knee hub (`94.5..104.5`) → **`7.5 mm` spacer** (`87..94.5`) → `608ZZ` **inner race** (`80..87`) → **`5 mm` sleeve** (`ID 8.4 / OD 12 mm`, `75..80`) that passes through the `Ø13 mm` bore in the thigh inboard wall → far washer + **`M8` nyloc nut**. Total clamped stack `29.5 mm`; `M8 × 45` reaches fully through the nyloc. The sleeve must bear on the **inner race only** — the outer race stays free in its `Ø22.4` pocket, so the knee spins freely. **Never assemble this joint without the `5 mm` sleeve**: the bolt would clamp through the bearing races and lock the knee. Snug until zero axial rattle while the knee rotates smoothly and clears the `6 mm` `tie_rod` (`87.5..93.5`).
   * Join the lower end of the solid `6 mm` `tie_rod` (`Y = 90.5`, spanning `87.5..93.5`) to the shin bellcrank (`crank_r = 22 mm`, `94.5..104.5`) using **`1× M4 × 25 mm`** bolt + washers, placing **1× M4 washer (`~1.0 mm`) in the `93.5..94.5 mm` gap** between `tie_rod` and `shin`. Tighten `M4` nyloc nut just enough for zero slop + free pivoting. The inboard nyloc must clear the thigh link edge through the full `36°..70°` stroke (`+1.32 mm` at 70° with the v3.2 22 mm thigh knee end; the two nylocs on one leg are `22 mm` apart in XZ and `7.7 mm` apart in Y, so they never touch each other).

---

### 3.4 Phase C — Torso Electronics, LiPo Cradle & Final Mechanical Mating
1. **Install `XY-160D` Driver First (Floor Bay):** Lower the `XY-160D` through the rear hatch onto the 4 bottom standoffs (`X = -14.5, Z = -56.5`) with terminals oriented cleanly toward the rear/sides. Fasten **`4× M3 × 10 mm`** screws with **`4× M3 nylon washers`**. Solder or screw in **`2× 470–1000 µF 25 V`** electrolytic capacitors across `+VM` (longer `+` leg) and `PGND` (striped `-` leg).
2. **Install Front Chin `VL53L0X`:** Mount the `GY-530` carrier inside the front lower cowling (`X = +58, Z = -34`) with **`2× M3 × 6 mm`** screws, feeding its 5-wire lead back through the `10 × 8 mm` pass-through behind it.
3. **Mount `2× 35 kg` Hip Servos:** Insert each pre-centered servo from inside/outside into the torso side pocket (`41.3 × 21.3 mm`) with the **25T spline pointing outboard** and servo wire pointing inward/upward into the lower bay. The pocket has a `55 × 21 × 3 mm` ear-relief cut at `|Y| = 68..71` so the servo's integral mounting flange seats inside the armour. Fasten through the side armor bezel + servo ears into the torso pilot bores using **`8× M3 × 16 mm`** screws (`4` per side; `7 mm` thread engagement). If your servos have bottom-mounted tabs instead of spline-end ears, set `servo_ear_relief = false`, re-export `torso.stl`, and add an inboard cradle.
4. **Build & Route the Power Harness:**
   * Snap the **`KCD1-101`** rocker switch into `torso_lid` (`Y = -22, Z = +39`) and wire its `14 AWG` leads to the `15 A` inline blade fuse and Star Distribution Node.
   * Pre-wire `XY-160D` power (`14 AWG`), `UBEC` input/output (`16 AWG`), and `2× Mini560` input/output (`18–20 AWG`) at the Star Node, leaving slack to close `torso_lid`.
5. **Install `3S LiPo` on Raised Cradle:** Thread **`2× Velcro straps`** through the `22 × 3.5 mm` slots on the raised LiPo deck (`X = +29, Z = -10.0`, safely above the hip servos at `Z ≤ -25.35` with `0.85 mm` pocket clearance). Strap the `3S` pack firmly with its `XT60` and balance plug on the `+Y` end, routing the `XT60` lead up through the shelf end slot (`X = +29, Y = +49`) toward the rear `torso_lid` voltage-check window (`Y = +18, Z = +39`).
6. **Populate the U-Shaped Mid-Shelf (`Z = +7.0`):**
   * **`GY-521 MPU-6050` (`X = +24, Y = 0`):** Fasten flat onto the two front-center bosses with **`2× M3 × 6 mm`** + nylon washers, pressed flush against the alignment stop (`X = +15`) so its PCB axes match robot `+X/+Y`.
   * **`2× Mini560` (`X = +28, Y = ±35`):** Drop into the recessed cradles (`#1` on `+Y` for Head `P4`, `#2` on `-Y` for Base `ESP32`) and lock with **`2× M3 × 8 mm`** + wide washers.
   * **`Hobbywing 5A UBEC` (`X = -16, Y = +42`):** Seat between the `+Y` wing rails and clamp down with **`2× M3 × 10 mm`** screws + strap/bar.
   * **`Base ESP32 NodeMCU-32S` (`X = -19, Y = -34`):** Orient with the **USB port facing `-Y`** directly into the `16 × 10 mm` side debug window! Fasten **`4× M3 × 8 mm`** screws into the `8 mm` standoffs.
   * *(The open U-shaped shelf center `X = -46..+12, Y = -28..+28` acts as your wiring chimney down to `XY-160D` and leaves all 4 `XY-160D` screws reachable.)*
7. **Mate Head & Neck Harness:** Seat the `head_front` neck tongue between the `torso` neck clevis ears (`X = +20, Z = torso_h/2 + 10`) while feeding the 9-wire head harness down through the `12 × 16 mm` oval torso slot (`X = +9, Y = 0`). Secure the pivot with **`1× M4 × 45 mm`** bolt + washers + `M4` nyloc nut, leaving a gentle service loop so tilting the head (`-10° ± 15°`) never pulls on `JP1` or the ToF pins.
8. **Mate Legs to Torso:**
   * Press the `thigh_link` `25T` horns onto the centered `35 kg` servo splines at the nominal standing crouch angle (`~36°` forward-down thigh angle), check the horn sits in the `71..75 mm` gap against the hub face, and secure the center `M3` spline screws (with blue threadlocker; the `Ø7.6` hub bore clears the screw head).
   * Bolt the upper end of each `tie_rod` to the front-lower torso anchor gussets (`X = +34, Z = -23.9` relative to hip) using **`2× M4 × 20 mm`** bolts + washers + `M4` nyloc nuts (stack `11.5 mm` + near washer `0.8` + far washer `0.8` + nyloc `5.0` = `18.1 mm`, so `M4 × 20` leaves `~1.9 mm` past the nut; `M4 × 25` also fits but leaves a longer exposed tail).
   * Cycle both legs manually (power OFF, slow) or verify zero binding between `36°` (standing) and `70°` (crouched).
9. **Wire Connections & Strain Relief:**
   * Complete all Base `ESP32`, `XY-160D`, `MPU-6050`, `2× VL53L0X`, and `Servo` logic/PWM connections per **Section 2.2**.
   * Route the Left and Right `JGB37-520` motor + encoder cables up along the shin/thigh (zip-tied with slack loops at the knee and hip so full `36°–70°` crouch never pulls cables taut!) and feed them into the torso through the **`2× 12 × 12 mm` lower grommet U-notches** (`Y = ±36, Z = -47`) on `torso_lid`.
10. **Close `torso_lid` First, Then Mount `rear_tray`:**
    * Tuck internal wires clear of the `XY-160D` caps and LiPo, seat `torso_lid` into the L-shaped opening, and fasten **`4× M3 × 12 mm`** (rear at `Y = ±46`) + **`2× M3 × 10 mm`** (top-rear at `X = -10.5, Y = ±24`; counterbore seat `Z = 59.5`, heads recessed `1.5 mm` below the `Z = 64` deck) screws while vertical driver access is open. *(Optional: secure the `XT60` pigtail beside the `26 × 14 mm` window using `2× M3 × 8 mm` + zip-tie.)*
    * Drop `rear_tray` onto the torso support rails (`X = -62, Y = ±40` alignment ribs) and secure with **`4× M3 × 12 mm`** screws (heads top out at `Z = -4.5`, `0.5 mm` below the `Z = -4.0` rib tops). *(Note: `rear_tray` overhangs `Z = +68..+88` above the lid's top-rear screws, so always install `torso_lid` before `rear_tray`.)*

---

## 4. Diagnostic & Service Ports Reference

| Port / Window | Location | Cutout Size | Purpose & Safe Operating Rule |
| :--- | :--- | :--- | :--- |
| **ESP32 USB Debug Window** | Torso `-Y` side wall (`X = -19, Z = +18`) | `16.0 × 10.0 mm` | Flash Base `ESP32` firmware & read `115200 baud` Serial telemetry without opening `torso_lid`. **Safety Rule:** Turn `KCD1-101` OFF (or use a VBUS-cut data-only USB cable) before plugging into a PC to avoid USB/5V backfeed! |
| **Main Power Switch** | `torso_lid` upper-left (`Y = -22, Z = +39`) | `13.2 × 19.6 mm` | `KCD1-101` master power cutoff for all rails (`XY-160D`, `UBEC`, `2× Mini560`). |
| **`XT60` & `3S` Balance Window** | `torso_lid` upper-right (`Y = +18, Z = +39`) | `26.0 × 14.0 mm` | Unplug `XT60` to isolate battery for storage/charging, or plug a `3S` LiPo checker / low-voltage buzzer into the JST-XH balance lead without removing the hatch. |
| **Lower Motor/Encoder Notches** | `torso_lid` bottom (`Y = ±36, Z = -47`) | `2× 12.0 × 12.0 mm` | Rubber-grommet / heat-shrink exit ports for Left & Right `JGB37-520` motor + Hall encoder bundles. |
| **Guition `ESP32-P4` USB-C + MicroSD Slot** | `head_back_cover` rear/lower (`X = -32.0, Y = 0, Z = -32.0`) | `22.0 × 14.0 mm` | Plug USB-C directly into `ESP32-P4` for flashing/debug or swap MicroSD without unbolting `head_back_cover`. **Safety Rule:** Never plug PC USB-C while `Mini560 #1` (`JP1 Pin 25 5V`) is powered ON (`KCD1-101` OFF or use a VBUS-blocked data-only cable)! |

---

## 5. First Power-On Smoke Test (Staged Isolation)

Perform every stage **in order** with the robot's wheels **elevated off the bench** on a wooden block/stand.

### Stage 1: Cold Continuity & Short-Circuit Check (LiPo Unplugged)
- [ ] Multimeter in **continuity / resistance (`Ω`) mode** across `XT60` robot-side `+` and `-`: confirm **no dead short** (`> 1 kΩ` after `470–1000 µF` caps charge).
- [ ] Check **`Mini560 #1` & `#2`** `5V` outputs to `GND` and **`UBEC`** `6.0V` output to `GND`: confirm no shorts.
- [ ] Verify `3S LiPo` pack cell voltages via balance checker (`3.7–4.2 V/cell`, total `11.1–12.6 V`).

### Stage 2: Power Rails Only (MCUs, Servos & Motors Unplugged)
- [ ] Unplug `Base ESP32`, `Guition JP1`, both `35 kg` servos, and both `JGB37-520` motors.
- [ ] Connect a current-limited bench PSU (`12.0 V, 1.0 A` limit) to the `XT60` input (or `3S LiPo` with `15 A` fuse installed). Flip `KCD1-101` **ON**.
- [ ] Measure with multimeter:
  - `XY-160D` `+VM` to `PGND` = **`11.1–12.6 V`**
  - `Hobbywing UBEC` output = **`6.00 V ± 0.15 V`** *(abort immediately if `> 6.5 V`!)*
  - `Mini560 #1` output = **`5.00 V ± 0.15 V`**
  - `Mini560 #2` output = **`5.00 V ± 0.15 V`**
- [ ] Turn `KCD1-101` **OFF** and let caps discharge (`5 sec`).

### Stage 3: Base `ESP32` + Sensors + Encoders (Actuators Still Unplugged)
- [ ] Reconnect `Mini560 #2` (`5V`) to Base `ESP32` (`5V/VIN` & `GND`), `GY-521 MPU-6050`, `2× VL53L0X`, and `2× JGB37-520` Hall encoders (`3.3V`). Keep `XY-160D` motors & `35 kg` servos unplugged.
- [ ] Power ON (or connect Base USB-C with `KCD1-101` OFF via `-Y` window) and open Serial Monitor (`115200 baud`):
  - [ ] **I2C Scan:** Confirms **`0x68`** (`MPU-6050`), **`0x30`** (Front Chin `VL53L0X`), and **`0x31`** (floor `VL53L0X`).
  - [ ] **IMU Sign Check:** Tilting robot **nose-down (`+X`)** gives consistent pitch sign; verify roll/pitch near `0°` when torso is upright.
  - [ ] **ToF Check:** Wave hand in front of chin (`0x30`) and under the floor laser (`0x31`) — confirm readings change smoothly in millimeters (`30–1200 mm`).
  - [ ] **Encoder Check:** Spin Left and Right wheels **forward** by hand — confirm both quadrature counters increment smoothly in the **same positive sign** (swap `C1`/`C2` in software or wiring if one counts backward).

### Stage 4: Actuators Elevated Bench Test (`Servos` + `XY-160D`)
- [ ] Power OFF. Connect `2× 35 kg` servos (`6.0V UBEC` + `GPIO 32/19`) and `XY-160D` logic + `JGB37-520` `M1/M2` leads. Keep wheels **elevated in the air**.
- [ ] Power ON and command slow hip crouch sweep (`36° ↔ 70°`):
  - [ ] Verify both legs move **symmetrically** (`36°` tall stand, `70°` crouch) with no servo buzz, horn slip, or cable pinch.
- [ ] Command low-duty (`15–20%`) forward PWM (`2–5 kHz`) to Left and Right motors:
  - [ ] Confirm both wheels spin **forward** smoothly and match positive encoder direction (swap `OUT1/OUT2` or `OUT3/OUT4` at `XY-160D` if a wheel spins backward).

### Stage 5: Head `Guition JC4880P443C` + `UART2` Link Test
- [ ] Power OFF. Reconnect `JP1` (`5V, GND, TX/RX`). Power ON via `KCD1-101`.
- [ ] Confirm `Guition` boots LVGL face display, `2030` speaker plays startup chime cleanly without dimming screen or resetting Base `ESP32`, and `UART2` (`115200 baud`) exchanges heartbeat/telemetry packets between `ESP32-P4` and Base `ESP32`.

---

## 6. PID Balance & Safety-Tether Tuning Checklist

> [!WARNING]
> A `~1.8-2.2 kg` self-balancing robot with `333 RPM` geared wheels can lunge violently if IMU sign or motor polarity is inverted. **Never tune PID on a bare bench or untethered floor.**

1. **Rig an Overhead Safety Tether:** Tie a light cord / paracord loop around the neck clevis (`M4` pivot) or rear tray rails suspended from a bench gantry / overhead hook. Leave `~5–8 cm` of vertical slack so the wheels carry 100% of the robot's weight when upright, but the tether catches the chassis before the head or tray hits the floor if pitch exceeds `±30°`.
2. **Place a Foam / Rubber Floor Mat** underneath the tether zone.
3. **Verify Firmware Safety Cutoffs First:**
   - [ ] **`MAX_TILT_CUTOFF = ±35°`:** If pitch exceeds `±35°`, firmware immediately sets `XY-160D` `IN1=IN2=LOW` / `ENA=0` (motor stop) and holds until upright reset.
   - [ ] **Manual Pitch-Reaction Test (Low Gain):** Hold the robot in hand with wheels just touching the mat (`Kp` low, `Ki=0, Kd=0`). Lean robot **forward** — wheels must spin **forward** to drive under the falling center of mass. Lean **backward** — wheels must spin **backward**.
4. **Tune Upright Balance (`36°` Locked Standing Pose, Empty Tray):**
   - [ ] Start with **`Ki = 0, Kd = 0`**, raise **`Kp`** until the robot oscillates around vertical.
   - [ ] Increase **`Kd`** (pitch rate damping) until oscillations settle cleanly within `1–2` cycles after a gentle tap.
   - [ ] Add small **`Ki`** (or outer-loop encoder velocity/position PID) so it holds position on a flat floor without drifting.
5. **Verify `CROUCH` / `STAND` & `CARGO_MODE` (`300–400 g`):**
   - [ ] With balance stable at `36°`, test slow ramp to `70°` crouch (`~39 cm` height) and back to `36°` (`~47.5 cm`).
   - [ ] Place a **`300–400 g`** test weight centered in `rear_tray` (`X = -59 mm`), activate `CARGO_MODE` gain preset + pitch trim offset, and verify stable standing, slow turning, and braking before removing the safety tether.
