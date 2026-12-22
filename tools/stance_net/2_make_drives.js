// Step 2: random drives. Ten times a second it writes what the robot feels and the right answer to drives_<part>.bin (float32 rows).
// Run: node 2_make_drives.js <part> <seed> <number of drives> [closed]     closed: the trained network is already driving (second round)
const fs = require('fs'), path = require('path'), { BalanceSim, Ground, DATA, DEG, R, idealTrim } = require('./rollout.js');
const [part, seed, N, closed] = [process.argv[2], +process.argv[3], +process.argv[4], process.argv[5] === 'closed'];
let q = seed; const rnd = () => { q = (q * 1664525 + 1013904223) % 4294967296; return q / 4294967296; }, U = (a, b) => a + (b - a) * rnd();
const G = [0, 1].flatMap(p => JSON.parse(fs.readFileSync(path.join(__dirname, `fine_${p}.json`)))).filter(g => g.crouch === 36), NEED = 0.4;
// fastest speed at which it still survives a push of NEED N s
const table = [-15, -10, -5, 0, 5, 10, 15].map(s => [0, 1].map(c => { const r = G.filter(g => g.slope === s && g.cargo === c).sort((a, b) => a.speed - b.speed); let v = 0.45; for (let i = 1; i < r.length; i++) if (r[i].clean < NEED) { const a = r[i - 1], b = r[i]; v = a.clean <= NEED ? a.speed : a.speed + (a.clean - NEED) / (a.clean - b.clean) * (b.speed - a.speed); break; } return Math.max(0.1, v); }));
function safeSpeed(slope, cargo) { const x = Math.max(0, Math.min(5.999, (slope + 15) / 5)), i = Math.floor(x), f = x - i, at = k => table[k][0] + cargo * (table[k][1] - table[k][0]); return at(i) * (1 - f) + at(i + 1) * f; }
if (require.main === module) {
  const rows = [], t0 = Date.now(); let falls = 0; if (part === '0') console.log('safe speed by slope (empty / 350 g):', table.map((t, i) => (i * 5 - 15) + ': ' + t.map(v => v.toFixed(2)).join('/')).join('  '));
  for (let e = 0; e < N; e++) {
    const slopes = Array.from({ length: 14 }, () => rnd() < .3 ? 0 : U(-16, 16)), L = U(.5, 1.4), rough = rnd() < .5 ? 0 : U(0, 1), ph = U(0, 9), H = [0];
    slopes.forEach((s, i) => H.push(H[i] + L * Math.tan(s * DEG))); const off = 7 * L, seg = x => Math.max(0, Math.min(13, Math.floor((x + off) / L)));
    const base = x => { const i = seg(x); return H[i] + (x + off - i * L) * Math.tan(slopes[i] * DEG); };
    const m = new BalanceSim(DATA, rnd() < .5 ? 36 : U(36, 66), rnd() < .3 ? 0 : U(0, 1.1), new Ground(x => base(x) + rough * (.0016 * Math.sin(x * 29 + ph) + .0012 * Math.sin(x * 61 + 1) + .0008 * Math.sin(x * 97 + 2)), R));
    m.r = { ...m.r, torque_per_volt: m.r.torque_per_volt * U(.85, 1.15) }; m.vBat = U(10.2, 12.4); m.imuError = U(-.3, .3); m.setBody();
    m.slid = U(-2, 2); const mode = rnd(), noise = U(.6, 1.3); if (closed) m.smart = true; m.asked = rnd() < .4 ? 0 : U(-.45, .45);
    for (let i = 0; i < 6000; i++) {
      if (i % 1500 === 1499) { m.asked = rnd() < .4 ? 0 : U(-.45, .45); if (!closed) m.crouchGoal = rnd() < .5 ? 36 : U(36, 66); }
      if (i % 2000 === 1000) m.shove(U(-.25, .25));
      const x = m.x, slope = Math.atan((base(x + .03) - base(x - .03)) / .06) / DEG;
      if (!closed && i % 5 === 0) { const want = mode < .3 ? 0 : idealTrim(m, slope) * noise; m.trim += Math.max(-.6, Math.min(.6, want - m.trim)); }
      m.step(); if (m.fallen) { falls++; break; }
      if (i % 50 === 0 && i > 400) { const dir = m.vSet !== 0 ? Math.sign(m.vSet) : Math.sign(m.asked) || 1; rows.push(...m.features(), slope, m.cargo, idealTrim(m, slope), safeSpeed(slope * dir, Math.min(1, m.cargo)), 0); }
    }
  }
  fs.writeFileSync(path.join(__dirname, `drives_${part}.bin`), Buffer.from(new Float32Array(rows).buffer)); console.log(N, 'drives,', rows.length / 14, 'rows,', falls, 'falls,', (Date.now() - t0) / 1000, 's');
}
module.exports = { safeSpeed };
