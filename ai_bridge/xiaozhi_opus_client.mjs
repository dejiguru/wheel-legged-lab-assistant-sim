import tls from "node:tls";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const OpusScript = require("opusscript");

const DIR = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const DEVICE_STATE_PATH = path.join(DIR, "virtual_device.json");

function wsEncodeMasked(payload, opcode = 0x01) {
  const buf = Buffer.isBuffer(payload) ? payload : Buffer.from(payload, "utf8");
  const mask = crypto.randomBytes(4);
  const len = buf.length;
  let header;
  if (len < 126) {
    header = Buffer.from([0x80 | opcode, 0x80 | len]);
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x80 | opcode;
    header[1] = 0xfe;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x80 | opcode;
    header[1] = 0xff;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  const masked = Buffer.alloc(len);
  for (let i = 0; i < len; i++) masked[i] = buf[i] ^ mask[i % 4];
  return Buffer.concat([header, mask, masked]);
}

function wsDecodeFrames(buf) {
  const msgs = [];
  let offset = 0;
  while (buf.length - offset >= 2) {
    const opcode = buf[offset] & 0x0f;
    const masked = (buf[offset + 1] & 0x80) !== 0;
    let len = buf[offset + 1] & 0x7f;
    let hdr = 2;
    if (len === 126) { if (buf.length - offset < 4) break; len = buf.readUInt16BE(offset + 2); hdr = 4; }
    else if (len === 127) { if (buf.length - offset < 10) break; len = Number(buf.readBigUInt64BE(offset + 2)); hdr = 10; }
    const total = hdr + (masked ? 4 : 0) + len;
    if (buf.length - offset < total) break;
    const start = offset + hdr + (masked ? 4 : 0);
    const data = Buffer.from(buf.subarray(start, start + len));
    if (masked) { const m = buf.subarray(offset + hdr, offset + hdr + 4); for (let i = 0; i < data.length; i++) data[i] ^= m[i % 4]; }
    msgs.push({ opcode, data });
    offset += total;
  }
  return { msgs, rest: buf.subarray(offset) };
}

function pcm16ToWav(pcmBuf, sampleRate) {
  const hdr = Buffer.alloc(44);
  hdr.write("RIFF", 0);
  hdr.writeUInt32LE(36 + pcmBuf.length, 4);
  hdr.write("WAVE", 8);
  hdr.write("fmt ", 12);
  hdr.writeUInt32LE(16, 16);
  hdr.writeUInt16LE(1, 20); // PCM
  hdr.writeUInt16LE(1, 22); // mono
  hdr.writeUInt32LE(sampleRate, 24);
  hdr.writeUInt32LE(sampleRate * 2, 28);
  hdr.writeUInt16LE(2, 32);
  hdr.writeUInt16LE(16, 34);
  hdr.write("data", 36);
  hdr.writeUInt32LE(pcmBuf.length, 40);
  return Buffer.concat([hdr, pcmBuf]);
}

// Convert English text -> 16 kHz mono 16-bit PCM using built-in Windows SAPI (zero installs)
export function textToPcm16k(text) {
  const tmpWav = path.join(DIR, "_tts_in.wav");
  const safe = String(text || "").replace(/'/g, "''").replace(/[\r\n]+/g, " ");
  const ps = `
Add-Type -AssemblyName System.Speech
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
$fmt = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
$s.SetOutputToWaveFile('${tmpWav.replace(/\\/g, "\\\\")}', $fmt)
$s.Speak('${safe}')
$s.Dispose()
`;
  execFileSync("powershell", ["-NoProfile", "-Command", ps], { stdio: "ignore" });
  const wav = fs.readFileSync(tmpWav);
  // Skip standard 44-byte RIFF header (or locate 'data' chunk)
  let off = 12;
  while (off + 8 <= wav.length) {
    const id = wav.subarray(off, off + 4).toString("ascii");
    const sz = wav.readUInt32LE(off + 4);
    if (id === "data") return wav.subarray(off + 8, off + 8 + sz);
    off += 8 + sz;
  }
  return wav.subarray(44);
}

// Encode 16 kHz mono PCM16 into 60 ms (960 samples = 1920 bytes) Opus packets
export function encodeOpusFrames16k(pcmBuf) {
  const enc = new OpusScript(16000, 1, OpusScript.Application.VOIP);
  const frameSamples = 960; // 60 ms @ 16 kHz
  const frameBytes = frameSamples * 2;
  const frames = [];
  for (let off = 0; off < pcmBuf.length; off += frameBytes) {
    let chunk = pcmBuf.subarray(off, off + frameBytes);
    if (chunk.length < frameBytes) {
      const padded = Buffer.alloc(frameBytes);
      chunk.copy(padded);
      chunk = padded;
    }
    frames.push(Buffer.from(enc.encode(chunk, frameSamples)));
  }
  // Append ~360 ms of trailing silence so server VAD closes the utterance cleanly
  const silence = Buffer.alloc(frameBytes);
  for (let i = 0; i < 6; i++) frames.push(Buffer.from(enc.encode(silence, frameSamples)));
  enc.delete();
  return frames;
}

// Standard Ogg CRC-32 (polynomial 0x04c11db7, non-reflected)
const OGG_CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let r = i << 24;
    for (let j = 0; j < 8; j++) r = (r & 0x80000000) ? ((r << 1) ^ 0x04c11db7) : (r << 1);
    t[i] = r >>> 0;
  }
  return t;
})();

