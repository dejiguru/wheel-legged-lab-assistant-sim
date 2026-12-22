// ============================================================================
// Wheel-Legged AI Lab Assistant (2x-3x Scaled Rabot Architecture)
// Lightweight-Strong Monocoque Revision (v2) + Mounting-Hole Fix (v3) + Audit Fixes (v3.1-v3.7)
// Pre-fix CAD saved as robot_assembly_v3_backup.scad; original v1 saved as
// robot_assembly_v1_backup.scad; v1 STLs saved in stl_v1_backup/
//
// v2 changes: 3 mm uniform torso/head shells (vs 4-9 mm), 4 mm visor bezel,
// internal ribs on torso lid / rear tray / head back cover, thicker tray-rail
// bolt bosses, stronger lid-boss anchors, local reinforcement pads at bolt and
// alignment-pocket roots, slimmed motor collar, reduced side louver cutouts.
// v3 hole fix: rear_tray() now drills its 4x M3 tray through-holes + counterbores
// AFTER adding ribs/pads (ribs previously plugged all four holes); shin_motor_mount()
// replaces the swallowed arc slots with the real 6x M3 Ø31 PCD face-mount pattern
// (30/90/150/210/270/330 deg, confirmed against the supplier JGB37-520 drawing) and a Ø12.4 mm gearbox output-boss bore.
// Assembly preview: full_assembly() now renders real hardware (ISO 4762 SHCS with hex
// sockets, ISO 4014 hex bolts, washers, DIN 985 nyloc nuts, shims/spacers) at the neck,
// knees, tie rods, horn mounts, lid, tray, helmet cover, servo ears, motor faces and
// shin pinch clamps. Fasteners are preview-only and never included in exported STLs.
//
// v3.1 hardware-audit revision (see docs/HARDWARE_AUDIT_FIXES.md):
//   C1  knee axle no longer clamps through the 608ZZ bearing: O13 bore through the thigh
//       inboard wall + 5 mm O12/ID8.4 sleeve so only the INNER race is loaded; M8 x 45.
//   H1  servo mounting-ear relief pocket in the side armour (|Y| = 68..71).
//   H2  servo ear screws M3 x 16 (7 mm thread instead of 3 mm).
//   H3  shin pinch-clamp bolt M3 x 20 (fully through the hex nut, 3 mm proud).
//   M1  servo horn moved into the 71..75 mm gap, hip hub bore O7.6, horn screws re-seated
//       on the hub outer face at |Y| = 87.
//   M2  tray stiffening ribs raised to 3 mm so the M3 heads sit 0.5 mm below the cargo plane.
//   M3  brow ToF bosses O6.8 with a blind pilot on a 2.5 mm pocket floor (M3 x 6).
//   M4  top-rear lid screws recessed 1.5 mm (counterbore seat Z = 59.5).
//
// v3.2 deep-crouch clearance fix (C2, see docs/HARDWARE_AUDIT_FIXES.md):
//   The M4 nyloc + far washer on the tie rod's lower pivot (|Y| = 81.1..86.3) sit in the
//   thigh link's plane and rubbed the thigh link edge above ~68.7 deg crouch (-0.68 mm at 70 deg).
//   The thigh link knee end is narrowed from 26 mm to 22 mm (tapered_link w2 = link_w - 4):
//   clearance is now +1.32 mm at 70 deg (boss-limited +0.96 mm), +2.32 mm at 68 deg,
//   +5.27 mm at the 62 deg firmware crouch. Re-exported thigh_link_left/right.stl.
//   Tray: vertical stiffening ribs moved from X = -23/-3/17 to -33/-3/27 so the 4x M3
//   bolt counterbores (X = -23/+17, Y = +-40) open into clear cells instead of being
//   covered by a rib line. Re-exported rear_tray.stl.
//
// v3.3-v3.4 chin grille + brow ToF wire-path fixes (C3/C4, see docs/HARDWARE_AUDIT_FIXES.md):
//   C3: the 5 chin grille slots (X = 4..18) ran into the neck tongue root (front face
//   X = 5.59 at the chin underside, X = 6.19 at the cavity floor), leaving the rear
//   ~1.4-1.6 mm of each slot blind in the tongue. The slots are now 12 mm long and
//   biased forward to X = 7..19 (centre 13): the rear slot edge is 1.41 mm clear of the
//   tongue at the chin underside (0.81 mm at the cavity floor) and the grille stays
//   inside the 20 x 30 speaker face (X = 1..21, 6 mm rear / 2 mm front margin).
//   The speaker (speaker_x = 11) and its 4 corner posts are unchanged: post inner faces
//   stay 0.3 mm outside the speaker, front posts end at X = 23.7 (0.8 mm clear of the
//   screen pocket wall at X = 24.5) and the rear posts clear the neck cable slot in Y.
//   C4: the brow ToF pod had no usable wire exit into the head cavity. v3.3 added two
//   3 x 5 mm through-slots at the rear corners of the pod floor (X=11.5..14.5); they sat
//   behind the PCB edge and were too small for a 4-6 pin plug. v3.4 replaces them with one
//   full-width rear trench (X=11.5..15.1, Y=-12..12, Z=55..59, r=1.3) that runs under the
//   GY-530 rear edge (PCB X=13.65..24.35), so the harness drops straight into the cavity
//   from either Y-end header position; 0.5 mm clear of the O6.8 bosses (X>=15.6).
//   v3.5: because the narrow rear trench is easy to miss, added one O8 mm round
//   through-hole at (X=17.5, Y=0, Z=55..59), overlapping the trench to form an
//   unmistakable keyhole between the bosses (boss inner edges at |Y|=6.35, hole
//   edge |Y|=4.0 -> 2.35 mm floor strip; PCB spans X=13.65..24.35 above it with
//   5.14 mm under-PCB clearance). Re-exported head_front.stl.
//   v3.6: shin_motor_mount_right.stl is now exported pre-rotated 180 deg about X so its
//   motor collar points +Z (UP) like the left mount, ready to slice without manual flipping.
//   Same part geometry/mass; only the STL coordinate orientation changed.
//   Re-exported head_front.stl.
//   v3.7: print-ready orientation baked into the STL exports (same geometry/mass):
//     torso_lid.stl      rear outer shell face down (-90 deg Y, shift Z+56) -> 51.5 mm tall
//     head_front.stl     visor bezel face down (+90 deg Y, shift Z+44)       -> 64.0 mm tall
//     head_back_cover.stl rear outer face down (-90 deg Y, shift Z+34)      -> 16.5 mm tall
//   All three drop onto the PEI plate flat without manual rotation in the slicer.
// ============================================================================
// Hardware Matched (datasheet dimensions, see docs/electronics_dimensions.md):
//   - Head Display/AI : Guition 4.3" ESP32-P4+C6 JC4880P443C-I-W, PORTRAIT, 5V ~320mA
//                       Module: 69.41 x 117.01 mm (117.01 x 69.41 front), 13.8 mm thick w/ case
//                       Active Screen: 56.16 x 93.60 mm (ST7701S MIPI-DSI + GT911 touch)
//   - Camera          : OV02C10 2MP MIPI-CSI, lens 5.5 x 3.6 x 2.8 mm (forehead above screen)
//   - Speaker         : 2030 cavity speaker 8Ω 2W (20 x 30 x 5.5 mm 4-pin / 6.8 mm Type B; CAD uses 6.8 mm)
//   - Leg Servos      : 2x 35kg Metal-Gear 25T (40.5 x 20.5 x 40.0 mm envelope, 60g, 6V)
//   - Wheel Motors    : 2x JGB37-520 12V 333RPM 30:1 Encoder (Ø37 mm gearbox, 7 mm eccentric 6 mm D-shaft, 6x M3 on Ø31 PCD)
//   - Wheels          : 2x 67mm OD x 28mm W Robot Wheels (6mm coupler)
//   - Motor Driver    : 1x XY-160D Dual H-Bridge (55 x 55 x 16 mm vendor envelope; datasheet 13 mm, M3)
//   - Balance MCU/IMU : ESP32 NodeMCU-32S (48.26 x 25.4 x 3 mm, DIP-38) + GY-521 MPU-6050 (21 x 16 mm)
//   - Distance Sensors: 2x VL53L0X GY-530 ToF (25 x 10.7 x 4 mm) Front Chest + Top Forehead Brow
//   - Power           : 3S 2200mAh 35C TCB LiPo XT60 (110 x 35 x 25 mm -> 111.5 x 36 x 25 cradle), Hobbywing 5A UBEC (50 x 17 x 10 mm),
//                       2x Mini560 5V 3A buck (29 x 18 x 5.4 mm)
//   - Cargo Tray      : Curved Rear Payload Bay (300-400g, CG-balanced)
// ============================================================================

$fn = 28;

// --- SELECT PART TO RENDER OR EXPORT TO STL ---
// Options: "assembly", "torso", "torso_lid", "head_visor", "head_front", "head_back_cover",
//          "rear_tray", "thigh_link_left", "thigh_link_right",
//          "shin_motor_mount_left", "shin_motor_mount_right", "tie_rod"
part = "assembly";

// --- ANIMATION / SIMULATION & ELECTRONICS PREVIEW TOGGLES ---
// Set simulate = true and use View -> Animate (FPS: 24, Steps: 60) in OpenSCAD!
simulate         = false;
show_electronics = true;
cutaway_view     = false; // true = slice open -Y side to inspect internal electronics & mounts!

// --- KINEMATIC POSE (36 deg = tall ~47 cm, 70 deg = crouched ~39 cm) ---
crouch_deg = simulate ? 36 + 34 * (0.5 - 0.5 * cos($t * 360)) : 36;

// --- HARDWARE DIMENSIONS (mm) ---
wheel_d        = 67.0;
wheel_w        = 28.0;
motor_d        = 37.4;   // JGB37-520 Ø37 mm gearbox OD + print clearance
motor_len      = 62.0;   // gearbox + 520 motor + Hall encoder housing
motor_offset   = 7.0;    // JGB37-520 eccentric shaft-to-gearbox center offset (mm)

// 35kg digital servo (DS3235 class): CAD envelope 40.5 L x 20.5 W x 40.0 H mm.
// DSSERVO DS3235 datasheet lists 40 x 20 x 38.5 mm; other vendors list 40 x 20 x 40.5 mm,
// so 40.5 x 20.5 x 40.0 covers the flanged/wire variants with clearance.
servo_l        = 40.5;   // case length (X)
servo_w        = 20.5;   // case width  (Z)
servo_h        = 40.0;   // case height along 25T output-spline axis (Y)
servo_spline   = 5.0;    // spline + horn protrusion beyond case top (drives servo_y station)
servo_ear_relief = true; // H1: armour relief for the servo mounting ears (set false if your
                         // servo has bottom-mounted tabs -> add an inboard cradle instead)

// --- ELECTRONIC MODULE ENVELOPES (researched datasheet dimensions, mm) ---
// Head display: Guition JC4880P443C-I-W (bare module 117.01 x 69.41 mm; front with case
// 114.40 x 66.80 mm; overall depth with case 13.8 mm; active area 93.60 x 56.16 mm).
screen_pcb_w   = 69.41;  // bare module width  (portrait, Y)
screen_pcb_h   = 117.01; // bare module height (portrait, Z)
screen_pcb_t   = 13.8;   // module + protective case depth (X envelope)
screen_act_w   = 56.16;  // active display width  (Y)
screen_act_h   = 93.60;  // active display height (Z)

// Balance electronics
driver_w       = 55.0;   // XY-160D dual H-bridge PCB footprint (Handsontec drawing 54.99)
driver_d       = 55.0;
driver_h       = 16.0;   // 16 mm vendor clearance envelope (Handsontec datasheet: 13 mm)
driver_pitch   = 48.2;   // M3 mounting-hole grid measured off the Handsontec drawing (48.0-48.2; 3.4 mm edge offset)
lipo_l         = 111.5;  // 3S 2200mAh 35C TCB LiPo XT60 cradle (fits 110 x 35 x 25 mm pack)
lipo_w         = 36.0;
lipo_h         = 25.0;
mcu_l          = 48.26;  // Ai-Thinker NodeMCU-32S (ESP32, DIP-38, 2.54 mm pitch)
mcu_w          = 25.4;
mcu_t          = 3.0;
imu_l          = 21.0;   // GY-521 MPU-6050 breakout PCB
imu_w          = 16.0;
imu_t          = 3.0;
ubec_l         = 50.0;   // Hobbywing 5A UBEC (50 x 17 x 10 mm, 21 g)
ubec_w         = 17.0;
ubec_h         = 10.0;
buck_l         = 29.0;   // Mini560 5V 3A synchronous buck (PRO variant is 33 mm long)
buck_w         = 18.0;
buck_h         = 5.4;
tof_l          = 25.0;   // GY-530 VL53L0X time-of-flight carrier (25 x 10.7 x 4 mm)
tof_w          = 10.7;
tof_t          = 4.0;
camera_lens_d  = 5.5;    // OV02C10 lens head 5.5 x 3.6 x 2.8 mm (exact factory module envelope unpublished)
speaker_l      = 30.0;   // 2030 cavity speaker 8Ω 2W: 20 x 30 mm face, 5.5 mm (4-pin) / 6.8 mm (Type B) thick
speaker_w      = 20.0;
speaker_h      = 6.8;    // conservative thickness envelope (4-pin variant 5.5 mm, Type B 6.8 mm)

