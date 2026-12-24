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
module v6_cavity() hull() { hs(BF, 52.9, 53, wall);  hs(BM, -41, 45.5, wall); hs(BR, -53, -52.9, wall); }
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

module v6_front_grooves() {
    v7_front(1.0) {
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
    xz(56, 65)     polygon([[46,-16],[34,-4],[-12,-4],[-27,-19],[-27,-48],[-19,-56],[36,-56],[46,-48]]);
    xz(73.9, 74)   polygon([[36,-20],[29,-10],[-10,-10],[-22,-21],[-22,-46],[-16,-52],[30,-52],[36,-46]]);
    translate([50, 54, -48]) cube([0.2, 7.5, 28]);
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
                        translate([tie_anchor_x + 14, torso_w/2 - 2, tie_anchor_z - 36]) rotate([90, 0, 0]) cylinder(d=14, h=2, center=true);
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
    color("#38424D") intersection() {   // ramp under the lip below the rear hatch
        v6_outer();
        translate([0, 43, 0]) rotate([90, 0, 0]) linear_extrude(height=86)
            polygon([[-53, -62], [-53, -52.4], [-47, -52.4], [-37.4, -62]]);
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
    color("#262D35") v6_lipo_deck();
    color("#262D35") v6_shelf();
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

if (v7_part == "torso") torso();
if (v7_part == "lid")   torso_lid();
if (v7_part == "view") {
    torso(); torso_lid();
    translate([20, 0, 76]) rotate([0, head_tilt_deg, 0]) translate([8, 0, 79]) { head_front(); head_back_cover(); head_parts(); }
}
