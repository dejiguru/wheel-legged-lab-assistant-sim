# The stronger legs

![Old legs left, stronger legs right](leg_strength.png)

Left (grey): the old thigh and shin. Right (orange): the ones to print now. The two holes in each part were filled, because the shin was weak when pushed sideways. All mounting holes stayed the same.

| Part | Old | Now |
|---|---|---|
| Thigh, each | 31.0 cm3 | 35.1 cm3 |
| Shin with motor mount, each | 54.4 cm3 | 58.1 cm3 |

## Stress estimate for the shin

Safety means strength divided by stress. Below 1 it can break. "Force" is a push at the end of the shin, for LEO with 350 g cargo (2.37 kg).

| Push | Force | Old | Now |
|---|---|---|---|
| Sideways (thin direction) | 1x his weight | 2.8 | 3.7 |
| Sideways | 3x his weight | 0.9 | **1.2** |
| Sideways | 8x his weight (hard fall) | 0.3 | **0.5: can break** |
| Forward or back (wide direction) | 3x his weight | 3.7 | 3.8 |
| Forward or back | 8x his weight | 1.4 | 1.4 |

The shin is about a third stronger sideways, but a hard sideways fall on one leg can still break it. Hold him with a rope in the first tests.

This is a simple beam estimate (`python tools/shin_stress.py`) with a typical strength for printed PETG, not a full stress simulation. It does not cover sharp corners, screw clamping, the motor clamp ring or badly bonded layers. The thigh was not calculated. Nothing has been printed or tested yet.

## Files

- Single parts: `stl/thigh_link_left.stl`, `stl/thigh_link_right.stl`, `stl/shin_motor_mount_left.stl`, `stl/shin_motor_mount_right.stl`
- Ready-made plate: `print_plates/1_PETG_legs_and_lid.stl` (5 walls, 40 % infill, PETG)
- Design: `robot_assembly.scad`, modules `thigh_link` and `shin_motor_mount`
