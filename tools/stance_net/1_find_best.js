// Step 1: tries every crouch on every slope, load, speed and floor, and writes what happened to fine_<part>.json.
// (grid_*.json: the first, coarser run with 7 crouches, 2 floors and driving backwards; it gave the same answer: 36 deg is best.)
// Run: node 1_find_best.js 0 2   and   node 1_find_best.js 1 2   (part, number of parts)
const fs = require('fs'), path = require('path'), { start, run, clone, idealTrim, DEG } = require('./rollout.js');
const part = +process.argv[2] || 0, parts = +process.argv[3] || 1, out = [], t0 = Date.now(); let i = 0;
const PUSH = Array.from({ length: 21 }, (_, k) => .1 + k * .05);
function pushes(m, side) {          // [hardest push without touching the floor, hardest push after which it stands again]
  let clean = 0, safe = 0, still = true;
  for (const J of PUSH) {
    const c = clone(m); let touched = false; c.shove(J * side); run(c, 2.2, q => { if (q.lying) touched = true; });
    if (c.fallen || c.lying || Math.abs(c.s[0]) > 6 * DEG) break;
    safe = J; if (touched) still = false; if (still) clean = J;
  }
  return [clean, safe];
}
for (const slope of [-15, -10, -5, 0, 5, 10, 15]) for (const cargo of [0, 1]) for (const speed of [0, .15, .3, .45]) for (const rough of [0]) for (const crouch of [36, 53, 70]) {
  if (i++ % parts !== part) continue;
  const m = start(crouch, cargo, slope, rough, speed); m.trim = idealTrim(m, slope); let pk = 0, touch = false;
  const ok = run(m, 2.5, q => { if (q.lying) touch = true; }) && run(m, 1, q => { pk = Math.max(pk, Math.abs(q.command)); if (q.lying) touch = true; });
  const f = ok && !touch ? pushes(m, 1) : [0, 0], b = ok && !touch ? pushes(m, -1) : [0, 0];
  out.push({ slope, cargo, speed, rough, crouch, ok: ok && !touch, power: +pk.toFixed(1), real: +m.v.toFixed(3), clean: Math.min(f[0], b[0]), safe: Math.min(f[1], b[1]), trim: +m.trim.toFixed(2) });
}
fs.writeFileSync(path.join(__dirname, `fine_${part}.json`), JSON.stringify(out)); console.log(out.length, 'stances', (Date.now() - t0) / 1000, 's');
if (parts === 1 || process.argv[4]) for (const o of out) console.log(JSON.stringify(o));
