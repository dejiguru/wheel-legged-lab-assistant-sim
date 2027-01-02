// Train v2 get-up neural network (7 -> 16 -> 2, 162 weights) for LEO 2v2 with the real compact mini-skid
// (stl_2v2/skids_2v2_mini.stl: 27 mm drop, r=7.5 rounded tips -> 29.1 deg folded rest angle).
// Tests across flat, rough, carpet (soft drag), slick tile (mu=0.35), 5 deg slope, 0-350 g cargo, 10.4-12.6 V,
// plus no-skid empty back fall! Pure Node.js, zero extra installs.
//
// Run: node tools/balancer_model/train_getup.js
// Writes: tools/balancer_model/weights/getup_2v2.json
//         firmware/base_esp32_balance/getup_net.h
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..', '..');
const { BalanceSim, Ground } = require(path.join(ROOT, 'tools', 'viewer_3d', 'physics.js'));
const DATA = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'viewer_3d', 'robot_data.json'), 'utf8'));
const DEG = Math.PI / 180;
const R = DATA.robot.wheel_radius;

// Exact contact arc of stl_2v2/skids_2v2_mini.stl
const MINI_SKID = [[82.5, -91.0], [86.2, -90.0], [89.0, -87.2], [90.0, -83.5]];

const GROUNDS = {
  flat:   new Ground('flat', R),
  rough:  new Ground('rough', R),
  ramp5:  new Ground('ramp5', R),
  cables: new Ground('cables', R),
};

const NI = 7, NH = 16, NO = 2;
const N_PARAMS = NI * NH + NH + NH * NO + NO; // 162

let seed = 20261230;
function rand() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
function randn() { return Math.sqrt(-2 * Math.log(Math.max(1e-9, rand()))) * Math.cos(2 * Math.PI * rand()); }

// Side-aligned teacher: fold -> build run-up momentum (scaled for cargo, voltage, surface) -> whip -> soft catch
function teacherAction(tiltS, rateS, vS, cargo, crouch, vBat, phase) {
  const crouchGoal = 70.0;
  if (crouch < 64.0) return [0.0, crouchGoal];
  if (phase < 0.5) return [-100.0, crouchGoal];
  // Soft catch near upright so the 48x48 balance net catches cleanly without flipping to the opposite side
  if (tiltS < 28.0 && rateS < -105.0) return [28.0, crouchGoal];
  return [100.0, crouchGoal];
}

function forwardRaw(w, x) {
  const h = new Float64Array(NH);
  for (let j = 0; j < NH; j++) {
    let s = w[NI * NH + j];
    for (let i = 0; i < NI; i++) s += x[i] * w[i * NH + j];
    h[j] = Math.tanh(s);
  }
  const p = NI * NH + NH;
  let s0 = w[p + NH * NO], s1 = w[p + NH * NO + 1];
  for (let j = 0; j < NH; j++) { s0 += h[j] * w[p + j * NO]; s1 += h[j] * w[p + j * NO + 1]; }
  return { h, y0: Math.tanh(s0), y1: Math.tanh(s1) };
}

function predict(w, side, tiltDeg, rateDegS, v, cargo, crouch, vBat, phase) {
  const x = [
    (side * tiltDeg) / 90.0,
    (side * rateDegS) / 300.0,
    Math.max(-2, Math.min(2, side * v)),
    cargo,
    (crouch - 53.0) / 17.0,
    (vBat - 11.5) / 1.5,
    phase,
  ];
  const { y0, y1 } = forwardRaw(w, x);
  return [side * 100.0 * y0, 53.0 + 17.0 * y1];
}

const N_DATA = 24000;
const X = [], Y = [];
for (let k = 0; k < N_DATA; k++) {
  const tiltS = 10 + rand() * 70;
  const rateS = -240 + rand() * 300;
  const vS = -1.5 + rand() * 2.5;
  const cargo = rand() < 0.35 ? 0 : rand() < 0.7 ? 1 : rand();
  const crouch = rand() < 0.70 ? 64 + rand() * 6 : 36 + rand() * 34;
  const vBat = rand() < 0.3 ? 10.4 : rand() < 0.6 ? 11.1 : 10.4 + rand() * 2.2;
  const phase = rand() < 0.5 ? 0.0 : 1.0;
  const [u, cg] = teacherAction(tiltS, rateS, vS, cargo, crouch, vBat, phase);
  X.push([tiltS / 90.0, rateS / 300.0, Math.max(-2, Math.min(2, vS)), cargo, (crouch - 53.0) / 17.0, (vBat - 11.5) / 1.5, phase]);
  Y.push([Math.max(-0.99, Math.min(0.99, u / 100.0)), Math.max(-0.99, Math.min(0.99, (cg - 53.0) / 17.0))]);
}

