// Films the 3D simulation scene by scene, adds titles, captions and the voice, and writes an MP4. No other program is needed.
const FPS = 30, VW = 1280, VH = 720, SR = 44100, INK = '#16323f', BLUE = '#1f6fa8', DG = Math.PI / 180;
const film = document.createElement('canvas'); film.width = VW; film.height = VH; const g2 = film.getContext('2d', { alpha: false });
Object.assign(film.style, { position: 'fixed', inset: 0, width: '100%', zIndex: 9 }); document.body.append(film);
document.querySelectorAll('.panel,#panel').forEach(e => e.style.display = 'none');
Object.assign(cv.style, { width: VW / Math.min(devicePixelRatio || 1, 2) + 'px', height: VH / Math.min(devicePixelRatio || 1, 2) + 'px' });
const font = (s, w = 400) => g2.font = `${w} ${s}px "Segoe UI", sans-serif`, ease = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, mix = (a, b, x) => a + (b - a) * ease(x);
function box(x, y, w, h, c = 'rgba(248,250,251,.93)', r = 14) { g2.fillStyle = c; g2.beginPath(); g2.roundRect(x, y, w, h, r); g2.fill(); }
function wrap(s, w) { const out = []; let l = ''; for (const k of s.split(' ')) { if (l && g2.measureText(l + ' ' + k).width > w) { out.push(l); l = k; } else l = l ? l + ' ' + k : k; } return out.concat(l); }
// small live readings in the corner
function note(...rows) { font(23, 600); rows.forEach(([a, b], i) => { box(944, 28 + i * 46, 308, 40, 'rgba(248,250,251,.88)', 9); g2.fillStyle = '#4b606c'; g2.fillText(a, 960, 56 + i * 46); g2.fillStyle = BLUE; g2.textAlign = 'right'; g2.fillText(b, 1236, 56 + i * 46); g2.textAlign = 'left'; }); }
function tag(s) { font(30, 700); const w = g2.measureText(s).width; box(36, 66, w + 40, 52, '#c4571c', 10); g2.fillStyle = '#fff'; g2.fillText(s, 56, 102); }
function credit(t) { const [a, z] = SCRIPT.credit.split(' by '); g2.globalAlpha = ease(t / .6); box(36, 66, 330, 104); g2.fillStyle = INK; font(26, 600); g2.fillText(a, 58, 106); g2.fillStyle = BLUE; font(32, 700); g2.fillText('by ' + z, 58, 148); g2.globalAlpha = 1; }
const over = (ground, yaw0, d, name) => ({ min: 6, start() { fresh(ground); sim.asked = .3; go(.9); }, every(t) { cam(yaw0 - t * .03, .1, d); }, draw() { note([name, Math.abs(sim.v).toFixed(2) + ' m/s']); } });
const deg = v => { const s = v.toFixed(0); return (s === '-0' ? '0' : s) + '\u00b0'; };
let trace = [];
function fresh(ground, o = {}) { setGround(ground); $('crouch').value = 36; $('cargo').checked = !!o.cargo; $('skids').checked = true; $('smart').checked = o.smart !== false; $('level').checked = true; $('sway').checked = false; $('xray').checked = !!o.xray; $('fix').checked = true; stand(); go(o.warm || 1.5); camX = sim.x * 1000; camY = sim.y * 1000; trace = []; }
const go = s => { for (let i = 0; i < s * 500; i++) sim.step(); };
const cam = (y, e, d) => { yaw = y; el = e; dist = d; };
// Each scene: start(), every(t, once) before each picture, draw(t, length). once(second, what) happens one time.
const S = {
  intro: { start() { fresh('flat'); }, every(t) { cam(1.15 - t * .06, mix(.1, .2, t / 9), mix(700, 1080, t / 8)); }, draw(t) { if (t > 1.2) credit(t - 1.2); } },
  balance: { min: 17.5, start() { fresh('flat'); }, every(t, once) { cam(1.35, .1, 980); once(11.8, () => sim.shove(.3)); once(14.3, () => sim.shove(-.45)); },
    draw(t) { if ((t > 11.8 && t < 12.8) || (t > 14.3 && t < 15.3)) tag('Push'); } },
  ramps: { min: 11, start() { fresh('ramp5'); sim.asked = .3; go(.8); }, every(t, once) { cam(1.3, .12, 1050); once(5, () => { fresh('ramp10'); sim.asked = .3; go(.8); }); }, draw(t) { note(['Real slope', deg(sim.floor.slope(sim.p1, sim.y, sim.turn) / DG)], ['Speed', Math.abs(sim.v).toFixed(2) + ' m/s']); } },
  cables: over('cables', 1.0, 980, 'Cables, 5 mm'), step: over('step', 1.0, 980, 'Step, 10 mm'), rough: over('rough', .9, 980, 'Rough'),
  slope: { min: 18, start() { fresh('ramp15', { cargo: true }); }, every(t, once) { cam(1.3, .13, 1000); once(1.2, () => sim.asked = .3); if (sim.x > 3.9) sim.asked = 0; },
    draw(t) { const G = sim.guess; if (G) note(['Real slope', deg(sim.floor.slope(sim.p1, sim.y, sim.turn) / DG)], ['LEO feels', deg(G.slope)], ['Real load', '350 g'], ['LEO feels', Math.round(G.cargo * 35) * 10 + ' g'], ['Speed', Math.abs(sim.v).toFixed(2) + ' m/s']); } },
  oneside: { min: 7.5, start() { fresh('oneside'); sim.asked = .25; go(1.6); }, every(t) { cam(.12, .1, 1080); }, draw() { note(['Body side tilt', deg(sim.roll / DG)]); } },
  waves: { min: 7, start() { fresh('waves'); sim.asked = .3; go(1); }, every(t) { cam(.15, .1, 1080); }, draw() { note(['Body side tilt', deg(sim.roll / DG)]); } },
  across: { min: 8, start() { fresh('ramp15'); sim.asked = .3; go(3.6); sim.asked = 0; go(.6); }, every(t, once) { cam(1.45, .1, 1000); once(.5, () => sim.turnBy = Math.PI / 2); }, draw() { note(['Body side tilt', deg(sim.roll / DG)]); } },
  turn: { min: 13, start() { fresh('flat'); sim.asked = .3; go(.8); }, every(t, once) { cam(.45, .3, 1150); once(.3, () => sim.turnAsked = 1.3); once(2.2, () => sim.turnAsked = -1.3); once(5.2, () => { sim.turnAsked = sim.asked = 0; }); once(7.2, () => sim.turnBy = Math.PI * 2); },
    draw(t) { if (t > .3 && t < 2.2) tag('Left'); else if (t > 2.2 && t < 5.2) tag('Right'); else if (t > 7.2 && t < 10.8) tag('Turn around'); } },
  crouch: { min: 7.5, start() { fresh('flat', { smart: false }); }, every(t, once) { cam(.8, .1, 950); once(.4, () => sim.crouchGoal = 66); once(3.6, () => sim.crouchGoal = 36); }, draw() {} },
  dance: { min: 7, start() { fresh('flat'); sim.sway = true; }, every(t) { cam(.1 + .25 * Math.sin(t * .6), .1, 900); }, draw() {} },
  noskid: { min: 10.5, start() { fresh('flat'); sim.skids = false; sim.setBody(); }, every(t, once) { cam(1.25, .13, 1100); once(1.5, () => sim.shove(1.7)); once(5, () => sim.standUp()); },
    draw(t) { if (t > 1.5 && t < 2.5) tag('Hard push'); else if (t > 3) tag('Without skids'); } },
  skid: { min: 14, start() { fresh('flat'); }, every(t, once) { cam(1.25, .13, 1100); once(2.5, () => sim.shove(1.7)); once(6.5, () => sim.standUp()); },
    draw(t) { if (t > 2.5 && t < 3.5) tag('Hard push'); else tag('With skids'); } },
  end: { min: 10, start() { fresh('flat'); sim.sway = true; }, every(t) { cam(.5 - t * .04, .12, mix(1120, 1000, t / 7)); }, draw(t, n) { credit(t - .3); g2.globalAlpha = ease((t - n + .8) / .8); g2.fillStyle = '#0f1c23'; g2.fillRect(0, 0, VW, VH); g2.globalAlpha = 1; } },
};
// captions: the narration in short pieces, timed by their length
function pieces(say) { const out = []; for (const s of say.replace('ESP 32', 'ESP32').replace(/\bLeo\b/g, 'LEO').match(/[^.!?]+[.!?]/g)) { const w = s.trim().split(' '); const n = Math.ceil(s.length / 62); for (let i = 0; i < n; i++) out.push(w.slice(Math.round(i * w.length / n), Math.round((i + 1) * w.length / n)).join(' ')); } return out; }
function caption(c, t) { const u = (t - .35) / c.voice; if (u < 0 || u > 1.03) return; const P = c.pieces, all = P.reduce((n, p) => n + p.length + 6, 0); let a = 0, k = 0; for (; k < P.length - 1; k++) { a += P[k].length + 6; if (u < a / all) break; } font(26, 600); const w = g2.measureText(P[k]).width; box(VW / 2 - w / 2 - 22, 632, w + 44, 54, 'rgba(15,28,35,.86)', 10); g2.fillStyle = '#fff'; g2.textAlign = 'center'; g2.fillText(P[k], VW / 2, 669); g2.textAlign = 'left'; }

