// Try the tuning page on a PC, without the robot: node tuner_demo.js, then open http://localhost:8123
// The page comes from firmware/base_esp32_balance/tuner_page.h. The answers come from the simulated robot,
// driven in real time by the real control code. Only this computer can reach it.
const http = require('http'), fs = require('fs'), path = require('path');
const { Robot, F } = require('./run.js');
const FW = path.join(__dirname, '..', '..', 'firmware', 'base_esp32_balance'), PORT = 8123;

// the settings, read from settings.h
const SETTING = [...fs.readFileSync(path.join(FW, 'settings.h'), 'utf8').matchAll(/^ {2}\{"([\w.]+)", "([^"]*)", "([^"]*)", "([^"]*)", (-?[\d.]+)f?, (-?[\d.]+)f?, (-?[\d.]+)f?, (-?[\d.]+)f?\},/gm)]
  .map(q => ({ key: q[1], group: q[2], label: q[3], help: q[4], lo: +q[5], hi: +q[6], step: +q[7], start: +q[8] }));
const set = {}; for (const s of SETTING) set[s.key] = s.start;
let stored = JSON.stringify(set), savePending = false;

let robot, askCrouch = 40;
const test = { until: 0, wheel: 0, speed: 0 }, extra = [0, 0];       // counts made by the wheel test
function apply() {
  const c = robot.c;
  for (const k of ['base', 'strength', 'damping', 'hold', 'speedCap', 'accel', 'levelGain', 'swayDeg']) c[k] = set[k];
  c.smart = !!set.smart; robot.eyes.stopAt = set.stopAt; c.turn.kp = set['turn.kp']; c.turn.ki = set['turn.ki'];
}
function newRobot() { robot = new Robot({ noise: 1 }); robot.c.askCrouch = askCrouch; apply(); }
newRobot();

// recording: every 4 ms, a ring of 10 s; graph: every 20 ms, the last 100
const record = [], graph = []; let seq = 0, recording = false, fellFor = 0, steps = 0;
function sample() {
  const c = robot.c;
  if (c.state === F.BALANCING && !recording) { record.length = 0; recording = true; }
  if (recording) {
    fellFor = c.state === F.BALANCING || c.state === F.GETTING_UP ? 0 : fellFor + 0.004;
    if (fellFor > 1) recording = false;
  }
  if (!recording) return;
  const [l, r] = counts();
  record.push({ lean: robot.lean.angle, rate: robot.lean.rate, roll: flip('flipRoll') * robot.m.roll / Math.PI * 180, yaw: flip('flipYaw') * robot.m.yaw / Math.PI * 180, speed: c.speed, left: c.left, right: c.right, volts: robot.m.vBat, crouch: c.crouch, countL: l, countR: r });
  if (record.length > 2500) record.shift();
}
const flip = k => set[k] === SETTING.find(s => s.key === k).start ? 1 : -1;      // a wrong flip shows the wrong sign
function counts() {
  const forward = robot.m.s[4] / (2 * Math.PI) * 1320, turned = robot.m.turn * 0.12 / (2 * Math.PI * 0.0335) * 1320;
  return [Math.round(flip('flipEL') * (forward - turned + extra[0])), Math.round(flip('flipER') * (forward + turned + extra[1]))];
}

let last = Date.now();
setInterval(() => {
  const now = Date.now(), due = Math.min(100, Math.round((now - last) / 2)); last = now;
  for (let i = 0; i < due; i++) {
    try { robot.step(); } catch (e) { console.log(e.message); newRobot(); }
    if (++steps % 2 === 0) sample();
    if (steps % 10 === 0) { graph[seq % 100] = { lean: robot.lean.angle, speed: robot.c.speed, power: (robot.c.left + robot.c.right) / 2 }; seq++; }
  }
  if (now < test.until) extra[test.wheel] += test.speed * due * 0.002;
  if (savePending && robot.c.state !== F.BALANCING) { stored = JSON.stringify(set); savePending = false; }
}, 10);

function live() {
  const c = robot.c, m = robot.m, [countL, countR] = counts();
  return {
    ms: Math.round(process.uptime() * 1000), state: c.state, enabled: c.enabled, saved: stored === JSON.stringify(set), savePending,
    ahead: robot.eyes.thingAhead, drop: robot.eyes.drop, low: robot.eyes.lowThing, imuOk: true, frontOk: true, floorOk: true,
    lean: flip('flipPitch') * robot.lean.angle, tilt: c.tilt, roll: flip('flipRoll') * m.roll / Math.PI * 180, yaw: flip('flipYaw') * m.yaw / Math.PI * 180,
    speed: c.speed, left: c.left, right: c.right, volts: m.vBat, front: 8190, floor: robot.eyes.floorAway, crouch: c.crouch, slope: c.slopeDeg, load: c.loadGrams,
    legL: c.legL + set.trimL, legR: c.legR + set.trimR, countL, countR, rec: record.length, recording, set: SETTING.map(s => set[s.key]),
  };
}

function order(name, value, index) {
  const c = robot.c;
  if (name === 'set') {
    const s = SETTING[index];
    if (!s || !(value >= s.lo - 0.001 && value <= s.hi + 0.001)) return 'Outside the limits.';
    set[s.key] = value; apply();
  } else if (name === 'off') { c.enabled = false; c.rest(); robot.held = false; test.until = 0; }
  else if (name === 'on') { if (c.state !== F.BALANCING) newRobot(); }              // somebody holds him upright
  else if (name === 'save') { savePending = true; }
  else if (name === 'cal') { if (!c.canCalibrate()) return 'He must be balancing and standing still.'; set.base = Math.round(Math.max(-3, Math.min(3, c.calibrated())) * 100) / 100; apply(); }
  else if (name === 'getup') c.getUp();
  else if (name === 'stop') c.stop();
  else if (name === 'height') { if (!(value >= 36 && value <= 62)) return 'Height is 36 to 62.'; askCrouch = c.askCrouch = value; }
  else if (name === 'gesture') { if (![1, 2, 3].includes(value)) return 'Unknown gesture.'; c.perform(value); }
  else if (name === 'test') {
    if (c.state !== F.REST || c.enabled) return 'Press Motors off first.';
    if (!(index === 0 || index === 1) || !(Math.abs(value) <= 30)) return 'Wrong motor test.';
    Object.assign(test, { until: Date.now() + 1000, wheel: index, speed: value * 60 * flip(index ? 'flipMR' : 'flipML') });
  } else if (name === 'pickup') { c.enabled = false; c.rest(); robot.held = true;       // demo only: what "lifted" does
  } else if (name === 'push') { if (!(Math.abs(value) <= 2)) return 'Too hard.'; if (!robot.held) robot.m.shove(value); }      // demo only
  else return 'Unknown order.';
  return '';
}

function recordingCsv() {
  const rows = ['time_s,lean_deg,lean_rate_dps,side_tilt_deg,turn_rate_dps,speed_mps,left_percent,right_percent,battery_v,crouch_deg,count_left,count_right'];
  record.forEach((s, i) => rows.push([(i * 0.004).toFixed(3), s.lean.toFixed(2), s.rate.toFixed(1), s.roll.toFixed(2), s.yaw.toFixed(1), s.speed.toFixed(3), s.left.toFixed(2), s.right.toFixed(2), s.volts.toFixed(3), s.crouch.toFixed(2), s.countL - record[0].countL, s.countR - record[0].countR].join(',')));
  return rows.join('\n') + '\n';
}

const json = (res, code, v) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(v)); };
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  // only pages opened from this computer may talk to it
  if (!/^(localhost|127\.0\.0\.1):\d+$/.test(req.headers.host || '')) { res.writeHead(403); return res.end(); }
  if (req.method === 'GET' && url.pathname === '/') {
    const page = fs.readFileSync(path.join(FW, 'tuner_page.h'), 'utf8').match(/R"LEO\(([\s\S]*)\)LEO"/)[1];
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(page);
  } else if (url.pathname === '/settings') json(res, 200, { demo: true, settings: SETTING.map(s => ({ ...s, value: set[s.key] })) });
  else if (url.pathname === '/live') {
    const oldest = Math.max(0, seq - 90); let from = Number(url.searchParams.get('after')) || 0; if (from < oldest || from > seq) from = oldest;
    const points = []; for (let q = from; q < seq; q++) { const p = graph[q % 100]; points.push([+p.lean.toFixed(2), +p.speed.toFixed(3), +p.power.toFixed(1)]); }
    json(res, 200, { ...live(), seq, points });
  } else if (req.method === 'POST' && url.pathname === '/order') {
    if (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) { res.writeHead(403); return res.end(); }
    let body = ''; req.on('data', d => { body += d; if (body.length > 500) req.destroy(); });
    req.on('end', () => { const a = new URLSearchParams(body), why = order(a.get('name'), Number(a.get('value')), Number(a.get('index'))); json(res, why ? 400 : 200, why ? { ok: false, why } : { ok: true }); });
  } else if (url.pathname === '/recording.csv') {
    if (recording) { res.writeHead(503, { 'Content-Type': 'text/plain' }); return res.end('He is still recording. Hold him, press Motors off, wait a second and try again.'); }
    res.writeHead(200, { 'Content-Type': 'text/csv', 'Content-Disposition': 'attachment; filename=leo_recording.csv' }); res.end(recordingCsv());
  } else { res.writeHead(404); res.end('Not found'); }
}).listen(PORT, '127.0.0.1', () => console.log(`LEO tuning demo: http://localhost:${PORT}  (${SETTING.length} settings)`));
