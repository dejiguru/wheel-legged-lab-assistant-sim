// LEO in the browser: the same talk with Xiaozhi as the real head, without the head board.
//   node leo_server.mjs      then open http://127.0.0.1:8787/
//
// What is the same as on the robot:
// - Xiaozhi's "auto" listening. The microphone is streamed all the time while he listens and
//   Xiaozhi decides when you have finished. There is no guessing by loudness here.
// - One brain. The chat model owns the conversation and calls the camera as one of its tools.
// - The tools are read from firmware/head_leo/.../leo_brain.cc, the camera tool's text from
//   tools/head_build/prepare.py and the camera question from leo_camera.cc. Change them there.
//
// Only the body is pretended: tools answer, and the serial line is shown on the page.
// virtual_device.json (private, never in the repo) holds the numbers of the bound test device.
import http from "node:http";
import tls from "node:tls";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const OpusScript = createRequire(import.meta.url)("opusscript");
const DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(DIR, "..");
const HEAD = path.join(ROOT, "firmware/head_leo/main/boards/guition/jc4880p443c-leo");
const PORT = Number(process.env.PORT || 8787);
const FRAME = 960 * 2;                          // 60 ms of 16 kHz sound
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const device = () => JSON.parse(fs.readFileSync(path.join(DIR, "virtual_device.json"), "utf8"));

// ------------------------------------------------------------------ taken from the head's code
// "one " "two" in the source -> one two
const cText = (s) => [...s.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => JSON.parse(`"${m[1]}"`)).join("");

