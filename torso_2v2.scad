// ============================================================================
// LEO "2v2" - Compact Headless / No-Neck Landscape-Screen Torso
// ----------------------------------------------------------------------------
// Micro-Wheeled-Leg-inspired compact pod using ALL existing v7 electronics
// and ALL existing v7/v3 legs & wheels (zero leg redesign required!).
//
// Files created (v7 files remain completely untouched as backup):
//   - torso_2v2.scad
//   - stl_2v2/torso_2v2.stl         (prints REAR-FACE-DOWN or FRONT-CHIN-DOWN)
//   - stl_2v2/screen_bezel_2v2.stl  (prints FACE-DOWN, zero supports)
//   - stl_2v2/torso_lid_2v2.stl     (prints REAR-FACE-DOWN, zero supports)
//   - stl_2v2/rear_tray_2v2.stl     (prints BACKPLATE-DOWN, zero supports)
//
// Usage:
//   Preview assembled (default):  openscad torso_2v2.scad
//   Export STL:  openscad -o stl_2v2/torso_2v2.stl -D 'part_2v2="torso"' torso_2v2.scad
//   (part_2v2: "assembled" | "cutaway" | "torso" | "bezel" | "lid" | "tray" | "plate")
// ============================================================================

include <robot_assembly.scad>

// Suppress robot_assembly.scad default top-level render
part = "none";
show_electronics = false;

// --- 2v2 SELECTOR ---
part_2v2 = "assembled";   // assembled | cutaway | torso | bezel | lid | tray | plate
show_legs = true;         // show existing v7/v3 legs & wheels in assembled mode
show_2v2_elec = true;     // show internal electronics boxes in assembled/cutaway mode

// --- 2v2 KEY PARAMETERS (matching v7 leg/hip compatibility!) ---
// Torso outer footprint: X = -56..+56 (112 deep, SAME as v7),
//                        Y = -65..+65 (130 wide, SAME as v7; servo armour to |Y|=74),
//                        Z = -64..+66 (130 tall, ~2 mm over v7 bare torso, ~140 mm shorter than v7+head!)
v2_rear_x   = -56.0;
v2_front_x  =  56.0;
v2_bot_z    = -64.0;
v2_top_z    =  66.0;
v2_wall     =   3.0;     // >= 3.0 mm structural walls

// Hip servo & leg compatibility (EXACT match with torso_v7 / torso_v6)
sv_hole     = 24.0;      // half of 48 mm ear hole spacing
sv_shift    = 10.0;      // case centre 10 mm ahead of hip axis (spline at X=0)
sv_seat     = 60.0;      // |Y| of inner wall face servo ears pull against
sv_bottom   = sv_seat - 31.6;  // 28.4 mm
sv_z        = -36.0;     // hip pivot Z in torso-local coords (matches torso_v6/v7)

// Front tilted landscape screen plane (12 deg angled upward for floor-height eye contact)
scr_tilt    = 12.0;      // degrees backward tilt (normal points +12 deg UP)
scr_cx      = 47.0;      // center X of screen front glass plane
scr_cz      = 22.0;      // center Z of screen front glass plane

// Guition JC4880P443C-I-W-Y rotated to LANDSCAPE (wide horizontal, 800x480)
ls_pcb_w    = 117.01;    // Y (wide)
ls_pcb_h    =  69.41;    // Z (tall)
ls_pcb_t    =  13.80;    // depth behind front glass
ls_act_w    =  93.60;    // active viewing width (Y)
ls_act_h    =  56.16;    // active viewing height (Z)
ls_hole_w   = 108.0;     // 4x M2 mounting holes Y spacing
ls_hole_h   =  60.0;     // 4x M2 mounting holes Z spacing
ls_cam_yl   =  54.6;     // OV02C10 camera in glass on side edge of landscape JC4880P443C_I_W_Y (head_v2.scad:13)
ls_cam_zl   =   0.0;

// Bezel outer envelope in screen-local coords (+X_l outward normal, +Z_l up along bezel)
bz_w        = 124.0;     // Y width (slimmer: sits FLUSH inside shoulder chamfer with ZERO overhang!)
bz_zl_bot   = -43.5;     // joins vertical chin FLUSH (eliminates 0.46 mm overhang!)
bz_zl_top   =  42.5;     // sleek symmetric slim top edge
bz_t_front  =   2.6;     // slimmer low-profile front rim (was 3.6 mm)
bz_t_back   =  10.0;     // rear skirt capturing PCB
bz_scr_pts  = [[-55, -38], [55, -38], [-55, 38], [55, 38]];  // 4x M3 bezel screws (Y, Z_l)

// Rear lid M3 screws (Y, Z) + top-rear M3 screws (X, Y)
lid_rear_scr = [[-46, -42], [46, -42], [-46, 38], [46, 38]];
lid_top_scr  = [[-16, -24], [-16, 24]];

// Floor ToF VL53L0X chamfer (exact v7 geometry)
fs_tilt_2v2 = atan(9/8);
fs_seat_2v2 = 5.2;

// Touch pad (GPIO 30 TTP223 15 x 11 x 1.6 mm on top roof)
touch_x_2v2 = 16.0;

// --- v6-STYLE PRINT-READY HELPERS (ramped toward -X = rear bed for ZERO internal support!) ---
// Round post on a floor/shelf with a 45-degree ramp toward -X (the print bed!)
module v2_post(x, y, z0, h, d) {
    hull() {
        translate([x, y, z0]) cylinder(d=d, h=h);
        translate([x - h, y - d/2, z0]) cube([0.2, d, 0.2]);
    }
}

// Snap clip standing on a shelf, bending in Y (both arm & flex lie inside each print layer!).
// Identical proven geometry to torso_v6.scad v6_clip(), slope oriented toward -X (rear bed).
module v2_clip(x, w, y, dir, z_base, top, grab=0.65, t=1.3) {
    h = top + 0.15;
    translate([0, y, z_base - 0.1]) mirror([0, dir < 0 ? 1 : 0, 0]) {
        translate([x - w/2, 0, 0]) rotate([90, 0, 90]) linear_extrude(height=w)
            polygon([[0,0], [0,h], [-grab,h+0.2], [-grab,h+0.7], [0.3,h+2.2], [t,h+2.2], [t,0.9], [t+0.8,0]]);
        // 45-deg sloped rear edge toward -X (down toward the rear print bed)
        hull() {
            translate([x - w/2, 0, 0]) cube([0.2, t, h + 2.2]);
            translate([x - w/2 - 0.6*(h + 2.2), 0, 0]) cube([0.1, t, 0.2]);
        }
    }
}

