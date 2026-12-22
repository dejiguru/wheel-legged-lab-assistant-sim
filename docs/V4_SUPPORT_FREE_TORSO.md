# v4 — Support-Free Torso Internals + Guition M2 Mount + Print Orientation Fixes

## 1. Why v3.7 torso printed with massive supports
The v3.7 torso kept its electronics bay as one hollow monocoque shell (printer upright).
Three flat horizontal plates inside it faced straight down into empty space, so the slicer had to grow tree support through the rear hatch to fill the whole bay:

| Feature | Height (Z) | Down-facing area |
|---|---|---|
| Mid-torso electronics shelf underside | 5.5 mm | **8,767 mm²** |
| Inner cavity roof ceiling (top of bay) | 61.0 mm | **~8,000 mm²** |
| 3S LiPo cradle deck underside | −24.5 mm | **~4,100 mm²** |
| Top-rear tray rails / neck deck undersides | 58–64 mm | ~1,500 mm² |
| Side-armour plate bottoms + servo pocket ceilings | misc | ~2,400 mm² |
| **Total** | | **≈ 27,800 mm² of unsupported horizontal ceiling** |

OrcaSlicer (P1S, PETG, 0.20 mm Standard, 15 % infill, tree supports from plate) on the upright v3.7 torso: **15 h 22 min / 330.9 g** (the part itself is ~249 g, so ≈ 80 g was support/brim).

Orientation was tested and rejected: side printing gave 20 h 15 min / 395 g; back-down and front-down were both worse.

## 2. v4 fix — vertical under-ribs turn ceilings into bridges
Every large horizontal plate now has thin **vertical ribs (1.8 mm = 2 perimeters)** hanging below it. Vertical walls print without support, and they cut the flat underside into cells of at most 20–22 mm, which the slicer prints as straight bridges (no support, no toolhead diving into the bay).

New helper modules in `robot_assembly.scad` (just above `torso()`):

- `rib_plates(x0, x1, y0, y1, z0, h, pitch, t)` — vertical rib grid (both X- and Y-normal plates).
- `mid_shelf_plan(h, z)` — shared perimeters of the mid shelf (front deck over the LiPo + ESP32 wing + bridge tab + UBEC wing, clipped by `rrect(109, 126, r=16)`). Used for the 3 mm deck **and** its under-ribs so they always line up.

| Feature | v4 geometry | Rib pitch / depth | Result |
|---|---|---|---|
| Mid electronics shelf | 3 mm deck at Z 5.5–8.5 (unchanged stations) + under-ribs | 20 mm / 6.0 mm | 8.8k mm² → ≤20 mm bridge cells |
| Cavity roof ceiling | vertical ribs hanging from Z 61, clipped to cavity (embedded 0.4 mm into shell wall) | 22 mm / 5.0 mm | 8.0k mm² → ≤22 mm bridge cells; roof stiffer |
| LiPo cradle deck | 2.5 mm deck at Z −24.5..−22 (unchanged) + under-ribs clipped to |Y| ≤ 42 | 20 mm / 5.0 mm | 4.1k mm² → ≤20 mm bridge cells, clear of hip-servo pockets |

Roof ribs are subtracted with the rear/top hatch volume and the 12 × 16 mm neck cable pass-through so the removable lid still drops in and the cable route stays open.

**Unchanged:** every component station and hole (MPU-6050 bosses, ESP32 standoffs, UBEC rails, 2× Mini560 cradles, XY-160D standoffs, LiPo deck/pillars/lips/straps, 6× lid bosses, servo pockets, tray bolts). No mounting point moved.

## 3. Guition `JC4880P443C` screen mount (head_front)
The v3.7 `head_front` had M2 bosses at the wrong pitch (Y ±38.9, Z +44/−52). They were replaced with 4× ribbed Ø6.4 × 6 mm bosses on the real module interface:

- Module `69.41 × 117.01 mm`, holes **4× Ø2.0 at module-centre Y = ±30.0 mm, Z = +50.0 / −58.0 mm** (`screen_mod_hole_y = 30`, `screen_mod_hole_dz = 54`, `screen_mod_hole_z = -4`).
- Through-holes Ø2.4 with 1 mm × 45° lead-in, standoff faces at `screen_mount_xf = 25.4` / `screen_mount_xr = 19.4`.
- 4× `M2 × 10` SHCS from the rear in `head_fasteners()`.
- `head_front.stl`: 132.0 cm³ → **111.18 g**, 6,058 tris (was 113.55 g / 5,626 tris), still exported visor-down.

## 4. Print orientation fixes baked into the STLs
- `thigh_link_left.stl` is now exported with `rotate([180, 0, 0])` so its 608ZZ bearing pocket faces **UP**, same as `thigh_link_right.stl`. No manual flip in the slicer.
- `torso.stl` stays upright (bottom floor on the bed) — the rib fix removes the need for internal support instead of relying on orientation.
- `torso_lid.stl`, `head_front.stl`, `head_back_cover.stl`, `shin_motor_mount_right.stl` keep their v3.7 pre-rotations.

## 5. Slicer settings for the v4 torso (Bambu P1S / PETG / 0.20 mm Standard)
- Supports: **Tree (auto), On build plate only**. The internal bay needs none; what remains is the exterior rear-rail/neck deck underneath.
- If you print supports everywhere, keep the same settings — the ribbed cells are bridged, so no support is generated inside them.
- 3 walls, 4 top/bottom, 15 % Gyroid, 20 mm bridge cells print clean in PETG at standard part-cooling.

## 6. Files changed
- `robot_assembly.scad`: `rib_plates()`, `mid_shelf_plan()`, v4 `torso()` shelf / roof / LiPo-deck ribs, `thigh_link_left` export rotation.
- `stl/torso.stl`, `stl/head_front.stl`, `stl/thigh_link_left.stl` re-exported; other STLs unchanged from v3.7.
- `C:\Users\Admin\Downloads\ROBOT_STL\` refreshed with the new STLs and `README.txt`.
- Backup of the pre-v4 state: `robot_assembly_v3.7_backup.scad`, `stl_v3.7_backup/`.
