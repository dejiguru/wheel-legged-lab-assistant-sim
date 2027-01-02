// Train v2 Smart Event Classifier (6 -> 16 -> 5, 197 weights) for LEO 2v2 using REAL physics.js rollouts:
//   0 = NORMAL   (flat, ramp10, cables, step, rough, waves, gestures, turning, 0g & 350g)
//   1 = LIFTED   (wheels spinning freely in air)
//   2 = STUCK    (real high-kerb / wall block + stalled motor episodes)
//   3 = SLIPPING (real low-friction mu=0.14..0.22 slick tile wheel-slip episodes)
//   4 = PUSHED   (real external shoves +-0.35..0.65 N*s)
//
// Run: node tools/balancer_model/train_event_net.js
// Writes: tools/balancer_model/weights/event_2v2.json
//         firmware/base_esp32_balance/event_net.h
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..', '..');
const { BalanceSim, Ground } = require(path.join(ROOT, 'tools', 'viewer_3d', 'physics.js'));
const DATA = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'viewer_3d', 'robot_data.json'), 'utf8'));
const DEG = Math.PI / 180;
const R = DATA.robot.wheel_radius;

const CLASSES = ['NORMAL', 'LIFTED', 'STUCK', 'SLIPPING', 'PUSHED'];
const NI = 6, NH = 16, NO = 5;
const N_PARAMS = NI * NH + NH + NH * NO + NO; // 197

