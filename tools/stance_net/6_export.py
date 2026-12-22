"""Step 6: writes the trained stance network as firmware/base_esp32_balance/stance_net.h. Run: python 6_export.py"""
import json, pathlib
import numpy as np

HERE = pathlib.Path(__file__).resolve().parent
n = json.loads((HERE.parent / "viewer_3d" / "robot_data.json").read_text())["stance"]
W, B = [np.array(w) for w in n["weights"]], [np.array(b) for b in n["biases"]]
off, sc, osc = np.array(n["offset"]), np.array(n["scale"]), np.array(n["out"]["scale"])


def net(x):
    y = (x - off) / sc
    for k in range(3):
        y = y @ W[k] + B[k]
        y = np.tanh(y) if k < 2 else y
    return y * osc


num = lambda v: f"{float(v):.6g}" + ("f" if any(c in f"{float(v):.6g}" for c in ".e") else ".0f")
arr = lambda a: "{" + ", ".join(arr(x) if np.ndim(x) else num(x) for x in a) + "}"
rng = np.random.default_rng(1); T = off + sc * rng.uniform(-1, 1, (4, 9)); T[:, 6] = abs(T[:, 6])
text = f'''// Smart stance network (9 inputs, 24, 24, 5 outputs). Made by tools/stance_net/6_export.py, do not edit by hand.
// Trained in simulation only. Call stanceFeel() in every 2 ms balance step and stanceThink() ten times a second.
#pragma once
#include <math.h>

struct StanceAnswer {{ float slopeDeg, cargoGrams, trimPercent, safeSpeed, crouchDeg; }};
struct StanceSense {{ float v[7] = {{0, 0, 0, 0, 0, 0, 0}}; }};

static const float ST_OFF[9] = {arr(off)}, ST_SCALE[9] = {arr(sc)}, ST_OUT[5] = {arr(osc)};
static const float ST_W0[9][24] = {arr(W[0])};
static const float ST_B0[24] = {arr(B[0])};
static const float ST_W1[24][24] = {arr(W[1])};
static const float ST_B1[24] = {arr(B[1])};
static const float ST_W2[24][5] = {arr(W[2])};
static const float ST_B2[5] = {arr(B[2])};

static inline void stanceRaw(const float *in, float *out) {{
  float a[24], b[24];
  for (int c = 0; c < 24; c++) {{ float t = ST_B0[c]; for (int r = 0; r < 9; r++) t += (in[r] - ST_OFF[r]) / ST_SCALE[r] * ST_W0[r][c]; a[c] = tanhf(t); }}
  for (int c = 0; c < 24; c++) {{ float t = ST_B1[c]; for (int r = 0; r < 24; r++) t += a[r] * ST_W1[r][c]; b[c] = tanhf(t); }}
  for (int c = 0; c < 5; c++) {{ float t = ST_B2[c]; for (int r = 0; r < 24; r++) t += b[r] * ST_W2[r][c]; out[c] = t * ST_OUT[c]; }}
}}

// effortPercent: last motor command minus the part that only overcomes the motor's speed (back-EMF), -100..100
// tiltDeg: IMU pitch minus the balance angle of the EMPTY robot at this crouch (balanceAngleOffsetDeg(crouch, 0))
// speed: m/s over the floor, rateDegS: IMU pitch rate, dt: seconds
static inline void stanceFeel(StanceSense &s, float effortPercent, float tiltDeg, float speed, float rateDegS, float dt) {{
  const float a = 1.0f - expf(-dt / 0.15f), b = 1.0f - expf(-dt / 0.6f), x[3] = {{effortPercent, tiltDeg, speed}};
  for (int i = 0; i < 3; i++) {{ s.v[i] += a * (x[i] - s.v[i]); s.v[i + 3] += b * (x[i] - s.v[i + 3]); }}
  s.v[6] += b * (fabsf(rateDegS) - s.v[6]);
}}

// speedSet: the speed the balance controller is following now, m/s
// Use the answer like this: theta_ref += balanceAngleOffsetDeg(crouch, cargoGrams); motor command += trimPercent (change it by at most 60 %/s);
// limit the asked speed to +-safeSpeed.
static inline StanceAnswer stanceThink(const StanceSense &s, float crouchDeg, float speedSet) {{
  float in[9], y[5]; for (int i = 0; i < 7; i++) in[i] = s.v[i]; in[7] = crouchDeg; in[8] = speedSet; stanceRaw(in, y);
  auto lim = [](float v, float lo, float hi) {{ return v < lo ? lo : v > hi ? hi : v; }};
  return {{y[0], lim(y[1], 0, 1.2f) * 350.0f, lim(y[2], -60, 60), lim(y[3], 0.1f, 0.45f), lim(36 + y[4], 36, 70)}};
}}

// self-test: true if this build gives the same answers as the training computer
static inline bool stanceSelfTest() {{
  static const float X[4][9] = {arr(T)};
  static const float Y[4][5] = {arr([net(t) for t in T])};
  for (int k = 0; k < 4; k++) {{ float y[5]; stanceRaw(X[k], y); for (int i = 0; i < 5; i++) if (fabsf(y[i] - Y[k][i]) > 0.002f * ST_OUT[i] + 0.001f) return false; }}
  return true;
}}
'''
f = HERE.parents[1] / "firmware" / "base_esp32_balance" / "stance_net.h"
f.write_text(text, encoding="utf-8", newline="\n"); print(f, f.stat().st_size, "bytes,", sum(w.size for w in W + B), "weights")
(HERE / "README.md").write_text('''# Smart stance network

A small second network on top of the balance network. From the robot's own sensors it works out the slope and the load,
then gives the extra motor command, the safe speed and the crouch. It runs ten times a second.

1. `node 1_find_best.js 0 2` and `node 1_find_best.js 1 2`: every slope, load, speed and crouch, how hard a push it survives.
2. `node 2_make_drives.js 0 11 260`, `1 12 260`, then after a first training `2 31 200 closed`, `3 32 200 closed`: random drives.
3. `python 3_train.py`: trains and saves into `tools/viewer_3d/robot_data.json`.
4. `node 4_compare.js`: against fixed settings. 5. `node 5_terrains.js`: every terrain, dance, getting up.
6. `python 6_export.py`: writes `firmware/base_esp32_balance/stance_net.h`. Then run `tools/viewer_3d/build_viewer.py`.

Findings: standing tall (36 deg) is the steadiest crouch on every slope from -15 to 15 deg. Safe speed (survives a 0.4 N s push):
0.45 m/s on the flat and downhill, 0.30 / 0.40 at 10 deg uphill, 0.22 / 0.30 at 15 deg uphill (empty / 350 g).
Everything is simulation; train again after weighing the robot and measuring the motors.
''', encoding="utf-8")
