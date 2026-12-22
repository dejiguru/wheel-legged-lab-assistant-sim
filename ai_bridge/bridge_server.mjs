import http from "node:http";
import tls from "node:tls";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { textToPcm16k, askXiaozhiViaOpus, PersistentXiaozhiSession, setSimulatedTelemetry } from "./xiaozhi_opus_client.mjs";

const DIR = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const PORT = Number(process.env.PORT || 8787);
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";
const GROQ_API_KEY = process.env.GROQ_API_KEY || "";
const WEB_APP_PATH = path.join(DIR, "titan_web_app.html");
const DEVICE_STATE_PATH = path.join(DIR, "virtual_device.json");

const ALLOWED_MOTOR_COMMANDS = new Set([
  "forward", "back", "left", "right", "stop",
  "crouch", "stand", "sway", "bounce", "cargo_mode", "dance",
  "wake_up", "sleep"
]);

const activeClients = new Set();

function broadcastJson(obj) {
  const frame = wsEncode(JSON.stringify(obj), 0x01);
  for (const sock of activeClients) {
    if (!sock.destroyed) sock.write(frame);
  }
}

function broadcastBinary(buf) {
  const frame = wsEncode(buf, 0x02);
  for (const sock of activeClients) {
    if (!sock.destroyed) sock.write(frame);
  }
}

const pendingSnaps = new Map();

function requestBrowserSnapshot(timeoutMs = 3500) {
  return new Promise((resolve, reject) => {
    if (activeClients.size === 0) return reject(new Error("No browser client open"));
    const id = crypto.randomBytes(6).toString("hex");
    const timer = setTimeout(() => {
      pendingSnaps.delete(id);
      reject(new Error("Camera snapshot timeout (is webcam/screen started?)"));
    }, timeoutMs);
    pendingSnaps.set(id, { resolve, reject, timer });
    broadcastJson({ type: "snap_request", id });
  });
}

const xiaozhiSession = new PersistentXiaozhiSession(
  (ev) => {
    if (ev.type === "audio24k") {
      broadcastBinary(ev.pcm);
    } else {
      broadcastJson(ev);
    }
  },
  async (question) => {
    const b64 = await requestBrowserSnapshot();
    const cleanB64 = String(b64 || "").replace(/^data:image\/\w+;base64,/, "");
    const jpgBuf = Buffer.from(cleanB64, "base64");
    if (jpgBuf.length < 200) throw new Error("Webcam or screen share is not started");
    return await callXiaozhiVisionLive(question, jpgBuf);
  }
);

function mapIntentToUart(text) {
  const t = String(text || "").toLowerCase();
  const actions = [];
  if (/\bwake\s*up|wake\b|hey titan|hey ella|rise and shine\b/.test(t)) actions.push({ cmd: "wake_up", uart: "WAKE" });
  if (/\bgo to sleep|sleep mode|nap|rest mode|sleep\b/.test(t)) actions.push({ cmd: "sleep", uart: "SLEEP" });
  if (/\bcrouch|duck|bend down|lower\b/.test(t)) actions.push({ cmd: "crouch", uart: "CROUCH" });
  if (/\bstand|rise|up tall|get up\b/.test(t)) actions.push({ cmd: "stand", uart: "STAND" });
  if (/\bsway|rock\b/.test(t)) actions.push({ cmd: "sway", uart: "SWAY" });
  if (/\bbounce|jump|hop\b/.test(t)) actions.push({ cmd: "bounce", uart: "BOUNCE" });
  if (/\bdance\b/.test(t)) actions.push({ cmd: "dance", uart: "DANCE" });
  if (/\bcargo|tray|carry\b/.test(t)) actions.push({ cmd: "cargo_mode", uart: "CARGO_MODE 1" });
  if (/\bforward|come here|move ahead\b/.test(t)) actions.push({ cmd: "forward", uart: "MOVE 0.30" });
  if (/\bback|reverse\b/.test(t)) actions.push({ cmd: "back", uart: "MOVE -0.25" });
  if (/\bturn left|spin left\b/.test(t)) actions.push({ cmd: "left", uart: "TURN -0.60" });
  if (/\bturn right|spin right\b/.test(t)) actions.push({ cmd: "right", uart: "TURN 0.60" });
  if (/\bstop|halt|freeze\b/.test(t)) actions.push({ cmd: "stop", uart: "STOP" });
  return actions;
}

