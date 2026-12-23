"""Beam estimate of the shins: python tools/shin_stress.py
Cuts each shin across its length every 1 mm, takes the solid cross-section, and finds the weakest one in bending.
Not a finite element analysis: sharp corners, screw clamping and bad layer bonding are not covered."""
import re
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
RECORD = np.dtype([("n", "<f4", 3), ("v", "<f4", (3, 3)), ("a", "<u2")])
MASS = 2.37          # kg, robot with 350 g cargo (estimate)
LEVER = 0.115        # m, shin length
STRENGTH = 45.0      # MPa, printed PETG along the layers (typical, not measured)
INFILL_FACTOR = 0.6  # walls + 40 % infill compared with solid plastic (rough)


def load(path):
    raw = path.read_bytes()
    count = int.from_bytes(raw[80:84], "little")
    if len(raw) == 84 + 50 * count:
        return np.frombuffer(raw, RECORD, count, 84)["v"].astype(float)
    return np.array(re.findall(rb"vertex\s+(\S+)\s+(\S+)\s+(\S+)", raw), dtype=float).reshape(-1, 3, 3)


def section(tri, x):
    """Area and second moments of the cut at x. Returns section moduli about both axes, mm3."""
    hit = tri[(tri[:, :, 0].min(1) < x) & (tri[:, :, 0].max(1) > x)]
    segs = []
    for t in hit:
        pts = []
        for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])):
            if (a[0] - x) * (b[0] - x) < 0:
                pts.append(a[1:] + (b[1:] - a[1:]) * (x - a[0]) / (b[0] - a[0]))
        if len(pts) != 2:
            continue
        n = np.cross(t[1] - t[0], t[2] - t[0])[1:]
        p, q = pts
        d = q - p
        if d[1] * n[0] - d[0] * n[1] < 0:      # outside must be on the right of the walk
            p, q = q, p
        segs.append((p, q))
    if not segs:
        return None
    s = np.array(segs)
    y0, z0, y1, z1 = s[:, 0, 0], s[:, 0, 1], s[:, 1, 0], s[:, 1, 1]
    c = y0 * z1 - y1 * z0
    area = c.sum() / 2
    cy, cz = ((y0 + y1) * c).sum() / (6 * area), ((z0 + z1) * c).sum() / (6 * area)
    iz = ((y0 ** 2 + y0 * y1 + y1 ** 2) * c).sum() / 12 - area * cy ** 2   # bending left-right
    iy = ((z0 ** 2 + z0 * z1 + z1 ** 2) * c).sum() / 12 - area * cz ** 2   # bending up-down as printed
    ys, zs = s[:, :, 0], s[:, :, 1]
    return area, iy / np.abs(zs - cz).max(), iz / np.abs(ys - cy).max()


for side in ("left", "right"):
    tri = load(ROOT / f"stl/shin_motor_mount_{side}.stl")
    xs = tri[:, :, 0]
    lo, hi = xs.min(), xs.max()
    cuts = [(x, section(tri, x)) for x in np.arange(lo + 8.03, hi - 8, 1.0)]   # ends carry little moment
    cuts = [(x - lo, s) for x, s in cuts if s and s[0] > 0]
    for i, way in ((1, "across the thin direction"), (2, "across the wide direction")):
        x, s = min(cuts, key=lambda c: c[1][i])
        for label, g in (("force = 1x his weight", 1), ("force = 3x his weight", 3), ("force = 8x his weight", 8)):
            stress = MASS * 9.81 * g * LEVER * 1000 / s[i]
            print(f"{side} {way}: weakest at {x:.0f} mm (Z {s[i]:.0f} mm3, area {s[0]:.0f} mm2)  {label:20s} "
                  f"{stress:6.1f} MPa, safety {STRENGTH * INFILL_FACTOR / stress:5.1f}x")
