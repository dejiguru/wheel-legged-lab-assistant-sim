// Checks a new body print file against the old one and the real parts.
//   node tools/check_body.js new_torso.stl old_torso.stl [new_lid.stl]
// New files in robot coordinates; the old one lies on its front face (as in stl_v6).
const fs = require('fs');
function load(f, lying) {
  const b = fs.readFileSync(f), n = b.readUInt32LE(80), o = [];
  if (b.length === 84 + 50 * n) for (let i = 0; i < n * 3; i++) { const q = 84 + ((i / 3) | 0) * 50 + 12 + (i % 3) * 12; o.push(b.readFloatLE(q), b.readFloatLE(q + 4), b.readFloatLE(q + 8)); }
  else { const s = b.toString('latin1'); if (!/endsolid/.test(s.slice(-60))) throw Error('file cut short: ' + f); for (const m of s.matchAll(/vertex\s+(\S+)\s+(\S+)\s+(\S+)/g)) o.push(+m[1], +m[2], +m[3]); }
  if (lying) for (let i = 0; i < o.length; i += 3) { const x = o[i]; o[i] = 56 - o[i + 2]; o[i + 2] = x; }
  return Float64Array.from(o);
}
function info(T, dir) {          // dir = +1: printed on the +X face, -1: on the -X face
  const n = T.length / 9, id = new Map(), F = [];
  for (let i = 0; i < n * 3; i++) { const k = [0, 1, 2].map(j => Math.round(T[i * 3 + j] * 1e4)).join(); let v = id.get(k); if (v === undefined) id.set(k, v = id.size); F.push(v); }
  const E = new Map(), par = [...id.values()], root = x => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
  let vol = 0, flat = 0, steep = 0, bed = -1e9; const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], where = {};
  for (let i = 0; i < T.length; i += 3) bed = Math.max(bed, dir * T[i]);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) { const a = F[i * 3 + k], b = F[i * 3 + (k + 1) % 3]; if (a !== b) { const q = Math.min(a, b) + '_' + Math.max(a, b); E.set(q, (E.get(q) || 0) + (a < b ? 1 : -1)); par[root(a)] = root(b); } }
    const t = T.subarray(i * 9, i * 9 + 9), u = [t[3] - t[0], t[4] - t[1], t[5] - t[2]], w = [t[6] - t[0], t[7] - t[1], t[8] - t[2]];
    const c = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], A = Math.hypot(...c) / 2;
    vol += (t[0] * c[0] + t[1] * c[1] + t[2] * c[2]) / 6;
    for (let k = 0; k < 9; k++) { lo[k % 3] = Math.min(lo[k % 3], t[k]); hi[k % 3] = Math.max(hi[k % 3], t[k]); }
    if (A > 1e-9 && Math.max(dir * t[0], dir * t[3], dir * t[6]) < bed - 0.3) { const d = dir * c[0] / 2 / A; if (d > .985) { flat += A; const k = t[0].toFixed(0); where[k] = (where[k] || 0) + A; } else if (d > .766) steep += A; }
  }
  let open = 0; for (const v of E.values()) if (v) open++;
  return `pieces ${new Set(par.map((_, i) => root(i))).size}, open edges ${open}, ${(vol / 1000).toFixed(1)} cm3, size ${lo.map((v, i) => (hi[i] - v).toFixed(1)).join(' x ')}, hanging: flat ${flat.toFixed(0)} mm2, steeper than 40 deg ${steep.toFixed(0)} mm2; most flat at x = ` + Object.entries(where).sort((a, b) => b[1] - a[1]).slice(0, 5).map(e => `${e[0]} (${e[1].toFixed(0)})`).join(', ');
}
function hit(T, p) {             // is the point inside plastic?
  const d = [.0131, .0077, 1]; let c = 0;
  for (let i = 0; i < T.length; i += 9) {
    const x = T[i], y = T[i + 1], z = T[i + 2], e1 = [T[i + 3] - x, T[i + 4] - y, T[i + 5] - z], e2 = [T[i + 6] - x, T[i + 7] - y, T[i + 8] - z], h = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]], D = e1[0] * h[0] + e1[1] * h[1] + e1[2] * h[2];
    if (Math.abs(D) < 1e-12) continue;
    const s = [p[0] - x, p[1] - y, p[2] - z], u = (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]) / D; if (u < 0 || u > 1) continue;
    const q = [s[1] * e1[2] - s[2] * e1[1], s[2] * e1[0] - s[0] * e1[2], s[0] * e1[1] - s[1] * e1[0]], v = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / D; if (v < 0 || u + v > 1) continue;
    if ((e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) / D > 0) c++;
  }
  return c & 1;
}
const N = load(process.argv[2]), O = load(process.argv[3], true), LID = process.argv[4] && load(process.argv[4]);
console.log('new body:', info(N, 1)); console.log('old body:', info(O, 1)); if (LID) console.log('new lid: ', info(LID, -1));

