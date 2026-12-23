"""Makes print files that already hold both copies of a part: python tools/make_pairs.py"""
import re
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
GAP = 8                                     # mm between the two copies
PAIRS = [("stl_v6/get_up_skid_PRINT_2.stl", "stl_v6/get_up_skids_BOTH.stl"),
         ("stl/tie_rod.stl", "stl_v6/tie_rods_BOTH.stl"),
         ("stl_v6/head_screen_bar_PRINT_2.stl", "stl_v6/head_screen_bars_BOTH.stl")]
RECORD = np.dtype([("n", "<f4", 3), ("v", "<f4", (3, 3)), ("a", "<u2")])


def load(path):
    raw = path.read_bytes()
    count = int.from_bytes(raw[80:84], "little")
    if len(raw) == 84 + 50 * count:
        return np.frombuffer(raw, RECORD, count, 84)["v"].astype(float)
    numbers = re.findall(rb"vertex\s+(\S+)\s+(\S+)\s+(\S+)", raw)
    return np.array(numbers, dtype=float).reshape(-1, 3, 3)


def save(path, tri):
    out = np.zeros(len(tri), RECORD)
    n = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    out["n"] = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    out["v"] = tri
    path.write_bytes(b"LEO, two copies".ljust(80) + len(tri).to_bytes(4, "little") + out.tobytes())


def volume(tri):
    return np.einsum("ij,ij->i", tri[:, 0], np.cross(tri[:, 1], tri[:, 2])).sum() / 6000


def odd_edges(tri):                          # 0 = closed: every edge belongs to two triangles
    _, ids = np.unique(np.round(tri.reshape(-1, 3), 4), axis=0, return_inverse=True)
    t = ids.reshape(-1, 3)
    edges = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), axis=1)
    return int((np.unique(edges, axis=0, return_counts=True)[1] % 2).sum())


def straighten(tri):                         # turn flat on the bed until the part needs the least room
    def turned(deg):
        c, s = np.cos(np.radians(deg)), np.sin(np.radians(deg))
        return tri @ np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]])
    def room(deg):
        return np.prod(np.ptp(turned(deg).reshape(-1, 3), axis=0)[:2])
    best = min(range(0, 180), key=room)
    return tri if room(best) > 0.98 * room(0) else turned(best)


for source, target in PAIRS:
    one = straighten(load(ROOT / source))
    low, high = one.reshape(-1, 3).min(0), one.reshape(-1, 3).max(0)
    one = one - [low[0], low[1], low[2]]     # on the bed, starting at 0
    size = high - low
    axis = int(np.argmin(size[:2]))          # side by side along the short side
    move = np.zeros(3)
    move[axis] = size[axis] + GAP
    both = np.concatenate([one, one + move])
    save(ROOT / target, both)
    back = load(ROOT / target)
    box = np.ptp(back.reshape(-1, 3), axis=0)
    ok = abs(volume(back) - 2 * volume(one)) < 0.01 and odd_edges(back) == 0 and max(box[:2]) < 250
    print(f"{'ok ' if ok else 'BAD'} {target}: {box[0]:.1f} x {box[1]:.1f} x {box[2]:.1f} mm, "
          f"one {volume(one):.2f} cm3, both {volume(back):.2f} cm3, odd edges {odd_edges(back)}")
