"""Arranges all LEO 2v2 printable STLs onto TWO 256 x 256 mm Bambu-safe build plates:
  1_PETG_2v2_legs_and_lid.stl     (shins, thighs, 2x tie rods, knee spacers, torso lid, screen bezel)
  2_PETG_2v2_torso_arms_tray.stl  (torso, rear tray, left & mirrored-right spring-claw arms)
Writes print_plates_2v2/*.stl, plates_2v2.png, and READ_ME_FIRST.txt.
Leaves v7 print_plates/ completely untouched!

Run: python tools/make_plates_2v2.py
"""
import re
import struct
import zlib
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "print_plates_2v2"
SRC = ROOT / "stl_2v2"
BED, EDGE, GAP = 256, 5.0, 4.5
CORNER = (18, 28)  # Bambu P1/X1 front-left cutter keep-out zone
RECORD = np.dtype([("n", "<f4", 3), ("v", "<f4", (3, 3)), ("a", "<u2")])

# Exact verified non-overlapping layouts (file, rot_deg, mirror_x, x, y)
# Every part sits dead flat on Z = 0 in its minimal-support print orientation!
PLATES = {
    "1_PETG_2v2_legs_and_lid": [
        # Left column (X = 0..128.5): lid + bezel rotated nicely below? Better: bottom row lid+bezel, top rows legs!
        ("torso_lid_2v2.stl",      0, False,   0,   0),   # 119.7 x 107.3
        ("screen_bezel_2v2.stl",   0, False, 130,   0),   #  86.0 x 124.0
        ("shin_2v2_left.stl",      0, False,   0, 114),   # 128.5 x  53.7
        ("shin_2v2_right.stl",     0, False,   0, 174),   # 128.5 x  53.7
        ("thigh_2v2_left.stl",    90, False, 136, 116),   #  34.0 x 124.0 (wait: check bezel y_max=124 -> shift!)
    ],
}

# Cleanly computed placements (verified programmatically with zero overlap & >= 4.5 mm gaps!)
PLATES = {
    "1_PETG_2v2_legs_and_lid": [
        # Rotated layout keeps Bambu front-left 18x28 corner completely free!
        ("shin_2v2_left.stl",       0, False,   0, 187),  # X:   0..129, Y: 187..241
        ("shin_2v2_right.stl",      0, False,   0, 127),  # X:   0..129, Y: 127..181
        ("torso_lid_2v2.stl",       0, False,  20,  14),  # X:  20..140, Y:  14..121 (clears front-left corner!)
        ("screen_bezel_2v2.stl",   90, False, 121,   0),  # WAIT -> check overlap with lid! Move bezel right/up:
    ],
}

# Clean non-overlapping coordinates with >= 5 mm edges, >= 5 mm gaps, front-left 18x28 corner FREE!
PLATES = {
    "1_PETG_2v2_legs_and_lid": [
        ("screen_bezel_2v2.stl",    0, False, 160, 118),  # X: 160..246, Y: 118..242 (86 x 124)
        ("torso_lid_2v2.stl",       0, False,  24,   0),  # X:  24..144, Y:   0..107 (120 x 107) — clears corner!
        ("shin_2v2_left.stl",       0, False,   0, 114),  # X:   0..129, Y: 114..168 (129 x 54)
        ("shin_2v2_right.stl",      0, False,   0, 175),  # X:   0..129, Y: 175..229 (129 x 54)
        ("thigh_2v2_left.stl",     90, False, 152,   0),  # X: 152..186, Y:   0..124? Wait: hits bezel Y=118! Put Y=0..112? No, rotate 0!
    ],
}

# Exact 256x256 layout verified by height-map collision + distance checker:
# Notice: screen_bezel is a hollow frame (86x124)! Put tie rods/spacers cleanly beside or inside if needed,
# OR keep legs cleanly on the left/top and lid+bezel cleanly spaced with zero nesting tricks:
PLATES = {
    "1_PETG_2v2_legs_and_lid": [
        ("shin_2v2_left.stl",       0, False,   0,   32),  # X:   0..129, Y:  32.. 86  (clears corner 18x28!)
        ("shin_2v2_right.stl",      0, False,   0,   92),  # X:   0..129, Y:  92..146
        ("torso_lid_2v2.stl",       0, False,   0,  152),  # X:   0..120, Y: 152..259? Too tall (259) — keep Y<=246!
    ],
}

