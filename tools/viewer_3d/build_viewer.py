"""Builds docs/robot_3d_sim.html: the assembled CAD parts moved by physics.js. Run again after changing an STL.
Run: python build_viewer.py      Needs numpy. The page works offline."""
import base64
import json
import pathlib
import struct
from math import cos, pi, radians, sin

import numpy as np

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[1]
V6, V4 = ROOT / "stl_v6", ROOT / "stl"
FRONT_X = 56            # torso front face, on the print bed in its STL


def load(path):
    raw = path.read_bytes()
    if raw[:5] == b"solid" and b"facet" in raw[:400]:
        v = [l.split()[1:4] for l in raw.decode("ascii", "ignore").splitlines() if l.strip().startswith("vertex")]
        return np.array(v, float).reshape(-1, 3, 3)
    n = struct.unpack("<I", raw[80:84])[0]
    kind = np.dtype([("n", "<3f4"), ("v", "<9f4"), ("a", "<u2")])
    return np.frombuffer(raw, kind, n, 84)["v"].astype(float).reshape(-1, 3, 3)


def move(t, x, y, z):   # new coordinates as functions of the old ones
    a, b, c = t[..., 0], t[..., 1], t[..., 2]
    return np.stack([x(a, b, c), y(a, b, c), z(a, b, c)], -1)


def box(c, d):
    lo, hi = np.array(c, float) - np.array(d) / 2, np.array(c, float) + np.array(d) / 2
    p = np.array([[(lo, hi)[i >> k & 1][k] for k in range(3)] for i in range(8)])
    q = [(0, 1, 3, 2), (4, 5, 7, 6), (0, 1, 5, 4), (2, 3, 7, 6), (0, 2, 6, 4), (1, 3, 7, 5)]
    return np.array([[p[a], p[b], p[c]] for f in q for a, b, c in ((f[0], f[1], f[2]), (f[0], f[2], f[3]))])


def ring(ri, ro, y0, y1, a0=0.0, a1=2 * pi, n=48):      # around the Y axis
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


def head(t):            # head coordinates -> torso coordinates, tilted back 10 degrees
    x, z, a = t[..., 0] + 8, t[..., 2] + 79, radians(-10)
    return np.stack([x * cos(a) + z * sin(a) + 20, t[..., 1], -x * sin(a) + z * cos(a) + 76], -1)


def eye(y):             # oval eye just in front of the glass
    p = [[39.6, y + 9 * cos(a), 8 + 15 * sin(a)] for a in np.linspace(0, 2 * pi, 33)]
    return np.array([[[39.6, y, 8], p[i], p[i + 1]] for i in range(32)])


parts = []


def add(name, body, color, *tris):
    parts.append((name, body, color, np.concatenate(tris)))


SHELL, DARK, STEEL, BLUE = "#e9edf0", "#39424c", "#aab4bd", "#2f7fc1"
Y = lambda a, b, c: b

add("torso", "torso", SHELL, move(load(V6 / "torso_v6_floor_sensor.stl"), lambda a, b, c: FRONT_X - c, Y, lambda a, b, c: a))
add("lid", "torso", DARK, move(load(V4 / "torso_lid.stl"), lambda a, b, c: c - 56, Y, lambda a, b, c: -a))
add("tray", "torso", DARK, load(V4 / "rear_tray.stl") + [-59, 0, 78])
add("head", "torso", SHELL, head(move(load(V6 / "head_front_v2_touch_sensor.stl"), lambda a, b, c: 44 - c, Y, lambda a, b, c: a)))
add("cover", "torso", DARK, head(move(load(V6 / "head_back_cover_v2.stl"), lambda a, b, c: c - 34, Y, lambda a, b, c: -a)))
bar = load(V6 / "head_screen_bar_PRINT_2.stl")
add("bars", "torso", DARK,
    head(move(bar, lambda a, b, c: c + 22.4, lambda a, b, c: a, lambda a, b, c: b - 58)),
    head(move(bar, lambda a, b, c: c + 22.4, lambda a, b, c: a, lambda a, b, c: 50 - b)))