// --- LEG LINKAGE (mm) ---
thigh_len      = 105.0;
shin_len       = 115.0;
link_w         = 26.0;
link_t         = 10.0;
bearing_od     = 22.2;   // 608ZZ bearing
bearing_h      = 7.0;
axle_hole_d    = 8.2;

// --- TRUE 4-BAR KNEE LINKAGE ---
// Bellcrank pin at crank_r along the shin centreline (0 deg = shin axis).
crank_r        = 22.0;
crank_delta    = 0.0;
// Torso-side tie-rod anchor relative to hip pivot in XZ (x forward, z up).
tie_anchor_x   = 34.0;
tie_anchor_z   = -23.9;
tie_len        = 115.7;
tie_t          = 6.0;

// --- TORSO (mm) ---
torso_w        = 130.0;
torso_d        = 112.0;
torso_h        = 128.0;
wall           = 3.0;   // v2: uniform 3.0 mm monocoque shell (was effective ~6 mm)
// Inner cavity tapers are matched to the outer chamfer_body slopes so the
// side/front/rear walls stay ~3 mm from bottom to top (see torso_cavity()).
torso_cav_taper_bot = 0.8476;
torso_cav_taper_top = 0.9173;

// Lateral layout stations (absolute world |Y| centre planes)
armor_y        = torso_w/2 + 3;     // 68.0  side armour / servo cover plate
thigh_y        = torso_w/2 + 16;    // 81.0  thigh plate (10 thick -> 76..86; boss 75..87)
tie_y          = torso_w/2 + 25.5;  // 90.5  tie rod (6 thick -> 87.5..93.5)
shin_y         = torso_w/2 + 34.5;  // 99.5  shin plate (10 thick -> 94.5..104.5)
wheel_y        = torso_w/2 + 55;    // 120.0 wheel centre (wheel spans 106..134)
servo_y        = thigh_y - link_t/2 - (servo_h + servo_spline); // 31.0 inboard servo case face; horn ends at thigh face (76)

// --- WIDE FUTURISTIC HELMET HEAD & GUITION 4.3" PORTRAIT SCREEN (mm) ---
head_shell     = 3.0;   // v2: uniform 3 mm helmet shell (was 5-9 mm walls)
visor_x        = 42.0;
visor_t        = 4.0;   // v2: 4 mm slim bezel slab (was 6 mm); front face now x=44
screen_face_x  = visor_x - visor_t/2;                  // 39.0 module front face at bezel back
screen_mod_x   = screen_face_x - screen_pcb_t/2;       // 32.1 module envelope centre
screen_pocket_d = screen_pcb_t + 1.2;                  // 15.0 pocket depth (0.5 into bezel, 0.7 rear gap)
screen_pocket_x = (visor_x - visor_t/2 + 0.5) - screen_pocket_d/2; // 33.0 pocket centre (spans 25.5..40.5)
// v4 Guition mount fix: official drawing has 4x O2.0 holes at Y=+-30.0, Z=screen_z+-54.0
// (60 x 108 mm pattern, 4.5/4.7 mm in from module edges). Bosses sit behind the pocket
// plane X=25.5 so the module slides in, then M2 screws from the rear clamp it forward.
screen_mod_hole_y   = 30.0;
screen_mod_hole_dz  = 54.0;
screen_mount_boss_d = 6.4;   // OD (fits between hole centre and shell ceiling/floor with room for 4 mm rib)
screen_mount_boss_l = 6.0;   // screw depth along X (M2 x 10: 6 mm through boss + ~4 mm into module)
screen_mount_xf     = screen_pocket_x - screen_pocket_d/2 - 0.1; // 25.4 front/contact face, 0.1 behind pocket plane
screen_mount_xr     = screen_mount_xf - screen_mount_boss_l;     // 19.4 rear screw-head face
head_w         = 120.0;  // Compact trapezoid top width (< 130 mm torso)
head_d         = 82.0;   // Compact helmet depth
head_h         = 134.0;
head_tilt_deg  = simulate ? -14 + 20 * (0.5 - 0.5 * cos($t * 360)) : -10;
head_screen_z  = -4.0;
head_helmet_top = head_screen_z + head_h * 0.46;   // 57.64
head_camera_z  = head_screen_z + screen_act_h/2 + 8; // ~50.8 (above active screen, below top)
head_camera_x  = visor_x + visor_t/2;                // 44.0 on front forehead bezel face
brow_pod_x     = head_d/2 - 22;                    // 19.0
brow_pod_z     = head_helmet_top + 3;              // 60.64 (embedded into shell)
// 2030 cavity speaker: lies on the inner cavity floor (z = -63.98), facing downward behind
// the chin grille; 30 mm along Y, 20 mm along X.
speaker_floor_z = head_screen_z - (head_h * 0.94 - 2*head_shell)/2; // -63.98 inner cavity floor (v2 3 mm chin)
speaker_x      = 11.0;                             // head-local X centre (spans 1..21; posts clear neck slot & PCB)
speaker_y      = 0.0;                              // spans y -15..+15
speaker_z      = speaker_floor_z + speaker_h/2;    // -60.58 (spans z -63.98..-57.18)

// --- REAR CARGO TRAY (mm) ---
tray_w         = 140.0;
tray_d         = 105.0;
tray_lip_h     = 20.0;
tray_floor_t   = 3.0;   // v2: 3 mm floor + underside ribs + local bolt/pocket pads (was 5 mm solid)
tray_boss_h    = 1.5;   // local raised pads around bolt counterbores (restores head depth)

// --- 4-BAR SOLVER & DERIVED KINEMATICS (Z=0 is floor, X=0 is wheel axle) ---
// Circle-circle intersection of the crank pin (around knee, radius crank_r)
// and the tie rod (around torso anchor, radius tie_len). Returns shin angle.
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

shin_deg       = fourbar_shin(crouch_deg);
axle_x         = 0.0;
axle_z         = wheel_d / 2;
knee_x         = -shin_len * sin(shin_deg);          // wheel stays under hip
knee_z         = axle_z + shin_len * cos(shin_deg);
hip_x          = knee_x + thigh_len * sin(crouch_deg);
hip_z          = knee_z + thigh_len * cos(crouch_deg);

// ============================================================================
// FAST CURVED GEOMETRY HELPERS (Renders cleanly in browser & desktop OpenSCAD)
// ============================================================================
module rrect(x, y, z, r=12) {
    linear_extrude(height=z, center=true)
        offset(r=r)
            square([max(1, x - 2*r), max(1, y - 2*r)], center=true);
}

module yz_rrect(t, w, h, r=10) {
    // Rounded rectangle lying in the Y-Z plane, extruded along X by t (centred)
    rotate([0, 90, 0])
        linear_extrude(height=t, center=true)
            offset(r=r)
                square([max(1, h - 2*r), max(1, w - 2*r)], center=true);
}

module yz_trapezoid(t, w_bot, w_top, h, r=12) {
    // V-shape / inverted-trapezoid profile lying in the Y-Z plane, extruded along X by t
    // rotate([0, -90, 0]) maps 2D +X -> world +Z (top) and 2D +Y -> world +Y
    rotate([0, -90, 0])
        linear_extrude(height=t, center=true)
            offset(r=r)
                polygon([
                    [-h/2 + r, -w_bot/2 + r],
                    [ h/2 - r, -w_top/2 + r],
                    [ h/2 - r,  w_top/2 - r],
                    [-h/2 + r,  w_bot/2 - r]
                ]);
}

module v_helmet_body(d, w_bot, w_top, h, r=16) {
    // Fast V-shape / trapezoid 3D lofted helmet (narrow chin -> wide futuristic brow)
    hull() {
        translate([0, 0, -h/2 + 10]) rrect(d * 0.80, w_bot, 20, r=r*0.75);
        translate([0, 0,  h/2 - 14]) rrect(d,        w_top, 28, r=r);
    }
}

module chamfer_body(x, y, z, r=14, taper=0.86, taper_top=0.92) {
    // Fast 3-tier loft: tapered bottom -> full middle -> chamfered top
    hull() {
        translate([0, 0, -z/2 + 6])  rrect(x * taper, y * taper, 12, r=r*0.8);
        translate([0, 0, 0])         rrect(x, y, z * 0.55, r=r);
        translate([0, 0, z/2 - 6])   rrect(x * taper_top, y * taper_top, 12, r=r*0.85);
    }
}

module tapered_link(len, w1, w2, t) {
    linear_extrude(height=t, center=true)
        hull() {
            circle(d=w1);
            translate([len, 0]) circle(d=w2);
        }
}

// v2: shared inner electronics-bay cavity (used by both torso() and torso_lid())
// 3 mm uniform shell: mid cavity 106 x 124 x 122 mm, tapered to match outer hull.
module torso_cavity() {
    chamfer_body(torso_d - 2*wall, torso_w - 2*wall, torso_h - 2*wall,
                 r=12, taper=torso_cav_taper_bot, taper_top=torso_cav_taper_top);
}

// ============================================================================
// 1. SCULPTED TORSO + REMOVABLE M3 ACCESS HATCH (torso_lid)
// ============================================================================
// Shared L-shaped rear/top hatch cutout envelope (clr expands/shrinks perimeter)
module torso_hatch_volume(clr=0.0) {
    union() {
        // Rear access opening: Y = [-54, +54], Z = [-52, +57], X = [-62, -40]
        translate([-51, 0, 2.5])
            rotate([0, 90, 0])
                rrect(109 + 2*clr, 108 + 2*clr, 24, r=6);
        // Top-rear service deck between rear tray rails (Y = [-32, +32], X = [-58, -5])
        translate([-31.5 + clr/2, 0, 61.5])
            rrect(53 + clr, 64 + 2*clr, 16, r=6);
    }
}

// ============================================================================
// v4 SUPPORT-FREE INTERNAL HOLDERS
// ----------------------------------------------------------------------------
// The v3.7 torso had ~27.8k mm^2 of horizontal, down-facing internal surface
// (mid shelf underside 8.8k, cavity roof ceiling 8.0k, LiPo deck underside
// 4.1k, rails/armour ~2.4k). Those faces cannot bridge, so the slicer filled
// the whole electronics bay with tree support (~80 g, +5 h).
// Fix: hang thin VERTICAL ribs (1.8 mm = 2 perimeters, 45-degree-free) under
// every large horizontal plate. The ribs print as plain vertical walls and cut
// each ceiling into <= 22 mm cells, which the slicer bridges in mid-air.
// Result: no support inside the torso, no change to any component station.
// ============================================================================
module rib_plates(x0, x1, y0, y1, z0, h, pitch=16, t=1.8) {
    cx = (x0 + x1) / 2;
    cy = (y0 + y1) / 2;
    cz = z0 + h / 2;
    for (x = [x0 + pitch/2 : pitch : x1])
        translate([x, cy, cz]) cube([t, y1 - y0, h], center=true);
    for (y = [y0 + pitch/2 : pitch : y1])
        translate([cx, y, cz]) cube([x1 - x0, t, h], center=true);
}

// Shared plan of the mid-torso electronics shelf: deck + ESP32/UBEC wings + bridge tab,
// clipped to the inner-wall-embedding rrect. Used for the deck AND its under-ribs.
module mid_shelf_plan(h, z) {
    intersection() {
        translate([0, 0, z]) rrect(109, 126, h, r=16);
        union() {
            translate([33.25, 0, z])   cube([42.5, 127.0, h], center=true);
            translate([-16, -46.0, z]) cube([56.0, 35.0, h], center=true);
            translate([-19, -19.5, z]) cube([26.0, 18.0, h], center=true);
            translate([-16, 46.0, z])  cube([56.0, 35.0, h], center=true);
        }
    }
}

module torso() {
    board_cx = -14.5; // XY-160D centre in torso-local X (clears rear taper & LiPo)
    board_cz = -44.0;
    shelf_z  = 7.0;   // Mid-torso electronics shelf centre (3 mm thick -> 5.5..8.5)

