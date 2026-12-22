const BASE = "https://ella-voice-server.onrender.com";
const WS_URL = "wss://ella-voice-server.onrender.com";

async function main() {
  console.log("1) HTTP probe ->", BASE);
  try {
    const res = await fetch(BASE, { signal: AbortSignal.timeout(25000) });
    console.log("HTTP_STATUS:", res.status, res.statusText);
    const body = await res.text();
    console.log("HTTP_BODY_PREVIEW:", body.slice(0, 180).replace(/\s+/g, " "));
  } catch (e) {
    console.log("HTTP_ERR:", e.message);
  }

  console.log("\n2) Xiaozhi-style WS handshake probe ->", WS_URL);
  await new Promise((resolve) => {
    let done = false;
    const finish = (msg) => {
      if (!done) {
        done = true;
        console.log("DONE:", msg);
        try { ws.close(); } catch {}
        resolve();
      }
    };
    const ws = new WebSocket(WS_URL);
    const timer = setTimeout(() => finish("timeout after 8s (no xiaozhi hello reply)"), 8000);

    ws.addEventListener("open", () => {
      console.log("WS_OPEN: connected!");
      const hello = {
        type: "hello",
        version: 1,
        transport: "websocket",
        audio_params: { format: "opus", sample_rate: 16000, channels: 1, frame_duration: 60 }
      };
      console.log("WS_SEND:", JSON.stringify(hello));
      ws.send(JSON.stringify(hello));
    });

    ws.addEventListener("message", (ev) => {
      if (typeof ev.data === "string") {
        console.log("WS_RECV_TEXT:", ev.data.slice(0, 300));
        try {
          const j = JSON.parse(ev.data);
          if (j.type === "hello") {
            clearTimeout(timer);
            finish("GOT XIAOZHI HELLO!");
          }
        } catch {}
      } else {
        console.log("WS_RECV_BIN: bytes=", ev.data.byteLength ?? ev.data.size);
      }
    });

    ws.addEventListener("error", (ev) => {
      clearTimeout(timer);
      finish("WS_ERROR: " + (ev.message || "connection error"));
    });

    ws.addEventListener("close", (ev) => {
      clearTimeout(timer);
      finish(`WS_CLOSED code=${ev.code} reason=${ev.reason || "(none)"}`);
    });
  });
}

main();
