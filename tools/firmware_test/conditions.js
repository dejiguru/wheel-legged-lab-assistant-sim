// Harder simulations with the real control code (robot.js): more floors, other robots, pushes at bad moments, other bodies.
// node conditions.js terrain [part parts]   every floor x load x battery
// node conditions.js robots  [part parts]   robots that differ from the plan (weight, balance point, motors, sensors), chosen at random
// node conditions.js pushes  [part parts]   the hardest push he survives, at different moments
// node conditions.js limits  [part parts]   the highest step and steepest ramp
// node conditions.js body    [part parts]   what a change of weight or CAD does
const { Robot, F } = require('./robot.js'), { TERRAINS, PAIRS } = require('../viewer_3d/physics.js');
const soft = (x, a = .3, w = .3) => Math.max(0, Math.min(1, (Math.abs(x) - a) / w));
Object.assign(TERRAINS, {
  threshold15: x => x > .6 && x < .68 ? .015 : 0,                                          // a door threshold, 8 cm wide
  kerbdown15: x => x > .8 ? -.015 : 0, kerbup15: x => x > .8 ? .015 : 0,
  tiles: x => x > .3 && ((x % .3) + .3) % .3 < .006 ? -.004 : 0,                               // gaps between tiles
  gravel: x => soft(x) * (.002 * Math.sin(x * 83) + .0015 * Math.sin(x * 131 + 1) + .001 * Math.sin(x * 211 + 2)),
  stones: x => soft(x) * (.004 * Math.sin(x * 83) + .003 * Math.sin(x * 131 + 1) + .002 * Math.sin(x * 211 + 2)),       // too steep for these wheels: his limit
  rampbumps: x => { const a = x - .5; return a < 0 ? 0 : Math.tan(8 * Math.PI / 180) * Math.min(a, 1.5) + soft(x) * .0025 * Math.sin(x * 40); },
  downramp10: x => x < .5 ? 0 : -Math.tan(10 * Math.PI / 180) * Math.min(x - .5, 1.5),
});
Object.assign(PAIRS, {
  sideslope6: [x => soft(x, .3, .5) * .025, () => 0],                                          // the left wheel stays higher: 6 deg
  onewheelbump: [x => x > .7 && x < .8 ? .012 * Math.sin((x - .7) / .1 * Math.PI) : 0, () => 0],
});
// o.body: {mass, com, inertia: factors (inertia: on top of what mass and com already change), angle: deg}; o.mu: grip; o.drag: rolling friction (carpet), a factor; o.slow: extra sensor delay, steps
function make(o) {
  const r = new Robot(o), m = r.m, b = o.body;
  if (b) { const row = m.row.bind(m); m.row = (c, g) => { const q = row(c, g); return [q[0] * (b.mass || 1), q[1] * (b.com || 1), q[2] * (b.mass || 1) * (b.com || 1) ** 2 * (b.inertia || 1), q[3] + (b.angle || 0)]; }; }
  if (o.mu) m.mu = o.mu; if (o.drag) m.r = { ...m.r, friction_running_v: m.r.friction_running_v * o.drag };
  if (b || o.drag) m.setBody();
  for (let i = 0; i < (o.slow || 0); i++) m.late.push(m.imu());
  r.lean = new F.LeanFilter(); r.lean.begin(m.imu()[0] + r.o.accErr, 0);
  return r;
}
const stand = (o, s = 4) => make(o).run(s);
const say = (ok, name, text) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'WEAK'} ${name}: ${text}`); }; let bad = 0, at = 0;
const [, , what, part = 0, parts = 1] = process.argv, mine = () => at++ % +parts === +part;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, spread = d => (rnd() * 2 - 1) * d;

const WORK = {
  terrain() {
    const cases = [{}, { cargo: 1 }, { cargo: 1, volts: 9.9, motor: .9 }];
    const floors = [...['flat', 'cables', 'step', 'threshold15', 'kerbup15', 'kerbdown15', 'tiles', 'rough', 'gravel', 'ramp10', 'ramp15', 'downramp10', 'rampbumps', 'oneside', 'waves', 'sideslope6', 'onewheelbump'].map(ground => ({ ground })), { drag: 3, name: 'carpet' }, { mu: .25, name: 'slippery' }, { mu: .25, ground: 'ramp5', name: 'slippery ramp5' }];
    for (const f of floors) for (const c of cases) { if (!mine()) continue;
      const r = stand({ ...f, ...c, noise: 1 }), p = r.m.p1; r.worstTilt = 0; r.most = 0; r.c.askSpeed = .3; let halts = 0; r.run(8, q => { if (q.c.blockedAhead) halts++; }); const gone = r.m.p1 - p, fell = r.has(F.EV_FALLEN); r.c.askSpeed = 0; r.run(4); const w = r.m.p1; r.run(3);
      say(r.up && !fell && gone > 1.2 && Math.abs(r.m.p1 - w) < .1, `${f.name || f.ground}${c.cargo ? ' +350 g' : ''}${c.volts ? ' low battery' : ''}`, `${fell ? 'FELL, ' : ''}${gone.toFixed(2)} m in 8 s, tilt ${r.worstTilt.toFixed(1)}, power ${r.most.toFixed(0)} %, after stopping moves ${(100 * Math.abs(r.m.p1 - w)).toFixed(0)} cm in 3 s${halts > 100 ? `, lasers held him ${(halts / 500).toFixed(1)} s` : ''}`); }
  },
  robots() {
    const n = +process.env.N || 120; let fell = 0, no = 0, never = 0; const list = [];
    for (let i = 0; i < n; i++) {
      const o = { noise: 1, cargo: rnd() < .5 ? 0 : rnd(), motor: 1 + spread(.2), volts: 11.1 + spread(1.3), drag: 1 + rnd() * 2, imu: spread(.8), gyroErr: spread(.2), mu: .4 + rnd() * .5, slow: Math.floor(rnd() * 3), body: { mass: 1 + spread(.15), com: 1 + spread(.12), inertia: 1 + rnd() * .12, angle: spread(1.2) }, ground: ['flat', 'rough', 'cables', 'ramp10', 'waves', 'gravel'][Math.floor(rnd() * 6)] };
      if (!mine()) continue; const r = stand(o); r.worstTilt = 0; r.c.askSpeed = .3; r.run(5); r.c.askSpeed = 0; r.run(1); r.c.turnBy(120); r.run(4); r.c.askSpeed = -.15; r.run(2); r.c.askSpeed = 0; r.run(2);
      if (!r.has(F.EV_BALANCING)) { never++; no++; list.push(0); console.log(`     DID NOT START robot ${i}, tilt shown ${r.c.tilt.toFixed(1)}`); continue; }
      const f = !r.up || r.has(F.EV_FALLEN); if (f) fell++; no++; list.push(r.worstTilt); if (f || r.worstTilt > 12) console.log(`     ${f ? 'FELL' : 'tilt ' + r.worstTilt.toFixed(0)} robot ${i} ${JSON.stringify(o, (k, v) => typeof v === 'number' ? +v.toFixed(2) : v)} events ${r.log.map(q => q[1])}`);
    }
    list.sort((a, b) => a - b); say(!fell && !never, 'robots', `${no - fell - never} of ${no} (${never} did not start) drove, turned and reversed without a fall; tilt: middle ${list[no >> 1].toFixed(1)}, worst ${list[no - 1].toFixed(1)}`);
  },
  pushes() {
    const base = [['standing', {}], ['driving', {}, r => { r.c.askSpeed = .3; }, 2.5], ['driving, push comes at once after start', {}, r => { r.c.askSpeed = .3; }, .4], ['turning', {}, r => r.c.turn.setRate(2), 1], ['driving and turning', {}, r => { r.c.askSpeed = .3; r.c.turn.setRate(1); }, 2], ['crouched', {}, r => { r.c.askCrouch = 60; }, 2], ['dancing', {}, r => r.c.perform(F.DANCE), 2.3],
      ['on a 10 deg ramp', { ground: 'ramp10' }, r => { r.c.askSpeed = .3; r.run(5); r.c.askSpeed = 0; }, 2], ['load and low battery', { cargo: 1, volts: 9.9, motor: .9 }], ['load, driving, low battery', { cargo: 1, volts: 9.9, motor: .9 }, r => { r.c.askSpeed = .3; }, 2.5], ['slippery', { mu: .25 }], ['carpet', { drag: 3 }], ['slow sensors', { slow: 2 }]];
    for (const [n, o, act, wait] of base) { if (!mine()) continue; const out = [];
      for (const s of [1, -1]) { let lo = 0, hi = 1.2; for (let k = 0; k < 5; k++) { const J = (lo + hi) / 2; let ok = true; for (let z = 0; z < 2 && ok; z++) { const r = stand({ ...o, noise: 1 }, 3); if (act) { act(r); r.run(wait); } if (!r.up) { ok = false; break; } r.m.shove(J * s); r.run(3); ok = r.up && !r.has(F.EV_FALLEN); } if (ok) lo = J; else hi = J; } out.push(lo); }
      say(Math.min(...out) >= .3, 'push while ' + n, `from behind ${out[0].toFixed(2)}, from the front ${out[1].toFixed(2)} N s`); }
  },
  // how high a step and how steep a ramp he manages, by grip (0.8 clean rubber, 0.5 dusty tiles) and load: 3 tries each
  limits() {
    for (const mu of [.8, .6, .45]) for (const cargo of [0, 1]) { if (!mine()) continue; const out = [];
      for (const [kind, list] of [['step', [.006, .008, .010, .012, .015, .018, .021, .025]], ['ramp', [10, 14, 18, 22, 26]]]) { let best = 0;
        for (const h of list) { TERRAINS.trial = kind === 'step' ? x => x > .8 ? h : 0 : x => x < .5 ? 0 : Math.tan(h * Math.PI / 180) * Math.min(x - .5, 1);
          let ok = 0; for (let k = 0; k < 3; k++) { const r = stand({ ground: 'trial', mu, cargo, noise: 1 }, 3); r.c.askSpeed = .3; r.run(8); if (r.up && !r.has(F.EV_FALLEN) && r.m.p1 > 1.2) ok++; } if (ok < 3) break; best = h; }
        out.push(kind === 'step' ? 'step ' + best * 1000 + ' mm' : 'ramp ' + best + ' deg'); }
      console.log(`     grip ${mu}${cargo ? ', 350 g' : ''}: ${out.join(', ')}`); }
  },
  body() {
    const list = [['as planned', {}], ['+15 % weight', { mass: 1.15 }], ['-15 % weight', { mass: .85 }], ['weight 15 mm higher', { com: 1.088 }], ['weight 15 mm lower', { com: .912 }], ['weight 30 mm lower', { com: .824 }], ['balance point 2 deg off', { angle: 2 }], ['stands low (55 deg)', {}, 55]];
    for (const [n, b, low] of list) { if (!mine()) continue; const out = [];
      for (const cargo of [0, 1]) { const o = { body: b, cargo, noise: 1 }, ready = () => { const r = make(o); if (low) r.c.askCrouch = low; return r.run(4); }; let J = 9; for (const s of [1, -1]) { let lo = 0, hi = 1.4; for (let k = 0; k < 6; k++) { const q = (lo + hi) / 2; let ok = true; for (let z = 0; z < 2 && ok; z++) { const r = ready(); ok = r.has(F.EV_BALANCING) && r.up; r.m.shove(q * s); r.run(2.5); ok = ok && r.up && !r.has(F.EV_FALLEN); } if (ok) lo = q; else hi = q; } J = Math.min(J, lo); }
        const r = ready(); let e = 0, k = 0; r.run(3, q => { e += Math.abs(q.c.left); k++; }); out.push(`push ${J.toFixed(2)}, power standing ${(e / k).toFixed(0)} %`); }
      console.log(`     ${n.padEnd(24)} empty: ${out[0]}   350 g: ${out[1]}`); }
  },
};
module.exports = { make, stand, WORK };
if (require.main === module) { const t = Date.now(); if (!WORK[what]) throw Error('say terrain, robots, pushes, limits or body'); WORK[what](); console.log(`${bad} weak, ${((Date.now() - t) / 1000).toFixed(0)} s`); }
