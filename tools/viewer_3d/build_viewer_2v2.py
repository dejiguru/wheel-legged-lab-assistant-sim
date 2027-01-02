"""Builds docs/robot_3d_sim_2v2.html: the REAL STL-backed Leo 2v2 no-neck landscape simulator
with our newly trained 48x48 balance network (full_2v2_mix48.json).

Run: python tools/viewer_3d/build_viewer_2v2.py
Leaves docs/robot_3d_sim.html (v7) completely untouched!
"""
import base64
import json
import pathlib
import struct
from math import cos, pi, radians, sin

import numpy as np

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[1]
V2 = ROOT / "stl_2v2"
V6 = ROOT / "stl_v6"
V4 = ROOT / "stl"


def load(path):
    raw = path.read_bytes()
    if raw[:5] == b"solid" and b"facet" in raw[:400]:
        v = [l.split()[1:4] for l in raw.decode("ascii", "ignore").splitlines() if l.strip().startswith("vertex")]
        return np.array(v, float).reshape(-1, 3, 3)
    n = struct.unpack("<I", raw[80:84])[0]
    kind = np.dtype([("n", "<3f4"), ("v", "<9f4"), ("a", "<u2")])
    return np.frombuffer(raw, kind, n, 84)["v"].astype(float).reshape(-1, 3, 3)


def move(t, x, y, z):
    a, b, c = t[..., 0], t[..., 1], t[..., 2]
    return np.stack([x(a, b, c), y(a, b, c), z(a, b, c)], -1)


def box(c, d):
    lo, hi = np.array(c, float) - np.array(d) / 2, np.array(c, float) + np.array(d) / 2
    p = np.array([[(lo, hi)[i >> k & 1][k] for k in range(3)] for i in range(8)])
    q = [(0, 1, 3, 2), (4, 5, 7, 6), (0, 1, 5, 4), (2, 3, 7, 6), (0, 2, 6, 4), (1, 3, 7, 5)]
    return np.array([[p[a], p[b], p[c]] for f in q for a, b, c in ((f[0], f[1], f[2]), (f[0], f[2], f[3]))])


def ring(ri, ro, y0, y1, a0=0.0, a1=2 * pi, n=48):
    def at(r, t, y):
        return [r * cos(t), y, r * sin(t)]
    out = []
    for i in range(n):
        a, b = a0 + (a1 - a0) * i / n, a0 + (a1 - a0) * (i + 1) / n
        for p, q, r, s in ((at(ro, a, y0), at(ro, b, y0), at(ro, b, y1), at(ro, a, y1)),
                           (at(ri, a, y0), at(ri, b, y0), at(ri, b, y1), at(ri, a, y1)),
                           (at(ri, a, y0), at(ro, a, y0), at(ro, b, y0), at(ri, b, y0)),
                           (at(ri, a, y1), at(ro, a, y1), at(ro, b, y1), at(ri, b, y1))):
            out += [[p, q, r], [p, r, s]]
    return np.array(out)


def v2_screen_frame(t):
    # Matches torso_2v2.scad: translate([47.0, 0, 22.0]) rotate([0, -12, 0])
    ang = radians(-12.0)
    x, y, z = t[..., 0], t[..., 1], t[..., 2]
    return np.stack([
        x * cos(ang) + z * sin(ang) + 47.0,
        y,
        -x * sin(ang) + z * cos(ang) + 22.0,
    ], -1)


def eye_ls(y):
    # Landscape amber LEO eyes centered on front tilted screen glass
    p = [[0.9, y + 11.5 * cos(a), 3.0 + 15.0 * sin(a)] for a in np.linspace(0, 2 * pi, 33)]
    return np.array([[[0.9, y, 3.0], p[i], p[i + 1]] for i in range(32)])


parts = []


def add(name, body, color, *tris):
    # Note: page.html pose() ALREADY adds +36 mm in Z to torso & cargo (hz + 36),
    # matching torso_2v2.scad where hip pivot is at Z = -36.0. Do NOT double-shift!
    parts.append((name, body, color, np.concatenate(tris)))