    difference() {
        union() {
            color("#38424D")
            chamfer_body(torso_d, torso_w, torso_h, r=18, taper=0.85);

            // Side armour / servo bezel plates + tie-rod anchor brackets
            for (side = [-1, 1]) {
                color("#262D35")
                translate([0, side * armor_y, -36])
                    rotate([90, 0, 0])
                        rrect(58, 38, 12, r=10);

                // Front-lower tie-rod anchor gusset reaching out to the rod plane (flush bottom at Z=-64; 0.5 mm clear of 6 mm tie_rod)
                color("#262D35")
                intersection() {
                    hull() {
                        translate([tie_anchor_x, side * (torso_w/2 - 2), tie_anchor_z - 36])
                            rotate([90, 0, 0]) cylinder(d=22, h=12, center=true);
                        translate([tie_anchor_x, side * (tie_y - 6.0), tie_anchor_z - 36])
                            rotate([90, 0, 0]) cylinder(d=16, h=5, center=true);  // spans |Y|=82.0..87.0 (0.5 mm gap to tie_rod 87.5)
                    }
                    translate([tie_anchor_x, side * 70, 0])
                        cube([40, 60, torso_h], center=true); // Z >= -torso_h/2 (-64.0)
                }
            }

            // Curved front lower sensor cowling (Front VL53L0X ToF)
            color("#4A5664")
            translate([torso_d/2 - 2, 0, -34])
                hull() {
                    rrect(16, 44, 24, r=7);
                    translate([8, 0, 0]) rrect(10, 32, 16, r=5);
                }

            // Neck clevis base + manual-tilt pivot ears (M4 bolt)
            color("#262D35") {
                translate([20, 0, torso_h/2 - 4])
                    rrect(44, 52, 8, r=10);
                for (side = [-1, 1])
                    translate([20, side * 15, torso_h/2 + 10])
                        rotate([90, 0, 0])
                            hull() {
                                cylinder(d=22, h=6, center=true);
                                translate([0, -10, 0]) cylinder(d=26, h=6, center=true);
                            }
            }

            // Rear tray support rails: top flush at Z = +68.0 with alignment ribs
            // v2: added under-rail gusset webs + 8 mm thread-depth bolt bosses at all 4 tray bolts
            color("#262D35")
            for (sy = [-40, 40]) {
                hull() {
                    translate([-36, sy, torso_h/2 - 4]) cube([28, 14, 8], center=true);
                    translate([-68, sy, torso_h/2 + 2]) cube([48, 14, 4], center=true);
                }
                // Alignment locating rib (mating into rear_tray underside pocket at X=-62)
                translate([-62, sy, torso_h/2 + 5.0])
                    cube([8.0, 4.0, 2.0], center=true);
                // Bolt boss under rear rail (X=-82: restores 8 mm thread engagement, was 4 mm)
                translate([-82, sy, 62.0])
                    cylinder(d=12.0, h=4.0, center=true);
                // Bolt boss on top of front rail (X=-42: bridges 4 mm gap to tray, 7 mm thread)
                translate([-42, sy, 66.0])
                    cylinder(d=12.0, h=4.0, center=true);
                // 4 mm thick triangular gusset web above torso_lid (Z>=57.2) tying rail underside into top-rear corner
                translate([0, sy, 0])
                    rotate([90, 0, 0])
                        linear_extrude(height=4.0, center=true)
                            polygon([[-48, 57.2], [-48, 64], [-86, 64]]);
            }
        }

        // v2: 3 mm uniform monocoque cavity (shared with torso_lid for flush fit)
        torso_cavity();

        // L-shaped rear/top removable hatch cutout (covered by torso_lid)
        torso_hatch_volume(clr=0.0);

        // 2x 35kg Servo Pockets: rounded, through side armour bezel
        for (side = [-1, 1])
            translate([0, side * 55.5, -36])
                rotate([90, 0, 0])
                    rrect(servo_l + 0.8, servo_w + 0.8, servo_h + 0.8, r=3);

        // H1: 35kg servo mounting-ear/flange relief (|Y| = 68..71, X +-27.5, Z +-10.5).
        // A DS3235-class servo has a ~2.5 mm integral flange at the spline end; without this
        // pocket the armour plate collides with it and the case cannot seat on the thigh plane.
        // The 4 ear screws keep their thread in the torso wall below the relief (|Y| = 62..68),
        // so clamp strength is unchanged and the outer skin (|Y| = 71..74) stays intact.
        // MEASURE YOUR SERVO: if the tabs are at the case BOTTOM, set servo_ear_relief = false.
        if (servo_ear_relief)
            for (side = [-1, 1])
                translate([0, side * 69.5, -36])
                    rotate([90, 0, 0])
                        rrect(55.0, 21.0, 3.0, r=2);

        // Armour cover / servo ear screw holes (3.2 outer bezel clearance, 2.8 inner M3 pilot)
        for (side = [-1, 1])
            for (sx = [-24.5, 24.5])
                for (sz = [-5, 5]) {
                    translate([sx, side * (armor_y + 2), -36 + sz])
                        rotate([90, 0, 0])
                            cylinder(d=3.2, h=10, center=true);
                    translate([sx, side * (torso_w/2 - 2), -36 + sz])
                        rotate([90, 0, 0])
                            cylinder(d=2.8, h=12, center=true);
                }

        // Tie-rod upper pivot holes through anchor brackets
        for (side = [-1, 1])
            translate([tie_anchor_x, side * (tie_y - 2), tie_anchor_z - 36])
                rotate([90, 0, 0])
                    cylinder(d=4.2, h=54, center=true);

        // Front VL53L0X ToF window + 10x8 mm internal wire pass-through into torso bay
        translate([torso_d/2 + 8, 0, -34])
            cube([22, 26, 13], center=true);
        translate([torso_d/2 - 4, 0, -34])
            rotate([0, 90, 0])
                rrect(8.0, 10.0, 14, r=2);

        // Neck M4 pivot bolt hole + 12x16 mm oval cable pass-through behind neck
        translate([20, 0, torso_h/2 + 12])
            rotate([90, 0, 0]) cylinder(d=4.2, h=46, center=true);
        translate([9, 0, torso_h/2 - 4])
            rrect(12, 16, 20, r=5);

        // ESP32 USB-C / Micro-USB external debug window on -Y side wall (X=-19, Z=+18)
        translate([-19, -(torso_w/2 - 2), 18.0])
            rotate([90, 0, 0])
                rrect(16.0, 10.0, 14, r=2.5);

        // 4x M3 pilot bores in rear_tray support rails (X=-42 & -82, Y=+-40, 8mm deep)
        for (rx = [-82, -42])
            for (ry = [-40, 40])
                translate([rx, ry, torso_h/2 + 0.5])
                    cylinder(d=2.8, h=9.0, center=true);

        // Angled side cooling louvers (v2: slimmer 26 x 9 mm slots leave 7 mm wall pillars)
        for (side = [-1, 1])
            for (vz = [-4, 12, 28])
                translate([14, side * (torso_w/2 - 2), vz])
                    rotate([0, -24, 0])
                        rrect(26, 9, 5, r=2);

        // Engraved interior floor label for XY-160D motor driver (0.7 mm deep at Z=-61.0)
        translate([-14.5, 0, -61.0])
            rotate([0, 0, -90])
                linear_extrude(height=1.4, center=true)
                    text("XY-160D", size=5.5, halign="center", valign="center", font="Liberation Sans:style=Bold");

        // Engraved outer -Y wall label above ESP32 USB debug port (0.7 mm deep at Y=-65.0)
        translate([-19, -(torso_w/2), 27.5])
            rotate([90, 0, 0])
                linear_extrude(height=1.4, center=true)
                    text("USB", size=4.5, halign="center", valign="center", font="Liberation Sans:style=Bold");
    }

    // 6x M3 screw bosses for torso_lid (4x rear face at Y=+-46, Z=-42/+40; 2x top-rear at X=-10.5, Y=+-24)
    // Bounded by outer torso hull so anchor webs never poke through the 3 mm curved corners
    color("#4A5664")
    intersection() {
        chamfer_body(torso_d, torso_w, torso_h, r=18, taper=0.85);
        union() {
            for (ly = [-46, 46])
                for (lz = [-42, 40])
                    translate([-41.5, ly, lz])
                        rotate([0, 90, 0])
                            difference() {
                                union() {
                                    cylinder(d=8.5, h=10.0, center=true); // spans X=-46.5..-36.5 (clear of lid inner skin)
                                    // Anchor web to side cavity wall (clipped flush to outer skin by intersection)
                                    translate([0, ly > 0 ? 7.5 : -7.5, 0])
                                        cube([8.5, 15.0, 10.0], center=true);
                                }
                                cylinder(d=2.8, h=11.0, center=true);
                            }
            for (ty = [-24, 24])
                translate([-10.5, ty, 52.575])
                    difference() {
                        union() {
                            cylinder(d=8.5, h=8.15, center=true); // spans Z=+48.5..+56.65 (0.35 mm below lid boss)
                            // Lower bridge web staying below lid deck (X=-10.5..-5.0, Z=+48.5..+56.65)
                            translate([2.75, 0, 0])
                                cube([5.5, 8.5, 8.15], center=true);
                            // Stepped anchor fusing into solid 3 mm torso roof for X=-5.0..-1.0 (Z=48.5..62.0)
                            translate([7.5, 0, 2.675])
                                cube([4.0, 8.5, 13.5], center=true);
                        }
                        cylinder(d=2.8, h=9.5, center=true);
                    }
        }
    }

    // v4: roof-ceiling ribs (8 mm deep, 16 mm pitch). The cavity ceiling at Z=+61 was the
    // single biggest internal overhang (~8.0k mm^2, unsupported across the whole bay).
    // Vertical ribs split it into bridgeable cells -> no support, and the roof gets stiffer.
    color("#262D35")
    difference() {
        intersection() {
            // +0.8 mm on the cavity so the rib ends embed 0.4 mm into the shell wall
            chamfer_body(torso_d - 2*wall + 0.8, torso_w - 2*wall + 0.8, torso_h - 2*wall + 0.8,
                         r=12, taper=torso_cav_taper_bot, taper_top=torso_cav_taper_top);
            rib_plates(-56, 56, -64, 64, 56.0, 5.4, pitch=22, t=1.8);
        }
        torso_hatch_volume();
        translate([9, 0, torso_h/2 - 4]) rrect(12, 16, 20, r=5); // keep neck cable pass-through open
    }

    // Internal M3 boss pads for 8x hip servo ear screws (O2.8 pilot |Y|=57..65 -> 8 mm thread depth)
    color("#4A5664")
    for (side = [-1, 1])
        for (sx = [-24.5, 24.5])
            for (sz = [-5, 5])
                translate([sx, side * 61.0, -36 + sz])
                    rotate([90, 0, 0])
                        difference() {
                            cylinder(d=7.5, h=4.0, center=true); // spans |Y|=59..63 (embeds into 3 mm wall)
                            cylinder(d=2.8, h=5.0, center=true);
                        }

    // Internal M3 standoffs for XY-160D (55 x 55 mm PCB, 48.2 x 48.2 mm M3 grid)
    for (mx = [board_cx - driver_pitch/2, board_cx + driver_pitch/2])
        for (my = [-driver_pitch/2, driver_pitch/2])
            translate([mx, my, -56.5])
                difference() {
                    cylinder(d=7.0, h=9.0, center=true);
                    cylinder(d=2.8, h=10.0, center=true);
                }

    // Front VL53L0X GY-530 M3 mounting bosses (19.5 mm hole spacing, anchored 1 mm into X<=53 back wall)
    color("#4A5664")
    for (vy = [-9.75, 9.75])
        translate([56.0, vy, -34])
            rotate([0, 90, 0])
                difference() {
                    cylinder(d=5.5, h=8.0, center=true); // spans X=52..60
                    cylinder(d=2.7, h=9.0, center=true);
                }