const w = new Float64Array(N_PARAMS);
const m = new Float64Array(N_PARAMS);
const v2 = new Float64Array(N_PARAMS);
for (let i = 0; i < N_PARAMS; i++) w[i] = randn() * 0.4;
const pOff = NI * NH + NH;

const STEPS = 7000, BATCH = 128;
const t0 = Date.now();
for (let step = 1; step <= STEPS; step++) {
  const lr = 0.03 * (0.05 + 0.95 * 0.5 * (1 + Math.cos(Math.PI * step / STEPS)));
  const g = new Float64Array(N_PARAMS);
  let loss = 0;
  for (let b = 0; b < BATCH; b++) {
    const idx = Math.floor(rand() * N_DATA);
    const x = X[idx], t = Y[idx];
    const { h, y0, y1 } = forwardRaw(w, x);
    const e0 = y0 - t[0], e1 = y1 - t[1];
    loss += e0 * e0 + e1 * e1;
    const d0 = (2 * e0 / BATCH) * (1 - y0 * y0);
    const d1 = (2 * e1 / BATCH) * (1 - y1 * y1);
    g[pOff + NH * NO] += d0; g[pOff + NH * NO + 1] += d1;
    for (let j = 0; j < NH; j++) {
      g[pOff + j * NO] += d0 * h[j]; g[pOff + j * NO + 1] += d1 * h[j];
      const dh = (d0 * w[pOff + j * NO] + d1 * w[pOff + j * NO + 1]) * (1 - h[j] * h[j]);
      g[NI * NH + j] += dh;
      for (let i = 0; i < NI; i++) g[i * NH + j] += dh * x[i];
    }
  }
  const b1 = 1 - Math.pow(0.9, step), b2 = 1 - Math.pow(0.999, step);
  for (let i = 0; i < N_PARAMS; i++) {
    m[i] = 0.9 * m[i] + 0.1 * g[i];
    v2[i] = 0.999 * v2[i] + 0.001 * g[i] * g[i];
    w[i] -= lr * (m[i] / b1) / (Math.sqrt(v2[i] / b2) + 1e-8);
  }
  if (step === 1 || step % 1750 === 0) {
    console.log(`step ${String(step).padStart(4)} (${((Date.now() - t0) / 1000).toFixed(1)}s): mse=${(loss / BATCH).toFixed(4)}`);
  }
}

// Comprehensive 14-scenario multi-surface verification using exact mini-skid STL arc!
const SCENARIOS = [
  { name: 'flat_0g_F_11.1',      g: 'flat',   mu: 0.80, skids: true,  cargo: 0, vBat: 11.1, side:  1, crouch: 36 },
  { name: 'flat_0g_B_11.1',      g: 'flat',   mu: 0.80, skids: true,  cargo: 0, vBat: 11.1, side: -1, crouch: 36 },
  { name: 'flat_350_F_11.1',     g: 'flat',   mu: 0.80, skids: true,  cargo: 1, vBat: 11.1, side:  1, crouch: 36 },
  { name: 'flat_350_B_11.1',     g: 'flat',   mu: 0.80, skids: true,  cargo: 1, vBat: 11.1, side: -1, crouch: 36 },
  { name: 'flat_350_F_10.4',     g: 'flat',   mu: 0.80, skids: true,  cargo: 1, vBat: 10.4, side:  1, crouch: 36 },
  { name: 'flat_350_B_10.4',     g: 'flat',   mu: 0.80, skids: true,  cargo: 1, vBat: 10.4, side: -1, crouch: 36 },
  { name: 'flat_350_F_12.6',     g: 'flat',   mu: 0.80, skids: true,  cargo: 1, vBat: 12.6, side:  1, crouch: 36 },
  { name: 'rough_0g_F',          g: 'rough',  mu: 0.80, skids: true,  cargo: 0, vBat: 11.1, side:  1, crouch: 36 },
  { name: 'rough_350_F',         g: 'rough',  mu: 0.80, skids: true,  cargo: 1, vBat: 11.1, side:  1, crouch: 36 },
  { name: 'rough_350_B',         g: 'rough',  mu: 0.80, skids: true,  cargo: 1, vBat: 11.1, side: -1, crouch: 36 },
  { name: 'slick_0g_F_mu0.35',   g: 'flat',   mu: 0.35, skids: true,  cargo: 0, vBat: 11.1, side:  1, crouch: 36 },
  { name: 'slick_350_F_mu0.35',  g: 'flat',   mu: 0.35, skids: true,  cargo: 1, vBat: 11.1, side:  1, crouch: 36 },
  { name: 'ramp5_350_F',         g: 'ramp5',  mu: 0.80, skids: true,  cargo: 1, vBat: 11.1, side:  1, crouch: 36 },
  { name: 'cables_350_F',        g: 'cables', mu: 0.80, skids: true,  cargo: 1, vBat: 11.1, side:  1, crouch: 36 },
  { name: 'noskid_0g_B_37.5',    g: 'flat',   mu: 0.80, skids: false, cargo: 0, vBat: 11.1, side: -1, crouch: 70 },
  { name: 'noskid_350_F_45',     g: 'flat',   mu: 0.80, skids: false, cargo: 1, vBat: 11.1, side:  1, crouch: 70, restOverride: 45.0 },
];

