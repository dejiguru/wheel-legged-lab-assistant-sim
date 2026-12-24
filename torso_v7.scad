// Torso v7: the v6 body with the look of head v2 (cut corners, bevels, face lines, fins).
// Every mounting point, the shelf, the battery deck and all sensors are those of v6.
// Prints like v6: torso lying on its front face, lid lying on its rear face.
// Look: open this file and press F5.  Export: -D v7_part="torso" or "lid"
include <head_v2.scad>
part = "none";
show_electronics = false;
v7_part = "view";      // view | torso | lid | none

// half outlines (y, z), like HP and HQ of the head
BF = [[37,56],[50,43],[56,28],[56,-28],[50,-45],[40,-56]];   // front face, x = 56
BM = [[44,64],[59,49],[65,32],[65,-30],[58,-52],[47,-64]];   // main body, x = -42 .. 47
BR = [[41,57],[53,45],[57,28],[57,-28],[52,-47],[43,-57]];   // rear face, x = -56

module v6_outer()  hull() { hs(BF, 55.9, 56);        hs(BM, -42, 47);      hs(BR, -56, -55.9); }
module v6_cavity() {
    hull() { hs(BF, 52.9, 53, wall);  hs(BM, -41, 45.5, wall); hs(BR, -53, -52.9, 3.5); }   // 3.5: same as the rear opening, no ledge
    // upper side walls: 2 mm instead of 3, no screws there. The slanted end needs no support
    intersection() {
        hull() { hs(BM, -13, 42, 2); hs(BM, -15, 43.5, wall); }
        for (s = [-1, 1]) translate([-20, s*57 - 13, 12]) cube([70, 26, 47]);
    }
}
module torso_cavity() v6_cavity();

// rear opening follows the new rear outline; the service deck on top is unchanged
module torso_hatch_volume(clr=0.0) {
    intersection() {
        translate([-51, 0, 2.5]) rotate([0, 90, 0]) rrect(109 + 2*clr, 108 + 2*clr, 24, r=2);
        union() {
            hs(BR, -64, -38, 3.5 - clr);
            translate([-64, -32 - clr, 40]) cube([26, 64 + 2*clr, 20]);   // joins the rear panel to the top deck
        }
    }
    translate([-31.5 + clr/2, 0, 61.5]) rrect(53 + clr, 64 + 2*clr, 16, r=6);
}

module v7_oct(w, h, c) polygon([[-w+c,h],[w-c,h],[w,h-c],[w,-h+c],[w-c,-h],[-w+c,-h],[-w,-h+c],[-w,h-c]]);
module v7_front(depth) translate([front_x - depth, 0, 0]) rotate([90, 0, 90]) linear_extrude(height=depth + 1) children();

// engraved line with slanted sides: prints on the bed without support inside
module v7_engrave() for (i = [0:2]) v7_front(0.4 + 0.3*i) offset(delta=-0.3*i) children();

module v6_front_grooves() {
    v7_engrave() {
        for (s = [-1, 1]) {
            line2([[s*28,50],[s*35,50],[s*45,40],[s*50.5,26],[s*50.5,0],[s*44,-10],[s*44,-36],[s*36,-49]], 2.0);
            line2([[s*17.5,18],[s*31,18],[s*38,11],[s*38,-8],[s*29,-17]], 1.8);
        }
        translate([0, 18]) difference() { circle(r=16, $fn=6); circle(r=14, $fn=6); }   // chest hexagon, like the one on the head
        translate([0, 18]) difference() { circle(r=9.5, $fn=6); circle(r=7.7, $fn=6); }
        translate([0, -34]) difference() { v7_oct(21, 14, 6); v7_oct(19.2, 12.2, 5.3); } // frame round the laser
    }
    // chest vents, same slashes as the cheeks
    v7_front(6) for (s = [-1, 1]) for (i = [0:2]) line2([[s*22, 24 + 7*i], [s*31, 30 + 7*i]], 2.6);
}

// side armour over the servo, cut like the cheek plates. Stays inside |Y| = 74, as before
module v7_armour() hull() {
    xz(56, 65)     polygon([[44,-18],[32,-4],[-12,-4],[-27,-19],[-27,-48],[-19,-56],[34,-56],[44,-46]]);
    xz(73.9, 74)   polygon([[36,-20],[29,-10],[-10,-10],[-22,-21],[-22,-46],[-16,-52],[30,-52],[36,-46]]);
    translate([50, 50, -41]) cube([0.2, 7, 20]);       // starts inside the bevel, so nothing hangs
}
// swept-back shoulder fin, the small brother of the antenna fins
module v7_fin() hull() {
    xz(49, 58)   polygon([[34,42],[14,62],[4,64],[4,42]]);
    xz(51, 55.5) polygon([[37,43],[14,66],[4,69],[4,43]]);
}