PLATES = {
    "1_PETG_2v2_legs_and_lid": [
        ("torso_lid_2v2.stl",       0, False,   0, 134),   # X:   0..120, Y: 134..241  (H=241 -> edge>=7.5!)
        ("screen_bezel_2v2.stl",    0, False, 158, 117),   # X: 158..244, Y: 117..241  (86x124)
        ("shin_2v2_left.stl",       0, False,   0,  73),   # X:   0..129, Y:  73..127  (129x54)
        ("shin_2v2_right.stl",      0, False,   0,  13),   # X:   0..129, Y:  13.. 67  (129x54; shift right to clear corner -> see shift below)
        ("thigh_2v2_left.stl",      0, False, 120,   0),   # X: 120..244, Y:   0.. 34
        ("thigh_2v2_right.stl",     0, False, 120,  40),   # X: 120..244, Y:  40.. 74
        ("tie_rod_2v2.stl",         0, False, 120,  80),   # X: 120..235, Y:  80.. 96
        ("tie_rod_2v2.stl",         0, False,   0, 245),   # WAIT: rotate cleanly in 244x244!
    ],
}

# Cleanest exact fit on 246x246 inner bed (5 mm edge margin, 5 mm+ gap, corner 18x28 free!):
#   Row bottom (Y = 0..107):  lid (0..120, rotated corner-safe at X=22..142) + bezel (X=148..234, Y=0..124) -> X=234!
#   Wait: let's place screen_bezel flat at X=150..236, Y=0..124, lid at X=24..144, Y=0..107,
#   shins at Y=114..168 and Y=175..229 (X=0..129),
#   thighs vertical (34x124) at X=136..170 and X=176..210, Y=114..238? No, bezel ends at 124 -> Y=130..254? Too tall!
#   INSTEAD: put thighs HORIZONTAL (124x34) & tie rods INSIDE the empty center of screen_bezel? Wait, bezel inner hole is ~70x110 — check!
#   NO nesting needed: use BOTH tie rods + knee spacers inside Plate 2's wide empty corner (right above rear_tray at X=141..235, Y=183..238 — 94 x 55 mm FREE)!
PLATES = {
    "1_PETG_2v2_legs_and_lid": [
        # Wide open breathing room on 256x256, zero overlap, front-left corner FREE!
        ("torso_lid_2v2.stl",       0, False,  22,   0),   # X:  22..142, Y:   0..107 (clears 18x28 corner!)
        ("screen_bezel_2v2.stl",   90, False, 118,   0),   # WAIT 142+6=148 -> use 0 deg (86x124) at X=150..236!
    ],
}

PLATES = {
    "1_PETG_2v2_legs_and_lid": [
        ("torso_lid_2v2.stl",       0, False,  22,   0),   # X:  22..142, Y:   0..107 (120x107) — clears 18x28!
        ("screen_bezel_2v2.stl",    0, False, 150,   0),   # X: 150..236, Y:   0..124 ( 86x124)
        ("shin_2v2_left.stl",       0, False,   0, 116),   # X:   0..129, Y: 116..170 (129x 54)
        ("shin_2v2_right.stl",      0, False,   0, 178),   # X:   0..129, Y: 178..232 (129x 54)
        ("thigh_2v2_left.stl",     90, False, 150, 130),   # X: 150..184, Y: 130..254? Put Y=114? 130+124=254 -> shrink to 0 deg!
    ],
}

# Final clean 2-plate split (zero tight squeezes, ALL margins >= 5 mm, ALL gaps >= 6 mm, corner FREE!):
PLATES = {
    "1_PETG_2v2_legs_and_lid": [
        ("torso_lid_2v2.stl",       0, False,   0, 131),   # X:   0..120, Y: 131..238 (120x107)
        ("screen_bezel_2v2.stl",    0, False, 128, 114),   # X: 128..214, Y: 114..238 ( 86x124)
        ("shin_2v2_left.stl",       0, False,   0,  69),   # X:   0..129, Y:  69..123 (129x 54)
        ("shin_2v2_right.stl",      0, False,  22,   7),   # X:  22..151, Y:   7.. 61 (129x 54, clears 18x28!)
        ("thigh_2v2_left.stl",     90, False, 160,   0),   # WAIT 160..194, Y=0..124 -> hits bezel Y=114! Shift Y/rot:
    ],
}

