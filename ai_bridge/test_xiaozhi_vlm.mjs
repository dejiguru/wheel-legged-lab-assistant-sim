import tls from "node:tls";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const DIR = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const STATE = JSON.parse(fs.readFileSync(path.join(DIR, "virtual_device.json"), "utf8"));

const bodyFile = path.join(DIR, "_ota_req.json");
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

const wsKey = crypto.randomBytes(16).toString("base64");
const reqText =
  `GET ${wsUrl.pathname}${wsUrl.search} HTTP/1.1\r\n` +
  `Host: ${wsUrl.host}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n` +
  `Sec-WebSocket-Key: ${wsKey}\r\nSec-WebSocket-Version: 13\r\n` +
  `Protocol-Version: 1\r\nDevice-Id: ${STATE.mac}\r\nClient-Id: ${STATE.clientId}\r\n` +
  `Authorization: Bearer ${token}\r\n\r\n`;

let visionCfg = null;
let vlmDone = null;

await new Promise((resolve) => {
  const sock = tls.connect(Number(wsUrl.port || 443), wsUrl.hostname, { servername: wsUrl.hostname });
  let upgraded = false, raw = Buffer.alloc(0), done = false;
  const finish = (m) => { if (!done) { done = true; console.log("WS DONE:", m); sock.destroy(); resolve(); } };
  const timer = setTimeout(() => finish("timeout 30s"), 30000);

  sock.on("secureConnect", () => sock.write(reqText));
  sock.on("data", (chunk) => {
    raw = Buffer.concat([raw, chunk]);
    if (!upgraded) {
      const idx = raw.indexOf("\r\n\r\n");
      if (idx === -1) return;
      upgraded = true;
      raw = raw.subarray(idx + 4);
      sock.write(wsEncodeMasked(JSON.stringify({
        type: "hello",
        version: 1,
        features: { mcp: true },
        transport: "websocket",
        audio_params: { format: "opus", sample_rate: 16000, channels: 1, frame_duration: 60 }
      })));
    }
    if (upgraded && raw.length > 0) {
      const { msgs, rest } = wsDecodeFrames(raw);
      raw = rest;
      for (const m of msgs) {
        if (m.opcode === 0x01) {
          const text = m.data.toString("utf8");
          console.log("<- JSON:", text);
          try {
            const j = JSON.parse(text);
            if (j.type === "mcp" && j.payload?.method === "initialize") {
              visionCfg = j.payload?.params?.capabilities?.vision || null;
              // Reply to MCP initialize so session stays live
              sock.write(wsEncodeMasked(JSON.stringify({
                session_id: j.session_id,
                type: "mcp",
                payload: { jsonrpc: "2.0", id: j.payload.id, result: { protocolVersion: "2024-11-05", capabilities: { tools: {} }, serverInfo: { name: "Ella-P4-Test", version: "1.0.0" } } }
              })));
              if (visionCfg?.url && !vlmDone) {
                vlmDone = true;
                const jpgPath = "C:\\Users\\Admin\\.gemini\\antigravity\\brain\\54757177-a505-4443-b317-c9c57b85731d\\scratch\\robot_front.jpg";
                console.log("\n=== TESTING LIVE XIAOZHI VLM (JPEG, WS OPEN) ===");
                const vUrl = visionCfg.url.replace(/^http:\/\//, "https://");
                console.log("URL:", vUrl);
                const imgResp = execFileSync("curl.exe", [
                  "-s", "-m", "30", "-X", "POST", vUrl,
                  "-H", `Authorization: Bearer ${visionCfg.token}`,
                  "-H", `Device-Id: ${STATE.mac}`,
                  "-H", `Client-Id: ${STATE.clientId}`,
                  "-F", "question=Describe what you see in this image in one short English sentence.",
                  "-F", `file=@${jpgPath};type=image/jpeg`
                ], { encoding: "utf8" });
                console.log("\nVLM RESPONSE:\n", imgResp);
                clearTimeout(timer);
                finish("VLM TEST COMPLETE!");
              }
            }
          } catch {}
        }
      }
    }
  });
  sock.on("error", (e) => { clearTimeout(timer); finish("TLS err: " + e.message); });
  sock.on("close", () => { clearTimeout(timer); finish("closed"); });
});
