// Open this in OpenSCAD to look around the v6 torso (F5 = preview).
include <torso_v6.scad>
part = "none";
show_parts = true;   // real-size servos, battery and boards
show_lid   = false;

torso();
if (show_parts) { v6_parts(); torso_fasteners(); }
if (show_lid) torso_lid();
