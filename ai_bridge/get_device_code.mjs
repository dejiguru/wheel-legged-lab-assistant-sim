import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const DIR = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const STATE = path.join(DIR, "virtual_device.json");

let device;
if (fs.existsSync(STATE)) {
  device = JSON.parse(fs.readFileSync(STATE, "utf8"));
} else {
  const randHex = () => Math.floor(Math.random() * 256).toString(16).padStart(2, "0");
  device = {
    mac: `02:ee:1a:${randHex()}:${randHex()}:${randHex()}`,
    clientId: crypto.randomUUID()
  };
  fs.writeFileSync(STATE, JSON.stringify(device, null, 2));
}

console.log("Virtual Device MAC :", device.mac);
console.log("Virtual Client ID  :", device.clientId);

const res = await fetch("https://api.tenclass.net/xiaozhi/ota/", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "Device-Id": device.mac,
    "Client-Id": device.clientId,
    "Activation-Version": "1",
    "User-Agent": "Xiaozhi/1.6.0 (ESP32-P4)"
  },
  body: JSON.stringify({
    version: 2,
    application: { version: "1.6.0", elf_sha256: "0".repeat(64) },
    board: { type: "esp32-p4-test", name: "Guition-JC4880P443C", mac: device.mac },
    flash_size: 16777216,
    minimum_free_heap_size: 8388608,
    mac_address: device.mac
  }),
  signal: AbortSignal.timeout(40000)
});

console.log("HTTP Status        :", res.status, res.statusText);
const text = await res.text();
console.log("OTA Response       :\n", text);

try {
  const j = JSON.parse(text);
  if (j.activation?.code) {
    console.log("\n========================================");
    console.log("  6-DIGIT DEVICE CODE :", j.activation.code);
    console.log("  Enter at https://xiaozhi.me/console/agents");
    console.log("========================================");
  }
  if (j.websocket?.token) {
    device.wsUrl = j.websocket.url;
    device.token = j.websocket.token;
    fs.writeFileSync(STATE, JSON.stringify(device, null, 2));
  }
} catch {}