    // Raised 3S LiPo battery cradle above hip servos (fits 110 x 35 x 25 mm TCB XT60 pack at X=+27.5, Z=-9.5; floor Z=-22.0)
    // Twin support pillars sit at Y=+-24, X=+18..+44 (clear of XY-160D X<=+13 and servos |Y|>=31)
    color("#262D35") {
        // Twin cradle pillars rising from floor Z=-61 to Z=-24.5 (bottom of deck)
        for (py = [-24, 24])
            translate([31, py, -42.75])
                cube([26, 6.0, 36.5], center=true);
        // Slotted cradle deck at Z=-23.25 (2.5 mm thick -> Z=-24.5..-22.0, clears servo pockets Z<=-25.35)
        difference() {
            translate([27.5, 0, -23.25])
                cube([lipo_w + 4, lipo_l + 2, 2.5], center=true);
            // 2x Velcro battery strap slots (22 x 3.5 mm)
            for (sy = [-16, 16])
                translate([27.5, sy, -23.25])
                    rrect(22, 3.5, 4.0, r=1.0);
            // Engraved 3S LiPo label on raised cradle floor (0.6 mm deep at Z=-22.0)
            translate([27.5, 0, -22.0])
                rotate([0, 0, -90])
                    linear_extrude(height=1.2, center=true)
                        text("3S LIPO", size=4.8, halign="center", valign="center", font="Liberation Sans:style=Bold");
        }
        // v4: 6 mm under-ribs under the cradle deck (16 mm pitch) so its ~4.1k mm^2 flat
        // underside bridges instead of pulling a support tower out of the floor bay.
        // Clipped to the deck footprint and |Y| <= 42 so nothing enters the servo pockets.
        intersection() {
            rib_plates(8, 47, -42, 42, -29.5, 5.4, pitch=20, t=1.8);
            translate([27.5, 0, -27.5])
                cube([lipo_w + 4, 84.0, 7.0], center=true);
        }
        // Retention lips (front 5mm lip, rear 2.5mm slide-over lip, split end stops for XT60/balance cable routing)
        translate([27.5 + lipo_w/2 + 1.5, 0, -19.5])
            cube([2.5, 64, 5.0], center=true);
        translate([27.5 - lipo_w/2 - 1.5, 0, -20.75])
            cube([2.5, 64, 2.5], center=true);
        for (sy = [-(lipo_l/2 + 1.5), lipo_l/2 + 1.5])
            for (sx = [-10, 10])
                translate([27.5 + sx, sy, -19.5])
                    cube([10.0, 2.5, 5.0], center=true);
    }

    // U-shaped Mid-torso electronics shelf (Z = +7.0, top = +8.5):
    // v4: 7 mm under-ribs (16 mm pitch) turn the 8.8k mm^2 flat underside into bridgeable
    // cells, so the shelf prints with zero support while keeping every component station.
    color("#262D35")
    difference() {
        union() {
            mid_shelf_plan(3.0, shelf_z);
            intersection() {
                mid_shelf_plan(6.4, 2.7);
                rib_plates(-48, 56, -65, 65, -0.5, 6.4, pitch=20, t=1.8);
            }
        }
        // Cable routing slots over LiPo ends (Y=+-49) and front-mid channel (Y=+-17)
        for (cy = [-49, 49])
            translate([29, cy, shelf_z])
                rrect(18, 8, 5, r=3);
        for (cy = [-17, 17])
            translate([16, cy, shelf_z])
                rrect(10, 12, 5, r=3);
        // Engraved upper U-shelf bay labels (0.6 mm deep on top face Z=+8.5)
        translate([39.5, 0, shelf_z + 1.5])
            rotate([0, 0, -90])
                linear_extrude(height=1.2, center=true)
                    text("MPU6050", size=4.0, halign="center", valign="center", font="Liberation Sans:style=Bold");
        translate([-19, -34, shelf_z + 1.5])
            rotate([0, 0, -90])
                linear_extrude(height=1.2, center=true)
                    text("ESP32", size=4.8, halign="center", valign="center", font="Liberation Sans:style=Bold");
        translate([-16, 42, shelf_z + 1.5])
            rotate([0, 0, 0])
                linear_extrude(height=1.2, center=true)
                    text("UBEC 6V", size=4.2, halign="center", valign="center", font="Liberation Sans:style=Bold");
        for (by = [-35, 35])
            translate([28, by, shelf_z + 1.5])
                rotate([0, 0, -90])
                    linear_extrude(height=1.2, center=true)
                        text(by > 0 ? "5V P4" : "5V ESP", size=3.2, halign="center", valign="center", font="Liberation Sans:style=Bold");
    }

    // GY-521 MPU-6050 M3 mounting bosses (X=+24, Y=0, PCB bottom Z=+10.5, 15.2 mm hole pitch)
    color("#4A5664") {
        for (iy = [-7.6, 7.6])
            translate([24, iy, 9.5])
                difference() {
                    cylinder(d=5.5, h=2.0, center=true);
                    cylinder(d=2.7, h=3.0, center=true);
                }
        translate([15.0, 0, 9.5])
            cube([2.0, 14.0, 2.0], center=true); // alignment stop edge
    }

    // ESP32 NodeMCU-32S raised M3 standoffs on -Y wing (X=-19, Y=-34, PCB bottom Z=+16.5; USB faces -Y debug window)
    color("#4A5664")
    for (ex = [-10.2, 10.2])
        for (ey = [-21.6, 21.6])
            translate([-19 + ex, -34 + ey, 12.5])
                difference() {
                    cylinder(d=5.5, h=8.0, center=true);
                    cylinder(d=2.7, h=9.0, center=true);
                }

    // Hobbywing 5A UBEC retention rails + 2x M3 tie-down bosses on +Y wing (X=-16, Y=+42, bottom Z=+8.5)
    color("#4A5664") {
        for (uy = [42 - ubec_w/2 - 1.5, 42 + ubec_w/2 + 1.5])
            translate([-16, uy, 12.5])
                cube([ubec_l - 8, 2.5, 8.0], center=true);
        for (by = [30.5, 53.5])
            translate([-16, by, 11.5])
                difference() {
                    cylinder(d=6.5, h=6.0, center=true);
                    cylinder(d=2.8, h=7.0, center=true);
                }
    }

    // 2x Mini560 5V Buck mounting cradles + M3 hold-down bosses on front shelf (X=+28, Y=+-35, bottom Z=+8.5)
    color("#4A5664")
    for (by = [-35, 35]) {
        translate([28, by, 10.0])
            difference() {
                cube([buck_l + 4, buck_w + 4, 3.0], center=true);
                translate([0, 0, 0.5]) cube([buck_l + 0.6, buck_w + 0.6, 3.5], center=true);
                // Engraved 5V Buck labels matching U-shelf cutout underneath
                translate([0, 0, -1.25])
                    rotate([0, 0, -90])
                        linear_extrude(height=1.2, center=true)
                            text(by > 0 ? "5V P4" : "5V ESP", size=3.2, halign="center", valign="center", font="Liberation Sans:style=Bold");
            }
        translate([28, by > 0 ? by - 12.5 : by + 12.5, 11.5])
            difference() {
                cylinder(d=6.0, h=6.0, center=true);
                cylinder(d=2.8, h=7.0, center=true);
            }
    }
}

// Removable M3-bolted L-shaped rear/top torso access hatch with switch, XT60/voltage check & motor cable ports
module torso_lid() {
    difference() {
        union() {
            // Outer contoured shell matching torso skin with 0.35 mm perimeter clearance
            color("#262D35")
            difference() {
                intersection() {
                    chamfer_body(torso_d, torso_w, torso_h, r=18, taper=0.85);
                    torso_hatch_volume(clr=-0.35);
                }
                // Hollow inside leaving 3 mm shell wall (v2: matches torso_cavity)
                torso_cavity();
            }

            // 4x rear M3 screw standoffs (contoured flush to lid shell, inner face X=-46.85 -> 0.35 mm gap to torso boss)
            color("#262D35")
            intersection() {
                chamfer_body(torso_d, torso_w, torso_h, r=18, taper=0.85);
                for (ly = [-46, 46])
                    for (lz = [-42, 40])
                        translate([-51.85, ly, lz])
                            rotate([0, 90, 0])
                                cylinder(d=8.5, h=10.0, center=true); // inner end at X=-46.85
            }

            // v2: internal stiffening ribs on rear hatch panel + under top-rear service deck
            color("#262D35")
            intersection() {
                chamfer_body(torso_d, torso_w, torso_h, r=18, taper=0.85);
                torso_hatch_volume(clr=-0.35);
                union() {
                    for (rz = [-20, 8])
                        translate([-53, 0, rz])
                            cube([12, 84, 2.8], center=true);
                    translate([-30, 0, 57.5])
                        cube([44, 2.8, 7.0], center=true);
                }
            }

            // v2: local clamp bosses under top-rear M3 screws (restore 4 mm shoulder on 3 mm deck)
            color("#262D35")
            for (ty = [-24, 24])
                translate([-10.5, ty, 59.0])
                    cylinder(d=12.0, h=4.0, center=true); // Z=57.0..61.0, 0.35 mm above torso boss
        }

        // 4x rear M3 through-holes + outer counterbores (Y=+-46, Z=-42/+40)
        for (ly = [-46, 46])
            for (lz = [-42, 40]) {
                translate([-52, ly, lz])
                    rotate([0, 90, 0])
                        cylinder(d=3.4, h=16.0, center=true);
                translate([-55.5, ly, lz])
                    rotate([0, 90, 0])
                        cylinder(d=6.4, h=10.0, center=true); // counterbore stops at X=-50.5 (>=3.65 mm shoulder)
            }

        // 2x top-rear M3 through-holes + top counterbores (X=-10.5, Y=+-24; 7 mm deck Z=+57..+64)
        for (ty = [-24, 24]) {
            translate([-10.5, ty, 60.5])
                cylinder(d=3.4, h=12.0, center=true);
            translate([-10.5, ty, 62.25])
                cylinder(d=6.4, h=5.5, center=true); // M4 fix: cuts Z=+59.5..+65 -> M3 head recessed 1.5 mm (2.5 mm shoulder Z=+57..+59.5)
        }

        // Main Power Rocker Switch cutout (13.2 x 19.6 mm KCD1-101 snap-in, Y=-22, Z=+39, above ESP32)
        translate([-54, -22, 39])
            rotate([0, 90, 0])
                cube([19.6, 13.2, 14], center=true);

        // XT60 & 3S Balance Voltage-Check diagnostic access window (26 x 14 mm, Y=+18, Z=+39)
        translate([-54, 18, 39])
            rotate([0, 90, 0])
                rrect(14.0, 26.0, 14, r=3);

        // 2x M3 zip-tie/clamp pilot holes flanking XT60/voltage port
        for (zy = [18 - 17, 18 + 17])
            translate([-54, zy, 39])
                rotate([0, 90, 0])
                    cylinder(d=2.8, h=14, center=true);

        // 2x lower motor & Hall encoder cable grommet notches (14 x 12 mm at Y=+-36, Z=-47)
        for (my = [-36, 36])
            translate([-52, my, -47])
                rotate([0, 90, 0])
                    rrect(14.0, 12.0, 16, r=4);

        // Engraved rear lid diagnostic port labels (0.7 mm deep on vertical rear skin X=-56.0)
        translate([-(torso_d/2), -22, 23.5])
            rotate([90, 0, -90])
                linear_extrude(height=1.4, center=true)
                    text("PWR", size=4.8, halign="center", valign="center", font="Liberation Sans:style=Bold");
        translate([-(torso_d/2), 18, 23.5])
            rotate([90, 0, -90])
                linear_extrude(height=1.4, center=true)
                    text("XT60", size=4.8, halign="center", valign="center", font="Liberation Sans:style=Bold");
    }
}

