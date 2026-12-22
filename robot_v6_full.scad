// Whole robot with the v6 torso and head v2. Open in OpenSCAD and press F5.
include <head_v2.scad>
part = "none";
show_electronics = false;
full_assembly();
translate([hip_x, 0, hip_z + 36]) v6_parts();

translate([hip_x + 20, 0, hip_z + 36 + 76]) rotate([0, head_tilt_deg, 0]) translate([8, 0, 79]) head_parts();