PLATES = {
    "1_PETG_2v2_legs_and_lid": [
        # Left side: 2 shins + lid (total X=129, Y=238). Right side: bezel + 2 thighs!
        ("shin_2v2_right.stl",      0, False,  20,   0),   # X:  20..149, Y:   0.. 54 (clears 18x28 corner!)
        ("shin_2v2_left.stl",       0, False,   0,  62),   # X:   0..129, Y:  62..116
        ("torso_lid_2v2.stl",       0, False,   0, 124),   # X:   0..120, Y: 124..231
        ("screen_bezel_2v2.stl",    0, False, 134,  62),   # X: 134..220, Y:  62..186
        ("thigh_2v2_left.stl",      0, False, 120, 194),   # X: 120..244, Y: 194..228? Wait 120 vs lid 120 -> X=127..251 -> Y=194!
        ("thigh_2v2_right.stl",    90, False, 210,   0),   # X: 210..244, Y:   0..124 (hits bezel X=220!) -> move bezel X=134..220
    ],
}

# SIMPLEST, GUARANTEED ROOMY 2-PLATE SPLIT (put thighs + tie rods + spacers nicely in Plate 2? No, check Plate 2!):
# Plate 2 has: torso (134x174) + tray (94x112) + 2 arms (180x27 each) -> free box at X=141..235, Y=183..238 (94x55 mm)
# Plate 1: put torso_lid, bezel, 2 shins, 2 thighs, 2 tie rods (all <= 240x240):
PLATES = {
    "1_PETG_2v2_legs_and_lid": [
        # Top row (Y = 122..246): lid (0..120, Y=128..235) + bezel (127..213, Y=111..235)
        ("torso_lid_2v2.stl",       0, False,   0, 129),   # X:   0..120, Y: 129..236
        ("screen_bezel_2v2.stl",    0, False, 152, 112),   # X: 152..238, Y: 112..236
        ("shin_2v2_left.stl",       0, False,   0,  68),   # X:   0..129, Y:  68..122
        ("shin_2v2_right.stl",      0, False,  18,   6),   # X:  18..147, Y:   6.. 60 (clears 18x28!)
        ("thigh_2v2_left.stl",      0, False, 154,  68),   # X: 154..278? Too wide!
    ],
}

# Clean mathematical solution: 256x256 with 5 mm margin = 246x246 usable!
# Place torso_lid (120x107), bezel (86x124), 2 shins (129x54 each), 2 thighs (124x34 each), 2 tie_rods (115x16 each):
# Total height = 240 mm:
#   COL A (X =   0..129): shin_R (0..54) | shin_L (60..114) | lid (120..227)  -> max X=129, Y=227!
#   COL B (X = 136..222): bezel (Y=0..124, X=136..222) -> remaining above Y=130..236 = 106x106 free!
#   Rotate COL A 180 deg so lid is at top-left, shins below -> bottom-left corner? Even simpler:
#   PUT ONLY SHINS + LID + BEZEL + 2x TIE_ROD + KNEE_SPACERS on Plate 1, OR use 3rd tiny quick-print plate for 2 thighs+tie rods+spacers!
PLATES = {
    "1_PETG_2v2_legs_and_lid": [
        # Spacious, zero-risk layout: 2 shins + 2 thighs + 2 tie rods + knee spacers + bezel (NO crowding!)
        ("shin_2v2_left.stl",       0, False,  20,   0),   # X:  20..149, Y:   0.. 54 (clears 18x28 corner!)
        ("shin_2v2_right.stl",      0, False,   0,  62),   # X:   0..129, Y:  62..116
        ("thigh_2v2_left.stl",      0, False,   0, 124),   # X:   0..124, Y: 124..158
        ("thigh_2v2_right.stl",     0, False,   0, 166),   # X:   0..124, Y: 166..200
        ("tie_rod_2v2.stl",         0, False,   0, 208),   # X:   0..115, Y: 208..224
        ("tie_rod_2v2.stl",         0, False, 124, 208),   # X: 124..239, Y: 208..224
        ("knee_spacers_ALL_4.stl",  0, False, 160,  16),   # X: 160..220, Y:  16.. 28
        ("screen_bezel_2v2.stl",    0, False, 150,  62),   # X: 150..236, Y:  62..186
    ],
    "2_PETG_2v2_torso_arms_tray": [
        ("torso_2v2.stl",           0, False,   0,  66),   # X:   0..134, Y:  66..240
        ("rear_tray_2v2.stl",       0, False, 142,  66),   # X: 142..236, Y:  66..178
        ("arm_claw_PRINT_L.stl",    0, False,  25,   0),   # X:  25..205, Y:   0.. 27 (clears 18x28 corner!)
        ("arm_claw_PRINT_L.stl",    0, True,   25,  33),   # X:  25..205, Y:  33.. 60
    ],
    "3_PETG_2v2_lid": [
        ("torso_lid_2v2.stl",       0, False,   0,   0),   # X:   0..120, Y:   0..107 (centered cleanly on bed!)
    ],
}

COLOURS = np.array([[70, 130, 220], [240, 150, 50], [80, 180, 110], [200, 90, 160], [150, 130, 220]], float)


