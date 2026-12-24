// ============================================================================
// v6 TORSO - prints LYING ON ITS FRONT FACE (hatch facing up)
// ----------------------------------------------------------------------------
// Same mounting coordinates as v4. Printed this way the shelf, LiPo deck and
// cavity roof are upright walls, so they stay built in and need no support.
// Anything that stuck out sideways now has a 45-degree ramp toward the front.
// Export:  openscad -D part="torso" -D show_electronics=false torso_v6.scad
//          (robot coordinates; rotate([0,90,0]) to lay it on the front face)
// ============================================================================
include <robot_assembly.scad>

front_x = 56;   // flat front face (= print bed)

// --- 35 kg servo, from the seller drawing of the one being bought -------------
// case 40.2 x 20.2; ears 54.3 long, 4 slots on 48 x 10; ear underside 28.4 above the
// case bottom, ear ~3.2 thick; case top 10.7 and shaft tip 15 above the ear;
// 46.5 overall including the shaft; shaft 10 mm from one end of the case.
sv_hole   = 24;      // half of the 48 mm hole spacing
sv_shift  = 10;      // case centre sits 10 mm ahead of the hip axis (shaft at X=0)
sv_seat   = 60;      // |Y| of the wall face the ears pull against (from inside)
sv_bottom = sv_seat - 31.6;   // |Y| of the case bottom when seated
sv_z      = -36;
pillar_y  = 16;      // LiPo pillars, inboard so a servo can be slid in past them
pack_l    = 116;     // longest 3S 2200 pack accepted
buck_fit  = 29;      // Mini560 = 29, Mini560 PRO = 33 (change this to match yours)
clip_grab = 0.6;     // how far each clip hooks over a part: more = tighter click
shelf_top = 8.5;
esp_rest  = 5.8;     // ESP32 underside above the shelf
buck_rest = 4;       // air gap under each converter
buck_x    = 29.5;

// thin slab in the YZ plane from a list of [y, z] points, corners rounded by r
module yz_slab(x, pts, t=1, r=0.01) {
    translate([x, 0, 0]) rotate([0, -90, 0]) linear_extrude(height=t)
        offset(r=r) offset(delta=-r) polygon([for (p = pts) [p[1], p[0]]]);
}

// outer shell: v4 body with a flat front face and 45-degree chamfers around it
module v6_outer() {
    hull() {
        chamfer_body(torso_d, torso_w, torso_h, r=18, taper=0.85);
        yz_slab(front_x, [[-50,-56], [50,-56], [56,-38], [56,38], [53,56], [-53,56], [-56,38], [-56,-38]], r=7);
        yz_slab(47, [[-55,-64], [55,-64], [65,-35], [65,35], [60,64], [-60,64], [-65,35], [-65,-35]], r=3);
    }
}

module v6_cavity() {
    hull() {
        torso_cavity();
        yz_slab(front_x - wall, [[-48,-54.5], [48,-54.5], [54.5,-37], [54.5,37], [51.5,54.5], [-51.5,54.5], [-54.5,37], [-54.5,-37]], r=5);
        yz_slab(45.5, [[-52,-61], [52,-61], [62,-33], [62,33], [57,61], [-57,61], [-62,33], [-62,-33]], r=2);
    }
}

// everything cut for one servo (side = +1 / -1)
module v6_servo_cut(side) {
    translate([sv_shift, 0, sv_z]) {
        // room inside for the case and ears, up to the seat face
        translate([0, side * (sv_seat + 27)/2, 0]) cube([57, sv_seat - 27, 21.4], center=true);
        // slanted end of that room: prints without support
        translate([0, 0, -10.7]) linear_extrude(height=21.4) polygon([[-28.4, side*60], [-28.4, side*55], [-33.4, side*55]]);
        // case nose passes out through wall and side cover
        translate([0, side * 68, 0]) rotate([90, 0, 0]) rrect(41.2, 21.2, 20, r=0.5);
        // relief for the small ribs on top of the ears
        translate([0, side * (sv_seat + 1.4), 0]) cube([53, 3, 4], center=true);
        // 4x M3 from outside, head recessed, nut on the inside of the ear
        for (sx = [-sv_hole, sv_hole]) for (sz = [-5, 5]) translate([sx, side * 68, sz]) rotate([90, 0, 0]) {
            cylinder(d=3.4, h=20, center=true);
            translate([0, 0, side > 0 ? -10 : 0]) cylinder(d=5.9, h=10);   // 5.5 head; leaves a 0.45 mm wall to the case opening
        }
    }
}

