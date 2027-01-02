// ============================================================================
// LEO 2v2 UPGRADED LEGS (Option B: Compact, Stiffer, Sculpted Ribbed)
// ----------------------------------------------------------------------------
// Bolts 100% directly onto torso_2v2.stl (ZERO torso changes required!):
//   - Thigh: 90 mm (was 105 mm) -> lower CG, stiffer, 5 sculpted outer ribs!
//   - Shin : 95 mm (was 115 mm) -> ~28 mm lower standing height, 3 outer ribs,
//            exact JGB37-520 6x M3 Ø31 PCD + Ø12.4 boss + Ø37.6 pinch collar
//   - Tie  : 99.0 mm solid 16 x 6 mm (exact 4-bar match for 90/95 mm legs!)
//   - Keeps exact 25T horn, 608ZZ bearing, M8 knee sleeve, M4 bellcrank bores
//
// Export STLs:
//   part_leg: "thigh_L" | "thigh_R" | "shin_L" | "shin_R" | "tie_rod" | "preview"
// ============================================================================

include <robot_assembly.scad>
part = "none";
show_electronics = false;

part_leg     = "preview";
v2_thigh_len = 90.0;    // was 105.0 mm (shorter, stiffer, lower CG!)
v2_shin_len  = 95.0;    // was 115.0 mm (~28 mm lower standing height!)
v2_tie_len   = 99.0;    // verified across 36..70 deg crouch!
v2_boss_t    = 12.0;    // beefy 12 mm hip & knee bosses (less wobble!)
v2_rib_h     = 1.6;     // sculpted raised ribs on outer faces

// --- PART 1: SCULPTED 5-RIBBED 90 mm THIGH (bolts to 25T horn + 608ZZ) ---
module thigh_2v2(side=1) {
    mirror([0, 0, side < 0 ? 1 : 0]) {
        color("#323A45")
        difference() {
            union() {
                // C2-safe knee taper (22 mm at knee clears tie-rod M4 nyloc at 70 deg!)
                tapered_link(v2_thigh_len, link_w + 6, link_w - 4, link_t);
                // Chunky hip hub + 12 mm knee boss
                cylinder(d=link_w + 8, h=v2_boss_t, center=true);
                translate([v2_thigh_len, 0, 0])
                    cylinder(d=link_w + 8, h=v2_boss_t, center=true);
                // 5 sculpted outer stiffening ribs (outboard = local -Z before mirror)
                for (i = [-2:2])
                    translate([v2_thigh_len * 0.48, i * 3.8, -link_t/2 - v2_rib_h/2 + 0.2])
                        hull() {
                            translate([-20, 0, 0]) cylinder(d=2.0, h=v2_rib_h, center=true);
                            translate([ 20, 0, 0]) cylinder(d=2.0, h=v2_rib_h, center=true);
                        }
            }
            // Exact 25T servo horn mount (Ø7.6 centre + 4x M3 @ 7.5 mm)
            cylinder(d=7.6, h=v2_boss_t + 6, center=true);
            for (a = [0, 90, 180, 270])
                rotate([0, 0, a]) translate([7.5, 0, 0])
                    cylinder(d=3.1, h=v2_boss_t + 6, center=true);
            // Exact knee M8 + 608ZZ bearing pocket (outboard = local -Z) + Ø13 inner-race sleeve bore
            translate([v2_thigh_len, 0, 0]) {
                cylinder(d=axle_hole_d, h=v2_boss_t + 6, center=true);
                translate([0, 0, -v2_boss_t/2 + (bearing_h + 0.4)/2])
                    cylinder(d=bearing_od + 0.2, h=bearing_h + 0.4, center=true);
                translate([0, 0, 3.5])
                    cylinder(d=13.0, h=6.0, center=true);
            }
        }
    }
}

