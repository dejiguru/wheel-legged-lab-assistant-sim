// Shared by the stance scripts: runs the balance physics of tools/viewer_3d/physics.js on constant slopes and measures a stance.
const fs = require('fs'), path = require('path'), V = path.join(__dirname, '..', 'viewer_3d');
const { BalanceSim, Ground, legHeight } = require(path.join(V, 'physics.js')), DATA = JSON.parse(fs.readFileSync(path.join(V, 'robot_data.json')));
if (process.env.LEO_WHEEL) DATA.robot.wheel_radius = +process.env.LEO_WHEEL;      // another wheel, m (conditions.js body)
const DEG = Math.PI / 180, R = DATA.robot.wheel_radius, grounds = {};
const bump = x => 0.0016 * Math.sin(x * 29) + 0.0012 * Math.sin(x * 61 + 1) + 0.0008 * Math.sin(x * 97 + 2);
// slope in deg, positive = uphill for a robot that drives forward; rough 0..1 scales bumps of a few mm
function ground(slope, rough) { const k = slope + '|' + rough; return grounds[k] = grounds[k] || new Ground(slope || rough ? x => x * Math.tan(slope * DEG) + rough * bump(x) : 'flat', R); }
function clone(m) { const c = Object.assign(Object.create(BalanceSim.prototype), m); for (const k of ['s', 'sums', 'late', 'low', 'legs', 'rollSeen', 'rest', 'sense', 'yawLate']) if (m[k]) c[k] = m[k].slice(); c.p = { ...m.p }; return c; }
function start(crouch, cargo, slope, rough = 0, speed = 0, change = {}) {
  const m = new BalanceSim(DATA, crouch, cargo, ground(slope, rough));
  if (change.motor) m.r = { ...m.r, torque_per_volt: m.r.torque_per_volt * change.motor };
  if (change.mu) m.mu = change.mu; if (change.imu) m.imuError = change.imu;
  if (change.volts) m.vBat = change.volts;
  m.setBody(); m.asked = speed; return m;
}
const run = (m, seconds, each) => { for (let i = 0, n = seconds * 500; i < n && !m.fallen; i++) { m.step(); if (each) each(m); } return !m.fallen; };
// the hardest push (N s, at 30 cm above the axle) that it survives, in one direction
function hardest(m, side, steps = 5) { let lo = 0, hi = 1.6; for (let i = 0; i < steps; i++) { const J = (lo + hi) / 2, c = clone(m); c.shove(J * side); if (run(c, 1.6)) lo = J; else hi = J; } return lo; }
// constant extra motor command that cancels the pull of the slope; without it the balance law drifts faster downhill, slower uphill
function idealTrim(m, slope) {
  const pull = m.m * 9.81 * Math.sin(slope * DEG) * m.r.wheel_radius, lean = Math.asin(pull / m.G) / DEG, p = m.p;
  return 100 * pull / (2 * m.r.torque_per_volt * m.vBat) - p.k_th * lean - p.k_v * p.lqr_v_tc / 1000 * lean / p.mom_b;
}
module.exports = { idealTrim, BalanceSim, Ground, DATA, DEG, R, ground, clone, start, run, hardest, legHeight };