SHELL, DARK, AMBER, STEEL, BLUE = "#282f38", "#1a1f26", "#2f3640", "#3a424d", "#2f7fc1"
Y = lambda a, b, c: b

# --- REAL 2v2 STLs (exact inverse of torso_2v2.scad print orientations) ---
# torso_2v2: translate([0,0,56]) rotate([0,-90,0]) -> inverse: (c - 56, b, -a)
add("torso", "torso", SHELL, move(load(V2 / "torso_2v2.stl"), lambda a, b, c: c - 56.0, Y, lambda a, b, c: -a))
# torso_lid_2v2: translate([0,0,56]) rotate([0,-90,0]) -> inverse: (c - 56, b, -a)
add("lid", "torso", DARK, move(load(V2 / "torso_lid_2v2.stl"), lambda a, b, c: c - 56.0, Y, lambda a, b, c: -a))
# rear_tray_2v2: translate([0,0,-56]) rotate([0,90,0]) -> (a=z, b=y, c=-x-56) -> inverse: (-c - 56, b, a)
add("tray", "torso", DARK, move(load(V2 / "rear_tray_2v2.stl"), lambda a, b, c: -56.0 - c, Y, lambda a, b, c: a))
# screen_bezel_2v2: translate([0,0,2.6]) rotate([0,90,0]) -> inverse: (2.6 - c, b, a), then v2_screen_frame
add("bezel", "torso", AMBER, v2_screen_frame(move(load(V2 / "screen_bezel_2v2.stl"),
    lambda a, b, c: 2.6 - c, Y, lambda a, b, c: a)))

# Landscape JC4880P443C display + glowing amber eyes + side camera lens (flush behind bezel lip!)
add("screen", "torso", "#0a0d12", v2_screen_frame(box([-5.6, 0, 0], [11.0, 117.0, 69.4])))
add("eyes", "torso", "#ffb52e", v2_screen_frame(np.concatenate([eye_ls(-19.0), eye_ls(19.0)])))
add("cam", "torso", "#38bdf8", v2_screen_frame(box([1.1, 54.6, 0.0], [2.2, 7.0, 7.0])))

# --- COMPLETE FASTENERS, WASHERS, BEARINGS & SPACERS (preview hardware!) ---
CHROME = "#c9d2db"
def cyl_x(r, x0, x1, y=0.0, z=0.0, n=16):
    # Cylinder along X axis
    return move(ring(0.0, r, x0, x1, n=n), lambda a, b, c: b, lambda a, b, c: a + y, lambda a, b, c: c + z)
def cyl_z(r, z0, z1, x=0.0, y=0.0, n=16):
    # Cylinder along Z axis
    return move(ring(0.0, r, z0, z1, n=n), lambda a, b, c: a + x, lambda a, b, c: c + y, lambda a, b, c: b)

# Torso fasteners: 4x bezel M3, 6x lid M3, 8x hip servo ear M3, 2x upper tie-rod M4 bolts + washers
torso_hw = [
    *[v2_screen_frame(cyl_x(2.9, 1.0, 3.0, by, bz, n=12)) for by, bz in ((-55, -38), (55, -38), (-55, 38), (55, 38))],
    *[cyl_x(3.0, -57.8, -55.4, ly, lz, n=12) for ly, lz in ((-46, -42), (46, -42), (-46, 38), (46, 38))],
    *[cyl_z(3.0, 64.5, 66.8, lx, ly, n=12) for lx, ly in ((-16, -24), (-16, 24))],
]
for s in (-1, 1):
    # 4x hip servo ear M3x16 heads
    for sx in (-24, 24):
        for sz in (-5, 5):
            torso_hw.append(ring(0.0, 2.8, s * 69.5, s * 71.8, n=12) + [10.0 + sx, 0, -36.0 + sz])
    # Upper tie-rod M4 pivot washer + nut
    torso_hw.append(ring(2.1, 4.5, s * 86.2, s * 87.5, n=14) + [34.0, 0, -59.9])
    torso_hw.append(ring(2.1, 4.5, s * 93.5, s * 94.8, n=14) + [34.0, 0, -59.9])
    torso_hw.append(ring(0.0, 3.6, s * 94.8, s * 97.6, n=6) + [34.0, 0, -59.9])