function cmdToUart(cmd) {
  switch (cmd) {
    case "forward": return "MOVE 0.30";
    case "back": return "MOVE -0.25";
    case "left": return "TURN -0.60";
    case "right": return "TURN 0.60";
    case "crouch": return "CROUCH";
    case "stand": return "STAND";
    case "sway": return "SWAY";
    case "bounce": return "BOUNCE";
    case "dance": return "DANCE";
    case "cargo_mode": return "CARGO_MODE 1";
    case "wake_up": return "WAKE";
    case "sleep": return "SLEEP";
    default: return "STOP";
  }
}

// RFC-6455 helpers
function wsEncode(payload, opcode = 0x01) {
  const buf = Buffer.isBuffer(payload) ? payload : Buffer.from(payload);
  const len = buf.length;
  let header;
  if (len < 126) {
    header = Buffer.alloc(2); header[0] = 0x80 | opcode; header[1] = len;
  } else if (len < 65536) {
    header = Buffer.alloc(4); header[0] = 0x80 | opcode; header[1] = 126; header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10); header[0] = 0x80 | opcode; header[1] = 127; header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, buf]);
}

function wsEncodeMaskedText(text) {
  const payload = Buffer.from(text, "utf8");
  const mask = crypto.randomBytes(4);
  const len = payload.length;
  const header = len < 126
    ? Buffer.from([0x81, 0x80 | len])
    : (() => { const h = Buffer.alloc(4); h[0] = 0x81; h[1] = 0xfe; h.writeUInt16BE(len, 2); return h; })();
  const masked = Buffer.alloc(len);
  for (let i = 0; i < len; i++) masked[i] = payload[i] ^ mask[i % 4];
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

async function callXiaozhiVisionLive(prompt, jpgBuffer) {
  if (!fs.existsSync(DEVICE_STATE_PATH)) {
    throw new Error("virtual_device.json not found");
  }
  const state = JSON.parse(fs.readFileSync(DEVICE_STATE_PATH, "utf8"));
  const tmpJpg = path.join(DIR, "_live_snap.jpg");
  fs.writeFileSync(tmpJpg, jpgBuffer);

  // Reuse the ALREADY-OPEN persistent Xiaozhi session's vision endpoint & token (no MAC collision, instant!)
  await xiaozhiSession.ensureConnected();
  const vCfg = xiaozhiSession.visionCfg;
  if (!vCfg?.url || !vCfg?.token) {
    throw new Error("No vision endpoint cached on active Xiaozhi session");
  }
  const vUrl = vCfg.url.replace(/^http:\/\//, "https://");
  const engPrompt = `IMPORTANT: Reply ONLY in English. Do NOT use Chinese. ${prompt || "Describe what you see in 1-2 short natural English sentences."}`;
  const resp = execFileSync("curl.exe", [
    "-s", "-m", "25", "-X", "POST", vUrl,
    "-H", `Authorization: Bearer ${vCfg.token}`,
    "-H", `Device-Id: ${state.mac}`,
    "-H", `Client-Id: ${state.clientId}`,
    "-F", `question=${engPrompt}`,
    "-F", `file=@${tmpJpg};type=image/jpeg`
  ], { encoding: "utf8" });
  const parsed = JSON.parse(resp);
  if (parsed.error) throw new Error(parsed.error);
  return parsed.text || resp;
}

async function runVisionVlm(prompt, imageBase64) {
  const cleanB64 = (imageBase64 || "").replace(/^data:image\/\w+;base64,/, "");
  const jpgBuf = cleanB64 ? Buffer.from(cleanB64, "base64") : Buffer.alloc(0);
  const bytes = jpgBuf.length;

  // 1. Live Google Gemini 2.5 Flash (answers directly in English!)
  if (GEMINI_API_KEY && bytes > 0) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{
          parts: [
            { text: (prompt || "Describe what you see briefly in 1-2 friendly English sentences as Titan, a lab assistant robot.") },
            { inline_data: { mime_type: "image/jpeg", data: cleanB64 } }
          ]
        }]
      })
    });
    if (r.ok) {
      const j = await r.json();
      const text = j?.candidates?.[0]?.content?.parts?.[0]?.text || "No description returned.";
      return { provider: "gemini-2.5-flash (English)", reply: text, imageBytes: bytes };
    }
  }

  // 2. Live Xiaozhi Cloud VLM (no API key needed — uses bound virtual_device.json!)
  if (bytes > 100 && fs.existsSync(DEVICE_STATE_PATH)) {
    try {
      const rawText = await callXiaozhiVisionLive(prompt, jpgBuf);
      return { provider: "xiaozhi.me /vision/explain (live)", reply: rawText, imageBytes: bytes };
    } catch (e) {
      return { provider: "xiaozhi-error", reply: `Xiaozhi VLM error: ${e.message}`, imageBytes: bytes };
    }
  }

  return {
    provider: "local-mock-vlm",
    reply: `Received ${bytes}B frame for "${prompt}". Set GEMINI_API_KEY for direct English VLM or bind virtual_device.json.`,
    imageBytes: bytes
  };
}