// real parts: [centre], [size]
const P = { driver: [[-14.5, 0, -44], [55, 55, 16]], battery: [[27.7, 0, -9.5], [35, 110, 25]], esp32: [[-19, -34, 15.1], [25.4, 48.26, 1.6]], imu: [[19, 0, 11.3], [16, 21, 1.6]], ubec: [[-16, 42, 13.5], [50, 17, 10]], converterL: [[29.5, 35, 15.2], [29, 18, 5.4]], converterR: [[29.5, -35, 15.2], [29, 18, 5.4]], laser: [[48, 0, -34], [4, 25, 10.7]] };
for (const s of [-1, 1]) { P['servo' + s] = [[10, s * 49.55, -36], [40.2, 42.3, 20.2]]; P['servo ears' + s] = [[10, s * 58.4, -36], [54.3, 3.2, 20.2]]; }
for (const [k, [c, z]] of Object.entries(P)) {
  let a = 0, b = 0, l = 0, n = 0; const g = z.map(q => Math.max(2, Math.min(6, Math.ceil(q / 5))));
  if (k.startsWith('servo')) g[2] = 6;
  for (let i = 0; i < g[0]; i++) for (let j = 0; j < g[1]; j++) for (let m = 0; m < g[2]; m++) { const p = [i / (g[0] - 1), j / (g[1] - 1), m / (g[2] - 1)].map((t, q) => c[q] + (t - .5) * (z[q] - .2)); if (k.startsWith('servo') && Math.abs(p[1]) > 60 && Math.abs(p[2] + 36) < .5) continue; /* the snap-out rib */ n++; a += hit(N, p); b += hit(O, p); if (LID) l += hit(LID, p); }
  console.log(a > b || l ? 'FAIL' : 'ok  ', k, `touches plastic at ${a} of ${n} points (old ${b}, lid ${l})`);
}
// holes: open on the axis, plastic round it
const H = { skid: [[-28, 34, -58], [34, 34, -58], [-28, -34, -58], [34, -34, -58]], tray: [[-82, 40, 63], [-42, 40, 64], [-82, -40, 63], [-42, -40, 64]], 'lid rear': [[-41, 46, 40], [-41, 46, -42], [-41, -46, 40], [-41, -46, -42]], 'lid top': [[-10.5, 24, 53], [-10.5, -24, 53]], neck: [[20, 15, 76], [20, -15, 76]], 'tie rod': [[34, 84, -59.9], [34, -84, -59.9]], driver: [[9.6, 24.1, -55], [-38.6, 24.1, -55], [9.6, -24.1, -55], [-38.6, -24.1, -55]], servo: [-14, 34].flatMap(x => [-41, -31].flatMap(z => [[x, 66, z], [x, -66, z]])) };
for (const [k, L] of Object.entries(H)) {
  const ax = { skid: 2, tray: 2, 'lid top': 2, driver: 2, 'lid rear': 0 }[k] ?? 1, r = k === 'neck' || k === 'tie rod' ? 3 : 2.3;
  const f = T => L.map(p => { let c = 0; for (let i = 0; i < 8; i++) { const q = [...p]; q[(ax + 1) % 3] += r * Math.cos(i * .785 + .1); q[(ax + 2) % 3] += r * Math.sin(i * .785 + .1); c += hit(T, q); } return [hit(T, p), c]; });
  const a = f(N), b = f(O); console.log(a.every((h, i) => !h[0] && h[1] >= Math.min(b[i][1], 6)) ? 'ok  ' : 'FAIL', 'holes', k, 'plastic round them, of 8:', a.map(h => (h[0] ? 'BLOCKED ' : '') + h[1]).join(' '), '(old', b.map(h => (h[0] ? 'BLOCKED ' : '') + h[1]).join(' ') + ')');
}
// the legs start at |Y| = 75: only the tie-rod anchors may stand out further
let far = 0; for (let i = 0; i < N.length; i += 3) if (Math.abs(N[i + 1]) > 74.05 && !(N[i] > 20 && N[i] < 50 && N[i + 2] < -45)) far++;
console.log(far ? 'FAIL' : 'ok  ', 'nothing reaches the legs', far || '');
if (LID) {   // the lid must not sit inside the body anywhere
  let bad = 0, worst = ''; for (let i = 0; i < LID.length; i += 9) { const p = [0, 1, 2].map(k => (LID[i + k] + LID[i + 3 + k] + LID[i + 6 + k]) / 3); if (hit(N, p)) { bad++; worst = p.map(v => v.toFixed(1)).join('/'); } }
  console.log(bad ? 'FAIL' : 'ok  ', 'lid fits its opening', bad ? bad + ' places, for example ' + worst : '');
}
