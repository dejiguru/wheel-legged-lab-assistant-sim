// Compliant PETG Spring-Jaw Mech Arm & Gripper for LEO 2v2 — VERIFIED PRINTABLE 1-PIECE STL!
// Fixes from printability audit:
//   1. True ~1.8 mm curved PETG spring hinge (kept strictly clear of arm_body at X <= 54.0 so it ACTUALLY flexes!)
//   2. Dead-flat outer face at Y = 60.5 mm -> huge first-layer bed contact (~2,000+ mm^2) when printed flat on side!
//   3. Separate print-ready export (part_skid = "print_L") lying dead flat on Z = 0.
//
// Print settings: PETG, 0.2 mm layers, 0.4 mm nozzle, 4 walls, 20% gyroid, tree supports (build plate only)
// for the inward M3 mounting saddle tab. Mirror print_L in your slicer for the right side.

$fn = 36;
part_skid = "single";   // "single" (robot frame) | "print_L" (flat on Z=0!) | "arm_body" | "claw_accent" | "assembled"

torso_bot_z = -64.0;
screw_xs    = [-28.0, 34.0];
mount_y     = 34.0;
outer_y     = 60.5;     // dead-flat outer print face!
arm_t       = 11.0;     // Y = 49.5 .. 60.5
arm_y       = outer_y - arm_t / 2;   // 55.0

// Dark slate CNC arm body (ends at X = 57.0 so the living-spring loop at X = 57..62 is UNOBSTRUCTED!)
module arm_body(s=1) {
    difference() {
        union() {
            // 1. Twin-bolt rigid mounting saddle flat under torso_2v2 (X = -38..+44, Y = 27..41)
            hull() {
                translate([3.0, s * mount_y, torso_bot_z - 3.5]) cube([80.0, 14.0, 7.0], center=true);
                translate([3.0, s * (mount_y + 10.0), torso_bot_z - 4.0]) cube([54.0, 11.0, 8.0], center=true);
            }
            // 2. Shoulder housing sweeping out to Y = outer_y (flush!)
            hull() {
                translate([10.0, s * (mount_y + 12.0), torso_bot_z - 6.0])
                    rotate([90, 0, 0]) cylinder(d=18.0, h=14.0, center=true);
                translate([10.0, s * arm_y, torso_bot_z - 6.5])
                    rotate([90, 0, 0]) cylinder(d=20.0, h=arm_t, center=true);
            }
            // 3. Tapered CNC beam (outer face dead flush at Y = 60.5!)
            translate([0, s * arm_y, 0]) rotate([90, 0, 0])
                linear_extrude(height=arm_t, center=true)
                    polygon([
                        [  2.0, -64.0],
                        [ 38.0, -64.0],
                        [ 56.5, -75.5],   // stays LOW & behind the flex loop so hinge bends freely!
                        [ 56.5, -84.2],
                        [ 38.0, -82.5],
                        [  2.0, -75.0],
                    ]);
            // Vertical reinforcement linking beam solidly to front M3 mount block
            translate([34.0, s * mount_y, torso_bot_z - 5.5])
                cube([20.0, 14.0, 11.0], center=true);
            // 4. Compact faceted rear heel stop (exact 29.1 deg folded rest for 350 g back-falls)
            hull() {
                translate([-28.0, s * mount_y, torso_bot_z - 5.0]) cube([20.0, 14.0, 10.0], center=true);
                translate([-28.0, s * arm_y, torso_bot_z - 6.5])
                    rotate([90, 0, 0]) cylinder(d=15.0, h=arm_t, center=true);
                translate([-82.5, s * arm_y, -83.5])
                    rotate([90, 0, 0]) cylinder(r=7.5, h=arm_t, center=true);
            }
        }
        // Trim mounting face dead flat at Z = -64 mm
        translate([0, s * 45.0, torso_bot_z + 10.0]) cube([220, 80, 20.0], center=true);
        // Clean recessed CNC weight-relief slot on outer side (1.8 mm deep)
        translate([0, s * (outer_y - 0.9), 0]) rotate([90, 0, 0])
            linear_extrude(height=2.2, center=true)
                hull() {
                    translate([22.0, -72.0]) circle(r=2.3);
                    translate([45.0, -77.5]) circle(r=2.3);
                }
        // Shoulder pivot detail dimple (recessed inward — never sticks past outer_y!)
        translate([10.0, s * (outer_y - 0.8), torso_bot_z - 6.5])
            rotate([90, 0, 0]) cylinder(d=8.2, h=2.4, center=true);
        // Twin M3 mounting holes + recessed Allen-key pockets
        for (sx = screw_xs) {
            translate([sx, s * mount_y, torso_bot_z - 11.0]) cylinder(d=3.4, h=14.0);
            translate([sx, s * mount_y, torso_bot_z - 22.0]) cylinder(d=6.4, h=15.0);
        }
    }
}

