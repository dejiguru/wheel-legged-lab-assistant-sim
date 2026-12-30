LEO 2v2 — Print Plates (256 x 256 mm bed, Bambu-safe front-left corner free)
==========================================================================

ALL THREE PLATES: DO NOT ROTATE. Print in PETG.
  Layer height : 0.20 mm
  Walls        : 4 perimeters (0.4 mm nozzle)
  Infill       : 15% gyroid (20% on Plate 1 for legs; 15% or 20% on Plate 2)
  Supports     : Tree / organic (auto), BUILD PLATE ONLY, don't support bridges
                 (overhang threshold 30 deg from horizontal = 60 deg from vertical)
  Total (P1 20% + P2 15% + P3 no sup): ~757 g (91.4 g support), ~34h 28m
        (P2 at 20% infill adds +7 g and +42 min -> ~764 g, ~35h 10m)

Plate 1: 1_PETG_2v2_legs_and_lid.stl (legs, bezel, tie rods, knee spacers)
  PrusaSlicer (4w, 20%, tree/build-plate-only): 189 g (6.2 g support), 8h 17m
  - shin_2v2_left, shin_2v2_right
  - thigh_2v2_left, thigh_2v2_right
  - 2x tie_rod_2v2, knee_spacers_ALL_4
  - screen_bezel_2v2

Plate 2: 2_PETG_2v2_torso_arms_tray.stl (main body, spring-claw arms, rear tray)
  PrusaSlicer (4w, 15%, tree/build-plate-only): 524 g (85.2 g support), 24h 28m
  (4w, 20% gyroid: 531 g, 85.2 g support, 25h 09m; arm alone: 38 g, 1.4 g sup, 1h 46m)
  - torso_2v2 (rear face flat on bed — includes fixed TTP223 slide-in pocket + hex mark)
  - rear_tray_2v2 (backplate flat on bed, shelf UP)
  - arm_claw_PRINT_L (left compliant spring-claw arm, flat on Z=0)
  - arm_claw_PRINT_L mirrored (right compliant spring-claw arm, flat on Z=0)
  Tip: after printing torso_2v2, snap out the two small servo-hole print ribs.

Plate 3: 3_PETG_2v2_lid.stl (rear hatch lid — quick standalone print, NO supports!)
  PrusaSlicer (4w, 15%, NO support): 44 g (0.0 g support), 1h 44m
  - torso_lid_2v2 (outer flat face on bed)