add("hw_torso", "torso", CHROME, *torso_hw)

# Internal electronics inside 2v2
add("electronics", "torso", "#2a8a5a",
    box([-20.0, 0, -46.0], [55, 55, 16]),
    box([-30.0, -34.0, 17.0], [25.4, 48.26, 10]),
    box([-3.0, 0, 13.5], [16, 21, 3]),
    box([-27.0, 40.0, 17.0], [50, 17, 10]),
    *[box([-25.5, y, 33.7], [29, 18, 5.4]) for y in (-37.0, 37.0)])
add("battery", "torso", BLUE, box([4.0, 0, -8.5], [35, 110, 25]))
add("servos", "torso", "#16191d",
    *[box([10.0, s * 48.4, -36.0], [40.5, 40.0, 20.5]) for s in (-1, 1)],
    *[ring(0, 11, s * 72 - 3, s * 72 + 3, n=20) + [0, 0, -36.0] for s in (-1, 1)])

# Chunky mech arms with 2-jaw amber C-CLAW hands (2-tone visual in viewer; prints 1 solid piece via skids_2v2_mini.stl!)
arm_bL = load(V2 / "arm_body_L.stl") if (V2 / "arm_body_L.stl").exists() else load(V2 / "skids_2v2_mini.stl")
arm_bR = move(arm_bL, lambda a, b, c: a, lambda a, b, c: -b, lambda a, b, c: c)
add("skids", "torso", "#3a4654", arm_bL, arm_bR)
if (V2 / "claw_L.stl").exists():
    claw_L = load(V2 / "claw_L.stl")
    claw_R = move(claw_L, lambda a, b, c: a, lambda a, b, c: -b, lambda a, b, c: c)
    add("skids", "torso", "#e8a32a", claw_L, claw_R)
add("cargo", "cargo", "#d9902f", box([-75.2, 0, -18.0], [28, 84, 32]))