function oggCrc32(buf) {
  let crc = 0;
  for (let i = 0; i < buf.length; i++) {
    crc = ((crc << 8) ^ OGG_CRC_TABLE[((crc >>> 24) ^ buf[i]) & 0xff]) >>> 0;
  }
  return crc >>> 0;
}

function makeOggPage(packets, headerType, granulePos, serialNo, pageSeq) {
  const segs = [];
  for (const p of packets) {
    let rem = p.length;
    while (rem >= 255) { segs.push(255); rem -= 255; }
    segs.push(rem);
  }
  const hdr = Buffer.alloc(27 + segs.length);
  hdr.write("OggS", 0);
  hdr[4] = 0; // version
  hdr[5] = headerType;
  hdr.writeBigInt64LE(BigInt(granulePos), 6);
  hdr.writeUInt32LE(serialNo >>> 0, 14);
  hdr.writeUInt32LE(pageSeq >>> 0, 18);
  hdr.writeUInt32LE(0, 22); // CRC placeholder
  hdr[26] = segs.length;
  for (let i = 0; i < segs.length; i++) hdr[27 + i] = segs[i];
  const page = Buffer.concat([hdr, ...packets]);
  page.writeUInt32LE(oggCrc32(page), 22);
  return page;
}

// Wrap raw Xiaozhi 24 kHz 60 ms Opus packets into a native Ogg Opus file (zero software re-decode!)
function wrapOpusFramesToOgg(frames, sampleRate = 24000, frameMs = 60) {
  const serial = crypto.randomInt(1, 0x7fffffff);
  const pages = [];
  // Page 0: OpusHead (BOS)
  const head = Buffer.alloc(19);
  head.write("OpusHead", 0);
  head[8] = 1; // version
  head[9] = 1; // mono
  head.writeUInt16LE(312, 10); // pre-skip @ 48 kHz
  head.writeUInt32LE(sampleRate, 12);
  head.writeInt16LE(0, 16); // output gain
  head[18] = 0; // channel mapping 0
  pages.push(makeOggPage([head], 0x02, 0n, serial, 0));

  // Page 1: OpusTags
  const vendor = Buffer.from("Xiaozhi", "utf8");
  const tags = Buffer.alloc(16 + vendor.length);
  tags.write("OpusTags", 0);
  tags.writeUInt32LE(vendor.length, 8);
  vendor.copy(tags, 12);
  tags.writeUInt32LE(0, 12 + vendor.length); // 0 user comments
  pages.push(makeOggPage([tags], 0x00, 0n, serial, 1));

  // Audio pages (Ogg Opus granule clock is ALWAYS 48 kHz -> 60 ms = 2880 samples)
  const granuleStep = Math.round(48000 * frameMs / 1000);
  let granule = 0n;
  for (let i = 0; i < frames.length; i++) {
    granule += BigInt(granuleStep);
    const isLast = i === frames.length - 1;
    pages.push(makeOggPage([frames[i]], isLast ? 0x04 : 0x00, granule, serial, 2 + i));
  }
  return Buffer.concat(pages);
}

