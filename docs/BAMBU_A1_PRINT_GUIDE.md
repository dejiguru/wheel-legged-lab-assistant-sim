# Bambu Lab A1 Slicing & 3D Print Guide

**Target Printer:** Bambu Lab A1 (`256 × 256 × 256 mm` build volume, `0.4 mm` hardened/stainless steel nozzle, Textured PEI Plate)  
**Slicer:** Bambu Studio (v1.9+ / v2.x)  
**CAD Source of Truth:** [`robot_assembly.scad`](file:///C:/Users/Admin/.gemini/antigravity/scratch/wheel_legged_lab_assistant/robot_assembly.scad) & [`export_stls.bat`](file:///C:/Users/Admin/.gemini/antigravity/scratch/wheel_legged_lab_assistant/export_stls.bat)  
**Scope:** All **10 unique STL files** (**11 printed parts total**, since `tie_rod.stl` is printed **Qty 2**). Note: `head_visor` in `robot_assembly.scad` is an unsplit assembly preview module only and is replaced for printing by `head_front.stl` + `head_back_cover.stl`.

> [!IMPORTANT]
> **v2 Lightweight-Strong revision + v3 mounting-hole fix + v3.1 hardware audit + v3.2 deep-crouch fix (current `stl/`):** The original CAD and STLs are preserved as `robot_assembly_v1_backup.scad` and `stl_v1_backup/`; the pre-fix snapshot is preserved as `robot_assembly_v3_backup.scad` and `stl_v3_backup/`; the v3.1 snapshot is preserved as `robot_assembly_v3.1_backup.scad` and `stl_v3.1_backup/`; the v3.2 snapshot is preserved as `robot_assembly_v3.2_backup.scad` and `stl_v3.2_backup/`. v2 uses 3 mm uniform torso/head shells, a 4 mm visor bezel, internal ribs (torso lid, head back cover, rear tray), thicker tray-rail bolt bosses and lid-boss anchors, and a slimmer motor collar. **v3 fixes the two missing mounting-hole sets:** the rear tray's 4× M3 bolt holes/counterbores are now drilled after its ribs/pads (previously plugged by the cross ribs), and each `shin_motor_mount` now has the real JGB37-520 6× M3 `Ø31 mm` PCD face-mount pattern (previously swallowed by the `Ø37.6 mm` gearbox bore). **v3.1 (hardware audit)** adds the knee-axle `Ø13 mm` sleeve bore + `Ø7.6 mm` hip-hub bore in the thighs, a servo-ear relief pocket in the torso armour, a 2.5 mm brow-ToF boss floor, a deeper top-rear lid counterbore and 3 mm tray ribs — see `docs/HARDWARE_AUDIT_FIXES.md`. **v3.2** narrows the thigh link knee end from 26 mm to 22 mm so the tie-rod lower-pivot `M4` nyloc clears the thigh edge at the full 70° crouch (`+1.32 mm`, was `−0.68 mm`), and moves the tray's vertical stiffening ribs off the 4× M3 bolt columns (`X = -33/-3/27`) so the bolt counterbores are no longer capped by a rib line. **v3.3–v3.4** fix the head wire/acoustic paths: the 5 chin speaker-grille slots are shortened to 12 mm and shifted to `X = 7..19` so they clear the neck tongue root by `1.41 mm` and are fully open through the chin floor; the brow ToF wire exit is one full-width rear trench in the pod floor (`X = 11.5..15.1`, `Y = −12..+12`, through the 2.5 mm floor) that runs under the PCB rear edge so the GY-530 harness drops straight into the head cavity (v3.4 replaces the two tiny v3.3 corner slots). Exact STL-derived net printed mass is **691.4 g (−258.5 g, −27.2% vs. 949.9 g v1)** — see §7.

---

## 1. STL Export & Exact Bounding-Box Check vs. `256 × 256 × 256 mm`

First run [`export_stls.bat`](file:///C:/Users/Admin/.gemini/antigravity/scratch/wheel_legged_lab_assistant/export_stls.bat) (with OpenSCAD installed) to generate all 10 STLs inside `stl\`. Every single STL fits comfortably inside the Bambu Lab A1 `256 × 256 × 256 mm` build envelope in both raw CAD coordinates and optimal print orientation.

| # | STL Filename (matches `export_stls.bat`) | Qty | CAD Bounding Box (`X × Y × Z`, mm) | Optimal Bed Footprint (`W × D × H`, mm) | Max Axis vs. 256 mm | Fits A1? |
|---|---|---:|---|---|---:|:---:|
| 1 | `torso.stl` | 1 | `159.50 × 174.00 × 149.00` | `159.50 × 174.00 × 149.00` (upright) | `174.00 mm` (`82.00 mm` margin) | **PASS** |
| 2 | `torso_lid.stl` | 1 | `51.50 × 107.30 × 115.65` | `115.65 × 107.30 × 51.50` (rear face down) | `115.65 mm` (`140.35 mm` margin) | **PASS** |
| 3 | `head_front.stl` | 1 | `64.00 × 120.40 × 157.64` | `157.64 × 120.40 × 64.00` (visor face down) | `157.64 mm` (`98.36 mm` margin) | **PASS** |
| 4 | `head_back_cover.stl` | 1 | `16.50 × 114.89 × 121.94` | `121.94 × 114.89 × 16.50` (rear face down) | `121.94 mm` (`134.06 mm` margin) | **PASS** |
| 5 | `rear_tray.stl` | 1 | `105.00 × 140.00 × 20.00` | `105.00 × 140.00 × 20.00` (flat underside on bed, cargo bed/ribs up) | `140.00 mm` (`116.00 mm` margin) | **PASS** |
| 6 | `thigh_link_left.stl` | 1 | `137.0 × 34.0 × 12.0` | `137.0 × 34.0 × 12.0` (flipped 180°, pocket UP) | `137.0 mm` (`119.0 mm` margin) | **PASS** |
| 7 | `thigh_link_right.stl` | 1 | `137.0 × 34.0 × 12.0` | `137.0 × 34.0 × 12.0` (flat as-exported, pocket UP) | `137.0 mm` (`119.0 mm` margin) | **PASS** |
| 8 | `shin_motor_mount_left.stl` | 1 | `147.50 × 53.70 × 41.00` | `147.50 × 53.70 × 41.00` (flat as-exported, collar UP) | `147.50 mm` (`108.50 mm` margin) | **PASS** |
| 9 | `shin_motor_mount_right.stl` | 1 | `147.50 × 53.70 × 41.00` | `147.50 × 53.70 × 41.00` (flipped 180°, collar UP) | `147.50 mm` (`108.50 mm` margin) | **PASS** |
| 10 | `tie_rod.stl` | **2** | `131.70 × 16.00 × 6.00` | `131.70 × 16.00 × 6.00` (flat) | `131.70 mm` (`124.30 mm` margin) | **PASS** |

> [!NOTE]
> `torso.stl` includes flattened front-lower tie-rod anchor gussets flush at `Z = -64.0 mm` (`-torso_h/2`), so the entire torso floor (`95.2 × 110.5 mm`) and both gussets sit dead-flat on the A1 build plate without hovering.

---

## 2. Material Selection & Bambu A1 Process Baselines

The assembled robot weighs `~1.81 kg` empty (`~2.16 kg` with `350 g` cargo) with the v2 printed parts and houses power electronics (`XY-160D`, `5A UBEC`, `2× Mini560`, `3S LiPo`) plus two `JGB37-520 333 RPM` geared encoder motors clamped directly in printed collars.

| Material Option | Best Use Case | Nozzle / Bed Temp (Textured PEI) | Cooling & Drying | Key Tradeoff |
|---|---|---|---|---|
| **PETG (Recommended for Chassis & Legs)** | `torso`, `torso_lid`, `thigh_link_*`, `shin_motor_mount_*`, `tie_rod` | **245–255 °C** nozzle / **75–80 °C** bed | Part fan `20–40%` (`60%` bridges/overhangs); **dry 6–8 h @ 65 °C** before printing | High impact toughness & `~80 °C` heat deflection (won't soften around warm JGB37-520 motors or buck converters); slightly more flexible than PLA, compensated by geometry/ribs |
| **PLA+ / Tough PLA (Fastest & Stiffest)** | All parts for indoor lab testing; `head_front`, `head_back_cover`, `rear_tray` | **220 °C** nozzle / **65 °C** bed | Part fan `80–100%`; open room airflow ok | Highest stiffness (crispest 4-bar geometry and cleanest overhangs/supports), zero stringing in M3 bores; avoid leaving in hot car or running stalled motors (`~55–60 °C` softening) |
| **Recommended Hybrid Build** | **PETG:** `torso`, `torso_lid`, `thigh_*`, `shin_*`, `tie_rod` <br>**PLA+:** `head_front`, `head_back_cover`, `rear_tray` | Match plate to material (see 4-plate split note in §3) | — | Combines heat/crash resistance in the drivetrain & power bay with crisp matte visor finish on the head |

### Shared Bambu Studio Quality & Strength Baseline (`0.4 mm` Nozzle)
- **Layer height:** `0.20 mm` (`0.20 mm Standard @BBL A1` base profile); `0.20 mm` first layer.
- **Line width:** Default `0.42 mm` outer wall, `0.45 mm` inner wall/infill, `0.50 mm` first layer.
- **Wall order:** `Inner / Outer` (best overhang/bore consistency); enable **`Precise wall`** for bearing & M3 dimensional fidelity.
- **Seam position:** `Aligned` (place seam on rear/inboard side of `shin_motor_mount` collar and `head_front` back rim, away from `608ZZ` bearing bores and the front visor).
- **Speed cap for strength & bore accuracy:** Cap outer walls at `120–150 mm/s` (`60 mm/s` on `thigh_link_*`, `shin_motor_mount_*`, and `tie_rod` for maximum layer fusion and clean circular bores).

---

## 3. Multi-Plate Nesting Layout (`Plate 1 / Plate 2 / Plate 3`)

All coordinates below use the Bambu Studio build plate origin `(0, 0)` at the front-left corner (`256 × 256 mm` plate), keeping **`>= 10 mm` edge margins** (clearing the front purge line at `Y ≈ 0–8 mm`) and **`>= 10 mm` inter-part gaps**.

### Primary 3-Plate Single-Material Layout (All PETG or All PLA+)

```
  Y=256 +---------------------------------------------------+
        |  +---------------------------------+              |
        |  |  tie_rod #2 (131.7 x 16)        |              |
        |  +---------------------------------+              |
        |                                     +-----------+ |
        |  +-------------------------------+  |   shin    | |
Plate 1 |  |                               |  |   left    | |
        |  |      torso (159 x 174)        |  | (37.4 x   | |
        |  |         upright               |  |  155.0)   | |
        |  +-------------------------------+  +-----------+ |
        |  +---------------------------------+              |
        |  |  tie_rod #1 (131.7 x 16)        |              |
  Y=0   +---------------------------------------------------+
        X=0                                              X=256

  Y=256 +---------------------------------------------------+
        |  +-----------------------------+                  |
        |  |    rear_tray (140 x 105)    |                  |
        |  +-----------------------------+    +-----------+ |
        |                                     |   thigh   | |
Plate 2 |  +-------------------------------+  |   left    | |
        |  |  head_front (157.64 x 120)    |  | (34 x 137)| |
        |  |       visor face down         |  +-----------+ |
        |  +-------------------------------+                |
  Y=0   +---------------------------------------------------+
        X=0                                              X=256

  Y=256 +---------------------------------------------------+
        |  +---------------------------+                    |
        |  | head_back_cover           |  +------+ +------+ |
        |  |    (121.5 x 114.4)        |  | shin | |thigh | |
        |  +---------------------------+  | right| |right | |
Plate 3 |  +-------------------------+    |(37.4 | |(34 x | |
        |  | torso_lid               |    |x 155)| | 137) | |
        |  |  (115.65 x 107.3)       |    +------+ +------+ |
        |  +-------------------------+                    |
  Y=0   +---------------------------------------------------+
        X=0                                              X=256
```

#### Exact Plate Coordinates & Clearances

| Plate | Part (`*.stl`) | XY Rotation on Bed | Placed Footprint (`X` range, `Y` range in mm) | Min Clearance |
|---|---|---|---|---|
| **Plate 1** | `torso.stl` | `0°` (upright) | `X: 12.0 .. 171.0`, `Y: 41.0 .. 215.0` | `12.0 mm` left edge |
| **Plate 1** | `shin_motor_mount_left.stl` | `90°` around Z | `X: 190.0 .. 227.4`, `Y: 50.5 .. 205.5` | `19.0 mm` from `torso`; `28.6 mm` right edge |
| **Plate 1** | `tie_rod.stl` (#1) | `0°` | `X: 35.0 .. 166.7`, `Y: 14.0 .. 30.0` | `11.0 mm` from `torso`; `14.0 mm` front edge |
| **Plate 1** | `tie_rod.stl` (#2) | `0°` | `X: 35.0 .. 166.7`, `Y: 226.0 .. 242.0` | `11.0 mm` from `torso`; `14.0 mm` back edge |
| **Plate 2** | `head_front.stl` | Visor down (`+90° Y`) | `X: 12.0 .. 169.64`, `Y: 10.0 .. 130.0` | `10.0 mm` front edge; `12.0 mm` left edge |
| **Plate 2** | `rear_tray.stl` | `0°` (upright) | `X: 12.0 .. 152.0`, `Y: 141.0 .. 246.0` | `11.0 mm` from `head_front`; `10.0 mm` back edge |
| **Plate 2** | `thigh_link_left.stl` | Flipped `180° X`, `+90° Z` | `X: 192.0 .. 226.0`, `Y: 59.5 .. 196.5` | `22.36 mm` from `head_front`; `30.0 mm` right edge |
| **Plate 3** | `torso_lid.stl` | Rear down (`-90° Y`) | `X: 12.0 .. 127.65`, `Y: 12.0 .. 119.3` | `12.0 mm` front/left edges |
| **Plate 3** | `head_back_cover.stl` | Rear down (`-90° Y`) | `X: 12.0 .. 133.5`, `Y: 131.6 .. 246.0` | `12.3 mm` from `torso_lid`; `10.0 mm` back edge |
| **Plate 3** | `shin_motor_mount_right.stl` | Flipped `180° X`, `+90° Z` | `X: 150.0 .. 187.4`, `Y: 50.5 .. 205.5` | `16.5 mm` from `head_back_cover` |
| **Plate 3** | `thigh_link_right.stl` | `+90° Z` (no flip!) | `X: 202.0 .. 236.0`, `Y: 59.5 .. 196.5` | `14.6 mm` from `shin_right`; `20.0 mm` right edge |

> [!TIP]
> **Per-object strength overrides in Bambu Studio (v2):** On Plates 1, 2, and 3, switch the left sidebar from **Global** to **Objects**. For the 3 mm shell parts (`torso`, `torso_lid`, `head_front`, `head_back_cover`) use **3 wall loops / 15% Gyroid** — the 3 mm wall itself is mostly perimeter and the v2 ribs carry the stiffness. For `rear_tray` use **3 wall loops / 20% Gyroid**. For `thigh_link_*`, `shin_motor_mount_*`, and `tie_rod` keep **5–6 wall loops / 40–45% Gyroid** (`tie_rod` 100% rectilinear). Optionally add local **100% infill modifier blocks** only around the servo-horn pocket, `608ZZ` knee boss, motor collar, and tray-rail bolt bosses.
> **Hybrid PETG + PLA+ 4-Plate Split:** If printing the legs/chassis in PETG and the head/tray in PLA+, do **not** mix materials on one plate. Print **Plate 1:** `torso` alone (PETG); **Plate 2:** `torso_lid` + `thigh_link_left/right` + `tie_rod` ×2 (PETG); **Plate 3:** `shin_motor_mount_left/right` (PETG); **Plate 4A/4B:** `head_front` + `rear_tray` and `head_back_cover` (PLA+).

---

## 4. Optimal Print Orientation for Strength & Dimensional Accuracy

### Structural Leg Linkage (`thigh_link`, `shin_motor_mount`, `tie_rod`) — Critical Layer Direction
Never stand any leg link upright on end (`Z`-axis loading pulls directly across layer lines at the truss windows and pivot bosses, causing snap failures on landing or crouch shocks).

1. **`thigh_link_left.stl` & `thigh_link_right.stl` — Flat on XY Bed, `608ZZ` Bearing Pocket Facing UP (`+Z`)**
   - **Why:** Continuous XY perimeter loops wrap around the hip 25T horn holes, truss lightening cutouts, and `Ø22.2 mm` knee bearing boss along the exact bending/tensile load path between hip and knee.
   - **v4:** print orientation is now baked into both STLs — `thigh_link_left.stl` is exported flipped (`180°` about X) so both left and right drop in with the `608ZZ` bearing pocket facing **UP (`+Z`)**. No manual flip needed.
     - The shallow `1 mm` step under the central truss beam (`10 mm` beam vs `12 mm` hubs) bridges cleanly or rests on a 1 mm snug support layer. **Zero supports inside the `608ZZ` pocket.**

2. **`shin_motor_mount_left.stl` & `shin_motor_mount_right.stl` — Flat Outer Wheel Face Down, Motor Collar Pointing UP (`+Z`)**
   - **Why:** The outer wheel-side face (`Z = -5 mm` in left local coords) is dead flat (`~148 × 28 mm`), anchoring the link solidly to the PEI plate while printing the `Ø47 × 32 mm` JGB37-520 motor clamp collar vertically as stacked concentric rings. Radial hoop strength resists motor torque and pinch-bolt clamping force (`M3×16` + hex nut).
   - **Crucial Left/Right Asymmetry:**
     - **`shin_motor_mount_left.stl`:** Print **as-exported** (motor collar points UP).
     - **`shin_motor_mount_right.stl`:** `mirror([0, 0, 1])` puts the motor collar pointing DOWN in the raw STL. **Flip `180°` around X** (*Lay on Face* -> outer wheel face on bed) so the motor collar points **UP (`+Z`)**.

3. **`tie_rod.stl` (Qty 2) — Flat on XY Bed**
   - Solid, completely flat, and symmetric (`6.0 mm` thick × `16.0 mm` wide, no lightening slot). Continuous XY perimeters align directly along the tension/compression axis between the torso M4 anchor and the shin bellcrank pin to handle the `~5:1` bellcrank load.

### Chassis, Lid, Head & Tray Orientation
4. **`torso.stl` — Upright (`Z` Up, Bottom Floor at `Z = -64.0 mm` on Bed)**
   - Both the `95.2 × 110.5 mm` lower floor and the flattened front-lower tie-rod gussets sit flat on the PEI plate.
   - Keeps all 4× `XY-160D` standoffs, 2× `LiPo` pillars, U-shelf `ESP32`/`MPU-6050`/`UBEC`/`Mini560` mounts, and the 6× `torso_lid` bosses aligned along strong XY/Z axes, while leaving the rear hatch open for easy internal support removal.
5. **`torso_lid.stl` — Rear Outer Shell Face Down (STL ALREADY PRE-ROTATED -90 deg around Y in v3.7 - drop straight onto the plate, no manual rotation)
   - The center rear shell (`Z = -35.2 .. +35.2`) has a large flat vertical face (`~70 × 80 mm`) that sits cleanly on the bed, putting the L-shaped top-rear deck pointing straight up (`51.5 mm` height). Avoids standing the thin `3 mm` shell edge upright on the bed.
6. **`head_front.stl` — Front Visor Bezel Face Down (STL ALREADY PRE-ROTATED +90 deg around Y in v3.7 - drop straight onto the plate)
   - The `4 mm` front visor bezel (`X = +44.0`) is a large flat trapezoid (`~104 × 118 mm`). Printing face-down gives a uniform Textured PEI matte finish on the robot's face, prints the `480 × 800` display window and `OV02C10` camera bore with **zero supports**, and stands the 4× `Guition JC4880P443C` M3 screw posts straight up vertically (`X = 25.2..41.5`).
7. **`head_back_cover.stl` — Rear Outer Face Down (STL ALREADY PRE-ROTATED -90 deg around Y in v3.7 - drop straight onto the plate)
   - Huge flat trapezoid (`~100 × 112 mm`), only `16.5 mm` tall; the stepped alignment tabs (`X = -20..-17.5`) print straight up at the top rim without support.
8. **`rear_tray.stl` — Upright, Flat Underside on Bed (`0°`)**
   - The flat underside (`Z = -10`) sits directly on the PEI plate; the cargo recess opens upward and the `3.0 mm` internal floor stiffening ribs print upward as open ridges (no supports needed). The two small underside alignment pockets (`8.6 × 4.6 mm`) bridge cleanly; the 4× M3 counterbored bolt holes sit in `Ø11 mm` pads with a 2.5 mm floor shoulder.

---

## 5. Per-Part Slicer Settings (Walls, Infill, Supports, Brim)

| Part (`*.stl`) | Wall Loops | Top / Bottom Shells | Infill % & Pattern | Support Type & Placement | Brim |
|---|---|---|---|---|---|
| **`torso.stl`** | **3** (`1.26 mm`) | 4 top / 4 bottom | **15% Gyroid** | **v4: supports can stay ON *build plate only* (or off for the bay).** The shelf, LiPo cradle and cavity ceiling now carry vertical 1.8 mm under-ribs at 20–22 mm pitch, so their undersides print as bridged cells instead of supported ceilings. Remaining tree supports only handle the exterior rear-rail/neck overhangs and reach the perimeter through the open hatch. *Add Support Blockers* on cooling louvers, M3 pilot bores, & front ToF wire slot. | None (or `4 mm` outer brim in PETG) |
| **`torso_lid.stl`** | **3** (`1.26 mm`) | 4 top / 4 bottom | **15% Gyroid** | **Tree (auto)**, **On build plate only = ON** (supports upper/lower shell tapers & top-rear deck overhang). *Block* KCD1-101 switch cutout & M3 counterbores. Internal ribs print as thin walls with no extra support. | None |
| **`head_front.stl`** | **3** (`1.26 mm`) | 4 top / 4 bottom | **15% Gyroid** | **Tree (auto)**, **On build plate only = ON** (supports neck tongue & top brow VL53L0X pod). *Block* chin speaker slots, cheek vents, camera bore, & Guition retainer post bores. | None |
| **`head_back_cover.stl`** | **3** (`1.26 mm`) | 4 top / 4 bottom | **15% Gyroid** | **None** (`Ø6.4 mm` rear M3 counterbores and internal ribs print cleanly). | None |
| **`rear_tray.stl`** | **3** (`1.26 mm`) | 4 top / 4 bottom | **20% Gyroid** (300–400 g payload) | **None** (flat underside on bed; internal floor ribs print upward; underside alignment pockets `8.6 × 4.6 mm` and tie-down slots bridge cleanly). Optionally add a small support inside the 2 alignment pockets if your bridge sag is excessive. | None |
| **`thigh_link_left/right.stl`** | **5** (`2.10 mm`) | 5 top / 5 bottom | **40% Gyroid** | **Normal (snug)** or **Tree (auto)**, **On build plate only = ON** for the `1 mm` shallow recess under the central `10 mm` beam (`thigh_link_left` & `right` both have `12 mm` hubs). **Zero supports inside `608ZZ` pocket.** | **4–5 mm Outer Brim** (`0.15 mm` gap) |
| **`shin_motor_mount_left/right.stl`** | **5** (`2.10 mm`) | 5 top / 5 bottom | **40% Gyroid** | **Tree (auto)** or **Normal (snug)**, **On build plate only = ON** under the M3 pinch ears (`Z = 0..13 mm`) and the `6 mm` internal annular step at the bottom of the `Ø37.6 mm` motor bore. *Block* the `Ø6.4 mm` hex nut trap & `Ø3.4 mm` pinch bolt bore. | **5 mm Outer Brim** (`0.15 mm` gap) |
| **`tie_rod.stl` (Qty 2)** | **6** (`100%` walls) | 5 top / 5 bottom | **100% Rectilinear** (`6 mm` thick solid link) | **None** | **5 mm Outer Brim** (or mouse-ears on ends) |

### Recommended Support Interface Tuning (Easy Removal)
- **Top Z distance:** `0.20 mm` for PLA+ / **`0.24 mm` for PETG** (prevents PETG support welding).
- **Bottom Z distance:** `0.20 mm`.
- **Top interface layers:** `2–3` layers (`Rectilinear`, `0.5 mm` interface spacing).
- **Branch diameter (Tree):** `2.0 mm` minimum, `15%` branch density (`Tree Hybrid` gives rigid trunks under `torso` rails & `head_front` neck tongue).

---

## 6. Tolerances & Fit Calibration (`608ZZ` Bearings, `M3` / `M4` / `M8` Hardware, Electronics)

On a `0.4 mm` nozzle, circular holes typically print **`0.10–0.20 mm` undersized** due to extrusion squish and polygon approximation (`$fn = 28` in `robot_assembly.scad`). The CAD already builds in clearances for this:

| Feature in `robot_assembly.scad` | CAD Dimension | Hardware Size | Expected A1 Printed Size | Fit Target & Post-Processing |
|---|---|---|---|---|
| **608ZZ knee bearing pocket** (`thigh_link`) | `Ø22.2 × 7.4 mm` | `Ø22.0 × 7.0 mm` | `~Ø21.95–22.10 mm` | **Snug press-fit.** Press squarely using a bench vise/clamp with flat wood blocks (never hammer without backing). If too tight, enable Bambu Studio `X-Y hole compensation = +0.05 to +0.10 mm` *on `thigh_link_*` only*; if loose, secure with a thin ring of green retaining compound / CA glue on outer race only. |
| **M8 knee axle bore** (`thigh` & `shin`) | `Ø8.2 mm` | `Ø8.0 mm` (`M8×45`) | `~Ø8.0–8.1 mm` | Slip fit through `608ZZ` ID (`8.0 mm`) & `shin` hub; chase lightly with an `8.0 mm` or `8.2 mm` bit if tight. Also check the **Ø13 mm sleeve bore** in the thigh inboard wall (local Z = +1.4..+6.0) and the **Ø7.6 mm** hip hub centre bore are clear. |
| **M4 4-bar & neck pivots** (`tie_rod`, `shin`, `torso`, `head_front`) | `Ø4.2 mm` | `Ø4.0 mm` (`M4`) | `~Ø4.0–4.1 mm` | **Free-pivoting (zero bind).** Always hand-ream with a `4.0 mm` / `4.2 mm` drill bit before installing M4 locknuts on the 4-bar linkage. |
| **M3 self-tapping pilot bores** (`torso`, `head_front`, `torso_lid` zip-tie) | `Ø2.7 mm` (ToF, MPU-6050, ESP32) & `Ø2.8 mm` (lid, rails, servos, XY-160D, UBEC, Mini560, Guition, `head_front`) | `Ø3.0 mm` (`M3`) | `~Ø2.5–2.65 mm` | **Direct M3 thread engagement** (`4` wall loops = `1.68 mm` radial wall). Pre-thread every boss carefully *before* mounting PCBs so chips/dust clear and boards aren't stressed. **Do not** apply `> +0.05 mm` global hole compensation or pilot bores will strip! |
| **M3 clearance through-holes** | `Ø3.1 mm` (thigh servo horn), `Ø3.2 mm` (torso armour bezel), `Ø3.4 mm` (`torso_lid`, `rear_tray`, `head_back_cover`, `shin` pinch + 6× motor face-mount per shin) | `Ø3.0 mm` (`M3`) | `~Ø2.9–3.25 mm` | Free slip fit. Chase `Ø3.4 mm` holes with a `3.2–3.5 mm` drill bit by hand if snug. |
| **M3 socket-head counterbores** | `Ø6.2 – 6.4 mm` (`torso_lid`, `rear_tray`, `head_back_cover`, and the 6× motor face-mount holes on `shin_motor_mount`) | `Ø5.5 mm` SHCS head | `~Ø6.0–6.2 mm` | Clears standard M3 socket-head cap screws (`DIN 912`). On `shin`, heads sit 2.5 mm below the wheel-face surface (0.5 mm proud into the 1.5 mm wheel gap). |
| **M3 hex nut trap** (`shin_motor_mount`) | `Ø6.4 mm` (`$fn=6`, `5.54 mm` across flats, `3.0 mm` deep) | `5.5 mm` M3 hex nut | `~5.4–5.5 mm` flats | Press-fit M3 nut (`DIN 934`) into side pocket using the `M3×20` pinch bolt to pull it home (tip protrudes 3 mm past the nut). |
| **JGB37-520 motor bore** (`shin_motor_mount`) | `Ø37.6 mm` (`motor_d + 0.2`) w/ `3.0 mm` slit, collar OD `Ø47.0 mm` | `Ø37.0–37.4 mm` gearbox | `~Ø37.3–37.5 mm` | Slides in freely before tightening `M3×20` pinch clamp; collar wall is `4.7 mm` (v2, was `5.7 mm`). |
| **JGB37-520 face-mount pattern** (`shin_motor_mount`) | **6× `Ø3.4` through + `Ø6.2` counterbore on `Ø31 mm` PCD** at `30°/90°/150°/210°/270°/330°` around gearbox center; `Ø12.4 mm` output-boss bore at wheel axle | 6× `M3` tapped holes on gearbox face; `Ø12 mm` output boss | `~Ø3.1–3.3 mm` through, `~Ø6.0–6.2 mm` counterbore | Fasten **6× `M3 × 6 mm` SHCS per shin** from the wheel face into the gearbox face (3.5 mm plate under head + ≈2.5 mm engagement). `ink.parts` lists ≈3 mm tapped depth and the supplier drawing gives no depth, so **do not use M3 × 10 mm**; confirm depth on your motors before using M3 × 8 mm. Keep the `0.77 mm` web between the 30°/330° counterbores and the shaft bore clean; do not apply global hole compensation to the shin. |
| **Rear tray rail bolts** (`rear_tray`) | 4× `Ø3.4` through + `Ø6.2` counterbore (seat `Z=-7.5`, 2.5 mm shoulder) at tray `X=-23/+17`, `Y=±40` | `4× M3 × 12 mm` SHCS into torso rail `Ø2.8` pilot bores | `~Ø3.1–3.3 mm` through, `~Ø6.0–6.2 mm` counterbore | Holes are drilled after ribs/pads in v3, so all 4 must be open through the tray; chase with `3.4 mm` bit if needed. |
| **35 kg hip servo pockets** (`torso`) | `41.3 × 21.3 × 40.8 mm` + `55 × 21 × 3 mm` ear relief at `\|Y\| = 68..71` | `40.5 × 20.5 × 40.0 mm` case + integral mounting flange | `~41.1 × 21.1 mm` case, `~54.6 × 20.6 × 3.0 mm` flange | `0.4 mm` radial clearance; deburr top bridge inside pocket before sliding servo in. **Check your servo's flange plane** — if the tabs are at the case bottom, set `servo_ear_relief = false` and add an inboard cradle. |
| **Torso hatch & display clearances** | `torso_lid`: `0.35 mm` perimeter gap; `Guition` pocket: `+1.5 mm` (`70.91 × 118.51 × 15.0 mm`) | — | `~0.25–0.30 mm` lid gap | Lightly sand `torso_lid` mating lip edges if elephant's foot causes tightness on the bed-facing edge. |

> [!TIP]
> **5-Minute Calibration Print Before Full Plates:** In Bambu Studio, use the **Cut** tool to slice just the `Ø22.2 mm` knee boss of `thigh_link_right` + one `Ø2.8 mm` / `Ø3.4 mm` boss block (~15 min print). Test-press a `608ZZ` bearing, an `M3` screw, and an `M4` bolt before committing to Plate 1–3.

---

## 7. Estimated Filament Weight & Print Time (v3.4 STL-Exact, Bambu Lab A1, `0.20 mm`)

Net part weights below are **exact STL volumes × 0.8423 g/cm³ effective printed density** (re-measured from the v3.4 STLs: torso `249.349`, torso_lid `39.684`, head_front `113.640`, head_back_cover `46.659`, rear_tray `77.781`, shin mounts `45.815 × 2`, thighs `26.106 × 2`, tie rods `10.224 × 2`) (the same density used in the mass/CG model), so they match the actual v3.4 meshes in `stl/`. Support/brim/purge and print-time columns are estimates at A1 Standard speed with the §5 settings; Bambu Studio totals will vary ±10% by brand and support density.

| Plate / Part | Net Part Weight (g) | v1 Net (g) | Δ (g) | Support + Brim + Purge (g) | Total Filament (g) | Est. Print Time (Bambu A1) |
|---|---:|---:|---:|---:|---:|---:|
| **`torso.stl`** | `249.3` | `359.2` | `−109.9` | `~28` | `~278` | `5h 00m – 6h 00m` |
| **`shin_motor_mount_left.stl`** | `45.8` | `49.6` | `−3.8` | `~5` | `~51` | `1h 10m – 1h 30m` |
| **`tie_rod.stl` (×2)** | `20.4` (`10.2 × 2`) | `20.4` | `0.0` | `~2` | `~22` | `0h 25m – 0h 30m` |
| **Plate 1 Subtotal** | **`315.6`** | **`429.2`** | **`−113.6`** | **`~35`** | **`~351`** | **`6h 35m – 8h 00m`** |
| **`head_front.stl`** | `113.6` | `197.8` | `−84.2` | `~15` | `~129` | `2h 20m – 2h 50m` |
| **`rear_tray.stl`** | `77.8` | `83.6` | `−5.8` | `~3` | `~81` | `1h 30m – 1h 50m` |
| **`thigh_link_left.stl`** | `26.1` | `28.0` | `−1.9` | `~3` | `~29` | `0h 45m – 0h 55m` |
| **Plate 2 Subtotal** | **`217.5`** | **`309.4`** | **`−91.9`** | **`~21`** | **`~239`** | **`4h 35m – 5h 35m`** |
| **`torso_lid.stl`** | `39.7` | `72.1` | `−32.4` | `~6` | `~46` | `1h 05m – 1h 20m` |
| **`head_back_cover.stl`** | `46.7` | `61.6` | `−14.9` | `~2` | `~48` | `0h 40m – 0h 50m` |
| **`shin_motor_mount_right.stl`** | `45.8` | `49.6` | `−3.8` | `~5` | `~51` | `1h 10m – 1h 30m` |
| **`thigh_link_right.stl`** | `26.1` | `28.0` | `−1.9` | `~3` | `~29` | `0h 45m – 0h 55m` |
| **Plate 3 Subtotal** | **`158.3`** | **`211.3`** | **`−53.0`** | **`~16`** | **`~174`** | **`3h 40m – 4h 35m`** |
| **TOTAL (All 11 Printed Parts)** | **`691.4 g` (~0.69 kg)** | **`949.9 g`** | **`−258.5 g (−27.2%)`** | **`~72 g`** | **`~763 g` (~0.76 kg)** | **`14h 50m – 18h 10m`** |

- **Mass budget impact:** Empty robot `~2.07 kg → ~1.81 kg`; loaded with `350 g` tray cargo `~2.42 kg → ~2.16 kg` (about `−20%` gravity torque demand on the `JGB37-520 333 RPM` motors). A single `1 kg` spool covers the whole print with margin (~0.77 kg consumed).
- **Balance note:** The removed plastic is concentrated high up (head −100.0 g, torso/lid −140.9 g), which lowers CG slightly. The 333 RPM neural/LQR gains were trained on the heavier mass properties — retrain/recompute gains for the new mass/CG/inertia before relying on them (see `tools/balancer_model/`).

---

## 8. Post-Print Cleanup & Pre-Assembly Checklist

1. **Remove brims & tree supports** carefully with flush cutters and a deburring tool; pay special attention to the `torso` internal U-shelf underside, LiPo cradle cantilevered ends, `torso` servo pockets, and `head_front` brow ToF cutout.
2. **Test-fit `torso_lid` and `head_back_cover`** dry before tapping screws; lightly chamfer any bed-side elephant's foot so the `0.35 mm` lid gap and `head_back_cover` alignment tabs seat flush.
3. **Verify diagnostic cutouts:** confirm an `ESP32` USB cable passes cleanly through the `-Y` debug window (`16 × 10 mm`), the `KCD1-101` rocker switch snaps into the `13.2 × 19.6 mm` lid cutout, and the `XT60`/3S balance lead passes through the `26 × 14 mm` lid window.
4. **Verify mounting holes (v3 fix):** hold `rear_tray.stl` up to a light — all **4× M3 through-holes** at `X=-23/+17, Y=±40` must be open with a `Ø6.2 mm` counterbore shoulder; on each `shin_motor_mount`, confirm all **6× M3 face-mount holes** on the `Ø31 mm` PCD (`30°/90°/150°/210°/270°/330°`) and the `Ø12.4 mm` output-boss bore are open (run a `3.4 mm` bit through by hand if the first layer closed any hole).
5. **Ream pivot holes & pre-tap M3 bosses** per §6, then proceed to [`ENGINEERING_AND_ASSEMBLY_MANUAL.md`](file:///C:/Users/Admin/.gemini/antigravity/scratch/wheel_legged_lab_assistant/docs/ENGINEERING_AND_ASSEMBLY_MANUAL.md).

---

## 9. Geometry-Only Support Audit (v3.4 STLs, no slicer installed)

No slicer (Bambu Studio, OrcaSlicer, PrusaSlicer or Cura) was available on the build PC, so all 10 STLs were audited analytically: each part was rotated into its recommended print orientation (§4), every downward-facing triangle flatter than 45° from horizontal was sampled, and a ray was cast straight down to the bed / underlying material. Rays landing on material within 1.0 mm are treated as bridges or first-layer contact, not support. These are conservative indicators, **not** slicer toolpaths: the real tree support uses far less plastic than a full prism down from every overhang.

| Part (print orientation) | Down-facing ≤45° area (cm²) | Unsupported area, drop >1 mm (cm²) | Largest drop (mm) | Support verdict |
|---|---:|---:|---:|---|
| `torso.stl` (as modeled, base down) | 388.4 | 273.8 | 56.5 | **Heaviest support part.** Flat internal ceilings at print Z ≈ 39.5 (40.8 cm²), 69.5 (87.7 cm²) and 125.0 (79.4 cm²) need tree support through the open hatch (as in §5). |
| `head_front.stl` (visor face down) | 99.3 | 45.4 | 40.4 | Tree supports, on build plate only: 4.3 cm² patch with a 40 mm drop (brow pod underside) + 2.7 cm² @ 12.5 mm + 2.6 cm² @ 13.1 mm + 1.4 cm² @ 49 mm; 26.2 cm² sits ≤ 3 mm above the bed. |
| `rear_tray.stl` | 145.3 | 23.1 | 6.0 | Only short ledges/bridges (largest single patch 1.1 cm², 6 mm drop); sparse tree support. |
| `thigh_link_left.stl` (flipped, pocket up) | 30.1 | 15.6 | ~1 | Just the 1 mm bearing-step ledge; support-free or a light tree under the step. |
| `thigh_link_right.stl` (pocket already up) | 30.1 | 0.0 | 0 | **Support-free.** |
| `shin_motor_mount_left/right.stl` | 39.9 each | 2.7 each | 18.0 | Tiny ear overhangs (0.5 cm² × 2, 18 mm); on-plate tree support (negligible filament). |
| `torso_lid.stl` | 114.0 | 32.8 (almost all ≤ 0.9 mm) | 32.9 | Only ~0.6 cm² of real overhang (thin lips); on-plate tree is enough. |
| `head_back_cover.stl` | 102.4 | 3.0 | 6.5 | **None / minimal** — 98.9 cm² lies flat on the bed; small tabs only. |
| `tie_rod.stl` | 20.2 | 0.0 | 0 | **Support-free.** |

**Bottom line:** only `torso` and `head_front` genuinely need tree support; `rear_tray`, `shin_motor_mount_*`, `torso_lid` and `thigh_link_left` need small local patches; `head_back_cover`, `thigh_link_right` and `tie_rod` print clean without support. The `~72 g` support/brim/purge allowance in §7 remains a fair budget — the analytic "support envelope" summed over all parts is much larger only because it assumes a full prism under every overhang straight down to the bed, which tree supports do not print. Slice once in Bambu Studio (`0.20 mm Standard @BBL A1`, tree auto, threshold 30°) before committing a full spool to confirm the exact support grams.


---

## 10. v5.1 UPDATE (current STLs, support measured in OrcaSlicer CLI)

The 10-part table in sections 1 and 9 is superseded. The current set is **15 STLs / 17 printed parts**
and the torso no longer needs internal support in the Ceilings; everything below was sliced headless
with the P1S/A1 profile (0.20 mm, 3 walls, 15%% Gyroid, tree(auto), threshold 30 deg).

| STL | Qty | Print h | Support g | Sup. %% time |
|---|---:|---:|---:|---:|
| torso.stl | 1 | 9.26 | 53.6 | 18.7 |
| torso_lid.stl | 1 | 2.11 | 6.6 | 15.9 |
| head_front.stl | 1 | 3.44 | 6.9 | 7.1 |
| head_back_cover.stl | 1 | 1.26 | 0.6 | 2.3 |
| rear_tray.stl | 1 | 1.68 | 1.3 | 3.6 |
| shin_motor_mount_left/right | 2 | 1.26 each | 0.7 each | 2.5 |
| thigh_link_left/right | 2 | 0.70 each | 0.5 each | 5.3 |
| tie_rod.stl | 2 | 0.30 each | 0.0 | 0.0 |
| lipo_deck.stl | 1 | 0.46 | 0.0 | 0.0 |
| mid_shelf_a / mid_shelf_b | 2 | 0.55 each | <0.1 | <0.5 |
| shelf_keys.stl (both keys) | 1 | 0.17 | 0.0 | 0.0 |
| tray_bracket.stl | 2 | 0.36 each | 0.0 | 0.0 |

Whole set: **~24.7 h, support ~2.5 h (10.3 %%)**, 749.29 g solid-volume mass. The torso internal
support is now ~53.6 g (was 63.4 g in v5.0 and 73.9 g in v5), localised under the rear-hatch roof rim
and the two servo-pocket ceilings - both inside the hatch-reachable electronics bay.

New drop-in internals and their fasteners:

- mid_shelf_a + mid_shelf_b: 3 locating pins + 1x M3x8 CSK each, joined by the two bowtie keys in
  shelf_keys.stl; front edge lands on the printed corbels.
- lipo_deck: flat print, 2x M3x8 CSK into the corbels, 4 pillars (X 18..44, Y=+-24, top Z=-24.5).
- 	ray_bracket x2: foot M3x14 FHCS into the 4 roof cones (X=-30/-20, Y=+-40); tray M3x12 into the
  top bosses (X=-82/-42, Y=+-40).

See docs/V5_SUPPORT_FREE_TORSO.md for the geometry rationale and the remaining accepted support.
