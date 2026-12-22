// ============================================================================
// GET-UP SKIDS (print 2) - bolt under the v6 torso with 2x M3 x 14 each.
// They stop a fall at about 30 degrees so the wheels can lift the robot again.
// Printed flat on their side: no support, and the layers run along the legs.
// Torso coordinates: X front, Z up. The outline is the X-Z profile.
//   openscad -D skid_part="print" -o skid.stl skids_v1.scad
// ============================================================================
skid_part = "print";    // print | fitted
skid_y    = 34;         // centre of each blade, left and right
skid_t    = 8;          // blade thickness
skid_bolt = [-28, 34];  // X of the two screws, same as skid posts in torso_v6.scad
skid_gap  = 0.3;        // air between blade and torso

module skid_outline() {
    offset(r=1.5) offset(delta=-1.5) polygon([
        // top edge: follows the torso from the back, under the belly, up the chin chamfer
        [-56, -58.5], [-49.4, -64 - skid_gap], [48.2, -64 - skid_gap], [56.4, -56], [56.4, -50], [59.5, -50],
        // front leg
        [64, -58], [90, -113], [90, -119], [86, -123], [80, -123], [76, -119], [55, -78], [46, -70.5],
        // belly: thin, the torso floor carries it
        [24, -70.5], [20, -68.3], [-14, -68.3], [-18, -70.5],
        // rear leg
        [-46, -70.5], [-55, -78], [-76, -119], [-80, -123], [-86, -123], [-90, -119], [-90, -113], [-62.5, -58.5]
    ]);
}

// open frame: the slanted openings match the side louvers and save weight
module skid_windows() {
    for (s = [-1, 1]) {
        offset(r=1) polygon([[s*57.5, -72], [s*64.5, -72], [s*73, -90], [s*66.7, -90]]);
        offset(r=1) polygon([[s*69.8, -96], [s*75.8, -96], [s*83, -111.2], [s*77.6, -111.2]]);
    }
}

module skid() {
    c = 1;                                      // 45-degree edges, in 0.2 mm steps
    difference() {
        union() {
            translate([0, 0, c]) linear_extrude(height=skid_t - 2*c) difference() { skid_outline(); skid_windows(); }
            for (i = [0 : 4]) for (top = [0, 1])
                translate([0, 0, top ? skid_t - c + i*0.2 - 0.01 : c - (i + 1)*0.2]) linear_extrude(height=0.21)
                    difference() { offset(delta=-(i + 1)*0.2) skid_outline(); offset(delta=(i + 1)*0.2) skid_windows(); }
        }
        // screws come from below; their heads sit on the thin belly
        for (x = skid_bolt) translate([x, 0, skid_t/2]) rotate([90, 0, 0]) translate([0, 0, 60]) cylinder(d=3.4, h=30, $fn=32);
    }
}

// both blades in place on the torso
module skids_fitted() {
    for (s = [-1, 1]) translate([0, s*skid_y + skid_t/2, 0]) rotate([90, 0, 0]) skid();
}

if (skid_part == "print")  rotate([0, 0, 45]) skid();
if (skid_part == "fitted") skids_fitted();
