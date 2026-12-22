// Finds the gains of the turn control: the same turns with many gains on many different robots. Run: node tune_turn.js
const { BalanceSim, Ground, DATA, R, run } = require('../stance_net/rollout.js'), DEG = Math.PI / 180;
let q = 5; const rnd = () => { q = (q * 1664525 + 1013904223) % 4294967296; return q / 4294967296; }, U = (a, b) => a + (b - a) * rnd(), flat = new Ground('flat', R);
const robots = Array.from({ length: 8 }, (_, i) => ({ motor: U(.8, 1.15), volts: U(10.4, 12.4), inertia: U(.7, 1.6), mu: U(.5, 1), cargo: i % 2, speed: i % 4 < 2 ? 0 : .3 }));
function trial(gain, o, deg = 90) {
  const m = new BalanceSim(DATA, 36, o.cargo, flat); m.r = { ...m.r, torque_per_volt: m.r.torque_per_volt * o.motor }; m.vBat = o.volts; m.yawInertia = o.inertia; m.mu = o.mu; Object.assign(m.turnGain, gain); m.setBody();
  m.asked = o.speed; run(m, 1.2); m.turnBy = deg * DEG; let over = 0, done = 9, wild = 0, last = 0, pk = 0, t = 0;
  run(m, 2.6, z => { t += z.dt; const e = z.turn / DEG - deg; over = Math.max(over, e); if (Math.abs(e) > 2) done = t; wild += Math.abs(z.diffCmd - last); last = z.diffCmd; pk = Math.max(pk, Math.abs(z.command) + Math.abs(z.diffCmd)); });
  return { fell: m.fallen, end: Math.abs(m.turn / DEG - deg), over, done, wild, pk };
}
module.exports = { trial, robots };
if (require.main === module) {
  const t0 = Date.now(), all = [];
  for (const kp of [5, 10, 20, 40, 70]) for (const ki of [30, 80, 160, 320]) {
    const T = robots.map(o => trial({ kp, ki }, o)), max = k => Math.max(...T.map(x => x[k]));
    all.push({ kp, ki, fell: T.filter(x => x.fell).length, end: max('end'), over: max('over'), done: max('done'), wild: max('wild'), pk: max('pk'), cost: max('end') + max('over') + 3 * max('done') + max('wild') / 60 + 100 * T.filter(x => x.fell).length });
  }
  all.sort((a, b) => a.cost - b.cost); console.log('best first; worst of 8 robots for a 90 degree turn');
  for (const a of all.slice(0, 7).concat(all.slice(-1))) console.log(`kp ${a.kp} ki ${a.ki}: falls ${a.fell}, end error ${a.end.toFixed(1)} deg, overshoot ${a.over.toFixed(1)}, within 2 deg after ${a.done.toFixed(2)} s, command travel ${a.wild.toFixed(0)} %, power ${a.pk.toFixed(0)}`);
  console.log((Date.now() - t0) / 1000, 's');
}
