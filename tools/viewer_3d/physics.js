// The balance physics of tools/balancer_model/robot_model.py, step by step, for the 3D viewer.
const DEG = Math.PI / 180, clampTo = (v, lo, hi) => hi === undefined ? Math.max(-lo, Math.min(lo, v)) : Math.max(lo, Math.min(hi, v));
// The floor. ground(x) in metres; the wheel's centre follows it at one wheel radius, so narrow gaps are bridged.
const TERRAINS = {
  flat: () => 0,
  ramp5: x => hill(x, 5), ramp10: x => hill(x, 10), ramp15: x => hill(x, 15),
  cables: x => { const d = ((Math.abs(x) - 0.5) % 0.4 + 0.4) % 0.4, e = Math.min(d, 0.4 - d); return Math.abs(x) > 0.3 && Math.abs(x) < 4 && e < 0.006 ? 0.005 * Math.sqrt(1 - (e / 0.006) ** 2) : 0; },
  step: x => Math.abs(x) > 0.6 && Math.abs(x) < 1.8 ? 0.01 : 0,
  rough: x => { const a = Math.abs(x); return a < 0.3 ? 0 : Math.min(1, (a - 0.3) * 4) * (0.0016 * Math.sin(x * 29) + 0.0012 * Math.sin(x * 61 + 1) + 0.0008 * Math.sin(x * 97 + 2)); },
};
// Ground that differs under the two wheels: [left, right]
const PAIRS = {
  oneside: [x => shelf(x, 0.03), () => 0],
  waves: [x => soft(x) * 0.012 * (1 - Math.cos(x * 7)), x => soft(x) * 0.012 * (1 - Math.cos(x * 5.3 + Math.PI))],
};
function soft(x) { return Math.max(0, Math.min(1, (Math.abs(x) - 0.3) * 2)); }
function shelf(x, h) { const a = Math.abs(x); return h * Math.max(0, Math.min(1, (a - 0.5) / 0.3, (2.3 - a) / 0.3)); }
function hill(x, deg) { const a = Math.abs(x) - 0.5, k = Math.tan(deg * DEG); return k * Math.max(0, Math.min(a, 1.2, 3 - a)); }
class Floor {
  constructor(name, R) {
    const g = typeof name === 'function' ? name : TERRAINS[name], n = 8000, w = Math.floor(R * 1000), h = new Float64Array(2 * n + 1), z = new Float64Array(2 * n + 1);
    this.name = name; this.ground = g; this.flat = name === 'flat'; this.R = R;
    if (this.flat) return;
    for (let i = 0; i <= 2 * n; i++) h[i] = g((i - n) / 1000);
    for (let i = 0; i <= 2 * n; i++) { let m = -1; for (let k = -w; k <= w; k++) { const j = i + k; if (j >= 0 && j <= 2 * n) m = Math.max(m, h[j] + Math.sqrt(R * R - k * k / 1e6)); } z[i] = m; }
    // by the distance s along the wheel centre's path, every millimetre: place, height, slope
    const P = []; let s = 0; for (let i = 0; i <= 2 * n; i++) { if (i) s += Math.hypot(0.001, z[i] - z[i - 1]); P.push([s, (i - n) / 1000, z[i]]); }
    this.lo = -P[n][0]; this.X = []; this.Z = []; this.A = []; let i = 0;
    for (let q = 0; q <= s; q += 0.001) { while (i < 2 * n - 1 && P[i + 1][0] < q) i++; const u = (q - P[i][0]) / (P[i + 1][0] - P[i][0]); this.X.push(P[i][1] + u * 0.001); this.Z.push(P[i][2] + u * (P[i + 1][2] - P[i][2])); }
    for (let k = 0; k < this.X.length; k++) { const a = Math.max(0, k - 3), b = Math.min(this.X.length - 1, k + 3); this.A.push(Math.atan2(this.Z[b] - this.Z[a], this.X[b] - this.X[a])); }
  }
  at(s, L) { const q = (s - this.lo) * 1000, i = Math.max(0, Math.min(L.length - 2, Math.floor(q))), u = Math.max(0, Math.min(1, q - i)); return L[i] + u * (L[i + 1] - L[i]); }
  slope(s) { return this.flat ? 0 : this.at(s, this.A); }
  place(s) { return this.flat ? [s, this.R] : [this.at(s, this.X), this.at(s, this.Z)]; }
}
// Both wheels. The balance model runs on the mean of the two sides; the difference tilts the robot sideways.
class Ground {
  constructor(name, R) { const p = PAIRS[name]; this.name = name; this.L = new Floor(p ? p[0] : name, R); this.R = p ? new Floor(p[1], R) : this.L; }
  // p: way along the profile (m), y: sideways place (m), turn: heading (rad, + = left). The left profile is for y > 0.
  one(p, y, what) { if (this.L === this.R) return this.L[what](p); const w = Math.max(0, Math.min(1, y / 0.08 + 0.5)); if (w === 1) return this.L[what](p); if (w === 0) return this.R[what](p);
    const a = this.L[what](p), b = this.R[what](p); return what === 'place' ? a.map((q, i) => w * q + (1 - w) * b[i]) : w * a + (1 - w) * b; }
  both(p, y, turn, what) { const s = 0.12 * Math.sin(turn), c = 0.12 * Math.cos(turn); return [this.one(p - s, y + c, what), this.one(p + s, y - c, what)]; }
  slope(p, y = 0, turn = 0) { const a = this.both(p, y, turn, 'slope'), c = Math.cos(turn); return c === 1 ? (a[0] + a[1]) / 2 : (Math.asin(c * Math.sin(a[0])) + Math.asin(c * Math.sin(a[1]))) / 2; }
  place(p, y = 0, turn = 0) { const [a, b] = this.both(p, y, turn, 'place'); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }
  step(p, y = 0, turn = 0) { if (this.L === this.R && (turn === 0 || this.L.flat)) return 0; const [a, b] = this.both(p, y, turn, 'place'); return a[1] - b[1]; }           // left minus right, m
}
// The legs: the four-bar linkage of the CAD. Angles in rad, lengths in mm.
function shinAngle(c) {
  const K = [-90 * Math.sin(c), -90 * Math.cos(c)], v = [34 - K[0], -23.9 - K[1]], d = Math.hypot(...v), a = (484 - 99.0 ** 2 + d * d) / (2 * d), h = Math.sqrt(484 - a * a);
  return Math.atan2(a / d * v[0] + h / d * v[1], -(a / d * v[1] - h / d * v[0]));
}
const legHeight = deg => 90 * Math.cos(deg * DEG) + 95 * Math.cos(shinAngle(deg * DEG));       // wheel axle to hip, mm
const LEG = Array.from({ length: 137 }, (_, i) => legHeight(36 + i / 4)), TRACK = 240;             // mm between the wheels
function crouchFor(h) { let i = 0; while (i < 135 && LEG[i + 1] > h) i++; return 36 + (i + Math.max(0, Math.min(1, (LEG[i] - h) / (LEG[i] - LEG[i + 1])))) / 4; }
function runNet(N, f) {
  let x = f.slice(0, N.scale.length).map((v, i) => (v - N.offset[i]) / N.scale[i]);
  N.weights.forEach((W, l) => {
    const B = N.biases[l], y = B.map((b, c) => { let t = b; for (let r = 0; r < x.length; r++) t += x[r] * W[r][c]; return t; });
    x = l < N.weights.length - 1 ? y.map(Math.tanh) : y;
  });
  return x;
}
class BalanceSim {
  // data: {robot, params, net, table:[[crouch, massE, comE, inertiaE, angleE, massC, comC, inertiaC, angleC]...]}
  constructor(data, crouch = 36, cargo = 0, floor = null) {
    Object.assign(this, { d: data, p: { ...data.params }, r: data.robot, dt: data.robot.dt, vBat: 11.1, base: data.params.theta_ref,
      crouch, crouchGoal: crouch, cargo, cargoGoal: cargo, fix: true, kick: 0, kickSteps: 0, asked: 0, vSet: 0, driving: false, phase: 0,
      command: 0, fallen: false, mu: 0.8, slip: false, slid: 0, slideV: 0, sway: false, swayT: 0, swayA: 0, dance: { deg: 8, seconds: 1.6 }, up: null, upTry: 0, getUp: { crouch: 70, wait: 0.4, run: 0.5, hand: 20 }, trim: 0, bend: 36, imuError: 0, smart: false, guess: null, sense: null, ticks: 0,
      // turning: heading (rad, + = left), yaw rate (rad/s), asked rate, a turn by an angle still to do (rad), motor difference (%)
      turn: 0, yaw: 0, turnAsked: 0, turnBy: 0, turnSet: 0, turnErr: 0, diffCmd: 0, y: 0, p1: 0, sBefore: null, yawLate: [0, 0], yawInertia: 1, tipped: false, tipTime: 0,
      turnGain: { rate: 2, acc: 6, kp: 30, ki: 200 }, skids: true, skid: data.skid || [[86, -123], [90, -119], [90, -113]], time: 0, integral: 0, xHold: 0, low: null, pull: 0, held: 0,
      autoGetUp: false, fallWait: 0, autoTries: 0, useGetupNet: true,
      gesture: null, gestureT: 0, gestureLean: 0, motionClass: 0, evtTick: 0 });
    this.floor = floor || new Ground('flat', this.r.wheel_radius);
    Object.assign(this, { cmd: crouch, legs: [crouch, crouch], level: true, diff: 0, roll: 0, rollSeen: [0, 0, 0, 0, 0] });
    this.setBody(); this.refOffset = this.angle;
    const side = this.r.free_play_deg * DEG / 2;
    this.s = [0, 0, 0, 0, -side, 0];
    const c = this.counts(this.s[4]), im = this.imu();
    this.sums = Array(128).fill(c); this.zero = c; this.zeroTheta = im[0]; this.late = [im, im];
  }
  row(crouch, cargo) {
    const T = this.d.table; let i = 0;
    while (i < T.length - 2 && crouch > T[i + 1][0]) i++;
    const f = clampTo((crouch - T[i][0]) / (T[i + 1][0] - T[i][0]), 1), q = T[i].map((a, k) => a + f * (T[i + 1][k] - a));
    this.rest = [q[9] + cargo * (q[11] - q[9]), q[10] + cargo * (q[12] - q[10])];     // deg: lies on its face, on its back
    if (this.skids) {                                                   // skids_v1.scad: the tips that touch the floor first, same front and back
      const h = legHeight(crouch) + 36, t = Math.min(...this.skid.map(([x, z]) => (Math.atan2(h + z, x) + Math.asin(33.5 / Math.hypot(h + z, x))) / DEG));
      this.rest = this.rest.map(a => Math.min(a, t));
    }
    return [1, 2, 3, 4].map(k => q[k] + cargo * (q[k + 4] - q[k]));
  }
  setBody() {
    const r = this.r, R = r.wheel_radius, wm = r.wheel_mass, before = this.angle;
    const [mass, com, inertia, angle] = this.row(this.crouch, this.cargo);
    this.angle = angle;
    if (before !== undefined) this.s[0] -= (angle - before) * DEG;      // the body stays where it is, the balance point moves
    const mb = mass - 2 * wm, l = mass * com / mb, Iw = 0.5 * wm * R * R, kt = r.torque_per_volt;
    const Ib = inertia - mb * l * l - 2 * Iw;
    this.Jr = r.motor_time_constants.reduce((a, t) => a + kt * r.back_emf * t, 0) - 2 * Iw;
    this.R = (mb + 2 * wm) * R * R + 2 * Iw; this.C = mb * R * l; this.G = mb * 9.81 * l; this.P = mb * l * l + Ib;
    this.m = mass; this.ml = mb * l; this.Iw = 2 * Iw;
    this.damp = 2 * kt * r.back_emf; this.fr = 2 * kt * r.friction_running_v; this.fs = 2 * kt * r.friction_start_v;
    this.K = this.Jr * (2 * Math.PI * r.contact_hz) ** 2; this.D = 2 * r.contact_damping * Math.sqrt(this.K * this.Jr);
  }
  imu() { return [this.s[0] / DEG + this.base + this.angle + this.imuError, this.s[1] / DEG]; }
  counts(a) { return 2 * Math.floor(a / (2 * Math.PI) * this.r.counts_per_turn); }
  advance(u) {
    // Always keep contact-spring substeps fine enough whenever slipping or near the floor (prevents Iw/K blowup)
    let [th, om, w, wr, ro, rr] = this.s; const parts = (this.slip || this.lying) ? 4 : 1, h = this.dt / 8 / parts, R = this.r.wheel_radius;
    const mt = 2 * this.r.torque_per_volt * this.vBat * u / 100, hg = this.r.free_play_deg * DEG / 2, al = this.floor.slope(this.p1, this.y, this.turn), spin = this.ml * this.ml / Math.max(0.1, this.m) * this.yaw * this.yaw;
    const pull = this.m * 9.81 * Math.sin(al), press = this.m * 9.81 * Math.cos(al);
    let v = R * (wr + om) + this.slideV;                                // over the floor; slideV: how much the tyres lag behind it
    for (let i = 0; i < 8 * parts; i++) {
      const a = ro - w, dr = rr - wr; let gt = 0;
      if (a > hg) gt = this.K * (a - hg) + this.D * dr; else if (a < -hg) gt = this.K * (a + hg) + this.D * dr;
      const net = mt - this.damp * rr - gt; let nr;
      if (Math.abs(rr) < 0.05 && Math.abs(net) <= this.fs) nr = 0;
      else { const f = Math.sign(rr !== 0 ? rr : net) * this.fr; nr = rr + (net - f) / this.Jr * h; if (nr * rr < 0) nr = 0; }
      const c = Math.cos(th + al), sn = Math.sin(th + al), H11 = this.R + 2 * this.C * c + this.P, H12 = this.R + this.C * c, H22 = this.R;
      const cf = this.C * sn * om * om, ts = Math.sin(th) * (this.G + spin * Math.cos(th)) + cf - pull * R, ws = gt + cf - pull * R, det = H11 * H22 - H12 * H12;
      let ta = (ts * H22 - H12 * ws) / det, wa = (H11 * ws - H12 * ts) / det;
      const load = t2 => Math.max(0, press - this.ml * (t2 * sn + om * om * c));
      const grip = this.m * R * (ta + wa) + this.ml * (ta * c - om * om * sn) + pull;        // what the tyres must carry to roll
      if (!this.slip && Math.abs(grip) > this.mu * load(ta)) this.slip = true;
      if (this.slip) {
        const gap = R * (wr + om) - v, F = Math.sign(Math.abs(gap) > 1e-4 ? gap : grip) * this.mu * load(ta), b = this.ml * c;
        const y1 = (this.G + spin * Math.cos(th)) * Math.sin(th) - gt, y2 = F + this.ml * sn * om * om - pull, D = this.P * this.m - b * b;
        ta = (y1 * this.m - b * y2) / D; const va = (this.P * y2 - b * y1) / D, sp = (gt - F * R) / this.Iw;
        wa = sp - ta; v += va * h; const after = R * (wr + om + sp * h) - v;
        if (after * gap <= 0 && Math.abs(gap) > 1e-4 && Math.abs(grip) <= this.mu * load(ta)) { this.slip = false; wa += -after / R / h; }
        this.slid += v * h - R * (wr + om) * h;
      } else v = R * (wr + om);
      rr = nr; ro += rr * h; om += ta * h; wr += wa * h; th += om * h; w += wr * h;
      if (!this.slip) v = R * (wr + om);
    }
    this.slideV = this.slip ? v - R * (wr + om) : 0;
    this.s = [th, om, w, wr, ro, rr];
    this.touchFloor(al);
  }
  // the body cannot go through the floor; lying down it drags and stops the rolling
  touchFloor(al) {
    const b = this.angle * DEG, lo = -this.rest[1] * DEG - al - b, hi = this.rest[0] * DEG - al - b, th = this.s[0];
    this.lying = th > hi ? 1 : th < lo ? -1 : 0;
    if (!this.lying) return;
    this.s[0] = th > hi ? hi : lo; const v0 = this.v; const dth = th - this.s[0]; this.s[2] += dth; this.s[4] += dth;
    if (this.s[1] * this.lying > 0) this.s[1] = 0;
    const v = v0 - Math.sign(v0) * Math.min(Math.abs(v0), 2 * this.dt), w = v / this.r.wheel_radius - this.s[1];
    if (!this.slip) { this.s[5] += w - this.s[3]; this.s[3] = w; }
  }
  net(f) {
    const n = this.d.net, y = runNet(n, f), s = n.out_scale || [100, 1], o = n.out_offset || [0, 0];
    return y.map((v, i) => v * s[i] + o[i]);
  }
  control(theta, omega, v, x, vRef, ff) {
    const p = this.p, dt = this.dt, r = this.r, R = r.wheel_radius;
    const pull = this.command - 100 * r.back_emf * ((v - R * omega * DEG) / R) / this.vBat;
    this.pull += (1 - Math.exp(-dt / 0.05)) * (pull - this.pull);
    this.held = Math.max(Math.abs(this.pull), this.held * Math.exp(-dt / (p.lqr_hold / 1000)));
    const half = p.lqr_load / 2, share = Math.max(0, Math.min(1, (this.held - half) / half));
    const tilt = theta - (this.base + (this.fix ? this.refOffset : 0)), tc = p.lqr_v_tc / 1000;
    if (!this.low) this.low = [0, omega, v];
    const g = 1 - Math.exp(-dt / tc); [tilt, omega, v].forEach((q, i) => this.low[i] += g * (q - this.low[i]));
    const speed = this.low[2] + (tc * this.low[0] - p.mom_a / 1000 * (omega - this.low[1])) / p.mom_b - vRef;
    const pos = clampTo(x - this.xHold, p.x_lim);
    const slopeIn = this.smart && this.guess ? clampTo(this.guess.slope, -25, 25) : 0;
    const tiltIn = tilt - this.gestureLean;
    const out = this.net([tiltIn, omega, pos, speed, share, slopeIn, clampTo(this.cargo, 0, 1), clampTo(this.crouch, 36, 70), clampTo(this.vBat, 10.4, 12.6)]);
    this.bend = out.length > 1 ? out[1] : 36;
    this.integral = clampTo(this.integral + p.k_i * pos * dt, p.u_max);
    return clampTo(out[0] + this.integral + ff + this.trim, p.u_max);
  }
  step() {
    const dt = this.dt, R = this.r.wheel_radius, p = this.p; this.time += dt;
    if (this.recover > 0 && (this.recover -= dt) <= 0) this.crouchGoal = this.wanted;
    if (!this.fallen || this.up) { this.cmd += clampTo(this.crouchGoal - this.cmd, 20 * dt); this.cargo += clampTo(this.cargoGoal - this.cargo, 2 * dt); this.moveLegs(); }
    const smart = this.smart && this.guess && !this.fallen, G = this.guess;
    if (smart) { this.crouchGoal = this.recover > 0 ? this.crouchGoal : Math.max(G.crouch, this.bend || 36); }
    else if (this.smart || this.guess) this.trim = 0;
    this.refOffset += clampTo((smart ? this.offsetFor(this.crouch, G.cargo) : this.angle) - this.refOffset, 8 * dt);
    this.late.push(this.imu()); const [theta, omega] = this.late.shift();
    const c = this.counts(this.s[4]), mpc = 2 * Math.PI * R / this.r.counts_per_turn;
    this.sums.push(c); this.sums.shift();
    const v = (c - this.sums[107]) * 0.5 * mpc / (20 * dt) + R * omega * DEG, x = (c - this.zero) * 0.5 * mpc + R * (theta - this.zeroTheta) * DEG;
    const ask = smart ? clampTo(this.asked, G.speed) : this.asked;
    if (this.phase === 0) this.vSet += clampTo(ask - this.vSet, p.drive_acc * 5 * dt);
    this.phase = (this.phase + 1) % 5;
    const now = this.asked !== 0 || this.vSet !== 0;
    if ((this.driving && !now) || now) this.xHold = x;
    this.driving = now;
    let u = this.control(theta, omega, v, x, now ? this.vSet : 0, now ? p.lqr_vff * 100 * this.r.back_emf * (this.vSet / R) / this.vBat : 0);
    if (this.kickSteps > 0) { u = clampTo(u + this.kick, p.u_max); this.kickSteps--; }
    if (!this.fallen && Math.abs(this.s[0]) > 35 * DEG) { this.fallen = true; this.up = null; this.fallWait = 0; }
    if (this.d.event && ++this.evtTick >= 10) {
      this.evtTick = 0;
      const rim = v - R * omega * DEG;
      const f = [Math.min(2, Math.abs(this.s[0] / DEG) / 35), Math.min(2, Math.abs(omega) / 200), Math.min(2, Math.abs(v)), Math.min(1.5, Math.abs(this.command) / 100), Math.min(2, Math.abs(v - this.vSet) / 0.5), Math.min(2, Math.abs(rim))];
      const y = runNet(this.d.event, f);
      let bk = 0; for (let k = 1; k < y.length; k++) if (y[k] > y[bk]) bk = k;
      this.motionClass = bk;
    }
    if (this.fallen) {
      if (this.autoGetUp && !this.tipped && !this.up && !this.gaveUp && this.autoTries < 3 && this.motionClass !== 1 && Math.abs(this.v) < 0.08) {
        if ((this.fallWait += dt) >= 1.2) { this.fallWait = 0; this.autoTries++; this.standUp(); }
      }
      u = this.rise();
    } else this.autoTries = 0;
    this.feel(theta, omega, v); this.command = u; this.steer(u); this.advance(u);
    const s = this.s1, d = s - this.sBefore; this.sBefore = s; this.p1 += d * Math.cos(this.turn); this.y += d * Math.sin(this.turn);
  }
  // Turning: the two motors get the balance command plus and minus a difference. Balance comes first: the difference only uses the power left over.
  steer(u) {
    const g = this.turnGain, dt = this.dt, R = this.r.wheel_radius, b = TRACK / 2000, k = b / R, stop = this.fallen;
    if (this.sBefore === null) this.p1 = this.sBefore = this.s1;
    if (stop) { this.turnBy = 0; this.turnSet = this.turnErr = 0; }
    if (this.turnAsked) this.turnBy = 0;
    let want = stop ? 0 : clampTo(this.turnAsked, g.rate);
    if (this.turnBy) { const a = Math.abs(this.turnBy); want = a < 0.004 ? 0 : Math.sign(this.turnBy) * Math.min(g.rate, Math.sqrt(1.6 * g.acc * a)); if (a < 0.004) this.turnBy = 0; }
    this.turnSet += clampTo(want - this.turnSet, g.acc * dt); if (this.turnBy) this.turnBy -= this.turnSet * dt;
    if (!this.turnSet && !this.yaw && !this.turnErr && !this.yawLate[0]) { this.diffCmd = 0; this.tip(); return; }
    this.yawLate.push(this.yaw); const seen = this.yawLate.shift(), e = this.turnSet - seen;
    this.turnErr = stop ? 0 : clampTo(this.turnErr + e * dt, 0.35);                          // heading error: the gyro holds the direction
    const ff = 100 * (this.r.back_emf * this.turnSet * k + this.r.friction_running_v * Math.tanh(this.turnSet * 8)) / 11.1;
    const D = this.diffCmd = stop ? 0 : clampTo(ff + g.kp * e + g.ki * this.turnErr, Math.max(0, 100 - Math.abs(u)));
    const roll = Math.min(1, Math.abs(this.yaw) * b / Math.max(1e-6, Math.abs(this.v))), scrub = this.mu * this.m * 9.81 * 0.007;       // the wide tyre twists on its spot
    const Q = k * 2 * this.r.torque_per_volt * this.vBat * D / 100 - k * k * this.damp * this.yaw, I = this.yawInertia * (0.007 + 0.0015 * this.cargo) + k * k * (this.Jr + this.Iw);
    const drag = (k * this.fr + scrub) * (Math.abs(this.v) < 0.02 ? 1 : roll) + (stop ? 0.5 : 0);
    if (Math.abs(this.yaw) < 0.01 && Math.abs(Q) <= drag * 1.2) this.yaw = 0;
    else { const n = this.yaw + (Q - drag * Math.sign(this.yaw || Q)) / I * dt; this.yaw = n * this.yaw < 0 && Math.abs(Q) <= drag ? 0 : n; }
    this.turn += this.yaw * dt; this.tip();
  }
  // share of the sideways limit in use: 1 = the inner wheel lifts off
  get sideUse() { const H = this.ml / this.m + this.r.wheel_radius; return (this.v * this.yaw / 9.81 + Math.sin(this.roll)) * H / (TRACK / 2000); }
  tip() { this.tipTime = Math.abs(this.sideUse) > 1 ? this.tipTime + this.dt : 0; if (this.tipTime > 0.08) { this.fallen = this.tipped = true; this.up = null; } }
  offsetFor(crouch, cargo) { const T = this.d.table; let i = 0; while (i < T.length - 2 && crouch > T[i + 1][0]) i++; const f = clampTo((crouch - T[i][0]) / (T[i + 1][0] - T[i][0]), 1), at = k => T[i][k] + f * (T[i + 1][k] - T[i][k]); return at(4) + cargo * (at(8) - at(4)); }
  // Smart stance: what the robot can feel (slow averages of its own sensors) goes into a second small network, ten times a second.
  // It answers: slope, load, extra motor command against the slope, safe speed, best crouch. Trained by tools/stance_net.
  feel(theta, omega, v) {
    const dt = this.dt, eff = this.command - 100 * this.r.back_emf * (v / this.r.wheel_radius - omega * DEG) / 11.1, tilt = theta - this.base - this.offsetFor(this.crouch, 0);
    const q = this.sense || (this.sense = [eff, tilt, v, eff, tilt, v, 0]), a = 1 - Math.exp(-dt / 0.15), b = 1 - Math.exp(-dt / 0.6);
    [eff, tilt, v].forEach((x, i) => { q[i] += a * (x - q[i]); q[i + 3] += b * (x - q[i + 3]); }); q[6] += b * (Math.abs(omega) - q[6]);
    if (this.fallen) { this.guess = null; return; }
    if (this.ticks++ % 50 || !this.d.stance || !this.smart || this.time < 0.5) return;
    const y = runNet(this.d.stance, this.features()), S = this.d.stance.out, k = Object.fromEntries(S.names.map((n, i) => [n, y[i] * S.scale[i]]));
    this.guess = { slope: k.slope, cargo: Math.max(0, Math.min(1.2, k.cargo)), trim: clampTo(k.trim, 60), speed: Math.max(0.1, Math.min(0.45, k.speed)), crouch: Math.max(36, Math.min(70, 36 + k.crouch)), lean: this.sense[4] };
  }
  features() { return [...this.sense, this.crouch, this.vSet]; }
  // Levelling: the IMU's sideways tilt changes the height difference of the legs until the body is level.
  // Sway: a side-to-side dance, one leg bends while the other straightens.
  // Expressive balance-safe gestures (bow, wiggle, startle, sleepy, nod)
  perform(name) { if (!this.fallen) { this.gesture = name; this.gestureT = 0; this.gestureBase = this.crouchGoal; } }
  moveLegs() {
    let leanGoal = 0;
    if (this.gesture && !this.fallen) {
      const t = (this.gestureT += this.dt);
      const b = this.gestureBase || 36;
      if (this.gesture === 'bow') { const e = Math.sin(Math.PI * t / 2.4); this.crouchGoal = Math.min(62, b + 14 * e); leanGoal = 4.5 * e; if (t > 2.4) this.gesture = null; }
      else if (this.gesture === 'wiggle') { this.sway = true; this.crouchGoal = Math.min(62, b + 4 + 4 * Math.sin(12.566 * t)); if (t > 2.2) { this.gesture = null; this.sway = false; this.crouchGoal = b; } }
      else if (this.gesture === 'startle') { const e = Math.sin(Math.PI * Math.min(1, t / 0.8)); this.crouchGoal = Math.min(62, b + 10 * e); leanGoal = -3.8 * e; if (t > 1.4) this.gesture = null; }
      else if (this.gesture === 'sleepy') { this.sway = true; this.crouchGoal = Math.min(62, b + 10 + 4 * Math.sin(1.57 * t)); leanGoal = 1.5 * Math.sin(1.57 * t); if (t > 6.0) { this.gesture = null; this.sway = false; this.crouchGoal = b; } }
      else if (this.gesture === 'nod') { leanGoal = 3.2 * Math.max(0, Math.sin(Math.PI * t / 0.9)); if (t > 1.8) this.gesture = null; }
      else this.gesture = null;
      if (!this.gesture) this.crouchGoal = b;
    }
    this.gestureLean += clampTo(leanGoal - this.gestureLean, 12 * this.dt);
    const dt = this.dt, D = this.dance; this.swayA += clampTo((this.sway && !this.fallen ? 1 : 0) - this.swayA, dt); this.swayT = this.swayA > 0 ? this.swayT + dt : 0;
    const bank = this.level && !this.up && !this.fallen ? -Math.atan(this.v * this.turnSet / 9.81) : 0;       // lean into the corner
    const lean = t => bank + this.swayA * D.deg * DEG * Math.sin(2 * Math.PI * Math.max(0, t) / D.seconds), room = this.swayA * TRACK * Math.tan(D.deg * DEG) / 2;
    const gone = this.floor.step(this.p1, this.y, this.turn) * 1000;
    this.rollSeen.push(this.roll); const seen = this.rollSeen.shift();
    this.diff = this.level && !this.up ? clampTo(this.diff - 8 * TRACK * Math.sin(seen - lean(this.swayT - 0.012)) * dt, LEG[0] - LEG[136]) : this.diff - clampTo(this.diff, 60 * dt);
    const h = legHeight(this.cmd), half = (this.diff + TRACK * Math.tan(lean(this.swayT))) / 2, need = Math.max(Math.abs(half), room + Math.abs(this.diff) / 2);
    const mid = Math.max(LEG[136] + need, Math.min(LEG[0] - need, h));
    const want = [crouchFor(mid + half), crouchFor(mid - half)];
    this.legs = this.legs.map((c, k) => c + clampTo(want[k] - c, 120 * dt));                      // servo speed limit, deg/s
    const H = this.legs.map(legHeight), before = this.crouch, g0 = this.cargoWas;
    this.crouch = H[0] === H[1] ? this.legs[0] : crouchFor((H[0] + H[1]) / 2);
    this.roll = Math.asin(Math.max(-1, Math.min(1, gone / TRACK))) + Math.atan2(H[0] - H[1], TRACK);
    if (this.crouch !== before || this.cargo !== g0) { this.cargoWas = this.cargo; this.setBody(); }
  }
  // Getting up: trained neural net (data.getup) if present, else fixed fold -> run-up -> whip fallback.
  standUp() {
    if (this.fallen && !this.tipped && !this.up && Math.abs(this.v) < 0.08) {
      this.wanted = this.recover > 0 ? this.wanted : this.crouchGoal;
      this.crouchGoal = this.getUp.crouch;
      this.up = { wait: this.useGetupNet && this.d.getup ? 0.15 : this.getUp.wait, t: 0, side: Math.sign(this.s[0]) || 1, phase: 0, phaseT: 0, nnOut: [0, 70], nnTick: 0 };
      this.asked = 0; this.vSet = 0; this.sway = false;
    }
  }
  rise() {
    const g = this.getUp, q = this.up; if (!q) return 0;
    const GN = this.useGetupNet ? this.d.getup : null;
    if (GN) {
      if ((q.wait -= this.dt) > 0) return 0;
      q.t += this.dt;
      if (this.s[0] * q.side < g.hand * DEG) {
        this.fallen = false; this.up = null; this.low = null; this.integral = 0; this.refOffset = this.angle; this.pull = this.held = 0;
        const im = this.imu(), c = this.counts(this.s[4]); this.xHold = (c - this.zero) * Math.PI * this.r.wheel_radius / this.r.counts_per_turn + this.r.wheel_radius * (im[0] - this.zeroTheta) * DEG;
        this.recover = 0.25; return q.side * 100;
      }
      if (q.t > 3.2) { this.up = null; this.crouchGoal = this.cmd; if (this.autoTries >= 3) this.gaveUp = true; return 0; }
      if (this.crouch >= 64.0) {
        q.phaseT += this.dt;
        const vNeed = -(0.68 + 0.10 * this.cargo + Math.max(0, 11.5 - this.vBat) * 0.05);
        if (q.phase === 0 && (q.side * this.v <= vNeed || q.phaseT >= 0.45)) { q.phase = 1; q.phaseT = 0; }
        else if (q.phase === 1 && q.phaseT >= 1.1 && Math.abs(this.s[1] / DEG) < 5) { q.phase = 0; q.phaseT = 0; }
      }
      if (q.nnTick++ % 5 === 0) {
        const sp = Math.max(-2, Math.min(2, q.side * this.v));
        const f = [(q.side * this.s[0] / DEG) / 90, (q.side * this.s[1] / DEG) / 300, sp, this.cargo, (this.crouch - 53) / 17, (this.vBat - 11.5) / 1.5, q.phase];
        const y = runNet(GN, f).map(Math.tanh);
        q.nnOut = [q.side * 100 * y[0], 53 + 17 * y[1]];
        this.crouchGoal = q.nnOut[1];
      }
      return q.nnOut[0];
    }
    if (Math.abs(this.crouch - this.crouchGoal) > 0.05) return 0;
    if ((q.wait -= this.dt) > 0) return 0;
    q.t += this.dt;
    if (this.s[0] * q.side < g.hand * DEG) {                            // nearly upright: the balance controller takes over
      this.fallen = false; this.up = null; this.low = null; this.integral = 0; this.refOffset = this.angle; this.pull = this.held = 0;
      const im = this.imu(), c = this.counts(this.s[4]); this.xHold = (c - this.zero) * Math.PI * this.r.wheel_radius / this.r.counts_per_turn + this.r.wheel_radius * (im[0] - this.zeroTheta) * DEG;
      this.recover = 0.25; return q.side * 100;       // 0.25 s folded: at 70 deg crouch the 2v2 skids touch the floor within about 5 deg
    }
    if (q.t < g.run) return -100 * q.side;
    if (q.t > g.run + 1) { this.up = null; this.crouchGoal = this.cmd; this.gaveUp = true; return 0; }
    return q.side * 100;
  }
  // a hit of J newton-seconds at the height h (m) above the axle
  shove(J, h = 0.3) {
    const R = this.r.wheel_radius, c = Math.cos(this.s[0]), a = this.R + 2 * this.C * c + this.P, b = this.R + this.C * c, d = this.R + this.Jr, q1 = J * (R + h), q2 = J * R, det = a * d - b * b;
    const wr = (a * q2 - b * q1) / det; this.s[1] += (d * q1 - b * q2) / det; this.s[3] += wr; this.s[5] += wr;
  }
  get pitch() { return this.s[0] + this.angle * DEG; }                  // rad, against the empty robot at 36 deg
  get s1() { return this.r.wheel_radius * (this.s[2] + this.s[0] + this.angle * DEG) + this.slid; }     // m along the path
  get x() { return this.floor.place(this.sBefore === null ? this.s1 : this.p1, this.y, this.turn)[0]; }
  get z() { return this.floor.place(this.sBefore === null ? this.s1 : this.p1, this.y, this.turn)[1]; }
  get v() { return this.r.wheel_radius * (this.s[3] + this.s[1]) + this.slideV; }
}
if (typeof module !== 'undefined') module.exports = { BalanceSim, Ground, TERRAINS, PAIRS, legHeight };