// ============================================================================
// 2. CURVED HELMET HEAD — PORTRAIT GUITION 4.3" + FOREHEAD CAMERA + UP-TOF
// ============================================================================
module head_visor() {
    // Compact crisp straight-edged trapezoid helmet: 120 mm top brow -> 96 mm chin
    w_top = 120.0;
    w_bot = 96.0;
    difference() {
        union() {
            // Crisp straight-sided trapezoid shell (small r=6 edges, flat slanted sides, tapered rear)
            // v2: front slab spans x=-14..41 (meets rear slab at x=-14, no thin transition wedge)
            color("#4A5664")
            hull() {
                translate([13.5, 0, head_screen_z])
                    yz_trapezoid(55, w_bot, w_top, head_h * 0.94, r=6);
                translate([-24, 0, 0])
                    yz_trapezoid(20, w_bot * 0.84, w_top * 0.86, head_h * 0.84, r=6);
            }

            // v4.3 full-face crisp trapezoid dark front bezel. Was a smaller inset plate
            // (w_bot-14 / w_top-16, head_h-16) that left the helmet's front face hovering as an
            // 8-10 mm wide ring ~3 mm above the bed in visor-down printing (2.6k mm^2 of support
            // interface + a full footprint tree bed). Matching the hull's front trapezoid exactly
            // puts the whole face on the bed: zero overhang ring, same window/camera cutouts.
            color("#181A1D")
            translate([visor_x, 0, head_screen_z])
                yz_trapezoid(visor_t, w_bot, w_top, head_h * 0.94, r=6);

            // Sleek side ear pods mounted flush on the straight trapezoid sides
            for (side = [-1, 1]) {
                color("#2E86AB")
                translate([-2, side * (w_top/2 - 6), 12])
                    rotate([90, 0, side * 5])
                        cylinder(d1=32, d2=24, h=10, center=true);
            }

            // Top forehead pod for upward VL53L0X ToF (embedded into helmet top)
            color("#262D35")
            translate([brow_pod_x, 0, brow_pod_z])
                hull() {
                    rrect(24, 36, 12, r=4);
                    translate([-4, 0, 3]) rrect(16, 28, 8, r=3);
                }

            // Manual-tilt neck tongue (entirely in head_front x >= -20, M4 pivot at x = -8)
            color("#262D35")
            translate([-8, 0, -head_h/2 + 4])
                rotate([90, 0, 0])
                    hull() {
                        translate([0, -16, 0]) cylinder(d=22, h=22, center=true);
                        translate([3, 14, 0])  cylinder(d=28, h=22, center=true);
                    }
        }

        // v2: uniform 3 mm shell cavity (front slab x=-14..38; rear slab x=-31..-18)
        hull() {
            translate([12, 0, head_screen_z])
                yz_trapezoid(52, w_bot - 2*head_shell, w_top - 2*head_shell,
                             head_h * 0.94 - 2*head_shell, r=4);
            translate([-24.5, 0, 0])
                yz_trapezoid(13, w_bot * 0.84 - 2*head_shell, w_top * 0.86 - 2*head_shell,
                             head_h * 0.84 - 2*head_shell, r=4);
        }

        // Neck M4 pivot hole + rear-exiting cable slot (X=-2.2, clears M4 bolt & 2030 speaker)
        translate([-8, 0, -head_h/2 - 12])
            rotate([90, 0, 0]) cylinder(d=4.2, h=26, center=true);
        translate([-2.2, 0, -62.0])
            rrect(6.0, 11.0, 24.0, r=2.5); // vertical passage Z=-74..-50 (X=-5.2..+0.8)
        translate([-11.0, 0, -69.0])
            rrect(18.0, 11.0, 10.0, r=2.5); // rear-exiting channel above M4 bolt (Z=-74..-64, X=-20..-2)

        // Recessed Portrait Module Pocket (69.41 x 117.01 x 13.8 mm envelope) behind the bezel
        translate([screen_pocket_x, 0, head_screen_z])
            cube([screen_pocket_d, screen_pcb_w + 1.5, screen_pcb_h + 1.5], center=true);

        // Rounded Portrait Touch Window framing the 56.16 x 93.60 mm active area (+0.6 mm per side)
        translate([visor_x + visor_t/2 - 0.5, 0, head_screen_z])
            yz_rrect(12, screen_act_w + 1.2, screen_act_h + 1.2, r=6);

        // Forehead OV02C10 Camera Aperture (centred above active screen, top bezel of module)
        translate([visor_x - 2.0, 0, head_camera_z])
            rotate([0, 90, 0])
                cylinder(d1=8, d2=10, h=36, center=true);

        // Upward GY-530 VL53L0X ToF cutout in top brow pod (25 x 10.7 mm carrier).
        // M3 fix: floor raised to Z=58.5 (cut 58.5..72.64) so the shell membrane under the
        // ToF bosses is ~2.5 mm thick instead of 0.66 mm.
        translate([brow_pod_x, 0, 65.57])
            cube([15, 27, 14.14], center=true);

        // v3.4 C4: full-width wire trench from the brow ToF pod floor into the head cavity.
        // One 3.6 x 24 mm through-slot along the rear of the pod floor (X=11.5..15.1,
        // Y=-12..+12, Z=55..59, r=1.3): the GY-530 header at either Y end of the board can
        // be fed straight down past the PCB rear edge (X=13.65), whatever its 4/6-pin plug
        // orientation. Clears the O6.8 M3 bosses (X>=15.6) by 0.5 mm.
        translate([13.3, 0, 57.0])
            rrect(3.6, 24.0, 4.0, r=1.3);

        // v3.5: unmistakable O8 mm round wire hole at (X=17.5, Y=0), overlapping the rear
        // trench into a keyhole through the 2.5 mm pod floor (Z=55..59). Boss inner edges
        // are at |Y|=6.35, so 2.35 mm of floor stays under/beside each boss; the GY-530
        // PCB spans X=13.65..24.35 at Z>=63.64, leaving 5.14 mm under-PCB wire clearance.
        translate([17.5, 0, 57.0])
            cylinder(d=8.0, h=4.0, center=true, $fn=48);

        // Bottom chin 2030 speaker grille (v3.3 C3): 5 x 12 mm slots (X=7..19) inside the
        // 20 x 30 speaker face (X=1..21); rear edge is 1.41 mm clear of the neck tongue root
        // at the chin underside (0.81 mm at the cavity floor) so every slot is fully open.
        for (sy = [-11, -5.5, 0, 5.5, 11])
            translate([13.0, speaker_y + sy, -62.0])
                rrect(12, 2.6, 18, r=1.2);

        // Forward lower-cheek acoustic vents on the straight trapezoid cheeks (above lower Guition posts)
        for (side = [-1, 1])
            for (vz = [-24, -31, -38])
                translate([34, side * 39, vz])
                    rotate([0, 90, 0])
                        rrect(3.0, 6.0, 26, r=1.0);

        // Rear/lower Guition JC4880P443C USB-C + MicroSD diagnostic access slot on head_back_cover
        // (22 mm W x 14 mm H, Y=-11..+11, Z=-39..-25; clear of M3 bosses |Y|>=31.25 & bottom tab Z<=-52.0)
        translate([-32.0, 0, -32.0])
            rotate([0, 90, 0])
                rrect(14.0, 22.0, 12.0, r=3.0);
    }

    // 4x M3 rear-cover mating bosses bridging head_front (x>=-20) and head_back_cover (x<=-20),
    // radially webbed to side walls & bounded by the outer helmet hull so zero islands or poke-out occur
    color("#4A5664")
    intersection() {
        hull() {
            translate([13.5, 0, head_screen_z])
                yz_trapezoid(55, w_bot, w_top, head_h * 0.94, r=6);
            translate([-24, 0, 0])
                yz_trapezoid(20, w_bot * 0.84, w_top * 0.86, head_h * 0.84, r=6);
        }
        union() {
            for (zc = [38.0, -38.0])
                for (hy = zc > 0 ? [-42.5, 42.5] : [-35.5, 35.5]) {
                    translate([-21.5, hy, zc]) {
                        rotate([0, 90, 0]) cylinder(d=8.5, h=21.0, center=true); // spans X=-32..-11
                        translate([0, hy > 0 ? 7.0 : -7.0, 0])
                            cube([21.0, 14.0, 8.5], center=true);
                    }
                    // v4.4: support-free underside for visor-down printing. With the visor face down,
                    // local +X is down, so the flat X=-11 end of each boss/web was a horizontal overhang
                    // 55 mm above the bed (the tallest tree in head_front). Everything below (X > -11)
                    // exists only in head_front (back cover clips at X <= -20): add a 45 deg buttress
                    // prism (8.5 mm wide in Z, same as web) whose top at X=-11 spans the full O8.5 boss
                    // PLUS the web out to |y|=|hy|+20, then slopes 45 deg down to the side wall where the
                    // outer-hull intersection clips it into the 3 mm shell. The only previously flat
                    // down-facing surface (boss end) is now internal; exposed ramp face is a 45 deg overhang.
                    s = hy > 0 ? 1 : -1;
                    translate([0, 0, zc - 4.25]) linear_extrude(height=8.5)
                        polygon([[-11.0, hy - s*4.25], [13.25, hy + s*20.0], [-11.0, hy + s*20.0]]);
                }
        }
    }

    // 2030 speaker corner retainer posts anchored 1.5 mm into the -63.98 cavity floor (Z=-65.48..-56.48).
    // Offset = half speaker + 0.3 mm clearance + 1.2 mm post half-width, so the post inner faces
    // sit 0.3 mm outside the 20 x 30 speaker (X = 0.7..21.3 clear span). Front posts end at
    // X = 23.7 (0.8 mm clear of the screen pocket wall at 24.5, 1.5 mm clear of the Guition module).
    color("#4A5664")
    for (sx = [-1, 1])
        for (sy = [-1, 1])
            translate([speaker_x + sx*(speaker_w/2 + 0.3 + 1.2),
                       speaker_y + sy*(speaker_l/2 + 0.3 + 1.2),
                       speaker_floor_z - 1.5 + 4.5])
                cube([2.4, 2.4, 9.0], center=true);

    // v4.2 Guition JC4880P443C 4x M2 rear mounts - support-free 45 deg gusseted bosses.
    // Confirmed official hole pattern: 4x O2.0 holes at Y=+-30.0, Z=head_screen_z+-54.0
    // (= Z +50.0 / -58.0; 60 x 108 mm rectangle). Contact face at X=25.4 (0.1 behind the
    // pocket plane 25.5) so the module rear sits at 25.4 and front at 39.2.
    // The bay behind the bezel is hollow (3 mm shell only), so v4's free-standing posts
    // (held by a flat side rib) showed as overhangs in visor-down printing. v4.2 ties
    // each boss to the cavity roof (top pair, Z=55.98) or floor (bottom pair, Z=-63.98)
    // with a 6.4 mm wide gusset whose UNDERSIDE is a 45 deg ramp running from the boss
    // up into the wall - a plain vertical wall growing off the shell, no flat bracket
    // underside. Only the tiny O4.4 contact ring (45 deg lead-in around the M2 hole)
    // remains at the contact plane and bridges across the O2.4 hole.
    // Fasteners: 4x M2 x 10 mm from the rear (head at X=19.4, ~4 mm engaged into module).
    color("#4A5664")
    for (gy = [-screen_mod_hole_y, screen_mod_hole_y])
        for (gz = [head_screen_z - screen_mod_hole_dz, head_screen_z + screen_mod_hole_dz]) {
            // gusset profile in (X, Z): 45 deg ramp from boss top/bottom edge at the X=25.4
            // contact plane, up/down into the 3 mm shell (roof to Z=56.6, floor to Z=-64.6)
            gz_wall = gz > head_screen_z ? 56.6 : -64.6;              // 0.6 mm inside the shell wall
            gz_edge = gz + (gz > head_screen_z ? 1 : -1) * screen_mount_boss_d/2; // 53.2 / -61.2
            gx_ramp = screen_mount_xf - abs(gz_wall - gz_edge);       // 22.0 (45 deg)
            difference() {
                union() {
                    // O6.4 boss (X=19.4..24.4) + 1 mm x 45 deg lead-in to O4.4 contact face
                    translate([screen_mount_xr, gy, gz]) rotate([0, 90, 0]) {
                        cylinder(d=screen_mount_boss_d, h=screen_mount_boss_l - 1.0);
                        translate([0, 0, screen_mount_boss_l - 1.0])
                            cylinder(d1=screen_mount_boss_d, d2=4.4, h=1.0);
                    }
                    // 45 deg gusset: 6.4 mm wide (same as boss), ramps from boss edge into shell
                    translate([0, gy + screen_mount_boss_d/2, 0]) rotate([90, 0, 0])
                        linear_extrude(height = screen_mount_boss_d)
                            polygon([[25.4, gz_edge], [gx_ramp, gz_wall], [19.4, gz_wall], [19.4, gz_edge]]);
                }
                // O2.4 M2 clearance through-hole (full length)
                translate([screen_mount_xr - 0.5, gy, gz]) rotate([0, 90, 0])
                    cylinder(d=2.4, h=screen_mount_boss_l + 2.0, $fn = 24);
            }
        }

    // Upward VL53L0X GY-530 M3 mounting bosses inside top brow pod (M3 fix).
    // Bosses span Z=58.5..63.64 on the raised 2.5 mm pocket floor, O6.8 OD, blind O2.7 pilot.
    // M3 x 6 gives ~4.4 mm engagement when the head clamps the 1.6 mm GY-530 PCB
    // (tip at Z=59.2 clears the pilot floor at 58.5). Measure your PCB before going longer.
    color("#4A5664")
    for (ty = [-9.75, 9.75])
        translate([brow_pod_x, ty, 61.07])
            difference() {
                cylinder(d=6.8, h=5.14, center=true); // Z = 58.5..63.64
                cylinder(d=2.7, h=5.14, center=true);
            }
}