let SCRIPT, scenes, status = 'loading';
async function load() {
  SCRIPT = await (await fetch('script.json')).json(); const ac = new OfflineAudioContext(1, 1, SR); let at = 0; scenes = [];
  for (const s of SCRIPT.scenes) { const a = await ac.decodeAudioData(await (await fetch(`voice/${s.id}.wav`)).arrayBuffer()), n = Math.ceil(Math.max(a.duration + .9, S[s.id].min || 0) * FPS); scenes.push({ ...s, ...S[s.id], audio: a, voice: a.duration, frames: n, at, pieces: pieces(s.say) }); at += n; }
  scenes.total = at; status = 'ready';
}
function begin(c) { c.start(); c.done = {}; }
function picture(c, i) {               // one picture: move the physics on, then draw everything
  const t = i / FPS, once = (at, what) => { if (t >= at && !c.done[at]) { c.done[at] = true; what(); } }; c.every(t, once);
  const n = Math.round((i + 1) * 500 / FPS) - Math.round(i * 500 / FPS); for (let k = 0; k < n; k++) sim.step();
  draw(); g2.drawImage(cv, 0, 0, VW, VH); c.draw(t, c.frames / FPS); if (c.id !== 'end') { font(20, 600); g2.fillStyle = 'rgba(22,50,63,.65)'; g2.fillText(SCRIPT.name + '  |  simulation', 36, 48); } caption(c, t);
}
async function shot(id, t, name = '/shot') { const c = scenes.find(s => s.id === id); begin(c); for (let i = 0; i <= t * FPS; i++) picture(c, i); await fetch(name, { method: 'POST', body: await new Promise(r => film.toBlob(r, 'image/jpeg', .9)) }); return [c.id, sim.fallen, sim.x.toFixed(2)]; }