let cachedOta = null;
let cachedOtaAt = 0;
const OTA_TTL_MS = 10 * 60 * 1000;

function getOtaInfo(state) {
  if (cachedOta && (Date.now() - cachedOtaAt) < OTA_TTL_MS) return cachedOta;
  const tmpBody = path.join(DIR, "_ota_req.json");
  fs.writeFileSync(tmpBody, JSON.stringify({
    version: 2, application: { version: "1.6.0" },
    board: { type: "esp32-p4-test", name: "Guition-JC4880P443C", mac: state.mac },
    flash_size: 16777216, minimum_free_heap_size: 8388608, mac_address: state.mac
  }));
  const otaRaw = execFileSync("curl.exe", [
    "-s", "-m", "20", "-X", "POST", "https://api.tenclass.net/xiaozhi/ota/",
    "-H", "Content-Type: application/json",
    "-H", `Device-Id: ${state.mac}`, "-H", `Client-Id: ${state.clientId}`,
    "-H", "Activation-Version: 1", "-H", "User-Agent: Xiaozhi/1.6.0 (ESP32-P4)",
    "--data-binary", `@${tmpBody}`
  ], { encoding: "utf8" });
  const ota = JSON.parse(otaRaw);
  cachedOta = { wsUrl: new URL(ota.websocket.url), token: ota.websocket.token };
  cachedOtaAt = Date.now();
  return cachedOta;
}

const MCP_CMD_TO_UART = {
  forward: "MOVE 0.30",
  back: "MOVE -0.25",
  left: "TURN -0.60",
  right: "TURN 0.60",
  stop: "STOP",
  crouch: "CROUCH",
  stand: "STAND",
  sway: "SWAY",
  bounce: "BOUNCE",
  cargo_mode: "CARGO_MODE 1",
  wake_up: "WAKE",
  sleep: "SLEEP"
};

const MCP_TOOLS = [
  {
    name: "robot_action",
    description: "Control Titan's self-balancing wheel-legged base over UART (115200 baud). Call this whenever the user asks Titan to move, turn, stop, crouch, stand, sway, bounce, enter cargo mode, wake up, or go to sleep.",
    inputSchema: {
      type: "object",
      properties: {
        action: {
          type: "string",
          enum: Object.keys(MCP_CMD_TO_UART),
          description: "The robot action to execute on the base ESP32"
        }
      },
      required: ["action"]
    }
  },
  {
    name: "get_robot_status",
    description: "Read Titan's live sensor feedback including front ToF distance sensor (tof_mm), obstacle alert, pitch angle, speed, battery voltage, and wheel stall status.",
    inputSchema: {
      type: "object",
      properties: {}
    }
  },
  {
    name: "camera_look",
    description: "Take a live photo from Titan's camera or PC screen and analyze it with vision. Call this whenever the user asks what you see, what an object is, to recognize something, to read text on screen, or to look at them.",
    inputSchema: {
      type: "object",
      properties: {
        question: {
          type: "string",
          description: "Specific question about what to look for in the image"
        }
      },
      required: ["question"]
    }
  }
];

let liveSimTelemetry = {
  tof_mm: 840,
  obstacle: false,
  pitch_deg: 0.4,
  vel_mps: 0.0,
  batt_v: 11.4,
  stall: false
};