// ============================================================================
// 3. CURVED REAR CARGO TRAY (300-400g Capacity, M3-Bolted to Torso Rails)
// ============================================================================
module rear_tray() {
    color("#262D35")
    difference() {
        union() {
            // Main shell: recessed cargo bed, side tie-down slots & underside alignment pockets
            difference() {
                chamfer_body(tray_d, tray_w, tray_lip_h, r=14, taper=0.92);

                // Recessed cargo bed (v2: 15 mm perimeter margin -> ~1.9 mm rim walls vs 0.4 mm; flat Z=-10 bottom)
                translate([0, 0, tray_floor_t + 2])
                    rrect(tray_d - 15, tray_w - 15, tray_lip_h + 4, r=10);

                // Side tie-down & lightening slots
                for (side = [-1, 1])
                    for (sx = [-24, 0, 24])
                        translate([sx, side * (tray_w/2 - 2), 3])
                            rrect(16, 16, 6, r=2.5);

                // 2x underside alignment pockets matching torso rail locating ribs (torso X=-62 -> tray X=-3)
                for (ty = [-40, 40])
                    translate([-3, ty, -tray_lip_h/2 + 1.0])
                        cube([8.6, 4.6, 2.5], center=true);
            }

            // Internal floor stiffening ribs (Z=-7.0..-4.0, tied cleanly into rim walls; supportless flat bottom at Z=-10.0).
            // M2 fix: 3 mm tall so the cargo plane (rib tops) sits 0.5 mm above the M3 bolt heads at Z=-4.5.
            intersection() {
                chamfer_body(tray_d, tray_w, tray_lip_h, r=14, taper=0.92);
                union() {
                    for (ry = [-20, 0, 20])
                        translate([0, ry, -5.5])
                            cube([94.0, 3.0, 3.0], center=true);
                    // v3.2: vertical ribs moved off the bolt columns (bolts at X=-23/+17, Y=+-40) so the
                    // O6.2 counterbores open into clear cells instead of being capped by a rib line
                    // (rib half-width 1.5 + counterbore r 3.1 = 4.6 mm < 10 mm spacing to nearest rib).
                    for (rx = [-33, -3, 27])
                        translate([rx, 0, -5.5])
                            cube([3.0, 129.0, 3.0], center=true);
                }
            }

            // Local bolt reinforcement pads (solid here; drilled in the final pass below so ribs can never occlude holes)
            for (tx = [-23, 17])
                for (ty = [-40, 40])
                    translate([tx, ty, -tray_lip_h/2 + tray_floor_t + tray_boss_h/2])
                        cylinder(d=11.0, h=tray_boss_h, center=true);

            // Local alignment-pocket roof pads (12 x 8 x 2 mm)
            for (ty = [-40, 40])
                translate([-3, ty, -tray_lip_h/2 + tray_floor_t + 1.0])
                    cube([12.0, 8.0, 2.0], center=true);
        }

        // FINAL DRILLING PASS after ribs + pads: 4x M3 through-holes matching torso rails
        // (torso X=-82,-42 -> tray X=-23,+17, Y=+-40). Counterbore seat at Z=-7.5 leaves a 2.5 mm floor shoulder.
        for (tx = [-23, 17])
            for (ty = [-40, 40]) {
                translate([tx, ty, -tray_lip_h/2 + 2.5])
                    cylinder(d=3.4, h=8.0, center=true);
                translate([tx, ty, -tray_lip_h/2 + 4.0])
                    cylinder(d=6.2, h=3.0, center=true);
            }
    }
}

// ============================================================================
// 4. FUTURISTIC TRUSS LEG LINKS + MIRRORED JGB37-520 MOTOR MOUNTS
// ============================================================================
module thigh_link(side=1) {
    boss_t = link_t + 2;   // 12 mm knee boss (clears 4-bar tie rod outboard)
    // Mirror the part for the right leg so the bearing pocket always faces OUTBOARD
    mirror([0, 0, side < 0 ? 1 : 0]) {
        color("#A8B2BD")
        difference() {
            union() {
                // C2: knee end narrowed to 22 mm (link_w - 4) so the tie-rod lower-pivot M4 nyloc
                // (|Y| 81.1..86.3) clears the thigh edge at full 70 deg crouch (+1.32 mm; was -0.68 mm).
                tapered_link(thigh_len, link_w + 4, link_w - 4, link_t);
                // Hip hub reinforcement + Rabot-style knee boss
                cylinder(d=link_w + 4, h=link_t + 2, center=true);
                translate([thigh_len, 0, 0])
                    cylinder(d=link_w + 8, h=boss_t, center=true);
            }

            // Truss lightening windows
            for (lx = [32, 64])
                translate([lx, 0, 0])
                    rrect(22, 10, link_t + 2, r=4);

            // Hip 25T servo horn holes. Hub centre bore opened to O7.6 (M1) so the O7 spline
            // and the horn's centre retaining screw head (O5.5) clear the hub.
            cylinder(d=7.6, h=link_t + 4, center=true);
            for (a = [0, 90, 180, 270])
                rotate([0, 0, a]) translate([7.5, 0, 0])
                    cylinder(d=3.1, h=link_t + 4, center=true);

            // Knee M8 axle hole + 608ZZ bearing seat (press-fit from outboard face)
            translate([thigh_len, 0, 0]) {
                cylinder(d=axle_hole_d, h=boss_t + 4, center=true);
                translate([0, 0, -boss_t/2 + (bearing_h + 0.4)/2])
                    cylinder(d=bearing_od + 0.2, h=bearing_h + 0.4, center=true);
                // C1 fix: O13 clearance bore through the remaining inboard wall (local Z=+1.4..+6.0)
                // so the 5 mm M8 sleeve passes through and clamps ONLY the 608ZZ inner race.
                // The outer race stays free in the O22.4 pocket (0.4 mm axial float) -> knee rotates.
                translate([0, 0, 3.5])
                    cylinder(d=13.0, h=6.0, center=true);
            }
        }
    }
}

module shin_motor_mount(side=1) {
    // Mirrored for right side so the motor always sits INBOARD of the shin plate.
    // JGB37-520 has a 7.0 mm eccentric offset between its 6 mm shaft (at X=shin_len) and Ø37 mm gearbox (at X=shin_len - 7.0).
    gb_x = shin_len - motor_offset; // 108.0 mm
    collar_od = motor_d + 9.6;      // 47.0 mm (v2: 4.7 mm clamp wall vs 5.7 mm, ~8 g lighter pair)
    mirror([0, 0, side < 0 ? 1 : 0]) {
        color("#38424D")
        difference() {
            union() {
                tapered_link(shin_len, link_w, link_w + 2, link_t);
                // Wider knee hub for the 608ZZ bearing / M8 pivot
                translate([0, 0, 0])
                    cylinder(d=link_w + 6, h=link_t, center=true);
                // Flush Ø49 mm gearbox mounting flange merged into shin plate (Z=-5..+5)
                translate([gb_x, 0, 0])
                    cylinder(d=collar_od, h=link_t, center=true);
                // Motor collar sits on the inboard face (local +Z), centered on eccentric Ø37 mm gearbox
                translate([gb_x, 0, 20])
                    cylinder(d=collar_od, h=32, center=true);
                // M3 pinch clamp ears flanking collar slit on +Y rear edge (keeps max ground clearance)
                for (ex = [-5.0, 5.0])
                    translate([gb_x + ex, motor_d/2 + 6.5, 20])
                        rrect(7.0, 10.0, 14.0, r=2);
            }

            // Truss lightening windows (shifted up to leave solid bridge below 2nd window before Ø49 mm flange)
            for (lx = [38, 68])
                translate([lx, 0, 0])
                    rrect(20, 10, link_t + 2, r=4);

            // Knee M8 axle hole + M4 tie-rod bellcrank pin hole
            cylinder(d=axle_hole_d, h=link_t + 4, center=true);
            translate([crank_r, 0, 0])
                cylinder(d=4.2, h=link_t + 2, center=true);

            // Eccentric Ø37.6 mm gearbox bore (starts at Z=+1 -> 6 mm flange floor, 3.5 mm under each
            // counterbored screw head; use M3x6 face screws, ~2.5 mm engagement, clamps inboard)
            translate([gb_x, 0, 31])
                cylinder(d=motor_d + 0.2, h=60, center=true);
            translate([gb_x, motor_d/2 + 6.5, 20])
                cube([3.0, 14, 34], center=true);

            // M3 pinch bolt through-hole + hex nut trap across motor clamp slit
            translate([gb_x, motor_d/2 + 6.5, 20])
                rotate([0, 90, 0])
                    cylinder(d=3.4, h=20, center=true);
            translate([gb_x - 7.2, motor_d/2 + 6.5, 20])
                rotate([0, 90, 0])
                    cylinder(d=6.4, h=3.0, center=true, $fn=6);

            // 6x M3 face-mount holes on Ø31 mm PCD (JGB37-520: shaft is +7 mm eccentric along +X,
            // so the six tapped holes sit at 30°, 90°, 150°, 210°, 270°, 330° around the gearbox center).
            for (ha = [30 : 60 : 330])
                translate([gb_x + 15.5 * cos(ha), 15.5 * sin(ha), 0])
                    cylinder(d=3.4, h=link_t + 4, center=true);
            // Outer M3 SHCS head relief pockets on wheel face (Z=-5..-2.5), clearance for 5.5 mm head
            for (ha = [30 : 60 : 330])
                translate([gb_x + 15.5 * cos(ha), 15.5 * sin(ha), -4.0])
                    cylinder(d=6.2, h=3.0, center=true);

            // Gearbox output boss (Ø12 mm) clearance centered at wheel axle; 12.4 mm hole leaves
            // a printable >=0.75 mm wall to the 30°/330° counterbores and seats the gearbox face at Z=+1
            translate([shin_len, 0, 0])
                cylinder(d=12.4, h=link_t + 4, center=true);
        }
    }
}

module tie_rod() {
    color("#2E86AB")
    difference() {
        union() {
            tapered_link(tie_len, 16, 16, tie_t);
            cylinder(d=16, h=tie_t, center=true);
            translate([tie_len, 0, 0]) cylinder(d=16, h=tie_t, center=true);
        }
        // Solid 6 mm x 16 mm link (no lightening slot for ~5:1 bellcrank load)
        // M4 pivot holes at both ends
        cylinder(d=4.2, h=tie_t + 2, center=true);
        translate([tie_len, 0, 0]) cylinder(d=4.2, h=tie_t + 2, center=true);
    }
}

// ============================================================================
// REFERENCE VISUALS (Wheels, Coupling & Realistic Fasteners for Preview)
// ============================================================================
// ============================================================================
// REALISTIC FASTENER PREVIEW (ISO 4762 SHCS, ISO 4014 hex bolts, DIN 985 nyloc)
// Preview only: hardware is added inside full_assembly(), never in exported STLs.
// Convention: origin = under-head bearing face; +Z = head side, -Z = shank side.
// ============================================================================
function shcs_head_d(d) = d == 3 ? 5.5 : d == 4 ? 7.0 : d == 5 ? 8.5 : d == 6 ? 10.0 : d == 8 ? 13.0 : d * 1.6;
function shcs_head_h(d) = d == 3 ? 3.0 : d == 4 ? 4.0 : d == 5 ? 5.0 : d == 6 ? 6.0 : d == 8 ? 8.0 : d * 0.95;
function shcs_key(d)    = d == 3 ? 2.5 : d == 4 ? 3.0 : d == 5 ? 4.0 : d == 6 ? 5.0 : d == 8 ? 6.0 : d * 0.8;
function hex_af(d)      = d == 3 ? 5.5 : d == 4 ? 7.0 : d == 5 ? 8.0 : d == 6 ? 10.0 : d == 8 ? 13.0 : d * 1.6;
function hex_head_h(d)  = d == 4 ? 2.8 : d == 8 ? 5.3 : d * 0.65;
function nut_h(d)       = d == 3 ? 2.4 : d == 4 ? 3.2 : d == 5 ? 4.0 : d == 8 ? 6.5 : d * 0.8;
function nyloc_h(d)     = d == 3 ? 4.0 : d == 4 ? 5.0 : d == 5 ? 5.5 : d == 8 ? 8.0 : d * 1.05;
function washer_od(d)   = d == 3 ? 7.0 : d == 4 ? 9.0 : d == 5 ? 10.0 : d == 8 ? 16.0 : d * 2.0;
function washer_t(d)    = d <= 3 ? 0.5 : d <= 5 ? 0.8 : 1.6;

module shcs(d=3, len=12, col="#C8D0D8") {
    hd = shcs_head_d(d);
    hh = shcs_head_h(d);
    kd = shcs_key(d) * 2 / sqrt(3);
    color(col) {
        // Cylindrical socket head with real hex key recess
        difference() {
            translate([0, 0, hh/2]) cylinder(d=hd, h=hh, center=true);
            translate([0, 0, hh - hh*0.30 + 0.01])
                cylinder(d=kd, h=hh*0.60, center=true, $fn=6);
        }
        // Threaded shank (smooth preview)
        translate([0, 0, -len/2]) cylinder(d=d, h=len, center=true);
    }
}

module hex_bolt(d=8, len=40, col="#C8D0D8") {
    af = hex_af(d);
    hh = hex_head_h(d);
    color(col) {
        // Hex head (across-flats dimension)
        translate([0, 0, hh/2]) cylinder(d=af*2/sqrt(3), h=hh, center=true, $fn=6);
        translate([0, 0, -len/2]) cylinder(d=d, h=len, center=true);
    }
}

