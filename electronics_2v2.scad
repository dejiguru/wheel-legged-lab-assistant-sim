// ============================================================================
// LEO 2v2 - Realistic Datasheet-Accurate Electronics Mockup Library
// Preview or export as reference STL alongside torso_2v2.stl!
// Exact coordinates match torso_2v2.scad 1:1.
// ============================================================================

$fn = 24;

// 1. DS3235 35kg Digital Servo (40.2 x 20.2 case, 54.3 ears, 48x10 M3, 25T spline + horn)
module real_servo_35kg() {
    // Bottom black case
    color("#1C1F24") translate([10, 0, 6.5]) cube([40.2, 20.2, 13.0], center=true);
    // Anodized middle heatsink band
    color("#B83227") translate([10, 0, 19.0]) cube([40.4, 20.4, 12.0], center=true);
    // Top cap
    color("#1C1F24") translate([10, 0, 29.0]) cube([40.2, 20.2, 8.0], center=true);
    // Mounting ears (54.3 mm long, 4x M3 on 48x10)
    color("#1C1F24") translate([10, 0, 26.8]) difference() {
        cube([54.3, 20.2, 3.2], center=true);
        for (sx = [-24, 24]) for (sz = [-5, 5]) translate([sx, sz, 0]) cylinder(d=4.2, h=5, center=true);
    }
    // Gearbox boss + 25T brass spline + round metal servo horn (Ø22, 4x M3 on Ø15)
    color("#1C1F24") translate([0, 0, 33.0]) cylinder(d=14.0, h=6.0);
    color("#D4AF37") translate([0, 0, 39.0]) cylinder(d=6.0, h=4.5);
    color("#2E86AB") translate([0, 0, 41.2]) difference() {
        cylinder(d=22.0, h=2.5);
        cylinder(d=3.2, h=4.0, center=true);
        for (a = [0:90:270]) translate([7.5*cos(a), 7.5*sin(a), 0]) cylinder(d=3.1, h=4.0, center=true);
    }
}

// 2. XY-160D Dual H-Bridge Motor Driver (55 x 55 x 16, 48.2 M3 grid, dual heatsinks, 6 screw terminals)
module real_xy160d() {
    color("#0E7A46") difference() {
        translate([0, 0, 1.0]) cube([55, 55, 2.0], center=true);
        for (mx = [-24.1, 24.1]) for (my = [-24.1, 24.1])
            translate([mx, my, 1.0]) cylinder(d=3.2, h=4.0, center=true);
    }
    // Twin aluminum heatsinks
    color("#C8D0D8") for (sy = [-11, 11]) {
        translate([-2, sy, 8.0]) cube([26, 12, 12], center=true);
        for (fx = [-12:4:8]) translate([fx, sy, 10.5]) cube([1.5, 12.2, 8.5], center=true);
    }
    // Blue 6-pin power/motor screw terminal bank
    color("#1E6091") translate([21.5, 0, 7.0]) cube([10.5, 34, 10], center=true);
    color("#D4AF37") for (ty = [-12:6:12]) translate([21.5, ty, 12.1]) cylinder(d=3.4, h=1.0, center=true);
    // Input control pin header (2x6)
    color("#111111") translate([-21, 0, 5.5]) cube([5.5, 18, 7], center=true);
    // Dual electrolytic caps
    color("#1C1F24") for (cy = [-14, 14]) translate([11, cy, 7.5]) cylinder(d=8.0, h=11.0, center=true);
    color("#C8D0D8") for (cy = [-14, 14]) translate([11, cy, 13.05]) cylinder(d=7.2, h=0.2, center=true);
}

// 3. ESP32 NodeMCU-32S (48.26 x 25.4, RF shield, PCB antenna, micro-USB, 2x19 header pins)
module real_esp32() {
    // PCB
    color("#1E242B") translate([0, 0, 0.8]) cube([25.4, 48.26, 1.6], center=true);
    // Gold PCB WiFi antenna trace end
    color("#D4AF37") translate([0, 20.5, 1.7]) cube([19.0, 5.5, 0.3], center=true);
    // ESP-WROOM-32 silver RF shield
    color("#C8D0D8") translate([0, 6.0, 3.2]) cube([18.0, 19.2, 3.2], center=true);
    // Micro-USB socket facing -Y
    color("#B0B7BF") translate([0, -22.2, 2.8]) cube([7.6, 5.6, 2.8], center=true);
    // EN / BOOT buttons
    color("#D4AF37") for (sx = [-6.5, 6.5]) translate([sx, -21.0, 2.2]) cube([3.2, 2.4, 1.4], center=true);
    // 2x19 pin headers (upward)
    color("#111111") for (sx = [-11.4, 11.4]) translate([sx, -0.5, 2.8]) cube([2.5, 45.7, 2.5], center=true);
    color("#D4AF37") for (sx = [-11.4, 11.4]) for (i = [0:18])
        translate([sx, -23.3 + i*2.54, 6.2]) cylinder(d=0.65, h=6.0, center=true);
}

// 4. GY-521 MPU-6050 IMU (16 x 21 x 3, chip, LED, 8-pin header)
module real_mpu6050() {
    color("#1F4E78") difference() {
        translate([0, 0, 0.8]) cube([16, 21, 1.6], center=true);
        for (sy = [-7.6, 7.6]) translate([0, sy, 0.8]) cylinder(d=3.0, h=3.0, center=true);
    }
    color("#111111") translate([0, 0, 2.0]) cube([4.0, 4.0, 0.9], center=true);
    color("#27AE60") translate([4.5, -5.5, 1.9]) cube([1.8, 1.0, 0.6], center=true);
    color("#D4AF37") for (i = [0:7]) translate([-6.4, -8.8 + i*2.54, 2.5]) cylinder(d=0.65, h=3.2, center=true);
}