async function render() {
  status = 'sound'; const len = scenes.total / FPS, ac = new OfflineAudioContext(1, Math.ceil(len * SR), SR);
  for (const c of scenes) { const b = ac.createBufferSource(); b.buffer = c.audio; b.connect(ac.destination); b.start(c.at / FPS + .35); }
  const pcm = (await ac.startRendering()).getChannelData(0), A = { list: [] }, Vd = { list: [] }, fail = e => { status = 'ERROR ' + e; throw e; };
  const keep = T => (ch, m) => { const d = new Uint8Array(ch.byteLength); ch.copyTo(d); T.list.push({ d, ts: ch.timestamp, key: ch.type === 'key' }); if (m && m.decoderConfig && m.decoderConfig.description) T.desc = new Uint8Array(m.decoderConfig.description.buffer || m.decoderConfig.description, m.decoderConfig.description.byteOffset || 0, m.decoderConfig.description.byteLength).slice(); };
  const ae = new AudioEncoder({ output: keep(A), error: fail }); ae.configure({ codec: 'mp4a.40.2', sampleRate: SR, numberOfChannels: 1, bitrate: 96000 });
  for (let i = 0; i < pcm.length; i += 4096) { const n = Math.min(4096, pcm.length - i); ae.encode(new AudioData({ format: 'f32-planar', sampleRate: SR, numberOfFrames: n, numberOfChannels: 1, timestamp: Math.round(i * 1e6 / SR), data: pcm.slice(i, i + n) })); } await ae.flush(); ae.close();
  const ve = new VideoEncoder({ output: keep(Vd), error: fail }); ve.configure({ codec: 'avc1.64001f', width: VW, height: VH, bitrate: 2200000, framerate: FPS, latencyMode: 'realtime', avc: { format: 'avc' } });
  let f = 0; const pause = () => new Promise(r => { const m = new MessageChannel(); m.port1.onmessage = r; m.port2.postMessage(0); });
  for (const c of scenes) { begin(c); for (let i = 0; i < c.frames; i++, f++) { picture(c, i); const v = new VideoFrame(film, { timestamp: Math.round(f * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); ve.encode(v, { keyFrame: f % 60 === 0 || i === 0 }); v.close(); status = `picture ${f + 1} of ${scenes.total}`; do await pause(); while (ve.encodeQueueSize > 4); } c.fell = sim.fallen; }
  await ve.flush(); ve.close(); status = 'saving'; const file = mp4(Vd, A); await fetch('/save', { method: 'POST', body: file });
  status = `DONE ${(file.size / 1e6).toFixed(1)} MB, ${len.toFixed(0)} s, ${Vd.list.length} pictures of ${scenes.total}, sound pieces ${A.list.length}, in order ${Vd.list.every((s, i, L) => !i || s.ts > L[i - 1].ts)}, still down at the end: ${scenes.filter(c => c.fell).map(c => c.id)}`;
}
// a small MP4 writer
function mp4(V, A) {
  const u32 = (...a) => a.flatMap(v => [v >>> 24 & 255, v >>> 16 & 255, v >>> 8 & 255, v & 255]), u16 = (...a) => a.flatMap(v => [v >> 8 & 255, v & 255]), str = s => [...s].map(c => c.charCodeAt(0)), Z = n => Array(n).fill(0);
  const atom = (k, ...p) => { let n = 8; for (const x of p) n += x.length; const o = new Uint8Array(n); o.set(u32(n)); o.set(str(k), 4); let q = 8; for (const x of p) { o.set(x, q); q += x.length; } return o; }, full = (k, fl, ...p) => atom(k, u32(fl), ...p);
  const head = atom('ftyp', str('isom'), u32(512), str('isomiso2avc1mp41')), all = [...V.list.map(s => ({ ...s, T: V })), ...A.list.map(s => ({ ...s, T: A }))].sort((a, b) => a.ts - b.ts); V.off = []; A.off = [];
  let pos = head.length + 8; for (const s of all) { s.T.off.push(pos); pos += s.d.length; }
  const M = [65536, 0, 0, 0, 65536, 0, 0, 0, 1073741824], vt = 30000, vd = V.list.length * vt / FPS, ad = A.list.length * 1024, ms = d => Math.round(d * 1000), dur = Math.max(vd / vt, ad / SR);
  const trak = (id, T, ts, d, vol, wh, hd, name, mh, entry, delta, sync) => atom('trak', full('tkhd', 3, u32(0, 0, id, 0, ms(d / ts)), Z(8), u16(0, 0, vol, 0), u32(...M), u32(wh[0] * 65536, wh[1] * 65536)),
    atom('mdia', full('mdhd', 0, u32(0, 0, ts, d), u16(0x55c4, 0)), full('hdlr', 0, u32(0), str(hd), Z(12), str(name), [0]), atom('minf', mh, atom('dinf', full('dref', 0, u32(1), full('url ', 1))),
      atom('stbl', full('stsd', 0, u32(1), entry), full('stts', 0, u32(1, T.list.length, delta)), ...(sync ? [full('stss', 0, u32(sync.length, ...sync))] : []), full('stsc', 0, u32(1, 1, 1, 1)), full('stsz', 0, u32(0, T.list.length), u32(...T.list.map(s => s.d.length))), full('stco', 0, u32(T.off.length), u32(...T.off))))));
  const avc = atom('avc1', Z(6), u16(1), Z(16), u16(VW, VH), u32(0x480000, 0x480000, 0), u16(1), Z(32), u16(24, 65535), atom('avcC', V.desc));
  const D = A.desc, es = [3, 23 + D.length, 0, 2, 0, 4, 15 + D.length, 0x40, 0x15, 0, 0, 0, ...u32(96000, 96000), 5, D.length, ...D, 6, 1, 2]; es[1] = es.length - 2; es[6] = 13 + 2 + D.length;
  const aac = atom('mp4a', Z(6), u16(1), Z(8), u16(1, 16, 0, 0), u32(SR * 65536), full('esds', 0, es)), sync = V.list.map((s, i) => s.key ? i + 1 : 0).filter(Boolean);
  const moov = atom('moov', full('mvhd', 0, u32(0, 0, 1000, ms(dur), 65536), u16(256), Z(10), u32(...M), Z(24), u32(3)), trak(1, V, vt, vd, 0, [VW, VH], 'vide', 'video', full('vmhd', 1, Z(8)), avc, vt / FPS, sync), trak(2, A, SR, ad, 256, [0, 0], 'soun', 'sound', full('smhd', 0, Z(4)), aac, 1024));
  return new Blob([head, new Uint8Array(u32(pos - head.length)), new Uint8Array(str('mdat')), ...all.map(s => s.d), moov], { type: 'video/mp4' });
}
load();