module torso() {
    difference() {
        union() {
            color("#4A5664") v6_outer();
            for (s = [-1, 1]) mirror([0, s < 0 ? 1 : 0, 0]) {
                color("#2B3440") v7_armour();
                color("#2E86AB") v7_fin();
                // tie-rod anchor, same place and size, eight-sided
                color("#262D35") intersection() {
                    hull() {
                        translate([tie_anchor_x, torso_w/2 - 2, tie_anchor_z - 36]) rotate([90, 22.5, 0]) cylinder(d=22/cos(22.5), h=12, center=true, $fn=8);
                        translate([tie_anchor_x, tie_y - 6, tie_anchor_z - 36]) rotate([90, 22.5, 0]) cylinder(d=16/cos(22.5), h=5, center=true, $fn=8);
                        translate([front_x - 0.2, 56, tie_anchor_z - 36 - 6]) cube([0.2, 15, 14]);   // toe: starts on the print bed
                    }
                    translate([tie_anchor_x, 70, 0]) cube([52, 60, torso_h], center=true);
                }
            }
            // neck base + pivot ears
            color("#262D35") {
                translate([20, 0, torso_h/2 - 8]) linear_extrude(height=8) v7_oct(22, 26, 9);
                for (side = [-1, 1]) hull() {
                    translate([20, side * 15, torso_h/2 + 10]) rotate([90, 0, 0]) {
                        cylinder(d=22, h=6, center=true);
                        translate([0, -10, 0]) cylinder(d=26, h=6, center=true);
                    }
                    translate([46.5, side * 15, torso_h/2 - 0.5]) cube([0.2, 6, 1], center=true);
                }
            }
            // rear tray rails, unchanged
            color("#262D35") for (sy = [-40, 40]) {
                hull() {
                    translate([-36, sy, torso_h/2 - 4]) cube([28, 14, 8], center=true);
                    translate([-9, sy - 5, 58]) cube([0.2, 9.5, 3.8]);          // ramps: without them each small edge needs a tower of support
                    translate([-68, sy, torso_h/2 + 2]) cube([48, 14, 4], center=true);
                }
                hull() {
                    translate([-66, sy - 2, 67]) cube([6.1, 4, 3]);
                    translate([-58.2, sy - 2, 67]) cube([0.2, 4, 0.9]);
                }
                hull() {
                    translate([-82, sy, 62.0]) cylinder(d=12.0, h=4.0, center=true);
                    translate([-68, sy - 5, 63.8]) cube([0.2, 10, 0.2]);
                }
                hull() {
                    translate([-42, sy, 66.0]) cylinder(d=12.0, h=4.0, center=true);
                    translate([-29, sy - 4, 64]) cube([0.2, 8, 1.2]);
                }
                translate([0, sy, 0]) rotate([90, 0, 0]) linear_extrude(height=4.0, center=true)
                    polygon([[-48, 57.2], [-48, 64], [-86, 64]]);
            }
        }
        v6_cavity();
        torso_hatch_volume(clr=0.0);
        for (side = [-1, 1]) v6_servo_cut(side);
        v6_front_grooves();
        v6_floor_cut();
        for (side = [-1, 1]) {
            // tie-rod bolt and the slot for its nut
            translate([tie_anchor_x, side * (tie_y - 2), tie_anchor_z - 36]) rotate([90, 0, 0]) cylinder(d=4.2, h=54, center=true);
            translate([tie_anchor_x, side * 79.0, tie_anchor_z - 36]) {
                rotate([90, 30, 0]) cylinder(d=7.3/cos(30), h=6.0, center=true, $fn=6);
                translate([0, 0, -10]) cube([7.3, 6.0, 20], center=true);
            }
            // side vents: slashes like the cheeks
            mirror([0, side < 0 ? 1 : 0, 0]) xz(55, 70) for (i = [0:2]) line2([[27 - 10*i, 9], [13 - 10*i, 27]], 4.4);
            // get-up skid screws, from below
            for (px = [-28, 34]) translate([px, side*34, -65]) cylinder(d=2.8, h=11.5);
        }
        // front laser window, opens outwards so it does not block the view
        hull() {
            translate([front_x - 4, 0, -34]) cube([1.9, 13, 11], center=true);
            v7_front(0) translate([0, -34]) v7_oct(8, 7, 2.5);
        }
        // neck pivot + cables
        translate([20, 0, torso_h/2 + 12]) rotate([90, 0, 0]) cylinder(d=4.2, h=46, center=true);
        translate([9, 0, torso_h/2 - 4]) rrect(12, 16, 20, r=5);
        // ESP32 USB window
        translate([-19, -(torso_w/2 - 2), 14.8]) rotate([90, 0, 0]) linear_extrude(height=14, center=true) v7_oct(8, 5.5, 2.5);
        for (rx = [-82, -42]) for (ry = [-40, 40]) translate([rx, ry, torso_h/2 + 0.5]) cylinder(d=2.8, h=9.0, center=true);
        translate([-14.5, 0, -61.0]) rotate([0, 0, -90]) linear_extrude(height=1.4, center=true)
            text("XY-160D", size=5.5, halign="center", valign="center", font="Liberation Sans:style=Bold");
        translate([-19, -(torso_w/2), 24.5]) rotate([90, 0, 0]) linear_extrude(height=1.4, center=true)
            text("USB", size=4.5, halign="center", valign="center", font="Liberation Sans:style=Bold");
    }
    v7_inside();
}

