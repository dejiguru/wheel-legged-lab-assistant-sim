// The simulated robot, driven by the real control code. Used by run.js and link_test.js.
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
module.exports = { Robot, F };