// --- HELPERS ---
function _mir(h) = concat(h, [for (i = [len(h)-1:-1:0]) [-h[i][0], h[i][1]]]);
module v2_hs(h, x0, x1, d=0) {
    translate([x0, 0, 0]) rotate([90, 0, 90])
        linear_extrude(height=x1 - x0) offset(delta=-d) polygon(_mir(h));
}
module v2_oct2(w, h, c) {
    polygon([[-w+c,h],[w-c,h],[w,h-c],[w,-h+c],[w-c,-h],[-w+c,-h],[-w,-h+c],[-w,h-c]]);
}
module v2_line2(pts, w) {
    for (i = [0:len(pts)-2]) hull() {
        translate(pts[i]) circle(d=w, $fn=8);
        translate(pts[i+1]) circle(d=w, $fn=8);
    }
}
module v2_xz(y0, y1) {
    translate([0, y1, 0]) rotate([90, 0, 0]) linear_extrude(height=y1 - y0) children();
}
module v2_screen_frame() {
    // Local origin = center of screen front glass; +X outward normal (+12 deg UP), +Y left, +Z up along face
    translate([scr_cx, 0, scr_cz]) rotate([0, -scr_tilt, 0]) children();
}
module v2_floor_frame() {
    translate([51.5, 0, -60]) rotate([0, 90 + fs_tilt_2v2, 0]) children();
}

// --- 2v2 OUTER SHELL & CAVITY ---
// Side profile (X, Z) with vertical lower chin, 12 deg tilted front screen face,
// chamfered top/bottom/rear inspired by Micro-Wheeled-Leg pods + Leo v7 facets.
module v2_outer_raw() {
    hull() {
        // Rear face (X = -56..-55.5)
        v2_hs([[42,58],[54,46],[58,28],[58,-28],[52,-47],[42,-58]], -56.0, -55.5);
        // Main rear/mid body (X = -46..+24)
        v2_hs([[48,66],[61,52],[65,32],[65,-30],[58,-52],[47,-64]], -46.0, 24.0);
        // Upper tilted shoulder edge pushed forward so v2_outer() trims 100% flush behind bezel top!
        translate([41.5, 0, 65.0]) rotate([0, -scr_tilt, 0])
            rotate([90, 0, 90]) linear_extrude(height=0.5)
                offset(r=4) offset(delta=-4)
                    square([128, 10], center=true);
        // Lower front chin face (X = 55.5..56.0, Z = -56..-21)
        v2_hs([[40,-56],[50,-45],[56,-28],[56,-21]], 55.5, 56.0);
        // Lower mid chamfer right behind chin (joins smoothly with tilted face)
        v2_hs([[47,-64],[58,-52],[65,-30],[65,-16]], 44.0, 47.0);
    }
}

module v2_outer() {
    // Cleanly trim the front face flat at the screen plane above Z = -22 so bezel seats flush!
    difference() {
        v2_outer_raw();
        v2_screen_frame()
            translate([0.0, -100, bz_zl_bot - 0.5])
                cube([40, 200, 140]);
    }
}

// Inner cavity: uniform >= 3.0 mm wall thickness everywhere!
module v2_cavity() {
    difference() {
        hull() {
            v2_hs([[42,58],[54,46],[58,28],[58,-28],[52,-47],[42,-58]], -53.0, -52.5, 3.0);
            v2_hs([[48,66],[61,52],[65,32],[65,-30],[58,-52],[47,-64]], -45.0, 23.0, 3.0);
            translate([38.5, 0, 61.5]) rotate([0, -scr_tilt, 0])
                rotate([90, 0, 90]) linear_extrude(height=0.5)
                    offset(r=3) offset(delta=-3)
                        square([122, 8], center=true);
            v2_hs([[40,-56],[50,-45],[56,-28],[56,-21]], 52.5, 53.0, 3.0);
            v2_hs([[47,-64],[58,-52],[65,-30],[65,-16]], 42.0, 44.0, 3.0);
        }
        // Keep a 3 mm solid perimeter wall around the rear screen face opening (cut separately!)
        v2_screen_frame()
            translate([-3.5, -100, bz_zl_bot - 4])
                cube([40, 200, 140]);
    }
}

// Rear L-shaped hatch volume (for lid + torso opening)
module v2_hatch_vol(clr=0.0) {
    intersection() {
        translate([-51, 0, 0]) rotate([0, 90, 0]) rrect(108 + 2*clr, 108 + 2*clr, 26, r=4);
        union() {
            v2_hs([[42,58],[54,46],[58,28],[58,-28],[52,-47],[42,-58]], -64, -38, 3.5 - clr);
            translate([-64, -32 - clr, 40]) cube([30, 64 + 2*clr, 28]);
        }
    }
    translate([-34 + clr/2, 0, 62]) rrect(48 + clr, 64 + 2*clr, 18, r=5);
}

// Servo cutout (EXACT v7/v6 pocket geometry)
module v2_servo_cut(side) {
    translate([sv_shift, 0, sv_z]) {
        // Interior room for servo case & ears up to seat face
        translate([0, side * (sv_seat + 27)/2, 0]) cube([57, sv_seat - 27, 21.4], center=true);
        // Case nose passes through outer side wall & armour
        translate([0, side * 68, 0]) rotate([90, 0, 0]) rrect(41.2, 21.2, 20, r=0.5);
        // Relief for small ribs on top of servo ears
        translate([0, side * (sv_seat + 1.4), 0]) cube([53, 3, 4], center=true);
        // 4x M3 mounting holes (48 x 10 mm pattern), recessed heads outside
        for (sx = [-sv_hole, sv_hole]) for (sz = [-5, 5])
            translate([sx, side * 68, sz]) rotate([90, 0, 0]) {
                cylinder(d=3.4, h=22, center=true);
                translate([0, 0, side > 0 ? -10 : 0]) cylinder(d=6.0, h=10);
            }
    }
}

module v2_servo_seat(side) {
    color("#262D35") difference() {
        intersection() {
            v2_outer();
            translate([sv_shift, side * 60, sv_z]) hull() {
                translate([-29, side > 0 ? 0 : -4.2, -11.4]) cube([58, 4.2, 22.8]);
                translate([-29, side > 0 ? 3.8 : -4.2, -11.4]) cube([62, 0.4, 22.8]);
            }
        }
        v2_servo_cut(side);
    }
}

