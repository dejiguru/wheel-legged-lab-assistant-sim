// ============================================================================
// Assembled STL Preview — Imports All 10 Exported Printable STLs from stl/
// Set exploded = true; to separate every printable part into an exploded view.
// ============================================================================
exploded = false;

crouch_deg     = 36;
head_tilt_deg  = -10;

wheel_d        = 67.0;
wheel_w        = 28.0;
thigh_len      = 105.0;
shin_len       = 115.0;
crank_r        = 22.0;
crank_delta    = 0.0;
tie_anchor_x   = 34.0;
tie_anchor_z   = -23.9;
tie_len        = 115.7;

torso_w        = 130.0;
torso_h        = 128.0;
head_h         = 138.0;

thigh_y        = torso_w/2 + 16;    // 81.0
tie_y          = torso_w/2 + 25.5;  // 90.5
shin_y         = torso_w/2 + 34.5;  // 99.5
wheel_y        = torso_w/2 + 55;    // 120.0

function fourbar_shin(c) =
    let (
        K     = [-thigh_len * sin(c), -thigh_len * cos(c)],
        T     = [tie_anchor_x, tie_anchor_z],
        v     = T - K,
        d     = norm(v),
        a     = (crank_r*crank_r - tie_len*tie_len + d*d) / (2*d),
        h     = sqrt(max(0, crank_r*crank_r - a*a)),
        B     = [K[0] + (a/d)*v[0] + (h/d)*v[1],
                 K[1] + (a/d)*v[1] - (h/d)*v[0]],
        vec   = B - K,
        beta  = atan2(vec[0], -vec[1])
    ) beta - crank_delta;

shin_deg = fourbar_shin(crouch_deg);
axle_x   = 0.0;
axle_z   = wheel_d / 2;
knee_x   = -shin_len * sin(shin_deg);
knee_z   = axle_z + shin_len * cos(shin_deg);
hip_x    = knee_x + thigh_len * sin(crouch_deg);
hip_z    = knee_z + thigh_len * cos(crouch_deg);

torso_cz = hip_z + 36;
neck_z   = torso_cz + torso_h/2 + 12;

ex = exploded ? 1 : 0;

// 1. Torso + Removable M3 Access Lid
translate([hip_x, 0, torso_cz]) {
    color("#38424D") import("stl/torso.stl");
    translate([-ex * 65, 0, ex * 15])
        color("#262D35") import("stl/torso_lid.stl");
}

// 2. Portrait Head (head_front + head_back_cover)
translate([hip_x + 20, 0, neck_z + ex * 45]) {
    rotate([0, head_tilt_deg, 0])
        translate([8, 0, head_h/2 + 12]) {
            translate([ex * 25, 0, 0])
                color("#4A5664") import("stl/head_front.stl");
            translate([-ex * 55, 0, 0])
                color("#2E86AB") import("stl/head_back_cover.stl");
        }
}

// 3. Rear Cargo Tray
translate([hip_x - 59 - ex * 25, 0, torso_cz + torso_h/2 + 14 + ex * 55])
    color("#262D35") import("stl/rear_tray.stl");

// 4. Left (+Y) & Right (-Y) Legs + Reference Wheels
for (side = [-1, 1]) {
    ey = ex * side * 22;

    translate([hip_x, side * thigh_y + ey, hip_z])
        rotate([90, 90 + crouch_deg, 0])
            color("#A8B2BD") import(side > 0 ? "stl/thigh_link_left.stl" : "stl/thigh_link_right.stl");

    upper_x = hip_x + tie_anchor_x;
    upper_z = hip_z + tie_anchor_z;
    lower_x = knee_x + crank_r * sin(shin_deg + crank_delta);
    lower_z = knee_z - crank_r * cos(shin_deg + crank_delta);
    tie_ang = atan2(-(lower_z - upper_z), lower_x - upper_x);

    translate([upper_x, side * tie_y + ey * 1.8, upper_z])
        rotate([90, tie_ang, 0])
            color("#2E86AB") import("stl/tie_rod.stl");

    translate([knee_x, side * shin_y + ey * 2.6, knee_z])
        rotate([90, 90 - shin_deg, 0])
            color("#38424D") import(side > 0 ? "stl/shin_motor_mount_left.stl" : "stl/shin_motor_mount_right.stl");

    // Wheel reference
    translate([axle_x, side * wheel_y + ey * 3.4, axle_z])
        rotate([90, 0, 0]) {
            color("#181A1D") cylinder(d=wheel_d, h=wheel_w, center=true, $fn=32);
            color("#2E86AB") cylinder(d=wheel_d*0.58, h=wheel_w+1, center=true, $fn=24);
        }
}