module washer(d=4, col="#D5DCE3") {
    wt = washer_t(d);
    color(col)
        difference() {
            cylinder(d=washer_od(d), h=wt, center=true);
            cylinder(d=d + 0.35, h=wt + 0.4, center=true);
        }
}

module hex_nut(d=3, col="#B8C0C8") {
    af = hex_af(d);
    nh = nut_h(d);
    color(col)
        difference() {
            translate([0, 0, nh/2]) cylinder(d=af*2/sqrt(3), h=nh, center=true, $fn=6);
            cylinder(d=d + 0.25, h=nh + 0.4, center=true);
        }
}

module nyloc_nut(d=4, col="#B8C0C8", ring_col="#3A6EA5") {
    af = hex_af(d);
    nh = nyloc_h(d);
    hh = nut_h(d);
    color(col)
        difference() {
            translate([0, 0, hh/2]) cylinder(d=af*2/sqrt(3), h=hh, center=true, $fn=6);
            cylinder(d=d + 0.25, h=hh + 0.4, center=true);
        }
    // Blue nylon locking collar at the outer end of the nut
    color(ring_col)
        difference() {
            translate([0, 0, hh + (nh - hh)/2]) cylinder(d=af*0.84, h=nh - hh, center=true);
            cylinder(d=d + 0.05, h=nh + 0.4, center=true);
        }
}

// Complete through-bolt: clamped stack spans z = 0 (head-side face) to z = -stack.
// Near washer sits under the head; far washer + nyloc nut sit on the opposite face.
module bolt_joint(d=8, len=40, stack=29.5, hex=true, col="#C8D0D8") {
    wt = washer_t(d);
    translate([0, 0, wt]) {
        if (hex) hex_bolt(d, len, col);
        else shcs(d, len, col);
    }
    translate([0, 0, wt/2]) washer(d);
    translate([0, 0, -stack - wt/2]) washer(d);
    translate([0, 0, -stack - wt]) rotate([180, 0, 0]) nyloc_nut(d);
}

// Flat spacer / shim washer, axis Z, centred at z = 0
module spacer_ring(id=4.4, od=9.0, t=0.8, col="#D5DCE3") {
    color(col)
        difference() {
            cylinder(d=od, h=t, center=true);
            cylinder(d=id, h=t + 0.4, center=true);
        }
}

module shaft_coupling_ref() {
    // 6 mm -> 12 mm hex wheel coupling between shin outboard face and wheel hub
    color("#A8B2BD")
        rotate([90, 0, 0])
            cylinder(d=12, h=15.5, center=true);
}

// M3 fasteners in torso-local coordinates: hatch lid (6) + servo ear screws (8)
module torso_fasteners() {
    // 4x M3 x 12 SHCS rear hatch (counterbore roof at X=-50.5, heads recessed in rear skin)
    for (ly = [-46, 46])
        for (lz = [-42, 40])
            translate([-50.5, ly, lz]) rotate([0, -90, 0]) shcs(d=3, len=12);
    // 2x M3 x 10 SHCS top-rear service deck (counterbore roof at Z=+61)
    for (ty = [-24, 24])
        translate([-10.5, ty, 61.0]) shcs(d=3, len=10);
    // 8x M3 x 16 SHCS servo ear screws through side armour bezel (outer face |Y|=74).
    // H2: M3 x 12 only reached 3.0 mm of thread; M3 x 16 tips at |Y|=58 -> 7.0 mm engagement
    // in the O2.8 pilot (bottom at 57).
    for (side = [-1, 1])
        for (sx = [-24.5, 24.5])
            for (sz = [-5, 5])
                translate([sx, side * (armor_y + 6), -36 + sz])
                    rotate([side > 0 ? -90 : 90, 0, 0]) shcs(d=3, len=16);
}

// M3 fasteners in rear_tray-local coordinates
module tray_fasteners() {
    // 4x M3 x 12 SHCS tray -> torso rails (seat at Z=-7.5 in O6.2 counterbores)
    for (tx = [-23, 17])
        for (ty = [-40, 40])
            translate([tx, ty, -7.5]) shcs(d=3, len=12);
}

// M3 fasteners in head_visor-local coordinates
module head_fasteners() {
    // 4x M3 x 16 SHCS rear helmet cover -> head_front pilot bores.
    // Under-head seat at X=-30.5 (counterbore roof), heads recessed only 0.5 mm from
    // the X=-34 rear face so they are visible and reachable with a 2.5 mm hex key;
    // 16 mm shank runs -30.5..-14.5 giving 5.5 mm thread engagement in head_front
    // (pilot floor at X=-11.5 leaves 3.0 mm unused; M3 x 18 would give 7.5 mm if ever needed).
    for (hy = [-42.5, 42.5])
        translate([-30.5, hy, 38]) rotate([0, -90, 0]) shcs(d=3, len=16);
    for (hy = [-35.5, 35.5])
        translate([-30.5, hy, -38]) rotate([0, -90, 0]) shcs(d=3, len=16);
    // v4: 4x M2 x 10 SHCS Guition module -> head_front bosses (head seats at X=19.4,
    // tip reaches X=29.4; ~4 mm engaged past the 25.4 boss face into the module O2.0 holes)
    for (gy = [-screen_mod_hole_y, screen_mod_hole_y])
        for (gz = [head_screen_z - screen_mod_hole_dz, head_screen_z + screen_mod_hole_dz])
            translate([screen_mount_xr, gy, gz]) rotate([0, -90, 0]) shcs(d=2, len=10);
}

module wheel_ref() {
    rotate([90, 0, 0]) {
        color("#181A1D")
        difference() {
            cylinder(d=wheel_d, h=wheel_w, center=true);
            cylinder(d=wheel_d * 0.58, h=wheel_w + 2, center=true);
        }
        color("#2E86AB")
        difference() {
            cylinder(d=wheel_d * 0.58, h=wheel_w * 0.72, center=true);
            cylinder(d=14, h=wheel_w + 2, center=true);
        }
    }
}

// ============================================================================
// FULL ASSEMBLY & EXPORT ROUTING
// ============================================================================
module servo_35kg_ref() {
    // 35 kg servo: 40.5 (X) x 20.5 (Y) x 40.0 (Z) mm case envelope, 25T spline toward +Z.
    // Local z = 0 at inboard case face (world |Y|=31); case top at z=40 (world |Y|=71).
    // M1: the 25T metal horn sits in the 71..75 mm gap between case top and hip hub face,
    // bearing on the hub inboard face (z=44 local), so it no longer overlaps the hub.
    color("#1A1A1A") translate([0, 0, 6.5])  cube([servo_l, servo_w, 13.0], center=true); // z 0..13
    color("#B22222") translate([0, 0, 20.0]) cube([servo_l, servo_w, 14.0], center=true); // z 13..27
    color("#1A1A1A") translate([0, 0, 33.5]) cube([servo_l, servo_w, 13.0], center=true); // z 27..40
    // 25T output spline (d=7, z 40..43.5) + metal horn (O22 x 2.5, z 41.5..44.0)
    color("#D4AF37") translate([0, 0, 41.75]) cylinder(d=7.0, h=3.5, center=true);  // z 40..43.5
    color("#D4AF37") translate([0, 0, 42.75]) cylinder(d=22.0, h=2.5, center=true); // z 41.5..44.0
}

module electronics_preview() {
    torso_cz = hip_z + 36;
    board_cx = -14.5;
    board_cz = -44.0;

    // 1. 2x 35kg servos: case passes through torso pocket, spline + horn reach thigh face at |y|=76
    for (side = [-1, 1]) {
        translate([hip_x, side * servo_y, hip_z])
            rotate([side > 0 ? -90 : 90, 0, 0])
                servo_35kg_ref();
    }

    // 2. 2x JGB37-520 geared encoder motors in shin collars (7 mm eccentric from wheel axle).
    // Uses the same transform as shin_motor_mount() so the motor seats concentrically in the
    // collar bore: local +X runs knee->axle, local +Z is inboard, gearbox centre is at
    // gb_x = shin_len - motor_offset, the mounting face seats at local Z=+1, and the body
    // (22 mm gearbox + 22.7 mm 520 can + encoder tail) extends inboard to Z=+1+motor_len.
    for (side = [-1, 1]) {
        translate([knee_x, side * shin_y, knee_z])
            rotate([90, 90 - shin_deg, 0])
                mirror([0, 0, side < 0 ? 1 : 0]) {
                    // Ø37 x 22 mm gearbox (ink.parts 30:1 gearbox length)
                    translate([shin_len - motor_offset, 0, 1 + 11.0])
                        color("#B8C0C8") cylinder(d=37.0, h=22.0, center=true);
                    // Ø33 x 22.7 mm 520 motor can
                    translate([shin_len - motor_offset, 0, 1 + 22.0 + 11.35])
                        color("#AEB6BE") cylinder(d=33.0, h=22.7, center=true);
                    // Encoder tail housing (to 62 mm envelope) + teal end cap
                    translate([shin_len - motor_offset, 0, 1 + 44.7 + (motor_len - 48.7)/2])
                        color("#8E979F") cylinder(d=33.0, h=motor_len - 48.7, center=true);
                    translate([shin_len - motor_offset, 0, 1 + motor_len - 2.0])
                        color("#2E86AB") cylinder(d=31.0, h=4.0, center=true);
                }
    }

    // 3. XY-160D Dual Motor Driver (55 x 55 x 16 mm envelope; seated on Z=-52 standoffs)
    color("#0E5A36")
    translate([hip_x + board_cx, 0, torso_cz + board_cz])
        cube([driver_w, driver_d, driver_h], center=true);

    // 4. 3S 2200mAh 35C TCB LiPo XT60 (110 x 35 x 25 mm) on raised cradle above servos (X=+27.5, Z=-9.5)
    color("#1E6091")
    translate([hip_x + 27.5, 0, torso_cz - 9.5])
        rotate([0, 0, 90])
            cube([110.0, 35.0, 25.0], center=true);

    // 5. ESP32 NodeMCU-32S (rotated along Y on -Y wing, USB at -Y debug window) + GY-521 MPU-6050
    color("#111111")
    translate([hip_x - 19, -34, torso_cz + 18.0])
        rotate([0, 0, 90])
            cube([mcu_l, mcu_w, mcu_t], center=true);
    for (hx = [-mcu_w/2 + 1.27, mcu_w/2 - 1.27])
        color("#222222")
        translate([hip_x - 19 + hx, -34, torso_cz + 18.0 + mcu_t/2 + 4.0])
            cube([2.54, 45.72, 8.0], center=true);   // 2x19 pin headers, 2.54 mm pitch
    color("#1F4E78")
    translate([hip_x + 24, 0, torso_cz + 12.0])
        cube([imu_l, imu_w, imu_t], center=true);

    // 6. Hobbywing 5A UBEC (on +Y wing X=-16, Y=+42, Z=+13.5) + 2x Mini560 5V 3A buck (X=+28, Y=+-35, Z=+11.2)
    color("#C0392B")
    translate([hip_x - 16, 42, torso_cz + 13.5])
        cube([ubec_l, ubec_w, ubec_h], center=true);
    for (by = [-35, 35])
        color("#27AE60")
        translate([hip_x + 28, by, torso_cz + 11.2])
            cube([buck_l, buck_w, buck_h], center=true);

    // 7. Front VL53L0X ToF (GY-530: 25 x 10.7 x 4 mm) in lower chin cowling, facing +X
    color("#8E44AD")
    translate([hip_x + torso_d/2 + 6, 0, torso_cz - 34])
        rotate([0, 90, 0])
            cube([tof_w, tof_l, tof_t], center=true);

    // 8. Guition 4.3" JC4880P443C + OV02C10 forehead camera + upward VL53L0X
    neck_z = torso_cz + torso_h/2 + 12;
    translate([hip_x + 20, 0, neck_z])
        rotate([0, head_tilt_deg, 0])
            translate([8, 0, head_h/2 + 12]) {
                // Module envelope 69.41 x 117.01 x 13.8 mm (front face at x = 39.0, behind visor bezel)
                color("#0B3D2E")
                translate([screen_mod_x, 0, head_screen_z])
                    cube([screen_pcb_t, screen_pcb_w, screen_pcb_h], center=true);
                // Active portrait glass (56.16 x 93.60 mm), recessed 5 mm behind visor front (x = 44)
                color("#102A3A")
                translate([screen_face_x + 0.1, 0, head_screen_z])
                    yz_rrect(0.8, screen_act_w, screen_act_h, r=7);
                // OV02C10 forehead camera: 5.5 mm lens barrel (5.5 x 3.6 x 2.8 mm lens), proud of bezel
                color("#111111")
                translate([head_camera_x, 0, head_camera_z])
                    rotate([0, 90, 0]) cylinder(d=camera_lens_d, h=5.0, center=true);
                color("#2E86AB")
                translate([head_camera_x + 2.6, 0, head_camera_z])
                    rotate([0, 90, 0]) cylinder(d=3.2, h=0.5, center=true);
                // Upward VL53L0X GY-530 ToF sitting flush in top brow pod (25 x 10.7 x 4 mm)
                color("#8E44AD")
                translate([brow_pod_x, 0, brow_pod_z + 5])
                    cube([tof_w, tof_l, tof_t], center=true);
                // 2030 cavity speaker (20 x 30 x 6.8 mm) on cavity floor, facing down behind chin grille
                color("#2C2C2C")
                translate([speaker_x, speaker_y, speaker_z])
                    cube([speaker_w, speaker_l, speaker_h], center=true);
                color("#555555")
                translate([speaker_x, speaker_y, speaker_floor_z + speaker_h - 0.2])
                    cube([speaker_w - 4, speaker_l - 6, 0.4], center=true); // magnet back detail
            }
}

