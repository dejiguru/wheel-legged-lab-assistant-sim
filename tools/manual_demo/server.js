// Try LEO's joystick page on a PC: node server.js, then open http://localhost:8124 (PIN 1234).
// It serves the page inside leo_manual_page.h, and answers like leo_manual.cc, with the real control
// code driving a simulated robot. Only built-in Node modules. It listens on this PC only.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { Robot, F } = require('../firmware_test/run.js');

const PORT = 8124, PIN = '1234', WALL = 2.5;
const PAGE_FILE = path.join(__dirname, '../../firmware/head_leo/main/boards/guition/jc4880p443c-leo/leo_manual_page.h');
const page = () => fs.readFileSync(PAGE_FILE, 'utf8').match(/R"LEOPAGE\(([\s\S]*)\)LEOPAGE"/)[1];
const now = () => Number(process.hrtime.bigint() / 1000000n);        // milliseconds
const limit = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- the simulated LEO (the main board) ---------- */
const robot = new Robot({ wall: WALL });
const c = robot.c, m = robot.m;
let moveUntil = 0, turnUntil = 0, mode = 'Autonomous', simAt = now();
function link(line) {                                    // the serial line of HOW_THE_BOARDS_TALK.md
  if (!/^(MOVE|TURN)/.test(line)) console.log('to main board:', line);
  const [name, arg] = line.split(' '), v = Number(arg);
  if (name === 'MOVE') { c.askSpeed = v; moveUntil = now() + 500; }
  else if (name === 'TURN') { c.turn.setRate(limit(v, -1, 1) * 2); turnUntil = now() + 500; }
  else if (name === 'STOP') { c.stop(); }
  else if (name === 'CROUCH') c.askCrouch = 58;
  else if (name === 'STAND') c.askCrouch = 40;
  else if (name === 'HEIGHT') c.askCrouch = v;
  else if (name === 'SWAY') c.perform(F.SWAY);
  else if (name === 'BOUNCE') c.perform(F.BOUNCE);
  else if (name === 'DANCE') c.perform(F.DANCE);
  else if (name === 'GETUP') c.getUp();
  else if (name === 'ON') c.enabled = true;
  else if (name === 'OFF') { c.enabled = false; c.rest(); robot.held = true; }   // somebody holds him
}
function sim() {
  const t = now(); let steps = Math.min(100, Math.round((t - simAt) / 2)); if (steps < 1) return; simAt += steps * 2;
  if (t > moveUntil && c.askSpeed) c.askSpeed = 0;
  if (t > turnUntil && turnUntil) { c.turn.setRate(0); turnUntil = 0; }
  if (t - simAt > 500) simAt = t;
  while (steps--) {
    // the front laser looks where he faces; the wall is a straight line at x = WALL
    const ahead = Math.cos(m.turn) > 0.3 ? (WALL - m.p1) / Math.cos(m.turn) : 9;
    robot.o.wall = m.p1 + Math.min(ahead, 8.3);
    robot.step();
  }
}
setInterval(sim, 10);
function telemetry() {
  const e = robot.eyes;
  return JSON.stringify({ t: 'tel', alive: 1, state: c.state, batt: 11.4, speed: +c.speed.toFixed(2), lean: +(c.tilt || 0).toFixed(1),
    roll: +(m.roll * 180 / Math.PI).toFixed(1), crouch: Math.round(m.crouch), front: Math.round(limit(e.front, 1, 8190)),
    ahead: +e.thingAhead, drop: +e.drop, low: +e.lowThing, en: +c.enabled, manual: +(mode === 'Manual') });
}