# --- NEW STIFFER 90/95 mm RIBBED 2v2 LEGS & 99.0 mm TIE ROD + 67 mm WHEELS ---
# Note: legs_2v2.scad exports FLAT on Z=0 (centered on Z=v2_boss_t/2=6 or link_t/2=5)
for s, side, name in ((1, "L", "left"), (-1, "R", "right")):
    # Thigh: local X along link (0->90), local Z thickness (shifted -6 to center) -> robot (x=-a, y=s*81+s*(c-6), z=-a)
    add("thigh" + side, "thigh", STEEL, move(load(V2 / f"thigh_2v2_{name}.stl"),
        lambda a, b, c: (-s) * b, lambda a, b, c: s * 81 + s * (6.0 - c), lambda a, b, c: -a))
    # Shin: local X along link (0->95), collar inboard -> match hip/knee plane at s*99.5
    if s == 1:
        add("shin" + side, "shin", DARK, move(load(V2 / f"shin_2v2_{name}.stl"),
            lambda a, b, c: b, lambda a, b, c: 99.5 + (5.0 - c), lambda a, b, c: -a))
    else:
        add("shin" + side, "shin", DARK, move(load(V2 / f"shin_2v2_{name}.stl"),
            lambda a, b, c: -b, lambda a, b, c: -99.5 - (5.0 - c), lambda a, b, c: -a))
    # Hip horn M3x12 screws + center spline screw (on thigh body)
    th_hw = [ring(0.0, 2.8, min(s * 86.5, s * 88.5), max(s * 86.5, s * 88.5), n=12)]
    for ha in (0, pi/2, pi, 3*pi/2):
        th_hw.append(ring(0.0, 1.8, min(s * 86.0, s * 88.2), max(s * 86.0, s * 88.2), n=10) + [7.5 * cos(ha), 0, 7.5 * sin(ha)])
    # Knee 608ZZ bearing (Ø22x7) + Ø12x5 spacer sleeve + M8x45 bolt head (on thigh body, at z=-90!)
    th_hw += [
        ring(4.0, 11.1, min(s * 77.0, s * 84.0), max(s * 77.0, s * 84.0), n=24) + [0, 0, -90.0],
        ring(4.2, 6.0, min(s * 86.5, s * 94.5), max(s * 86.5, s * 94.5), n=16) + [0, 0, -90.0],
        ring(0.0, 6.5, min(s * 71.5, s * 75.5), max(s * 71.5, s * 75.5), n=6) + [0, 0, -90.0],
    ]
    add("hw_thigh" + side, "thigh" + side, CHROME, *th_hw)
    # Shin knee M8 nut + 6x JGB37-520 M3 face screws on Ø31 PCD + M3 pinch bolt (on shin body!)
    sh_hw = [
        ring(0.0, 6.5, min(s * 104.5, s * 109.5), max(s * 104.5, s * 109.5), n=6),
        # Lower tie-rod M4 bolt + washers at bellcrank pin (z=-22)
        ring(2.1, 4.5, min(s * 93.5, s * 94.5), max(s * 93.5, s * 94.5), n=14) + [0, 0, -22.0],
        ring(0.0, 3.6, min(s * 104.5, s * 107.2), max(s * 104.5, s * 107.2), n=6) + [0, 0, -22.0],
    ]
    for ha in range(30, 390, 60):
        ar = radians(ha)
        sh_hw.append(ring(0.0, 2.6, min(s * 103.5, s * 105.6), max(s * 103.5, s * 105.6), n=10) + [15.5 * sin(ar), 0, -88.0 + 15.5 * cos(ar)])
    add("hw_shin" + side, "shin" + side, CHROME, *sh_hw)
    add("motor" + side, "shin", "#6c7682", ring(0, 18.5, min(s * 94, s * 40), max(s * 94, s * 40), n=36) + [0, 0, -88])
    add("tie" + side, "tie", "#38bdf8", move(load(V2 / "tie_rod_2v2.stl"),
        lambda a, b, c: a, lambda a, b, c: s * 90.5 + (3.0 - c), lambda a, b, c: b))
    y = s * 120
    add("tyre" + side, "wheel", "#15181c", ring(21, 33.5, y - 14, y + 14))
    add("hub" + side, "wheel", "#e8a32a", ring(6, 9, y - 11, y + 11, n=24), ring(18.5, 21.2, y - 11, y + 11),
        *[ring(8, 19.5, y - 8, y + 8, k * pi / 2.5 - 0.16, k * pi / 2.5 + 0.16, 4) for k in range(5)],
        ring(0, 6, min(s * 104, y + s * 11), max(s * 104, y + s * 11), n=16))