// everything inside is v6
module v7_inside() {
    color("#4A5664") v6_lid_bosses();
    for (side = [-1, 1]) v6_servo_seat(side);
    // thin rib that carries the roof of each servo opening while printing: SNAP IT OUT with pliers before fitting the servo
    color("#D08A2E") for (side = [-1, 1]) translate([-10.8, side*67 - 6.5, sv_z - 0.4]) cube([41.6, 13, 0.8]);
    color("#38424D") intersection() {   // ramp under the lip below the rear hatch
        v6_outer();
        translate([0, 53, 0]) rotate([90, 0, 0]) linear_extrude(height=106)
            polygon([[-53, -62], [-53, -52], [-47, -52], [-37, -62]]);
    }
    color("#4A5664") for (mx = [-1, 1]) for (my = [-1, 1]) difference() {
        v6_post(-14.5 + mx*driver_pitch/2, my*driver_pitch/2, -61.2, 9.2, 7.0);
        translate([-14.5 + mx*driver_pitch/2, my*driver_pitch/2, -56.5]) cylinder(d=2.8, h=10.0, center=true);
    }
    color("#4A5664") for (px = [-28, 34]) for (s = [-1, 1]) difference() {
        v6_post(px, s*34, -61.2, 9.2, 8);
        translate([px, s*34, -65]) cylinder(d=2.8, h=11.5);
    }
    color("#4A5664") for (vy = [-9.75, 9.75]) difference() {
        translate([50, vy, -34]) rotate([0, 90, 0]) cylinder(d=5.5, h=front_x - wall - 50 + 0.5);
        translate([49.5, vy, -34]) rotate([0, 90, 0]) cylinder(d=2.7, h=5.3);
    }
    color("#4A5664") v6_floor_mount();
    // battery deck with diamond openings, shelf 2.4 mm instead of 3 (taken from below)
    color("#262D35") difference() {
        v6_lipo_deck();
        for (s = [-1, 1]) for (y = [30, 47]) translate([26, s*y, -25]) linear_extrude(height=2.9) polygon([[-11,0],[0,-7],[11,0],[0,7]]);
    }
    // slope in front of the battery lip (the strap slot in the middle stays free)
    color("#262D35") for (s = [-1, 1]) translate([0, s*22.5 + 9.5, 0]) rotate([90, 0, 0]) linear_extrude(height=19) polygon([[48.1, -22.1], [53.3, -22.1], [48.1, -17]]);
    color("#262D35") difference() { v6_shelf(); translate([-60, -80, 4]) cube([108, 160, 2.1]); }
}

