// The tuning page: one file of plain HTML, CSS and JavaScript. No internet is needed.
// The settings are not written here: the page asks GET /settings, which is made from settings.h.
// Try it on a PC without the robot: node tools/firmware_test/tuner_demo.js
#pragma once
#include <Arduino.h>

static const char TUNER_PAGE[] PROGMEM = R"LEO(<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>LEO tuning</title>
<link rel="icon" href="data:,">
<style>
:root{--bg:#10141a;--card:#1a2029;--line:#2c3542;--text:#e8edf4;--soft:#9aa7b8;--blue:#4c9dff;--green:#3fbf7f;--red:#e5484d;--amber:#f0b24b}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font:16px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
button,input{font:inherit;color:inherit}
button{min-height:46px;padding:8px 14px;border:1px solid var(--line);border-radius:10px;background:#252e3b;cursor:pointer;touch-action:manipulation}
button:active{filter:brightness(1.3)}
button:disabled{opacity:.4;cursor:default}
header{position:sticky;top:0;z-index:20;background:#141a22;border-bottom:1px solid var(--line);padding:8px 12px}
.bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;max-width:1180px;margin:0 auto}
.who{flex:1 1 150px;min-width:0}
#stateWord{font-size:22px;font-weight:700}
#stateMore{display:block;font-size:13px;color:var(--soft)}
#batt{font-weight:600;white-space:nowrap}
.go{display:flex;gap:8px;flex:0 1 380px}
.go button{flex:1;min-height:54px;font-weight:700;font-size:17px}
#start{background:#1d5c40;border-color:#2f8a61}
#off{background:var(--red);border-color:#ff7a7e;color:#fff}
#warn,#lost{max-width:1180px;margin:6px auto 0;font-size:14px;padding:5px 10px;border-radius:8px}
#warn{background:#43351a;color:#ffd58a}
#lost{background:#5a1f22;color:#ffd0d1;font-weight:600}
#mini{display:none;max-width:1180px;margin:6px auto 0;align-items:center;gap:10px;font-size:13px;color:var(--soft)}
#mini canvas{flex:1;min-width:0;height:36px}
[hidden]{display:none!important}
main{max-width:1180px;margin:0 auto;padding:10px;display:grid;gap:10px;grid-template-columns:minmax(0,1fr)}
@media(min-width:900px){
 main{grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:start}
 #check{grid-column:1/-1}
}
.col{display:grid;gap:10px;grid-template-columns:minmax(0,1fr)}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px}
h2{margin:0 0 8px;font-size:17px}
.note{color:var(--soft);font-size:13px;margin:4px 0}
.graph{margin-bottom:6px}
.graph div{display:flex;justify-content:space-between;font-size:14px;color:var(--soft)}
.graph b{color:var(--text);font-variant-numeric:tabular-nums}
.graph canvas{width:100%;height:84px;display:block;background:#12171e;border-radius:8px}
.score{display:flex;align-items:baseline;gap:18px;flex-wrap:wrap}
#score{font-size:56px;font-weight:800;line-height:1.1;font-variant-numeric:tabular-nums}
#best{font-size:22px;font-weight:700;color:var(--green)}
.row{display:flex;flex-wrap:wrap;gap:8px}
.row>button{flex:1 1 130px}
.slot{display:grid;grid-template-columns:1fr auto auto;gap:8px;align-items:center;margin-top:8px}
#lock{width:100%;min-height:58px;font-size:19px;font-weight:700;background:#1c4a80;border-color:var(--blue)}
#saved{margin:8px 0 0;font-weight:600}
.set{padding:10px 0;border-top:1px solid var(--line)}
.set:first-of-type{border-top:0}
.name{display:flex;justify-content:space-between;gap:8px;align-items:center;font-weight:600}
.help{color:var(--soft);font-size:13px;margin:2px 0 6px}
.ctl{display:flex;gap:8px;align-items:center}
.ctl input[type=range]{flex:1;min-width:0;height:44px;margin:0;accent-color:var(--blue);touch-action:pan-y}
.ctl button{width:46px;padding:0;font-size:22px;flex:none}
.num{width:76px;min-height:46px;text-align:center;background:#12171e;border:1px solid var(--line);border-radius:10px;flex:none}
.reset{min-height:32px;padding:2px 10px;font-size:13px;font-weight:400;color:var(--soft)}
.reset:disabled{visibility:hidden}
.switch{display:flex;align-items:center;gap:10px;min-height:46px;cursor:pointer}
.switch input{appearance:none;-webkit-appearance:none;width:62px;height:34px;margin:0;border-radius:17px;background:#3a4453;position:relative;flex:none;cursor:pointer}
.switch input:before{content:"";position:absolute;width:28px;height:28px;left:3px;top:3px;border-radius:50%;background:#fff;transition:left .15s}
.switch input:checked{background:var(--blue)}
.switch input:checked:before{left:31px}
#checks{display:grid;gap:10px;grid-template-columns:repeat(auto-fill,minmax(min(100%,320px),1fr))}
.item{border:1px solid var(--line);border-radius:12px;padding:10px}
.item.ok{border-color:var(--green);background:#17271f}
.live{font-size:26px;font-weight:700;font-variant-numeric:tabular-nums;margin:4px 0}
.done{display:flex;gap:8px;align-items:center;min-height:40px;color:var(--soft);cursor:pointer}
.done input{width:24px;height:24px;accent-color:var(--green)}
body.lost main{opacity:.35;pointer-events:none;filter:grayscale(1)}
#ask{position:fixed;inset:0;z-index:10;background:#000a;display:flex;align-items:flex-end;justify-content:center;padding:14px}
#ask .card{width:100%;max-width:420px}
@media(min-width:600px){#ask{align-items:center}}
#toast{position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:30;background:#eef2f8;color:#10141a;padding:10px 16px;border-radius:10px;max-width:92%;font-weight:600}
a.button{display:block;text-align:center;padding:12px;border:1px solid var(--line);border-radius:10px;background:#252e3b;color:var(--text);text-decoration:none}
</style>
</head>
<body>
<header>
 <div class="bar">
  <div class="who"><span id="stateWord">Connecting</span><span id="stateMore">waiting for LEO</span></div>
  <span id="batt"></span>
  <div class="go"><button id="start" disabled>Start balancing</button><button id="off">Motors off</button></div>
 </div>
 <div id="warn" hidden></div>
 <div id="lost" hidden>No connection to LEO. The numbers are old. Check the Wi-Fi. If he is moving, hold him and switch him off.</div>
 <div id="mini"><span>Lean</span><canvas id="cMini"></canvas><span id="miniScore"></span></div>
</header>

<main>
 <div class="col">
  <section class="card" id="graphs">
   <h2>Live, last 10 seconds</h2>
   <div class="graph"><div><span>Lean (degrees, + forward)</span><b id="vLean">-</b></div><canvas id="cLean"></canvas></div>
   <div class="graph"><div><span>Speed (m/s)</span><b id="vSpeed">-</b></div><canvas id="cSpeed"></canvas></div>
   <div class="graph"><div><span>Motor power (%)</span><b id="vPower">-</b></div><canvas id="cPower"></canvas></div>
  </section>

  <section class="card">
   <h2>Wobble score (lower is better)</h2>
   <div class="score"><span id="score">-</span><span>Best so far: <span id="best">-</span></span></div>
   <div class="note" id="scoreNote"></div>
   <div class="note">10 points for each degree of shaking, plus 1 point for each cm he wanders. Measured over 10 seconds of balancing. For a fair score, do not drive or touch him.</div>
   <button id="bestReset" class="reset">Forget best score</button>
  </section>

  <section class="card">
   <h2>Compare two sets</h2>
   <div class="note">Keep a set, change some sliders, keep the other one. Then switch and watch. "First check" switches are not part of a set.</div>
   <div class="slot"><span id="tA">A: empty</span><button id="keepA">Keep as A</button><button id="useA">Use A</button></div>
   <div class="slot"><span id="tB">B: empty</span><button id="keepB">Keep as B</button><button id="useB">Use B</button></div>
  </section>

  <section class="card">
   <button id="lock">Lock it in</button>
   <div id="saved"></div>
  </section>

  <section class="card">
   <h2>Actions</h2>
   <div class="row">
    <button id="cal">Calibrate balance angle</button>
    <button id="getup">Get up</button>
    <button id="crouch">Crouch</button>
    <button id="stand">Stand</button>
    <button id="sway">Sway</button>
    <button id="halt">Stop moving</button>
   </div>
   <div id="demo" hidden>
    <div class="note">Demo only: shove the simulated robot.</div>
    <div class="row"><button id="pushB">Push backward</button><button id="pushF">Push forward</button></div>
   </div>
  </section>

  <section class="card">
   <h2>Recording</h2>
   <div class="note" id="recNote"></div>
   <a class="button" id="download" href="/recording.csv" download="leo_recording.csv">Download recording</a>
  </section>
 </div>

 <div class="col" id="groups"></div>

 <section class="card" id="check">
  <h2>First check: are the directions right?</h2>
  <div class="note">Do this once, with LEO on a stand and the motors off. If a direction is wrong, flip its switch. Then tick it off.</div>
  <div id="checks"></div>
 </section>
</main>

<div id="ask" hidden><div class="card"><h2 id="askTitle"></h2><p id="askText"></p><div class="row"><button id="askNo">Cancel</button><button id="askYes"></button></div></div></div>
<div id="toast" hidden></div>

<script>
"use strict";
const $ = id => document.getElementById(id);
const STATES = ["Resting", "Balancing", "Fallen", "Getting up"];
const LOW_VOLTS = 10.5;
let S = [];                 // the settings, in the order of settings.h
let live = null;            // the last answer of /live
let lastOk = 0, seq = 0, failed = false;
const pending = new Map();  // setting -> value still to send
const touched = [];         // when the user last changed a setting
let toldOff = 0;            // when this page last pressed Motors off
let selfOff = false;        // he switched his motors off by himself
let graph = [];             // last 500 points: [lean, speed, power]
let calm = [];              // points of undisturbed balancing, for the score
let score = null;

function load(key, other) { try { const v = JSON.parse(localStorage.getItem(key)); return v === null ? other : v; } catch (e) { return other; } }
function keep(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) {} }
let best = load("leoBest", null);
const slots = { A: load("leoA", null), B: load("leoB", null) };
const ticks = load("leoTicks", {});

let toastTimer;
function toast(text) { $("toast").textContent = text; $("toast").hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => $("toast").hidden = true, 3500); }

// ---- talking to the board ----
async function get(url, options, wait) {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), wait || 2500);
  try { const r = await fetch(url, Object.assign({ signal: stop.signal, cache: "no-store" }, options)); return await r.json(); }
  finally { clearTimeout(timer); }
}
async function order(name, value, index) {
  try {
    const a = await get("/order", { method: "POST", body: new URLSearchParams({ name: name, value: value || 0, index: index || 0 }) });
    if (!a.ok) toast(a.why || "LEO did not accept that.");
    return a.ok;
  } catch (e) { toast("That did not reach LEO."); return false; }
}

// ---- settings ----
const decimals = v => (String(Math.round(v * 1000) / 1000).split(".")[1] || "").length;
const show = (s, v) => v.toFixed(Math.max(decimals(s.step), decimals(s.start)));
const isSwitch = s => s.lo === 0 && s.hi === 1 && s.step === 1;
const same = (a, b) => Math.abs(a - b) < 0.0005;

function paint(i) {
  const s = S[i];
  if (isSwitch(s)) { s.box.checked = s.value > 0.5; s.word.textContent = s.value > 0.5 ? "On" : "Off"; }
  else { s.range.value = s.value; if (document.activeElement !== s.num) s.num.value = show(s, s.value); }
  s.back.disabled = same(s.value, s.start);
}
let sending = false;
async function pump() {
  if (sending) return;
  sending = true;
  while (pending.size) {
    const [i, v] = pending.entries().next().value;
    pending.delete(i);
    await order("set", v, i);
    touched[i] = Date.now();
    await new Promise(r => setTimeout(r, 80));
  }
  sending = false;
}
function setValue(i, v) {
  const s = S[i];
  if (!isFinite(v)) { paint(i); return; }
  v = Math.min(s.hi, Math.max(s.lo, v));
  s.value = v; touched[i] = Date.now();
  paint(i); pending.set(i, v); pump(); restartScore(); drawSlots();
}
const step = (s, v) => Math.round(Math.round(v / s.step) * s.step * 1000) / 1000;

function make(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }

function control(s, i) {
  const box = make("div", "set"), name = make("div", "name", s.label);
  s.back = make("button", "reset", isSwitch(s) ? "Reset" : "Reset to " + show(s, s.start));
  s.back.onclick = () => setValue(i, s.start);
  name.append(s.back);
  box.append(name, make("div", "help", s.help));
  if (isSwitch(s)) {
    const label = make("label", "switch");
    s.box = make("input"); s.box.type = "checkbox"; s.box.setAttribute("aria-label", s.label); s.word = make("span");
    s.box.onchange = () => setValue(i, s.box.checked ? 1 : 0);
    label.append(s.box, s.word); box.append(label);
  } else {
    const row = make("div", "ctl"), minus = make("button", "", "\u2212"), plus = make("button", "", "+");
    s.range = make("input"); s.range.type = "range"; s.range.min = s.lo; s.range.max = s.hi; s.range.step = "any";
    s.num = make("input", "num"); s.num.type = "number"; s.num.min = s.lo; s.num.max = s.hi; s.num.step = "any"; s.num.inputMode = "decimal";
    s.range.setAttribute("aria-label", s.label); s.num.setAttribute("aria-label", s.label + " value");
    minus.setAttribute("aria-label", s.label + " down"); plus.setAttribute("aria-label", s.label + " up");
    s.range.oninput = () => setValue(i, step(s, +s.range.value));
    s.num.onchange = () => { setValue(i, parseFloat(s.num.value)); s.num.value = show(s, s.value); };
    minus.onclick = () => setValue(i, Math.round((s.value - s.step) * 1000) / 1000);
    plus.onclick = () => setValue(i, Math.round((s.value + s.step) * 1000) / 1000);
    row.append(minus, s.range, plus, s.num); box.append(row);
  }
  return box;
}

// The first check: a switch with its live number or test button
const PROBE = {
  flipML: { test: 0, text: "Test left wheel", value: d => "count " + d.countL },
  flipMR: { test: 1, text: "Test right wheel", value: d => "count " + d.countR },
  flipEL: { value: d => "count " + d.countL },
  flipER: { value: d => "count " + d.countR },
  flipPitch: { value: d => "lean " + d.lean.toFixed(1) + "\u00b0" },
  flipRoll: { value: d => "side tilt " + d.roll.toFixed(1) + "\u00b0" },
  flipYaw: { value: d => "turning " + d.yaw.toFixed(0) + " \u00b0/s" }
};

function build(list) {
  S = list;
  $("groups").textContent = ""; $("checks").textContent = "";
  const cards = {};
  S.forEach((s, i) => {
    if (s.group === "First check") {
      const item = make("div", "item"), probe = PROBE[s.key];
      item.append(control(s, i));
      if (probe) {
        s.live = make("div", "live", "-"); s.probe = probe; item.append(s.live);
        if (probe.test !== undefined) {
          const b = make("button", "", probe.text);
          b.onclick = () => {
            if (live && (live.state === 1 || live.state === 3 || live.enabled)) toast("Press Motors off first.");
            else order("test", 20, probe.test);
          };
          item.append(b);
        }
      }
      const done = make("label", "done"), tick = make("input");
      tick.type = "checkbox"; tick.checked = !!ticks[s.key];
      item.classList.toggle("ok", tick.checked);
      tick.onchange = () => { ticks[s.key] = tick.checked; keep("leoTicks", ticks); item.classList.toggle("ok", tick.checked); };
      done.append(tick, "Checked"); item.append(done);
      $("checks").append(item);
    } else {
      if (!cards[s.group]) { cards[s.group] = make("section", "card"); cards[s.group].append(make("h2", "", s.group)); $("groups").append(cards[s.group]); }
      cards[s.group].append(control(s, i));
    }
    paint(i);
  });
  drawSlots();
}

// ---- wobble score ----
function restartScore() { calm = []; score = null; }
function measure() {
  if (calm.length < 500) { score = null; return; }
  let mean = 0, sq = 0, pos = 0, lo = 0, hi = 0;
  for (const p of calm) mean += p[0] / calm.length;
  for (const p of calm) { sq += (p[0] - mean) * (p[0] - mean); pos += p[1] * 0.02; lo = Math.min(lo, pos); hi = Math.max(hi, pos); }
  score = 10 * Math.sqrt(sq / calm.length) + 100 * (hi - lo);
  if (best === null || score < best) { best = score; keep("leoBest", best); }
}
function drawScore() {
  $("score").textContent = score === null ? "-" : score.toFixed(1);
  $("best").textContent = best === null ? "-" : best.toFixed(1);
  $("scoreNote").textContent = !live || live.state !== 1 ? "He has to be balancing to get a score." :
    score === null ? "Measuring. " + Math.ceil((500 - calm.length) / 50) + " seconds to go." : "Score of the last 10 seconds.";
  $("miniScore").textContent = "Score " + (score === null ? "-" : score.toFixed(1));
}
$("bestReset").onclick = () => { best = null; keep("leoBest", null); drawScore(); };

// ---- slots A and B ----
const inSet = s => s.group !== "First check";
const differences = slot => S.filter(s => inSet(s) && slot.v[s.key] !== undefined && !same(slot.v[s.key], s.value)).length;
function drawSlots() {
  for (const n of ["A", "B"]) {
    const slot = slots[n];
    $("use" + n).disabled = !slot || !S.length;
    if (!slot) { $("t" + n).textContent = n + ": empty"; continue; }
    const d = differences(slot);
    $("t" + n).textContent = n + ": " + (slot.score === null ? "no score yet" : "score " + slot.score.toFixed(1)) + (d ? ", " + d + " different" : ", in use now");
  }
}
for (const n of ["A", "B"]) {
  $("keep" + n).onclick = () => {
    if (!S.length) return;
    const v = {};
    S.forEach(s => { if (inSet(s)) v[s.key] = s.value; });
    slots[n] = { v: v, score: score }; keep("leo" + n, slots[n]); drawSlots(); toast("Kept as " + n + ".");
  };
  $("use" + n).onclick = () => {
    const slot = slots[n];
    S.forEach((s, i) => { if (inSet(s) && slot.v[s.key] !== undefined && !same(slot.v[s.key], s.value)) setValue(i, slot.v[s.key]); });
    toast("Using set " + n + ".");
  };
}

// ---- graphs ----
function draw(id, column, floor, line) {
  const c = $(id), w = c.clientWidth, h = c.clientHeight, r = window.devicePixelRatio || 1;
  if (!w) return;
  if (c.width !== Math.round(w * r)) { c.width = Math.round(w * r); c.height = Math.round(h * r); }
  const g = c.getContext("2d");
  g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h);
  let most = floor;
  for (const p of graph) most = Math.max(most, Math.abs(p[column]));
  g.strokeStyle = "#3a4555"; g.lineWidth = 1; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
  g.strokeStyle = line; g.lineWidth = 1.8; g.beginPath();
  graph.forEach((p, k) => {
    const x = w - (graph.length - 1 - k) * w / 499, y = h / 2 - p[column] / most * (h / 2 - 3);
    if (k) g.lineTo(x, y); else g.moveTo(x, y);
  });
  g.stroke();
  if (h > 50) { g.fillStyle = "#9aa7b8"; g.font = "11px sans-serif"; const t = +most.toFixed(2); g.fillText("+" + t, 4, 12); g.fillText("-" + t, 4, h - 4); }
}
function drawGraphs() {
  draw("cLean", 0, 3, "#4c9dff"); draw("cSpeed", 1, 0.1, "#3fbf7f"); draw("cPower", 2, 20, "#f0b24b"); draw("cMini", 0, 3, "#4c9dff");
  const p = graph[graph.length - 1];
  if (p) { $("vLean").textContent = p[0].toFixed(1); $("vSpeed").textContent = p[1].toFixed(2); $("vPower").textContent = p[2].toFixed(0); }
}
// a small lean graph in the top bar while the big ones are out of sight
let away = false;
function checkAway() {
  const now = $("graphs").getBoundingClientRect().bottom < document.querySelector("header").offsetHeight + 40;
  if (now !== away) { away = now; $("mini").style.display = now ? "flex" : "none"; drawGraphs(); }
}
addEventListener("scroll", checkAway);
addEventListener("resize", () => { checkAway(); drawGraphs(); });

// ---- the screen ----
function warnings(d) {
  const w = [], floorUsed = !S.some(s => s.key === "floor" && s.value < 0.5);
  if (selfOff) w.push("Motors switched off: he was picked up or a wheel is stuck (or he was told to stop by voice).");
  if (!d.imuOk) w.push("Motion sensor not working.");
  if (d.volts > 0 && d.volts < LOW_VOLTS) w.push("Battery low: charge it now.");
  if (!d.frontOk) w.push("Front laser not working.");
  if (floorUsed && !d.floorOk) w.push("Floor laser not working.");
  if (!floorUsed) w.push("Floor laser is off: nothing stops him at stairs.");
  if (d.ahead) w.push("Something in front: he will not drive forward.");
  if (d.drop) w.push("Stairs or a hole ahead: he will not drive forward.");
  if (d.low) w.push("Something low on the floor: he will not drive forward.");
  return w.join(" ");
}
function render() {
  const d = live, lost = Date.now() - lastOk > 2500;
  document.body.classList.toggle("lost", lost && failed);
  $("lost").hidden = !(lost && failed);
  if (!d) return;
  $("stateWord").textContent = STATES[d.state] || "?";
  $("stateMore").textContent = d.state === 0 ? (d.enabled ? "hold him upright to start" : "motors off") :
    d.state === 1 ? "standing by himself" : d.state === 2 ? "lying down, motors off" : "do not touch";
  $("batt").textContent = d.volts > 0 ? d.volts.toFixed(1) + " V" : "no battery wire";
  $("batt").style.color = d.volts > 0 && d.volts < LOW_VOLTS ? "var(--red)" : "";
  const w = warnings(d);
  $("warn").textContent = w; $("warn").hidden = !w;
  $("start").disabled = lost || d.state === 1 || d.state === 3;
  $("cal").disabled = d.state !== 1;
  $("getup").disabled = d.state !== 2;
  $("sway").disabled = d.state !== 1;
  $("saved").textContent = d.savePending ? (d.state === 1 ? "Waiting: he stores it as soon as he stops balancing." : "Storing...") :
    d.saved ? "\u2713 Saved on the board" : "Not saved yet: changes are lost when he is switched off.";
  $("saved").style.color = d.saved && !d.savePending ? "var(--green)" : "var(--amber)";
  const seconds = (d.rec * 0.004).toFixed(1);
  $("recNote").textContent = d.rec ? seconds + " seconds stored" + (d.recording ? ", still recording. To download, he must not be balancing: hold him and press Motors off." : ", stopped. It is kept until he balances again.") : "Nothing recorded yet. It records while he balances.";
  S.forEach(s => { if (s.live) s.live.textContent = s.probe.value(d); });
  drawScore();
}

function takeValues(values) {
  values.forEach((v, i) => {
    const s = S[i];
    if (!s || pending.has(i) || Date.now() - (touched[i] || 0) < 900 || same(v, s.value)) return;
    s.value = v; paint(i); restartScore(); drawSlots();          // changed on the board, for example by calibrating
  });
}

async function poll() {
  try {
    if (!S.length || failed) {                                   // first time, and again after a lost connection
      const a = await get("/settings");
      build(a.settings); $("demo").hidden = !a.demo; failed = false; graph = []; seq = 0;
    }
    const first = seq === 0, d = await get("/live?after=" + seq);
    if (d.seq - seq > d.points.length) restartScore();           // points were missed
    if (d.enabled) selfOff = false;
    else if (live && live.enabled && live.state === 1 && Date.now() - toldOff > 3000) selfOff = true;
    seq = d.seq; live = d; lastOk = Date.now();
    takeValues(d.set);
    graph = graph.concat(d.points).slice(-500);
    if (d.state !== 1) restartScore();
    else if (!first) { calm = calm.concat(d.points).slice(-500); measure(); }
    for (const n of ["A", "B"]) if (slots[n] && score !== null && !differences(slots[n])) { slots[n].score = score; keep("leo" + n, slots[n]); drawSlots(); }
    render(); drawGraphs();
  } catch (e) { failed = true; restartScore(); render(); }
  setTimeout(poll, 200);
}

// ---- buttons ----
let yes = null;
function ask(title, text, button, then) { $("askTitle").textContent = title; $("askText").textContent = text; $("askYes").textContent = button; yes = then; $("ask").hidden = false; }
$("askNo").onclick = () => { $("ask").hidden = true; };
$("askYes").onclick = () => { $("ask").hidden = true; yes(); };
$("start").onclick = () => ask("Hold him upright", "Hold LEO upright and still. After about 1 second the motors start and he balances.", "I am holding him", () => order("on"));
$("off").onclick = () => { $("ask").hidden = true; toldOff = Date.now(); order("off"); };
$("download").onclick = e => {
  if (live && live.recording) { e.preventDefault(); toast("He is still recording. Hold him, press Motors off, wait a second and try again."); }
};
$("lock").onclick = () => order("save");
$("cal").onclick = () => ask("Calibrate balance angle", "He must be empty, on a flat floor, and standing still for 10 seconds. The lean he has now becomes the balance angle.", "Calibrate", async () => { if (await order("cal")) toast("Sent. If it worked, the Balance angle number changes."); });
$("getup").onclick = () => ask("Get up", "Clear the space around him. He throws himself up with full power.", "Get up", () => order("getup"));
$("crouch").onclick = () => order("height", 58);
$("stand").onclick = () => order("height", 40);
$("sway").onclick = () => order("gesture", 1);
$("halt").onclick = () => order("stop");
$("pushF").onclick = () => order("push", 0.25);
$("pushB").onclick = () => order("push", -0.25);

drawSlots(); drawScore(); poll();
</script>
</body>
</html>
)LEO";