add("screen", "torso", "#0a0d12", head(np.concatenate([box([36.8, 0, -4], [4.8, 69.41, 117.01]),
                                                       box([32.3, 0, -4], [13.7, 62, 102.6])])))
add("eyes", "torso", "#49d6ff", head(np.concatenate([eye(-14), eye(14)])))
add("electronics", "torso", "#2a8a5a", box([-14.5, 0, -44], [55, 55, 16]), box([-19, -34, 15.1], [25.4, 48.26, 1.6]),
    box([19, 0, 11.3], [16, 21, 1.6]), box([-16, 42, 13.5], [50, 17, 10]),
    *[box([29.5, y, 15.2], [29, 18, 5.4]) for y in (-35, 35)])
add("battery", "torso", BLUE, box([27.7, 0, -9.5], [35, 110, 25]))
add("servos", "torso", "#16191d", *[box([10, s * 49.5, -36], [40.2, 42, 20.2]) for s in (-1, 1)],
    *[ring(0, 11, s * 72 - 3, s * 72 + 3, n=20) + [0, 0, -36] for s in (-1, 1)])
sk = load(V6 / "get_up_skid_PRINT_2.stl")               # printed flat, turned 45 degrees
r2 = 2 ** -.5
add("skids", "torso", DARK, *[move(sk, lambda a, b, c: (a + b) * r2, lambda a, b, c: y0 + 4 - c, lambda a, b, c: (b - a) * r2) for y0 in (-34, 34)])
add("cargo", "cargo", "#d9902f", box([-59, 0, 98], [70, 90, 40]))

for s, side, name in ((1, "L", "left"), (-1, "R", "right")):
    ft, fs = -s, s                                      # these STLs are flipped over for printing
    add("thigh" + side, "thigh", STEEL, move(load(V4 / f"thigh_link_{name}.stl"),
        lambda a, b, c: ft * b, lambda a, b, c: s * 81 - ft * c, lambda a, b, c: -a))
    add("shin" + side, "shin", DARK, move(load(V4 / f"shin_motor_mount_{name}.stl"),
        lambda a, b, c: fs * b, lambda a, b, c: s * 99.5 - fs * c, lambda a, b, c: -a))
    add("motor" + side, "shin", STEEL, ring(0, 18.5, min(s * 94, s * 40), max(s * 94, s * 40), n=36) + [0, 0, -108])
    add("tie" + side, "tie", BLUE, move(load(V4 / "tie_rod.stl"),
        lambda a, b, c: a, lambda a, b, c: s * 90.5 - c, lambda a, b, c: b))
    y = s * 120
    add("tyre" + side, "wheel", "#1b1e22", ring(21, 33.5, y - 14, y + 14))
    add("hub" + side, "wheel", BLUE, ring(6, 9, y - 11, y + 11, n=24), ring(18.5, 21.2, y - 11, y + 11),
        *[ring(8, 19.5, y - 8, y + 8, k * pi / 2.5 - .16, k * pi / 2.5 + .16, 4) for k in range(5)],
        ring(0, 6, min(s * 104, y + s * 11), max(s * 104, y + s * 11), n=16))

meta, blob = [], b""
for name, body, color, t in parts:
    assert abs(t).max() < 327, name
    q = np.round(t * 100).astype("<i2")
    meta.append(dict(name=name, body=body, color=color, start=len(blob) // 18, n=len(q)))
    blob += q.tobytes()
page = (HERE / "page.html").read_text(encoding="utf-8")
for key, text in (("/*PHYSICS*/", (HERE / "physics.js").read_text(encoding="utf-8")),
                  ("/*DATA*/null", (HERE / "robot_data.json").read_text()),
                  ("/*PARTS*/null", json.dumps(meta)), ("/*MESH*/", base64.b64encode(blob).decode())):
    assert page.count(key) == 1, key
    page = page.replace(key, text)
out = ROOT / "docs" / "robot_3d_sim.html"
out.write_text(page, encoding="utf-8")
print(out, f"{len(blob) // 18} triangles, {out.stat().st_size / 1e6:.1f} MB")