// Side armour plate over hip servo (keeps |Y| <= 74.0 mm, matches v7!)
module v2_armour() {
    hull() {
        v2_xz(56, 65)     polygon([[44,-18],[32,-4],[-12,-4],[-27,-19],[-27,-48],[-19,-56],[34,-56],[44,-46]]);
        v2_xz(73.9, 74.0) polygon([[36,-20],[29,-10],[-10,-10],[-22,-21],[-22,-46],[-16,-52],[30,-52],[36,-46]]);
    }
}

// Slim swept-back shoulder accent (sleeker Micro-Wheeled-Leg vibe)
module v2_fin() {
    hull() {
        v2_xz(51, 58)   polygon([[14, 46], [-5, 62], [-20, 63], [-20, 46]]);
        v2_xz(52, 56.0) polygon([[16, 47], [-6, 65], [-20, 66], [-20, 47]]);
    }
}

// Floor ToF chamfer cut & mount (exact v7)
module v2_floor_cut() {
    v2_floor_frame() {
        translate([-10, -13.9, -1.2]) cube([20, 27.8, 10]);
        translate([-5.7, -12.9, -fs_seat_2v2]) cube([11.4, 25.8, 10]);
        translate([-4.6, -7.2, -20]) cube([9.2, 14.4, 20]);
        for (y = [-9.75, 9.75]) translate([0, y, -fs_seat_2v2 - 6.6]) cylinder(d=2.7, h=10);
    }
}
module v2_floor_mount() {
    difference() {
        intersection() {
            v2_floor_frame() translate([-8, -15.5, -fs_seat_2v2 - 7.6]) cube([16, 31, fs_seat_2v2 + 7.6]);
            v2_outer();
        }
        v2_floor_cut();
    }
}

// Front screen opening cut through torso front face (leaves rim for 4x M3 bezel bosses)
module v2_front_screen_cut() {
    v2_screen_frame() {
        // Rectangular pocket clearing rear body + PCB + cables
        translate([-18, -ls_pcb_w/2 - 1.0, -ls_pcb_h/2 - 1.0])
            cube([24, ls_pcb_w + 2.0, ls_pcb_h + 2.0]);
    }
}

// Exact local frame on the sloped top roof above touch_x_2v2 (measured from torso_2v2.stl: Z_out=68.85, slope +2.65 deg)
// Local Z=0 is the OUTER roof surface; Z=-4.0 is the inner ceiling.
module v2_roof_frame() {
    translate([touch_x_2v2, 0, 68.85]) rotate([0, -2.65, 0]) children();
}

// Slide-in TTP223 touch sensor pocket under roof (15 x 11 x 1.6 mm, matches head_v2.scad!)
// Leaves a uniform 1.5 mm capacitive sensing membrane directly under the top hex icon.
// Open from behind inside the rear hatch so the board slides in snugly without glue.
module v2_touch_slot() {
    v2_roof_frame() {
        // Main PCB pocket (leaves 1.5 mm roof above Z=-1.5; extends back to X=-20 for easy slide-in + wires)
        hull() {
            translate([-20.0, -5.8, -3.6]) cube([27.8, 11.6, 2.1]);
            translate([-22.0, -5.8, -4.4]) cube([2.0, 11.6, 2.0]);
        }
        // Center open channel below the PCB (for rear solder joints, LED & 3 wires)
        translate([-22.0, -4.5, -6.8]) cube([29.8, 9.0, 3.6]);
    }
}

// Slide-in retention rails/lips fused to the underside of the roof (mirrors head_v2.scad!)
module v2_touch_rails() {
    color("#4A5664") difference() {
        v2_roof_frame() for (s = [-1, 1]) {
            hull() {
                translate([-8.2, s*6.4 - 2.0, -6.0]) cube([16.8, 4.0, 2.8]);
                translate([-8.2, s*6.4 - 2.0, -3.8]) cube([18.4, 4.0, 0.8]);
            }
        }
        v2_touch_slot();
    }
}