export function setSimulatedTelemetry(patch) {
  if (!patch || typeof patch !== "object") return liveSimTelemetry;
  if (typeof patch.tof_mm === "number") liveSimTelemetry.tof_mm = Math.max(0, Math.round(patch.tof_mm));
  if (typeof patch.pitch_deg === "number") liveSimTelemetry.pitch_deg = Number(patch.pitch_deg.toFixed(1));
  if (typeof patch.vel_mps === "number") liveSimTelemetry.vel_mps = Number(patch.vel_mps.toFixed(2));
  if (typeof patch.batt_v === "number") liveSimTelemetry.batt_v = Number(patch.batt_v.toFixed(1));
  if (typeof patch.stall === "boolean") liveSimTelemetry.stall = patch.stall;
  liveSimTelemetry.obstacle = liveSimTelemetry.tof_mm > 0 && liveSimTelemetry.tof_mm < 250;
  return liveSimTelemetry;
}

function getSimulatedStatusJson() {
  return JSON.stringify({
    ...liveSimTelemetry,
    note: "Live simulated sensors (VL53L0X/VL53L1X + MPU6050 + Encoders + 3S LiPo)"
  });
}

export async function askXiaozhiViaOpus(pcm16kBuffer) {
  const state = JSON.parse(fs.readFileSync(DEVICE_STATE_PATH, "utf8"));
  const opusOut = encodeOpusFrames16k(pcm16kBuffer);
  const { wsUrl, token } = getOtaInfo(state);

  return new Promise((resolve, reject) => {
    const wsKey = crypto.randomBytes(16).toString("base64");
    const reqText =
      `GET ${wsUrl.pathname}${wsUrl.search} HTTP/1.1\r\n` +
      `Host: ${wsUrl.host}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n` +
      `Sec-WebSocket-Key: ${wsKey}\r\nSec-WebSocket-Version: 13\r\n` +
      `Protocol-Version: 1\r\nDevice-Id: ${state.mac}\r\nClient-Id: ${state.clientId}\r\n` +
      `Authorization: Bearer ${token}\r\n\r\n`;
    const sock = tls.connect(Number(wsUrl.port || 443), wsUrl.hostname, { servername: wsUrl.hostname });
    let upgraded = false, raw = Buffer.alloc(0), done = false;
    let sttText = "", emotion = "happy";
    const sentences = [];
    const replyFrames = [];
    const mcpActions = [];
    const t0 = Date.now();
    let sid = null, startedListen = false;

    const startListenStream = () => {
      if (startedListen || done || sock.destroyed) return;
      startedListen = true;
      sock.write(wsEncodeMasked(JSON.stringify({ session_id: sid, type: "listen", state: "start", mode: "manual" }), 0x01));
      // Stream encoded 60 ms Opus packets fast (6 ms pacing)
      let idx = 0;
      const iv = setInterval(() => {
        if (sock.destroyed || done) { clearInterval(iv); return; }
        if (idx < opusOut.length) {
          sock.write(wsEncodeMasked(opusOut[idx++], 0x02));
        } else {
          clearInterval(iv);
          sock.write(wsEncodeMasked(JSON.stringify({ session_id: sid, type: "listen", state: "stop" }), 0x01));
        }
      }, 6);
    };

    const finish = (err) => {
      if (done) return; done = true; clearTimeout(timer); sock.destroy();
      if (err) return reject(err);
      const oggBuf = replyFrames.length > 0 ? wrapOpusFramesToOgg(replyFrames, 24000, 60) : null;
      resolve({
        sttText,
        reply: sentences.join(" "),
        emotion,
        mcpActions,
        sentOpusFrames: opusOut.length,
        recvOpusFrames: replyFrames.length,
        elapsedMs: Date.now() - t0,
        oggBase64: oggBuf ? oggBuf.toString("base64") : null
      });
    };
    const timer = setTimeout(() => finish(null), 25000);

    const sendMcpResult = (id, result) => {
      sock.write(wsEncodeMasked(JSON.stringify({
        session_id: sid,
        type: "mcp",
        payload: { jsonrpc: "2.0", id, result }
      }), 0x01));
    };

    sock.on("secureConnect", () => sock.write(reqText));
    sock.on("data", (chunk) => {
      raw = Buffer.concat([raw, chunk]);
      if (!upgraded) {
        const idx = raw.indexOf("\r\n\r\n"); if (idx === -1) return;
        upgraded = true; raw = raw.subarray(idx + 4);
        sock.write(wsEncodeMasked(JSON.stringify({
          type: "hello", version: 1, features: { mcp: true }, transport: "websocket",
          audio_params: { format: "opus", sample_rate: 16000, channels: 1, frame_duration: 60 }
        }), 0x01));
      }
      if (upgraded && raw.length > 0) {
        const { msgs, rest } = wsDecodeFrames(raw); raw = rest;
        for (const m of msgs) {
          if (m.opcode === 0x01) {
            try {
              const j = JSON.parse(m.data.toString("utf8"));
              if (j.type === "hello") {
                sid = j.session_id;
                // Wait for MCP initialize -> tools/list handshake before streaming audio (1.5s fallback)
                setTimeout(() => startListenStream(), 1500);
              } else if (j.type === "mcp" && j.payload) {
                const { id, method, params } = j.payload;
                if (method === "initialize") {
                  sendMcpResult(id, {
                    protocolVersion: "2024-11-05",
                    capabilities: { tools: {} },
                    serverInfo: { name: "titan-esp32-p4-uart", version: "1.0.0" }
                  });
                } else if (method === "tools/list") {
                  sendMcpResult(id, { tools: MCP_TOOLS });
                  // Small cushion so Xiaozhi finishes indexing tools before our audio ends
                  setTimeout(() => startListenStream(), 150);
                } else if (method === "tools/call") {
                  if (params?.name === "get_robot_status") {
                    sendMcpResult(id, { content: [{ type: "text", text: getSimulatedStatusJson() }], isError: false });
                  } else {
                    const action = String(params?.arguments?.action || "").toLowerCase();
                    const uart = MCP_CMD_TO_UART[action];
                    if (uart) {
                      mcpActions.push({ cmd: action, uart, source: "mcp" });
                      sendMcpResult(id, { content: [{ type: "text", text: `OK: sent UART ${uart} to Base ESP32` }], isError: false });
                    } else {
                      sendMcpResult(id, { content: [{ type: "text", text: `Unknown action: ${action}` }], isError: true });
                    }
                  }
                }
              } else if (j.type === "stt" && j.text) {
                sttText = j.text;
              } else if (j.type === "llm" && j.emotion) {
                emotion = j.emotion;
              } else if (j.type === "tts" && j.state === "sentence_start" && j.text) {
                sentences.push(j.text);
              } else if (j.type === "tts" && j.state === "stop") {
                setTimeout(() => finish(null), 80);
              }
            } catch {}
          } else if (m.opcode === 0x02) {
            replyFrames.push(m.data);
          } else if (m.opcode === 0x08) {
            finish(null);
          }
        }
      }
    });
    sock.on("error", (e) => finish(e));
  });
}

