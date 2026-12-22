import tls from "node:tls";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const DIR = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const STATE = JSON.parse(fs.readFileSync(path.join(DIR, "virtual_device.json"), "utf8"));
const WAKE = process.argv[2] || "Hi Ella";

// Fetch fresh token via curl (more reliable on long-haul link)
const bodyFile = path.join(DIR, "_ota_req.json");
fs.writeFileSync(bodyFile, JSON.stringify({
  version: 2,
  application: { version: "1.6.0" },
  board: { type: "esp32-p4-test", name: "Guition-JC4880P443C", mac: STATE.mac },
  flash_size: 16777216,
  minimum_free_heap_size: 8388608,
  mac_address: STATE.mac
}));

const otaRaw = execFileSync("curl.exe", [
  "-s", "-m", "30", "-X", "POST", "https://api.tenclass.net/xiaozhi/ota/",
  "-H", "Content-Type: application/json",
  "-H", `Device-Id: ${STATE.mac}`,
  "-H", `Client-Id: ${STATE.clientId}`,
  "-H", "Activation-Version: 1",
  "-H", "User-Agent: Xiaozhi/1.6.0 (ESP32-P4)",
  "--data-binary", `@${bodyFile}`
], { encoding: "utf8" });

const ota = JSON.parse(otaRaw);
if (ota.activation?.code) {
  console.log("STILL PENDING ACTIVATION:", ota.activation.code);
} else {
  console.log("[1] DEVICE IS BOUND & ACTIVE! Token received.");
}

const wsUrl = new URL(ota.websocket.url);
const token = ota.websocket.token;

function wsEncodeMasked(text) {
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

const opusFrames = [];
const t0 = Date.now();
const wsKey = crypto.randomBytes(16).toString("base64");
const reqText =
  `GET ${wsUrl.pathname}${wsUrl.search} HTTP/1.1\r\n` +
  `Host: ${wsUrl.host}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n` +
  `Sec-WebSocket-Key: ${wsKey}\r\nSec-WebSocket-Version: 13\r\n` +
  `Protocol-Version: 1\r\nDevice-Id: ${STATE.mac}\r\nClient-Id: ${STATE.clientId}\r\n` +
  `Authorization: Bearer ${token}\r\n\r\n`;

let sentAt = 0;
await new Promise((resolve) => {
  const sock = tls.connect(Number(wsUrl.port || 443), wsUrl.hostname, { servername: wsUrl.hostname });
  let upgraded = false, raw = Buffer.alloc(0), done = false;
  const finish = (m) => { if (!done) { done = true; console.log("\nDONE:", m); sock.destroy(); resolve(); } };
  const timer = setTimeout(() => finish("timeout 20s"), 20000);

  sock.on("secureConnect", () => sock.write(reqText));
  sock.on("data", (chunk) => {
    raw = Buffer.concat([raw, chunk]);
    if (!upgraded) {
      const idx = raw.indexOf("\r\n\r\n");
      if (idx === -1) return;
      const head = raw.subarray(0, idx).toString("utf8");
      if (!head.startsWith("HTTP/1.1 101")) { clearTimeout(timer); return finish("upgrade failed: " + head.slice(0, 120)); }
      upgraded = true;
      raw = raw.subarray(idx + 4);
      sock.write(wsEncodeMasked(JSON.stringify({
        type: "hello", version: 1, transport: "websocket",
        audio_params: { format: "opus", sample_rate: 16000, channels: 1, frame_duration: 60 }
      })));
    }
    if (upgraded && raw.length > 0) {
      const { msgs, rest } = wsDecodeFrames(raw);
      raw = rest;
      for (const m of msgs) {
        if (m.opcode === 0x01) {
          const text = m.data.toString("utf8");
          const elapsed = ((Date.now() - t0) / 1000).toFixed(2);
          console.log(`[${elapsed}s] <- JSON:`, text);
          try {
            const j = JSON.parse(text);
            if (j.type === "hello") {
              sentAt = Date.now();
              const msg = { session_id: j.session_id, type: "listen", state: "detect", text: WAKE };
              console.log("-> SEND:", JSON.stringify(msg));
              sock.write(wsEncodeMasked(JSON.stringify(msg)));
            } else if (j.type === "tts" && j.state === "stop") {
              const rtt = sentAt ? ((Date.now() - sentAt) / 1000).toFixed(2) : "?";
              console.log(`\nREPLY_TIME_AFTER_WAKE: ${rtt}s`);
              clearTimeout(timer);
              setTimeout(() => finish("complete TTS received!"), 300);
            }
          } catch {}
        } else if (m.opcode === 0x02) {
          opusFrames.push(m.data);
        } else if (m.opcode === 0x08) {
          clearTimeout(timer);
          finish("closed by server");
        }
      }
    }
  });
  sock.on("error", (e) => { clearTimeout(timer); finish("TLS err: " + e.message); });
  sock.on("close", () => { clearTimeout(timer); finish("socket closed"); });
});

const outFrames = path.join(DIR, "xiaozhi_reply.opusframes");
if (opusFrames.length > 0) {
  const parts = [];
  for (const f of opusFrames) { const l = Buffer.alloc(4); l.writeUInt32LE(f.length, 0); parts.push(l, f); }
  fs.writeFileSync(outFrames, Buffer.concat(parts));
  console.log(`Captured ${opusFrames.length} Opus frames (${Buffer.concat(opusFrames).length} bytes)`);
} else {
  console.log("Captured 0 Opus frames.");
}