// ============================================================================
// PART 1: torso_2v2
// ============================================================================
module torso_2v2() {
    board_cx = -20.0;
    difference() {
        union() {
            color("#4A5664") v2_outer();
            for (s = [-1, 1]) mirror([0, s < 0 ? 1 : 0, 0]) {
                color("#2B3440") v2_armour();
                color("#2E86AB") v2_fin();
                // Tie-rod anchor gusset (EXACT v7 anchor coords, bottom flattened at Z = -64!)
                color("#262D35") intersection() {
                    hull() {
                        translate([tie_anchor_x, torso_w/2 - 2, tie_anchor_z - 36])
                            rotate([90, 22.5, 0]) cylinder(d=22/cos(22.5), h=12, center=true, $fn=8);
                        translate([tie_anchor_x, tie_y - 6, tie_anchor_z - 36])
                            rotate([90, 22.5, 0]) cylinder(d=16/cos(22.5), h=5, center=true, $fn=8);
                    }
                    translate([tie_anchor_x, 70, 0]) cube([52, 60, 128], center=true);
                }
            }
        }

        // Main internal cavity + rear access hatch + front tilted screen opening
        v2_cavity();
        v2_hatch_vol(clr=0.0);
        v2_front_screen_cut();

        // 2x hip servo cutouts (EXACT v7)
        for (side = [-1, 1]) v2_servo_cut(side);

        // Floor ToF chamfer cutout (EXACT v7)
        v2_floor_cut();

        // Front ToF laser window centered at Z = -34
        hull() {
            translate([51.5, 0, -34]) cube([2.5, 13, 11], center=true);
            translate([56.2, 0, -34]) rotate([90, 0, 90]) linear_extrude(height=1) v2_oct2(8, 7, 2.5);
        }

        // 2030 Speaker acoustic slots on front chin right below bezel (Z = -26..-20.5)
        for (sz = [-24.5, -22.2])
            translate([54.0, 0, sz]) rotate([90, 0, 90])
                linear_extrude(height=5.0)
                    v2_oct2(12.5, 0.85, 0.5);

        // Tie-rod M4 bolts + hex nyloc nut slots (EXACT v7)
        for (side = [-1, 1]) {
            translate([tie_anchor_x, side * (tie_y - 2), tie_anchor_z - 36])
                rotate([90, 0, 0]) cylinder(d=4.2, h=54, center=true);
            translate([tie_anchor_x, side * 79.0, tie_anchor_z - 36]) {
                rotate([90, 30, 0]) cylinder(d=7.3/cos(30), h=6.0, center=true, $fn=6);
                translate([0, 0, -10]) cube([7.3, 6.0, 20], center=true);
            }
            // Side cooling slashes (above servo armour, printable without support)
            mirror([0, side < 0 ? 1 : 0, 0])
                v2_xz(56, 70) for (i = [0:2])
                    v2_line2([[16 - 11*i, 14], [4 - 11*i, 30]], 3.8);
            // Get-up skid screw pilots from below (EXACT v7)
            for (px = [-28, 34]) translate([px, side*34, -65]) cylinder(d=2.8, h=11.5);
        }

        // ESP32 NodeMCU USB access window on -Y side wall (matches ESP32 at X=-30, Z=15)
        translate([-30, -(torso_w/2 - 2), 16.0]) rotate([90, 0, 0])
            linear_extrude(height=16, center=true) v2_oct2(8.5, 5.5, 2.5);
        translate([-30, -(torso_w/2), 25.5]) rotate([90, 0, 0])
            linear_extrude(height=1.4, center=true)
                text("USB", size=4.5, halign="center", valign="center", font="Liberation Sans:style=Bold");

        // Top roof touch pad pocket + visible shallow hex marker ("pat Leo!") on outer sloped roof
        v2_touch_slot();
        v2_roof_frame() translate([0, 0, -0.8]) linear_extrude(height=2.2)
            difference() { circle(r=10.5, $fn=6); circle(r=8.9, $fn=6); }

        // 4x M3 pilot holes in front tilted bezel rim (cut after union below too!)
        v2_screen_frame() for (b = bz_scr_pts)
            translate([-9.5, b[0], b[1]]) rotate([0, 90, 0]) cylinder(d=2.8, h=11.5);

        // 4x M3 rear lid pilot holes + 2x top-rear lid pilot holes
        for (b = lid_rear_scr)
            translate([-47.0, b[0], b[1]]) rotate([0, 90, 0]) cylinder(d=2.8, h=11.0, center=true);
        for (b = lid_top_scr)
            translate([b[0], b[1], 56.5]) cylinder(d=2.8, h=11.0, center=true);

        // Engraved chin frame around front ToF laser window + outer TOF & SPK labels (0.9 mm deep)
        translate([55.2, 0, -34]) rotate([90, 0, 90]) linear_extrude(height=1.6)
            difference() { v2_oct2(19, 10, 4.5); v2_oct2(17.4, 8.4, 4.0); }
        translate([56.0, 25.0, -34.0]) rotate([90, 0, 90]) linear_extrude(height=1.8, center=true)
            text("TOF", size=4.2, halign="center", valign="center", font="Liberation Sans:style=Bold");
        translate([56.0, -21.5, -23.3]) rotate([90, 0, 90]) linear_extrude(height=1.8, center=true)
            text("SPK", size=3.8, halign="center", valign="center", font="Liberation Sans:style=Bold");
    }

    // --- INTERNAL STRUCTURAL MOUNTS & BOSSES ---
    // Slide-in TTP223 touch sensor rails under roof (matches head_v2.scad!)
    v2_touch_rails();

    // Servo seats + snap-out print support ribs
    for (side = [-1, 1]) v2_servo_seat(side);
    color("#D08A2E") for (side = [-1, 1])
        translate([-10.8, side*67 - 6.5, sv_z - 0.4]) cube([41.6, 13, 0.8]);

    // 4x solid M3 bosses behind front tilted bezel rim (>= 8 mm deep!)
    color("#4A5664") intersection() {
        v2_outer();
        v2_screen_frame() for (b = bz_scr_pts) difference() {
            translate([-9.5, b[0], b[1]]) rotate([0, 90, 0]) cylinder(d=8.8, h=9.5);
            translate([-10.0, b[0], b[1]]) rotate([0, 90, 0]) cylinder(d=2.8, h=11.5);
        }
    }

    // 4x rear lid M3 bosses (ramped cleanly into side walls toward -X bed) + 2x top-rear lid M3 bosses (ramped toward -X bed)
    color("#4A5664") intersection() {
        v2_outer();
        union() {
            for (b = lid_rear_scr) difference() {
                hull() {
                    translate([-52.5, b[0], b[1]]) rotate([0, 90, 0]) cylinder(d=9.0, h=10.5);
                    translate([-52.5, b[0] > 0 ? b[0] : b[0] - 10, b[1] - 4.5]) cube([10.5, 10, 9.0]);
                    // 45-deg gusset tapering smoothly into rear side wall
                    translate([-53.0, b[0] > 0 ? b[0] + 6 : b[0] - 6.2, b[1] - 4.5]) cube([0.2, 0.2, 9.0]);
                }
                translate([-47.0, b[0], b[1]]) rotate([0, 90, 0]) cylinder(d=2.8, h=12.0, center=true);
            }
            for (b = lid_top_scr) difference() {
                hull() {
                    translate([b[0], b[1], 52.5]) cylinder(d=9.0, h=10.5);
                    // Connect forward (+X) solidly into the roof edge past the hatch opening (X = -10..0)!
                    translate([0.0, b[1] - 4.5, 58.0]) cube([2.0, 9.0, 8.0]);
                }
                translate([b[0], b[1], 57.5]) cylinder(d=2.8, h=11.5, center=true);
            }
        }
    }

    // XY-160D standoffs on floor (ramped toward -X bed, 48.2 mm pitch, M3 pilots) + floor label
    color("#4A5664") for (mx = [-1, 1]) for (my = [-1, 1]) difference() {
        v2_post(board_cx + mx*driver_pitch/2, my*driver_pitch/2, -61.5, 7.5, 8.0);
        translate([board_cx + mx*driver_pitch/2, my*driver_pitch/2, -57.5]) cylinder(d=2.8, h=9.0, center=true);
    }
    // Floor label solidly fused 0.8 mm into inner floor (Z = -61.0), 0.8 mm proud
    color("#2E86AB") translate([board_cx, 0, -61.8]) rotate([0, 0, -90])
        linear_extrude(height=1.6) text("XY-160D", size=5.2, halign="center", valign="center", font="Liberation Sans:style=Bold");