async function callXiaozhiWakeLive(text) {
  const state = JSON.parse(fs.readFileSync(DEVICE_STATE_PATH, "utf8"));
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
  const wsUrl = new URL(ota.websocket.url);
  const token = ota.websocket.token;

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
    const sentences = [];
    let emotion = "happy";
    const finish = (err, val) => {
      if (done) return; done = true; clearTimeout(timer); sock.destroy();
      if (err) reject(err); else resolve(val);
    };
    const timer = setTimeout(() => finish(null, { reply: sentences.join(" ") || "(no reply)", emotion }), 12000);
    sock.on("secureConnect", () => sock.write(reqText));
    sock.on("data", (chunk) => {
      raw = Buffer.concat([raw, chunk]);
      if (!upgraded) {
        const idx = raw.indexOf("\r\n\r\n"); if (idx === -1) return;
        upgraded = true; raw = raw.subarray(idx + 4);
        sock.write(wsEncodeMaskedText(JSON.stringify({
          type: "hello", version: 1, transport: "websocket",
          audio_params: { format: "opus", sample_rate: 16000, channels: 1, frame_duration: 60 }
        })));
      }
      if (upgraded && raw.length > 0) {
        const { msgs, rest } = wsDecodeFrames(raw); raw = rest;
        for (const m of msgs) {
          if (m.opcode === 0x01) {
            try {
              const j = JSON.parse(m.data.toString("utf8"));
              if (j.type === "hello") {
                sock.write(wsEncodeMaskedText(JSON.stringify({
                  session_id: j.session_id, type: "listen", state: "detect", text
                })));
              } else if (j.type === "llm" && j.emotion) {
                emotion = j.emotion;
              } else if (j.type === "tts" && j.state === "sentence_start" && j.text) {
                sentences.push(j.text);
              } else if (j.type === "tts" && j.state === "stop") {
                finish(null, { reply: sentences.join(" "), emotion });
              } else if (j.type === "alert") {
                finish(null, { reply: j.message || "Xiaozhi rejected text", emotion: "sad" });
              }
            } catch {}
          }
        }
      }
    });
    sock.on("error", (e) => finish(e));
  });
}

async function runChatLlm(message) {
  const actions = mapIntentToUart(message);
  if (GEMINI_API_KEY) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;
      const r = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{
            parts: [{ text: `You are Titan, a friendly embodied wheel-legged AI laboratory assistant. Reply concisely in 1-2 short English sentences. User says: ${message}` }]
          }]
        })
      });
      if (r.ok) {
        const j = await r.json();
        const reply = j?.candidates?.[0]?.content?.parts?.[0]?.text || "Got it!";
        return { provider: "gemini-2.5-flash", reply, actions };
      }
    } catch {}
  }

  // Use REAL Opus round-trip to Xiaozhi Cloud (zero Gemini needed!)
  if (fs.existsSync(DEVICE_STATE_PATH)) {
    try {
      const pcm = textToPcm16k(message);
      const x = await askXiaozhiViaOpus(pcm);
      const finalActions = (x.mcpActions && x.mcpActions.length) ? x.mcpActions : actions;
      return {
        provider: `xiaozhi.me OPUS (emotion=${x.emotion}, ${x.sentOpusFrames}↑/${x.recvOpusFrames}↓ frames, ${(x.elapsedMs / 1000).toFixed(1)}s${x.mcpActions?.length ? ', MCP✓' : ''})`,
        reply: x.reply || `Xiaozhi heard: "${x.sttText}"`,
        emotion: x.emotion,
        elapsedMs: x.elapsedMs,
        oggBase64: x.oggBase64,
        actions: finalActions
      };
    } catch (e) {
      return { provider: "xiaozhi-opus-error", reply: `Xiaozhi Opus error: ${e.message}`, actions };
    }
  }

  return {
    provider: "local-uart-router",
    reply: actions.length
      ? `Got it! Executing ${actions.map((a) => a.uart).join(" and ")}.`
      : `Bind virtual_device.json to enable live Xiaozhi Opus chat.`,
    actions
  };
}

