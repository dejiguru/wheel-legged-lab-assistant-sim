"""Builds a self-contained HTML dashboard that visualises how the neural network was trained for the
wheel-legged lab assistant (JGB37-520 56:1 motors, 67 mm wheels, 2.40 kg loaded robot).

    python tools/balancer_model/visualize_training.py
    python tools/balancer_model/visualize_training.py --log training_log.txt
    python tools/balancer_model/visualize_training.py --history weights/wheel_legged_520_history.json

The page has three interactive parts, all computed from the real trained weights:
  1. Training playback: error of every seed against the training step, with play / pause / scrub.
  2. What the network learned: live Teacher vs Network vs Error heat map over any two features,
     with sliders for the other three and the local gains (slopes) next to the LQR's gains.
  3. Closed loop: a test push and a 0.40 m/s drive simulated with tools/robot_model.py, LQR against
     the neural network, with an animated robot.

Nothing is fetched from the internet: the HTML file can be opened straight from disk.
Needs numpy and the files next to this script (robot_model.py, nn_train.py).
"""

import argparse
import json
import math
import pathlib
import re
import statistics
import sys
from dataclasses import replace

import numpy as np

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import nn_train as nt  # noqa: E402
import robot_model as rm  # noqa: E402

DEFAULT_WEIGHTS = HERE / "weights" / "wheel_legged_520_v2.json"
DEFAULT_OUT = HERE.parent.parent / "docs" / "nn_training_visualization.html"


# --- Training log ---

def parse_log(path):
    """Reads the lines that nn_train.py train prints. Returns {seed: {...}} with coarse points."""
    text = pathlib.Path(path).read_text(encoding="utf-8", errors="ignore")
    seeds = {}
    for m in re.finditer(r"seed\s+(\d+)\s+step\s+(\d+)\s+of\s+(\d+)\s+error\s+([0-9.]+)\s*% of command", text):
        seed, step, total, err = int(m.group(1)), int(m.group(2)), int(m.group(3)), float(m.group(4))
        s = seeds.setdefault(str(seed), {"points": [], "score": None, "seconds": None, "kept": False,
                                          "total_steps": total})
        s["points"].append([step, err, None])
    for m in re.finditer(r"seed\s+(\d+)\s+\((\d+)\s+s\):\s*score\s+([0-9.]+)\s+of the bounds", text):
        s = seeds.setdefault(m.group(1), {"points": [], "score": None, "seconds": None, "kept": False})
        s["seconds"], s["score"] = float(m.group(2)), float(m.group(3))
    m = re.search(r"kept seed\s+(\d+)", text)
    if m and m.group(1) in seeds:
        seeds[m.group(1)]["kept"] = True
    return seeds


def load_history(path):
    data = json.loads(pathlib.Path(path).read_text(encoding="utf-8"))
    seeds = {}
    for seed, s in data.get("seeds", {}).items():
        pts = [[p["step"], p["error"], p.get("lr")] for p in s.get("points", [])]
        seeds[str(seed)] = {"points": pts, "score": s.get("score"), "seconds": s.get("seconds"),
                            "kept": bool(s.get("kept"))}
    return seeds


# --- Simulations ---

def rows_to_arrays(rows, fields, every):
    out = {}
    for f in fields:
        out[f] = [round(float(getattr(r, f)), 4) for r in rows[::every]]
    return out


def longest_on_limit(rows, u_max, dt):
    best = run = 0
    for r in rows:
        run = run + 1 if abs(r.u) >= u_max - 0.5 else 0
        best = max(best, run)
    return best * dt


def simulate_push(params, net32):
    robot = replace(rm.Robot(), free_play_deg=2.5)
    model = rm.Model(robot)
    kick_at = round(3.0 / robot.dt)
    steps = kick_at + round(6.0 / robot.dt)
    kick_steps = rm.push_steps(params["kick_ms"])
    out, metrics = {}, {}
    for name, ctrl in (("lqr", rm.Lqr(params, robot)), ("nn", nt.NetworkLqr(params, robot, net32.forward))):
        state = list(model.state(0.0, 0.0, 0.0, -1.0))
        rows = rm.simulate(model, ctrl, state, steps, kick_at, params["kick_u"], kick_steps, robot.v_bat,
                           rm.SensorNoise(*nt.NOISE, seed=3))
        rest = statistics.mean(r.theta for r in rows[kick_at - round(2.0 / robot.dt):kick_at])
        m = rm.push_metrics(rows, kick_at, rest, robot.dt)
        out[name] = rows_to_arrays(rows, ("theta", "u", "v", "x"), every=2)
        out[name]["t"] = [round(k * robot.dt, 4) for k in range(0, steps, 2)]
        metrics[name] = {"dip": round(m.depth, 3), "overshoot": round(m.overshoot, 3),
                         "back_s": None if m.return_s is None else round(m.return_s, 3),
                         "peak_u": round(m.peak_u, 1), "x_end_cm": round(m.x_end * 100, 2),
                         "limit_s": round(longest_on_limit(rows, params["u_max"], robot.dt), 3)}
    return {"lqr": out["lqr"], "nn": out["nn"], "metrics": metrics,
            "kick_at": 3.0, "kick_ms": params["kick_ms"], "kick_u": params["kick_u"],
            "duration": round(steps * robot.dt, 3)}


def simulate_drive(params, net32, speed=0.40):
    robot = replace(rm.Robot(), free_play_deg=2.5)
    model = rm.Model(robot)
    plan = ((1.5, 0.0), (4.0, speed), (2.5, 0.0))
    total = sum(p[0] for p in plan)
    steps = round(total / robot.dt)
    out, metrics = {}, {}
    for name, ctrl in (("lqr", rm.Lqr(params, robot)), ("nn", nt.NetworkLqr(params, robot, net32.forward))):
        state = list(model.state(0.0, 0.0, 0.0, -1.0))
        rows = rm.simulate_drive(model, ctrl, state, plan, 11.3, rm.SensorNoise(*nt.NOISE, seed=11))
        m = rm.drive_metrics(rows, 1.5, 5.5, speed, robot.dt)
        out[name] = rows_to_arrays(rows, ("theta", "u", "v", "x", "v_set"), every=4)
        out[name]["t"] = [round(k * robot.dt, 4) for k in range(0, steps, 4)]
        metrics[name] = {"steady_cms": round(m["steady"] * 100, 2), "u": round(m["u"], 1),
                         "reached_s": None if m["reached"] is None else round(m["reached"], 2),
                         "peak_u": round(m["peak"], 1),
                         "stop_s": None if m["stop_s"] is None else round(m["stop_s"], 2),
                         "stop_cm": None if m["stop_m"] is None else round(m["stop_m"] * 100, 1)}
    return {"lqr": out["lqr"], "nn": out["nn"], "metrics": metrics, "plan": plan, "v_asked": speed,
            "duration": round(total, 3)}


# --- Data for the page ---