module torso_lid() {
    difference() {
        union() {
            color("#38424D") difference() {
                intersection() { v6_outer(); torso_hatch_volume(clr=-0.35); }
                v6_cavity();
            }
            color("#38424D") intersection() {
                v6_outer();
                torso_hatch_volume(clr=-0.35);
                union() {
                    for (ly = [-46, 46]) for (lz = [-42, 40]) translate([-51.85, ly, lz]) rotate([0, 90, 0]) cylinder(d=8.5, h=10, center=true);
                    for (rz = [-28, 8]) translate([-53, 0, rz]) cube([12, 84, 2.8], center=true);
                    translate([-30, 0, 57.5]) cube([44, 2.8, 7.0], center=true);
                }
            }
            color("#38424D") for (ty = [-24, 24]) intersection() {
                translate([-10.5, ty, 59.0]) cylinder(d=12.0, h=4.0, center=true);
                translate([-25.4, ty - 10, 50]) cube([20, 20, 20]);      // stays 0.4 mm clear of the opening edge (v6 pads stuck out)
            }
        }
        for (ly = [-46, 46]) for (lz = [-42, 40]) {
            translate([-52, ly, lz]) rotate([0, 90, 0]) cylinder(d=3.4, h=16.0, center=true);
            translate([-55.5, ly, lz]) rotate([0, 90, 0]) cylinder(d=6.4, h=10.0, center=true);
        }
        for (ty = [-24, 24]) {
            translate([-10.5, ty, 60.5]) cylinder(d=3.4, h=12.0, center=true);
            translate([-10.5, ty, 62.25]) cylinder(d=6.4, h=5.5, center=true);
        }
        translate([-54, -22, 39]) cube([14, 13.2, 19.6], center=true);                       // power switch
        translate([-54, 18, 39]) rotate([0, 90, 0]) rrect(14.0, 26.0, 14, r=3);               // XT60 + battery check
        for (zy = [1, 35]) translate([-54, zy, 39]) rotate([0, 90, 0]) cylinder(d=2.8, h=14, center=true);
        for (my = [-36, 36]) translate([-52, my, -47]) rotate([0, 90, 0]) rrect(14.0, 12.0, 16, r=4); // motor cables
        for (l = [[-22, "PWR"], [18, "XT60"]]) translate([-56, l[0], 23.5]) rotate([90, 0, -90]) linear_extrude(height=1.4, center=true)
            text(l[1], size=4.8, halign="center", valign="center", font="Liberation Sans:style=Bold");
        // chevron vents and lines, as on the back of the head
        translate([-58, 0, 0]) rotate([90, 0, 90]) linear_extrude(height=6) for (s = [-1, 1]) for (i = [0:2])
            line2([[s*5, -7 - 7*i], [s*22, 2 - 7*i]], 3.0);
        translate([-57, 0, 0]) rotate([90, 0, 90]) linear_extrude(height=1.9) for (s = [-1, 1])
            line2([[s*22,-38],[s*33,-30],[s*36,-6],[s*44,8],[s*44,28]], 1.8);
    }
}

// Tray v7: outside, bolts and pockets of the old one; edges 3 mm instead of 7.5, floor with hexagon openings
module rear_tray() color("#262D35") difference() {
    union() {
        difference() {
            chamfer_body(tray_d, tray_w, tray_lip_h, r=14, taper=0.92);
            intersection() {
                chamfer_body(tray_d - 6, tray_w - 6, tray_lip_h + 0.02, r=11, taper=0.92);
                translate([0, 0, 13]) cube([200, 200, 40], center=true);
            }
            for (side = [-1, 1]) for (sx = [-24, 0, 24]) translate([sx, side*(tray_w/2 - 2), 3]) rrect(16, 16, 6, r=2.5);
            for (q = [-5:5]) for (r = [-4:4]) {
                x = r*13.5; y = q*15.6 + (r % 2 == 0 ? 0 : 7.8);
                if (abs(x) < 40 && abs(y) < 57 && min([for (tx = [-23, 17]) for (ty = [-40, 40]) norm([x - tx, y - ty])]) > 14 && norm([x + 3, abs(y) - 40]) > 12)
                    translate([x, y, -12]) cylinder(d=13, h=6, $fn=6);
            }
        }
        intersection() {
            chamfer_body(tray_d, tray_w, tray_lip_h, r=14, taper=0.92);
            union() {
                for (ry = [-20, 20]) translate([0, ry, -8.5]) cube([100, 3, 9 - 0], center=true);
                for (rx = [-33, -3, 27]) translate([rx, 0, -8.5]) cube([3, 134, 9], center=true);
            }
        }
        for (tx = [-23, 17]) for (ty = [-40, 40]) translate([tx, ty, -tray_lip_h/2 + tray_floor_t + tray_boss_h/2]) cylinder(d=11, h=tray_boss_h, center=true);
        for (ty = [-40, 40]) translate([-3, ty, -tray_lip_h/2 + tray_floor_t + 1.0]) cube([12, 8, 2], center=true);
    }
    for (ty = [-40, 40]) translate([-3, ty, -tray_lip_h/2 + 1.0]) cube([8.6, 4.6, 2.5], center=true);
    for (tx = [-23, 17]) for (ty = [-40, 40]) {
        translate([tx, ty, -tray_lip_h/2 + 2.5]) cylinder(d=3.4, h=8.0, center=true);
        translate([tx, ty, -tray_lip_h/2 + 4.0]) cylinder(d=6.2, h=3.0, center=true);
    }
}

if (v7_part == "tray")  rear_tray();
if (v7_part == "torso") torso();
if (v7_part == "lid")   torso_lid();
if (v7_part == "view") {
    torso(); torso_lid();
    translate([20, 0, 76]) rotate([0, head_tilt_deg, 0]) translate([8, 0, 79]) { head_front(); head_back_cover(); head_parts(); }
}
