"""Step 3: trains the stance network (9 inputs, 24, 24, 5 outputs) on drives_*.bin and puts it into tools/viewer_3d/robot_data.json.
Run: python 3_train.py            Needs numpy."""
import json, pathlib, sys, time
import numpy as np

HERE = pathlib.Path(__file__).resolve().parent
DATA = HERE.parent / "viewer_3d" / "robot_data.json"
INPUTS = ["effort", "tilt", "speed", "effort_slow", "tilt_slow", "speed_slow", "shaking", "crouch", "speed_set"]
OFFSET = np.array([0, 0, 0, 0, 0, 0, 5, 50, 0.0]); SCALE = np.array([20, 4, .4, 20, 4, .4, 10, 15, .4])
OUT = ["slope", "cargo", "trim", "speed", "crouch"]; OSCALE = np.array([10, .5, 40, .2, 10])     # answer = output * scale
WEIGHT = np.array([1.5, 1, 1.5, 3, .3])

files = sorted(HERE.glob("drives_*.bin"))
rows = [np.fromfile(f, np.float32).reshape(-1, 14).astype(float) for f in files]
test = np.concatenate([r[-len(r) // 10:] for r in rows]); train = np.concatenate([r[:-len(r) // 10] for r in rows])   # whole drives held back
split = lambda d: ((d[:, :9] - OFFSET) / SCALE, d[:, 9:] / OSCALE)
X, Y = split(train); Xt, Yt = split(test)
rng = np.random.default_rng(3); sizes = [9, 24, 24, 5]
P = [rng.normal(0, 1 / np.sqrt(a), (a, b)) for a, b in zip(sizes, sizes[1:])] + [np.zeros(b) for b in sizes[1:]]
M, V = [np.zeros_like(p) for p in P], [np.zeros_like(p) for p in P]


def forward(x):
    a = np.tanh(x @ P[0] + P[3]); b = np.tanh(a @ P[1] + P[4]); return a, b, b @ P[2] + P[5]


STEPS, t0 = 16000, time.time()
for k in range(1, STEPS + 1):
    i = rng.integers(0, len(X), 512); x = X[i]; a, b, y = forward(x)
    e = y - Y[i]; g = WEIGHT * e / np.sqrt(1 + (e / .6) ** 2) / len(i)                         # robust: slope edges are ambiguous
    gb = (g @ P[2].T) * (1 - b * b); ga = (gb @ P[1].T) * (1 - a * a)
    G = [x.T @ ga, a.T @ gb, b.T @ g, ga.sum(0), gb.sum(0), g.sum(0)]; lr = .004 * .5 * (1 + np.cos(np.pi * k / STEPS)) + 2e-5
    for q in range(6):
        M[q] += .1 * (G[q] - M[q]); V[q] += .001 * (G[q] ** 2 - V[q])
        P[q] -= lr * (M[q] / (1 - .9 ** k)) / (np.sqrt(V[q] / (1 - .999 ** k)) + 1e-8)
err = np.abs(forward(Xt)[2] - Yt) * OSCALE
print(f"{len(X)} training rows, {len(Xt)} test rows from other drives, {time.time() - t0:.0f} s")
for n, u, j in (("slope", "deg", 0), ("load", "x 350 g", 1), ("trim", "% power", 2), ("safe speed", "m/s", 3)):
    print(f"  {n:10s} typical error {np.median(err[:, j]):.3f}, 90 % within {np.quantile(err[:, j], .9):.3f} {u}   (guessing the average: {np.median(np.abs(Yt[:, j] - np.median(Y[:, j]))) * OSCALE[j]:.3f})")
d = json.loads(DATA.read_text())
d["stance"] = dict(inputs=INPUTS, offset=OFFSET.tolist(), scale=SCALE.tolist(), out=dict(names=OUT, scale=OSCALE.tolist()),
                   weights=[p.round(6).tolist() for p in P[:3]], biases=[p.round(6).tolist() for p in P[3:]])
DATA.write_text(json.dumps(d))