// flat seat behind all four servo ears (the shell wall itself slopes away at the top)
module v6_servo_seat(side) {
    color("#262D35") difference() {
        intersection() {
            v6_outer();
            translate([sv_shift, side * 60, sv_z]) hull() {
                translate([-29, side > 0 ? 0 : -4, -11.2]) cube([58, 4, 22.4]);
                translate([-29, side > 0 ? 3.8 : -4, -11.2]) cube([62, 0.2, 22.4]);
            }
        }
        v6_servo_cut(side);
    }
}

// shallow styling grooves in the front face (print fine face-down)
module v6_front_grooves() {
    translate([front_x - 0.8, 0, -34]) rotate([0, -90, 0]) mirror([0, 0, 1]) linear_extrude(height=2) {
        // chin frame around the sensor window
        difference() {
            offset(r=4) square([18, 38], center=true);
            offset(r=2.6) square([18, 38], center=true);
        }
    }
}
// round post standing on a floor/shelf, with a 45-degree ramp toward the front
module v6_post(x, y, z0, h, d) {
    hull() {
        translate([x, y, z0]) cylinder(d=d, h=h);
        translate([x + h, y - d/2, z0]) cube([0.2, d, 0.2]);
    }
}

// Snap clip: a thin arm standing on the shelf that bends in Y. Printed face-down,
// both the arm and its bending lie within the layers, so it flexes without splitting.
// x,w = position and width along X; y = face touching the part; dir = outward side;
// top = height of the part's top above the shelf.
module v6_clip(x, w, y, dir, top, grab=clip_grab, t=1.3) {
    h = top + 0.15;
    translate([0, y, shelf_top - 0.1]) mirror([0, dir < 0 ? 1 : 0, 0]) {
        translate([x - w/2, 0, 0]) rotate([90, 0, 90]) linear_extrude(height=w)
            polygon([[0,0], [0,h], [-grab,h+0.2], [-grab,h+0.7], [0.3,h+2.2], [t,h+2.2], [t,0.9], [t+0.8,0]]);
        hull() {   // sloped front edge so the arm starts on the shelf
            translate([x + w/2 - 0.2, 0, 0]) cube([0.2, t, h + 2.2]);
            translate([x + w/2 + 0.6*(h + 2.2), 0, 0]) cube([0.1, t, 0.2]);
        }
    }
}

