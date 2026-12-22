// Turning everywhere. Run: node test_turn.js 0 2   and   node test_turn.js 1 2
const { BalanceSim, Ground, DATA, DEG, R, run } = require('../stance_net/rollout.js'), { trial, robots } = require('./tune_turn.js');
const part = +process.argv[2] || 0, parts = +process.argv[3] || 1; let i = 0, bad = 0; const mine = () => i++ % parts === part;
function go(name, ground, o, plan) {
  if (!mine()) return; const m = new BalanceSim(DATA, o.crouch || 36, o.cargo || 0, ground); m.smart = o.smart !== false; m.level = o.level !== false; run(m, 1); let side = 0, pk = 0, tilt = 0, touch = false;
  const watch = z => { side = Math.max(side, Math.abs(z.sideUse)); pk = Math.max(pk, Math.abs(z.command) + Math.abs(z.diffCmd)); tilt = Math.max(tilt, Math.abs(z.roll) / DEG); if (z.lying) touch = true; };
  for (const [sec, set] of plan) { set(m); run(m, sec, watch); }
  const ok = !m.fallen && !touch; if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : m.tipped ? 'TIPPED' : 'FELL'} ${name}: heading ${(m.turn / DEG).toFixed(0)}, side limit used ${(side * 100).toFixed(0)} %, side tilt ${tilt.toFixed(1)}, power ${pk.toFixed(0)} %` + (m.guess ? `, feels ${m.guess.slope.toFixed(0)} deg ${(m.guess.cargo * 350).toFixed(0)} g` : ''));
}
const T = (v, r) => m => { m.asked = v; m.turnAsked = r; }, stop = T(0, 0), by = d => m => { m.asked = 0; m.turnBy = d * DEG; };
const slope = a => new Ground(x => x * Math.tan(a * DEG), R), flat = new Ground('flat', R);
if (part === 0) { const r = [90, -90, 180, 15].map(d => robots.map(o => trial({}, o, d))); console.log('8 robots, turns of 90 / -90 / 180 / 15 deg: falls', r.flat().filter(x => x.fell).length, ', worst end error', r.map(q => Math.max(...q.map(x => x.end)).toFixed(1)).join(' / '), 'deg'); }
for (const cargo of [0, 1]) {
  const g = cargo ? ' 350 g' : ' empty';
  go('spin on the spot, 3 turns' + g, flat, { cargo }, [[10, T(0, 2)], [1, stop]]);
  go('fastest curve 0.45 m/s, full turn rate' + g, flat, { cargo }, [[1.5, T(.45, 0)], [6, T(.45, 2)], [1, stop]]);
  go('same without leaning' + g, flat, { cargo, level: false }, [[1.5, T(.45, 0)], [6, T(.45, 2)], [1, stop]]);
  go('slalom' + g, flat, { cargo }, [[1, T(.3, 0)], ...Array.from({ length: 6 }, (_, k) => [.9, T(.3, k % 2 ? 1.5 : -1.5)]), [1, stop]]);
  go('pushed while turning' + g, flat, { cargo }, [[1.5, T(.3, 1.2)], [1.5, m => m.shove(.35)], [1.5, m => m.shove(-.35)], [1, stop]]);
  go('crouched 60 deg curve' + g, flat, { cargo, crouch: 60, smart: false }, [[1, T(.3, 0)], [4, T(.3, 1.5)], [1, stop]]);
  for (const a of [5, 10, 15]) {
    go(`full circle on a ${a} deg slope` + g, slope(a), { cargo }, [[7, T(.25, 1)], [1.5, stop]]);
    go(`spin on a ${a} deg slope` + g, slope(a), { cargo }, [[5, T(0, 1.5)], [1.5, stop]]);
    go(`stop across a ${a} deg slope` + g, slope(a), { cargo }, [[3, by(90)], [3, T(.25, 0)], [1, stop]]);
  }
  for (const k of ['cables', 'step', 'rough', 'oneside', 'waves']) go(`curves on ${k}` + g, new Ground(k, R), { cargo }, [[2, T(.3, 0)], [2, T(.3, 1)], [4, T(.3, -1)], [2, T(.3, 1)], [1, stop]]);
}
console.log(bad, 'failures of', Math.ceil((i - part) / parts));