def build_data(args):
    net = nt.Net.load(args.weights)
    net32 = net.as_float32()
    params = dict(rm.PARAMS, **net.teacher)
    teacher = nt.Teacher(params)
    robot = rm.Robot()

    seeds = {}
    source = None
    if args.history and pathlib.Path(args.history).is_file():
        seeds = load_history(args.history)
        source = pathlib.Path(args.history).name
    elif args.log and pathlib.Path(args.log).is_file():
        seeds = parse_log(args.log)
        source = pathlib.Path(args.log).name
    if seeds:
        kept = [s for s, v in seeds.items() if v.get("kept")]
        if not kept and net.meta.get("seed") is not None:
            k = str(net.meta["seed"])
            if k in seeds:
                seeds[k]["kept"] = True

    rng = np.random.default_rng(12345)
    F = nt.select_box(rng, 200000, None, 90.0, teacher)
    err = net32.forward(F) - teacher.static_law(F)
    stats = {"n": int(len(F)), "max_abs": round(float(np.abs(err).max()), 3),
             "rms": round(float(np.sqrt(np.mean(err ** 2))), 4)}

    push = simulate_push(params, net32)
    drive = simulate_drive(params, net32, 0.40)

    # weights as plain lists
    W = [w.tolist() for w in net.W]
    B = [b.tolist() for b in net.b]

    return {
        "meta": {
            "digest": net.digest(), "id": net.digest()[:8], "sizes": net.sizes, "parameters": net.parameters(),
            "trained": net.meta, "source": source,
            "robot": {"mass": robot.mass, "com_height": robot.com_height, "inertia": robot.inertia,
                      "wheel_radius": robot.wheel_radius, "wheel_mass": robot.wheel_mass,
                      "torque_per_volt": robot.torque_per_volt, "back_emf": robot.back_emf,
                      "counts_per_turn": robot.counts_per_turn, "v_bat": robot.v_bat,
                      "free_play_deg": robot.free_play_deg},
            "teacher": {k: float(teacher.params[k]) for k in nt.TEACHER_KEYS},
            "u_max": float(params["u_max"]),
            "stats": stats,
        },
        "nn": {"scale": nt.SCALE.tolist(), "offset": nt.OFFSET.tolist(), "W": W, "B": B},
        "training": {"seeds": seeds, "steps": int(net.meta.get("steps", 20000)),
                     "batch": int(net.meta.get("batch", 2048)), "lr": float(net.meta.get("lr", 0.003)),
                     "hidden": net.sizes[1:3]},
        "push": push,
        "drive": drive,
    }


