// Joins the two boards on the PC: the real message code of the head (leo_link.cc) and of the main board (head_link.h and the
// orders in base_esp32_balance.ino) talk over a pretend cable, and the simulated robot obeys.
// Run: node link_test.js          all tests
//      node link_test.js broken   breaks the firmware text on purpose, one thing at a time: every fault must be noticed
// It translates the C++ with simple replacements (like translate.js), so a compiler can still find mistakes this does not.
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const { Robot, F } = require('./robot.js');
const ROOT = path.join(__dirname, '..', '..', 'firmware'), MAIN = path.join(ROOT, 'base_esp32_balance'), HEAD = path.join(ROOT, 'head_leo', 'main', 'boards', 'guition', 'jc4880p443c-leo');
const BREAK = {                                         // file, text to find, wrong text
  turnSign: ['base_esp32_balance.ino', 'setRate(limit(v, 1)', 'setRate(-limit(v, 1)'],
  timeout: ['base_esp32_balance.ino', 'if (moving && millis()', 'if (false && millis()'],
  timeoutTurn: ['base_esp32_balance.ino', 'if (turning && millis()', 'if (false && millis()'],
  word: ['head_link.h', 'is("TURNBY")', 'is("TURN_BY")'],
  stop: ['head_link.h', 'sendOrder(O_STOP)', 'sendOrder(O_ON)'],
  event: ['head_link.h', '"LOW_THING"', '"LOWTHING"'],
  field: ['leo_link.cc', '"batt"', '"battery"'],
  number: ['head_link.h', ' && *end == 0', ''],
  damaged: ['leo_link.cc', "|| *end != '\\0'", ''],
  missing: ['leo_link.cc', 'known < 16', 'known < 1'],
  alive: ['leo_link.cc', '< 1000000', '< 1e12'],
  blind: ['base_esp32_balance.ino', 'l.blind = control.blockedAhead && !(l.ahead || l.drop || l.low)', 'l.blind = false'],
  newline: ['leo_link.cc', '"\\n" + line', 'line'],
};
const broken = process.env.BREAK;
function read(dir, file) {
  let t = fs.readFileSync(path.join(dir, file), 'utf8').replace(/\r/g, '');
  if (broken && BREAK[broken][0] === file) { if (!t.includes(BREAK[broken][1])) throw Error('nothing to break: ' + broken); t = t.replace(BREAK[broken][1], () => BREAK[broken][2]); }
  return t;
}
const ino = read(MAIN, 'base_esp32_balance.ino'), link = read(MAIN, 'head_link.h'), head = read(HEAD, 'leo_link.cc'), brain = read(HEAD, 'leo_brain.cc'), manual = read(HEAD, 'leo_manual.cc');