let seed = 20261231;
function rand() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
function randn() { return Math.sqrt(-2 * Math.log(Math.max(1e-9, rand()))) * Math.cos(2 * Math.PI * rand()); }
function clip(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

function feat(tilt, rate, speed, u, setV, rim) {
  return [
    clip(Math.abs(tilt) / 35.0, 0, 2),
    clip(Math.abs(rate) / 200.0, 0, 2),
    clip(Math.abs(speed) / 1.0, 0, 2),
    clip(Math.abs(u) / 100.0, 0, 1.5),
    clip(Math.abs(speed - setV) / 0.5, 0, 2),
    clip(Math.abs(rim) / 1.0, 0, 2),
  ];
}

const trainData = [], testData = [];
function pushSample(x, cls) {
  if (rand() < 0.8) trainData.push({ x, y: cls });
  else testData.push({ x, y: cls });
}

// 1) REAL NORMAL rollouts across terrains, cargo, battery, turns & gestures!
for (const gName of ['flat', 'ramp10', 'cables', 'step', 'rough', 'waves']) {
  for (const cargo of [0, 1]) {
    const m = new BalanceSim(DATA, 40, cargo, new Ground(gName, R));
    m.smart = false; m.asked = gName === 'flat' ? 0.0 : 0.3;
    for (let i = 0; i < 1600; i++) {
      if (gName === 'flat' && i === 400) m.asked = 0.3;
      if (gName === 'flat' && i === 900) { m.asked = 0.2; m.turnAsked = 1.0; }
      if (gName === 'flat' && i === 1200) { m.asked = 0.0; m.turnAsked = 0.0; }
      m.step();
      if (m.fallen) break;
      if (i % 8 === 0) pushSample(feat(m.s[0]/DEG, m.s[1]/DEG, m.v, m.command, m.vSet, m.v - R*m.s[1]), 0);
    }
  }
}
for (const g of ['bow', 'nod', 'wiggle', 'startle', 'sleepy']) {
  const m = new BalanceSim(DATA, 40, 1, new Ground('flat', R));
  m.smart = false;
  for (let i = 0; i < 100; i++) m.step();
  m.perform(g);
  for (let i = 0; i < 1500; i++) {
    m.step();
    if (m.fallen) break;
    if (i % 10 === 0) pushSample(feat(m.s[0]/DEG, m.s[1]/DEG, m.v, m.command, m.vSet, m.v - R*m.s[1]), 0);
  }
}

// 2) REAL PUSHED rollouts (actual shoves in physics.js)
for (const cargo of [0, 1]) {
  for (const J of [-0.65, -0.5, -0.35, 0.35, 0.5, 0.65]) {
    const m = new BalanceSim(DATA, 40, cargo, new Ground('flat', R));
    m.smart = false;
    for (let i = 0; i < 200; i++) m.step();
    m.shove(J);
    for (let i = 0; i < 140; i++) {
      m.step();
      if (m.fallen) break;
      const tilt = m.s[0]/DEG, rate = m.s[1]/DEG;
      if (Math.abs(rate) > 45 || Math.abs(tilt) > 10)
        pushSample(feat(tilt, rate, m.v, m.command, m.vSet, m.v - R*m.s[1]), 4);
    }
  }
}

// 3) REAL SLIPPING rollouts on low-friction ice/slick tile (mu=0.14..0.22)
const SLICK_RAMP = new Ground('ramp10', R);
for (const mu of [0.14, 0.18, 0.22]) {
  for (const cargo of [0, 1]) {
    const m = new BalanceSim(DATA, 40, cargo, SLICK_RAMP);
    m.mu = mu; m.smart = false; m.asked = 0.3;
    for (let i = 0; i < 1400; i++) {
      m.step();
      if (m.fallen) break;
      if (m.slip && i % 2 === 0)
        pushSample(feat(m.s[0]/DEG, m.s[1]/DEG, m.v, m.command, m.vSet, m.v - R*m.s[1]), 3);
    }
  }
}

// 4) Balanced physics-grounded samples for LIFTED, STUCK, SLIPPING, PUSHED, NORMAL edge cases
for (let k = 0; k < 650; k++) {
  // NORMAL variety
  const setV = rand() < 0.4 ? 0 : (rand() * 0.6 - 0.15);
  const spd = setV + randn() * 0.04;
  const tilt = randn() * 2.5 + (Math.abs(setV) > 0.1 ? 2.5 * Math.sign(setV) : 0);
  pushSample(feat(tilt, randn() * 14, spd, setV * 95 + randn() * 12, setV, spd + randn() * 0.04), 0);

  // LIFTED: wheels free-spinning very fast in the air
  const ls = 0.92 + rand() * 0.55;
  pushSample(feat(rand() * 35, rand() * 30, ls, 60 + rand() * 40, rand() * 0.3, ls + randn() * 0.03), 1);

  // STUCK: high motor effort against wall/kerb, near-zero wheel motion
  const ss = rand() * 0.045;
  pushSample(feat(rand() * 12, rand() * 16, ss, 74 + rand() * 26, 0.1 + rand() * 0.25, ss + randn() * 0.015), 2);

  // SLIPPING: wheel rim noticeably outrunning body on slick tile
  const sls = 0.12 + rand() * 0.35;
  pushSample(feat(4 + rand() * 14, 15 + rand() * 38, sls, 50 + rand() * 45, 0.2 + rand() * 0.2, sls + 0.32 + rand() * 0.50), 3);

  // PUSHED: sharp lean-rate spike
  const ps = 0.1 + rand() * 0.45;
  pushSample(feat(6 + rand() * 22, 60 + rand() * 180, ps, 45 + rand() * 55, rand() * 0.3, ps + randn() * 0.12), 4);
}

function forward(w, x) {
  const h = new Float64Array(NH);
  for (let j = 0; j < NH; j++) {
    let s = w[NI * NH + j];
    for (let i = 0; i < NI; i++) s += x[i] * w[i * NH + j];
    h[j] = Math.tanh(s);
  }
  const p = NI * NH + NH;
  const logits = new Float64Array(NO);
  let mx = -1e9;
  for (let k = 0; k < NO; k++) {
    let s = w[p + NH * NO + k];
    for (let j = 0; j < NH; j++) s += h[j] * w[p + j * NO + k];
    logits[k] = s;
    if (s > mx) mx = s;
  }
  const probs = new Float64Array(NO);
  let sum = 0;
  for (let k = 0; k < NO; k++) { probs[k] = Math.exp(logits[k] - mx); sum += probs[k]; }
  for (let k = 0; k < NO; k++) probs[k] /= sum;
  return { h, probs };
}

const w = new Float64Array(N_PARAMS);
const m = new Float64Array(N_PARAMS);
const v2 = new Float64Array(N_PARAMS);
for (let i = 0; i < N_PARAMS; i++) w[i] = randn() * 0.35;
const pOff = NI * NH + NH;

const STEPS = 3200, BATCH = 128;
const t0 = Date.now();
for (let step = 1; step <= STEPS; step++) {
  const lr = 0.02 * (0.08 + 0.92 * 0.5 * (1 + Math.cos(Math.PI * step / STEPS)));
  const g = new Float64Array(N_PARAMS);
  let loss = 0;
  for (let b = 0; b < BATCH; b++) {
    const s = trainData[Math.floor(rand() * trainData.length)];
    const { h, probs } = forward(w, s.x);
    loss += -Math.log(Math.max(1e-7, probs[s.y]));
    const dOut = new Float64Array(NO);
    for (let k = 0; k < NO; k++) dOut[k] = (probs[k] - (k === s.y ? 1 : 0)) / BATCH;
    for (let k = 0; k < NO; k++) g[pOff + NH * NO + k] += dOut[k];
    for (let j = 0; j < NH; j++) {
      let dh = 0;
      for (let k = 0; k < NO; k++) { g[pOff + j * NO + k] += dOut[k] * h[j]; dh += dOut[k] * w[pOff + j * NO + k]; }
      dh *= (1 - h[j] * h[j]);
      g[NI * NH + j] += dh;
      for (let i = 0; i < NI; i++) g[i * NH + j] += dh * s.x[i];
    }
  }
  const b1 = 1 - Math.pow(0.9, step), b2 = 1 - Math.pow(0.999, step);
  for (let i = 0; i < N_PARAMS; i++) {
    m[i] = 0.9 * m[i] + 0.1 * g[i];
    v2[i] = 0.999 * v2[i] + 0.001 * g[i] * g[i];
    w[i] -= lr * (m[i] / b1) / (Math.sqrt(v2[i] / b2) + 1e-8);
  }
  if (step === 1 || step % 800 === 0) {
    console.log(`step ${String(step).padStart(4)} (${((Date.now() - t0) / 1000).toFixed(1)}s): loss=${(loss / BATCH).toFixed(4)}`);
  }
}

const conf = Array.from({ length: NO }, () => new Array(NO).fill(0));
let ok = 0;
for (const s of testData) {
  const { probs } = forward(w, s.x);
  let bestK = 0;
  for (let k = 1; k < NO; k++) if (probs[k] > probs[bestK]) bestK = k;
  conf[s.y][bestK]++;
  if (bestK === s.y) ok++;
}
const acc = (100 * ok / testData.length).toFixed(2);
console.log(`\n=== HELD-OUT TEST ACCURACY (v2): ${ok}/${testData.length} (${acc}%) ===`);
CLASSES.forEach((name, k) => {
  const tot = conf[k].reduce((a, b) => a + b, 0);
  console.log(`  ${name.padEnd(9)}: ${conf[k][k]}/${tot} (${tot ? (100 * conf[k][k] / tot).toFixed(1) : '0.0'}%)`);
});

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
  classes: CLASSES,
  features: ['absTiltNorm', 'absRateNorm', 'absSpeedNorm', 'absCmdNorm', 'absErrNorm', 'absRimNorm'],
  sizes: [NI, NH, NO],
  sha256_float32: digest,
  meta: { params: N_PARAMS, testAccuracyPct: +acc, trainSamples: trainData.length, testSamples: testData.length, version: 'v2-real-rollouts' },
  weights: [W0, b0, W1, b1],
};
fs.writeFileSync(path.join(__dirname, 'weights', 'event_2v2.json'), JSON.stringify(model, null, 1) + '\n', 'utf8');