HTML = r"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Neural balance training — wheel-legged lab assistant</title>
<style>
  :root {
    --bg:#0b1220; --panel:#111a2e; --panel2:#16233d; --line:#243352; --text:#e6edf7; --muted:#93a4c0;
    --cyan:#38bdf8; --orange:#fb923c; --green:#34d399; --pink:#f472b6; --yellow:#facc15;
  }
  * { box-sizing: border-box; }
  body { margin:0; background:linear-gradient(180deg,#0b1220 0%,#0d1528 100%); color:var(--text);
         font:14px/1.5 "Segoe UI", system-ui, -apple-system, Roboto, Helvetica, Arial, sans-serif; }
  .wrap { max-width:1180px; margin:0 auto; padding:26px 20px 60px; }
  h1 { font-size:26px; margin:0 0 6px; letter-spacing:.2px; }
  h2 { font-size:18px; margin:0 0 4px; }
  .sub { color:var(--muted); margin:0 0 18px; }
  .chips { display:flex; flex-wrap:wrap; gap:8px; margin:12px 0 22px; }
  .chip { background:var(--panel2); border:1px solid var(--line); border-radius:999px; padding:5px 12px; font-size:12.5px; color:#c9d6ea; }
  .chip b { color:#fff; font-weight:600; }
  .panel { background:var(--panel); border:1px solid var(--line); border-radius:14px; padding:18px 18px 16px; margin:0 0 20px;
           box-shadow:0 10px 30px rgba(0,0,0,.25); }
  .panel .hint { color:var(--muted); font-size:12.5px; margin:2px 0 12px; }
  canvas { display:block; width:100%; background:#0c1426; border:1px solid var(--line); border-radius:10px; }
  .row { display:flex; flex-wrap:wrap; align-items:center; gap:10px; margin-top:12px; }
  button { background:var(--panel2); color:var(--text); border:1px solid var(--line); border-radius:8px; padding:7px 13px;
           cursor:pointer; font:inherit; font-size:13px; transition:.15s; }
  button:hover { border-color:#3b82f6; }
  button.primary { background:#1d4ed8; border-color:#2563eb; }
  button.primary:hover { background:#2563eb; }
  button.on { background:#0e7490; border-color:#22d3ee; color:#fff; }
  select, input[type=range] { accent-color:var(--cyan); }
  select { background:var(--panel2); color:var(--text); border:1px solid var(--line); border-radius:8px; padding:6px 8px; font:inherit; font-size:13px; }
  label { color:var(--muted); font-size:13px; }
  .legend { display:flex; flex-wrap:wrap; gap:14px; margin-top:10px; font-size:13px; }
  .legend .item { display:flex; align-items:center; gap:7px; color:#cbd5e1; }
  .dot { width:11px; height:11px; border-radius:50%; display:inline-block; }
  .grow { flex:1 1 220px; }
  .mono { font-family:Consolas, "Cascadia Mono", Menlo, monospace; font-size:12.5px; }
  .explorer { display:grid; grid-template-columns: minmax(0, 1.65fr) minmax(260px, 1fr); gap:16px; align-items:start; }
  @media (max-width: 860px) { .explorer { grid-template-columns: 1fr; } }
  .controls { display:flex; flex-direction:column; gap:12px; }
  .ctrl { background:var(--panel2); border:1px solid var(--line); border-radius:10px; padding:10px 12px; }
  .ctrl .top { display:flex; justify-content:space-between; gap:10px; font-size:12.5px; color:#cbd5e1; margin-bottom:4px; }
  .ctrl input[type=range] { width:100%; }
  .readout { background:var(--panel2); border:1px solid var(--line); border-radius:10px; padding:10px 12px; font-size:13px; color:#cbd5e1; min-height:64px; }
  .readout b { color:#fff; }
  .gains { display:grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap:8px; margin-top:10px; }
  .gain { background:var(--panel2); border:1px solid var(--line); border-radius:10px; padding:9px 11px; }
  .gain .name { color:var(--muted); font-size:11.5px; text-transform:uppercase; letter-spacing:.5px; }
  .gain .val { font-size:15px; font-weight:600; margin-top:2px; }
  .gain .cmp { color:var(--muted); font-size:12px; }
  .good { color:var(--green); } .warn { color:var(--yellow); }
  .simwrap { display:grid; grid-template-columns: minmax(0, 1fr) 260px; gap:16px; align-items:start; }
  @media (max-width: 860px) { .simwrap { grid-template-columns: 1fr; } }
  .side canvas { height:auto; }
  table { width:100%; border-collapse:collapse; margin-top:12px; font-size:13px; }
  th, td { padding:7px 9px; border-bottom:1px solid var(--line); text-align:right; }
  th:first-child, td:first-child { text-align:left; color:var(--muted); }
  th { color:var(--muted); font-weight:500; font-size:12px; }
  td.lqr { color:var(--cyan); } td.nn { color:var(--orange); }
  .tabs { display:flex; gap:8px; margin:4px 0 12px; }
  .foot { color:var(--muted); font-size:12.5px; margin-top:18px; }
  .foot code { background:var(--panel2); border:1px solid var(--line); border-radius:5px; padding:1px 5px; }
  .stat { display:flex; gap:8px; flex-wrap:wrap; margin-top:10px; }
  .stat div { background:var(--panel2); border:1px solid var(--line); border-radius:9px; padding:7px 11px; font-size:12.5px; color:var(--muted); }
  .stat b { color:#fff; font-size:14px; }
</style>
</head>
<body>
<div class="wrap">
  <h1>Neural balance training — visualised</h1>
  <p class="sub">A <span id="netShape">5 → 24 → 24 → 1</span> neural network learns the LQR law that balances the wheel-legged lab assistant
     (JGB37-520 12 V 178 RPM brushed motors, 56:1, 67 mm wheels, 2.40 kg with 0.35 kg cargo).</p>
  <div class="chips" id="chips"></div>

  <div class="panel">
    <h2>1 · Training playback</h2>
    <p class="hint">Each seed starts from random weights and is trained for 20,000 steps of 2,048 random states.
       The curve is the RMS error between the network's command and the LQR teacher's command, in % of battery voltage.
       The network only has to imitate the <i>static law</i>; filters, integral and limits stay ordinary code.</p>
    <canvas id="trainCanvas" style="height:360px"></canvas>
    <div class="row">
      <button class="primary" id="trainPlay">▶ Play</button>
      <button id="trainRestart">↺ Restart</button>
      <span style="width:10px"></span>
      <label>speed</label>
      <button class="spd" data-s="1">1×</button>
      <button class="spd" data-s="2">2×</button>
      <button class="spd" data-s="4">4×</button>
      <span class="grow"></span>
      <span class="mono" id="trainStep">step 0 / 20000</span>
    </div>
    <div class="legend" id="trainLegend"></div>
  </div>

  <div class="panel">
    <h2>2 · What the network learned: LQR teacher vs network</h2>
    <p class="hint">The heat map is computed live in your browser from the trained weights. Pick which two features
       are on the axes and move the sliders for the other three. <b>Teacher</b> is the LQR's weighted sum,
       <b>Network</b> is the neural network, <b>Error</b> is Network − Teacher. Below the plot, the network's local
       slopes (what it acts like as a gain) are compared with the LQR gains.</p>
    <div class="explorer">
      <div>
        <canvas id="mapCanvas" style="height:430px"></canvas>
        <div class="readout" id="mapReadout" style="margin-top:10px">Move the mouse over the heat map to inspect a state.</div>
        <div class="gains" id="gainCards"></div>
      </div>
      <div class="controls">
        <div class="row" style="margin-top:0">
          <button class="mode on" data-m="teacher">Teacher (LQR)</button>
          <button class="mode" data-m="nn">Network</button>
          <button class="mode" data-m="error">Error</button>
        </div>
        <div class="ctrl">
          <div class="top"><span>X axis</span></div>
          <select id="xAxis"></select>
          <div class="top" style="margin-top:10px"><span>Y axis</span></div>
          <select id="yAxis"></select>
        </div>
        <div id="sliceControls" class="controls"></div>
        <div class="readout" id="mapInfo" style="font-size:12.5px"></div>
      </div>
    </div>
  </div>

  <div class="panel">
    <h2>3 · Closed loop in the physics model: LQR vs neural network</h2>
    <p class="hint">Simulated with <span class="mono">tools/robot_model.py</span> using the real robot's mass, centre of mass,
       inertia and motor constants (free play 2.5°, sensor noise and delay included). Same scenario for both controllers.</p>
    <div class="tabs">
      <button class="primary scen on" data-sc="push">Test push: 60 % for 100 ms</button>
      <button class="scen" data-sc="drive">Drive at 0.40 m/s</button>
    </div>
    <div class="simwrap">
      <div>
        <canvas id="simCanvas" style="height:440px"></canvas>
        <div class="row">
          <button class="primary" id="simPlay">▶ Play</button>
          <button id="simRestart">↺ Restart</button>
          <label>speed</label>
          <button class="simspd" data-s="0.5">0.5×</button>
          <button class="simspd on" data-s="1">1×</button>
          <button class="simspd" data-s="2">2×</button>
          <input type="range" id="simScrub" min="0" max="9" step="0.01" value="0" style="flex:1 1 200px">
          <span class="mono" id="simTime">t = 0.00 s</span>
        </div>
        <div class="legend">
          <span class="item"><span class="dot" style="background:var(--cyan)"></span>LQR</span>
          <span class="item"><span class="dot" style="background:var(--orange)"></span>Neural network</span>
          <span class="item" id="simExtraLegend" style="color:var(--muted)"></span>
        </div>
      </div>
      <div class="side">
        <canvas id="robotCanvas" style="height:230px"></canvas>
        <table id="simTable"></table>
      </div>
    </div>
  </div>

  <p class="foot">Generated by <code>tools/balancer_model/visualize_training.py</code> from the real trained weights
    (SHA-256 starts <span class="mono" id="footDigest"></span>). Retrain with
    <code>python nn_train.py train --history weights/history.json --header ../../firmware/base_esp32_balance/nn_weights.h</code>
    and rebuild this page with <code>python visualize_training.py --history weights/history.json</code>.</p>
</div>

<script>
const DATA = __DATA_JSON__;
const C = { cyan:'#38bdf8', orange:'#fb923c', green:'#34d399', pink:'#f472b6', yellow:'#facc15',
            text:'#e6edf7', muted:'#93a4c0', line:'#243352', grid:'#1b2a47', bg:'#0c1426' };
const $ = id => document.getElementById(id);
const clamp = (v,a,b) => Math.max(a, Math.min(b, v));

function setupCanvas(canvas) {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth || 800, h = canvas.clientHeight || 300;
  canvas.width = Math.round(w*dpr); canvas.height = Math.round(h*dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr,0,0,dpr,0,0);
  return { ctx, w, h };
}
function fmt(v, d=2) { return (v>=0?'+':'') + v.toFixed(d); }
function fmtAbs(v, d=2) { return v.toFixed(d); }

/* ---------- chips ---------- */
(function(){
  const r = DATA.meta.robot, m = DATA.meta;
  const chips = [
    ['mass', r.mass.toFixed(2)+' kg (loaded)'],
    ['CG above axle', (r.com_height*1000).toFixed(0)+' mm'],
    ['inertia', r.inertia.toFixed(3)+' kg·m²'],
    ['wheels', (r.wheel_radius*2000).toFixed(0)+' mm'],
    ['motors', '2× JGB37-520 56:1 brushed'],
    ['torque/V', r.torque_per_volt.toFixed(3)+' N·m/V'],
    ['back-EMF', r.back_emf.toFixed(3)+' V/(rad/s)'],
    ['counts/turn', r.counts_per_turn],
    ['network', m.sizes.join('→')+' · '+m.parameters+' weights'],
    ['id', '0x'+m.id],
  ];
  $('chips').innerHTML = chips.map(([a,b]) => `<span class="chip">${a}: <b>${b}</b></span>`).join('');
  $('netShape').textContent = m.sizes.join(' → ');
  $('footDigest').textContent = m.digest.slice(0,16) + '…';
  $('mapInfo').innerHTML = `Worst output error over ${m.stats.n.toLocaleString()} random states:
    <b>${m.stats.max_abs.toFixed(3)} %</b> of command (RMS ${m.stats.rms.toFixed(3)} %).<br>
    Teacher: k_th ${m.teacher.k_th.toFixed(3)}, k_om ${m.teacher.k_om.toFixed(3)} / k_om_lo ${m.teacher.k_om_lo.toFixed(3)},
    k_x ${m.teacher.k_x.toFixed(2)}, k_v ${m.teacher.k_v.toFixed(2)}.`;
})();

/* ---------- neural network in JS ---------- */
const NN = DATA.nn;
function nnForward(f) {
  let h = f.map((v,i) => (v - NN.offset[i]) / NN.scale[i]);
  for (let l=0; l<NN.W.length; l++) {
    const W = NN.W[l], B = NN.B[l];
    const out = new Array(W[0].length).fill(0);
    for (let r=0; r<W.length; r++) {
      const hr = h[r];
      for (let c=0; c<W[0].length; c++) out[c] += hr * W[r][c];
    }
    for (let c=0; c<out.length; c++) out[c] += B[c];
    if (l < NN.W.length-1) for (let c=0; c<out.length; c++) out[c] = Math.tanh(out[c]);
    h = out;
  }
  return h[0] * 100;
}
function teacherLaw(f) {
  const t = DATA.meta.teacher;
  const share = clamp(f[4], 0, 1);
  const kom = t.k_om_lo + (t.k_om - t.k_om_lo) * share;
  return t.k_th*f[0] + kom*f[1] + t.k_x*f[2] + t.k_v*f[3];
}

/* ============================================================
   1. TRAINING PLAYBACK
   ============================================================ */
const train = {
  seeds: Object.keys(DATA.training.seeds).map(Number).sort((a,b)=>a-b).map(s => Object.assign({seed:s}, DATA.training.seeds[String(s)])),
  steps: DATA.training.steps || 20000, cur: 0, playing: false, speed: 1, lastT: 0,
  colors: [C.cyan, C.orange, C.green, C.pink, C.yellow]
};
train.maxErr = Math.max(1, ...train.seeds.flatMap(s => s.points.map(p => p[1])));
train.yMax = Math.pow(10, Math.ceil(Math.log10(train.maxErr * 1.15)));
train.yMin = 0.03;
function trainY(v) { return (Math.log10(clamp(v, train.yMin, train.yMax)) - Math.log10(train.yMin)) / (Math.log10(train.yMax) - Math.log10(train.yMin)); }
function interpErr(points, step) {
  if (!points.length) return null;
  if (step <= points[0][0]) return points[0][1];
  for (let i=1; i<points.length; i++) {
    if (points[i][0] >= step) {
      const a = points[i-1], b = points[i];
      const t = (step - a[0]) / Math.max(1, b[0] - a[0]);
      return Math.pow(10, Math.log10(a[1]) + t * (Math.log10(b[1]) - Math.log10(a[1])));
    }
  }
  return points[points.length-1][1];
}
function drawTraining() {
  const {ctx,w,h} = setupCanvas($('trainCanvas'));
  ctx.clearRect(0,0,w,h); ctx.fillStyle = C.bg; ctx.fillRect(0,0,w,h);
  const ml=66, mr=24, mt=22, mb=42, pw=w-ml-mr, ph=h-mt-mb;
  const X = s => ml + (s / train.steps) * pw;
  const Y = v => mt + (1 - trainY(v)) * ph;
  // grid
  ctx.font = '12px Segoe UI, sans-serif'; ctx.fillStyle = C.muted; ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
  const yticks = [0.03,0.1,0.3,1,3,10,30,100,300,1000].filter(v => v >= train.yMin && v <= train.yMax);
  yticks.forEach(v => {
    const y = Y(v); ctx.beginPath(); ctx.moveTo(ml,y); ctx.lineTo(ml+pw,y); ctx.stroke();
    ctx.textAlign='right'; ctx.textBaseline='middle'; ctx.fillText(v >= 1 ? v.toFixed(0)+' %' : v.toFixed(2)+' %', ml-8, y);
  });
  for (let s=0; s<=train.steps; s+=Math.round(train.steps/8)) {
    const x = X(s); ctx.beginPath(); ctx.moveTo(x,mt); ctx.lineTo(x,mt+ph); ctx.stroke();
    ctx.textAlign='center'; ctx.textBaseline='top'; ctx.fillText(s.toLocaleString(), x, mt+ph+8);
  }
  ctx.textAlign='center'; ctx.fillText('training step', ml+pw/2, h-14);
  ctx.save(); ctx.translate(16, mt+ph/2); ctx.rotate(-Math.PI/2); ctx.textBaseline='middle';
  ctx.fillText('RMS error vs LQR teacher (% of command, log scale)', 0, 0); ctx.restore();
  // curves
  if (!train.seeds.length) {
    ctx.fillStyle = C.muted; ctx.textAlign='center'; ctx.font='14px Segoe UI';
    ctx.fillText('No training log found — pass --log <training output> or --history <file>', ml+pw/2, mt+ph/2);
  }
  train.seeds.forEach((s, idx) => {
    const col = train.colors[idx % train.colors.length];
    if (!s.points.length) return;
    // faint full curve so the shape is visible even at step 0
    ctx.globalAlpha = 0.22; ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.beginPath();
    s.points.forEach((p,i) => { const x = X(p[0]), y = Y(p[1]); i ? ctx.lineTo(x,y) : ctx.moveTo(x,y); });
    ctx.stroke(); ctx.globalAlpha = 1;
    ctx.strokeStyle = col; ctx.lineWidth = 2.2; ctx.lineJoin='round'; ctx.lineCap='round';
    ctx.beginPath();
    let started = false;
    for (const p of s.points) {
      if (p[0] > train.cur) break;
      const x = X(p[0]), y = Y(p[1]);
      if (!started) { ctx.moveTo(x,y); started = true; } else ctx.lineTo(x,y);
    }
    const curErr = interpErr(s.points, train.cur);
    if (curErr !== null && train.cur > s.points[0][0]) {
      ctx.lineTo(X(train.cur), Y(curErr));
    }
    ctx.stroke();
    if (curErr !== null && train.cur >= s.points[0][0]) {
      const x = X(train.cur), y = Y(curErr);
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x,y,4.5,0,7); ctx.fill();
      ctx.fillStyle = C.bg; ctx.beginPath(); ctx.arc(x,y,2,0,7); ctx.fill();
    }
    // final marker when finished
    if (train.cur >= train.steps) {
      const last = s.points[s.points.length-1];
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(X(last[0]), Y(last[1]), 4, 0, 7); ctx.fill();
    }
  });
  // playhead
  if (train.seeds.length) {
    const px = X(train.cur);
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1; ctx.setLineDash([4,4]);
    ctx.beginPath(); ctx.moveTo(px, mt); ctx.lineTo(px, mt+ph); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#fff'; ctx.font = '12.5px Segoe UI'; ctx.textAlign = px > ml+pw*0.75 ? 'right' : 'left'; ctx.textBaseline='top';
    ctx.fillText('step ' + Math.round(train.cur).toLocaleString(), px + (px > ml+pw*0.75 ? -6 : 6), mt + 2);
  }
  $('trainStep').textContent = 'step ' + Math.round(train.cur).toLocaleString() + ' / ' + train.steps.toLocaleString();
  // legend with live values
  $('trainLegend').innerHTML = train.seeds.map((s, idx) => {
    const col = train.colors[idx % train.colors.length];
    const curErr = interpErr(s.points, train.cur);
    return `<span class="item"><span class="dot" style="background:${col}"></span>
      <b>seed ${s.seed}</b> ${s.kept ? '<span class="good">✓ kept</span>' : ''}
      <span class="mono">· ${curErr === null ? '—' : curErr.toFixed(3)+' %'}</span>
      <span style="color:var(--muted)">${s.seconds ? '· '+s.seconds.toFixed(0)+' s' : ''}${s.score !== null ? ' · score '+s.score.toFixed(2) : ''}</span></span>`;
  }).join('');
}
function trainTick(t) {
  if (!train.lastT) train.lastT = t;
  const dt = (t - train.lastT) / 1000; train.lastT = t;
  if (train.playing) {
    train.cur += dt * (train.steps / 7.5) * train.speed;
    if (train.cur >= train.steps) { train.cur = train.steps; train.playing = false; $('trainPlay').textContent = '▶ Play'; }
    drawTraining();
  }
  requestAnimationFrame(trainTick);
}
$('trainPlay').onclick = () => {
  if (train.cur >= train.steps) train.cur = 0;
  train.playing = !train.playing; $('trainPlay').textContent = train.playing ? '⏸ Pause' : '▶ Play';
};
$('trainRestart').onclick = () => { train.cur = 0; train.playing = true; $('trainPlay').textContent = '⏸ Pause'; drawTraining(); };
document.querySelectorAll('.spd').forEach(b => b.onclick = () => {
  train.speed = parseFloat(b.dataset.s);
  document.querySelectorAll('.spd').forEach(x => x.classList.remove('on')); b.classList.add('on');
});
requestAnimationFrame(trainTick);
if (train.seeds.length) { train.playing = true; $('trainPlay').textContent = '⏸ Pause'; }

/* ============================================================
   2. EXPLORER: teacher vs network heat map
   ============================================================ */
const FEATURES = [
  {key:'tilt', label:'tilt', unit:'deg', min:-12, max:12, step:0.1, def:0, gainName:'k_th', gainUnit:'%/deg'},
  {key:'rate', label:'tilt rate', unit:'deg/s', min:-180, max:180, step:1, def:0, gainName:'k_om', gainUnit:'%/(deg/s)'},
  {key:'position', label:'position', unit:'m', min:-0.1, max:0.1, step:0.002, def:0, gainName:'k_x', gainUnit:'%/m'},
  {key:'speed', label:'speed', unit:'m/s', min:-1, max:1, step:0.01, def:0, gainName:'k_v', gainUnit:'%/(m/s)'},
  {key:'share', label:'rate-gain share', unit:'0..1', min:0, max:1, step:0.01, def:0, gainName:null, gainUnit:''},
];
const ex = { vals: FEATURES.map(f => f.def), x: 0, y: 1, mode: 'teacher', hover: null, nx: 140, ny: 80 };
const xSel = $('xAxis'), ySel = $('yAxis');
FEATURES.forEach((f,i) => {
  xSel.add(new Option(f.label + ' (' + f.unit + ')', i));
  ySel.add(new Option(f.label + ' (' + f.unit + ')', i));
});
xSel.value = ex.x; ySel.value = ex.y;
xSel.onchange = () => { ex.x = +xSel.value; if (ex.x === ex.y) { ex.y = (ex.x + 1) % FEATURES.length; ySel.value = ex.y; } buildSliceControls(); drawExplorer(); };
ySel.onchange = () => { ex.y = +ySel.value; if (ex.x === ex.y) { ex.x = (ex.y + 1) % FEATURES.length; xSel.value = ex.x; } buildSliceControls(); drawExplorer(); };
document.querySelectorAll('.mode').forEach(b => b.onclick = () => {
  ex.mode = b.dataset.m; document.querySelectorAll('.mode').forEach(x => x.classList.remove('on')); b.classList.add('on'); drawExplorer();
});
function buildSliceControls() {
  const host = $('sliceControls'); host.innerHTML = '';
  FEATURES.forEach((f, i) => {
    if (i === ex.x || i === ex.y) return;
    const div = document.createElement('div'); div.className = 'ctrl';
    div.innerHTML = `<div class="top"><span>${f.label} (fixed)</span><span class="mono" id="slv${i}">${ex.vals[i].toFixed(f.step < 0.01 ? 3 : 2)} ${f.unit}</span></div>
                     <input type="range" id="sl${i}" min="${f.min}" max="${f.max}" step="${f.step}" value="${ex.vals[i]}">`;
    host.appendChild(div);
    div.querySelector('input').addEventListener('input', e => {
      ex.vals[i] = parseFloat(e.target.value);
      $('slv'+i).textContent = ex.vals[i].toFixed(f.step < 0.01 ? 3 : 2) + ' ' + f.unit;
      drawExplorer();
    });
  });
}
buildSliceControls();

const cmapStops = {
  signed: [[0,[37,99,235]],[0.5,[17,26,46]],[1,[249,115,22]]],
  error:  [[0,[34,211,238]],[0.5,[17,26,46]],[1,[244,114,182]]],
};
function cmap(t, stops) {
  t = clamp(t, 0, 1);
  for (let i=1; i<stops.length; i++) {
    if (t <= stops[i][0]) {
      const a = stops[i-1], b = stops[i], u = (t - a[0]) / (b[0] - a[0]);
      return `rgb(${Math.round(a[1][0]+(b[1][0]-a[1][0])*u)},${Math.round(a[1][1]+(b[1][1]-a[1][1])*u)},${Math.round(a[1][2]+(b[1][2]-a[1][2])*u)})`;
    }
  }
  return 'rgb(244,114,182)';
}
let mapLayout = null;
function featureAt(xi, yi) {
  const fx = FEATURES[ex.x], fy = FEATURES[ex.y];
  const f = ex.vals.slice();
  f[ex.x] = fx.min + (xi / (ex.nx - 1)) * (fx.max - fx.min);
  f[ex.y] = fy.max - (yi / (ex.ny - 1)) * (fy.max - fy.min);
  return f;
}
function drawExplorer() {
  const {ctx,w,h} = setupCanvas($('mapCanvas'));
  const ml=64, mr=86, mt=18, mb=46, pw=w-ml-mr, ph=h-mt-mb;
  mapLayout = {ml, mr, mt, mb, pw, ph, w, h};
  ctx.fillStyle = C.bg; ctx.fillRect(0,0,w,h);
  const fx = FEATURES[ex.x], fy = FEATURES[ex.y];
  const cw = pw / ex.nx, ch = ph / ex.ny;
  let maxErr = 0.001;
  // precompute grid values
  const grid = new Float32Array(ex.nx * ex.ny * 2);
  for (let j=0; j<ex.ny; j++) for (let i=0; i<ex.nx; i++) {
    const f = featureAt(i, j), t = teacherLaw(f), n = nnForward(f);
    grid[(j*ex.nx+i)*2] = t; grid[(j*ex.nx+i)*2+1] = n;
    maxErr = Math.max(maxErr, Math.abs(n - t));
  }
  const errRange = Math.max(1.0, Math.ceil(maxErr * 10) / 10);
  for (let j=0; j<ex.ny; j++) for (let i=0; i<ex.nx; i++) {
    const t = grid[(j*ex.nx+i)*2], n = grid[(j*ex.nx+i)*2+1];
    let col;
    if (ex.mode === 'teacher') col = cmap((clamp(t, -100, 100) + 100) / 200, cmapStops.signed);
    else if (ex.mode === 'nn') col = cmap((clamp(n, -100, 100) + 100) / 200, cmapStops.signed);
    else col = cmap((clamp(n - t, -errRange, errRange) + errRange) / (2 * errRange), cmapStops.error);
    ctx.fillStyle = col;
    ctx.fillRect(ml + i*cw, mt + j*ch, cw + 0.6, ch + 0.6);
  }
  // border
  ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.strokeRect(ml, mt, pw, ph);
  // axes ticks
  ctx.font = '12px Segoe UI, sans-serif'; ctx.fillStyle = C.muted;
  const xticks = 6;
  for (let k=0; k<=xticks; k++) {
    const v = fx.min + (k / xticks) * (fx.max - fx.min);
    const x = ml + (k / xticks) * pw;
    ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.moveTo(x, mt+ph); ctx.lineTo(x, mt+ph+5); ctx.stroke();
    ctx.textAlign='center'; ctx.textBaseline='top';
    ctx.fillText(fx.step < 0.01 ? v.toFixed(3) : v.toFixed(fx.step < 0.1 ? 2 : 0), x, mt+ph+8);
  }
  ctx.textAlign='center'; ctx.textBaseline='bottom'; ctx.fillStyle = C.text; ctx.font='13px Segoe UI';
  ctx.fillText(fx.label + ' (' + fx.unit + ')', ml + pw/2, h - 6);
  const yticks = 6;
  for (let k=0; k<=yticks; k++) {
    const v = fy.max - (k / yticks) * (fy.max - fy.min);
    const y = mt + (k / yticks) * ph;
    ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.moveTo(ml-5, y); ctx.lineTo(ml, y); ctx.stroke();
    ctx.textAlign='right'; ctx.textBaseline='middle'; ctx.fillStyle = C.muted; ctx.font = '12px Segoe UI';
    ctx.fillText(fy.step < 0.01 ? v.toFixed(3) : v.toFixed(fy.step < 0.1 ? 2 : 0), ml-8, y);
  }
  ctx.save(); ctx.translate(15, mt+ph/2); ctx.rotate(-Math.PI/2); ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillStyle = C.text; ctx.font='13px Segoe UI'; ctx.fillText(fy.label + ' (' + fy.unit + ')', 0, 0); ctx.restore();
  // colour bar
  const bx = ml + pw + 18, bw = 14, by = mt, bh = ph;
  for (let k=0; k<bh; k++) {
    const t = 1 - k / (bh - 1);
    ctx.fillStyle = ex.mode === 'error' ? cmap(t, cmapStops.error) : cmap(t, cmapStops.signed);
    ctx.fillRect(bx, by + k, bw, 1.5);
  }
  ctx.strokeStyle = C.line; ctx.strokeRect(bx, by, bw, bh);
  ctx.fillStyle = C.muted; ctx.font = '11.5px Segoe UI'; ctx.textAlign='left'; ctx.textBaseline='middle';
  const lab = ex.mode === 'error' ? ['+'+errRange.toFixed(1)+' %', '0', '−'+errRange.toFixed(1)+' %']
                                 : ['+100 %', '0', '−100 %'];
  ctx.fillText(lab[0], bx+bw+6, by+8); ctx.fillText(lab[1], bx+bw+6, by+bh/2); ctx.fillText(lab[2], bx+bw+6, by+bh-8);
  ctx.save(); ctx.translate(bx+bw+70, by+bh/2); ctx.rotate(Math.PI/2); ctx.textAlign='center';
  ctx.fillStyle = C.muted; ctx.fillText(ex.mode === 'error' ? 'Network − Teacher' : 'command u (% of battery)', 0, 0); ctx.restore();
  // hover crosshair
  let pt = ex.vals.slice();
  if (ex.hover) {
    const i = clamp(Math.round((ex.hover.x - ml) / cw), 0, ex.nx-1);
    const j = clamp(Math.round((ex.hover.y - mt) / ch), 0, ex.ny-1);
    const x = ml + (i + 0.5) * cw, y = mt + (j + 0.5) * ch;
    pt = featureAt(i + 0.5, j + 0.5);
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x, mt); ctx.lineTo(x, mt+ph); ctx.moveTo(ml, y); ctx.lineTo(ml+pw, y); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 3.5, 0, 7); ctx.fill();
    const t = teacherLaw(pt), n = nnForward(pt);
    $('mapReadout').innerHTML =
      `${fx.label} = <b>${fmtAbs(pt[ex.x], fx.step<0.01?3:2)} ${fx.unit}</b>, ${fy.label} = <b>${fmtAbs(pt[ex.y], fy.step<0.01?3:2)} ${fy.unit}</b>`
      + FEATURES.map((f,k) => (k===ex.x||k===ex.y) ? '' : ` · ${f.label} ${fmtAbs(pt[k], f.step<0.01?3:2)}`).join('')
      + `<br>Teacher <b>${fmt(t)} %</b> &nbsp; Network <b>${fmt(n)} %</b> &nbsp; Error <b class="${Math.abs(n-t)<0.25?'good':''}">${fmt(n-t, 3)} %</b>`;
  } else {
    $('mapReadout').innerHTML = 'Move the mouse over the heat map to inspect a state. ' +
      `(Fixed slice: ${FEATURES.filter((f,k)=>k!==ex.x&&k!==ex.y).map((f,k)=>f.label+' '+fmtAbs(ex.vals[FEATURES.indexOf(f)], f.step<0.01?3:2)).join(', ')})`;
  }
  drawGains(pt);
}
function drawGains(pt) {
  const t = DATA.meta.teacher;
  const cards = [];
  const hs = [1e-4, 1e-3, 1e-4, 1e-4];
  [0,1,2,3].forEach(i => {
    const f = FEATURES[i], h = Math.max(hs[i], (f.max - f.min) * 1e-4);
    const a = pt.slice(), b = pt.slice(); a[i] += h; b[i] -= h;
    const slope = (nnForward(a) - nnForward(b)) / (2*h);
    const want = i === 0 ? t.k_th : i === 1 ? (t.k_om_lo + (t.k_om - t.k_om_lo) * clamp(pt[4],0,1)) : i === 2 ? t.k_x : t.k_v;
    const diff = want !== 0 ? (slope / want - 1) * 100 : 0;
    cards.push(`<div class="gain"><div class="name">${f.gainName} · ∂u/∂${f.label}</div>
      <div class="val">${slope.toFixed(i===2?1:3)} <span style="font-size:11px;color:var(--muted)">${f.gainUnit}</span></div>
      <div class="cmp">Teacher ${want.toFixed(i===2?1:3)} · <span class="${Math.abs(diff) < 5 ? 'good' : 'warn'}">${fmt(diff,1)} %</span></div></div>`);
  });
  $('gainCards').innerHTML = cards.join('');
}
const mapCanvas = $('mapCanvas');
mapCanvas.addEventListener('mousemove', e => {
  const r = mapCanvas.getBoundingClientRect();
  ex.hover = { x: e.clientX - r.left, y: e.clientY - r.top };
  drawExplorer();
});
mapCanvas.addEventListener('mouseleave', () => { ex.hover = null; drawExplorer(); });

/* ============================================================
   3. CLOSED LOOP PLAYBACK
   ============================================================ */
const sim = { scen: 'push', t: 0, playing: false, speed: 1, lastT: 0, layout: null };
const SCEN = { push: DATA.push, drive: DATA.drive };
function scenData() { return SCEN[sim.scen]; }
function drawRobot(thetaDeg, xMeters) {
  const canvas = $('robotCanvas');
  const {ctx,w,h} = setupCanvas(canvas);
  ctx.clearRect(0,0,w,h); ctx.fillStyle = C.bg; ctx.fillRect(0,0,w,h);
  const ground = h - 34, cx = w/2, r = 26;
  // ground
  ctx.strokeStyle = C.line; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(12, ground); ctx.lineTo(w-12, ground); ctx.stroke();
  for (let k=-2; k<=2; k++) { ctx.strokeStyle='rgba(147,164,192,.25)'; ctx.beginPath(); ctx.moveTo(cx+k*36, ground); ctx.lineTo(cx+k*36+10, ground); ctx.stroke(); }
  // wheel (rolls with distance)
  const roll = xMeters / DATA.meta.robot.wheel_radius;
  ctx.save(); ctx.translate(cx, ground - r);
  ctx.fillStyle = '#1f2937'; ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0,0,r,0,7); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = C.cyan; ctx.lineWidth = 2;
  for (let k=0; k<4; k++) { const a = roll + k*Math.PI/2; ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(Math.cos(a)*(r-5), Math.sin(a)*(r-5)); ctx.stroke(); }
  ctx.restore();
  // body leaning: positive theta = lean forward (to the right)
  const exag = sim.scen === 'push' ? 4 : 2;
  const ang = thetaDeg * exag * Math.PI / 180;
  ctx.save(); ctx.translate(cx, ground - r); ctx.rotate(ang);
  // legs/body
  ctx.fillStyle = '#334155'; ctx.strokeStyle = '#64748b'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(-20, -96, 40, 74, 10); ctx.fill(); ctx.stroke();
  // torso accent
  ctx.fillStyle = 'rgba(56,189,248,.25)'; ctx.beginPath(); ctx.roundRect(-12, -82, 24, 26, 5); ctx.fill();
  // head
  ctx.fillStyle = '#1e293b'; ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(-26, -140, 52, 40, 12); ctx.fill(); ctx.stroke();
  // eyes (screen)
  ctx.fillStyle = C.cyan;
  ctx.beginPath(); ctx.ellipse(-10, -121, 5, 8, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(10, -121, 5, 8, 0, 0, 7); ctx.fill();
  // tray on back
  ctx.fillStyle = '#475569'; ctx.beginPath(); ctx.roundRect(-38, -92, 16, 5, 2); ctx.fill();
  ctx.restore();
  // labels
  ctx.fillStyle = C.muted; ctx.font = '12px Segoe UI'; ctx.textAlign = 'center';
  ctx.fillText(`tilt ${fmt(thetaDeg,2)}° (drawn ×${exag})`, w/2, 18);
}
function drawSim() {
  const {ctx,w,h} = setupCanvas($('simCanvas'));
  const d = scenData();
  ctx.clearRect(0,0,w,h); ctx.fillStyle = C.bg; ctx.fillRect(0,0,w,h);
  const ml=62, mr=18, mt=20, mb=34, gap=22, pw=w-ml-mr;
  const panelH = (h - mt - mb - 2*gap) / 3;
  const dur = d.duration;
  const panels = [
    {key:'theta', title:'tilt (deg)', color:''},
    {key:'u', title:'command (%)', color:''},
    {key:'v', title: sim.scen === 'drive' ? 'speed (m/s)' : 'speed (m/s)', color:''},
  ];
  // ranges
  const maxAbs = (arrs, key) => Math.max(1e-6, ...arrs.flatMap(a => a[key].map(v => Math.abs(v))));
  const ranges = [
    Math.max(1, Math.ceil(Math.max(maxAbs([d.lqr, d.nn], 'theta')) * 1.15)),
    DATA.meta.u_max,
    sim.scen === 'drive' ? Math.max(0.1, Math.ceil(maxAbs([d.lqr, d.nn], 'v') * 1.15 * 10)/10) : Math.max(0.05, Math.ceil(maxAbs([d.lqr, d.nn], 'v') * 1.15 * 20)/20),
  ];
  const X = t => ml + (t / dur) * pw;
  sim.layout = {ml, mr, mt, mb, gap, pw, panelH, dur, X};
  panels.forEach((p, pi) => {
    const y0 = mt + pi * (panelH + gap), y1 = y0 + panelH;
    const ymin = (pi === 1) ? -ranges[pi] : (sim.scen === 'drive' && pi === 2 ? -ranges[pi]*0.15 : -ranges[pi]);
    const ymax = ranges[pi];
    const Y = v => y1 - ((clamp(v, ymin, ymax) - ymin) / (ymax - ymin)) * panelH;
    // background & grid
    ctx.fillStyle = 'rgba(255,255,255,.015)'; ctx.fillRect(ml, y0, pw, panelH);
    ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
    for (let k=0; k<=4; k++) {
      const y = y0 + k*panelH/4;
      ctx.beginPath(); ctx.moveTo(ml, y); ctx.lineTo(ml+pw, y); ctx.stroke();
      const val = ymax - (k/4)*(ymax - ymin);
      ctx.fillStyle = C.muted; ctx.font='11.5px Segoe UI'; ctx.textAlign='right'; ctx.textBaseline='middle';
      ctx.fillText(Math.abs(val) >= 10 ? val.toFixed(0) : val.toFixed(2), ml-7, y);
    }
    // time grid + labels on bottom panel
    const xt = 8;
    for (let k=0; k<=xt; k++) {
      const t = k * dur / xt, x = X(t);
      ctx.strokeStyle = C.grid; ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.stroke();
      if (pi === 2) {
        ctx.fillStyle = C.muted; ctx.font='11.5px Segoe UI'; ctx.textAlign='center'; ctx.textBaseline='top';
        ctx.fillText(t.toFixed(1) + ' s', x, y1 + 8);
      }
    }
    // event shading
    ctx.fillStyle = 'rgba(250,204,21,.07)';
    if (sim.scen === 'push') {
      const a = X(d.kick_at), b = X(d.kick_at + d.kick_ms/1000);
      ctx.fillRect(a, y0, Math.max(2, b-a), panelH);
    } else {
      const a = X(d.plan[0][0]), b = X(d.plan[0][0] + d.plan[1][0]);
      ctx.fillRect(a, y0, b-a, panelH);
    }
    // zero line
    if (ymin < 0 && ymax > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(ml, Y(0)); ctx.lineTo(ml+pw, Y(0)); ctx.stroke();
    }
    // title
    ctx.fillStyle = C.text; ctx.font = '12.5px Segoe UI'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText(p.title, ml + 6, y0 + 5);
    // optional set speed (drive)
    if (sim.scen === 'drive' && p.key === 'v') {
      ctx.strokeStyle = 'rgba(148,163,184,.8)'; ctx.lineWidth = 1.5; ctx.setLineDash([6,4]);
      ctx.beginPath();
      d.lqr.v_set.forEach((v,i) => { const x = X(d.lqr.t[i]), y = Y(v); i ? ctx.lineTo(x,y) : ctx.moveTo(x,y); });
      ctx.stroke(); ctx.setLineDash([]);
    }
    // faint full curves, then bold curves up to the current time
    [['lqr', C.cyan], ['nn', C.orange]].forEach(([who, col]) => {
      const a = d[who];
      ctx.globalAlpha = 0.2; ctx.strokeStyle = col; ctx.lineWidth = 1.4; ctx.beginPath();
      for (let i=0; i<a.t.length; i++) { const x = X(a.t[i]), y = Y(a[p.key]); i ? ctx.lineTo(x,y) : ctx.moveTo(x,y); }
      ctx.stroke(); ctx.globalAlpha = 1;
      ctx.strokeStyle = col; ctx.lineWidth = 1.9; ctx.beginPath();
      let started = false, last = null;
      for (let i=0; i<a.t.length; i++) {
        if (a.t[i] > sim.t) break;
        const x = X(a.t[i]), y = Y(a[p.key]);
        if (!started) { ctx.moveTo(x,y); started = true; } else ctx.lineTo(x,y);
        last = [x,y];
      }
      if (started) ctx.stroke();
      if (last) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(last[0], last[1], 3.2, 0, 7); ctx.fill(); }
    });
    // playhead
    const px = X(sim.t);
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1; ctx.setLineDash([4,4]);
    ctx.beginPath(); ctx.moveTo(px, y0); ctx.lineTo(px, y1); ctx.stroke(); ctx.setLineDash([]);
  });
  // scrub + labels + robot
  const t = sim.t, a = d.lqr, b = d.nn;
  const idx = Math.min(a.t.length - 1, Math.max(0, Math.round(t / dur * (a.t.length - 1))));
  $('simTime').textContent = 't = ' + t.toFixed(2) + ' s';
  $('simScrub').value = t;
  const theta = (a.theta[idx] + b.theta[idx]) / 2;
  // show the NN robot (what the network does)
  drawRobot(b.theta[idx], b.x[idx]);
  $('simExtraLegend').textContent = sim.scen === 'push'
    ? `yellow band = push (${d.kick_u} % for ${d.kick_ms} ms)`
    : 'dashed grey = asked speed · yellow band = drive phase';
  if (sim.scen === 'push') {
    const m = d.metrics;
    $('simTable').innerHTML = `<tr><th>Test push</th><th style="color:var(--cyan)">LQR</th><th style="color:var(--orange)">Network</th></tr>
      <tr><td>dip back</td><td class="lqr">${m.lqr.dip.toFixed(2)}°</td><td class="nn">${m.nn.dip.toFixed(2)}°</td></tr>
      <tr><td>overshoot</td><td class="lqr">+${m.lqr.overshoot.toFixed(2)}°</td><td class="nn">+${m.nn.overshoot.toFixed(2)}°</td></tr>
      <tr><td>back within 0.7°</td><td class="lqr">${m.lqr.back_s===null?'never':m.lqr.back_s.toFixed(2)+' s'}</td><td class="nn">${m.nn.back_s===null?'never':m.nn.back_s.toFixed(2)+' s'}</td></tr>
      <tr><td>peak command</td><td class="lqr">${m.lqr.peak_u.toFixed(0)} %</td><td class="nn">${m.nn.peak_u.toFixed(0)} %</td></tr>
      <tr><td>ends at</td><td class="lqr">${m.lqr.x_end_cm.toFixed(1)} cm</td><td class="nn">${m.nn.x_end_cm.toFixed(1)} cm</td></tr>
      <tr><td>time on limit</td><td class="lqr">${m.lqr.limit_s.toFixed(2)} s</td><td class="nn">${m.nn.limit_s.toFixed(2)} s</td></tr>`;
  } else {
    const m = d.metrics;
    const f = v => v === null ? 'never' : v.toFixed(2);
    $('simTable').innerHTML = `<tr><th>Drive 0.40 m/s</th><th style="color:var(--cyan)">LQR</th><th style="color:var(--orange)">Network</th></tr>
      <tr><td>steady speed</td><td class="lqr">${m.lqr.steady_cms.toFixed(1)} cm/s</td><td class="nn">${m.nn.steady_cms.toFixed(1)} cm/s</td></tr>
      <tr><td>mean command</td><td class="lqr">${m.lqr.u.toFixed(1)} %</td><td class="nn">${m.nn.u.toFixed(1)} %</td></tr>
      <tr><td>to 90 % speed</td><td class="lqr">${f(m.lqr.reached_s)} s</td><td class="nn">${f(m.nn.reached_s)} s</td></tr>
      <tr><td>peak command</td><td class="lqr">${m.lqr.peak_u.toFixed(0)} %</td><td class="nn">${m.nn.peak_u.toFixed(0)} %</td></tr>
      <tr><td>stops in</td><td class="lqr">${f(m.lqr.stop_s)} s</td><td class="nn">${f(m.nn.stop_s)} s</td></tr>
      <tr><td>rolls over</td><td class="lqr">${m.lqr.stop_cm===null?'—':m.lqr.stop_cm.toFixed(0)+' cm'}</td><td class="nn">${m.nn.stop_cm===null?'—':m.nn.stop_cm.toFixed(0)+' cm'}</td></tr>`;
  }
}
function setScenario(sc) {
  sim.scen = sc; sim.t = 0; sim.playing = false; $('simPlay').textContent = '▶ Play';
  document.querySelectorAll('.scen').forEach(b => { b.classList.toggle('on', b.dataset.sc === sc); b.classList.toggle('primary', b.dataset.sc === sc); });
  $('simScrub').max = scenData().duration;
  drawSim();
}
document.querySelectorAll('.scen').forEach(b => b.onclick = () => setScenario(b.dataset.sc));
$('simPlay').onclick = () => {
  const d = scenData();
  if (sim.t >= d.duration) sim.t = 0;
  sim.playing = !sim.playing; $('simPlay').textContent = sim.playing ? '⏸ Pause' : '▶ Play';
};
$('simRestart').onclick = () => { sim.t = 0; sim.playing = true; $('simPlay').textContent = '⏸ Pause'; drawSim(); };
$('simScrub').oninput = e => { sim.t = parseFloat(e.target.value); sim.playing = false; $('simPlay').textContent = '▶ Play'; drawSim(); };
document.querySelectorAll('.simspd').forEach(b => b.onclick = () => {
  sim.speed = parseFloat(b.dataset.s);
  document.querySelectorAll('.simspd').forEach(x => x.classList.remove('on')); b.classList.add('on');
});
function simTick(t) {
  if (!sim.lastT) sim.lastT = t;
  const dt = Math.min(0.1, (t - sim.lastT) / 1000); sim.lastT = t;
  if (sim.playing) {
    const d = scenData();
    sim.t += dt * sim.speed;
    if (sim.t >= d.duration) { sim.t = d.duration; sim.playing = false; $('simPlay').textContent = '▶ Play'; }
    drawSim();
  }
  requestAnimationFrame(simTick);
}
requestAnimationFrame(simTick);

/* ---------- initial draw & resize ---------- */
function drawAll() { drawTraining(); drawExplorer(); drawSim(); }
window.addEventListener('resize', () => { clearTimeout(window.__rt); window.__rt = setTimeout(drawAll, 120); });
drawAll();
</script>
</body>
</html>
"""


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0], allow_abbrev=False)
    ap.add_argument("--weights", default=str(DEFAULT_WEIGHTS), help="weights JSON from nn_train.py train")
    ap.add_argument("--log", help="stdout text of nn_train.py train (coarse training curve)")
    ap.add_argument("--history", help="JSON from nn_train.py train --history (fine training curve)")
    ap.add_argument("--out", default=str(DEFAULT_OUT), help="where to write the HTML dashboard")
    args = ap.parse_args()

    if not pathlib.Path(args.weights).is_file():
        raise SystemExit(f"{args.weights}: no such weights file; run nn_train.py train first")

    data = build_data(args)
    html = HTML.replace("__DATA_JSON__", json.dumps(data, separators=(",", ":")))
    out = pathlib.Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(html, encoding="utf-8")
    tr = data["training"]["seeds"]
    print(f"wrote {out} ({out.stat().st_size / 1024:.0f} KB)")
    print(f"network id {data['meta']['id']}, sizes {data['meta']['sizes']}, trained {data['meta']['trained']}")
    print(f"training curves: {', '.join(f'seed {s} ({len(v['points'])} points)' for s, v in tr.items()) or 'none'}")
    print(f"teacher-match over {data['meta']['stats']['n']} random states: max {data['meta']['stats']['max_abs']} %, "
          f"RMS {data['meta']['stats']['rms']} %")
    for name in ("push", "drive"):
        m = data[name]["metrics"]
        print(f"{name}: LQR {m['lqr']} | NN {m['nn']}")


if __name__ == "__main__":
    main()