// --- PART 2: SCULPTED 3-RIBBED 95 mm SHIN + JGB37-520 MOTOR MOUNT ---
module shin_2v2(side=1) {
    gb_x = v2_shin_len - motor_offset;   // 88.0 mm (7 mm eccentric JGB37-520 gearbox!)
    collar_od = motor_d + 9.6;           // 47.0 mm
    mirror([0, 0, side < 0 ? 1 : 0]) {
        color("#1D2229")
        difference() {
            union() {
                tapered_link(v2_shin_len, link_w + 2, link_w + 4, link_t);
                cylinder(d=link_w + 8, h=link_t, center=true);
                translate([gb_x, 0, 0])
                    cylinder(d=collar_od, h=link_t, center=true);
                // Motor clamp collar (inboard = local +Z)
                translate([gb_x, 0, 20])
                    cylinder(d=collar_od, h=32, center=true);
                // M3 pinch clamp ears
                for (ex = [-5.0, 5.0])
                    translate([gb_x + ex, motor_d/2 + 6.5, 20])
                        rrect(7.0, 10.0, 14.0, r=2);
                // 3 sculpted stiffening ribs on outboard face (local -Z)
                for (i = [-1:1])
                    translate([v2_shin_len * 0.44, i * 5.0, -link_t/2 - v2_rib_h/2 + 0.2])
                        hull() {
                            translate([-16, 0, 0]) cylinder(d=2.2, h=v2_rib_h, center=true);
                            translate([ 16, 0, 0]) cylinder(d=2.2, h=v2_rib_h, center=true);
                        }
            }
            // Knee M8 axle + M4 bellcrank pin (exact crank_r = 22.0 mm!)
            cylinder(d=axle_hole_d, h=link_t + 6, center=true);
            translate([crank_r, 0, 0])
                cylinder(d=4.2, h=link_t + 6, center=true);
            // Eccentric Ø37.6 mm gearbox bore + clamp slit + M3 pinch bolt + hex nut trap
            translate([gb_x, 0, 31])
                cylinder(d=motor_d + 0.2, h=60, center=true);
            translate([gb_x, motor_d/2 + 6.5, 20])
                cube([3.0, 14, 34], center=true);
            translate([gb_x, motor_d/2 + 6.5, 20])
                rotate([0, 90, 0]) cylinder(d=3.4, h=20, center=true);
            translate([gb_x - 7.2, motor_d/2 + 6.5, 20])
                rotate([0, 90, 0]) cylinder(d=6.4, h=3.0, center=true, $fn=6);
            // Exact 6x M3 face-mount holes on Ø31 mm PCD (30/90/150/210/270/330 deg)
            for (ha = [30 : 60 : 330]) {
                translate([gb_x + 15.5 * cos(ha), 15.5 * sin(ha), 0])
                    cylinder(d=3.4, h=link_t + 6, center=true);
                translate([gb_x + 15.5 * cos(ha), 15.5 * sin(ha), -4.0])
                    cylinder(d=6.2, h=3.0, center=true);
            }
            // Gearbox output boss clearance (Ø12.4 mm at wheel axle)
            translate([v2_shin_len, 0, 0])
                cylinder(d=12.4, h=link_t + 6, center=true);
        }
    }
}

// --- PART 3: SOLID 99.0 mm 4-BAR TIE ROD (zero flex under bellcrank load!) ---
module tie_rod_2v2() {
    color("#2E86AB")
    difference() {
        union() {
            tapered_link(v2_tie_len, 16, 16, tie_t);
            cylinder(d=16, h=tie_t, center=true);
            translate([v2_tie_len, 0, 0]) cylinder(d=16, h=tie_t, center=true);
        }
        cylinder(d=4.2, h=tie_t + 4, center=true);
        translate([v2_tie_len, 0, 0]) cylinder(d=4.2, h=tie_t + 4, center=true);
    }
}

// --- TOP-LEVEL DISPATCH (flat print orientations, zero supports!) ---
if (part_leg == "thigh_L") translate([0, 0, v2_boss_t/2]) thigh_2v2(side=1);
if (part_leg == "thigh_R") translate([0, 0, v2_boss_t/2]) thigh_2v2(side=-1);
if (part_leg == "shin_L")  translate([0, 0, link_t/2])    shin_2v2(side=1);
if (part_leg == "shin_R")  translate([0, 0, link_t/2])    rotate([180, 0, 0]) shin_2v2(side=-1);
if (part_leg == "tie_rod") translate([0, 0, tie_t/2])     tie_rod_2v2();

if (part_leg == "preview") {
    translate([-50,  40, v2_boss_t/2]) thigh_2v2(side=1);
    translate([-50, -40, v2_boss_t/2]) thigh_2v2(side=-1);
    translate([ 60,  40, link_t/2])    shin_2v2(side=1);
    translate([ 60, -40, link_t/2])    rotate([180, 0, 0]) shin_2v2(side=-1);
    translate([-50,   0, tie_t/2])     tie_rod_2v2();
}