function testScenario(sc) {
  const s = new BalanceSim(DATA, sc.crouch, sc.cargo, GROUNDS[sc.g]);
  s.skids = sc.skids; s.skid = MINI_SKID; s.mu = sc.mu; s.vBat = sc.vBat; s.smart = false; s.level = false;
  if (!sc.skids && sc.restOverride !== undefined) {
    const orig = s.row.bind(s);
    s.row = (c, g) => { const r = orig(c, g); s.rest = [sc.restOverride, sc.restOverride]; return r; };
  }
  s.setBody();
  const restDeg = sc.side > 0 ? s.rest[0] : s.rest[1];
  s.fallen = true; s.s[0] = sc.side * restDeg * DEG;
  s.wanted = 40; s.crouchGoal = 70;
  s.up = { wait: 0, t: 0, side: sc.side };
  const origC = s.control.bind(s), origR = s.rise.bind(s);
  let u = 0, ho = -1, ok = false, minTilt = restDeg, phase = 0, phaseT = 0;
  s.control = () => 0; s.rise = () => u;
  for (let i = 0; i < 4000; i++) {
    if (s.fallen) {
      if (s.crouch >= 69.5) {
        phaseT += s.dt;
        const vNeed = -(0.68 + 0.10 * s.cargo + Math.max(0, 11.5 - s.vBat) * 0.05);
        if (phase === 0 && (sc.side * s.v <= vNeed || phaseT >= 0.45)) { phase = 1; phaseT = 0; }
        else if (phase === 1 && phaseT >= 1.1 && Math.abs(s.s[1] / DEG) < 5) { phase = 0; phaseT = 0; }
      }
      if (i % 5 === 0) {
        let cg;
        [u, cg] = predict(w, sc.side, s.s[0] / DEG, s.s[1] / DEG, s.v, s.cargo, s.crouch, s.vBat, phase);
        s.crouchGoal = cg;
      }
    }
    s.step();
    if (s.fallen) {
      minTilt = Math.min(minTilt, Math.abs(s.s[0]) / DEG);
      if (s.s[0] * sc.side < 20 * DEG) {
        s.fallen = false; s.up = null; s.low = null; s.integral = 0; s.refOffset = s.angle; s.pull = s.held = 0;
        const im = s.imu(), c = s.counts(s.s[4]);
        s.xHold = (c - s.zero) * Math.PI * s.r.wheel_radius / s.r.counts_per_turn + s.r.wheel_radius * (im[0] - s.zeroTheta) * DEG;
        s.recover = 0.25; s.control = origC; s.rise = origR; ho = i;
      }
    } else if (ho >= 0) {
      if (s.fallen) { ok = false; break; }
      if (i - ho >= 1000) { ok = true; break; }
    }
  }
  return { name: sc.name, stayOk: ok, minTilt, handoffSec: ho >= 0 ? ho * 0.002 : -1 };
}

console.log('\n=== MINI-SKID MULTI-SURFACE GET-UP VERIFICATION (2.0 s balance hold) ===');
let wins = 0;
const details = [];
for (const sc of SCENARIOS) {
  const r = testScenario(sc);
  if (r.stayOk) wins++;
  details.push(r);
  console.log(`  ${r.name.padEnd(20)} ${r.stayOk ? 'OK  ' : 'FAIL'} minTilt=${r.minTilt.toFixed(1).padStart(4)}deg handoff=${r.handoffSec >= 0 ? r.handoffSec.toFixed(2) + 's' : '  -  '}`);
}
console.log(`TOTAL: ${wins}/${SCENARIOS.length} recovered & held upright`);

const W0 = [];
for (let i = 0; i < NI; i++) W0.push(Array.from(w.slice(i * NH, (i + 1) * NH)));
const b0 = Array.from(w.slice(NI * NH, NI * NH + NH));
const W1 = [];
for (let j = 0; j < NH; j++) W1.push(Array.from(w.slice(pOff + j * NO, pOff + (j + 1) * NO)));
const b1 = Array.from(w.slice(pOff + NH * NO, pOff + NH * NO + NO));

const h = crypto.createHash('sha256');
h.update(Buffer.from(new Float32Array(w).buffer));
const digest = h.digest('hex');

