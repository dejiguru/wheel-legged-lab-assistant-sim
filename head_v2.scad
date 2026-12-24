// Head v2: faceted sci-fi helmet for the v6 robot. Front half prints FACE DOWN,
// cover prints REAR DOWN. Same neck pivot as before: (-8, 0, -79) in head coordinates.
// Export: -D part=\"none\" -D head_part=\"front\"   (front | cover | bar)
include <torso_v6.scad>
head_part = "none";

h_split = -20;     // front half / rear cover joint
h_back  = -34;     // rear face
scr_x   = 25.4;    // back of the screen module (front lands at 39.2)
// From the Guition datasheet V1.0 page 7 (cased JC4880P443C_I_W_Y): 117.01 x 69.41 front plate 4.8 thick,
// middle step to 9.8, rear body 102.6 long to 13.8, 4 holes D2 on 108 x 60. Camera is in the glass, top centre.
scr_step = 9.8;    // glass front to the face the 4 corner holes are in (measure yours)
cam_z   = head_screen_z + 54.6;
touch_x = 14;      // touch sensor under the roof ("pat his head")
h_scr   = [[45, 37], [40, -30]];                 // cover screws |y|, z
HP = [[34,71],[60,48],[62,14],[50,-44],[39,-67]]; // main outline, half (y, z)
HQ = [[27,59],[50,41],[52,12],[43,-38],[33,-56]]; // rear face outline, half

function mir(h) = concat(h, [for (i = [len(h)-1:-1:0]) [-h[i][0], h[i][1]]]);
// thin or thick slab of an outline from x0 to x1, inset by d
module hs(h, x0, x1, d=0) translate([x0, 0, 0]) rotate([90, 0, 90]) linear_extrude(height=x1 - x0) offset(delta=-d) polygon(mir(h));
function sec(x) = let(k = (-14 - x)/(-14 - h_back)) [for (i = [0:len(HP)-1]) HP[i] + k*(HQ[i] - HP[i])];
module slice(x, d) hs(sec(x), x, x + 0.02, d);
module h_outer() hull() { hs(HP, 43.9, 44, 5); hs(HP, -14, 39); hs(HQ, h_back, h_back + 0.1); }
module h_inner() {
    hull() { hs(HP, -14, 38, 3); slice(h_back + 3, 3); }
    // side walls behind the cheeks: 2 mm instead of 3, no screws there; slanted end, no support
    intersection() {
        hull() { hs(HP, -8, 36, 2); hs(HP, -10, 37.5, 3); }
        for (s = [-1, 1]) translate([-20, s*55 - 15, -38]) cube([70, 30, 70]);
    }
}
module line2(pts, w) for (i = [0:len(pts)-2]) hull() { translate(pts[i]) circle(d=w, $fn=8); translate(pts[i+1]) circle(d=w, $fn=8); }
module xz(y0, y1) translate([0, y1, 0]) rotate([90, 0, 0]) linear_extrude(height=y1 - y0) children();
module face(depth) translate([44 - depth, 0, 0]) rotate([90, 0, 90]) linear_extrude(height=depth + 1) children();

module h_window() {      // deep-set octagonal screen frame
    w = screen_act_w/2 + 0.6; t = head_screen_z + screen_act_h/2 + 0.6; b = head_screen_z - screen_act_h/2 - 0.6;
    module oct(x, g, gt, c) translate([x, 0, 0]) rotate([90, 0, 90]) linear_extrude(height=0.1)
        polygon([[-w-g+c, t+gt], [w+g-c, t+gt], [w+g, t+gt-c], [w+g, b-g+c], [w+g-c, b-g], [-w-g+c, b-g], [-w-g, b-g+c], [-w-g, t+gt-c]]);
    hull() { oct(38, 0, 0, 4); oct(39.4, 0, 0, 4); }
    hull() { oct(39.4, 0, 0, 4); oct(44.05, 4.7, 2.2, 9); }
}

