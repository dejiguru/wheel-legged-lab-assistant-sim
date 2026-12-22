// Step 5: the stance network on every terrain of the 3D page, plus dance, pushes and getting up. Run: node 5_terrains.js [part] [parts]
const { BalanceSim, Ground, DATA, R, run } = require('./rollout.js'), part = +process.argv[2] || 0, parts = +process.argv[3] || 1; let i = 0;
for (const k of ['flat', 'ramp5', 'ramp10', 'ramp15', 'cables', 'step', 'rough', 'oneside', 'waves']) {
  if (i++ % parts !== part) continue; const g = new Ground(k, R), out = [];
  for (const smart of [false, true]) for (const cargo of [0, 1]) for (const dir of [1, -1]) {
    const m = new BalanceSim(DATA, 36, cargo, g); m.smart = smart; run(m, 1); m.asked = .3 * dir; let pk = 0, lo = 9, hi = 0, last = m.x, touch = false;
    for (let j = 0; j < 5000 && !m.fallen; j++) { m.step(); pk = Math.max(pk, Math.abs(m.command)); if (m.lying) touch = true; if (j > 1000 && j % 250 === 0) { const v = Math.abs(m.x - last) / .5; lo = Math.min(lo, v); hi = Math.max(hi, v); } if (j % 250 === 0) last = m.x; }
    m.asked = 0; run(m, 2); m.shove(.3 * dir); run(m, 3); m.sway = true; run(m, 4); m.sway = false; run(m, 1);
    out.push((smart ? 'network' : 'fixed  ') + (cargo ? ' 350 g ' : ' empty ') + (dir > 0 ? 'fwd ' : 'back') + ': ' + (m.fallen || touch ? 'FELL' : `ok, speed ${lo.toFixed(2)} to ${hi.toFixed(2)}, power ${pk.toFixed(0)}`));
  }
  console.log(k + '\n   ' + out.join('\n   '));
}
if (part === 0) for (const side of [1, -1]) for (const cargo of [0, 1]) { const m = new BalanceSim(DATA, 36, cargo); m.smart = true; run(m, 1); m.shove(1.8 * side); for (let j = 0; j < 2000; j++) m.step(); const f = m.fallen; m.standUp(); for (let j = 0; j < 4500; j++) m.step(); console.log('knocked over', f, '-> gets up with the network on:', !m.fallen, 'crouch back to', m.crouch.toFixed(0), 'load it feels', m.guess && (m.guess.cargo * 350).toFixed(0) + ' g'); }