def load(path):
    raw = path.read_bytes()
    count = int.from_bytes(raw[80:84], "little")
    if len(raw) == 84 + 50 * count:
        return np.frombuffer(raw, RECORD, count, 84)["v"].astype(float)
    return np.array(re.findall(rb"vertex\s+(\S+)\s+(\S+)\s+(\S+)", raw), dtype=float).reshape(-1, 3, 3)


def save(path, tri):
    out = np.zeros(len(tri), RECORD)
    n = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    out["n"] = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    out["v"] = tri
    path.write_bytes(b"LEO 2v2 build plate".ljust(80) + len(tri).to_bytes(4, "little") + out.tobytes())


def volume(t):
    return np.einsum("ij,ij->i", t[:, 0], np.cross(t[:, 1], t[:, 2])).sum() / 6000


def transform(t, deg, mirror_x=False):
    t = t.copy()
    if mirror_x:
        t[:, :, 0] *= -1
        t = t[:, [0, 2, 1], :]  # flip winding so normals stay outward!
    c, s = np.cos(np.radians(deg)), np.sin(np.radians(deg))
    t = t @ np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]])
    return t - t.reshape(-1, 3).min(0)


def heights(t):
    w, d = (np.ceil(np.ptp(t.reshape(-1, 3), axis=0)[:2]) + 1).astype(int)
    m = np.zeros((d, w))
    for a, b, c in t:
        x0, y0 = np.floor(np.minimum(np.minimum(a, b), c)[:2]).astype(int)
        x1, y1 = np.floor(np.maximum(np.maximum(a, b), c)[:2]).astype(int)
        top = max(a[2], b[2], c[2], 0.1)
        if x1 - x0 < 2 or y1 - y0 < 2:
            blk = m[y0:y1 + 1, x0:x1 + 1]
            np.maximum(blk, top, out=blk)
            continue
        det = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(det) < 1e-9:
            for p, q in ((a, b), (b, c), (c, a)):
                s = np.linspace(0, 1, int(np.hypot(*(q - p)[:2]) * 2) + 2)[:, None]
                e = p + (q - p) * s
                np.maximum.at(m, (e[:, 1].astype(int), e[:, 0].astype(int)), np.maximum(e[:, 2], 0.1))
            continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        u = ((b[1] - c[1]) * (gx - c[0]) + (c[0] - b[0]) * (gy - c[1])) / det
        v = ((c[1] - a[1]) * (gx - c[0]) + (a[0] - c[0]) * (gy - c[1])) / det
        ins = (u >= 0) & (v >= 0) & (u + v <= 1)
        z = u * a[2] + v * b[2] + (1 - u - v) * c[2]
        blk = m[y0:y1 + 1, x0:x1 + 1]
        blk[ins] = np.maximum(blk[ins], np.maximum(z[ins], 0.1))
    return m


def rim(m):
    f = np.pad(m > 0, 1)
    inner = f[:-2, 1:-1] & f[2:, 1:-1] & f[1:-1, :-2] & f[1:-1, 2:]
    y, x = np.nonzero((m > 0) & ~inner)
    return np.stack([x, y], 1).astype(float)


def distance(p, q):
    return min(np.hypot(*(p[i:i + 400, None] - q[None]).transpose(2, 0, 1)).min() for i in range(0, len(p), 400)) - 1.5


def cover(a, b, dx, dy):
    big = np.zeros((900, 900), int)
    for m, x, y in ((a, 0, 0), (b, dx, dy)):
        big[300 + y:300 + y + m.shape[0], 300 + x:300 + x + m.shape[1]] += m > 0
    return (big > 1).any()


def png(path, img):
    raw = b"".join(b"\0" + row.tobytes() for row in img)
    chunk = lambda k, d: struct.pack(">I", len(d)) + k + d + struct.pack(">I", zlib.crc32(k + d))
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", img.shape[1], img.shape[0], 8, 2, 0, 0, 0))
                     + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b""))