module h_side(s) {
    m = s < 0 ? 1 : 0;
    mirror([0, m, 0]) {
        // cheek armour plate, all edges bevelled
        color("#2B3440") hull() {
            xz(50, 60.5) polygon([[33,30],[20,43],[-20,43],[-20,-12],[-8,-24],[16,-24],[33,-7]]);
            xz(64.4, 64.5) polygon([[26,27],[17,36],[-20,36],[-20,-8],[-10,-18],[14,-18],[26,-6]]);
        }
        // swept-back antenna fin: 45 degree leading edge
        color("#2E86AB") hull() {
            xz(56.5, 64) polygon([[20,34],[-12,66],[-20,69],[-20,30]]);
            xz(58.5, 62) polygon([[25,33],[-13,71],[-20,74],[-20,30]]);
        }
    }
}

// TTP223 touch module, 15 x 11 (measure yours), touch side up against a 1.6 mm roof
module h_touch_slot() hull() {
    translate([-10, -5.8, 67.5]) cube([touch_x + 7.8 + 10, 11.6, 1.9]);
    translate([-12, -5.8, 67.5]) cube([1, 11.6, 0.1]);
}
module h_shell() {
    difference() {
        union() {
            color("#4A5664") h_outer();
            intersection() { union() for (s = [-1, 1]) h_side(s); translate([h_split, -100, -100]) cube([80, 200, 220]); }
            // neck tongue with a 45 degree front ramp
            color("#262D35") hull() {
                translate([-8, 0, -79]) rotate([90, 0, 0]) cylinder(d=22, h=22, center=true);
                translate([-19, -11, -66.5]) cube([39.5, 22, 1]);
            }
        }
        h_inner();
        h_window();
        // screen pocket: the module drops in from behind, up to the bezel
        translate([30, -35.5, head_screen_z - 59.3]) cube([9.4, 71, 118.6]);
        // hexagonal port in front of the camera in the glass, flared so it does not block the view
        translate([39.3, 0, cam_z]) rotate([0, 90, 0]) cylinder(r1=3.2, r2=7.0, h=4.8, $fn=6);
        // face lines
        face(1.0) for (s = [-1, 1]) {
            line2([[s*37,50.5],[s*43,50.5],[s*50.5,42],[s*52,14],[s*44,-12]], 2.0);
            line2([[0,63.2],[s*5,60.6],[s*30,60.6],[s*36,56]], 1.8);
        }
        // cheek vents (sound + air)
        for (s = [-1, 1]) for (i = [0:2]) translate([30, 0, 0]) rotate([90, 0, 90]) linear_extrude(height=20)
            line2([[s*38.8, -26 - 7*i], [s*(43.6 - 1.4*i), -21.5 - 7*i]], 2.6);
        // cheek plate slashes
        for (s = [-1, 1]) for (i = [0:2]) mirror([0, s < 0 ? 1 : 0, 0]) xz(63.4, 66) line2([[14 - 8*i, -8], [4 - 8*i, 2]], 2.2);
        // speaker grille, also through the tongue ramp
        for (sy = [-11, -5.5, 0, 5.5, 11]) translate([14, sy, -76]) rrect(12, 2.6, 28, r=1.2);
        h_touch_slot();
        // shallow hexagon on the roof shows where to touch
        translate([touch_x, 0, 70.6]) linear_extrude(height=2) difference() { circle(r=11, $fn=6); circle(r=9.4, $fn=6); }
        // neck pivot + cable path
        translate([-8, 0, -79]) rotate([90, 0, 0]) cylinder(d=4.2, h=26, center=true);
        translate([-2.2, 0, -62]) rrect(6, 11, 24, r=2.5);
        translate([-11, 0, -69]) rrect(18, 11, 10, r=2.5);
    }
}