function sendJson(socket, obj) {
  if (!socket.destroyed) socket.write(wsEncode(JSON.stringify(obj), 0x01));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {}); }
      catch (e) { reject(e); }
    });
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") { res.writeHead(204); res.end(); return; }

  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);

  if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) {
    if (fs.existsSync(WEB_APP_PATH)) {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      res.end(fs.readFileSync(WEB_APP_PATH));
      return;
    }
  }

  if (req.method === "GET" && url.pathname === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({
      ok: true,
      server: "titan-live-web-bridge",
      wsEndpoint: `ws://127.0.0.1:${PORT}/xiaozhi`,
      connectedClients: activeClients.size,
      geminiConfigured: Boolean(GEMINI_API_KEY),
      xiaozhiBound: fs.existsSync(DEVICE_STATE_PATH)
    }));
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/motor") {
    const body = await readJsonBody(req).catch(() => ({}));
    const cmd = String(body.command || "").toLowerCase();
    if (!ALLOWED_MOTOR_COMMANDS.has(cmd)) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: `Unsupported command: ${cmd}` }));
      return;
    }
    const uart = cmdToUart(cmd);
    let pushed = 0;
    for (const sock of activeClients) { sendJson(sock, { type: "motor", command: cmd, uart }); pushed++; }
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ success: true, command: cmd, uart, pushedClients: pushed }));
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/vision") {
    const body = await readJsonBody(req).catch(() => ({}));
    const result = await runVisionVlm(body.prompt, body.imageBase64);
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(result));
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/chat") {
    const body = await readJsonBody(req).catch(() => ({}));
    const result = await runChatLlm(String(body.message || ""));
    for (const a of result.actions) {
      for (const sock of activeClients) sendJson(sock, { type: "motor", command: a.cmd, uart: a.uart, source: a.source || "router" });
    }
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(result));
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/audio") {
    const body = await readJsonBody(req).catch(() => ({}));
    const b64 = String(body.pcmBase64 || "");
    if (!b64) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Missing pcmBase64" }));
      return;
    }
    if (!fs.existsSync(DEVICE_STATE_PATH)) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "virtual_device.json not found" }));
      return;
    }
    try {
      const pcmBuf = Buffer.from(b64, "base64");
      const x = await askXiaozhiViaOpus(pcmBuf);
      const actions = (x.mcpActions && x.mcpActions.length) ? x.mcpActions : mapIntentToUart(x.sttText || "");
      for (const a of actions) {
        for (const sock of activeClients) sendJson(sock, { type: "motor", command: a.cmd, uart: a.uart, source: a.source || "router" });
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({
        provider: `xiaozhi.me STT+TTS OPUS (emotion=${x.emotion}, ${x.sentOpusFrames}↑/${x.recvOpusFrames}↓ frames, ${(x.elapsedMs / 1000).toFixed(1)}s${x.mcpActions?.length ? ', MCP✓' : ''})`,
        sttText: x.sttText || "",
        reply: x.reply || "",
        emotion: x.emotion,
        elapsedMs: x.elapsedMs,
        oggBase64: x.oggBase64,
        actions
      }));
    } catch (e) {
      res.writeHead(500, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ provider: "xiaozhi-opus-error", error: e.message, reply: `Xiaozhi Opus error: ${e.message}`, actions: [] }));
    }
    return;
  }

  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: "Not found" }));
});