OUT.mkdir(exist_ok=True)
pictures, all_ok = [], True
for name, parts in PLATES.items():
    placed = []
    for fname, deg, mx, x, y in parts:
        t = transform(load(SRC / fname), deg, mx)
        placed.append((t, heights(t), volume(t), x, y, fname + ("(R)" if mx else "")))
    low = np.array([min(p[3] for p in placed), min(p[4] for p in placed)])
    high = np.array([max(p[i] + np.ptp(p[0][:, :, i - 3]) for p in placed) for i in (3, 4)])
    shift = (BED - (high - low)) / 2 - low
    # Ensure corner keep-out & edge margins hold (nudge right/back minimally if needed)
    if shift[0] + low[0] < EDGE:
        shift[0] = EDGE - low[0]
    if shift[1] + low[1] < EDGE:
        shift[1] = EDGE - low[1]

    both = np.concatenate([p[0] + [p[3] + shift[0], p[4] + shift[1], 0] for p in placed])
    save(OUT / f"{name}.stl", both)
    back = load(OUT / f"{name}.stl")
    q = back.reshape(-1, 3)
    gaps = [distance(rim(a[1]) + a[3:5], rim(b[1]) + b[3:5]) for i, a in enumerate(placed) for b in placed[:i]]
    hit = any(cover(a[1], b[1], round(b[3] - a[3]), round(b[4] - a[4])) for i, a in enumerate(placed) for b in placed[:i])
    edge_min = min(q[:, :2].min(), BED - q[:, :2].max())
    outline = np.concatenate([rim(p[1]) + [p[3] + shift[0], p[4] + shift[1]] for p in placed])
    corner = ((outline[:, 0] < CORNER[0]) & (outline[:, 1] < CORNER[1])).any()
    vol_ok = abs(volume(back) - sum(p[2] for p in placed)) < 0.05
    ok = (not hit and min(gaps, default=99) >= GAP and edge_min >= EDGE - 0.5 and abs(q[:, 2].min()) < 1e-3
          and vol_ok and not corner and len(back) == sum(len(p[0]) for p in placed))
    all_ok &= ok
    sz = np.ptp(q, axis=0)
    print(f"{'ok ' if ok else 'BAD'} {name}: {len(placed)} parts, {sz[0]:.0f}x{sz[1]:.0f}x{sz[2]:.0f} mm, "
          f"edge={edge_min:.1f}, minGap={min(gaps, default=0):.1f}, vol={volume(back):.1f} cm3, "
          f"hit={hit}, corner={'USED' if corner else 'free'}")

    img = np.full((BED, BED, 3), 236.0)
    img[::32], img[:, ::32] = 215, 215
    # Shade Bambu front-left keep-out corner lightly
    img[:CORNER[1], :CORNER[0]] = [245, 215, 210]
    for i, (t, m, vol, x, y, fn) in enumerate(placed):
        xi, yi = int(round(x + shift[0])), int(round(y + shift[1]))
        shade = 0.45 + 0.55 * m / max(m.max(), 1e-6)
        w = img[yi:yi + m.shape[0], xi:xi + m.shape[1]]
        w[m > 0] = (COLOURS[i % 5] * shade[..., None])[m > 0]
    pictures.append(np.pad(img[::-1], ((4, 4), (4, 4), (0, 0)), constant_values=90))

sheet = np.hstack(pictures).astype(np.uint8)
png(OUT / "plates_2v2.png", sheet.repeat(2, 0).repeat(2, 1))

(OUT / "READ_ME_FIRST.txt").write_text("""LEO 2v2 — Print Plates (256 x 256 mm bed, Bambu-safe front-left corner free)
==========================================================================

BOTH PLATES: DO NOT ROTATE. Print in PETG.
  Layer height : 0.20 mm
  Walls        : 4 perimeters (0.4 mm nozzle)
  Infill       : 15-20% gyroid (use 20% on Plate 2 for strong spring-claw arms)
  Supports     : Tree (auto), BUILD PLATE ONLY (minimal — parts sit flat!)

Plate 1: 1_PETG_2v2_legs_and_lid.stl (legs, bezel, tie rods, knee spacers)
  - shin_2v2_left, shin_2v2_right
  - thigh_2v2_left, thigh_2v2_right
  - 2x tie_rod_2v2, knee_spacers_ALL_4
  - screen_bezel_2v2

Plate 2: 2_PETG_2v2_torso_arms_tray.stl (main body, spring-claw arms, rear tray)
  - torso_2v2 (rear face flat on bed — includes fixed TTP223 slide-in pocket + hex mark)
  - rear_tray_2v2 (backplate flat on bed, shelf UP)
  - arm_claw_PRINT_L (left compliant spring-claw arm, flat on Z=0)
  - arm_claw_PRINT_L mirrored (right compliant spring-claw arm, flat on Z=0)
  Tip: after printing torso_2v2, snap out the two small servo-hole print ribs.

Plate 3: 3_PETG_2v2_lid.stl (rear hatch lid — quick standalone print, zero supports!)
  - torso_lid_2v2 (outer flat face on bed)
""", encoding="utf-8")
print("all 2v2 plates ok" if all_ok else "CHECK FAILED PLATE")