// Persistent streaming Xiaozhi session (mirrors real ESP32-P4 firmware!)
export class PersistentXiaozhiSession {
  constructor(onEvent, onCameraLook = null) {
    this.onEvent = onEvent || (() => {});
    this.onCameraLook = onCameraLook;
    this.sock = null;
    this.sid = null;
    this.ready = false;
    this.mcpReady = false;
    this.connecting = false;
    this.raw = Buffer.alloc(0);
    this.upgraded = false;
    this.enc16k = new OpusScript(16000, 1, OpusScript.Application.VOIP);
    this.dec24k = new OpusScript(24000, 1, OpusScript.Application.AUDIO);
    this.pcmRem = Buffer.alloc(0);
    this.listenActive = false;
    this.ttsActive = false;
    this.turnStartAt = 0;
    this.firstAudioSent = false;
    this.pingIv = null;
    this.pendingPcm = [];
    this.visionCfg = null;
    this.turnWatchdog = null;
  }

  _sendJson(obj) {
    if (this.sock && !this.sock.destroyed) {
      this.sock.write(wsEncodeMasked(JSON.stringify(obj), 0x01));
    }
  }

  _sendMcpResult(id, result) {
    this._sendJson({
      session_id: this.sid,
      type: "mcp",
      payload: { jsonrpc: "2.0", id, result }
    });
  }