// 5. Hobbywing 5A UBEC 6V (50 x 17 x 10, shrink-wrapped body + wires)
module real_ubec() {
    color("#C0392B") translate([0, 0, 5.0]) cube([46, 17, 10], center=true);
    color("#1C1F24") for (sx = [-24, 24]) translate([sx, 0, 5.0]) cube([2.5, 17.2, 10.2], center=true);
    color("#F1C40F") translate([-12, 0, 10.1]) cube([18, 10, 0.2], center=true);
}

// 6. Mini560 5V 3A Buck Converter (29 x 18 x 5.4, shielded inductor + SMD caps)
module real_mini560() {
    color("#27AE60") translate([0, 0, 0.8]) cube([29, 18, 1.6], center=true);
    color("#4A5664") translate([-4.5, 0, 3.5]) cube([10.5, 10.5, 4.0], center=true);
    color("#1C1F24") translate([5.5, -3.5, 2.1]) cube([4.0, 4.0, 1.1], center=true);
    color("#D4AF37") for (sx = [-12.5, 12.5]) for (sy = [-6.5, 6.5])
        translate([sx, sy, 1.7]) cylinder(d=2.8, h=0.2, center=true);
}

// 7. 3S 2200mAh LiPo Pack (35 x 110 x 25, shrink wrap + XT60 + JST-XH balance)
module real_lipo() {
    color("#1E6091") translate([0, 0, 0]) cube([35, 110, 25], center=true);
    color("#E67E22") translate([0, -20, 12.6]) cube([26, 48, 0.2], center=true);
    // XT60 stub on rear-left
    color("#F1C40F") translate([-10, 59, 2]) cube([15, 8, 8], center=true);
    // JST-XH 4-pin balance plug
    color("#FFFFFF") translate([8, 58, 2]) cube([10, 7, 5], center=true);
}

// 8. GY-530 VL53L0X ToF (25 x 10.7 x 4)
module real_tof() {
    color("#6C3483") difference() {
        cube([4, 25, 10.7], center=true);
        for (sy = [-9.75, 9.75]) translate([0, sy, 0]) rotate([0, 90, 0]) cylinder(d=3.0, h=6, center=true);
    }
    color("#111111") translate([1.9, 0, 0]) cube([1.2, 4.4, 2.4], center=true);
    color("#D4AF37") translate([2.1, 0, 0]) rotate([0, 90, 0]) cylinder(d=1.4, h=1.0, center=true);
}

// 9. 2030 Cavity Speaker 8-ohm 2W (20 x 30 x 6.8)
module real_speaker() {
    color("#2C2C2C") cube([20, 30, 6.8], center=true);
    color("#C8D0D8") translate([4, 0, 3.5]) cube([11, 22, 0.3], center=true);
}

// 10. Guition JC4880P443C-I-W-Y 4.3" Landscape Module + Side Glass Camera
module real_guition_landscape() {
    // Stepped cased rear body (102.6 x 62.0 x 13.8)
    color("#1C1F24") translate([-11.8, 0, 0]) cube([4.0, 102.6, 62.0], center=true);
    // Middle step with 4x M2 holes (113.4 x 65.06 x 5.0)
    color("#0B3D2E") translate([-7.3, 0, 0]) cube([5.0, 113.4, 65.06], center=true);
    // Front glass plate (117.01 x 69.41 x 4.8)
    color("#111820") translate([-2.4, 0, 0]) cube([4.8, 117.01, 69.41], center=true);
    // Active IPS 800x480 display + cyan Leo eyes
    color("#0E3A52") translate([0.1, 0, 0]) cube([0.4, 93.60, 56.16], center=true);
    color("#7FE7FF") for (sy = [-19, 19]) translate([0.4, sy, 2])
        rotate([90, 0, 90]) linear_extrude(height=0.2)
            polygon([[-9,-7],[9,-7],[11,3],[6,10],[-6,10],[-11,3]]);
    // Built-in OV02C10 camera in glass on side edge (Y = +54.6, Z_l = 0)
    color("#000000") translate([0.15, 54.6, 0]) rotate([0, 90, 0]) cylinder(d=4.8, h=0.4);
    color("#2E86AB") translate([0.2, 54.6, 0]) rotate([0, 90, 0]) cylinder(d=2.2, h=0.4);
    // Twin USB-C sockets on back edge
    color("#C8D0D8") for (sy = [-7, 7]) translate([-14.2, sy, 18]) cube([1.6, 9.0, 3.2], center=true);
}

// Assemble all realistic electronics in exact torso_2v2 coordinates
module all_real_electronics_2v2() {
    sv_z = -36.0; sv_bottom = 28.4; scr_cx = 47.0; scr_cz = 22.0; scr_tilt = 12.0;
    for (side = [-1, 1])
        translate([0, side * sv_bottom, sv_z]) rotate([side > 0 ? -90 : 90, 0, 0]) real_servo_35kg();
    translate([-20.0, 0, -54.0]) real_xy160d();
    translate([11.5, 0, -8.5]) real_lipo();
    translate([-30.0, -34.0, 12.0]) real_esp32();
    translate([-27.0, 40.0, 12.0]) real_ubec();
    translate([-3.0, 0, 12.0]) real_mpu6050();
    for (sy = [-37, 37]) translate([-25.5, sy, 31.0]) real_mini560();
    translate([48.0, 0, -34.0]) real_tof();
    translate([42.0, 0, -23.1]) real_speaker();
    translate([scr_cx, 0, scr_cz]) rotate([0, -scr_tilt, 0]) real_guition_landscape();
}

// Uncomment to view standalone:
// all_real_electronics_2v2();