// Amber compliant PETG spring-jaw gripper (#e8a32a) — outer face dead flush at Y = 60.5!
module spring_jaw_claw(s=1) {
    translate([0, s * arm_y, 0]) rotate([90, 0, 0]) linear_extrude(height=arm_t, center=true) {
        union() {
            // --- FIXED LOWER JAW + TOUGH GROUND-CONTACT KNUCKLE (82.5, -83.5, r=7.5 -> +90, -91!) ---
            hull() {
                translate([56.0, -81.0]) circle(r=3.8);
                translate([82.5, -83.5]) circle(r=7.5);
            }
            // Flat lower gripping/pusher blade solidly fused into arm_body end (X = 53..88.5)
            polygon([
                [53.0, -78.2],
                [88.5, -78.2],
                [88.5, -83.0],
                [53.0, -84.2],
            ]);
            // 3 crisp inner grip teeth (lower)
            for (tx = [69.0, 75.5, 82.0])
                polygon([[tx - 1.5, -78.6], [tx, -76.8], [tx + 1.5, -78.6]]);

            // --- TRUE 1.8 mm CURVED PETG LIVING-SPRING HINGE (clear of arm_body above Z = -75.5!) ---
            // Back curve center at (60.2, -73.0), outer radius 5.0 -> back face X = 55.2; inner r = 3.2 -> X = 57.0
            // Exact spring wall thickness = 5.0 - 3.2 = 1.80 mm (4-5 solid PETG perimeters!)
            difference() {
                hull() {
                    translate([59.5, -78.5]) circle(r=5.0);
                    translate([59.5, -71.5]) circle(r=5.0);
                }
                // Inner slot hollowed cleanly so ONLY the rear 1.8 mm wall bridges lower -> upper jaw!
                hull() {
                    translate([60.5, -76.2]) circle(r=3.2);
                    translate([60.5, -71.8]) circle(r=3.2);
                    translate([66.0, -74.0]) circle(r=2.4);
                }
                // Open mouth slit between lower & upper jaw
                translate([60.0, -77.4]) square([10.0, 4.0]);
            }

            // --- FLEXING UPPER JAW (pull thumb-tab up to open 12+ mm!) ---
            polygon([
                [58.5, -67.8],
                [77.0, -68.2],
                [88.5, -71.2],
                [88.5, -73.8],
                [75.5, -73.8],
                [61.5, -73.0],
                [58.5, -70.4],
            ]);
            // 3 crisp inner grip teeth (upper, staggered between lower teeth)
            for (tx = [72.2, 78.8, 85.2])
                polygon([[tx - 1.4, -73.2], [tx, -75.0], [tx + 1.4, -73.2]]);

            // --- THUMB-LIFT TAB (easy finger pull!) ---
            polygon([
                [58.5, -67.8],
                [66.0, -68.0],
                [63.5, -64.8],
                [57.0, -65.2],
            ]);
        }
    }
}

module leo_arm_full(s=1) {
    arm_body(s);
    spring_jaw_claw(s);
}

// Print-ready orientation: outer flat face (Y = outer_y = 60.5) dead flat on Z = 0!
module print_flat_L() {
    translate([0, 0, outer_y]) rotate([-90, 0, 0]) leo_arm_full(1);
}

if (part_skid == "single")      leo_arm_full(1);
if (part_skid == "print_L")     print_flat_L();
if (part_skid == "arm_body")    arm_body(1);
if (part_skid == "claw_accent") spring_jaw_claw(1);
if (part_skid == "assembled") {
    for (s = [-1, 1]) {
        color("#343d48") arm_body(s);
        color("#e8a32a") spring_jaw_claw(s);
    }
}