  async ensureConnected() {
    if (this.ready && this.sock && !this.sock.destroyed) return;
    if (this.connecting) {
      const deadline = Date.now() + 8000;
      while (this.connecting && Date.now() < deadline) {
        await new Promise((r) => setTimeout(r, 40));
      }
      if (this.ready && this.sock && !this.sock.destroyed) return;
    }
    this.connecting = true;
    try {
      const state = JSON.parse(fs.readFileSync(DEVICE_STATE_PATH, "utf8"));
      const { wsUrl, token } = getOtaInfo(state);
      await new Promise((resolve, reject) => {
        const wsKey = crypto.randomBytes(16).toString("base64");
        const reqText =
          `GET ${wsUrl.pathname}${wsUrl.search} HTTP/1.1\r\n` +
          `Host: ${wsUrl.host}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n` +
          `Sec-WebSocket-Key: ${wsKey}\r\nSec-WebSocket-Version: 13\r\n` +
          `Protocol-Version: 1\r\nDevice-Id: ${state.mac}\r\nClient-Id: ${state.clientId}\r\n` +
          `Authorization: Bearer ${token}\r\n\r\n`;
        const sock = tls.connect(Number(wsUrl.port || 443), wsUrl.hostname, { servername: wsUrl.hostname });
        this.sock = sock;
        if (this.pingIv) { clearInterval(this.pingIv); this.pingIv = null; }
        this.upgraded = false;
        this.raw = Buffer.alloc(0);
        this.ready = false;
        this.mcpReady = false;
        let settled = false;
        const done = (err) => {
          if (settled) return; settled = true;
          clearTimeout(t);
          if (err) reject(err); else resolve();
        };
        const t = setTimeout(() => done(new Error("Xiaozhi persistent WS timeout")), 10000);

        sock.on("secureConnect", () => sock.write(reqText));
        sock.on("data", (chunk) => {
          if (this.sock !== sock) return;
          this.raw = Buffer.concat([this.raw, chunk]);
          if (!this.upgraded) {
            const idx = this.raw.indexOf("\r\n\r\n");
            if (idx === -1) return;
            this.upgraded = true;
            this.raw = this.raw.subarray(idx + 4);
            this._sendJson({
              type: "hello", version: 1, features: { mcp: true }, transport: "websocket",
              audio_params: { format: "opus", sample_rate: 16000, channels: 1, frame_duration: 60 }
            });
          }
          if (this.upgraded && this.raw.length > 0) {
            const { msgs, rest } = wsDecodeFrames(this.raw);
            this.raw = rest;
            for (const m of msgs) {
              if (m.opcode === 0x09) {
                // Respond to server WebSocket PING with PONG so Xiaozhi keeps the session alive!
                if (!sock.destroyed) sock.write(wsEncodeMasked(m.data, 0x0a));
              } else if (m.opcode === 0x01) {
                try {
                  const j = JSON.parse(m.data.toString("utf8"));
                  if (j.type === "hello") {
                    this.sid = j.session_id;
                    this.ready = true;
                    if (!this.pingIv) {
                      this.pingIv = setInterval(() => {
                        if (this.sock && !this.sock.destroyed && this.ready) {
                          this.sock.write(wsEncodeMasked(Buffer.alloc(0), 0x09));
                        }
                      }, 15000);
                    }
                    this.onEvent({ type: "xz_status", status: "connected", sessionId: this.sid });
                    // Give MCP tools/list up to 1200ms to finish before declaring ready
                    setTimeout(() => done(null), 1200);
                  } else if (j.type === "mcp" && j.payload) {
                    const { id, method, params } = j.payload;
                    if (method === "initialize") {
                      if (params?.capabilities?.vision?.url) {
                        this.visionCfg = params.capabilities.vision;
                      }
                      this._sendMcpResult(id, {
                        protocolVersion: "2024-11-05",
                        capabilities: { tools: {} },
                        serverInfo: { name: "titan-esp32-p4-uart", version: "1.0.0" }
                      });
                    } else if (method === "tools/list") {
                      this._sendMcpResult(id, { tools: MCP_TOOLS });
                      this.mcpReady = true;
                      this.onEvent({ type: "xz_status", status: "mcp_ready", sessionId: this.sid });
                      setTimeout(() => done(null), 80);
                    } else if (method === "tools/call") {
                      if (params?.name === "get_robot_status") {
                        const statusJson = getSimulatedStatusJson();
                        this.onEvent({ type: "motor", command: "status", uart: "TOF/STATUS READ", source: "mcp" });
                        this._sendMcpResult(id, { content: [{ type: "text", text: statusJson }], isError: false });
                      } else if (params?.name === "camera_look") {
                        const q = String(params?.arguments?.question || "Describe what you see briefly in one or two English sentences.");
                        this.onEvent({ type: "motor", command: "camera", uart: "CAMERA SNAP -> VLM", source: "mcp" });
                        if (this.onCameraLook) {
                          Promise.resolve(this.onCameraLook(q))
                            .then((txt) => this._sendMcpResult(id, { content: [{ type: "text", text: String(txt || "No vision response.") }], isError: false }))
                            .catch((e) => this._sendMcpResult(id, { content: [{ type: "text", text: `Camera error: ${e.message}` }], isError: true }));
                        } else {
                          this._sendMcpResult(id, { content: [{ type: "text", text: "Camera handler not connected." }], isError: true });
                        }
                      } else {
                        const action = String(params?.arguments?.action || "").toLowerCase();
                        const uart = MCP_CMD_TO_UART[action];
                        if (uart) {
                          this.onEvent({ type: "motor", command: action, uart, source: "mcp" });
                          this._sendMcpResult(id, { content: [{ type: "text", text: `OK: sent UART ${uart} to Base ESP32` }], isError: false });
                        } else {
                          this._sendMcpResult(id, { content: [{ type: "text", text: `Unknown action: ${action}` }], isError: true });
                        }
                      }
                    }
                  } else if (j.type === "stt") {
                    if (this.turnWatchdog) { clearTimeout(this.turnWatchdog); this.turnWatchdog = null; }
                    this.onEvent({ type: "xz_stt", text: j.text || "", elapsedMs: this.turnStartAt ? Date.now() - this.turnStartAt : 0 });
                  } else if (j.type === "llm") {
                    this.onEvent({ type: "xz_llm", emotion: j.emotion || "happy", text: j.text || "" });
                  } else if (j.type === "tts") {
                    if (this.turnWatchdog) { clearTimeout(this.turnWatchdog); this.turnWatchdog = null; }
                    if (j.state === "start") this.ttsActive = true;
                    if (j.state === "stop") this.ttsActive = false;
                    this.onEvent({ type: "xz_tts", state: j.state, text: j.text || "", elapsedMs: this.turnStartAt ? Date.now() - this.turnStartAt : 0 });
                  } else if (j.type === "alert") {
                    this.onEvent({ type: "xz_alert", message: j.message || "" });
                  }
                } catch {}
              } else if (m.opcode === 0x02) {
                try {
                  const pcm = Buffer.from(this.dec24k.decode(m.data));
                  if (!this.firstAudioSent && this.turnStartAt) {
                    this.firstAudioSent = true;
                    this.onEvent({ type: "xz_first_audio", elapsedMs: Date.now() - this.turnStartAt });
                  }
                  this.onEvent({ type: "audio24k", pcm });
                } catch {}
              } else if (m.opcode === 0x08) {
                if (this.sock === sock) {
                  this.ready = false;
                  this.mcpReady = false;
                  if (this.pingIv) { clearInterval(this.pingIv); this.pingIv = null; }
                  this.onEvent({ type: "xz_status", status: "closed" });
                }
              }
            }
          }
        });
        sock.on("close", () => {
          if (this.sock !== sock) return;
          this.ready = false;
          this.mcpReady = false;
          if (this.pingIv) { clearInterval(this.pingIv); this.pingIv = null; }
          this.onEvent({ type: "xz_status", status: "closed" });
          done(new Error("Xiaozhi WS closed"));
        });
        sock.on("error", (e) => {
          if (this.sock !== sock) return;
          this.ready = false;
          if (this.pingIv) { clearInterval(this.pingIv); this.pingIv = null; }
          this.onEvent({ type: "xz_status", status: "error", message: e.message });
          done(e);
        });
      });
    } finally {
      this.connecting = false;
    }
  }

