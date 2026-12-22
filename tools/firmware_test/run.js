// The control code of the real robot (firmware/base_esp32_balance) drives the simulated robot, through simulated sensors.
// Run: node run.js          all tests
//      node run.js 2        only part 2 (0 to 4)
//      node run.js sliders  the settings marked "tested" in settings.h, at their lowest and highest value
const fs = require('fs'), path = require('path');
const { BalanceSim, Ground, DATA, DEG, R } = require('../stance_net/rollout.js'), F = require('./translate.js').load();
const TRACK = 240, clampTo = (v, l) => Math.max(-l, Math.min(l, v)), FW = path.join(__dirname, '..', '..', 'firmware', 'base_esp32_balance');

class Robot {
  constructor(o = {}) {
    const m = this.m = new BalanceSim(DATA, 40, o.cargo ? 1 : 0, new Ground(o.ground || 'flat', R)); this.c = new F.LeoControl();
    if (o.motor) m.r = { ...m.r, torque_per_volt: m.r.torque_per_volt * o.motor }; if (o.volts) m.vBat = o.volts; if (o.imu) m.imuError = o.imu;
    Object.assign(this.c, o.set || {}); if (o.turnSet) Object.assign(this.c.turn, o.turnSet);
    this.o = { gyroErr: 0, accErr: 0, noise: 0, ...o }; this.lean = new F.LeanFilter(); this.lean.begin(m.imu()[0] + this.o.accErr, 0); this.eyes = new F.Lasers();
    this.vWas = this.oWas = this.acc = 0; this.held = true; this.log = []; this.most = this.worstTilt = this.rollMax = this.t = this.n = 0;
    m.setBody(); m.sBefore = m.s1; m.p1 = m.s1;
  }
  legs() {
    const m = this.m, H = [this.c.legL, this.c.legR].map(F.legHeight), before = m.crouch; m.crouch = F.crouchFor((H[0] + H[1]) / 2);
    m.roll = Math.asin(clampTo(m.floor.step(m.p1, m.y, m.turn) * 1000 / TRACK, 1)) + Math.atan2(H[0] - H[1], TRACK);
    if (Math.abs(m.crouch - before) > 1e-4) m.setBody();
  }
  yaw(D) {                                             // the turning physics of physics.js, steer()
    const m = this.m, dt = m.dt, b = TRACK / 2000, k = b / R, roll = Math.min(1, Math.abs(m.yaw) * b / Math.max(1e-6, Math.abs(m.v))), scrub = m.mu * m.m * 9.81 * 0.007;
    const Q = k * 2 * m.r.torque_per_volt * m.vBat * D / 100 - k * k * m.damp * m.yaw, I = 0.007 + 0.0015 * m.cargo + k * k * (m.Jr + m.Iw);
    const drag = (k * m.fr + scrub) * (Math.abs(m.v) < 0.02 ? 1 : roll) + (m.lying ? 0.5 : 0);
    if (Math.abs(m.yaw) < 0.01 && Math.abs(Q) <= drag * 1.2) m.yaw = 0;
    else { const n = m.yaw + (Q - drag * Math.sign(m.yaw || Q)) / I * dt; m.yaw = n * m.yaw < 0 && Math.abs(Q) <= drag ? 0 : n; }
    m.turn += m.yaw * dt;
  }
  look() {                                             // both lasers answer every 40 ms; edge, wall: metres in front of the start
    const m = this.m, c = this.c, th = m.pitch, h = 33.5 + (F.legHeight(m.crouch) - 24) * Math.cos(th) - 51.5 * Math.sin(th), a = 48.4 * DEG + th, x = m.p1 * 1000;
    if (this.o.wall) this.eyes.sawFront((this.o.wall * 1000 - x - 60) / Math.cos(th), c.speed);
    const deep = this.o.edge !== undefined && x + 51.5 * Math.cos(th) + h / Math.tan(a) > this.o.edge * 1000 ? 170 : 0;
    this.eyes.sawFloor((h + deep) / Math.sin(a) * (1 + this.o.noise * 0.06 * (Math.random() - .5)), this.lean.angle - c.base, c.crouch);
    c.blockedAhead = this.eyes.blocked();
  }
  step() {
    const m = this.m, c = this.c, n = () => this.o.noise * (Math.random() + Math.random() - 1); this.t += m.dt;
    this.legs(); m.late.push(m.imu()); const [th, om] = m.late.shift(); m.rollSeen.push(m.roll); const roll = m.rollSeen.shift(); m.yawLate.push(m.yaw); const yaw = m.yawLate.shift();
    // the motion sensor sits about 0.2 m above the axle: speeding up tilts what the accelerometer calls "down"
    const push = m.v - this.vWas + 0.2 * (m.s[1] - this.oWas); this.vWas = m.v; this.oWas = m.s[1]; this.acc += 0.3 * (push / m.dt / 9.81 - this.acc);
    this.lean.step(th + this.o.accErr - Math.atan(this.acc) / DEG + n() * 2, om + this.o.gyroErr + n() * 2, Math.hypot(1, this.acc), c.trustAcc());
    if (this.n++ % 20 === 0) this.look();
    c.step(this.lean.angle, this.lean.rate, roll / DEG + n() * 0.2, yaw / DEG + n(), m.counts(m.s[4]), m.vBat);
    if (c.event) { this.log.push([this.t, c.event]); c.event = 0; }
    if (this.held) { if (c.state === F.BALANCING) this.held = false; else { m.s[0] = m.s[1] = 0; return; } }
    const u = (c.left + c.right) / 2; m.command = u; m.advance(u); this.yaw((c.right - c.left) / 2);
    const s = m.s1, d = s - m.sBefore; m.sBefore = s; m.p1 += d * Math.cos(m.turn); m.y += d * Math.sin(m.turn);
    this.most = Math.max(this.most, Math.abs(u)); this.worstTilt = Math.max(this.worstTilt, Math.abs(m.s[0]) / DEG); this.rollMax = Math.max(this.rollMax, Math.abs(m.roll) / DEG);
    if (!Number.isFinite(m.s[0] + c.left + c.right)) throw Error('not a number at ' + this.t);
  }
  run(s, each) { for (let i = 0; i < s * 500; i++) { this.step(); if (each) each(this); } return this; }
  get up() { return this.c.state === F.BALANCING && !this.m.lying; }
  has(e) { return this.log.some(q => q[1] === e); }
}
const stand = o => new Robot(o).run(4);
function push(o) { for (const J of [.7, .6, .5, .45, .4, .35, .3, .25, .2, .1]) if ([1, -1].every(s => { const r = stand(o); r.m.shove(J * s); return r.run(3).up; })) return J; return 0; }
let bad = 0; const say = (ok, name, text) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${text}`); };

const PARTS = [() => {
  say(F.stanceSelfTest(), 'stance network', 'same answers as in training');
  let r = stand(); const x0 = r.m.s1; r.run(10); say(r.up && Math.abs(r.m.s1 - x0) < 0.05, 'stands still', `moved ${(100 * Math.abs(r.m.s1 - x0)).toFixed(1)} cm in 10 s`);
  r = stand({ noise: 1 }).run(6); say(r.up, 'noisy sensors', `leaned at most ${r.worstTilt.toFixed(1)} deg`);
  for (const e of [-2, 0, 1.5]) { r = stand({ imu: e, noise: 1, set: { smart: false } }).run(14); const got = r.c.calibrated(); say(r.up && r.c.canCalibrate() && Math.abs(got - .3 - e) < .3, `calibrate, sensor tilted ${e} deg`, `finds ${got.toFixed(2)}, right is ${(.3 + e).toFixed(2)}`); }
  for (const o of [{ gyroErr: .3 }, { accErr: 1 }]) { r = stand(o).run(10); const a = r.m.s1; r.run(10); say(r.up && Math.abs(r.m.s1 - a) < .3, 'sensor error ' + JSON.stringify(o), `moves ${(100 * Math.abs(r.m.s1 - a)).toFixed(0)} cm in 10 s`); }
}, () => {
  for (const o of [{}, { cargo: 1 }, { motor: .85, volts: 10.4 }, { imu: .3 }]) { const J = push(o); say(J >= .3, 'push ' + JSON.stringify(o), `survives ${J} N s both ways`); }
}, () => {
  let r; for (const g of ['flat', 'cables', 'step', 'rough', 'ramp10', 'oneside', 'waves']) { r = stand({ ground: g }); r.c.askSpeed = .3; r.rollMax = 0; const p = r.m.p1; let halts = 0; r.run(8, q => { if (q.c.blockedAhead) halts++; }); say(r.up && r.m.p1 - p > 1, 'drives over ' + g, `${(r.m.p1 - p).toFixed(2)} m in 8 s, sideways tilt at most ${r.rollMax.toFixed(1)} deg, lasers stopped him ${(halts / 500).toFixed(1)} s`); }
  for (const cargo of [0, 1]) { r = stand({ cargo }).run(4); say(r.up, `feels ${cargo * 350} g`, `thinks ${r.c.loadGrams.toFixed(0)} g`); }
  for (const way of [1, -.5]) { r = stand(); const p = r.m.s1; r.c.drive(way); r.run(11); say(r.up && Math.abs(r.m.s1 - p - way) < .08 && r.has(F.EV_DONE), `drive ${way} m`, `went ${(r.m.s1 - p).toFixed(2)} m`); }
  for (const a of [90, -180]) { r = stand(); r.c.turnBy(a); r.run(5); say(r.up && Math.abs(r.m.turn / DEG - a) < 5 && r.has(F.EV_DONE), `turn ${a} deg`, `turned ${(r.m.turn / DEG).toFixed(0)} deg`); }
}, () => {
  let r; for (const v of [.2, .3, .35, .4, .45]) { let left = 9; for (let k = 0; k < 4; k++) { r = stand({ edge: 1.5, noise: 1, set: { speedCap: v } }); r.c.askSpeed = v; r.run(9, q => left = Math.min(left, 1.5 - q.m.p1)); } say(r.up && (left > .02 || v > .3), 'stairs at ' + v + ' m/s', `wheels stay ${(100 * left).toFixed(0)} cm from the edge${v > .3 ? ' (above the advised speed)' : ''}`); }
  for (const v of [.3, .45]) { let near = 9; r = stand({ wall: 1.5, noise: 1, set: { speedCap: v } }); r.c.askSpeed = v; r.run(9, q => near = Math.min(near, 1.5 - q.m.p1 - .06)); say(r.up && near > .12, `wall in front at ${v} m/s`, `the front laser comes within ${(100 * near).toFixed(0)} cm`); }
}, () => {
  let r; for (const [k, n] of [[F.SWAY, 'sway'], [F.BOUNCE, 'bounce'], [F.DANCE, 'dance']]) { r = stand(); r.c.perform(k); r.rollMax = 0; r.run(12); say(r.up, n, `sideways ${r.rollMax.toFixed(1)} deg, still standing`); }
  r = stand(); r.c.askCrouch = 60; r.run(3); say(r.up && Math.abs(r.m.crouch - 60) < 1, 'crouch', `${r.m.crouch.toFixed(0)} deg`);
  for (const s of [1, -1, 1, -1, 1, -1]) { r = stand({ noise: 1 }); r.m.shove(1.6 * s); r.run(4); const fell = r.has(F.EV_FALLEN), off = r.c.left === 0; r.c.getUp(); r.run(8); say(fell && off && r.up && r.has(F.EV_UP), 'falls ' + (s > 0 ? 'forward' : 'back') + ' and gets up', `events ${r.log.map(q => q[1])}`); }
  r = stand(); r.c.enabled = false; r.c.rest(); r.held = true; r.run(3); say(r.c.state === F.REST && r.c.left === 0, 'switched off', 'motors stay off when held upright');
}];
const SLIDERS = [...fs.readFileSync(path.join(FW, 'settings.h'), 'utf8').matchAll(/^ {2}\{"([\w.]+)".*?", (-?[\d.]+)f?, (-?[\d.]+)f?, [\d.]+f?, -?[\d.]+f?\},\s*\/\/ tested/gm)].map(q => [q[1], +q[2], +q[3]]);
function sliders(part, parts) { let i = 0;
  say(SLIDERS.length === 10, 'settings.h', SLIDERS.length + ' settings to test');
  for (const [n, lo, hi] of SLIDERS) for (const v of [lo, hi]) {
    if (i++ % parts !== part) continue;
    const o = n.startsWith('turn.') ? { turnSet: { [n.slice(5)]: v } } : { set: { [n]: v } }; if (n === 'base') o.imu = v - .3;      // this one is changed to match the sensor
    const r = stand({ ...o, noise: 1 }); r.c.askSpeed = .3; r.run(3); r.c.askSpeed = 0; r.c.turnBy(90); r.run(4); r.c.perform(F.SWAY); r.run(8); const J = push(o);
    say(r.up && J >= .2, `${n} = ${v}`, `drive, turn and sway ${r.up ? 'fine' : 'FELL'}, survives a push of ${J}`);
  }
}
module.exports = { Robot, F };
if (require.main === module) { const [, , a, b, c] = process.argv; if (a === 'sliders') sliders(+b || 0, +c || 1); else PARTS.forEach((f, i) => { if (a === undefined || +a === i) f(); }); console.log(bad ? `${bad} FAILED` : 'all passed'); process.exitCode = bad ? 1 : 0; }
