"""Arranges all parts into build plates for a 256 x 256 mm bed: python tools/make_plates.py
Writes print_plates/*.stl, and one picture of all plates (seen from above) in print_plates/plates.png.
Parts are only turned flat on the bed and moved, never tipped over: the STLs already lie the right way."""
import re, struct, zlib
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "print_plates"
BED, EDGE, GAP = 256, 5, 4.5                  # mm: bed, least room to the edge, least room between parts
V7, V6, V4 = "stl_v7/", "stl_v6/", "stl/"
# plate: list of (file, turn in degrees, left x, front y); "flat 90" = first turned to the least room, then 90. Then the whole plate is centred on the bed.
PLATES = {
    "1_PETG_legs_and_lid": [
        (V4 + "shin_motor_mount_right.stl", 180, 0, 0), (V7 + "torso_lid_v7.stl", 180, 0, 61),
        (V4 + "shin_motor_mount_left.stl", 270, 155, 0), (V4 + "thigh_link_left.stl", 0, 0, 174),
        (V4 + "thigh_link_right.stl", 90, 199, 39), (V4 + "tie_rod.stl", 0, 0, 216), (V4 + "tie_rod.stl", 270, 136, 45),
        (V6 + "clip_test.stl", 270, 216, 0), (V6 + "knee_spacers_ALL_4.stl", 270, 160, 153)],
    "2_PETG_torso_and_skids": [
        (V7 + "torso_v7.stl", 0, 0, 0), (V6 + "get_up_skid_PRINT_2.stl", "flat 90", 117, 0),
        (V6 + "get_up_skid_PRINT_2.stl", "flat 180", 20, 169)],
    "3_PLA_head_front_and_tray": [(V6 + "head_front_v2_touch_sensor.stl", 90, 0, 0), (V4 + "rear_tray.stl", 0, 137, 12)],
    "4_PLA_head_back_and_bars": [(V6 + "head_back_cover_v2.stl", 0, 0, 0), (V6 + "head_screen_bar_PRINT_2.stl", 90, 141, 20),
                                 (V6 + "head_screen_bar_PRINT_2.stl", 90, 169, 20)],
}
TURN_ROUND = {"1_PETG_legs_and_lid"}      # whole plate turned by 180 degrees
CORNER = 18, 28                             # mm: Bambu P1 and X1 cannot print in this front left corner
RECORD = np.dtype([("n", "<f4", 3), ("v", "<f4", (3, 3)), ("a", "<u2")])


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
    path.write_bytes(b"LEO build plate".ljust(80) + len(tri).to_bytes(4, "little") + out.tobytes())


def volume(t):
    return np.einsum("ij,ij->i", t[:, 0], np.cross(t[:, 1], t[:, 2])).sum() / 6000


def turn(t, deg):
    c, s = np.cos(np.radians(deg)), np.sin(np.radians(deg))
    t = t @ np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]])
    return t - t.reshape(-1, 3).min(0)


def flat(t):                                # the turn that needs the least room, long side along x
    size = lambda d: np.ptp(turn(t, d).reshape(-1, 3), axis=0)
    best = min(range(180), key=lambda d: np.prod(size(d)[:2]))
    return turn(t, best if size(best)[0] > size(best)[1] else best + 90)


def heights(t):                             # height map from above, 1 mm squares, part starts at 0,0
    w, d = (np.ceil(np.ptp(t.reshape(-1, 3), axis=0)[:2]) + 1).astype(int)
    m = np.zeros((d, w))
    for a, b, c in t:
        x0, y0 = np.floor(np.minimum(np.minimum(a, b), c)[:2]).astype(int)
        x1, y1 = np.floor(np.maximum(np.maximum(a, b), c)[:2]).astype(int)
        top = max(a[2], b[2], c[2], 0.1)
        if x1 - x0 < 2 or y1 - y0 < 2:
            block = m[y0:y1 + 1, x0:x1 + 1]
            np.maximum(block, top, out=block)
            continue
        det = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(det) < 1e-9:                 # upright wall: walk along its edges
            for p, q in ((a, b), (b, c), (c, a)):
                s = np.linspace(0, 1, int(np.hypot(*(q - p)[:2]) * 2) + 2)[:, None]
                e = p + (q - p) * s
                np.maximum.at(m, (e[:, 1].astype(int), e[:, 0].astype(int)), np.maximum(e[:, 2], 0.1))
            continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5)
        u = ((b[1] - c[1]) * (gx - c[0]) + (c[0] - b[0]) * (gy - c[1])) / det
        v = ((c[1] - a[1]) * (gx - c[0]) + (a[0] - c[0]) * (gy - c[1])) / det
        inside = (u >= 0) & (v >= 0) & (u + v <= 1)
        z = u * a[2] + v * b[2] + (1 - u - v) * c[2]
        block = m[y0:y1 + 1, x0:x1 + 1]
        block[inside] = np.maximum(block[inside], np.maximum(z[inside], 0.1))
    return m