# Pack mesh blob
meta, blob = [], b""
for name, body, color, t in parts:
    assert abs(t).max() < 327, f"{name} exceeds int16 cm*100 bound: {abs(t).max()}"
    q = np.round(t * 100).astype("<i2")
    meta.append(dict(name=name, body=body, color=color, start=len(blob) // 18, n=len(q)))
    blob += q.tobytes()

# Inject our NEW full 2v2 balance network (9 inputs, 2 outputs) + 2v2 physics into robot_data
data = json.loads((HERE / "robot_data.json").read_text(encoding="utf-8"))
full = json.loads((ROOT / "tools" / "balancer_model" / "weights" / "full_2v2_mix48.json").read_text(encoding="utf-8"))
w = full["weights"]
nn_id = full["sha256_float32"][:8]

data["robot"].update({
    "mass": 1.837,
    "com_height": 0.1461,
    "inertia": 0.054,
    "wheel_radius": 0.0335,
    "torque_per_volt": 0.045,
    "back_emf": 0.334,
    "friction_running_v": 0.28,
    "counts_per_turn": 1320,
})
# Exact compact 2v2 mini-skid contact arc (from skids_2v2_mini.stl: 27 mm drop, r=7.5 rounded tips -> 29.1 deg folded rest!)
data["skid"] = [[82.5, -91.0], [86.2, -90.0], [89.0, -87.2], [90.0, -83.5]]
data["net"] = {
    "inputs": full["features"], "outputs": full["outputs"],
    "scale": full["scale"], "offset": full["offset"],
    "out_scale": full["out_scale"], "out_offset": full["out_offset"],
    "weights": [w[0], w[2], w[4]],
    "biases": [w[1], w[3], w[5]],
}

# Inject trained automatic get-up neural network (7 -> 16 -> 2, side-aligned)
getup_path = ROOT / "tools" / "balancer_model" / "weights" / "getup_2v2.json"
getup_id = "none"
if getup_path.exists():
    gn = json.loads(getup_path.read_text(encoding="utf-8"))
    gw = gn["weights"]
    getup_id = gn["sha256_float32"][:8]
    # Note: physics.js passes already-normalized inputs to runNet()
    data["getup"] = {
        "inputs": gn["features"], "outputs": gn["outputs"],
        "scale": [1.0] * len(gn["features"]), "offset": [0.0] * len(gn["features"]),
        "weights": [gw[0], gw[2]],
        "biases": [gw[1], gw[3]],
    }

# Inject trained smart event classifier (6 -> 16 -> 5: NORMAL/LIFTED/STUCK/SLIPPING/PUSHED)
event_path = ROOT / "tools" / "balancer_model" / "weights" / "event_2v2.json"
event_id = "none"
if event_path.exists():
    en = json.loads(event_path.read_text(encoding="utf-8"))
    ew = en["weights"]
    event_id = en["sha256_float32"][:8]
    data["event"] = {
        "inputs": en["features"], "outputs": en["classes"],
        "scale": [1.0] * len(en["features"]), "offset": [0.0] * len(en["features"]),
        "weights": [ew[0], ew[2]],
        "biases": [ew[1], ew[3]],
    }

page = (HERE / "page.html").read_text(encoding="utf-8")
page = page.replace("<title>Robot 3D balance simulation</title>",
                    f"<title>LEO 2v2 — NN 0x{nn_id} + Get-Up 0x{getup_id} + Event 0x{event_id}</title>")
# Patch ONLY the 2v2 simulator's visual leg pose + 4-bar kinematics constants (105/115/115.7 -> 90/95/99.0 mm)
phys = (HERE / "physics.js").read_text(encoding="utf-8")
phys = phys.replace("[-105 * Math.sin(c), -105 * Math.cos(c)]", "[-90 * Math.sin(c), -90 * Math.cos(c)]")
phys = phys.replace("115.7 ** 2", "99.0 ** 2")
phys = phys.replace("105 * Math.cos(deg * DEG) + 115 * Math.cos", "90 * Math.cos(deg * DEG) + 95 * Math.cos")

page = page.replace("105 * Math.sin(c) - 115 * Math.sin(s)", "90 * Math.sin(c) - 95 * Math.sin(s)")
page = page.replace("ax - 115 * Math.sin(s), kz = az + 115 * Math.cos(s)", "ax - 95 * Math.sin(s), kz = az + 95 * Math.cos(s)")
for key, text in (
    ("/*PHYSICS*/", phys),
    ("/*DATA*/null", json.dumps(data)),
    ("/*PARTS*/null", json.dumps(meta)),
    ("/*MESH*/", base64.b64encode(blob).decode()),
):
    assert page.count(key) == 1, f"placeholder missing: {key}"
    page = page.replace(key, text)

out = ROOT / "docs" / "robot_3d_sim_2v2.html"
out.write_text(page, encoding="utf-8")
print(f"BUILT {out}: {len(blob) // 18} triangles, {out.stat().st_size / 1e6:.2f} MB, NN=0x{nn_id}, GETUP=0x{getup_id}, EVT=0x{event_id}")
