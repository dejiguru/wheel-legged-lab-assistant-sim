// Step 4: the same new drives with fixed settings and with the stance network. Neither is told the slope, and only "fixed" is told about cargo.
// Run: node 4_compare.js [part] [parts]
const { BalanceSim, Ground, DATA, DEG, R, clone, run } = require('./rollout.js');
const part = +process.argv[2] || 0, parts = +process.argv[3] || 1; let q = 777; const rnd = () => { q = (q * 1664525 + 1013904223) % 4294967296; return q / 4294967296; }, U = (a, b) => a + (b - a) * rnd();
const kinds = { 'fixed, cargo switch set right': m => { }, 'fixed, cargo switch forgotten': m => { m.fix = false; }, 'stance network': m => { m.smart = true; } };
const J = [.2, .25, .3, .35, .4, .45, .5, .55, .6, .7, .8], hold = m => { let best = 0; for (const j of J) { if ([1, -1].some(s => { const c = clone(m); c.shove(j * s); let t = false; run(c, 2, x => { if (x.lying) t = true; }); return t || c.fallen; })) break; best = j; } return best; };
let i = 0;
for (const slope of [-15, -8, 0, 8, 15]) for (const cargo of [0, 1]) for (const speed of [0, .3]) {
  const draw = Array.from({ length: 2 }, () => ({ motor: U(.85, 1.15), volts: U(10.4, 12.3), imu: U(-.3, .3), rough: rnd() < .5 ? 0 : .6 })); if (i++ % parts !== part) continue;
  const line = [];
  for (const [name, set] of Object.entries(kinds)) {
    let v = 0, push = 9, fell = 0, pk = 0, gs = [], ge = [];
    for (const D of draw) {
      const g = new Ground(x => { const a = Math.max(0, Math.abs(x) - .3) * Math.sign(x); return (slope >= 0 || 1) * a * Math.tan(slope * DEG) + D.rough * (.0016 * Math.sin(x * 29) + .0012 * Math.sin(x * 61 + 1)); }, R);
      const m = new BalanceSim(DATA, 36, cargo, g); m.r = { ...m.r, torque_per_volt: m.r.torque_per_volt * D.motor }; m.vBat = D.volts; m.imuError = D.imu; m.setBody(); if (name.includes('forgotten')) m.refOffset = 0; set(m);
      m.slid = 1; m.asked = speed; run(m, 3.5); const x0 = m.s1; run(m, 2, z => { pk = Math.max(pk, Math.abs(z.command)); });
      if (m.fallen) { fell++; continue; } v += (m.s1 - x0) / 2 / draw.length; if (m.guess) { gs.push(m.guess.slope.toFixed(0)); ge.push((m.guess.cargo * 350).toFixed(0)); } push = Math.min(push, hold(m));
    }
    line.push(`${name}: ${fell ? 'FELL ' + fell : v.toFixed(2) + ' m/s, push ' + push.toFixed(2) + ', power ' + pk.toFixed(0)}` + (gs.length ? ` (it thinks ${gs.join(' and ')} deg, ${ge.join(' and ')} g)` : ''));
  }
  console.log(`slope ${slope}, cargo ${cargo * 350} g, asked ${speed}\n   ` + line.join('\n   '));
}