def rim(m):                                 # squares on the outline
    f = np.pad(m > 0, 1)
    inner = f[:-2, 1:-1] & f[2:, 1:-1] & f[1:-1, :-2] & f[1:-1, 2:]
    y, x = np.nonzero((m > 0) & ~inner)
    return np.stack([x, y], 1).astype(float)


def distance(p, q):                         # least room between two outlines, mm (on the safe side)
    return min(np.hypot(*(p[i:i + 400, None] - q[None]).transpose(2, 0, 1)).min() for i in range(0, len(p), 400)) - 1.5


def cover(a, b, dx, dy):                    # do two height maps share a square?
    big = np.zeros((900, 900), int)
    for m, x, y in ((a, 0, 0), (b, dx, dy)):
        big[300 + y:300 + y + m.shape[0], 300 + x:300 + x + m.shape[1]] += m > 0
    return (big > 1).any()


def png(path, img):
    raw = b"".join(b"\0" + row.tobytes() for row in img)
    part = lambda k, d: struct.pack(">I", len(d)) + k + d + struct.pack(">I", zlib.crc32(k + d))
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + part(b"IHDR", struct.pack(">IIBBBBB", img.shape[1], img.shape[0], 8, 2, 0, 0, 0))
                     + part(b"IDAT", zlib.compress(raw, 9)) + part(b"IEND", b""))


COLOURS = np.array([[70, 130, 220], [240, 150, 50], [80, 180, 110], [200, 90, 160], [150, 130, 220]], float)
OUT.mkdir(exist_ok=True)
cache, pictures, all_ok = {}, [], True
for name, parts in PLATES.items():
    placed = []
    for file, deg, x, y in parts:
        half = name in TURN_ROUND
        if half:
            deg += 180
        if (file, deg) not in cache:
            t = load(ROOT / file)
            t = turn(flat(t), int(deg[5:])) if isinstance(deg, str) else turn(t, deg)
            cache[file, deg] = t, heights(t), volume(t)
        t, m, vol = cache[file, deg]
        if half:
            x, y = -(x + np.ptp(t[:, :, 0])), -(y + np.ptp(t[:, :, 1]))
        placed.append((t, m, vol, x, y, file))
    low = np.array([min(p[3] for p in placed), min(p[4] for p in placed)])
    high = np.array([max(p[i] + np.ptp(p[0][:, :, i - 3]) for p in placed) for i in (3, 4)])
    shift = (BED - (high - low)) / 2 - low
    both = np.concatenate([p[0] + [p[3] + shift[0], p[4] + shift[1], 0] for p in placed])
    save(OUT / f"{name}.stl", both)
    back = load(OUT / f"{name}.stl")
    q = back.reshape(-1, 3)
    gaps = [distance(rim(a[1]) + a[3:5], rim(b[1]) + b[3:5]) for i, a in enumerate(placed) for b in placed[:i]]
    hit = any(cover(a[1], b[1], round(b[3] - a[3]), round(b[4] - a[4])) for i, a in enumerate(placed) for b in placed[:i])
    edge = min(q[:, :2].min(), BED - q[:, :2].max())
    ok = (not hit and min(gaps, default=99) >= GAP and edge >= EDGE and abs(q[:, 2].min()) < 1e-3
          and abs(volume(back) - sum(p[2] for p in placed)) < 0.05 and len(back) == sum(len(p[0]) for p in placed))
    outline = np.concatenate([rim(p[1]) + [p[3] + shift[0], p[4] + shift[1]] for p in placed])
    corner = ((outline[:, 0] < CORNER[0]) & (outline[:, 1] < CORNER[1])).any()
    ok = ok and not corner
    all_ok &= ok
    size = np.ptp(q, axis=0)
    print(f"{'ok ' if ok else 'BAD'} {name}: {len(placed)} parts, {size[0]:.0f} x {size[1]:.0f} x {size[2]:.0f} mm, "
          f"edge {edge:.1f}, least gap {min(gaps, default=0):.1f}, {volume(back):.1f} cm3, front left corner {'USED' if corner else 'free'}")
    img = np.full((BED, BED, 3), 236.)
    img[::32], img[:, ::32] = 215, 215
    for i, (t, m, vol, x, y, file) in enumerate(placed):
        x, y = int(round(x + shift[0])), int(round(y + shift[1]))
        shade = 0.45 + 0.55 * m / m.max()
        w = img[y:y + m.shape[0], x:x + m.shape[1]]
        w[m > 0] = (COLOURS[i % 5] * shade[..., None])[m > 0]
    pictures.append(np.pad(img[::-1], ((4, 4), (4, 4), (0, 0)), constant_values=90))
sheet = np.vstack([np.hstack(pictures[:2]), np.hstack(pictures[2:])]).astype(np.uint8)
png(OUT / "plates.png", sheet.repeat(2, 0).repeat(2, 1))
print("all plates ok" if all_ok else "SOMETHING IS WRONG")
