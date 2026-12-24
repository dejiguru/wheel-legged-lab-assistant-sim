// The control code of the real robot (firmware/base_esp32_balance) drives the simulated robot, through simulated sensors.
// Run: node run.js          all tests
//      node run.js 2        only part 2 (0 to 4)
//      node run.js sliders  the settings marked "tested" in settings.h, at their lowest and highest value
const fs = require('fs'), path = require('path');
const { BalanceSim, Ground, DATA, DEG, R } = require('../stance_net/rollout.js'), F = require('./translate.js').load();
const TRACK = 240, clampTo = (v, l) => Math.max(-l, Math.min(l, v)), FW = path.join(__dirname, '..', '..', 'firmware', 'base_esp32_balance');
const { Robot } = require('./robot.js');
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
