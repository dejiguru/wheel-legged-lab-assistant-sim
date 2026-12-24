// The head's real decisions (leo_brain.cc) drive the simulated robot through the real messages of both boards (link_test.js),
// with a pretend camera and a person who walks around. Nothing of LEO is copied: the C++ is translated with simple replacements.
// Run: node brain_test.js [part parts]
// The lens of the camera is not known yet, so following is tested with a narrow, a normal and a wide one.
const { Pair, HEAD, body, sprintf } = require('./link_test.js'), fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(process.env.LEO_HEAD || HEAD, 'leo_brain.cc'), 'utf8').replace(/\r/g, '');
const cut = (t, start) => { const at = t.indexOf(start), b = body(t, start), end = t.indexOf(b, at) + b.length + 1; return t.slice(at, end); };
const TYPE = '(?:int64_t|int|bool|float|size_t|auto|std::string|Mode|Goal|Fall|BodyState|Screen|ToolResult|EyesJob|void)';

function translate() {
  let t = src.slice(src.indexOf('namespace {') + 11, src.indexOf('}  // namespace')); t = t.replace(cut(t, 'void BrainTask(void*) {'), '');
  for (const f of ['void BrainSeesPerson(', 'EyesJob BrainEyesJob() {', 'void BrainStop() {', 'void BrainTouched(int kind) {']) { const s = src.indexOf(f); t += '\n' + cut(src.slice(s), src.slice(s, src.indexOf('{', s) + 1)); }
  t = t.replace(/\/\/.*$/gm, '').replace(/"\s*\n\s*"/g, '').replace(/' '/g, '" "')
    .replace(/^std::mutex.*$/gm, '').replace(/^\s*std::lock_guard<.*$/gm, '').replace(/std::atomic<bool> (\w+)\{(\w+)\};/g, 'let $1 = $2;')
    .replace(/enum class (\w+) \{([^}]*)\};/g, (m, n, l) => `const ${n} = {${l.split(',').map(q => `${q.trim()}: '${q.trim()}'`).join(',')}};`)
    .replace(/enum \w+ \{([^}]*)\};/g, (m, l) => l.split(',').map((q, i) => `const ${q.trim()} = ${i};`).join(' '))
    .replace(/(?:static )?const (?:char\* const|float) (\w+)\[\] = \{([^}]*)\};/g, 'const $1 = [$2];')
    .replace(/char (\w+)\[\d+\];/g, 'let $1;').replace(/snprintf\((\w+), sizeof\(\1\), /g, '$1 = sprintf(')
    .replace(new RegExp(`^${TYPE}&? (\\w+)\\(([^)]*)\\) \\{`, 'gm'), (m, n, a) => `function ${n}(${a.split(',').filter(q => q.trim()).map(q => q.match(/(\w+)&?(\s*=.*)?\s*$/).slice(1).join('')).join(', ')}) {`)
    .replace(new RegExp(`(^|[;{(]|\\n)(\\s*)(?:static )?(?:const )?${TYPE}&? (?=\\w+(?: =|,|;))`, 'g'), '$1$2let ')
    .replace(/\[[\w, ]*\]\(\) \{/g, '() => {').replace(/static_cast<int>\(/g, 'Math.trunc(').replace(/static_cast<\w+>\(/g, '(').replace(/\.value<[^>]*>\(\)/g, '')
    .replace(/nullptr/g, 'null').replace(/std::string::npos/g, '1e9').replace(/std::unexpected\(/g, 'refused(').replace(/std::to_string/g, 'String').replace(/std::string\(\)/g, '""').replace(/std::string\(/g, 'String(').replace(/std::(min|max)\(/g, 'Math.$1(').replace(/std::/g, '')
    .replace(/fabsf/g, 'Math.abs').replace(/roundf/g, 'Math.round').replace(/tapped\.exchange\(false\)/g, 'takeTap()').replace(/(\w)::(\w)/g, '$1.$2').replace(/(?<![\w.])(\d+\.?\d*)f\b/g, '$1');
  return t;
}
String.prototype.empty = function () { return this.length === 0; }; String.prototype.c_str = function () { return String(this); }; String.prototype.find = function (c) { const i = this.indexOf(c); return i < 0 ? 1e9 : i; };
const CODE = translate(); if (process.env.SHOW) fs.writeFileSync(process.env.SHOW, CODE);

class Leo {                                             // both boards, the brain, a camera and one person
  constructor(o = {}) {
    this.o = { fov: 65, late: .25, miss: .08, every: .12, person: null, ...o }; const p = this.p = new Pair(o), me = this; this.shown = []; this.sent = []; this.t = 0; this.heard = 0; this.views = []; this.nextLook = 0;
    const send = p.h.send; p.h.send = l => { this.sent.push([this.t, l]); send(l); };
    const env = { sprintf, refused: e => ({ error: e }), LinkSend: l => p.h.send(l), LinkAlive: () => p.h.alive(), LinkState: () => ({ ...p.h.state() }), esp_timer_get_time: () => p.h.us, esp_random: () => Math.floor(Math.random() * 4e9),
      Application: { GetInstance: () => ({ Schedule: f => f(), ToggleChatState() {} }) }, FaceSet: () => true, FaceNote: l => me.shown.push([me.t, l]), FaceLook() {}, ScreenShow() {}, Mode: { Autonomous: 'Autonomous', Manual: 'Manual' }, AiSlot: { Person: 0, Owner: 2 }, Screen: {}, EyesJob: { Nothing: 0, Meet: 1, Track: 2, Busy: 3 },
      AiReady: s => s === 0, AiOwnerSaved: () => false, AiSeesOwner: () => false, AiReport: () => '', ManualUrl: () => '', ManualPin: () => '', BrainSetMode() {}, strtof: s => parseFloat(s) || 0, clamp: (v, a, b) => Math.max(a, Math.min(b, v)) };
    this.b = new Function(...Object.keys(env), `${CODE}\nfunction takeTap() { const was = tapped; tapped = false; return was; }\nreturn { Tick, OnEvent, Do, GetStatus, BrainStop, BrainSeesPerson, BrainTouched, get goal() { return goal; }, get result() { return last_result; } };`)(...Object.values(env));
  }
  see() {                                               // what the person model would say: the box is cut off at the picture's edges
    const q = this.o.person, m = this.p.m.r.m; if (!q) return null; const [px, py] = q(this.t, this), dx = px - m.p1, dy = py - m.y, d = Math.hypot(dx, dy), side = Math.atan2(dy, dx) - m.turn, a = Math.atan2(Math.sin(side), Math.cos(side)) * 57.29578, half = this.o.fov / 2, up = half * .75;
    this.d = d; this.angle = a; if (Math.abs(a) > half + 3 || d < .25 || d > 7) return { found: false };
    const top = Math.min(up, Math.atan2(1.7 - .45, d) * 57.3 - 5 - m.pitch * 57.3 * 0), low = Math.max(-up, Math.atan2(-.45, d) * 57.3 - 5), k = Math.tan(half / 57.3), wide = Math.min(1, .45 / (2 * d * k));
    return { found: true, x: Math.max(-1, Math.min(1, -Math.tan(a / 57.3) / k)), size: Math.max(.02, (top - low) / (2 * up)), width: wide };
  }
  run(s, each) {
    for (let i = 0; i < s * 500; i++) {
      this.t += .002; const w = this.p.m.r;
      if (this.o.person) { const [px, py] = this.o.person(this.t, this), dx = px - w.m.p1, dy = py - w.m.y, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx) - w.m.turn; if (d * Math.abs(Math.sin(a)) < .22 && Math.cos(a) > 0) w.o.wall = w.m.p1 + d - .1; else w.o.wall = this.o.box && this.o.box(this.t, this) || undefined; if (!w.o.wall) w.eyes.sawFront(8190, 0); this.min = Math.min(this.min ?? 9, d); }
      this.p.step();
      while (this.heard < this.p.h.events.length) this.b.OnEvent(this.p.h.events[this.heard++]);
      if (this.t >= this.nextLook && this.b.goal !== 'None') { this.nextLook = this.t + this.o.every; const v = this.see(); if (v) this.views.push([this.t + this.o.late, Math.random() < this.o.miss ? { found: false } : v]); }
      while (this.views.length && this.views[0][0] <= this.t) { const v = this.views.shift()[1]; this.b.BrainSeesPerson(v.found, v.x || 0, v.width || 0); }
      if (i % 25 === 0) this.b.Tick(); if (each && i % 50 === 0) each(this);
    } return this;
  }
  get up() { return this.p.m.r.up; }
  after(t, word) { return this.sent.filter(q => q[0] >= t && q[1].startsWith(word)); }
}
let bad = 0, at = 0; const say = (ok, n, text) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'WEAK'} ${n}: ${text}`); };
const ready = o => new Leo(o).run(3), path3 = (v, list) => t => { let [x, y] = list[0], left = Math.max(0, t - 5) * v; for (let i = 1; i < list.length; i++) { const [a, b] = list[i], d = Math.hypot(a - x, b - y); if (left < d) return [x + (a - x) * left / d, y + (b - y) * left / d]; left -= d; x = a; y = b; } return [x, y]; };

const TESTS = [
  () => { for (const fov of [50, 65, 80]) for (const [x, y] of [[3, 0], [2.6, 1.1]]) { const l = ready({ fov, person: () => [x, y] }); const a = l.b.Do('come'); l.run(35); say(!a.error && l.up && l.b.result === 'I reached you' && l.d > .5 && l.d < 1.5, `come here, lens ${fov}, person ${Math.hypot(x, y).toFixed(1)} m away`, `ends ${l.d.toFixed(2)} m from the person: ${l.b.result}`); } },
  () => { for (const fov of [50, 65, 80]) { const l = ready({ fov, person: path3(.22, [[1.6, 0], [3.5, 0], [4.5, 1], [4.5, 2.5]]) }); l.b.Do('follow'); let far = 0, off = 0, n = 0; l.run(26, q => { if (q.t > 6) { far = Math.max(far, q.d); off += Math.abs(q.angle); n++; } }); say(l.up && l.b.goal === 'Follow' && far < 2.6 && l.min > .45 && l.d < 1.7, `follow a slow walk round a corner, lens ${fov}`, `nearest ${l.min.toFixed(2)} m, farthest ${far.toFixed(2)} m, at the end ${l.d.toFixed(2)} m, off centre ${(off / n).toFixed(0)} deg, job ${l.b.goal === 'Follow' ? 'still going' : l.b.result}`); } },
  () => { const l = ready({ person: t => t < 9 ? [2, 0] : t < 14 ? [2, 9] : [2, 1.2] }); l.b.Do('follow'); l.run(20); say(l.up && l.b.goal === 'Follow' && Math.abs(l.angle) < 15, 'person out of sight for 5 s', `finds him again: ${Math.abs(l.angle) < 15 && l.b.goal === 'Follow'}`);
    const k = ready({ person: t => t < 6 ? [2, 0] : [-30, 0] }); k.b.Do('follow'); k.run(20); say(k.up && k.b.goal === 'None' && Math.abs(k.p.m.r.c.speed) < .05, 'person gone', k.b.result); },
  () => { const l = ready({ person: () => [3.5, 0], box: t => t > 6 && t < 9 ? 1.2 : 0 }), o = l.see; l.p.m.r.o.wall = undefined; l.run(0); const run = l.run.bind(l); l.o.person = Object.assign(() => [3.5, .5]); l.b.Do('follow'); run(22); say(l.up && l.b.goal === 'Follow' && l.d < 1.7, 'somebody steps between for 3 s', `carries on after it: ${l.b.goal === 'Follow'}, ends ${l.d.toFixed(2)} m from the person`); },
  () => { const l = ready({ person: () => [3, 0] }); l.b.Do('follow'); l.run(2); const at = l.p.way; l.b.BrainStop(); l.run(3); say(l.up && l.b.goal === 'None' && l.p.way - at < .3, 'stop while following', `stops after ${(l.p.way - at).toFixed(2)} m`);
    const m = ready({}); m.b.Do('forward 1'); m.run(9); say(m.b.result === 'done' && Math.abs(m.p.way - 1) < .1, 'forward 1 m', `${m.p.way.toFixed(2)} m, ${m.b.result}`);
    const n = ready({}); n.b.Do('turn -90'); n.run(5); say(n.b.result === 'done' && Math.abs(n.p.turned + 90) < 6, 'turn right', `${n.p.turned.toFixed(0)} deg, ${n.b.result}`);
    const k = ready({}); k.b.Do('look'); k.run(16); say(k.b.goal === 'None' && Math.abs(k.p.turned) < 8, 'look around', `ends ${k.p.turned.toFixed(0)} deg from the start: ${k.b.result}`); },
  () => { const l = ready({}); l.p.m.r.m.shove(1.7); l.run(14); say(l.up && l.after(3, 'GETUP').length > 0, 'falls', `gets up by himself: ${l.up}`);
    const k = ready({}); k.p.m.r.m.shove(1.7); k.run(1.2); const t = k.t, r = k.p.m.r; k.run(.1); const held = () => { r.m.s[0] = .05; r.m.s[1] = 0; r.lean.angle = r.m.imu()[0]; }; k.run(4, held); for (let i = 0; i < 1000; i++) { held(); k.run(.002); } const tried = k.after(t, 'GETUP').length; const a = k.b.Do('act stand'); say(!tried && !a.error && k.after(t, 'ON').length === 1, 'picked up after a fall', `tried to get up in somebody's hands: ${tried} times; "stand up" ${a.error || 'works'}`); },
  () => { const l = ready({}); for (const [n, w] of [['act sway', 'SWAY'], ['act bounce', 'BOUNCE'], ['act dance', 'DANCE'], ['act crouch', 'CROUCH'], ['act stand', 'STAND']]) { const t = l.t, a = l.b.Do(n); l.run(11); say(l.up && !a.error && l.after(t, w).length === 1 && l.b.goal === 'None', n, l.b.result); }
    let fell = 0; for (let i = 0; i < 12; i++) { l.b.BrainTouched(1); l.run(3); if (!l.up) fell++; } say(!fell, 'patted on the head 12 times', `still standing: ${!fell}, turned ${l.p.turned.toFixed(0)} deg in all`); },
  () => { let n = 0, lost = 0, fell = 0, near = 9, far = 0; for (let i = 0; i < 14; i++) { const w = [[1.5, 0]]; let a = 0; for (let k = 0; k < 6; k++) { a += (Math.random() * 2 - 1) * 1.2; const [x, y] = w[k]; w.push([x + .8 * Math.cos(a), y + .8 * Math.sin(a)]); }
    const l = ready({ fov: 50 + Math.random() * 30, late: .15 + Math.random() * .35, miss: Math.random() * .25, every: .1 + Math.random() * .15, noise: 1, cargo: i % 2, person: path3(.15 + Math.random() * .1, w) }); l.b.Do('follow'); l.run(28); n++; if (!l.up) fell++; if (l.b.goal !== 'Follow') lost++; near = Math.min(near, l.min); far = Math.max(far, l.d); }
    say(!fell && !lost && near > .4 && far < 2, 'follow 14 random walks, slow and missing pictures', `fell ${fell}, lost ${lost}, nearest ${near.toFixed(2)} m, farthest at the end ${far.toFixed(2)} m`); },
];
const [, , part = 0, parts = 1] = process.argv; TESTS.forEach((f, i) => { if (i % +parts === +part) f(); }); console.log(bad ? `${bad} WEAK` : 'ALL OK'); process.exitCode = bad ? 1 : 0;