function readTools() {
  const code = fs.readFileSync(path.join(HEAD, "leo_brain.cc"), "utf8");
  const kinds = { Number: "number", Integer: "integer", Boolean: "boolean", String: "string" };
  const tools = [];
  for (const m of code.matchAll(/AddTool\("([\w.]+)",\s*((?:"(?:[^"\\]|\\.)*"\s*)+),\s*PropertyList\((\{[^}]*\})?\)/g)) {
    const properties = {}, required = [];
    for (const p of (m[3] || "").matchAll(/Property\("(\w+)", kPropertyType(\w+)((?:, [-\w."]+)*)\)/g)) {
      const more = p[3].split(", ").slice(1).map(Number);
      const one = { type: kinds[p[2]] };
      if (more.length % 2) one.default = more.shift(); else required.push(p[1]);
      if (more.length === 2) [one.minimum, one.maximum] = more;
      properties[p[1]] = one;
    }
    tools.push({ name: m[1], description: cText(m[2]), inputSchema: { type: "object", properties, required } });
  }
  const build = fs.readFileSync(path.join(ROOT, "tools/head_build/prepare.py"), "utf8");
  const photo = build.match(/PHOTO_TOOL = \(([\s\S]*?)\n\)/);
  if (!tools.length || !photo) throw new Error("could not read LEO's tools from the head code");
  tools.push({ name: "self.camera.take_photo", description: cText(photo[1]),
    inputSchema: { type: "object", properties: { question: { type: "string" } }, required: ["question"] } });
  return tools;
}
const TOOLS = readTools();
const EYES = cText(fs.readFileSync(path.join(HEAD, "leo_camera.cc"), "utf8").match(/kEyes\[\] =([\s\S]*?);/)[1]);

// ------------------------------------------------------------------ the pretended body
const body = { front: 840, battery: 11.4 };
const uart = (line) => tell({ type: "uart", line });

function runTool(name, a) {
  const what = name.replace("self.robot.", "");
  if (what === "move_distance") {
    if (a.metres > 0 && body.front < 300) return "Refused: something is ahead of me.";
    uart(`DIST ${a.metres}`); return "Started. Not there yet.";
  }
  if (what === "turn_angle") { uart(`TURNBY ${a.degrees}`); return "Started turning."; }
  if (what === "stop") { uart("STOP"); return "Stop sent."; }
  if (what === "do_action") {
    const act = String(a.action).toLowerCase();
    if (!["sway", "bounce", "dance", "crouch", "stand"].includes(act)) return "Refused: I am not lying down, or I do not know that action.";
    uart(act.toUpperCase()); return `Started: ${act}.`;
  }
  if (what === "cargo_mode") { uart(`CARGO ${a.grams}`); return `Told my body there are ${a.grams} grams on the tray.`; }
  if (what === "get_status") {
    return `mode: autonomous. body: balancing. battery: ${body.battery} volts. front laser: ${body.front} mm. ` +
      `floor laser: 180 mm. ${body.front < 300 ? "blocked: something ahead. " : ""}slope: 0 degrees. load estimate: 0 grams.`;
  }
  if (what === "look_around") { uart("TURNBY 45"); return "Looking around."; }
  if (what === "set_face") { tell({ type: "face", feeling: String(a.feeling) }); return "Showing it."; }
  if (what === "show_screen") return "Done.";
  return "Refused: this is the browser demo, and that needs my real body.";
}

// The camera: asks the page for a picture, then Xiaozhi's picture model, like LeoCamera::Explain.
const waitingPictures = new Map();
async function look(question) {
  if (!talker) throw new Error("no page is open");
  const id = crypto.randomUUID();
  const asked = Date.now();
  const picture = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => { waitingPictures.delete(id); console.log("picture: none after 12 s"); reject(new Error("the picture did not arrive in time: the connection is slow")); }, 12000);
    waitingPictures.set(id, { resolve, reject, timer });
    tell({ type: "picture_please", id });
  });
  console.log(`picture: ${Math.round(picture.length / 1024)} KB after ${((Date.now() - asked) / 1000).toFixed(1)} s`);
  if (!cloud.vision?.url) throw new Error("Xiaozhi gave no address for pictures");
  const form = new FormData();
  form.append("question", EYES + question);
  form.append("file", new Blob([picture], { type: "image/jpeg" }), "camera.jpg");
  const d = device();
  const r = await fetch(cloud.vision.url.replace(/^http:/, "https:"), {
    method: "POST", body: form, signal: AbortSignal.timeout(20000),
    headers: { Authorization: `Bearer ${cloud.vision.token}`, "Device-Id": d.mac, "Client-Id": d.clientId },
  });
  if (!r.ok) throw new Error(`the picture was not accepted (${r.status})`);
  return await r.text();
}

// ------------------------------------------------------------------ WebSocket frames
function frame(data, opcode, mask) {
  const payload = Buffer.from(data), n = payload.length;
  const head = Buffer.alloc(n < 126 ? 2 : n < 65536 ? 4 : 10);
  head[0] = 0x80 | opcode;
  head[1] = (mask ? 0x80 : 0) | (n < 126 ? n : n < 65536 ? 126 : 127);
  if (head.length === 4) head.writeUInt16BE(n, 2);
  if (head.length === 10) head.writeBigUInt64BE(BigInt(n), 2);
  if (!mask) return Buffer.concat([head, payload]);
  const key = crypto.randomBytes(4);
  for (let i = 0; i < n; i++) payload[i] ^= key[i & 3];
  return Buffer.concat([head, key, payload]);
}

// Collects bytes and gives whole messages, also ones sent in several pieces.
function reader(onMessage) {
  let buf = Buffer.alloc(0), parts = [], kind = 0;
  return (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    while (buf.length >= 2) {
      let n = buf[1] & 0x7f, at = 2;
      if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); at = 4; }
      else if (n === 127) { if (buf.length < 10) return; n = Number(buf.readBigUInt64BE(2)); at = 10; }
      const masked = buf[1] & 0x80, start = at + (masked ? 4 : 0);
      if (buf.length < start + n) return;
      const data = Buffer.from(buf.subarray(start, start + n));
      if (masked) for (let i = 0; i < n; i++) data[i] ^= buf[at + (i & 3)];
      const opcode = buf[0] & 15, last = buf[0] & 0x80;
      buf = buf.subarray(start + n);
      if (opcode >= 8) { onMessage(opcode, data); continue; }
      if (opcode) { kind = opcode; parts = []; }
      parts.push(data);
      if (last) { onMessage(kind, Buffer.concat(parts)); parts = []; }
    }
  };
}

// How loud the microphone arrives (0 to 100), one number a second for /health. The sound itself is not kept.
const heardLevels = [];
const heardMs = [];                             // milliseconds of sound that came in each second: about 1000 is right
let second = 0, peak = 0, bytes = 0;
function measure(pcm) {
  for (let i = 0; i + 1 < pcm.length; i += 2) peak = Math.max(peak, Math.abs(pcm.readInt16LE(i)));
  bytes += pcm.length;
  const now = Math.floor(Date.now() / 1000);
  if (now === second) return;
  second = now; heardLevels.push(Math.round(peak / 327.68 * 10) / 10); peak = 0;
  heardMs.push(Math.round(bytes / 32)); bytes = 0;
  if (heardLevels.length > 30) { heardLevels.shift(); heardMs.shift(); }
}

// ------------------------------------------------------------------ the line to Xiaozhi
const cloud = {
  sock: null, session: null, vision: null, opening: null, ota: null, otaAt: 0,
  mode: null,                                   // what he should be listening as: "auto", "manual" or null
  live: false,                                  // Xiaozhi has been told to listen
  talking: false,                               // Xiaozhi is answering
  asked: false,                                 // the user has said something since he started listening
  lastStt: null,                                // when he last understood something
  silences: 0,                                  // times in a row that Xiaozhi gave up waiting
  pcm: Buffer.alloc(0),
  packets: [],                                  // the same, already compressed by the page
  cuts: [],                                     // when the line was closed on us lately
  enc: new OpusScript(16000, 1, OpusScript.Application.VOIP),
  dec: null,
  ear: new OpusScript(16000, 1, OpusScript.Application.VOIP),      // only to measure the loudness of compressed sound

  send(obj) { if (this.sock && !this.sock.destroyed) this.sock.write(frame(JSON.stringify({ session_id: this.session, ...obj }), 1, true)); },

  async address() {
    if (this.ota && Date.now() - this.otaAt < 600000) return this.ota;
    const d = device();
    const r = await fetch("https://api.tenclass.net/xiaozhi/ota/", {
      method: "POST", signal: AbortSignal.timeout(15000),
      headers: { "Content-Type": "application/json", "Device-Id": d.mac, "Client-Id": d.clientId,
        "Activation-Version": "1", "User-Agent": "Xiaozhi/1.6.0 (ESP32-P4)" },
      body: JSON.stringify({ version: 2, application: { version: "1.6.0" }, flash_size: 16777216,
        board: { type: "esp32-p4-test", name: "Guition-JC4880P443C", mac: d.mac },
        minimum_free_heap_size: 8388608, mac_address: d.mac }),
    });
    const j = await r.json();
    if (!j.websocket) throw new Error("Xiaozhi gave no address: is the test device still bound at xiaozhi.me?");
    this.ota = j.websocket; this.otaAt = Date.now();
    return this.ota;
  },

  open() {
    if (this.session && this.sock && !this.sock.destroyed) return Promise.resolve();
    this.opening ??= this.dial().catch((e) => { this.ota = null; throw e; }).finally(() => { this.opening = null; });
    return this.opening;
  },

  async dial() {
    tell({ type: "line", state: "connecting" });
    const { url, token } = await this.address();
    const u = new URL(url), d = device();
    await new Promise((resolve, reject) => {
      const sock = tls.connect({ host: u.hostname, port: Number(u.port || 443), servername: u.hostname });
      this.sock = sock; this.session = null; this.live = false; this.talking = false;
      this.dec = new OpusScript(24000, 1, OpusScript.Application.AUDIO);
      const timer = setTimeout(() => { reject(new Error("Xiaozhi did not answer in 10 s")); sock.destroy(); }, 10000);
      let ready = null, ping = null, http = Buffer.alloc(0), upgraded = false;
      const opened = () => { clearTimeout(timer); clearTimeout(ready); resolve(); };
      const read = reader((opcode, data) => {
        if (opcode === 9) return sock.write(frame(data, 10, true));
        if (opcode === 8) return sock.destroy();
        if (opcode === 2) return this.sound(data);
        if (opcode !== 1) return;
        let j; try { j = JSON.parse(data); } catch { return; }
        if (j.type === "hello") {
          this.session = j.session_id;
          ping = setInterval(() => sock.write(frame("", 9, true)), 15000);
          ready = setTimeout(opened, 2500);     // normally the tool list is asked for before that
        } else if (j.type === "mcp" && j.payload) {
          this.tool(j.payload, opened).catch((e) => console.log("tool:", e.message));
        } else this.heard(j);
      });
      sock.on("secureConnect", () => sock.write(
        `GET ${u.pathname}${u.search} HTTP/1.1\r\nHost: ${u.host}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n` +
        `Sec-WebSocket-Key: ${crypto.randomBytes(16).toString("base64")}\r\nSec-WebSocket-Version: 13\r\n` +
        `Protocol-Version: 1\r\nDevice-Id: ${d.mac}\r\nClient-Id: ${d.clientId}\r\nAuthorization: Bearer ${token}\r\n\r\n`));
      sock.on("data", (chunk) => {
        if (upgraded) return read(chunk);
        http = Buffer.concat([http, chunk]);
        const end = http.indexOf("\r\n\r\n");
        if (end < 0) return;
        if (!http.toString("latin1", 0, 15).includes(" 101")) { reject(new Error("Xiaozhi refused the connection")); return sock.destroy(); }
        upgraded = true;
        sock.write(frame(JSON.stringify({ type: "hello", version: 1, features: { mcp: true }, transport: "websocket",
          audio_params: { format: "opus", sample_rate: 16000, channels: 1, frame_duration: 60 } }), 1, true));
        read(http.subarray(end + 4));
      });
      sock.on("error", (e) => reject(e));
      sock.on("close", () => {
        clearTimeout(timer); clearTimeout(ready); clearInterval(ping);
        reject(new Error("Xiaozhi closed the line"));
        if (this.sock !== sock) return;
        this.sock = null; this.session = null; this.live = false;
        if (this.talking && !this.asked) { this.talking = false; return this.gaveUp(); }
        this.talking = false;
        tell({ type: "line", state: "closed" });
        // Xiaozhi allows one line per device, so two servers would throw each other out for ever.
        this.cuts = this.cuts.filter((at) => Date.now() - at < 30000).concat(Date.now());
        if (this.cuts.length >= 3) {
          this.mode = null; this.cuts = [];
          return tell({ type: "line", state: "failed", message: "Xiaozhi keeps closing the line. Is another LEO server running? Close it, only one can talk at a time." });
        }
        if (this.mode === "auto" && talker) setTimeout(() => this.listen("auto"), 500);   // he hangs up after a silence
      });
    });
    tell({ type: "line", state: "open" });
  },

  async tool({ id, method, params }, opened) {
    const answer = (result) => this.send({ type: "mcp", payload: { jsonrpc: "2.0", id, result } });
    if (method === "initialize") {
      this.vision = params?.capabilities?.vision || this.vision;
      answer({ protocolVersion: "2024-11-05", capabilities: { tools: {} }, serverInfo: { name: "leo", version: "1.0.0" } });
    } else if (method === "tools/list") {
      answer({ tools: TOOLS });
      setTimeout(opened, 80);
    } else if (method === "tools/call") {
      const name = params?.name || "", args = params?.arguments || {};
      tell({ type: "tool", name, args });
      try {
        const text = name === "self.camera.take_photo" ? await look(String(args.question || "What do you see?")) : runTool(name, args);
        tell({ type: "tool_done", name, text });
        answer({ content: [{ type: "text", text }], isError: false });
      } catch (e) {
        tell({ type: "tool_done", name, text: e.message });
        answer({ content: [{ type: "text", text: e.message }], isError: true });
      }
    } else if (id !== undefined) answer({});
  },

  // After about a minute of silence Xiaozhi says goodbye by itself and hangs up. That is not played:
  // he goes on listening, and rests after a few of these.
  gaveUp() {
    if (this.mode !== "auto") return;
    if (++this.silences < (Number(process.env.SILENCES) || 5)) return void this.listen("auto");
    this.silences = 0; this.quiet();
    tell({ type: "line", state: "resting" });
  },

  heard(j) {
    if (j.type === "stt" && j.text) { this.asked = true; this.silences = 0; this.lastStt = new Date().toTimeString().slice(0, 8); }
    if (!this.asked && (j.type === "tts" || j.type === "llm")) {
      if (j.state === "start") { this.talking = true; this.live = false; }
      if (j.state === "stop") { this.talking = false; this.gaveUp(); }
      return;
    }
    if (j.type === "tts" && j.state === "start") { this.talking = true; this.live = false; }   // as on the robot: his microphone is off while he talks
    if (j.type === "tts" && j.state === "stop") { this.talking = false; this.mode = null; }
    if (j.type === "tts" && String(j.text || "").startsWith("% ")) return;       // a tool's name, not something he says
    if (["stt", "llm", "tts", "alert"].includes(j.type)) tell(j);
  },

  sound(packet) {
    if (!talker || !this.talking || !this.asked) return;       // a goodbye, or left over from an answer that was stopped
    try { talker.write(frame(Buffer.from(talker.opus ? packet : this.dec.decode(packet)), 2)); } catch (e) { console.log("sound:", e.message); }
  },

  // Asked before the line is open, this waits; the sound that comes meanwhile is kept.
  async listen(mode) {
    this.mode = mode; this.live = false; this.pcm = Buffer.alloc(0); this.packets = [];
    for (let tries = 0; ; tries++) {
      try {
        await this.open();
        if (this.mode !== mode || this.live) return;
        await this.hush();
        if (this.session) break;                // else the line was closed during the wait: open it again
      } catch (e) {
        console.log("line:", e.message);
        if (this.mode !== mode) return;
        if (tries === 3) { this.mode = null; return tell({ type: "line", state: "failed", message: e.message }); }
        await sleep(1000 * (tries + 1));
      }
    }
    if (this.mode !== mode || this.live) return;
    this.asked = false;
    this.send({ type: "listen", state: "start", mode });
    this.live = true;
    this.feed(Buffer.alloc(0)); this.pass();
    tell({ type: "listening" });
  },

  // Sound that the page has compressed itself: 60 ms in each packet, passed on as it is.
  feedPacket(packet) {
    if (!this.mode || !packet.length || packet.length > 1500) return;
    try { measure(Buffer.from(this.ear.decode(packet))); } catch { return; }
    this.packets.push(Buffer.from(packet));
    if (this.packets.length > 133) this.packets.shift();                     // at most 8 s waits
    this.pass();
  },
  pass() {
    if (!this.live || !this.sock) return;
    for (const p of this.packets.splice(0)) this.sock.write(frame(p, 2, true));
  },

  feed(pcm) {
    if (!this.mode) return;
    measure(pcm);
    this.pcm = Buffer.concat([this.pcm, pcm]).subarray(-16000 * 2 * 8);      // at most 8 s waits
    if (!this.live || !this.sock) return;
    let at = 0;
    for (; at + FRAME <= this.pcm.length; at += FRAME) {
      this.sock.write(frame(Buffer.from(this.enc.encode(this.pcm.subarray(at, at + FRAME), 960)), 2, true));
    }
    this.pcm = this.pcm.subarray(at);
  },

  // Stop an answer that is going on, and wait until Xiaozhi has really stopped.
  async hush() {
    if (!this.talking) return;
    const mode = this.mode;
    this.send({ type: "abort" });
    for (let i = 0; i < 30 && this.talking; i++) await sleep(50);
    this.talking = false; this.mode = mode;
  },

  quiet() {
    if (this.live) this.send({ type: "listen", state: "stop" });
    this.mode = null; this.live = false; this.pcm = Buffer.alloc(0);
  },

  // Typed words are spoken by Windows and sent as sound: Xiaozhi's server only takes sound.
  async type(text) {
    const pcm = await windowsVoice(text);
    await this.listen("manual");
    if (!this.live) return;
    for (let i = 0; i < pcm.length; i += FRAME) { this.feed(pcm.subarray(i, i + FRAME)); await sleep(10); }
    this.feed(Buffer.alloc(FRAME * 4));
    this.quiet();
  },
};

function windowsVoice(text) {
  const file = path.join(os.tmpdir(), `leo_${crypto.randomUUID()}.wav`);
  const script = "Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; " +
    "$f = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000, 'Sixteen', 'Mono'); " +
    "$s.SetOutputToWaveFile($env:LEO_FILE, $f); $s.Speak($env:LEO_TEXT); $s.Dispose()";
  return new Promise((resolve, reject) => {
    execFile("powershell", ["-NoProfile", "-Command", script],
      { env: { ...process.env, LEO_FILE: file, LEO_TEXT: text }, timeout: 15000, windowsHide: true }, (error) => {
        try {
          if (error) throw error;
          const wav = fs.readFileSync(file);
          resolve(wav.subarray(wav.indexOf("data", 12, "latin1") + 8));
        } catch (e) { reject(e); } finally { fs.rmSync(file, { force: true }); }
      });
  });
}

// ------------------------------------------------------------------ the page
const pages = new Set();
let talker = null;                              // the one page he is talking with: the last one used
function tell(obj) { if (talker && !talker.destroyed) talker.write(frame(JSON.stringify(obj), 1)); }
function take(page) {
  if (talker === page) return;
  tell({ type: "other_page" });
  talker = page;
}

async function fromPage(page, m) {
  if (m.type === "sound") page.opus = m.opus === true;                        // both ways compressed
  else if (m.type === "listen") { take(page); await cloud.listen("auto"); }
  else if (m.type === "text" && m.text) { take(page); await cloud.type(String(m.text).slice(0, 400)); }
  else if (page !== talker) return;
  else if (m.type === "quiet") cloud.quiet();
  else if (m.type === "hush") await cloud.hush();
  else if (m.type === "body") { body.front = Number(m.front) || 0; body.battery = Number(m.battery) || 0; }
  else if (m.type === "picture") {
    const w = waitingPictures.get(m.id);
    if (!w) return;
    clearTimeout(w.timer); waitingPictures.delete(m.id);
    if (m.jpeg) w.resolve(Buffer.from(m.jpeg, "base64")); else { console.log("picture: camera is off on the page"); w.reject(new Error(m.error || "no picture")); }
  }
}

function answerPage(req, res) {
  const where = new URL(req.url, "http://x").pathname;
  if (where === "/") {
    // the face is the one in tools/face_demo, which check.js keeps equal to leo_face.cc
    const demo = fs.readFileSync(path.join(ROOT, "tools/face_demo/index.html"), "utf8");
    const from = demo.indexOf("const FEEL = ["), to = demo.indexOf("  drawFace(f);\n}", from);
    const extras = demo.match(/const X_HEART[\s\S]*?;/);
    if (from < 0 || to < 0 || !extras) { res.writeHead(500); return res.end("tools/face_demo/index.html has changed: the face was not found"); }
    const face = extras[0] + "\n" + demo.slice(from, to).replace(/^const g2d.*$/m, "") + "  drawFace(f);\n}";
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    return res.end(fs.readFileSync(path.join(DIR, "leo_app.html"), "utf8").replace("/*FACE*/", () => face));
  }
  if (where === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ ok: true, pages: pages.size, compressed: talker?.opus === true, line: Boolean(cloud.session), tools: TOOLS.length,
      mode: cloud.mode, live: cloud.live, talking: cloud.talking, asked: cloud.asked, lastStt: cloud.lastStt, levels: heardLevels, ms: heardMs }));
  }
  res.writeHead(404); res.end();
}