module head_front() {
    difference() {
        union() {
            intersection() { h_shell(); translate([h_split, -100, -120]) cube([80, 200, 240]); }
            intersection() {
                h_outer();
                union() {
                    // cover screw bosses, ramped into the side walls
                    color("#4A5664") for (s = [-1, 1]) for (b = h_scr) hull() {
                        translate([h_split, s*b[0], b[1]]) rotate([0, 90, 0]) cylinder(d=8.5, h=9);
                        translate([h_split, s*(b[0] + 14) - 1, b[1] - 4.25]) cube([9, 2, 8.5]);
                        translate([8, s*(b[0] + 14) - 1, b[1] - 4.25]) cube([1, 2, 8.5]);
                    }
                    // screen posts beside the module
                    color("#4A5664") for (s = [-1, 1]) for (z = [-46, 38]) hull() {
                        translate([scr_x, s*40, z]) rotate([0, 90, 0]) cylinder(d=7.6, h=15);
                        translate([scr_x + 3, s*46, z - 2]) cube([12, 1, 4]);
                    }
                    // lips under the roof that hold the touch module: slide it in from behind
                    color("#4A5664") for (s = [-1, 1]) difference() {
                        hull() {
                            translate([touch_x - 7.5, s*6.4 - 2, 65.5]) cube([15.3, 4, 3]);
                            translate([touch_x - 7.5, s*6.4 - 2, 68]) cube([19.5, 4, 0.5]);
                        }
                        h_touch_slot();
                    }
                    // slide-in rails on the floor for the 20 x 30 speaker
                    color("#4A5664") for (s = [-1, 1]) hull() {
                        translate([0.5, s*16.2 - 0.9, -64.5]) cube([20.4, 1.8, 3.5]);
                        translate([0.5, s*16.2 - 0.9, -64.5]) cube([23.8, 1.8, 0.6]);
                    }
                    color("#4A5664") translate([21.4, -15.5, -64.5]) hull() { cube([1.0, 31, 2.0]); cube([2.8, 31, 0.6]); }
                }
            }
        }
        for (s = [-1, 1]) for (b = h_scr) translate([h_split - 1, s*b[0], b[1]]) rotate([0, 90, 0]) cylinder(d=2.8, h=9.5);
        for (s = [-1, 1]) for (z = [-46, 38]) translate([scr_x - 1, s*40, z]) rotate([0, 90, 0]) cylinder(d=2.7, h=11);
    }
}

module head_back_cover() {
    difference() {
        union() {
            color("#38424D") intersection() { difference() { h_outer(); h_inner(); } translate([-60, -100, -100]) cube([60 + h_split, 200, 220]); }
            color("#38424D") intersection() {
                h_outer();
                for (s = [-1, 1]) for (b = h_scr) hull() {
                    translate([h_back, s*b[0], b[1]]) rotate([0, 90, 0]) cylinder(d=8.5, h=h_split - h_back);
                    translate([h_back, s*(b[0] + 6) - 1, b[1] - 4.25]) cube([h_split - h_back, 2, 8.5]);
                }
            }
            // cheek armour fades into the cover
            color("#2B3440") for (s = [-1, 1]) mirror([0, s < 0 ? 1 : 0, 0]) hull() {
                translate([h_split - 0.1, 0, 0]) rotate([90, 0, 90]) linear_extrude(height=0.1) polygon([[52,43],[60.5,43],[64.4,36],[64.4,-8],[60.5,-12],[52,-12]]);
                translate([h_back + 1, 0, 0]) rotate([90, 0, 90]) linear_extrude(height=0.1) polygon([[49.5,34],[50.5,34],[50.5,2],[49.5,2]]);
            }
            // locating lip, fits just inside the front half
            color("#262D35") difference() {
                union() {
                    hull() { slice(-17.4, 3.5); slice(h_split - 0.1, 3.5); }
                    hull() { slice(h_split - 0.1, 2.8); slice(-24, 2.8); }
                }
                hull() { slice(-17.3, 5.1); slice(-21.5, 5.1); }
                hull() { slice(-21.5, 5.1); slice(-24.05, 2.9); }
                for (s = [-1, 1]) for (b = h_scr) translate([-19, s*(b[0] + 5), b[1]]) cube([13, 22, 10], center=true);
            }
        }
        for (s = [-1, 1]) for (b = h_scr) translate([h_back, s*b[0], b[1]]) rotate([0, 90, 0]) {
            translate([0, 0, -1]) cylinder(d=3.4, h=20);
            translate([0, 0, -1]) cylinder(d=6.4, h=4.5);
        }
        // chevron cooling vents
        for (i = [0:4]) translate([-36, 0, 0]) rotate([90, 0, 90]) linear_extrude(height=6) for (s = [-1, 1])
            line2([[s*5, 6 - 8*i], [s*22, 15 - 8*i]], 3.0);
        // opening straight behind the two USB-C sockets
        translate([-36, 0, 33]) rotate([90, 0, 90]) linear_extrude(height=6) polygon([[-20,0],[-13,8],[13,8],[20,0],[13,-8],[-13,-8]]);
        // rear face lines
        translate([h_back - 1, 0, 0]) rotate([90, 0, 90]) linear_extrude(height=2) for (s = [-1, 1])
            line2([[s*20,-46],[s*32,-40],[s*35,-12],[s*41,8],[s*41,26]], 1.8);
    }
}

