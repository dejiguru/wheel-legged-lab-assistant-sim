"""Slices the plates (and some parts and settings alone, to compare) with PrusaSlicer and prints time, grams and support.
Runs on GitHub (.github/workflows/slice.yml): python3 tools/slice_plates.py
Settings are those of print_plates/READ_ME_FIRST.txt. Speeds are moderate, so a fast printer needs less time."""
import os, re, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PETG, PLA = 1.27, 1.24                       # g/cm3
P = "print_plates/"
JOBS = [  # name, file, density, walls, infill %, supports, brim
    ("Plate 1: legs and back cover", P + "1_PETG_legs_and_lid.stl", PETG, 5, 40, 1, 2),
    ("Plate 2: body and skids", P + "2_PETG_torso_and_skids.stl", PETG, 4, 15, 1, 2),
    ("Plate 3: head front and tray", P + "3_PLA_head_front_and_tray.stl", PLA, 3, 20, 1, 0),
    ("Plate 4: head back and bars", P + "4_PLA_head_back_and_bars.stl", PLA, 3, 20, 0, 0),
    ("Plate 1 with 25 % infill", P + "1_PETG_legs_and_lid.stl", PETG, 5, 25, 1, 2),
    ("Plate 2 with 3 walls, 10 % infill", P + "2_PETG_torso_and_skids.stl", PETG, 3, 10, 1, 2),
    ("Plate 3 with 2 walls, 12 % infill", P + "3_PLA_head_front_and_tray.stl", PLA, 2, 12, 1, 0),
    ("Plate 2 without supports", P + "2_PETG_torso_and_skids.stl", PETG, 4, 15, 0, 2),
    ("Plate 3 without supports", P + "3_PLA_head_front_and_tray.stl", PLA, 3, 20, 0, 0),
    ("Body alone", "stl_v7/torso_v7.stl", PETG, 4, 15, 1, 2),
    ("Head front alone", "stl_v7/head_front_v2_light.stl", PLA, 3, 20, 1, 0),
    ("Tray alone", "stl_v7/rear_tray_v7.stl", PLA, 3, 20, 1, 0),
]


def config(density, walls, infill, support, brim):
    hot, bed, flow = (245, 75, 10) if density == PETG else (215, 60, 14)
    return f"""bed_shape = 0x0,256x0,256x256,0x256
max_print_height = 250
nozzle_diameter = 0.4
filament_diameter = 1.75
filament_density = {density}
filament_max_volumetric_speed = {flow}
temperature = {hot}
first_layer_temperature = {hot}
bed_temperature = {bed}
first_layer_bed_temperature = {bed}
gcode_flavor = marlin2
layer_height = 0.2
first_layer_height = 0.2
perimeters = {walls}
top_solid_layers = 5
bottom_solid_layers = 4
fill_density = {infill}%
fill_pattern = gyroid
skirts = 0
brim_width = {brim}
support_material = {support}
support_material_auto = 1
support_material_buildplate_only = 1
support_material_style = organic
support_material_threshold = 30
dont_support_bridges = 1
perimeter_speed = 150
external_perimeter_speed = 100
small_perimeter_speed = 50
infill_speed = 150
solid_infill_speed = 150
top_solid_infill_speed = 100
bridge_speed = 40
support_material_speed = 100
first_layer_speed = 40
travel_speed = 300
default_acceleration = 4000
machine_max_acceleration_x = 6000,6000
machine_max_acceleration_y = 6000,6000
machine_max_acceleration_extruding = 5000,5000
machine_max_feedrate_x = 400,400
machine_max_feedrate_y = 400,400
"""