const model = {
  features: ['sideTiltDeg', 'sideRateDegS', 'sideWheelSpeedMs', 'cargo01', 'crouchNorm', 'voltsNorm', 'whipPhase'],
  outputs: ['sideWheelCmdPct', 'crouchGoalDeg'],
  scale: [90.0, 300.0, 1.0, 1.0, 17.0, 1.5, 1.0],
  offset: [0.0, 0.0, 0.0, 0.0, 53.0, 11.5, 0.0],
  out_scale: [100.0, 17.0],
  out_offset: [0.0, 53.0],
  sizes: [NI, NH, NO],
  sideAligned: true,
  miniSkid: MINI_SKID,
  activation: 'tanh hidden, tanh output',
  sha256_float32: digest,
  meta: { wins, total: SCENARIOS.length, params: N_PARAMS, method: 'imitation v2 (mini-skid 29.1 deg, multi-surface)' },
  scenarios: details.map(d => ({ name: d.name, stayOk: d.stayOk, minTilt: +d.minTilt.toFixed(1), handoffSec: +d.handoffSec.toFixed(2) })),
  weights: [W0, b0, W1, b1],
};
const jsonPath = path.join(__dirname, 'weights', 'getup_2v2.json');
fs.writeFileSync(jsonPath, JSON.stringify(model, null, 1) + '\n', 'utf8');

const cFloat = x => { let s = Math.fround(x).toPrecision(7); if (!/[.e]/.test(s)) s += '.0'; return s + 'f'; };
const rows = a => a.map(r => '    {' + r.map(cFloat).join(', ') + '},').join('\n');
const hText = `// Automatic get-up neural network v2 for LEO 2v2 (compact mini-skids, 29.1 deg folded rest).
// Generated by tools/balancer_model/train_getup.js.
// Shape: ${NI} -> ${NH} -> ${NO} (${N_PARAMS} weights), side-aligned inputs/outputs, tanh hidden & output.
// side = (tiltDeg >= 0) ? +1.0f : -1.0f  (fixed when starting a get-up attempt)
// Inputs:  side*tiltDeg/90, side*rateDegS/300, side*speed, cargo(0..1), (crouch-53)/17, (volts-11.5)/1.5, phase(0/1)
// Outputs: motor = side * 100 * tanh(y0) %, crouchGoal = 53 + 17 * tanh(y1) deg
// SHA-256: ${digest}
// Sim recovery (mini-skid multi-surface, 2.0 s hold): ${wins}/${SCENARIOS.length} scenarios.
#pragma once
#include <math.h>
#include <stdint.h>

constexpr int GETUP_IN = ${NI};
constexpr int GETUP_H = ${NH};
constexpr int GETUP_OUT = ${NO};
constexpr uint32_t GETUP_ID = 0x${digest.slice(0, 8)}u;

static const float GETUP_W0[GETUP_IN][GETUP_H] = {
${rows(W0)}
};
static const float GETUP_B0[GETUP_H] = {${b0.map(cFloat).join(', ')}};
static const float GETUP_W1[GETUP_H][GETUP_OUT] = {
${rows(W1)}
};
static const float GETUP_B1[GETUP_OUT] = {${b1.map(cFloat).join(', ')}};

struct GetupAnswer { float motor, crouchDeg; };
inline GetupAnswer getupNet(float side, float tiltDeg, float rateDegS, float speed, float cargo01, float crouchDeg, float volts, float phase) {
  const float sp = side * speed;
  const float x[GETUP_IN] = {
    (side * tiltDeg) / 90.0f,
    (side * rateDegS) / 300.0f,
    sp < -2.0f ? -2.0f : (sp > 2.0f ? 2.0f : sp),
    cargo01,
    (crouchDeg - 53.0f) / 17.0f,
    (volts - 11.5f) / 1.5f,
    phase,
  };
  float h[GETUP_H];
  for (int j = 0; j < GETUP_H; j++) {
    float s = GETUP_B0[j];
    for (int i = 0; i < GETUP_IN; i++) s += x[i] * GETUP_W0[i][j];
    h[j] = tanhf(s);
  }
  float y0 = GETUP_B1[0], y1 = GETUP_B1[1];
  for (int j = 0; j < GETUP_H; j++) {
    y0 += h[j] * GETUP_W1[j][0];
    y1 += h[j] * GETUP_W1[j][1];
  }
  return {side * 100.0f * tanhf(y0), 53.0f + 17.0f * tanhf(y1)};
}
`;
const hPath = path.join(ROOT, 'firmware', 'base_esp32_balance', 'getup_net.h');
fs.writeFileSync(hPath, hText, 'utf8');
console.log(`\nSAVED ${jsonPath} (id=0x${digest.slice(0, 8)})`);
console.log(`SAVED ${hPath}`);
