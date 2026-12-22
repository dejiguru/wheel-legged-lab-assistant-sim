// Knee spacers: 2 x 7.5 mm and 2 x 5 mm, 8.4 mm inside, 12 mm outside (print with 100 % infill)
$fn = 96;
for (i = [0 : 3]) translate([i * 16, 0, 0]) difference() {
    cylinder(d=12, h=i < 2 ? 7.5 : 5);
    translate([0, 0, -1]) cylinder(d=8.4, h=10);
}