module v6_shelf() {
    z = 7.0;
    difference() {
        union() {
            // deck (front edge runs into the front wall)
            intersection() {
                union() {
                    translate([33.25, 0, z])   cube([45.5, 127.0, 3], center=true);
                    translate([-16, -46.0, z]) cube([56.0, 35.0, 3], center=true);
                    translate([-16,  46.0, z]) cube([56.0, 35.0, 3], center=true);
                    translate([0, 0, z - 1.5]) linear_extrude(height=3)
                        polygon([[-32,-29], [16,-29], [16,-28.4], [-5,-7], [-32,-7]]);
                }
                v6_outer();
            }
            // MPU-6050: screwed down (it must not move)
            for (iy = [-7.6, 7.6]) v6_post(24, iy, 8.4, 2.1, 5.5);
            translate([14.0, -7, 8.4]) hull() { cube([2.0, 14.0, 2.1]); cube([4.2, 14.0, 0.1]); }
            for (iy = [-7.6, 7.6]) hull() { translate([24, iy, 8.4]) cylinder(d=5.5, h=2.1); translate([28.8, iy - 1.5, 8.4]) cube([0.2, 3, 0.1]); }

            // ESP32, pins up: 4 edge rests + clips on its two short ends
            for (r = [[-12.7, -58], [-12.7, -41], [9.8, -58], [9.8, -14.5]]) hull() {
                translate([-19 + r[0], r[1], 8.4]) cube([2.9, 4.5, esp_rest + 0.1]);
                translate([-19 + r[0] + 2.9 + 4.5, r[1], 8.4]) cube([0.2, 4.5, 0.2]);
            }
            v6_clip(-19, 10, -34 + mcu_l/2 + 0.2, 1, esp_rest + 1.6, 0.6, 1.2);
            v6_clip(-19 + 8.4, 4.0, -34 - mcu_l/2 - 0.2, -1, esp_rest + 1.6, 0.6, 1.2);
            v6_clip(-19 - 12, 2.6, -34 - mcu_l/2 - 0.2, -1, esp_rest + 1.6, 0.6, 1.2);

            // UBEC: 4 side clips + low corner stops
            for (d = [-1, 1]) {
                for (x = [-33, -9]) v6_clip(x, 8, 42 + d*(ubec_w/2 + 0.2), d, ubec_h, 0.8, 1.4);
                // stops, slanted so they print without support
                translate([9.3, 42 + d*6.5 - 1.5, 8.4]) hull() { cube([1.4, 3, 2.0]); cube([3.6, 3, 0.1]); }
                translate([-43.6, 42 + d*6.5 - 1.5, 8.4]) hull() { cube([2.3, 3, 0.1]); cube([0.4, 3, 2.0]); }
            }

            // Mini560 converters: raised rests with end stops + a clip each side
            for (by = [-35, 35]) for (d = [-1, 1]) {
                bl = buck_fit + 1.2;
                hull() {
                    translate([buck_x - bl/2 - 1.6, by + d*7 - 1, 8.4]) cube([bl + 3.2, 2, buck_rest + 0.1]);
                    translate([buck_x + bl/2 + 1.6 + 2.4, by + d*7 - 1, 8.4]) cube([0.1, 2, 0.2]);
                }
                translate([buck_x + bl/2, by + d*7 - 1, 8.4]) cube([1.6, 2, buck_rest + 2.4]);
                translate([buck_x - bl/2 - 2.4, by + d*7 - 1, 8.4]) hull() { cube([2.4, 2, buck_rest + 0.2]); cube([0.4, 2, buck_rest + 2.2]); }
                v6_clip(buck_x, 8, by + d*(buck_w/2 + 0.2), d, buck_rest + buck_h, 0.6, 1.2);
            }
        }
        // cable slots
        for (cy = [-51, 51]) translate([29, cy, z]) rrect(18, 7, 5, r=3);
        for (cy = [-17, 17]) translate([0, cy, z - 2.5]) linear_extrude(height=5) polygon([[20.5,-5.5],[20.5,5.5],[16.5,5.5],[11.5,0.5],[11.5,-0.5],[16.5,-5.5]]);
        // MPU pilots
        for (iy = [-7.6, 7.6]) translate([24, iy, 9.5]) cylinder(d=2.7, h=3.0, center=true);
        // labels
        for (l = [[39.5, 0, "MPU6050", 4.0, -90], [-19, -26, "ESP32", 4.2, 0], [-20, 42, "UBEC 6V", 4.2, 0]])
            translate([l[0], l[1], z + 1.5]) rotate([0, 0, l[4]]) linear_extrude(height=1.2, center=true)
                text(l[2], size=l[3], halign="center", valign="center", font="Liberation Sans:style=Bold");
    }
}