  async startListen() {
    this.listenActive = true;
    this.pcmRem = Buffer.alloc(0);
    this.pendingPcm = [];
    if (this.turnWatchdog) { clearTimeout(this.turnWatchdog); this.turnWatchdog = null; }
    await this.ensureConnected();
    if (this.ttsActive) {
      this._sendJson({ session_id: this.sid, type: "abort", reason: "barge_in" });
      this.ttsActive = false;
    }
    this.firstAudioSent = false;
    this.turnStartAt = Date.now();
    this._sendJson({ session_id: this.sid, type: "listen", state: "start", mode: "manual" });
    // Flush any audio spoken while reconnecting so first syllables aren't lost!
    if (this.pendingPcm.length > 0) {
      const queued = Buffer.concat(this.pendingPcm);
      this.pendingPcm = [];
      this.pushPcm16k(queued);
    }
  }

  pushPcm16k(pcmBuf) {
    if (!this.listenActive) return;
    if (!this.ready || !this.sock || this.sock.destroyed) {
      this.pendingPcm.push(pcmBuf);
      return;
    }
    const frameBytes = 960 * 2; // 60 ms @ 16 kHz mono PCM16
    this.pcmRem = Buffer.concat([this.pcmRem, pcmBuf]);
    while (this.pcmRem.length >= frameBytes) {
      const chunk = this.pcmRem.subarray(0, frameBytes);
      this.pcmRem = this.pcmRem.subarray(frameBytes);
      const opus = Buffer.from(this.enc16k.encode(chunk, 960));
      this.sock.write(wsEncodeMasked(opus, 0x02));
    }
  }