    // Get-up skid internal boss posts (ramped toward -X bed, EXACT v7 coordinates)
    color("#4A5664") for (px = [-28, 34]) for (s = [-1, 1]) difference() {
        v2_post(px, s*34, -61.5, 8.0, 9.0);
        translate([px, s*34, -65.0]) cylinder(d=2.8, h=11.5);
    }

    // Front ToF bosses (25 x 10.7 mm board, M3 x 6)
    color("#4A5664") for (vy = [-9.75, 9.75]) difference() {
        translate([50.0, vy, -34]) rotate([0, 90, 0]) cylinder(d=5.8, h=3.8);
        translate([49.5, vy, -34]) rotate([0, 90, 0]) cylinder(d=2.7, h=4.8);
    }

    // Floor ToF chamfer mount (exact v7)
    color("#4A5664") v2_floor_mount();

    // 3S LiPo battery deck (Option A: centered over X=+4.0 mm, pillars clear of XY-160D!)
    color("#262D35") difference() {
        union() {
            intersection() {
                translate([-14.5, -58.0, -24.0]) cube([37.5, 116.0, 3.0]);
                v2_outer();
            }
            // Twin support pillars down to floor (kept at X=12..28, clear of XY-160D & servos!)
            for (sy = [-1, 1]) intersection() {
                translate([12.0, sy * 29.0 - 2.0, -61.5]) cube([16.0, 4.0, 38.0]);
                v2_outer();
            }
            // Retaining lips around 110 x 35 x 25 pack (centered at X=+4.0 mm!)
            translate([21.5, -34, -21.0]) cube([2.0, 68, 5.0]);   // front lip
            translate([-14.5, -34, -21.0]) cube([2.0, 68, 2.5]);  // rear lip
            for (s = [-1, 1]) translate([-2.5, s > 0 ? 55.5 : -57.5, -21.0]) cube([18.0, 2.0, 5.0]);
        }
        // Velcro strap slot
        translate([4.0, 0, -22.5]) cube([3.2, 24.0, 6.0], center=true);
        // Weight relief diamonds
        for (s = [-1, 1]) translate([4.0, s*36, -24.5]) linear_extrude(height=4.0)
            polygon([[-8,0],[0,-8],[8,0],[0,8]]);
        // Engraved 3S LIPO label (0.9 mm deep)
        translate([4.0, 0, -21.0]) rotate([0, 0, -90]) linear_extrude(height=1.8, center=true)
            text("3S LIPO", size=4.6, halign="center", valign="center", font="Liberation Sans:style=Bold");
    }

    // 2030 Speaker flat retention cradle inside lower chin (X=32..52, Y=-15..+15, Z=-26.5..-19.7)
    color("#262D35") {
        for (s = [-1, 1]) translate([32.0, s*15.8 - 1.0, -28.0]) cube([20.0, 2.0, 5.0]);
        translate([30.2, -16.0, -28.0]) cube([1.8, 32.0, 5.0]);
    }

    // Upper electronics shelf (Z = +8.5..+11.5) for ESP32, MPU6050, UBEC 6V
    // Uses v6-style flexible snap clips (NO extra screws!) + ramped M3 posts for MPU-6050!
    color("#262D35") difference() {
        intersection() {
            translate([-19.5, 0, 10.0]) cube([67.0, 124.0, 3.0], center=true);
            v2_outer();
        }
        // Wiring chimney cutout in center rear (leaves ESP32 on -Y, UBEC on +Y, MPU6050 at X=-3, Y=0)
        translate([-36, 0, 10.0]) rrect(20, 22, 6, r=4);
        // Cable pass-through slots on sides
        for (sy = [-48, 48]) translate([4, sy, 10.0]) rrect(10, 8, 6, r=2.5);
        // MPU6050 mounting pilots (X=-3, Y=±7.6)
        for (my = [-7.6, 7.6]) translate([-3, my, 10.0]) cylinder(d=2.7, h=6, center=true);
        // Engraved internal shelf labels (0.9 mm deep, non-breakthrough)
        translate([-9.5, -34.0, 11.5]) rotate([0, 0, -90]) linear_extrude(height=1.8, center=true)
            text("ESP32", size=4.4, halign="center", valign="center", font="Liberation Sans:style=Bold");
        translate([8.0, 0.0, 11.5]) rotate([0, 0, -90]) linear_extrude(height=1.8, center=true)
            text("MPU6050", size=3.8, halign="center", valign="center", font="Liberation Sans:style=Bold");
        translate([-27.0, 26.0, 11.5]) linear_extrude(height=1.8, center=true)
            text("UBEC 6V", size=4.0, halign="center", valign="center", font="Liberation Sans:style=Bold");
    }
    // MPU-6050: screwed down on 2 ramped v6-style posts (rigid mount, never flexes!)
    color("#262D35") for (my = [-7.6, 7.6]) difference() {
        v2_post(-3.0, my, 11.4, 2.1, 5.5);
        translate([-3.0, my, 12.5]) cylinder(d=2.7, h=3.2, center=true);
    }
    // ESP32 NodeMCU-32S: 4 edge rests + 2 flexible v6_clip() snap arms on short ends (USB faces -Y window!)
    color("#262D35") {
        for (rx = [-41.5, -18.5]) for (ry = [-56.0, -14.0])
            translate([rx - 1.5, ry - 2.0, 11.4]) cube([3.0, 4.0, 0.8]);
        v2_clip(-30.0, 10.0, -34.0 + mcu_l/2 + 0.25,  1, 11.5, 2.4, 0.65, 1.2);
        v2_clip(-30.0, 10.0, -34.0 - mcu_l/2 - 0.25, -1, 11.5, 2.4, 0.65, 1.2);
    }
    // Hobbywing 5A UBEC 6V: 4 side v6_clip() snap arms + low end stops
    color("#262D35") {
        for (d = [-1, 1]) for (ux = [-39.0, -15.0])
            v2_clip(ux, 8.0, 40.0 + d*(ubec_w/2 + 0.25), d, 11.5, ubec_h + 0.4, 0.75, 1.3);
        for (ex = [-52.6, -1.2])
            translate([ex, 35.0, 11.4]) cube([1.4, 10.0, 2.5]);
    }