// Small piece to test the click on your printer: one Mini560 seat, same print direction
module v6_clip_test() {
    intersection() { v6_shelf(); translate([31, 35, 10]) cube([48, 25.5, 40], center=true); }
    translate([53, 22.25, 0]) cube([2, 25.5, 22]);
}
module v6_lipo_deck() {
    // pillars run forward into the front wall so they start on the bed side
    intersection() {
        for (py = [-pillar_y, pillar_y]) translate([18, py - 2, -61.2]) cube([front_x - wall - 18 + 0.5, 4, 36.9]);
        v6_outer();
    }
    difference() {
        intersection() {
            translate([7.5, -70, -24.5]) cube([front_x - 7.5, 140, 2.5]);
            v6_outer();
        }
        // strap slot: strap goes down here, under the deck, up over the rear edge
        translate([50, 0, -23.25]) cube([3, 22, 5], center=true);
        translate([27.5, 0, -22.0]) rotate([0, 0, -90]) linear_extrude(height=1.2, center=true)
            text("3S LIPO", size=4.8, halign="center", valign="center", font="Liberation Sans:style=Bold");
    }
    translate([45.7, -32, -22.2]) cube([2.5, 64, 5.2]);           // front lip
    translate([7.5, -32, -22.2]) cube([2.0, 64, 1.7]);            // low rear lip
    for (s = [-1, 1]) translate([17.5, s > 0 ? pack_l/2 : -pack_l/2 - 2.5, -22.2]) cube([20, 2.5, 5.2]);
}
module v6_lid_bosses() {
    // 4 rear bosses, ramped into the side wall
    intersection() {
        v6_outer();
        for (ly = [-46, 46]) for (lz = [-42, 40]) difference() {
            hull() {
                translate([-46.5, ly, lz]) rotate([0, 90, 0]) cylinder(d=8.5, h=10);
                translate([-46.5, ly > 0 ? ly : ly - 15, lz - 5]) cube([10, 15, 10]);
                translate([-21.5, ly > 0 ? ly + 14.8 : ly - 15, lz - 5]) cube([0.2, 0.2, 10]);
            }
            translate([-41.5, ly, lz]) rotate([0, 90, 0]) cylinder(d=2.8, h=11.0, center=true);
        }
    }
    // 2 top-rear bosses, ramped up into the roof
    for (ty = [-24, 24]) difference() {
        hull() {
            translate([-10.5, ty, 48.5]) cylinder(d=8.5, h=8.15);
            translate([8, ty - 4.25, 61]) cube([0.2, 8.5, 0.6]);
            translate([-4.1, ty - 4.25, 61]) cube([0.2, 8.5, 0.6]);
        }
        // keep the lid deck clear: nothing above the boss shoulder inside the hatch
        translate([-24.2, ty - 10, 56.65]) cube([20, 20, 10]);
        translate([-10.5, ty, 52.575]) cylinder(d=2.8, h=9.5, center=true);
    }
}

// --- floor sensor: second VL53L0X in the front-bottom chamfer, looking 48 degrees down ---
// Board drops in from OUTSIDE, 2x M3 x 8 from outside; wires go in through the middle.
// Local frame: origin on the chamfer, +Z out of the body along the laser, Y = robot Y.
fs_tilt = atan(9/8);          // the chamfer runs from [56,-56] to [47,-64]
fs_seat = 5.2;                // board back sits this far below the chamfer
module v6_floor_frame() { translate([51.5, 0, -60]) rotate([0, 90 + fs_tilt, 0]) children(); }
module v6_floor_cut() {
    v6_floor_frame() {
        translate([-10, -13.9, -1.2]) cube([20, 27.8, 10]);                // shallow step, keeps the pocket edges thick
        translate([-5.7, -12.9, -fs_seat]) cube([11.4, 25.8, 10]);      // pocket for the 25 x 10.7 board
        translate([-4.6, -7.2, -20]) cube([9.2, 14.4, 20]);             // wires
        for (y = [-9.75, 9.75]) translate([0, y, -fs_seat - 6.6]) cylinder(d=2.7, h=10);
    }
}
module v6_floor_mount() {
    difference() {
        intersection() {
            v6_floor_frame() translate([-8, -15.5, -fs_seat - 7.6]) cube([16, 31, fs_seat + 7.6]);
            v6_outer();
        }
        v6_floor_cut();
    }
}