  stopListen() {
    if (!this.listenActive || !this.ready || !this.sock || this.sock.destroyed) return;
    this.listenActive = false;
    const frameBytes = 960 * 2;
    if (this.pcmRem.length > 0) {
      const padded = Buffer.alloc(frameBytes);
      this.pcmRem.copy(padded);
      this.pcmRem = Buffer.alloc(0);
      this.sock.write(wsEncodeMasked(Buffer.from(this.enc16k.encode(padded, 960)), 0x02));
    }
    // 4 short silence frames (240 ms) so server STT finalizes cleanly
    const silence = Buffer.alloc(frameBytes);
    for (let i = 0; i < 4; i++) {
      this.sock.write(wsEncodeMasked(Buffer.from(this.enc16k.encode(silence, 960)), 0x02));
    }
    this.turnStartAt = Date.now();
    this._sendJson({ session_id: this.sid, type: "listen", state: "stop" });
    // If Xiaozhi gets stuck silently (>6.5s with no STT/TTS), reset socket cleanly
    if (this.turnWatchdog) clearTimeout(this.turnWatchdog);
    const deadSock = this.sock;
    this.turnWatchdog = setTimeout(() => {
      this.turnWatchdog = null;
      if (this.sock === deadSock && deadSock && !deadSock.destroyed) {
        this.onEvent({ type: "xz_status", status: "resetting_stuck_session" });
        deadSock.destroy();
      }
    }, 6500);
  }

  abort() {
    if (this.ready && this.sock && !this.sock.destroyed) {
      this._sendJson({ session_id: this.sid, type: "abort", reason: "vision_override" });
    }
  }

  async sendPcmUtterance(pcmBuf) {
    await this.startListen();
    const frameBytes = 960 * 2;
    for (let off = 0; off < pcmBuf.length; off += frameBytes) {
      this.pushPcm16k(pcmBuf.subarray(off, Math.min(off + frameBytes, pcmBuf.length)));
      await new Promise((r) => setTimeout(r, 12));
    }
    this.stopListen();
  }
}