    // Upper rear side ledges (Z = +28.0..+30.8) for the 2x Mini560 5V bucks (P4 + ESP)
    // Extended to |Y|=65 to fuse solidly into side walls + v6_clip() snap arms!
    color("#262D35") for (s = [-1, 1]) {
        intersection() {
            difference() {
                union() {
                    translate([-25.5, s*46.0, 29.4]) cube([33.0, 39.0, 2.8], center=true);
                    translate([-25.5, s*56.5, 31.8]) cube([30.0, 1.8, 2.8], center=true);
                }
                // Engraved 5V P4 / 5V ESP labels (0.8 mm deep)
                translate([-25.5, s*37.0, 30.8]) linear_extrude(height=1.6, center=true)
                    text(s < 0 ? "5V P4" : "5V ESP", size=4.4, halign="center", valign="center", font="Liberation Sans:style=Bold");
            }
            v2_outer();
        }
        // Flexible snap clips holding each Mini560 PCB edge tightly (1.6 mm PCB -> 2.0 mm hook!)
        for (d = [-1, 1])
            v2_clip(-25.5, 8.0, s*37.0 + d*(buck_w/2 + 0.25), d, 30.8, 2.0, 0.65, 1.2);
    }
}

// ============================================================================
// PART 2: screen_bezel_2v2 (screws onto torso front with 4x M3x12!)
// ============================================================================
module screen_bezel_2v2() {
    color("#2B3440") difference() {
        union() {
            // Front bevelled bezel frame (X_l = 0..+3.6 mm)
            hull() {
                translate([0.0, 0, (bz_zl_bot + bz_zl_top)/2])
                    rotate([90, 0, 90]) linear_extrude(height=0.2)
                        offset(r=5) offset(delta=-5)
                            square([bz_w, bz_zl_top - bz_zl_bot], center=true);
                translate([bz_t_front - 0.2, 0, (bz_zl_bot + bz_zl_top)/2])
                    rotate([90, 0, 90]) linear_extrude(height=0.2)
                        offset(r=6) offset(delta=-6)
                            square([bz_w - 4.0, (bz_zl_top - bz_zl_bot) - 3.6], center=true);
            }
            // Rear locating skirt capturing the Guition JC4880P443C PCB cleanly
            translate([-bz_t_back, 0, 0])
                rotate([90, 0, 90]) linear_extrude(height=bz_t_back + 0.1)
                    difference() {
                        offset(r=3) offset(delta=-3)
                            square([ls_pcb_w + 6.4, ls_pcb_h + 6.4], center=true);
                        offset(r=1.5) offset(delta=-1.5)
                            square([ls_pcb_w + 1.2, ls_pcb_h + 1.2], center=true);
                    }
            // 4x M2 standoff pads inside rear skirt for Guition 108 x 60 mm holes
            for (sx = [-ls_hole_w/2, ls_hole_w/2]) for (sz = [-ls_hole_h/2, ls_hole_h/2])
                translate([-bz_t_back, sx, sz]) rotate([0, 90, 0]) cylinder(d=5.8, h=bz_t_back);
            // 4x built-in tool-free snap-clips capturing the back of the JC4880P443C PCB!
            // Screen drops straight in from behind (-X_l) & clicks under the bevelled inward lips
            // right at scr_step = 9.8 mm (also retains the 4x M2 mounting pads for optional locking!).
            for (sy = [-32, 32]) for (dz = [-1, 1])
                translate([0, sy, dz*(ls_pcb_h/2 + 0.6)])
                    mirror([0, 0, dz < 0 ? 1 : 0])
                        rotate([90, 0, 0]) linear_extrude(height=10.0, center=true)
                            polygon([[0, 0], [0, 2.2], [-12.6, 2.2], [-12.6, 0.0],
                                     [-11.3, -0.85], [-10.55, -0.85], [-10.55, 0.0]]);
        }

        // Active landscape viewing cutout (800x480: 93.60 x 56.16 mm + 0.6 mm/side, flared outward)
        hull() {
            translate([-0.5, 0, 0]) rotate([90, 0, 90]) linear_extrude(height=0.5)
                v2_oct2(ls_act_w/2 + 0.6, ls_act_h/2 + 0.6, 3.5);
            translate([bz_t_front + 0.5, 0, 0]) rotate([90, 0, 90]) linear_extrude(height=0.5)
                v2_oct2(ls_act_w/2 + 3.8, ls_act_h/2 + 3.2, 6.5);
        }

        // Shallow rear pocket for glass front plate (X_l = -10.5..0.0)
        translate([-10.5, -ls_pcb_w/2 - 0.6, -ls_pcb_h/2 - 0.6])
            cube([10.5, ls_pcb_w + 1.2, ls_pcb_h + 1.2]);

        // OV02C10 camera flared hex window in glass on SIDE edge (Y = +54.6, Z_l = 0, matches JC4880P443C_I_W_Y!)
        translate([-1.0, ls_cam_yl, ls_cam_zl]) rotate([0, 90, 0])
            cylinder(r1=3.2, r2=5.0, h=bz_t_front + 1.6, $fn=6);

        // 4x M2 clearance holes for Guition module (108 x 60 mm pattern)
        for (sx = [-ls_hole_w/2, ls_hole_w/2]) for (sz = [-ls_hole_h/2, ls_hole_h/2])
            translate([-bz_t_back - 1, sx, sz]) rotate([0, 90, 0]) cylinder(d=2.2, h=bz_t_back + 2);

        // 4x M3 counterbored through-holes mounting bezel to torso front bosses
        for (b = bz_scr_pts) {
            translate([-2.0, b[0], b[1]]) rotate([0, 90, 0]) cylinder(d=3.4, h=bz_t_front + 4.0);
            translate([1.4, b[0], b[1]]) rotate([0, 90, 0]) cylinder(d=6.2, h=bz_t_front + 2.0);
        }

        // Subtle futuristic accent lines on bezel face
        translate([bz_t_front - 0.7, 0, 0]) rotate([90, 0, 90]) linear_extrude(height=1.5)
            for (s = [-1, 1]) v2_line2([[s*52, 22], [s*57, 16], [s*57, -16], [s*52, -22]], 1.4);
    }
}