def touches(points):
    """Where does support end? Those are the places it holds up: list of [grams of filament near the tip, x, x, y, y, height, height]."""
    layers = {}
    for x, y, z, e in points:
        layers.setdefault(round(z / 0.2), {}).setdefault((int(x // 2), int(y // 2)), 0)
        layers[round(z / 0.2)][int(x // 2), int(y // 2)] += e
    groups = []
    for k in sorted(layers, reverse=True):
        for (i, j), e in layers[k].items():
            if any((i + a, j + b) in layers.get(k + n, {}) for n in (1, 2, 3) for a in (-1, 0, 1) for b in (-1, 0, 1)):
                continue
            x, y, z = i * 2 + 1, j * 2 + 1, k * 0.2
            for g in groups:
                if g[1] - 5 < x < g[2] + 5 and g[3] - 5 < y < g[4] + 5 and g[5] - 3 < z < g[6] + 3:
                    g[0] += e; g[1] = min(g[1], x); g[2] = max(g[2], x); g[3] = min(g[3], y); g[4] = max(g[4], y); g[5] = min(g[5], z); g[6] = max(g[6], z)
                    break
            else:
                groups.append([e, x, x, y, y, z, z])
    return sorted(groups, key=lambda g: -g[6])


def slice_one(job):
    name, file, density, *rest = job
    with tempfile.TemporaryDirectory() as d:
        ini, out = Path(d, "c.ini"), Path(d, "o.gcode")
        ini.write_text(config(density, *rest))
        r = subprocess.run(["prusa-slicer", "--export-gcode", "--load", str(ini), "-o", str(out), str(ROOT / file)], capture_output=True, text=True)
        if not out.exists():
            return name, None, (r.stdout + r.stderr)[-1500:]
        kind, e, z, used, where = "", 0.0, 0.0, {}, {}
        x = y = 0.0
        touch = []
        time = "?"
        for line in out.open(errors="replace"):
            if line.startswith(";TYPE:"):
                kind = line[6:].strip()
            elif line.startswith(";Z:"):
                z = float(line[3:])
            elif line.startswith("; estimated printing time (normal mode)"):
                time = line.split("=")[1].strip()
            elif line.startswith("G92") and "E" in line:
                e = float(re.search(r"E([-\d.]+)", line)[1])
            elif line.startswith("G1 ") and (m := re.search(r"E([-\d.]+)", line)):
                new = float(m[1])
                if a := re.search(r"X([-\d.]+)", line): x = float(a[1])
                if a := re.search(r"Y([-\d.]+)", line): y = float(a[1])
                if new > e and ("X" in line or "Y" in line):
                    used[kind] = used.get(kind, 0) + new - e
                    if kind.startswith("Support"):
                        where[int(z // 10) * 10] = where.get(int(z // 10) * 10, 0) + new - e
                    if kind.startswith("Support"):
                        touch.append((x, y, z, new - e))
                e = new
        g = 3.14159 * 0.875 ** 2 / 1000 * density                     # grams per mm of filament
        support = sum(v for k, v in used.items() if k.startswith("Support")) * g
        warn = "" if name.endswith("alone") else " / ".join(l.strip() for l in (r.stdout + r.stderr).splitlines() if l.strip() and not re.search("=>|Slicing|Done", l))[:700]
        if name.endswith("alone"):
            for t in touches(touch):
                print(f"[touch {name}] height {t[5]:.0f}-{t[6]:.0f}  x {t[1]:.0f}..{t[2]:.0f}  y {t[3]:.0f}..{t[4]:.0f}  {t[0] * g:.2f} g", file=sys.stderr)
        high = ", ".join(f"{k}-{k + 10} mm: {v * g:.1f} g" for k, v in sorted(where.items()) if v * g >= 0.05)
        return name, (time, sum(used.values()) * g, support, high or "none"), warn


with ThreadPoolExecutor(os.cpu_count() or 2) as pool:
    results = list(pool.map(slice_one, JOBS))
rows = ["| What | Time | Filament | Of it support | Support by height |", "|---|---|---|---|---|"]
bad = False
for name, r, note in results:
    if r is None:
        bad = True
        rows.append(f"| {name} | FAILED | | | |")
    else:
        rows.append(f"| {name} | {r[0]} | {r[1]:.0f} g | {r[2]:.1f} g | {r[3]} |")
    if note:
        print(f"[{name}] {note}", file=sys.stderr)
table = "\n".join(rows)
print(table)
if os.environ.get("GITHUB_STEP_SUMMARY"):
    Path(os.environ["GITHUB_STEP_SUMMARY"]).write_text(table + "\n")
sys.exit(bad)