/* ---------- the pictures: what his camera would see, drawn as SVG ---------- */
const W = 640, H = 360, FOCAL = 420;
function picture() {
  const x = m.p1, y = m.y, h = m.turn, camH = 0.42 - (m.crouch - 40) * 0.0035, cos = Math.cos(h), sin = Math.sin(h);
  const tilt = limit((c.tilt || 0) * Math.PI / 180, -0.5, 0.5), mid = H / 2 - FOCAL * Math.tan(tilt);
  const cam = (X, Y, Z) => [(X - x) * cos + (Y - y) * sin, -(X - x) * sin + (Y - y) * cos, Z - camH];   // ahead, left, up
  const px = p => (W / 2 - FOCAL * p[1] / p[0]).toFixed(1) + ',' + (mid - FOCAL * p[2] / p[0]).toFixed(1);
  function shape(points, fill, stroke, width) {            // a polygon, cut off just in front of the lens
    let q = points.map(p => cam(...p)); const out = [];
    for (let i = 0; i < q.length; i++) {
      const a = q[i], b = q[(i + 1) % q.length];
      if (a[0] >= 0.08) out.push(a);
      if ((a[0] >= 0.08) !== (b[0] >= 0.08)) { const k = (0.08 - a[0]) / (b[0] - a[0]); out.push(a.map((v, n) => v + (b[n] - v) * k)); }
    }
    return out.length > 1 ? `<polygon points="${out.map(px).join(' ')}" fill="${fill}" stroke="${stroke || 'none'}" stroke-width="${width || 1}"/>` : '';
  }
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` +
    `<rect width="${W}" height="${H}" fill="#cfdbe2"/><rect y="${mid.toFixed(1)}" width="${W}" height="${H * 2}" fill="#8d8275"/>`;
  for (let X = -3; X <= WALL + 1e-9; X += 0.25) s += shape([[X, -3, 0], [X, 3, 0]], 'none', '#a99e90', 1.5);
  for (let Y = -3; Y <= 3; Y += 0.25) s += shape([[-3, Y, 0], [WALL, Y, 0]], 'none', '#a99e90', 1.5);
  const things = [];                                        // [distance, drawing], farthest drawn first
  const add = (X, Y, d) => things.push([Math.hypot(X - x, Y - y), d]);
  for (let Y = -3; Y < 3; Y += 0.5)
    add(WALL, Y + 0.25, shape([[WALL, Y, 0], [WALL, Y + 0.5, 0], [WALL, Y + 0.5, 1.1], [WALL, Y, 1.1]], Math.round(Y * 2) % 2 ? '#e8e2d4' : '#d9d0bd', '#b9ae98'));
  add(WALL - 0.01, 0, shape([[WALL - 0.01, -0.3, 0.45], [WALL - 0.01, 0.3, 0.45], [WALL - 0.01, 0.3, 0.85], [WALL - 0.01, -0.3, 0.85]], '#2f6f8f', '#f4f1ea', 4));
  for (const [X, Y, tall, colour] of [[1.9, 0.9, 0.5, '#c8553d'], [1.2, -1.1, 0.3, '#3f7d5c'], [-1.2, 0.8, 0.7, '#e0a526'], [-1.6, -0.9, 0.4, '#5b5f97'], [0.4, 1.6, 0.9, '#3d4451']])
    add(X, Y, shape([[X, Y - 0.1, 0], [X, Y + 0.1, 0], [X, Y + 0.1, tall], [X, Y - 0.1, tall]], colour) + shape([[X - 0.1, Y, 0], [X + 0.1, Y, 0], [X + 0.1, Y, tall], [X - 0.1, Y, tall]], colour));
  things.sort((a, b) => b[0] - a[0]);
  return Buffer.from(s + things.map(t => t[1]).join('') + '</svg>');
}

/* ---------- a small WebSocket ---------- */
function frame(opcode, data) {
  const n = data.length, head = n < 126 ? Buffer.from([0x80 | opcode, n]) : n < 65536 ? Buffer.from([0x80 | opcode, 126, n >> 8, n & 255]) : null;
  if (head) return Buffer.concat([head, data]);
  const big = Buffer.alloc(10); big[0] = 0x80 | opcode; big[1] = 127; big.writeBigUInt64BE(BigInt(n), 2); return Buffer.concat([big, data]);
}
function websocket(socket, onText, onClose) {
  let buf = Buffer.alloc(0), open = true;
  const ws = {
    send: d => { if (open) socket.write(typeof d === 'string' ? frame(1, Buffer.from(d)) : frame(2, d)); },
    close: () => { if (open) { open = false; socket.destroy(); onClose(); } },
  };
  socket.setNoDelay(true);
  socket.on('data', d => {
    buf = Buffer.concat([buf, d]);
    while (buf.length >= 6) {
      const opcode = buf[0] & 15; let n = buf[1] & 127, at = 2;
      if (!(buf[1] & 128) || n === 127) return ws.close();                 // the page only sends short, masked messages
      if (n === 126) { n = buf.readUInt16BE(2); at = 4; }
      if (n > 1024) return ws.close();
      if (buf.length < at + 4 + n) return;
      const mask = buf.subarray(at, at + 4), data = Buffer.from(buf.subarray(at + 4, at + 4 + n));
      for (let i = 0; i < n; i++) data[i] ^= mask[i & 3];
      buf = buf.subarray(at + 4 + n);
      if (opcode === 1) onText(data.toString());
      else if (opcode === 8) return ws.close();
      else if (opcode === 9) socket.write(frame(10, data));
    }
  });
  socket.on('error', () => ws.close()); socket.on('close', () => ws.close()); socket.on('end', () => ws.close());
  return ws;
}

/* ---------- the head: same rules as leo_manual.cc ---------- */
let driver = null, hadDriver = false, seen = 0, command = 0, driving = false, zeroUntil = 0, token = '', wrong = 0, locks = 0, lockedUntil = 0;
function setMode(next) {
  if (mode !== next) console.log('mode:', next);
  mode = next; link('STOP');
}
function joystick(text) {
  let [speed, turn] = text.slice(2).split(' ').map(Number);
  if (!Number.isFinite(speed) || !Number.isFinite(turn) || mode !== 'Manual') return;
  speed = limit(speed, -1, 1); turn = limit(turn, -1, 1);
  const t = now(); command = t; driving = true;
  if (speed !== 0 || turn !== 0) zeroUntil = t + 500;
  if (t >= zeroUntil) return;
  link('MOVE ' + (speed * (speed > 0 ? 0.3 : 0.15)).toFixed(2)); link('TURN ' + (turn * 0.6).toFixed(2));
}
function button(name) {
  if (name === 'STOP') { zeroUntil = 0; link('STOP'); return; }
  if (name === 'AUTO') return setMode('Autonomous');
  if (name === 'MANUAL') return setMode('Manual');
  if (mode !== 'Manual') return;
  if (['CROUCH', 'STAND', 'SWAY', 'BOUNCE', 'DANCE', 'GETUP', 'ON', 'OFF'].includes(name)) return link(name);
  const h = name.match(/^HEIGHT (\d+)$/);
  if (h && +h[1] >= 36 && +h[1] <= 62) link(name);
}
function control(ws, text) {
  const t = now();
  if (text.startsWith('pin ')) {
    if (t < lockedUntil) return ws.send(JSON.stringify({ t: 'locked', s: Math.ceil((lockedUntil - t) / 1000) }));
    if (text.slice(4, 8) !== PIN) {
      if (++wrong >= 5) { wrong = 0; lockedUntil = t + 60000 * ++locks; return ws.send(JSON.stringify({ t: 'locked', s: 60 * locks })); }
      return ws.send(JSON.stringify({ t: 'bad', left: 5 - wrong }));
    }
    if (driver && driver !== ws && t - seen < 3000) return ws.send(JSON.stringify({ t: 'busy' }));
    if (driver && driver !== ws) driver.close();
    driver = ws; hadDriver = true; seen = t; wrong = 0; token = crypto.randomBytes(4).toString('hex');
    console.log('driver connected');
    if (text.includes(' take')) setMode('Manual');
    return ws.send(JSON.stringify({ t: 'ok', token, picPort: PORT }));
  }
  if (ws !== driver) return;
  seen = t;
  if (text.startsWith('d ')) joystick(text);
  else if (text.startsWith('b ')) button(text.slice(2));
  else if (text.startsWith('p ')) ws.send(JSON.stringify({ t: 'pong', at: Number(text.slice(2)) }));
}
setInterval(() => {                                      // the watchdog
  const t = now();
  if (driving && (mode !== 'Manual' || t - command > 300)) { if (mode === 'Manual') link('STOP'); driving = false; zeroUntil = 0; }
  if (hadDriver && t - seen > 10000) {
    console.log('driver gone for 10 s'); if (driver) driver.close(); driver = null; hadDriver = false; token = '';
    if (mode === 'Manual') setMode('Autonomous');
  }
}, 50);
setInterval(() => { if (driver) driver.send(telemetry()); }, 200);

/* ---------- the web server ---------- */
const server = http.createServer((req, res) => {
  if (req.url !== '/') { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(page());
});
server.on('upgrade', (req, socket) => {
  const origin = req.headers.origin;
  if ((origin && !/^http:\/\/(localhost|127\.0\.0\.1):8124$/.test(origin)) || !['/ws', '/pic'].includes(req.url)) return socket.destroy();
  const accept = crypto.createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n');
  if (req.url === '/ws') {
    const ws = websocket(socket, text => control(ws, text), () => { if (driver === ws) { driver = null; console.log('driver socket closed'); } });
  } else {
    let sentAt = 0;
    const ws = websocket(socket, text => {
      if (!token || text !== 'n ' + token) return ws.close();
      setTimeout(() => { sentAt = now(); ws.send(picture()); }, Math.max(0, sentAt + 66 - now()));     // 15 a second at most
    }, () => {});
  }
});
server.listen(PORT, '127.0.0.1', () => console.log(`LEO demo on http://localhost:${PORT}  (PIN ${PIN})`));