module full_assembly() {
    torso_cz = hip_z + 36;
    neck_z = torso_cz + torso_h/2 + 12;

    // 1. Torso + removable M3 access lid + real fasteners (lid screws, servo ear screws)
    difference() {
        translate([hip_x, 0, torso_cz]) {
            torso();
            torso_lid();
            torso_fasteners();
        }
        if (cutaway_view) translate([0, -250, 0]) cube([600, 500, 800], center=true);
    }

    // 2. Wide helmet head pivoting around the M4 neck clevis bolt
    difference() {
        translate([hip_x + 20, 0, neck_z]) {
            // M4 x 45 hex bolt + 2x M4 washers + nyloc nut through torso ears (Y=-18..+18)
            translate([0, -18, 0]) rotate([90, 0, 0])
                bolt_joint(d=4, len=45, stack=36, hex=true);
            rotate([0, head_tilt_deg, 0])
                translate([8, 0, head_h/2 + 12]) {
                    // Use the two printable halves (not solid head_visor()) so the rear-cover
                    // counterbores/through-holes and head_front pilot bores are actually cut;
                    // otherwise the 4 rear-cover SHCS are buried inside solid plastic.
                    head_front();
                    head_back_cover();
                    head_fasteners();
                }
        }
        if (cutaway_view) translate([0, -250, 0]) cube([600, 500, 800], center=true);
    }

    // 3. Rear cargo tray resting on support rails (underside at torso-local z = 68)
    difference() {
        translate([hip_x - 59, 0, torso_cz + torso_h/2 + 14]) {
            rear_tray();
            tray_fasteners();
        }
        if (cutaway_view) translate([0, -250, 0]) cube([600, 500, 800], center=true);
    }

    // 4. Symmetric angled-knee 4-bar legs + wheels (hide -Y leg in cutaway_view for clear view)
    for (side = (cutaway_view ? [1] : [-1, 1])) {
        // Thigh (Hip -> Knee), bearing pocket faces outboard
        translate([hip_x, side * thigh_y, hip_z])
            rotate([90, 90 + crouch_deg, 0])
                thigh_link(side=side);

        // 4x M3 x 14 SHCS horn screws seated on the hip hub OUTER face (world |Y|=87, local Z=-6),
        // passing through the hub and 2.5 mm into the tapped 25T metal horn (tip at |Y|=73).
        translate([hip_x, side * thigh_y, hip_z])
            rotate([90, 90 + crouch_deg, 0])
                mirror([0, 0, side < 0 ? 1 : 0])
                    for (ha = [0 : 90 : 270])
                        translate([7.5 * cos(ha), 7.5 * sin(ha), -link_t/2 - 1.0])
                            rotate([180, 0, 0]) shcs(d=3, len=14);

        // Knee axle (C1): head -> shin hub -> 7.5 mm spacer (87..94.5) -> 608ZZ INNER race
        // (80..87) -> 5 mm sleeve (75..80) -> far washer + nyloc nut (65.4..73.4).
        // The sleeve passes through the thigh wall's O13 bore, so the outer race (in its O22.4
        // pocket) is never axially clamped and the knee rotates freely.
        // Stack 75..104.5 = 29.5 mm; M8 x 45 reaches fully through the nyloc (tip |Y|=61.1).
        translate([knee_x, side * 90.75, knee_z])
            rotate([90, 0, 0]) spacer_ring(id=8.4, od=12.0, t=7.5, col="#A8B2BD");
        translate([knee_x, side * 77.5, knee_z])
            rotate([90, 0, 0]) spacer_ring(id=8.4, od=12.0, t=5.0, col="#8E979F");
        translate([knee_x, side * (shin_y + link_t/2), knee_z])
            rotate([side > 0 ? -90 : 90, 0, 0])
                bolt_joint(d=8, len=45, stack=29.5, hex=true);

        // True 4-bar tie rod: upper anchor on torso bracket -> lower crank pin
        upper_x = hip_x + tie_anchor_x;
        upper_z = hip_z + tie_anchor_z;
        lower_x = knee_x + crank_r * sin(shin_deg + crank_delta);
        lower_z = knee_z - crank_r * cos(shin_deg + crank_delta);
        tie_ang = atan2(-(lower_z - upper_z), lower_x - upper_x);

        // Upper pivot: 0.5 mm shim (87.0..87.5) + M4 x 20 hex bolt, 2x washers, nyloc nut
        // Stack gusset 82..87 + gap + tie rod 87.5..93.5 = 11.5 mm, head outboard
        translate([upper_x, side * 87.25, upper_z])
            rotate([90, 0, 0]) spacer_ring(id=4.4, od=9.0, t=0.5, col="#D5DCE3");
        translate([upper_x, side * (tie_y + 3.0), upper_z])
            rotate([side > 0 ? -90 : 90, 0, 0])
                bolt_joint(d=4, len=20, stack=11.5, hex=true);
        // Lower pivot: 1.0 mm washer (93.5..94.5) + M4 x 25 hex bolt, 2x washers, nyloc nut
        // Stack tie rod 87.5..93.5 + gap + shin 94.5..104.5 = 17.0 mm, head outboard
        translate([lower_x, side * 94.0, lower_z])
            rotate([90, 0, 0]) spacer_ring(id=4.4, od=9.0, t=1.0, col="#D5DCE3");
        translate([lower_x, side * (shin_y + link_t/2), lower_z])
            rotate([side > 0 ? -90 : 90, 0, 0])
                bolt_joint(d=4, len=25, stack=17.0, hex=true);
        translate([upper_x, side * tie_y, upper_z])
            rotate([90, tie_ang, 0])
                tie_rod();

        // Shin + JGB37-520 motor collar (Knee -> Wheel Axle)
        translate([knee_x, side * shin_y, knee_z])
            rotate([90, 90 - shin_deg, 0])
                shin_motor_mount(side=side);

        // Real fasteners on the shin, using the exact shin_motor_mount() transform/mirror:
        // - 6x M3 x 6 SHCS face screws on O31 PCD (head in wheel-face counterbore, 2.5 mm into gearbox)
        // - M3 x 20 SHCS pinch clamp bolt + M3 hex nut in the recessed trap (H3: tip at X=96.5,
        //   fully through the 2.4 mm nut and 3 mm proud; clears the O47 collar by ~4 mm)
        translate([knee_x, side * shin_y, knee_z])
            rotate([90, 90 - shin_deg, 0])
                mirror([0, 0, side < 0 ? 1 : 0]) {
                    for (ha = [30 : 60 : 330])
                        translate([shin_len - motor_offset + 15.5 * cos(ha),
                                   15.5 * sin(ha), -2.5])
                            rotate([180, 0, 0]) shcs(d=3, len=6);
                    translate([shin_len - motor_offset + 8.5, motor_d/2 + 6.5, 20])
                        rotate([0, 90, 0]) shcs(d=3, len=20);
                    translate([shin_len - motor_offset - 8.5, motor_d/2 + 6.5, 20])
                        rotate([0, 90, 0]) hex_nut(d=3);
                }

        // Motor output shaft + 6->12 mm wheel hub coupling (shin outboard face to wheel centre)
        translate([axle_x, side * (wheel_y - 7.75), axle_z])
            shaft_coupling_ref();

        // 67mm Rubber Wheel
        translate([axle_x, side * wheel_y, axle_z])
            wheel_ref();
    }

    // 5. Electronics preview (toggle with show_electronics)
    if (show_electronics)
        electronics_preview();
}

module head_front() {
    difference() {
        intersection() {
            head_visor();
            translate([54, 0, 0]) cube([148, 220, 240], center=true); // x >= -20
        }
        // 4x M3 threaded pilot bores (X = -20.5..-12.0)
        for (hy = [-42.5, 42.5])
            translate([-16.0, hy, 38.0])
                rotate([0, 90, 0])
                    cylinder(d=2.8, h=9.0, center=true);
        for (hy = [-35.5, 35.5])
            translate([-16.0, hy, -38.0])
                rotate([0, 90, 0])
                    cylinder(d=2.8, h=9.0, center=true);
    }
}

module head_back_cover() {
    difference() {
        union() {
            intersection() {
                head_visor();
                translate([-80, 0, 0]) cube([120, 220, 240], center=true); // x <= -20
            }
            // Stepped alignment tabs anchored into head_back_cover 3 mm walls (X=-24..-20) & projecting to X=-17.5
            color("#4A5664") {
                // Top tab: anchor in roof Z=+51.5..+56.5, forward tongue Z=+51.5..+54.2 (~0.65 mm clear of ceiling)
                translate([-22.0, 0, 54.0])
                    cube([4.0, 40.0, 5.0], center=true);
                translate([-18.75, 0, 52.85])
                    cube([2.5, 40.0, 2.7], center=true);
                // Bottom tab: anchor in sloped floor Z=-60.5..-56.5, forward tongue Z=-59.5..-57.0 (~0.7 mm clear of floor)
                translate([-22.0, 0, -58.5])
                    cube([4.0, 40.0, 4.0], center=true);
                translate([-18.75, 0, -58.25])
                    cube([2.5, 40.0, 2.5], center=true);
                // Side tabs: anchor in side wall |Y|=44.5..49.5, forward tongue |Y|=44.5..47.2 (~0.9 mm clear of side wall)
                for (ay = [-1, 1]) {
                    translate([-22.0, ay * 47.0, 0])
                        cube([4.0, 5.0, 20.0], center=true);
                    translate([-18.75, ay * 45.85, 0])
                        cube([2.5, 2.7, 20.0], center=true);
                }
            }
            // v2: horizontal stiffening ribs on inner rear wall (5.5 mm deep, clear of USB-C slot)
            color("#4A5664")
            for (rz = [12, -8])
                translate([-28.5, 0, rz])
                    cube([6.0, 76.0, 2.8], center=true);
        }
        // 4x M3 through-holes + rear counterbores: counterbore spans X=-36.5..-30.5
        // (3.5 mm deep from rear face X=-34; roof at X=-30.5, SHCS head recessed 0.5 mm)
        for (hy = [-42.5, 42.5]) {
            translate([-27.0, hy, 38.0])
                rotate([0, 90, 0])
                    cylinder(d=3.4, h=17.0, center=true);
            translate([-33.5, hy, 38.0])
                rotate([0, 90, 0])
                    cylinder(d=6.4, h=6.0, center=true);
        }
        for (hy = [-35.5, 35.5]) {
            translate([-27.0, hy, -38.0])
                rotate([0, 90, 0])
                    cylinder(d=3.4, h=17.0, center=true);
            translate([-33.5, hy, -38.0])
                rotate([0, 90, 0])
                    cylinder(d=6.4, h=6.0, center=true);
        }
    }
}

if (part == "assembly")                    full_assembly();
else if (part == "torso")                  torso();
else if (part == "torso_lid")              translate([0, 0, 56]) rotate([0, -90, 0]) torso_lid();  // v3.7 print orientation: rear shell down
else if (part == "head_visor")             head_visor();
else if (part == "head_front")             translate([0, 0, 44]) rotate([0, 90, 0]) head_front();  // v3.7 print orientation: visor down
else if (part == "head_back_cover")        translate([0, 0, 34]) rotate([0, -90, 0]) head_back_cover();  // v3.7 print orientation: rear down
else if (part == "rear_tray")              rear_tray();
else if (part == "thigh_link" || part == "thigh_link_left")               rotate([180, 0, 0]) thigh_link(side=1);  // v4 print orientation: bearing pocket UP (was pocket-down)
else if (part == "thigh_link_right")                                      thigh_link(side=-1);
else if (part == "shin_motor_mount" || part == "shin_motor_mount_left")   shin_motor_mount(side=1);
else if (part == "shin_motor_mount_right")                                rotate([180, 0, 0]) shin_motor_mount(side=-1);
else if (part == "tie_rod")                tie_rod();