// clamps the screen from behind; print 2, flat
module head_screen_bar() difference() {
    union() {
        linear_extrude(height=3) offset(r=1) offset(delta=-1) {
            translate([-34, -4]) square([68, 8]);
            for (s = [-1, 1]) hull() { translate([s*40, 12]) circle(d=8); translate([s*30, 0]) circle(d=8); }
        }
        for (s = [-1, 1]) translate([s*30, 0, 2.9]) cylinder(d=4.8, h=13.8 - scr_step + 0.1); // pads down to the hole face
    }
    for (s = [-1, 1]) {
        translate([s*40, 12, -1]) cylinder(d=3.4, h=5);
        translate([s*30, 0, -1]) cylinder(d=2.3, h=12);
        translate([s*30, 0, -0.01]) cylinder(d=4.4, h=1.2);
    }
}
module head_bars() color("#D08A2E") {
    translate([scr_x - 3, 0, head_screen_z - 54]) rotate([90, 0, 90]) head_screen_bar();
    translate([scr_x - 3, 0, head_screen_z + 54]) rotate([90, 0, 90]) mirror([0, 1, 0]) head_screen_bar();
}
module head_fasteners() {
    for (s = [-1, 1]) {
        for (b = h_scr) translate([-30.5, s*b[0], b[1]]) rotate([0, -90, 0]) shcs(d=3, len=16);
        for (z = [-46, 38]) translate([scr_x - 3, s*40, z]) rotate([0, -90, 0]) shcs(d=3, len=10);
        for (z = [-58, 50]) translate([scr_x - 1.8, s*30, z]) rotate([0, -90, 0]) shcs(d=2, len=10);
    }
    head_bars();
}
module head_parts() {
    color("#0B3D2E") translate([39.2, 0, head_screen_z]) {
        translate([-2.4, 0, 0]) cube([4.8, 69.41, 117.01], center=true);
        translate([-scr_step/2, 0, 0]) cube([scr_step, 65.06, 113.4], center=true);
        translate([-6.9, 0, 0]) cube([13.8, 62, 102.6], center=true);
    }
    color("#C9CDD2") for (y = [-6.5, 6.5]) translate([25.2, y, 34]) cube([1, 9, 3.4], center=true); // USB-C
    color("#0E3A52") translate([39.25, 0, head_screen_z]) cube([0.3, 56, 93.4], center=true);
    color("#7FE7FF") for (y = [-13, 13]) translate([39.45, y, 4]) rotate([90, 0, 90]) linear_extrude(height=0.2) polygon([[-7,-6],[7,-6],[9,2],[5,8],[-5,8],[-9,2]]); // demo eyes
    color("#111111") translate([39.2, 0, cam_z]) rotate([0, 90, 0]) cylinder(d=3, h=0.3);
    color("#2C2C2C") translate([11, 0, -60.55]) cube([20, 30, 6.8], center=true);
    color("#8E44AD") translate([touch_x, 0, 68.4]) cube([15, 11, 1.6], center=true);   // touch module
}

if (head_part == "front") translate([0, 0, 44]) rotate([0, 90, 0]) head_front();
if (head_part == "cover") translate([0, 0, 34]) rotate([0, -90, 0]) head_back_cover();
if (head_part == "bar")   head_screen_bar();