module torso() {
    board_cx = -14.5;
    difference() {
        union() {
            color("#38424D") v6_outer();
            color("#262D35") for (side = [-1, 1]) {
                // side armour / servo cover, front edge ramped
                hull() {
                    translate([sv_shift, side * 64, sv_z]) rotate([90, 0, 0]) rrect(66, 38, 20, r=8);
                    translate([50, side * 58, sv_z]) cube([0.2, 8, 34], center=true);
                }
                // tie-rod anchor gusset, ramped
                intersection() {
                    hull() {
                        translate([tie_anchor_x, side * (torso_w/2 - 2), tie_anchor_z - 36])
                            rotate([90, 0, 0]) cylinder(d=22, h=12, center=true);
                        translate([tie_anchor_x, side * (tie_y - 6.0), tie_anchor_z - 36])
                            rotate([90, 0, 0]) cylinder(d=16, h=5, center=true);
                        translate([tie_anchor_x + 14, side * (torso_w/2 - 2), tie_anchor_z - 36])
                            rotate([90, 0, 0]) cylinder(d=14, h=2, center=true);
                    }
                    translate([tie_anchor_x, side * 70, 0]) cube([52, 60, torso_h], center=true);
                }
            }
            // neck clevis base + pivot ears with front ramp
            color("#262D35") {
                translate([20, 0, torso_h/2 - 4]) rrect(44, 52, 8, r=10);
                for (side = [-1, 1]) hull() {
                    translate([20, side * 15, torso_h/2 + 10]) rotate([90, 0, 0]) {
                        cylinder(d=22, h=6, center=true);
                        translate([0, -10, 0]) cylinder(d=26, h=6, center=true);
                    }
                    translate([46.5, side * 15, torso_h/2 - 0.5]) cube([0.2, 6, 1], center=true);
                }
            }
            // rear tray rails (unchanged from v4)
            color("#262D35") for (sy = [-40, 40]) {
                hull() {
                    translate([-36, sy, torso_h/2 - 4]) cube([28, 14, 8], center=true);
                    translate([-68, sy, torso_h/2 + 2]) cube([48, 14, 4], center=true);
                }
                translate([-62, sy, torso_h/2 + 5.0]) cube([8.0, 4.0, 2.0], center=true);
                translate([-82, sy, 62.0]) cylinder(d=12.0, h=4.0, center=true);
                translate([-42, sy, 66.0]) cylinder(d=12.0, h=4.0, center=true);
                translate([0, sy, 0]) rotate([90, 0, 0]) linear_extrude(height=4.0, center=true)
                    polygon([[-48, 57.2], [-48, 64], [-86, 64]]);
            }
        }

        v6_cavity();
        torso_hatch_volume(clr=0.0);

        for (side = [-1, 1]) v6_servo_cut(side);
        v6_front_grooves();
        v6_floor_cut();
        // tie-rod anchor holes
        for (side = [-1, 1]) translate([tie_anchor_x, side * (tie_y - 2), tie_anchor_z - 36])
            rotate([90, 0, 0]) cylinder(d=4.2, h=54, center=true);
        // slot for the upper tie-rod M4 nyloc nut: push the nut up from below, 5 mm wall stays outside it
        for (side = [-1, 1]) translate([tie_anchor_x, side * 79.0, tie_anchor_z - 36]) {
            rotate([90, 30, 0]) cylinder(d=7.3/cos(30), h=6.0, center=true, $fn=6);
            translate([0, 0, -10]) cube([7.3, 6.0, 20], center=true);
        }
        // get-up skid screws, from below
        for (px = [-28, 34]) for (s = [-1, 1]) translate([px, s*34, -65]) cylinder(d=2.8, h=11.5);
        // front ToF window, now flush in the front face (between the two sensor bosses)
        translate([front_x, 0, -34]) cube([12, 13, 11], center=true);
        // neck pivot + cable pass-through
        translate([20, 0, torso_h/2 + 12]) rotate([90, 0, 0]) cylinder(d=4.2, h=46, center=true);
        translate([9, 0, torso_h/2 - 4]) rrect(12, 16, 20, r=5);
        // ESP32 USB window
        translate([-19, -(torso_w/2 - 2), 14.8]) rotate([90, 0, 0]) rrect(16.0, 11.0, 14, r=2.5);
        // tray pilots
        for (rx = [-82, -42]) for (ry = [-40, 40])
            translate([rx, ry, torso_h/2 + 0.5]) cylinder(d=2.8, h=9.0, center=true);
        // side louvers
        for (side = [-1, 1]) for (vz = [-4, 12, 28])
            translate([14, side * (torso_w/2 - 2), vz]) rotate([0, -24, 0]) rrect(26, 9, 5, r=2);
        // labels
        translate([-14.5, 0, -61.0]) rotate([0, 0, -90]) linear_extrude(height=1.4, center=true)
            text("XY-160D", size=5.5, halign="center", valign="center", font="Liberation Sans:style=Bold");
        translate([-19, -(torso_w/2), 24.5]) rotate([90, 0, 0]) linear_extrude(height=1.4, center=true)
            text("USB", size=4.5, halign="center", valign="center", font="Liberation Sans:style=Bold");
    }

    color("#4A5664") v6_lid_bosses();
    for (side = [-1, 1]) v6_servo_seat(side);