// ---------------------------------------------------------------- C strings
class P {                                               // a char pointer: an array and a place in it
  constructor(a, i = 0) { this.a = a; this.i = i; }
  get(n = 0) { return this.a[this.i + n] || 0; }
  set(c) { this.a[this.i] = c; }
  at(n) { return new P(this.a, this.i + n); }
  text() { let s = ''; for (let n = 0; this.get(n); n++) s += String.fromCharCode(this.get(n)); return s; }
}
const cstr = s => new P([...s].map(c => c.charCodeAt(0)).concat(0)), str = s => s instanceof P ? s.text() : s;
const lib = {
  P, strcmp: (a, b) => str(a) === str(b) ? 0 : 1, strncmp: (a, b, n) => str(a).slice(0, n) === str(b).slice(0, n) ? 0 : 1,
  strchr: (p, c) => { for (let n = 0; p.get(n); n++) if (p.get(n) === c) return p.at(n); return null; },
  strcspn: (p, set) => { const q = p.text().search(RegExp('[' + set + ']')); return q < 0 ? p.text().length : q; },
  strtof: (p, end) => {
    const m = p.text().match(/^\s*[-+]?(?:nan|inf(?:inity)?|(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)/i), t = m ? m[0] : '';
    if (end) { end.a = p.a; end.i = p.i + t.length; }
    return !m ? 0 : /nan/i.test(t) ? NaN : /inf/i.test(t) ? (t.includes('-') ? -Infinity : Infinity) : Math.fround(parseFloat(t));
  },
  strtok_r: (p, sep, rest) => {
    if (!p) p = rest.p; const c = sep.charCodeAt(0); while (p.get() === c) p = p.at(1);
    if (!p.get()) { rest.p = p; return null; }
    const from = p; while (p.get() && p.get() !== c) p = p.at(1);
    if (p.get()) { p.set(0); p = p.at(1); } rest.p = p; return from;
  },
  sprintf: (f, ...a) => f.replace(/%(?:\.(\d))?([dfs])/g, (m, d, k) => { const v = a.shift(); return k === 'f' ? (Number.isFinite(v) ? v.toFixed(d) : String(v).toLowerCase()) : k === 'd' ? String(Math.trunc(+v)) : String(v); }),
  isfinite: Number.isFinite, fabsf: Math.abs, fminf: Math.min, fmaxf: Math.max,
};
function body(t, start) {                               // the text between the braces after `start`
  const at = t.indexOf(start); if (at < 0) throw Error('not found: ' + start);
  let i = t.indexOf('{', at + start.length - 1) + 1, d = 1; const from = i;
  while (d) { if (t[i] === '{') d++; if (t[i] === '}') d--; i++; } return t.slice(from, i - 1);
}
function js(t) {
  return t.replace(/\/\/.*$/gm, '')
    .replace(/"\s*\n\s*"/g, '')
    .replace(/'(\\?.)'/g, (m, c) => ({ '\\n': 10, '\\r': 13, '\\0': 0 })[c] ?? c.charCodeAt(0))
    .replace(/std::lock_guard<[^;]*;/g, '').replace(/std::vector<[^;]*> copy;/g, 'let copy;').replace(/ESP_LOGI\([^;]*;/g, '').replace(/portE\w+_CRITICAL\([^;]*;/g, '')
    .replace(/std::/g, '').replace(/nullptr/g, 'null').replace(/static_cast<int>\(v\)/g, 'Math.trunc(v)').replace(/static_cast<char>/g, '')
    .replace(/\(int\)(l\.\w+)/g, 'Math.trunc($1)').replace(/\(int\)v\b/g, 'Math.trunc(v)').replace(/\(HeadEvent\)/g, '').replace(/1UL/g, '1')
    .replace(/char ?\* ?rest = null;/g, 'const rest = {};').replace(/char ?\* ?end(?: = null)?;/g, 'const end = new P([]);').replace(/&(rest|end)\b/g, '$1')
    .replace(/\b(space|equals|line) \+ (\d)/g, '$1.at($2)').replace(/end != (space\.at\(1\))/g, 'end.i != $1.i').replace(/\*(space|equals) = (\d+);/g, '$1.set($2);').replace(/\*end\b/g, 'end.get()')
    .replace(/\b(equals)\[(\d)\]/g, '$1.get($2)').replace(/name\[(strcspn[^\]]*\))\] = 0;/g, 'name.at($1).set(0);').replace(/f\(name\)/g, 'f(name.text())')
    .replace(/auto is = \[line\]\(const char ?\* ?word\)/, 'const is = word =>').replace(/for \(auto& f : copy\)/g, 'for (const f of copy)')
    .replace(/BodyState b;/g, 'let b = newBody();').replace(/Live l = \{\};/g, 'let l = {};').replace(/const Live /g, 'let ').replace(/memcpy\([^;]*;/g, '')
    .replace(/TurnControl::MAX_RATE/g, 'control.turn.MAX_RATE').replace(/Laser &l\b/g, 'let l').replace(/\bstatic bool (was[^;]*);/g, '')
    .replace(/(?<![\w.])(\d+\.?\d*)f\b/g, '$1')
    .replace(/(^|[;{(]|\n)(\s*)(?:const )?(?:float|int|bool|size_t|uint32_t|char ?\*|char) ?(?=\w+ =)/g, '$1$2let ');
}

// ---------------------------------------------------------------- the main board
const list = (t, start) => body(t, start).replace(/\/\/.*$/gm, '').split(',').map(s => s.trim()).filter(Boolean).map(s => s.split(/\s*=\s*/)[0].replace(/"/g, ''));
const ORDERS = list(read(MAIN, 'leo_app.h'), 'enum OrderId : uint8_t {'), EVTS = list(link, 'enum HeadEvent : uint8_t {'), NAMES = list(link, 'EVENT_NAME[] = {');
const RX = +link.match(/struct LineReader \{ char text\[(\d+)\]/)[1], TIMEOUT = +read(MAIN, 'config.h').match(/COMMAND_TIMEOUT_MS = (\d+)/)[1];
const timeouts = ino.match(/^ *if \((?:moving|turning|false) && millis\(\).*$/gm).join('\n');
const consts = names => names.map((n, i) => `const ${n} = ${i};`).join('');

function mainBoard(o) {
  const r = new Robot(o), out = { r, sent: '', events: [], orders: [] };
  const code = `${consts(ORDERS)}${consts(EVTS)}const EVENT_NAME = ${JSON.stringify(NAMES)}, SWAY = 1, BOUNCE = 2, DANCE = 3, REST = 0, BALANCING = 1, FALLEN = 2, GETTING_UP = 3, LEG_TALL = 36, S_BASE = 'base', S_FLOOR = 'floor', SETTINGS = 0, LASER_SILENT_MS = 300, COMMAND_TIMEOUT_MS = ${TIMEOUT};
    const SETTING = { base: { lo: -8, hi: 8 } }, limit = (v, m) => Math.max(-m, Math.min(m, v)), between = (v, a, b) => Math.min(b, Math.max(a, v)), millis = () => Math.round(robot.t * 1000);
    const control = robot.c, eyes = robot.eyes, pitchFilter = robot.lean, rollFilter = { angle: 0 }, laser = [{ started: true, ok: true, lastMs: 0 }, { started: true, ok: true, lastMs: 0 }], value = { floor: 1 };
    let moving = false, turning = false, moveMs = 0, turnMs = 0, volts = 11.4, imuOk = true, gyroReady = true, batteryEmpty = false, dirtyBits = 0, saveBits = 0, wheelCount = [0, 0], testPower = [0, 0], testStartMs = 0, testRunning = false, wasAhead = false, wasDrop = false, wasLow = false, live;
    const applySetting = () => {}, tunerBegin = () => out.orders.push(['TUNE', 1]), tunerStop = () => out.orders.push(['TUNE', 0]);
    const queue = [], sendOrder = (id, value = 0, index = 0) => { out.orders.push([${JSON.stringify(ORDERS)}[id], value]); queue.push({ id, index, value }); };
    const events = [], pushEvent = e => { if (events.length < 16) events.push(e); };
    function obey(o) {${js(body(ino, 'static void obey(const Order &o) {'))}}
    function laserRules() {${js(body(ino, 'static void laserRules() {'))}}
    function publish(yawRate, left, right) {${js(body(ino, 'static void publish(float yawRate, float left, float right) {')).replace(/\blive = l/, 'live = l')}}
    function handleLine(line) {${js(body(link, 'inline void handleLine(char *line) {'))}}
    const reader = { text: new Array(${RX}).fill(0), n: 0, tooLong: false };
    function readLines(port, r) {${js(body(link, 'inline void readLines(Stream &port, LineReader &r) {')).replace('sizeof(r.text)', RX).replace('(char)port', 'port').replace('handleLine(r.text)', 'handleLine(new P(r.text))')}}
    function sendTelemetry() {${js(body(link, 'inline void sendTelemetry() {')).replace('readLive()', 'live').replace(/char text\[(\d+)\];/, 'let text, room = $1;').replace(/let n = snprintf\(text, sizeof\(text\),/, 'text = sprintf(').replace(/if \(n > 0[^;]*;/, 'if (text.length < room) out.sent += text; else throw Error("telemetry does not fit");')}}
    let last = 0; out.laser = laser; out.push = pushEvent; out.line = s => handleLine(cstr(s)); out.rx = [];
    const port = { available: () => out.rx.length, read: () => out.rx.shift() };
    publish(0, 0, 0);
    out.step = () => {                                  // one balance step of 2 ms, and one turn of loop()
      while (queue.length) obey(queue.shift());
      ${js(timeouts)}
      for (const l of laser) if (!l.dead) l.lastMs = millis();
      const before = robot.log.length; robot.step(); laserRules();
      if (robot.log.length > before) pushEvent(robot.log[before][1] - 1);
      publish(robot.m.yaw * 57.29578, control.left, control.right);
      readLines(port, reader);
      while (events.length) out.sent += ${JSON.stringify(link.match(/Serial2\.printf\("([^"]*)\\n"/)[1])}.replace(/\\\\n/g, '\\n').replace('%s', EVENT_NAME[events.shift()]) + '\\n';
      if (millis() - last >= 100) { last = millis(); sendTelemetry(); }
    };
    out.live = () => live; out.setLive = f => { Object.assign(live, f); sendTelemetry(); };`;
  if (process.env.SHOW) fs.writeFileSync(process.env.SHOW, code);
  new Function('robot', 'out', 'cstr', ...Object.keys(lib), code)(r, out, cstr, ...Object.values(lib));
  return out;
}

// ---------------------------------------------------------------- the head
function headBoard() {
  const out = { rx: [], sent: '', events: [], us: 1 };
  const fields = body(read(HEAD, 'leo_head.h'), 'struct BodyState {').replace(/\/\/.*$/gm, '').split(';').map(s => s.trim().replace(/^(?:int64_t|int|float|bool) /, '')).filter(Boolean).join(', ').replace(/=/g, ':');
  const longest = +head.match(/kLongestLine = (\d+)/)[1], send = body(head, 'void LinkSend(const std::string& line) {').match(/const std::string out = ([^;]*);/)[1];
  const code = `const newBody = () => ({ ${fields} }), esp_timer_get_time = () => out.us, kLongestLine = ${longest}; let body = newBody(), listeners = [n => out.events.push(n)];
    const list = listeners;
    function ReadTelemetry(text) {${js(body(head, 'void ReadTelemetry(char* text) {'))}}
    function ReadLine(line) {${js(body(head, 'void ReadLine(char* line) {'))}}
    let line = new Array(longest(1)).fill(0), length = 0, too_long = false; function longest(n) { return kLongestLine + n; }
    out.run = () => { const chunk = out.rx.splice(0), n = chunk.length; for (let i = 0; i < n; i++) {${js(body(head, 'for (int i = 0; i < n; i++) {')).replace('ReadLine(line)', 'ReadLine(new P(line))')}} };
    out.send = line => { out.sent += ${send}; };
    out.state = () => body; out.alive = () => { const b = body; ${body(head, 'bool LinkAlive() {').split('\n').filter(l => l.includes('return')).join('')} };`;
  new Function('out', ...Object.keys(lib), code.replace('let body = newBody()', 'let body = newBody()'))(out, ...Object.values(lib));
  return out;
}

// both boards and the cable. cable(text, toMain) may change, cut or drop what goes through.
class Pair {
  constructor(o = {}) { this.m = mainBoard(o); this.h = headBoard(); this.cable = t => t; this.log = ''; }
  step() {
    const { m, h } = this; h.us += 2000; m.step();
    const up = this.cable(h.sent, true), down = this.cable(m.sent, false); this.log += m.sent; h.sent = m.sent = '';
    for (const c of up) m.rx.push(c.charCodeAt(0)); for (const c of down) h.rx.push(c.charCodeAt(0)); h.run();
  }
  run(s, each) { for (let i = 0; i < s * 500; i++) { if (each && i % 50 === 0) each(this, i / 500); this.step(); } return this; }
  get turned() { return this.m.r.m.turn * 57.29578; } get way() { return this.m.r.m.p1; }
}
const stand = o => new Pair(o).run(4);
let bad = 0; const say = (ok, name, text) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${text}`); };
const near = (a, b, e) => Math.abs(a - b) <= e;

function tests() {
  // 1. words: everything the head can send is known by the main board, and everything it can hear is known by the head
  {
    const known = [...link.matchAll(/is\("(\w+)"\)/g)].map(q => q[1]), both = brain + manual;
    const sent = new Set([...both.matchAll(/(?:LinkSend|SendNumber)\("(\w+)/g), ...both.matchAll(/command = "(\w+)"/g), ...both.matchAll(/snprintf\(line, sizeof\(line\), "([A-Z]+) /g)].map(q => q[1]));
    for (const w of body(manual, 'allowed[] = {').match(/\w+/g)) sent.add(w);
    const lost = [...sent].filter(w => !known.includes(w)); say(sent.size > 12 && !lost.length, 'words to the main board', `${sent.size} used by the head, unknown: ${lost.join(' ') || 'none'}`);
    const heard = body(brain, 'void OnEvent(const std::string& name) {'), deaf = NAMES.filter(n => n !== 'CLEAR' && !heard.includes(`"${n}"`));      // CLEAR needs no answer: the telemetry tells it
    say(NAMES.length === EVTS.length && EVTS.every((e, i) => e === 'EVT_' + NAMES[i]) && !deaf.length, 'events to the head', `${NAMES.length}, not used by the head: ${deaf.join(' ') || 'none'}`);
    const doc = fs.readFileSync(path.join(__dirname, '..', '..', 'docs', 'HOW_THE_BOARDS_TALK.md'), 'utf8'), missing = [...known, ...NAMES].filter(w => !RegExp('`(?:EVENT )?' + w + '\\b').test(doc));
    say(!missing.length, 'the agreement page', `words missing from it: ${missing.join(' ') || 'none'}`);
  }
  // 2. every number of the telemetry arrives at the head
  {
    const p = new Pair(), v = { state: 1, lean: -1.5, roll: 2.5, yaw: -30.5, speed: -.12, volts: 11.3, front: 431, floor: 262, ahead: true, drop: true, low: true, crouch: 58, slope: -4, load: 210, enabled: true, blind: true };
    p.m.setLive(v); p.h.rx.push(...[...p.m.sent].map(c => c.charCodeAt(0))); p.h.run(); const b = p.h.state(), wrong = Object.keys(v).filter(k => { const got = b[k === 'volts' ? 'batt' : k]; return typeof v[k] === 'boolean' ? got !== v[k] : !near(got, v[k], .06); });
    say(!wrong.length, 'telemetry', `wrong or missing at the head: ${wrong.join(' ') || 'none'}; line of ${p.m.sent.length} letters`);
    for (let i = 0; i < NAMES.length; i++) p.m.push(i); p.step(); say(p.h.events.join() === NAMES.join(), 'all events', `${p.h.events.length} of ${NAMES.length} arrived in order`);
  }
  // 3. he does what the head says, in the right direction
  {
    let p = stand(); say(p.h.alive() && p.h.state().state === 1 && p.h.events.includes('BALANCING'), 'start', `the head knows he is balancing: ${p.h.state().state === 1}`);
    p.h.send('TURNBY 90.00'); p.run(3); say(near(p.turned, 90, 6) && p.h.events.includes('DONE'), 'TURNBY 90', `turned ${p.turned.toFixed(0)} degrees left, DONE came: ${p.h.events.includes('DONE')}`);
    p = stand(); p.h.send('DIST 0.50'); p.run(7); say(near(p.way, .5, .08) && p.h.events.includes('DONE'), 'DIST 0.5', `${p.way.toFixed(2)} m, DONE came: ${p.h.events.includes('DONE')}`);
    p = stand(); p.run(1.5, q => q.h.send('TURN 0.40')); say(p.turned > 20, 'TURN +', `${p.turned.toFixed(0)} degrees left`);
    p = stand(); p.run(2, q => q.h.send('MOVE 0.20')); say(p.way > .15 && p.m.r.up, 'MOVE +', `${p.way.toFixed(2)} m forward`);
    p = stand(); p.h.send('DIST 2.00'); p.run(2); const at = p.way; p.h.send('STOP'); p.run(4); say(p.way - at < .35 && p.m.r.up && Math.abs(p.m.r.c.speed) < .05, 'STOP', `stopped ${(p.way - at).toFixed(2)} m later`);
    p = stand(); p.h.send('CROUCH'); p.run(2); const low = p.h.state().crouch; p.h.send('STAND'); p.run(2); say(near(low, 58, 2) && near(p.h.state().crouch, 40, 2), 'CROUCH, STAND', `${low}, ${p.h.state().crouch}`);
    p = stand(); p.h.send('OFF'); p.run(.3); const off = p.h.state(); p.h.send('ON'); p.run(.3); say(off.state === 0 && !off.enabled && p.h.state().enabled, 'OFF, ON', `state ${off.state}, allowed again: ${p.h.state().enabled}`);
  }
  // 4. the cable is cut, or the head hangs, while he drives and turns
  {
    const p = stand(); p.run(2, q => { q.h.send('MOVE 0.25'); q.h.send('TURN 0.50'); }); const events = p.h.events.length; p.cable = () => ''; const at = p.way, turned = p.turned; p.run(.9); const early = p.h.alive(); p.run(3.1);
    const c = p.m.r.c; say(p.m.r.up && Math.abs(c.speed) < .05 && near(p.m.r.m.yaw, 0, .05) && Math.abs(p.way - at) < .5, 'cable cut while driving', `he stands still, ${(p.way - at).toFixed(2)} m and ${(p.turned - turned).toFixed(0)} degrees later`);
    say(early && !p.h.alive(), 'cable cut', `the head notices after 1 s: ${!p.h.alive()}`); p.cable = t => t; p.run(.3); say(p.h.alive() && p.h.state().state === 1, 'cable back', 'the head sees him again');
  }
  // 5. damaged lines: never a wrong number
  {
    const p = new Pair(), base = { state: 1, lean: 1.5, roll: 2.5, yaw: 3.5, speed: .25, volts: 11.3, front: 431, floor: 262, ahead: true, drop: true, low: true, crouch: 58, slope: 4, load: 210, enabled: true, blind: true };
    p.m.setLive(base); const good = p.m.sent; let taken = 0, wrong = 0, sample = '';
    const same = b => b.state === 1 && near(b.lean, 1.5, .06) && near(b.roll, 2.5, .06) && near(b.yaw, 3.5, .06) && near(b.speed, .25, .006) && near(b.batt, 11.3, .06) && b.front === 431 && b.floor === 262 && b.ahead && b.drop && b.low && b.crouch === 58 && b.slope === 4 && b.load === 210 && b.enabled && b.blind;
    for (let from = 0; from < good.length; from++) for (const n of [1, 5, 20, 60]) {      // n letters are lost, then a good line follows
      const h = headBoard(); h.rx.push(...[...good.slice(0, from) + good.slice(from + n)].map(c => c.charCodeAt(0))); h.run(); const b = h.state();
      if (b.us) { taken++; if (!same(b)) { const digits = /^[\d.=\s-]*$/.test(good.slice(from, from + n)) && n === 1; if (!digits) { wrong++; sample = sample || good.slice(0, from) + good.slice(from + n); } } }
    }
    say(!wrong, 'telemetry with lost letters', `${good.length * 4} damaged lines, ${wrong} gave wrong numbers${sample ? ', for example ' + sample.trim() : ''}`);
    let took = 0, tried = 0; for (let i = 6; i < good.length; i++) if (/[\d.-]/.test(good[i])) { tried++; const h = headBoard(); h.rx.push(...[...good.slice(0, i) + '#' + good.slice(i + 1)].map(c => c.charCodeAt(0))); h.run(); if (h.state().us) took++; }
    say(tried > 30 && !took, 'telemetry with a wrong letter in a number', `${tried} lines, ${took} believed`);
    const odd = ['TELEM state=nan lean=nan\n', good.replace('lean=1.5', 'lean=nan'), 'TELEM\n', 'TELEM \n', 'x'.repeat(400) + '\n', '\u0000\u0007\n']; const h = headBoard(); for (const o of odd) h.rx.push(...[...o].map(c => c.charCodeAt(0))); h.run(); say(!h.state().us, 'rubbish at the head', 'ignored');
    const m = mainBoard(), lines = ['MOVE', 'MOVE ', 'MOVE x', 'MOVE nan', 'MOVE inf', 'move 0.2', 'MOVE0.2', 'DIST 1.0TURN 0.5', 'DIST 0.5DIST 0.5', 'TURNBY 9-', 'STOPP', 'M'.repeat(60), '', ' ', '=;%s%n'];
    for (const l of lines) m.rx.push(...[...l + '\n'].map(c => c.charCodeAt(0))); for (let i = 0; i < 20; i++) m.step(); say(!m.orders.length, 'rubbish at the main board', `${lines.length} lines, orders made: ${m.orders.map(o => o.join(' ')).join(', ') || 'none'}`);
    const q = stand(); q.h.send('DIST 3.00'); q.run(1.5); q.m.rx.push(...[...'TURNBY 4'].map(c => c.charCodeAt(0))); q.h.send('STOP'); q.run(3); say(Math.abs(q.m.r.c.speed) < .05 && near(q.turned, 0, 3), 'STOP after half a line', `speed ${q.m.r.c.speed.toFixed(2)} m/s`);
  }
  // 6. safety is known to the head
  {
    let p = stand({ wall: 1 }); p.h.send('DIST 2.00'); p.run(8); const b = p.h.state(); say(b.ahead && p.h.events.includes('OBSTACLE') && p.h.events.indexOf('OBSTACLE') < p.h.events.indexOf('DONE'), 'wall', `stopped after ${p.way.toFixed(2)} m, the head was told why before DONE`);
    p = stand(); p.m.laser[0].dead = true; p.run(.6); p.h.send('DIST 1.00'); p.run(3); const c = p.h.state(); say(c.front === 0 && p.way < .1 && c.blind === true && p.h.events.includes('SENSOR_LOST'), 'front laser dead', `he does not drive (${p.way.toFixed(2)} m), the head knows why: ${c.blind === true}`);
    p = stand(); p.m.r.m.shove(1.6); p.run(2); say(p.h.events.includes('FALLEN') && p.h.state().state === 2, 'fall', `the head knows it: ${p.h.state().state === 2}`);
    p.h.send('GETUP'); p.run(6); say(p.h.events.includes('UP') && p.h.state().state === 1, 'GETUP', `up again: ${p.h.state().state === 1}`);
  }
}

module.exports = { Pair, HEAD, body, sprintf: lib.sprintf };
if (require.main === module) {
if (process.argv[2] === 'broken') {
  let missed = 0;
  for (const name of Object.keys(BREAK)) {
    const r = spawnSync(process.execPath, [__filename], { env: { ...process.env, BREAK: name }, encoding: 'utf8' }), fails = (r.stdout.match(/^FAIL .*?(?=:)/gm) || []);
    if (!fails.length) missed++; console.log(`${fails.length ? 'noticed' : 'MISSED '} ${name}: ${fails.map(f => f.slice(5)).join(', ') || (r.stderr || '').split('\n').slice(0, 6).join(' ')}`);
  }
  process.exit(missed ? 1 : 0);
}
tests(); console.log(bad ? `${bad} FAILED` : 'ALL OK'); process.exit(bad ? 1 : 0);
}