function openLine(req, page, origins) {
  const origin = req.headers.origin;            // no other website may use this camera and microphone line
  if (new URL(req.url, "http://x").pathname !== "/" || !req.headers["sec-websocket-key"]) return page.destroy();
  if (origin && !origins.includes(origin)) return page.destroy();
  const accept = crypto.createHash("sha1").update(req.headers["sec-websocket-key"] + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").digest("base64");
  page.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
  pages.add(page);
  talker ??= page;
  cloud.open().catch((e) => tell({ type: "line", state: "failed", message: e.message }));
  page.on("data", reader((opcode, data) => {
    if (opcode === 8) return page.end();
    if (opcode === 9) return page.write(frame(data, 10));
    if (opcode === 2) { if (page === talker) { if (page.opus) cloud.feedPacket(data); else cloud.feed(data); } return; }
    if (opcode !== 1) return;
    let m; try { m = JSON.parse(data); } catch { return; }
    fromPage(page, m).catch((e) => { console.log("page:", e.message); tell({ type: "line", state: "failed", message: e.message }); });
  }));
  const gone = () => { pages.delete(page); if (talker === page) { cloud.quiet(); talker = null; } };
  page.on("close", gone); page.on("error", gone);
}

const server = http.createServer(answerPage);
server.on("upgrade", (req, page) => openLine(req, page, [`http://127.0.0.1:${PORT}`, `http://localhost:${PORT}`]));

// A second door for a tunnel, so a phone can use LEO from outside. Only opened with LEO_KEY set.
// The link is https://<tunnel>/k/<LEO_KEY>: it leaves a cookie, and without that nothing answers.
const KEY = process.env.LEO_KEY || "";
if (KEY.length >= 16) {
  const same = (a) => a.length === KEY.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(KEY));
  const allowed = (req) => same((req.headers.cookie || "").match(/(?:^|;\s*)leo=([\w-]+)/)?.[1] || "");
  const outside = http.createServer((req, res) => {
    const where = new URL(req.url, "http://x").pathname;
    if (where.startsWith("/k/") && same(where.slice(3))) {
      res.writeHead(303, { Location: "/", "Set-Cookie": `leo=${KEY}; Path=/; HttpOnly; Secure; SameSite=Lax`, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" });
      return res.end();
    }
    if (!allowed(req) || where !== "/") { res.writeHead(404); return res.end(); }
    answerPage(req, res);
  });
  outside.on("upgrade", (req, page) => {
    if (!allowed(req) || !req.headers.origin) return page.destroy();
    openLine(req, page, [`https://${req.headers.host}`]);
  });
  outside.on("error", (e) => console.log("second door:", e.message));
  outside.listen(PORT + 1, "127.0.0.1");
}

server.on("error", (e) => {
  console.log(e.code === "EADDRINUSE" ? `Port ${PORT} is in use: LEO's server (or the old bridge_server.mjs) is already running.` : e.message);
  process.exit(1);
});
server.listen(PORT, "127.0.0.1", () => console.log(`LEO is at http://127.0.0.1:${PORT}/  (${TOOLS.length} tools from the head code)`));