    // ramp under the lip below the rear hatch
    color("#38424D") intersection() {
        v6_outer();
        translate([0, 48, 0]) rotate([90, 0, 0]) linear_extrude(height=96)
            polygon([[-53, -62], [-53, -52.4], [-47, -52.4], [-37.4, -62]]);
    }

    // XY-160D standoffs on the floor
    color("#4A5664") for (mx = [board_cx - driver_pitch/2, board_cx + driver_pitch/2])
        for (my = [-driver_pitch/2, driver_pitch/2]) difference() {
            v6_post(mx, my, -61.2, 9.2, 7.0);
            translate([mx, my, -56.5]) cylinder(d=2.8, h=10.0, center=true);
        }

    // posts for the get-up skids (skids_v1.scad): M3 x 14 from below
    color("#4A5664") for (px = [-28, 34]) for (s = [-1, 1]) difference() {
        v6_post(px, s*34, -61.2, 9.2, 8);
        translate([px, s*34, -65]) cylinder(d=2.8, h=11.5);
    }

    // front ToF sensor bosses: 25 x 10.7 board screws on from behind, face at X=50
    color("#4A5664") for (vy = [-9.75, 9.75]) difference() {
        translate([50, vy, -34]) rotate([0, 90, 0]) cylinder(d=5.5, h=front_x - wall - 50 + 0.5);
        translate([49.5, vy, -34]) rotate([0, 90, 0]) cylinder(d=2.7, h=5.3);
    }
    color("#4A5664") v6_floor_mount();
    color("#262D35") v6_lipo_deck();
    color("#262D35") v6_shelf();
}

// --- real parts, for the fit view and assembly preview ----------------------
// Seen from the hip: case centre is 10 mm ahead of the shaft.
module servo_35kg_ref() {
    translate([0, 0, sv_bottom - servo_y]) {
        color("#1A1A1A") translate([sv_shift, 0, 21.15]) cube([40.2, 20.2, 42.3], center=true);
        color("#2E86AB") translate([sv_shift, 0, 18]) cube([40.3, 20.3, 14], center=true);
        color("#1A1A1A") translate([sv_shift, 0, 30.0]) difference() {
            cube([54.3, 20.2, 3.2], center=true);
            for (x = [-sv_hole, sv_hole]) for (y = [-5, 5]) translate([x, y, 0]) cylinder(d=4.3, h=5, center=true);
        }
        color("#D4AF37") cylinder(d=5.9, h=46.6);
    }
}

module v6_parts() {
    for (side = [-1, 1]) translate([0, side * servo_y, sv_z]) rotate([side > 0 ? -90 : 90, 0, 0]) servo_35kg_ref();
    color("#0E7A46") translate([-14.5, 0, -44]) cube([55, 55, 16], center=true);        // XY-160D
    color("#1E6091") translate([27.7, 0, -9.5]) cube([35, 110, 25], center=true);       // 3S LiPo
    color("#222222") translate([-19, -34, 15.1]) cube([25.4, 48.26, 1.6], center=true); // ESP32
    color("#1F4E78") translate([19, 0, 11.3]) cube([16, 21, 1.6], center=true);         // MPU-6050
    color("#C0392B") translate([-16, 42, 13.5]) cube([50, 17, 10], center=true);        // UBEC
    color("#27AE60") for (y = [-35, 35]) translate([buck_x, y, 15.2]) cube([29, 18, 5.4], center=true);
    color("#8E44AD") translate([48, 0, -34]) cube([4, 25, 10.7], center=true);          // front ToF
    color("#8E44AD") v6_floor_frame() translate([-5.35, -12.5, -fs_seat]) cube([10.7, 25, 2.6]);  // floor ToF
}

module torso_fasteners() {
    for (ly = [-46, 46]) for (lz = [-42, 40])
        translate([-50.5, ly, lz]) rotate([0, -90, 0]) shcs(d=3, len=12);
    for (ty = [-24, 24]) translate([-10.5, ty, 59.5]) shcs(d=3, len=10);
    // servo screws: M3 x 16 from outside, M3 nut on the inside of the ear
    for (side = [-1, 1]) for (sx = [-sv_hole, sv_hole]) for (sz = [-5, 5])
        translate([sv_shift + sx, side * 68, sv_z + sz]) rotate([side > 0 ? -90 : 90, 0, 0]) shcs(d=3, len=16);
}