import fs from "node:fs";
import { textToPcm16k, askXiaozhiViaOpus } from "./xiaozhi_opus_client.mjs";

const q = process.argv[2] || "What is your name and how can you help me in the lab?";
console.log("QUESTION:", q);
const pcm = textToPcm16k(q);
console.log("PCM16k bytes:", pcm.length, `(~${(pcm.length / 32000).toFixed(2)}s audio)`);
const res = await askXiaozhiViaOpus(pcm);
console.log("STT:", res.sttText);
console.log("EMOTION:", res.emotion);
console.log("REPLY:", res.reply);
console.log("SENT_OPUS_FRAMES:", res.sentOpusFrames);
console.log("RECV_OPUS_FRAMES:", res.recvOpusFrames);
console.log("ELAPSED_MS:", res.elapsedMs);
if (res.wavBase64) {
  const out = "C:\\Users\\Admin\\Downloads\\xiaozhi_opus_reply.wav";
  fs.writeFileSync(out, Buffer.from(res.wavBase64, "base64"));
  console.log("SAVED_WAV:", out, fs.statSync(out).size, "bytes");
}