server.on("upgrade", (req, socket) => {
  const key = req.headers["sec-websocket-key"];
  if (!key) { socket.destroy(); return; }
  const accept = crypto.createHash("sha1").update(key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").digest("base64");
  socket.write(
    "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n" +
    `Sec-WebSocket-Accept: ${accept}\r\n\r\n`
  );
  const sessionId = "titan-" + crypto.randomBytes(4).toString("hex");
  let opusChunks = 0, opusBytes = 0;
  activeClients.add(socket);

  let buf = Buffer.alloc(0);
  socket.on("data", (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    while (buf.length >= 2) {
      const opcode = buf[0] & 0x0f;
      const masked = (buf[1] & 0x80) !== 0;
      let len = buf[1] & 0x7f;
      let offset = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); offset = 4; }
      else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); offset = 10; }
      const total = offset + (masked ? 4 : 0) + len;
      if (buf.length < total) return;
      const payload = Buffer.from(buf.subarray(offset + (masked ? 4 : 0), total));
      if (masked) { const m = buf.subarray(offset, offset + 4); for (let i = 0; i < payload.length; i++) payload[i] ^= m[i % 4]; }
      buf = buf.subarray(total);
      if (opcode === 0x08) { socket.end(); return; }
      if (opcode === 0x09) { socket.write(wsEncode(payload, 0x0a)); continue; }
      if (opcode === 0x02) {
        opusChunks++; opusBytes += payload.length;
        xiaozhiSession.pushPcm16k(payload);
        continue;
      }
      if (opcode === 0x01) {
        try {
          const msg = JSON.parse(payload.toString("utf8"));
          if (msg.type === "hello") {
            sendJson(socket, {
              type: "hello", transport: "websocket", session_id: sessionId,
              audio_params: { format: "opus", sample_rate: 16000, channels: 1, frame_duration: 60 },
              xiaozhi_ready: xiaozhiSession.ready,
              mcp_ready: xiaozhiSession.mcpReady
            });
            if (fs.existsSync(DEVICE_STATE_PATH)) xiaozhiSession.ensureConnected().catch(() => {});
          } else if (msg.type === "listen") {
            if (msg.state === "start") {
              opusChunks = 0; opusBytes = 0;
              xiaozhiSession.startListen().catch((e) => sendJson(socket, { type: "xz_status", status: "error", message: e.message }));
            } else if (msg.state === "stop") {
              xiaozhiSession.stopListen();
            } else if (msg.state === "detect" && msg.text) {
              const actions = mapIntentToUart(msg.text);
              const reply = actions.length ? `Okay, executing ${actions.map((a) => a.uart).join(" and ")}.` : `I heard "${msg.text}".`;
              sendJson(socket, { type: "llm", emotion: actions.length ? "happy" : "neutral", text: reply });
              for (const a of actions) sendJson(socket, { type: "motor", command: a.cmd, uart: a.uart });
              sendJson(socket, { type: "tts", state: "start", text: reply });
              sendJson(socket, { type: "tts", state: "stop" });
            }
          } else if (msg.type === "snap_response" && msg.id) {
            const p = pendingSnaps.get(msg.id);
            if (p) {
              clearTimeout(p.timer);
              pendingSnaps.delete(msg.id);
              if (msg.error) p.reject(new Error(msg.error));
              else p.resolve(msg.imageBase64 || "");
            }
          } else if (msg.type === "sim_sensors") {
            const st = setSimulatedTelemetry(msg);
            if (st.obstacle) {
              broadcastJson({ type: "motor", command: "stop", uart: `STOP (ToF OBSTACLE ${st.tof_mm}mm)`, source: "tof" });
            }
          } else if (msg.type === "abort") {
            xiaozhiSession.abort();
          } else if (msg.type === "chat_text" && msg.text) {
            try {
              const pcm = textToPcm16k(msg.text);
              xiaozhiSession.sendPcmUtterance(pcm).catch((e) => sendJson(socket, { type: "xz_status", status: "error", message: e.message }));
            } catch (e) {
              sendJson(socket, { type: "xz_status", status: "error", message: e.message });
            }
          }
        } catch {}
      }
    }
  });
  socket.on("close", () => activeClients.delete(socket));
  socket.on("error", () => activeClients.delete(socket));
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Titan Live Web App running at: http://127.0.0.1:${PORT}/`);
  console.log(`  Gemini live : ${Boolean(GEMINI_API_KEY)}`);
  console.log(`  Xiaozhi VLM : ${fs.existsSync(DEVICE_STATE_PATH)}`);
  if (fs.existsSync(DEVICE_STATE_PATH)) {
    xiaozhiSession.ensureConnected()
      .then(() => console.log(`  Xiaozhi WS  : connected & MCP ready=${xiaozhiSession.mcpReady}`))
      .catch((e) => console.log(`  Xiaozhi WS  : warmup err (${e.message})`));
  }
});