// ============================================================================
// PART 3: torso_lid_2v2 (rear L-shaped access hatch, PWR + XT60 + louvers)
// ============================================================================
module torso_lid_2v2() {
    color("#38424D") difference() {
        union() {
            difference() {
                intersection() { v2_outer(); v2_hatch_vol(clr=-0.35); }
                v2_cavity();
            }
            // Internal stiffening ribs + boss pads
            intersection() {
                v2_outer();
                v2_hatch_vol(clr=-0.35);
                union() {
                    for (b = lid_rear_scr) translate([-52.5, b[0], b[1]]) rotate([0, 90, 0]) cylinder(d=9.0, h=8.0, center=true);
                    for (rz = [-26, 8]) translate([-52.5, 0, rz]) cube([8.0, 86, 2.8], center=true);
                    for (b = lid_top_scr) translate([b[0], b[1], 62.0]) cylinder(d=10.5, h=5.0, center=true);
                }
            }
        }
        // 4x rear M3 counterbored holes
        for (b = lid_rear_scr) {
            translate([-52, b[0], b[1]]) rotate([0, 90, 0]) cylinder(d=3.4, h=18, center=true);
            translate([-55.8, b[0], b[1]]) rotate([0, 90, 0]) cylinder(d=6.4, h=8.0, center=true);
        }
        // 2x top-rear M3 counterbored holes
        for (b = lid_top_scr) {
            translate([b[0], b[1], 62.0]) cylinder(d=3.4, h=14, center=true);
            translate([b[0], b[1], 65.0]) cylinder(d=6.4, h=5.0, center=true);
        }
        // KCD1-101 PWR rocker switch cutout (13.2 x 19.6 mm)
        translate([-54, -24, 37]) cube([14, 13.2, 19.6], center=true);
        // XT60 + 3S balance voltage-check window (26 x 14 mm)
        translate([-54, 20, 37]) rotate([0, 90, 0]) rrect(14.0, 26.0, 14, r=3);
        for (zy = [3, 37]) translate([-54, zy, 37]) rotate([0, 90, 0]) cylinder(d=2.8, h=14, center=true);
        // 2x motor/encoder cable grommet notches at bottom
        for (my = [-36, 36]) translate([-52, my, -47]) rotate([0, 90, 0]) rrect(14.0, 12.0, 16, r=4);
        // Labels
        for (l = [[-24, "PWR"], [20, "XT60"]])
            translate([-56.0, l[0], 22.0]) rotate([90, 0, -90]) linear_extrude(height=1.4, center=true)
                text(l[1], size=4.6, halign="center", valign="center", font="Liberation Sans:style=Bold");
        // Chevron cooling louvers (45 deg, support-free)
        translate([-58, 0, 0]) rotate([90, 0, 90]) linear_extrude(height=8)
            for (s = [-1, 1]) for (i = [0:2])
                v2_line2([[s*5, -6 - 7.5*i], [s*22, 3 - 7.5*i]], 3.0);
    }
}

// ============================================================================
// PART 4: rear_tray_2v2 (bolts flat to rear face using the 4 rear M3 lid screws!)
// ============================================================================
module rear_tray_2v2() {
    bp_t = 3.2;     // vertical backplate thickness
    d_sh = 55.0;    // sweet-spot cargo shelf rearward depth (fits phone/powerbank/tools, only ~0.9 deg extra lean!)
    w_sh = 112.0;   // wider sideways cargo shelf
    z_bot = -48.0;  // shelf bottom Z
    lip_h = 16.0;   // perimeter lip height
    color("#262D35") difference() {
        union() {
            // Flat vertical backplate (bolts directly against X = -56.0)
            translate([-56.0 - bp_t/2, 0, -2.0])
                rotate([0, 90, 0]) rrect(94.0, w_sh, bp_t, r=6);
            // Horizontal cargo shelf extending rearward
            translate([-56.0 - bp_t - d_sh/2, 0, z_bot + 1.6])
                rrect(d_sh + bp_t, w_sh, 3.2, r=5);
            // Outer retaining lip around cargo shelf
            difference() {
                translate([-56.0 - bp_t - d_sh/2, 0, z_bot + lip_h/2])
                    rrect(d_sh + bp_t, w_sh, lip_h, r=5);
                translate([-56.0 - bp_t - d_sh/2 + 1.5, 0, z_bot + lip_h/2 + 3.2])
                    rrect(d_sh - 3.0, w_sh - 6.0, lip_h + 2.0, r=3);
            }
            // 45 deg side support gussets connecting backplate to longer cargo shelf
            for (s = [-1, 1]) translate([0, s*(w_sh/2 - 1.5), 0])
                rotate([90, 0, 0]) linear_extrude(height=3.0, center=true)
                    polygon([[-56.0 - bp_t, z_bot + 3.0],
                             [-56.0 - bp_t, z_bot + 38.0],
                             [-56.0 - bp_t - 44.0, z_bot + 3.0]]);
        }
        // 4x M3 mounting holes matching torso_lid_2v2 rear screws (use M3x16!)
        for (b = lid_rear_scr)
            translate([-56.0 - bp_t/2, b[0], b[1]]) rotate([0, 90, 0])
                cylinder(d=3.4, h=bp_t + 4.0, center=true);
        // Large center cutout keeping PWR switch (top +46.8), XT60 (top +44.0) & louvers 100% clear!
        translate([-56.0 - bp_t/2, 0, 15.0])
            rotate([0, 90, 0]) rrect(68.0, 68.0, bp_t + 4.0, r=5);
        // Hex weight-relief holes in horizontal cargo shelf floor
        for (gx = [0, 1]) for (gy = [-2, -1, 0, 1, 2])
            translate([-56.0 - bp_t - 10 - gx*13, gy*16 + (gx%2==0 ? 0 : 8), z_bot - 1])
                cylinder(d=10.0, h=6.0, $fn=6);
    }
}