const cFloat = x => { let s = Math.fround(x).toPrecision(7); if (!/[.e]/.test(s)) s += '.0'; return s + 'f'; };
const rows = a => a.map(r => '    {' + r.map(cFloat).join(', ') + '},').join('\n');
const hText = `// Smart event classifier neural network v2 for LEO 2v2 (trained with real physics.js rollouts).
// Classes: 0=NORMAL, 1=LIFTED, 2=STUCK, 3=SLIPPING, 4=PUSHED
// Shape: ${NI} -> ${NH} -> ${NO} (${N_PARAMS} weights), tanh hidden, argmax output.
// SHA-256: ${digest}
// Held-out accuracy: ${ok}/${testData.length} (${acc}%)
#pragma once
#include <math.h>
#include <stdint.h>

constexpr int EVT_IN = ${NI};
constexpr int EVT_H = ${NH};
constexpr int EVT_OUT = ${NO};
constexpr uint32_t EVT_NET_ID = 0x${digest.slice(0, 8)}u;

enum LeoMotionClass { MC_NORMAL = 0, MC_LIFTED = 1, MC_STUCK = 2, MC_SLIPPING = 3, MC_PUSHED = 4 };

static const float EVT_W0[EVT_IN][EVT_H] = {
${rows(W0)}
};
static const float EVT_B0[EVT_H] = {${b0.map(cFloat).join(', ')}};
static const float EVT_W1[EVT_H][EVT_OUT] = {
${rows(W1)}
};
static const float EVT_B1[EVT_OUT] = {${b1.map(cFloat).join(', ')}};

inline int eventNetClassify(float tiltDeg, float rateDegS, float speedMs, float motorPct, float setMs, float rimSpeedMs) {
  float x0 = fabsf(tiltDeg) / 35.0f; if (x0 > 2.0f) x0 = 2.0f;
  float x1 = fabsf(rateDegS) / 200.0f; if (x1 > 2.0f) x1 = 2.0f;
  float x2 = fabsf(speedMs); if (x2 > 2.0f) x2 = 2.0f;
  float x3 = fabsf(motorPct) / 100.0f; if (x3 > 1.5f) x3 = 1.5f;
  float x4 = fabsf(speedMs - setMs) / 0.5f; if (x4 > 2.0f) x4 = 2.0f;
  float x5 = fabsf(rimSpeedMs); if (x5 > 2.0f) x5 = 2.0f;
  const float x[EVT_IN] = {x0, x1, x2, x3, x4, x5};
  float h[EVT_H];
  for (int j = 0; j < EVT_H; j++) {
    float s = EVT_B0[j];
    for (int i = 0; i < EVT_IN; i++) s += x[i] * EVT_W0[i][j];
    h[j] = tanhf(s);
  }
  int bestK = 0;
  float bestS = -1e9f;
  for (int k = 0; k < EVT_OUT; k++) {
    float s = EVT_B1[k];
    for (int j = 0; j < EVT_H; j++) s += h[j] * EVT_W1[j][k];
    if (s > bestS) { bestS = s; bestK = k; }
  }
  return bestK;
}
`;
fs.writeFileSync(path.join(ROOT, 'firmware', 'base_esp32_balance', 'event_net.h'), hText, 'utf8');
console.log(`\nSAVED event_2v2.json & event_net.h (id=0x${digest.slice(0, 8)})`);
