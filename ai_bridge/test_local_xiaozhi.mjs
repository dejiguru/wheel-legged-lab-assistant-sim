const HTTP = "http://127.0.0.1:8787";
const WS_URL = "ws://127.0.0.1:8787/xiaozhi";

async function run() {
  console.log("=== 1. /health ===");
  const h = await (await fetch(`${HTTP}/health`)).json();
  console.log(JSON.stringify(h));

  console.log("\n=== 2. Virtual Guition ESP32-P4 (xiaozhi-esp32) WS Test ===");
  const received = [];
  await new Promise((resolve, reject) => {
    const ws = new WebSocket(WS_URL);
    const timer = setTimeout(() => { ws.close(); reject(new Error("WS test timeout")); }, 6000);

    ws.addEventListener("open", () => {
      // Step A: Xiaozhi hello handshake
      ws.send(JSON.stringify({
        type: "hello",
        version: 1,
        transport: "websocket",
        audio_params: { format: "opus", sample_rate: 16000, channels: 1, frame_duration: 60 }
      }));
    });

    ws.addEventListener("message", async (ev) => {
      const msg = JSON.parse(ev.data);
      received.push(msg);
      console.log("<- RECV:", JSON.stringify(msg));

      if (msg.type === "hello") {
        // Step B: Simulate speaking + 3 binary Opus audio packets
        ws.send(JSON.stringify({ type: "listen", state: "start", mode: "auto" }));
        ws.send(new Uint8Array(120).fill(0xaa));
        ws.send(new Uint8Array(120).fill(0xbb));
        ws.send(new Uint8Array(120).fill(0xcc));
        ws.send(JSON.stringify({ type: "listen", state: "stop" }));

        // Step C: Simulate wake/STT command -> robot UART action
        ws.send(JSON.stringify({ type: "listen", state: "detect", text: "Hey Ella, crouch down and sway" }));

        // Step D: Push HTTP /api/motor -> WS -> virtual Base ESP32
        await fetch(`${HTTP}/api/motor`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ command: "stand" })
        });

        setTimeout(() => { clearTimeout(timer); ws.close(); resolve(); }, 300);
      }
    });

    ws.addEventListener("error", (e) => { clearTimeout(timer); reject(e); });
  });

  console.log("\n=== 3. Vision / VLM Test (POST /api/vision) ===");
  const fakeJpegB64 = Buffer.from("FAKE_OV02C10_JPEG_FRAME_DATA").toString("base64");
  const v = await (await fetch(`${HTTP}/api/vision`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt: "What lab component is on the desk?", imageBase64: fakeJpegB64 })
  })).json();
  console.log(JSON.stringify(v));

  console.log("\n=== SUMMARY ===");
  const gotHello = received.some((m) => m.type === "hello" && m.session_id);
  const gotOpus = received.some((m) => m.type === "stt" && m.opus_chunks === 3 && m.opus_bytes === 360);
  const gotCrouch = received.some((m) => m.type === "motor" && m.uart === "CROUCH");
  const gotSway = received.some((m) => m.type === "motor" && m.uart === "SWAY");
  const gotStand = received.some((m) => m.type === "motor" && m.uart === "STAND");
  console.log({ gotHello, gotOpus, gotCrouch, gotSway, gotStand, visionOk: Boolean(v.reply) });
}

run().catch((e) => { console.error("TEST_FAILED:", e); process.exit(1); });
