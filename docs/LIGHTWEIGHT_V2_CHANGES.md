# v2 Lightweight-Strong CAD Revision + v3 Mounting-Hole Fix + v3.1 Hardware Audit

**Current CAD:** [`robot_assembly.scad`](file:///C:/Users/Admin/.gemini/antigravity/scratch/wheel_legged_lab_assistant/robot_assembly.scad)  *(naming note: the user's third CAD revision is the lightweight file internally labelled v2; the current file is that same lightweight geometry with the mounting-hole fix added, and the pre-fix snapshot is kept as `robot_assembly_v3_backup.scad`)*  
**Original preserved:** [`robot_assembly_v1_backup.scad`](file:///C:/Users/Admin/.gemini/antigravity/scratch/wheel_legged_lab_assistant/robot_assembly_v1_backup.scad) (byte-identical to v1)  
**Pre-fix v3 snapshot preserved:** [`robot_assembly_v3_backup.scad`](file:///C:/Users/Admin/.gemini/antigravity/scratch/wheel_legged_lab_assistant/robot_assembly_v3_backup.scad) + [`stl_v3_backup/`](file:///C:/Users/Admin/.gemini/antigravity/scratch/wheel_legged_lab_assistant/stl_v3_backup/) (blocked-hole bug, kept for rollback)  
**Original v1 STLs preserved:** [`stl_v1_backup/`](file:///C:/Users/Admin/.gemini/antigravity/scratch/wheel_legged_lab_assistant/stl_v1_backup/)  
**Current STLs exported:** [`stl/`](file:///C:/Users/Admin/.gemini/antigravity/scratch/wheel_legged_lab_assistant/stl/) — all 10 STLs re-exported from the fixed CAD with OpenSCAD 2021.01

## 1. What changed in `robot_assembly.scad`

### Torso (`torso()`, `torso_lid()`)
- Added shared `torso_cavity()` and extended `chamfer_body()` with `taper_top` so the inner cavity follows the outer hull slope: **uniform ~3 mm shell** (was effective ~6 mm at mid, 7 mm top roof, 3.3 mm bottom).
- Added **4 mm triangular gusset webs** under both rear tray rails, tying the cantilevered rails into the torso rear wall.
- Added **8 mm thread-depth bolt bosses** at all four tray-rail bolts:
  - `X=-82` pads under rear rails (was only 4 mm thread engagement).
  - `X=-42` pads on top of front rails (also closes the 4 mm gap to the tray underside).
- Reduced side cooling louvers from `30 × 18 mm` to `26 × 9 mm` so the 3 mm wall keeps ~7 mm pillars between slots.
- Extended the U-shaped mid-torso shelf into the new cavity walls (`rrect(110, 127)`, wings to `|Y|=63.5`) so it remains anchored.
- Re-sized rear lid-boss anchor webs per row to embed into the new side wall; extended top-rear lid-boss anchor up to `Z=62.0` to fuse into the 3 mm roof.
- `torso_lid()` now uses the same `torso_cavity()`; added:
  - Two horizontal **2.8 mm thick rear-panel ribs** at `Z=-20` and `Z=+8` (84 mm long, ~6 mm deep).
  - One longitudinal rib under the top-rear deck (`Z=54..61`, 44 mm long).
  - Two **d=12 mm clamp bosses** under the top-rear M3 screws (`Z=57..61`) restoring the 4 mm screw shoulder on the 3 mm deck.

### Head (`head_visor()`, `head_front()`, `head_back_cover()`)
- **4 mm visor bezel** (was 6 mm); front face is now `X=+44.0` (was `+45.0`).
- Outer front slab aligned to meet rear slab at `X=-14` (front slab `x=-14..41`), eliminating the thin transition wedge.
- Cavity enlarged to a **uniform 3 mm shell** (`head_shell=3.0`): front top/bottom walls ~3 mm (were 9/7 mm), rear walls ~3 mm (were 4–5.6 mm).
- Speaker cavity floor variable updated to match the new 3 mm chin (`speaker_floor_z ≈ -64.0`).
- Added two **horizontal 2.8 mm ribs** on the inner rear wall of `head_back_cover()` at `Z=+12` and `Z=-8` (76 mm long, 5.5 mm deep, clear of the USB-C slot).

### Rear tray (`rear_tray()`)
- Floor reduced from **5 mm solid to 3 mm** (recessed cargo floor at `Z=-7`, outer underside at `Z=-10`).
- Added **top-side internal floor stiffening ribs** (raised to `3.0 mm` tall in v3.1, `Z=-7.0..-4.0`, so the M3 tray bolt heads top out at `Z=-4.5`, 0.5 mm below the cargo plane):
  - 3 longitudinal ribs at `Y=-20, 0, +20` (`94 × 3.0 × 3.0 mm`).
  - 3 cross ribs at `X=-23, -3, +17` (`3.0 × 129 × 3.0 mm`).
- Cargo-bed recess margin increased from 12 mm to 15 mm, thickening the top rim from ~0.4 mm to ~1.9 mm.
- Added local reinforcement pads after the recess cut:
  - `d=11 × 1.5 mm` raised bolt bosses around all 4 M3 counterbores (pads top at `Z=-5.5`; counterbore seat at `Z=-7.5` leaves a **2.5 mm** floor shoulder under each screw head).
  - `12 × 8 × 2 mm` pads above the two underside alignment pockets (roof thickness `2.75 mm` over the `Z=-7.75` pocket ceiling).

### Legs
- `shin_motor_mount()`: motor collar OD reduced from `49.0 mm` to `47.0 mm` (clamp wall 5.7 → 4.7 mm).
- `thigh_link()`: truss-lightened geometry; v3.1 audit fixes — `Ø13 mm` clearance bore through the inboard knee wall for the 5 mm inner-race sleeve (C1) and hip hub centre bore opened to `Ø7.6 mm` for the servo spline / horn centre screw (M1). v3.2 (C2): knee end narrowed from 26 mm to 22 mm (`tapered_link w2 = link_w - 4`) so the tie-rod lower-pivot `M4` nyloc clears the thigh edge at the full 70° crouch (`+1.32 mm`, was `−0.68 mm`). `tie_rod()` unchanged (buckling-critical).

## 1a. v3 Mounting-Hole Fix (what was missing and why)

Two real bugs left hardware mounting points absent from the printed parts:

1. **Rear tray bolt holes (4× M3) were plugged.** In v2, the tray shell (with through-holes) was cut first, then the stiffening ribs and bolt pads were added as **solid positive geometry afterwards**. The cross ribs at `X=-23` and `X=+17` ran straight through all four bolt centers, leaving solid plastic at `Z=-7.0..-5.3` inside every `Ø3.4` hole and filling the counterbores.
   - **Fix:** `rear_tray()` now builds `union(shell-with-recess, ribs, pads)` first and performs a **final drilling pass** for all 4× `Ø3.4` through-holes and `Ø6.2` counterbores (`Z=-7.5..-4.5`) afterwards. STL ray probes confirm all four bolt centers are fully open through the tray and each counterbore seats at `Z=-7.5` with a 2.5 mm shoulder.
2. **Motor mounting holes were missing on `shin_motor_mount_left/right`.** The old `Ø37.6 mm` gearbox bore (radius 18.8 mm) completely swallowed the old `Ø31 mm` PCD arc slots (radius 15.5 mm, outer edge 17.2 mm), and the two 90° arcs did not even match the JGB37-520's six equally spaced (60°) tapped holes. The motor had no usable M3 face-bolt pattern.
   - **Fix:** replaced the arcs with the **real JGB37-520 pattern**, verified against the Open Impulse / `ink.parts` supplier drawing: 6× `Ø3.4` through-holes on a `Ø31 mm` PCD **centered on the gearbox** `(108, 0)` at **30°, 90°, 150°, 210°, 270°, 330°** (i.e. ±30°/±90°/±150° from the gearbox→shaft direction, since the output shaft is offset `+7 mm` along `+X`), with `Ø6.2` SHCS head relief counterbores on the wheel face (`Z=-5..-2.5`, 2.5 mm deep, 3.5 mm plate under each head; the 3 mm head sits 0.5 mm proud into the 1.5 mm wheel gap). The output-boss clearance was tightened from `Ø13.0` to `Ø12.4 mm` at `(115, 0)`, leaving a `0.77 mm` printable web to the 30°/330° counterbores.
   - **Hardware:** 6× `M3 × 6 mm` SHCS per shin (12 total) pass from the wheel face through the 3.5 mm plate under the head into the gearbox face's tapped M3 holes (≈2.5 mm engagement). The `ink.parts` record lists ≈3 mm tapped depth (the supplier drawing does not state depth), so **do not use M3 × 10 mm here** — check the actual motor's tapped depth and only use `M3 × 8 mm` if it is confirmed ≥4.5 mm. The pinch clamp is now `M3 × 20` (v3.1, H3) so it passes fully through the hex nut.
   - STL ray probes confirm all 6 holes per side are open and each has its counterbore.

## 2. Measured printed mass (STL volume × 0.8423 g/cm³ effective density)

| Part | v1 (g) | current (g) | Change vs v1 |
|---|---:|---:|---:|
| `torso.stl` | 359.2 | 249.3 | −109.9 |
| `torso_lid.stl` | 72.1 | 39.7 | −32.4 |
| `head_front.stl` | 197.8 | 113.6 | −84.2 |
| `head_back_cover.stl` | 61.6 | 46.7 | −14.9 |
| `rear_tray.stl` | 83.6 | 77.8 | −5.8 |
| `shin_motor_mount_left/right.stl` (×2) | 99.2 | 91.6 (45.8 each) | −7.6 |
| `thigh_link_left/right.stl` (×2) | 56.0 | 52.2 (26.1 each) | −3.8 |
| `tie_rod.stl` (×2) | 20.4 | 20.4 (10.2 each) | 0.0 |
| **Total printed** | **949.9 g** | **691.4 g** | **−258.5 g (−27.2%)** |

**Estimated assembled mass:** empty `~2.07 kg → ~1.81 kg`; with `350 g` cargo `~2.42 kg → ~2.16 kg` (~20% lower gravity torque demand). Exact v3.4 STL volumes at 0.8423 g/cm³: torso `249.349`, torso_lid `39.684`, head_front `113.640`, head_back_cover `46.659`, rear_tray `77.781`, shins `45.815 × 2`, thighs `26.106 × 2`, tie rods `10.224 × 2` = `691.403 g`.

## 3. Files / notes
- All 10 STLs in `stl/` were re-exported from the fixed `robot_assembly.scad` (10 unique meshes / 11 printed parts, since `tie_rod.stl` is used twice). The old `robot_full_assembled.stl` preview was removed from `stl/` (preserved in `stl_v1_backup/`) since it was a v1-only preview mesh.
- **Head rear-cover fasteners made visible/accessible:** `full_assembly()` now renders `head_front()` + `head_back_cover()` instead of the solid unsplit `head_visor()` (which buried the 4 rear-cover bolts inside solid plastic). The rear-cover counterbore roof moved from `X=-27` to `X=-30.5` (3.5 mm deep from the `X=-34` rear face) and the 4 bolts changed from `M3 × 14` to `M3 × 16` SHCS, so each head sits `0.5 mm` below the rear face (was 4 mm deep) while keeping `5.5 mm` thread engagement in the `head_front` pilot bores. `head_back_cover.stl` was re-exported (`46.66 g`, +0.27 g); STL probe confirms all 4 through-holes are open and each counterbore roof sits at `X=-30.5`.
- The pre-fix CAD and STLs are kept in `robot_assembly_v3_backup.scad` and `stl_v3_backup/` for rollback/comparison; the v3.1 snapshot (before the C2 thigh taper) is kept in `robot_assembly_v3.1_backup.scad` and `stl_v3.1_backup/`; the v3.2 snapshot (before the v3.3 chin-grille / brow-ToF wire fixes) is kept in `robot_assembly_v3.2_backup.scad` and `stl_v3.2_backup/`; the v3.3 snapshot (before the full-width brow ToF wire trench) is kept in `robot_assembly_v3.3_backup.scad` and `stl_v3.3_backup/`.
- **v3.1 hardware-audit changes** (see `docs/HARDWARE_AUDIT_FIXES.md`): `torso.stl` ear-relief pocket + `Ø13`/`Ø7.6` thigh bores + `head_front.stl` brow bosses/floor + `torso_lid.stl` deeper top-rear counterbore + `rear_tray.stl` 3 mm ribs were re-exported into `stl/` and ray-probed. Mass changes: torso `−1.31 g`, torso_lid `−0.06 g`, head_front `+0.70 g`, rear_tray `+1.96 g`, thighs `−0.46 g` each (`+0.37 g` net vs. 693.64 g).
- **v3.2 deep-crouch clearance (C2):** `thigh_link()` knee-end width `26 → 22 mm` (`link_w - 4`) so the tie-rod lower-pivot `M4` nyloc (`|Y| = 81.1..86.3`) no longer rubs the thigh link above ~68.7° crouch; clearance is `+5.27 mm` at 62°, `+2.32 mm` at 68° and `+1.32 mm` at 70° (knee-boss-limited `+0.96 mm`). Re-exported `thigh_link_left/right.stl` (`26.106 g` each, `−1.401 g` each).
- **v3.2 tray rib fix (M5):** vertical tray ribs moved from `X = -23/-3/17` to `-33/-3/27` so they no longer run over the 4× M3 bolt columns (`X = -23/+17, Y = ±40`); the `Ø6.2` counterbores now open cleanly from the top to the `Z = -7.5` seat. Re-exported `rear_tray.stl` (`77.781 g`, `+0.238 g`).
- **v3.3 chin grille + brow ToF wire-path fixes (C3/C4):** the 5 chin grille slots were shortened from 14 to 12 mm and shifted forward to `X = 7..19` (centre 13) so their rear edge clears the neck tongue root (`X ≤ 5.59` at the chin underside) by `1.41 mm` (`0.81 mm` at the cavity floor); every slot is now fully open through the 3 mm chin floor and still inside the 20 × 30 speaker face (`X = 1..21`, 6 mm rear / 2 mm front margin). The speaker (`speaker_x = 11`) and its 4 corner posts are unchanged. Two 3 × 5 mm wire slots were added at the rear edge of the brow ToF pod floor (`X = 11.5..14.5`, `Y = ±(8..13)`, `Z = 55..59`) so the GY-530 harness can drop into the head cavity, 1.1 mm clear of the `Ø6.8` bosses. Re-exported `head_front.stl` (`113.686 → 113.760 g`, `+0.074 g`).
- **v3.4 brow ToF wire trench (C4 revision):** the v3.3 slots (`3 × 5 mm` at `X = 11.5..14.5`, `Y = ±(8..13)`) sat at the rear corners behind the PCB edge and were too narrow for a 4–6 pin plug. Replaced by **one full-width through-trench** along the rear of the pod floor: `X = 11.5..15.1`, `Y = −12..+12`, `Z = 55..59`, `rrect(3.6, 24.0, 4.0, r=1.3)` at `[13.3, 0, 57.0]` (`0.5 mm` clear of the `Ø6.8` bosses at `X ≥ 15.6`). It lies `1.45 mm` under the PCB rear edge (`X = 13.65`) and `2.15 mm` behind it, so the GY-530 harness drops straight into the head cavity from either Y-end header at any point along the board. Re-exported `head_front.stl` (`113.760 → 113.640 g`, `−0.120 g`).
- Updated print settings, fit table and per-part weights are in [`docs/BAMBU_A1_PRINT_GUIDE.md`](file:///C:/Users/Admin/.gemini/antigravity/scratch/wheel_legged_lab_assistant/docs/BAMBU_A1_PRINT_GUIDE.md) §5–§7.
- Balance gains/NN weights were trained on the heavier v1 mass properties; recompute mass/CG/inertia and retrain before using the 333 RPM controller on the current robot.

## 4. Realistic fastener preview (`full_assembly()` only)
- Replaced the old placeholder joint pins with modeled hardware: `shcs()` (ISO 4762 socket head + hex recess), `hex_bolt()` (ISO 4014), `washer()`, `hex_nut()`, `nyloc_nut()` (blue nylon collar), `spacer_ring()`, `shaft_coupling_ref()`, and `bolt_joint()`.
- Preview hardware added:
  - **Torso:** 4× M3 × 12 rear-hatch SHCS, 2× M3 × 10 top-rear SHCS (recessed 1.5 mm below the Z = 64 deck), 8× M3 × 16 servo-ear SHCS through the side armor (7.0 mm thread; armor has a |Y| = 68..71 ear-relief pocket).
  - **Neck:** M4 × 45 hex bolt + 2 washers + nyloc nut (36 mm stack).
  - **Head:** 4× M3 × 16 rear helmet-cover SHCS (counterbore roof at `X = -30.5`; heads recessed only `0.5 mm` from the rear face so they are visible/accessible from behind; `5.5 mm` engagement in `head_front` pilot bores).
  - **Rear tray:** 4× M3 × 12 SHCS seated in the counterbores; stiffening ribs are now 3 mm tall (Z = -7.0..-4.0) so the heads (top Z = -4.5) sit 0.5 mm below the cargo plane.
  - **Legs:** 4× M3 × 14 servo-horn SHCS per side seated on the hip hub outer face (|Y| = 87; horn sits in the 71..75 mm gap), M8 × 45 knee bolt + 5 mm inner-race sleeve (through the Ø13 mm thigh wall bore) + 7.5 mm spacer ring + washers + nyloc, upper tie-rod M4 × 20 bolt + 0.5 mm shim, lower tie-rod M4 × 25 bolt + 1.0 mm washer.
  - **Shin/motor:** 6× M3 × 6 SHCS per side seated in the motor-mount counterbores (heads clear the wheel by 1.0 mm), M3 × 20 pinch-clamp SHCS + hex nut (through the nut, 3 mm proud), and a metal hex shaft coupling.
- These modules are called only from `full_assembly()` (`part="assembly"`); exporting any individual part via `part="..."` is unchanged, so the 10 STLs in `stl/` and their masses are unaffected.