// ============================================================================
// INTERNAL ELECTRONICS & REFERENCE PREVIEW
// ============================================================================
module v2_elec_preview() {
    // 2x 35kg hip servos
    for (side = [-1, 1]) translate([0, side * servo_y, sv_z]) rotate([side > 0 ? -90 : 90, 0, 0])
        translate([0, 0, sv_bottom - servo_y]) {
            color("#1A1A1A") translate([sv_shift, 0, 20.0]) cube([40.2, 20.2, 40.0], center=true);
            color("#2E86AB") translate([sv_shift, 0, 18.0]) cube([40.4, 20.4, 14.0], center=true);
            color("#D4AF37") cylinder(d=5.9, h=46.6);
        }
    // XY-160D motor driver (55 x 55 x 16)
    color("#0E7A46") translate([-20.0, 0, -46.0]) cube([55.0, 55.0, 16.0], center=true);
    // 3S 2200mAh LiPo (35 x 110 x 25)
    color("#1E6091") translate([11.5, 0, -8.5]) cube([35.0, 110.0, 25.0], center=true);
    // Base ESP32 NodeMCU-32S (25.4 x 48.26 x 10)
    color("#222222") translate([-30.0, -34.0, 17.0]) cube([25.4, 48.26, 10.0], center=true);
    // Hobbywing 5A UBEC 6V (50 x 17 x 10)
    color("#C0392B") translate([-27.0, 40.0, 17.0]) cube([50.0, 17.0, 10.0], center=true);
    // MPU-6050 IMU (16 x 21 x 3)
    color("#1F4E78") translate([-3.0, 0, 13.5]) cube([16.0, 21.0, 3.0], center=true);
    // 2x Mini560 5V bucks (P4 + ESP) (29 x 18 x 5.4)
    color("#27AE60") for (sy = [-37, 37]) translate([-25.5, sy, 33.7]) cube([29.0, 18.0, 5.4], center=true);
    // Front ToF VL53L0X (4 x 25 x 10.7)
    color("#8E44AD") translate([48.0, 0, -34.0]) cube([4.0, 25.0, 10.7], center=true);
    // Floor ToF VL53L0X
    color("#8E44AD") v2_floor_frame() translate([-5.35, -12.5, -fs_seat_2v2]) cube([10.7, 25.0, 2.6]);
    // 2030 8-ohm 2W speaker (20 x 30 x 6.8)
    color("#444444") translate([42.0, 0, -23.1]) cube([20.0, 30.0, 6.8], center=true);
    // GPIO 30 TTP223 touch pad (15 x 11 x 1.6), touch side up against 1.5 mm roof membrane
    color("#E67E22") v2_roof_frame() translate([0, 0, -2.3]) cube([15.0, 11.0, 1.6], center=true);
    // Guition JC4880P443C 4.3" landscape display + active area + OV02C10 camera
    v2_screen_frame() {
        color("#0B3D2E") translate([-ls_pcb_t/2, 0, 0]) cube([ls_pcb_t, ls_pcb_w, ls_pcb_h], center=true);
        color("#0E3A52") translate([0.1, 0, 0]) cube([0.4, ls_act_w, ls_act_h], center=true);
        // Cute landscape demo eyes
        color("#7FE7FF") for (sy = [-19, 19]) translate([0.4, sy, 2])
            rotate([90, 0, 90]) linear_extrude(height=0.2)
                polygon([[-9,-7],[9,-7],[11,3],[6,10],[-6,10],[-11,3]]);
        // OV02C10 camera lens (built into front glass on side edge of landscape JC4880P443C_I_W_Y)
        color("#111111") translate([0.5, ls_cam_yl, ls_cam_zl]) rotate([0, 90, 0]) cylinder(d=5.5, h=3.2);
    }
}

// Existing v7/v3 COMPLETE 4-bar legs & wheels in torso-local coords (hip at X=0, Z=-36)
module v2_legs_ref() {
    dz = -36.0 - hip_z;
    for (side = [-1, 1]) {
        // 1. Real thigh link (hip -> knee)
        translate([0, side * thigh_y, -36.0])
            rotate([90, 90 + crouch_deg, 0])
                thigh_link(side=side);

        // 2. Real 4-bar tie rod (upper torso anchor -> lower shin bellcrank pin)
        upper_x = tie_anchor_x;
        upper_z = tie_anchor_z - 36.0;
        lower_x = (knee_x - hip_x) + crank_r * sin(shin_deg + crank_delta);
        lower_z = (knee_z + dz) - crank_r * cos(shin_deg + crank_delta);
        tie_ang = atan2(-(lower_z - upper_z), lower_x - upper_x);
        translate([upper_x, side * tie_y, upper_z])
            rotate([90, tie_ang, 0])
                tie_rod();

        // 3. Real eccentric shin + JGB37-520 motor holder collar (knee -> wheel axle)
        translate([knee_x - hip_x, side * shin_y, knee_z + dz])
            rotate([90, 90 - shin_deg, 0])
                shin_motor_mount(side=side);

        // 4. Shaft coupling + 67 mm robot wheel
        translate([axle_x - hip_x, side * (wheel_y - 7.75), axle_z + dz])
            shaft_coupling_ref();
        translate([axle_x - hip_x, side * wheel_y, axle_z + dz])
            wheel_ref();
    }
}

// --- TOP-LEVEL DISPATCH ---
if (part_2v2 == "torso") translate([0, 0, 56.0]) rotate([0, -90, 0]) torso_2v2();   // rear face flat on Z=0
if (part_2v2 == "bezel") translate([0, 0, bz_t_front]) rotate([0, 90, 0]) screen_bezel_2v2(); // face flat on Z=0
if (part_2v2 == "lid")   translate([0, 0, 56.0]) rotate([0, -90, 0]) torso_lid_2v2(); // rear face flat on Z=0
if (part_2v2 == "tray")  translate([0, 0, -56.0]) rotate([0, 90, 0]) rear_tray_2v2(); // backplate flat on Z=0, shelf UP

if (part_2v2 == "plate") {
    // All 4 print-ready parts laid out on Z=0 (for visual check!)
    translate([-85,  45, 56.0]) rotate([0, -90, 0]) torso_2v2();
    translate([ 85,  55, bz_t_front]) rotate([0, 90, 0]) screen_bezel_2v2();
    translate([-85, -80, 56.0]) rotate([0, -90, 0]) torso_lid_2v2();
    translate([ 85, -90, -56.0]) rotate([0, 90, 0]) rear_tray_2v2();
}

if (part_2v2 == "assembled") {
    torso_2v2();
    v2_screen_frame() screen_bezel_2v2();
    torso_lid_2v2();
    rear_tray_2v2();
    if (show_2v2_elec) v2_elec_preview();
    if (show_legs) v2_legs_ref();
}

if (part_2v2 == "cutaway") {
    difference() {
        union() {
            torso_2v2();
            v2_screen_frame() screen_bezel_2v2();
            torso_lid_2v2();
        }
        translate([-100, -150, -100]) cube([250, 150, 250]);
    }
    if (show_2v2_elec) v2_elec_preview();
}
