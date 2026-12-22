// LEO's manual control page: plain HTML, CSS and JavaScript, no outside files.
// tools/manual_demo/server.js serves the same text, so it can be tried on a PC.
#pragma once

static const char kManualPage[] = R"LEOPAGE(<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="mobile-web-app-capable" content="yes">
<meta name="theme-color" content="#0b1117">
<title>LEO</title>
<style>
:root{--glass:rgba(9,15,22,.40);--line:rgba(255,255,255,.20);--ink:#f4f8fb;--mint:#7ff2d2;--amber:#ffc24b;--red:#ee3b3b;
  --t:env(safe-area-inset-top,0px);--b:env(safe-area-inset-bottom,0px);--l:env(safe-area-inset-left,0px);--r:env(safe-area-inset-right,0px);
  --k:clamp(48px,12.4vmin,66px)}
*{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
html,body{width:100%;height:100%;overflow:hidden;overscroll-behavior:none;background:#0b1117;color:var(--ink);
  font:600 13px/1.2 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;touch-action:none}
button{font:inherit;color:inherit;border:1px solid var(--line);background:var(--glass);cursor:pointer;touch-action:none;
  backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);text-shadow:0 1px 2px #000}
button:active,button.hit{background:rgba(127,242,210,.35);border-color:var(--mint)}
button:focus-visible{outline:2px solid var(--mint);outline-offset:2px}
[hidden]{display:none!important}
#cam{position:fixed;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none;background:#0b1117}
#shade{position:fixed;inset:0;pointer-events:none;background:linear-gradient(rgba(0,0,0,.42),transparent 20%,transparent 70%,rgba(0,0,0,.38))}
#nopic{position:fixed;left:0;right:0;top:36%;text-align:center;opacity:.7;letter-spacing:.14em;text-transform:uppercase;font-size:11px}

/* top strip */
#strip{position:fixed;top:calc(8px + var(--t));left:calc(10px + var(--l));right:calc(10px + var(--r));display:flex;gap:6px;align-items:center;pointer-events:none}
.chip{display:flex;align-items:baseline;gap:5px;padding:0 10px;height:30px;line-height:30px;border-radius:15px;background:var(--glass);border:1px solid rgba(255,255,255,.10);
  white-space:nowrap;text-shadow:0 1px 2px #000;font-variant-numeric:tabular-nums}
.chip i{font-style:normal;opacity:.62;font-size:10px;letter-spacing:.09em;text-transform:uppercase}
#link::before{content:"";width:8px;height:8px;border-radius:50%;background:var(--red);align-self:center;box-shadow:0 0 6px currentColor}
#link.on::before{background:var(--mint)}
#gap{flex:1}
#full{pointer-events:auto;width:48px;height:48px;margin:-9px 0;border-radius:24px;font-size:20px}

/* warning and mode banner */
#top{position:fixed;top:calc(46px + var(--t));left:0;right:0;display:flex;flex-direction:column;align-items:center;gap:6px;pointer-events:none}
#warn{padding:8px 18px;border-radius:19px;background:rgba(255,194,75,.92);color:#231500;font-size:15px;box-shadow:0 4px 18px rgba(0,0,0,.35)}
#warn.bad{background:rgba(238,59,59,.93);color:#fff}
#auto{display:flex;align-items:center;gap:10px;padding:4px 4px 4px 14px;border-radius:30px;background:var(--glass);border:1px solid var(--mint);pointer-events:auto}
#auto button{height:48px;padding:0 18px;border-radius:24px;background:rgba(127,242,210,.9);color:#06211a;text-shadow:none;border:0}

/* lean indicator */
#horizon{position:fixed;left:50%;top:42%;width:190px;height:60px;margin:-30px 0 0 -95px;pointer-events:none;opacity:.55;filter:drop-shadow(0 1px 2px #000)}

/* joysticks: the zone is where a thumb may land, the ring goes there */
.zone{position:fixed;bottom:0;height:64%;width:37%;touch-action:none}
#zl{left:0}#zr{right:0}
.stick{position:absolute;width:124px;height:124px;margin:-62px 0 0 -62px;border-radius:50%;border:1.5px solid rgba(255,255,255,.34);
  background:radial-gradient(circle,rgba(0,0,0,.02) 40%,rgba(0,0,0,.20));box-shadow:0 0 0 1px rgba(0,0,0,.18);pointer-events:none;transition:border-color .12s,background .12s}
.stick b{position:absolute;left:50%;top:50%;width:52px;height:52px;margin:-26px 0 0 -26px;border-radius:50%;background:rgba(255,255,255,.24);border:1.5px solid rgba(255,255,255,.55)}
.stick span{position:absolute;left:0;right:0;bottom:-19px;text-align:center;font-size:10px;letter-spacing:.14em;text-transform:uppercase;opacity:.72;text-shadow:0 1px 2px #000}
.stick u{position:absolute;width:8px;height:8px;border:solid rgba(255,255,255,.6);border-width:2px 2px 0 0}
.v u:nth-of-type(1){left:58px;top:10px;transform:rotate(-45deg)}.v u:nth-of-type(2){left:58px;bottom:10px;transform:rotate(135deg)}
.h u:nth-of-type(1){top:58px;left:10px;transform:rotate(-135deg)}.h u:nth-of-type(2){top:58px;right:10px;transform:rotate(45deg)}
.held .stick{border-color:var(--mint);background:radial-gradient(circle,rgba(127,242,210,.06) 40%,rgba(127,242,210,.22))}
.held .stick b{background:rgba(127,242,210,.62);border-color:#fff}

/* side tools, STOP and the action deck */
.side{position:fixed;top:calc(50px + var(--t));display:flex;flex-direction:column;gap:7px;z-index:3}
#tools{left:calc(10px + var(--l))}
#tools button{width:88px;height:48px;border-radius:14px}
#stop{position:fixed;right:calc(12px + var(--r));top:calc(52px + var(--t));width:82px;height:82px;border-radius:50%;z-index:4;
  background:rgba(238,59,59,.90);border:3px solid rgba(255,255,255,.75);font-size:18px;font-weight:800;letter-spacing:.08em;box-shadow:0 4px 18px rgba(0,0,0,.4)}
#stop:active,#stop.hit{background:#b81e1e;border-color:#fff}
#deck{position:fixed;left:50%;bottom:calc(8px + var(--b));transform:translateX(-50%);display:grid;grid-template-columns:repeat(3,var(--k));gap:6px;z-index:3}
#deck button{height:max(48px,calc(var(--k)*.82));border-radius:14px;font-size:12px}
#height{grid-column:1/-1;display:flex;align-items:center;gap:8px;height:48px;padding:0 12px;border-radius:14px;background:var(--glass);border:1px solid var(--line)}
#height i{font-style:normal;font-size:10px;letter-spacing:.09em;text-transform:uppercase;opacity:.7}
#height input{flex:1;min-width:0;height:48px;-webkit-appearance:none;appearance:none;background:transparent;touch-action:none}
#height input::-webkit-slider-runnable-track{height:4px;border-radius:2px;background:rgba(255,255,255,.4)}
#height input::-webkit-slider-thumb{-webkit-appearance:none;width:26px;height:26px;margin-top:-11px;border-radius:50%;background:var(--mint);border:2px solid #fff}
#height input::-moz-range-track{height:4px;border-radius:2px;background:rgba(255,255,255,.4)}
#height input::-moz-range-thumb{width:22px;height:22px;border-radius:50%;background:var(--mint);border:2px solid #fff}
body.idle .needs{opacity:.35;pointer-events:none}

#turnme{position:fixed;left:12px;right:12px;top:calc(150px + var(--t));display:none;align-items:center;gap:12px;padding:10px 12px;border-radius:16px;
  background:rgba(9,15,22,.72);border:1px solid var(--line);z-index:5}
#turnme svg{flex:none;animation:tip 2.4s ease-in-out infinite}
#turnme p{flex:1}
#turnme button{width:48px;height:48px;border-radius:24px}
@keyframes tip{0%,30%{transform:rotate(0)}60%,100%{transform:rotate(-90deg)}}
@media (orientation:portrait){
  :root{--k:clamp(64px,19vw,110px)}
  #turnme{display:flex}
  #strip{flex-wrap:wrap}
  #gap{display:none}
  #full{position:fixed;right:10px;top:calc(82px + var(--t));margin:0}
  .side{top:calc(230px + var(--t))}
  #stop{top:calc(226px + var(--t))}
  #top{top:calc(330px + var(--t))}
  .zone{width:50%;height:32%}
  #deck{bottom:calc(32% + 8px)}
  #horizon{top:46%}
}
@media (max-width:700px) and (orientation:landscape){.chip{padding:0 7px}.chip i{display:none}}

/* PIN and questions */
.cover{position:fixed;inset:0;z-index:9;display:flex;align-items:center;justify-content:center;background:rgba(6,10,15,.66);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
.card{display:flex;gap:26px;align-items:center;padding:18px 24px;border-radius:24px;background:rgba(16,25,35,.88);border:1px solid var(--line);max-width:94vw}
.card h1{font-size:30px;letter-spacing:.32em;font-weight:800}
.card p{opacity:.75;margin-top:8px;max-width:210px;font-weight:500;font-size:14px;line-height:1.4}
#dots{display:flex;gap:14px;margin-top:18px}
#dots span{width:16px;height:16px;border-radius:50%;border:2px solid var(--mint)}
#dots span.on{background:var(--mint)}
#msg{min-height:36px;color:var(--amber)!important;opacity:1!important}
#keys{display:grid;grid-template-columns:repeat(3,68px);gap:8px}
#keys button{height:56px;border-radius:16px;font-size:22px}
#ask .card{flex-direction:column;gap:14px;text-align:center}
#ask p{max-width:300px;font-size:16px;opacity:1}
#ask div{display:flex;gap:10px}
#ask button{height:52px;min-width:120px;border-radius:26px}
#ask .yes{background:rgba(238,59,59,.9)}
@media (orientation:portrait){#pin .card{flex-direction:column;text-align:center}#dots{justify-content:center}.card p{margin-left:auto;margin-right:auto}}
</style>
</head>
<body class="idle">
<img id="cam" alt="">
<div id="shade"></div>
<div id="nopic">Waiting for the camera</div>

<svg id="horizon" viewBox="-95 -30 190 60" aria-hidden="true">
  <g stroke="#fff" stroke-width="1.5" fill="none"><path d="M-34 0H-14L-7 6L0 0L7 6L14 0H34"/></g>
  <g id="hline" stroke="#7ff2d2" stroke-width="2"><path d="M-92 0H-46M46 0H92"/></g>
</svg>

<div id="zl" class="zone"><div class="stick v"><u></u><u></u><b></b><span>Drive</span></div></div>
<div id="zr" class="zone"><div class="stick h"><u></u><u></u><b></b><span>Turn</span></div></div>

<div id="strip">
  <div class="chip" id="link"><em id="state" style="font-style:normal">Not connected</em></div>
  <div class="chip"><i>Battery</i><em id="batt" style="font-style:normal">--</em></div>
  <div class="chip"><i>Speed</i><em id="speed" style="font-style:normal">--</em></div>
  <div class="chip"><i>Front</i><em id="front" style="font-style:normal">--</em></div>
  <div id="gap"></div>
  <div class="chip"><em id="rate" style="font-style:normal">-- fps</em><em id="lag" style="font-style:normal;opacity:.7">-- ms</em></div>
  <button id="full" title="Full screen" aria-label="Full screen">&#x26F6;</button>
</div>

<div id="top">
  <div id="warn" role="alert" hidden></div>
  <div id="auto" hidden><span>LEO is on his own</span><button id="take">Take control</button></div>
</div>

<div id="tools" class="side">
  <button id="goauto" class="needs">Auto&#8203;nomous</button>
  <button id="snap">Snapshot</button>
  <button id="motors" class="needs">Motors off</button>
</div>
<button id="stop" aria-label="Stop">STOP</button>

<div id="deck" class="needs">
  <div id="height"><i>Low</i><input id="hgt" type="range" min="36" max="62" value="58" step="1" aria-label="Height"><i>Tall</i></div>
  <button data-b="DANCE">Dance</button><button data-b="SWAY">Sway</button><button data-b="BOUNCE">Bounce</button>
  <button data-b="CROUCH">Crouch</button><button data-b="STAND">Stand</button><button data-b="GETUP">Get up</button>
</div>

<div id="turnme">
  <svg width="30" height="44" viewBox="0 0 30 44" fill="none" stroke="#7ff2d2" stroke-width="2.5"><rect x="3" y="2" width="24" height="40" rx="5"/><path d="M12 37h6"/></svg>
  <p>Turn your phone sideways for the best view. It works like this too.</p>
  <button id="noturn" aria-label="Close">&#x2715;</button>
</div>

<div id="pin" class="cover">
  <div class="card">
    <div>
      <h1>LEO</h1>
      <p>Type the 4 digits on his screen.</p>
      <div id="dots"><span></span><span></span><span></span><span></span></div>
      <p id="msg"></p>
    </div>
    <div id="keys"></div>
  </div>
</div>

<div id="ask" class="cover" hidden>
  <div class="card">
    <p><b>Switch the motors off?</b><br>LEO will fall. Hold him first.</p>
    <div><button id="no">Keep him up</button><button id="yes" class="yes">Motors off</button></div>
  </div>
</div>

<script>
'use strict';
const $ = id => document.getElementById(id);
let ctl = null, pic = null, token = '', picUrl = '', pin = '', typed = '', authed = false, takeNext = false;
let tel = null, telAt = 0, manual = false, enabled = true, lastPicAt = 0, askedAt = 0, frames = 0, blob = null, heightTouched = 0;
try { pin = sessionStorage.getItem('leoPin') || ''; } catch (e) {}

/* ---------- connection ---------- */
function connect() {
  if (ctl) return;
  const s = ctl = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
  s.onopen = () => { telAt = Date.now(); if (pin) sendPin(); };
  s.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (s === ctl) got(m); };
  s.onclose = () => { if (s !== ctl) return; drop(); setTimeout(connect, 1000); };
}
function drop() {
  const old = ctl; ctl = null; authed = false; tel = null; release();
  if (old) old.close();
  if (pic) { pic.onclose = null; pic.close(); pic = null; }
  show();
}
const send = t => { if (ctl && ctl.readyState === 1) ctl.send(t); };
function sendPin() { telAt = Date.now(); send('pin ' + pin + (takeNext ? ' take' : '')); }

function got(m) {
  if (m.t === 'ok') {
    authed = true; takeNext = false; token = m.token; telAt = Date.now();
    picUrl = 'ws://' + location.hostname + ':' + m.picPort + '/pic';
    try { sessionStorage.setItem('leoPin', pin); } catch (e) {}
    $('pin').hidden = true; openPic();
  } else if (m.t === 'bad' || m.t === 'locked' || m.t === 'busy') {
    const wait = m.t === 'busy';
    if (!wait) { pin = ''; typed = ''; takeNext = false; try { sessionStorage.removeItem('leoPin'); } catch (e) {} }
    authed = false; $('pin').hidden = false; dots();
    $('msg').textContent = m.t === 'bad' ? 'Wrong number. ' + m.left + ' tries left.' :
      m.t === 'locked' ? 'Too many tries. Wait ' + m.s + ' s.' : 'Another phone is driving him. Trying again...';
    if (wait) setTimeout(() => { if (!authed && pin) sendPin(); }, 2000);
  } else if (m.t === 'tel') { tel = m; telAt = Date.now(); manual = !!m.manual; show(); }
  else if (m.t === 'pong') { $('lag').textContent = Math.max(1, Math.round(performance.now() - m.at)) + ' ms'; }
}

/* ---------- pictures: ask for one, show it, ask for the next (no queue can build up) ---------- */
function openPic() {
  if (pic) { pic.onclose = null; pic.close(); }
  const p = pic = new WebSocket(picUrl);
  p.binaryType = 'arraybuffer';
  p.onopen = nextPic;
  p.onmessage = e => {
    if (p !== pic) return;
    if (typeof e.data === 'string') { setTimeout(nextPic, 150); return; }
    const head = new Uint8Array(e.data, 0, 1)[0];                     // '<' = a drawn picture from the demo
    const b = new Blob([e.data], { type: head === 60 ? 'image/svg+xml' : 'image/jpeg' });
    const img = $('cam'), old = img.src, url = URL.createObjectURL(b);
    img.onload = () => { blob = b; frames++; lastPicAt = Date.now(); $('nopic').hidden = true; if (old.startsWith('blob:')) URL.revokeObjectURL(old); nextPic(); };
    img.onerror = () => { URL.revokeObjectURL(url); setTimeout(nextPic, 200); };
    img.src = url;
  };
  p.onclose = () => { if (p === pic) { pic = null; setTimeout(() => { if (authed && !pic) openPic(); }, 1000); } };
}
function nextPic() {
  if (!pic || pic.readyState !== 1) return;
  if (document.hidden) { setTimeout(nextPic, 500); return; }          // no pictures to a screen nobody sees
  askedAt = Date.now(); pic.send('n ' + token);
}

/* ---------- what the screen says ---------- */
const STATES = ['Resting', 'Balancing', 'Fallen', 'Getting up'];
function show() {
  const on = authed && tel;
  $('link').classList.toggle('on', !!on && !!tel.alive);
  $('state').textContent = !on ? (ctl && ctl.readyState === 1 ? 'Waiting' : 'Not connected') : !tel.alive ? 'No legs' : STATES[tel.state] || '?';
  const live = on && tel.alive;
  $('batt').textContent = live && tel.batt > 0 ? tel.batt.toFixed(1) + ' V' : '--';
  $('batt').style.color = live && tel.batt > 0 && tel.batt < 10.5 ? 'var(--amber)' : '';
  $('speed').textContent = live ? tel.speed.toFixed(2) + ' m/s' : '--';
  $('front').textContent = !live || tel.front === 0 ? '--' : tel.front >= 2000 ? 'clear' : (tel.front / 1000).toFixed(2) + ' m';
  let w = '', bad = false;
  if (on && !tel.alive) { w = 'No answer from his legs'; bad = true; }
  else if (live) {
    if (tel.state === 2) { w = 'He has fallen. Press Get up'; bad = true; }
    else if (tel.drop) { w = 'Edge ahead'; bad = true; }
    else if (tel.ahead) w = 'Something in front';
    else if (tel.low) w = 'Something low in front';
    else if (!tel.en || tel.state === 0) w = 'Motors off. Hold him upright, press Motors on';
  }
  $('warn').hidden = !w; $('warn').textContent = w; $('warn').classList.toggle('bad', bad);
  $('auto').hidden = !(on && !manual);
  document.body.classList.toggle('idle', !(on && manual));
  if (live) {
    enabled = !!tel.en && tel.state !== 0;               // after a lift or a stall he stays off until ON
    $('motors').textContent = enabled ? 'Motors off' : 'Motors on';
    if (Date.now() - heightTouched > 4000) $('hgt').value = 98 - tel.crouch;
    const roll = Math.max(-30, Math.min(30, tel.roll)), lean = Math.max(-24, Math.min(24, tel.lean * 2));
    $('hline').setAttribute('transform', 'rotate(' + -roll + ') translate(0 ' + lean + ')');
  }
  if (!(on && manual)) release();
}

/* ---------- joysticks, keys and gamepad ---------- */
const sticks = { speed: { zone: $('zl'), axis: 1, v: 0, id: null }, turn: { zone: $('zr'), axis: 0, v: 0, id: null } };
const REACH = 58;
function curve(x) {                                     // dead zone, then gentle near the middle
  const a = Math.abs(x); return a < .12 ? 0 : Math.sign(x) * Math.pow(Math.min(1, (a - .12) / .88), 1.5);
}
function home(s) {
  const z = s.zone.getBoundingClientRect(), k = s.zone.firstElementChild;
  k.style.left = (s.axis ? 138 : z.width - 138) + 'px'; k.style.top = (z.height - (innerWidth > innerHeight ? 92 : 108)) + 'px';
  k.children[2].style.transform = '';
}
function letGo(s) { s.id = null; s.v = 0; s.zone.classList.remove('held'); home(s); }
for (const s of Object.values(sticks)) {
  const z = s.zone, k = z.firstElementChild;
  z.addEventListener('pointerdown', e => {
    if (s.id !== null || !manual || !authed) return;
    e.preventDefault(); s.id = e.pointerId; try { z.setPointerCapture(e.pointerId); } catch (x) {}
    const r = z.getBoundingClientRect();
    s.x = Math.max(70, Math.min(r.width - 70, e.clientX - r.left)); s.y = Math.max(70, Math.min(r.height - 78, e.clientY - r.top));
    s.sx = e.clientX; s.sy = e.clientY; s.v = 0; k.style.left = s.x + 'px'; k.style.top = s.y + 'px'; z.classList.add('held');
  });
  z.addEventListener('pointermove', e => {
    if (e.pointerId !== s.id) return;
    let d = s.axis ? e.clientY - s.sy : e.clientX - s.sx;
    d = Math.max(-REACH, Math.min(REACH, d));
    k.children[2].style.transform = s.axis ? 'translateY(' + d + 'px)' : 'translateX(' + d + 'px)';
    s.v = curve(-d / REACH);                            // up = forward, left = + turn
  });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) z.addEventListener(n, e => { if (e.pointerId === s.id) letGo(s); });
}
const keys = new Set();
const KEYS = { w: 'f', arrowup: 'f', s: 'b', arrowdown: 'b', a: 'l', arrowleft: 'l', d: 'r', arrowright: 'r' };
addEventListener('keydown', e => {
  if (!$('pin').hidden) { if (/^[0-9]$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('del'); return; }
  if (e.key === ' ' || e.key === 'Escape') { e.preventDefault(); stop(); return; }
  const k = KEYS[e.key.toLowerCase()];
  if (k && !e.ctrlKey && !e.metaKey) { e.preventDefault(); if (!e.repeat) keys.add(k); }
});
addEventListener('keyup', e => keys.delete(KEYS[e.key.toLowerCase()]));
let padStop = false, padWait = false;
function pad() {
  const g = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(x => x && x.connected);
  if (!g) return [0, 0];
  const b = g.buttons[1] && g.buttons[1].pressed; if (b && !padStop) stop(); padStop = b;
  const v = [curve(-(g.axes[1] || 0)), curve(-(g.axes[2] || 0))];
  if (padWait) { if (!v[0] && !v[1]) padWait = false; return [0, 0]; }   // after STOP the sticks must come back first
  return v;
}
function release() { keys.clear(); for (const s of Object.values(sticks)) if (s.id !== null || s.v) letGo(s); }
const pick = (a, b) => Math.abs(a) >= Math.abs(b) ? a : b;
function tick() {
  if (!authed || document.hidden) return;
  const p = pad();
  let sp = pick(sticks.speed.v, pick((keys.has('f') ? 1 : 0) - (keys.has('b') ? 1 : 0), p[0]));
  let tu = pick(sticks.turn.v, pick((keys.has('l') ? 1 : 0) - (keys.has('r') ? 1 : 0), p[1]));
  if (!manual) sp = tu = 0;
  send('d ' + sp.toFixed(2) + ' ' + tu.toFixed(2));
}
setInterval(tick, 66);
function zero() { release(); if (authed) send('d 0.00 0.00'); }
addEventListener('blur', zero);
addEventListener('pagehide', zero);
document.addEventListener('visibilitychange', () => { if (document.hidden) zero(); else { telAt = Date.now(); connect(); } });

/* ---------- buttons ---------- */
function stop() { release(); padWait = true; send('b STOP'); $('stop').classList.add('hit'); setTimeout(() => $('stop').classList.remove('hit'), 200); }
$('stop').addEventListener('pointerdown', e => { e.preventDefault(); stop(); });
$('stop').addEventListener('click', e => { if (e.detail === 0) stop(); });
for (const b of document.querySelectorAll('[data-b]')) b.onclick = () => send('b ' + b.dataset.b);
$('take').onclick = () => send('b MANUAL');
$('goauto').onclick = () => { release(); send('b AUTO'); };
$('motors').onclick = () => { if (enabled) { release(); $('ask').hidden = false; } else send('b ON'); };
$('no').onclick = () => $('ask').hidden = true;
$('yes').onclick = () => { $('ask').hidden = true; send('b OFF'); };
let heightSent = 0;
const sendHeight = () => send('b HEIGHT ' + (98 - $('hgt').value));
$('hgt').oninput = () => { heightTouched = Date.now(); if (heightTouched - heightSent > 150) { heightSent = heightTouched; sendHeight(); } };
$('hgt').onchange = () => { heightTouched = Date.now(); sendHeight(); };
$('snap').onclick = () => {
  if (!blob) return;
  const d = new Date(), two = n => String(n).padStart(2, '0'), a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'leo-' + d.getFullYear() + two(d.getMonth() + 1) + two(d.getDate()) + '-' + two(d.getHours()) + two(d.getMinutes()) + two(d.getSeconds()) +
    (blob.type === 'image/jpeg' ? '.jpg' : '.svg');
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  $('snap').textContent = 'Saved'; setTimeout(() => $('snap').textContent = 'Snapshot', 1200);
};
const root = document.documentElement, goFull = root.requestFullscreen || root.webkitRequestFullscreen;
if (!goFull || navigator.standalone) $('full').hidden = true;
$('full').onclick = () => {
  if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  else Promise.resolve(goFull.call(root)).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape')).catch(() => {});
};
$('noturn').onclick = () => $('turnme').remove();

/* ---------- PIN pad ---------- */
function dots() { [...$('dots').children].forEach((d, i) => d.classList.toggle('on', i < typed.length)); }
function press(k) {
  if (k === 'del') typed = typed.slice(0, -1); else if (typed.length < 4) typed += k;
  $('msg').textContent = ''; dots();
  if (typed.length === 4) { pin = typed; typed = ''; takeNext = true; if (ctl && ctl.readyState === 1) sendPin(); else connect(); }
}
for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del']) {
  const b = document.createElement(k ? 'button' : 'span');
  if (k) { b.textContent = k === 'del' ? '\u232B' : k; b.onclick = () => press(k); }
  $('keys').appendChild(b);
}
if (pin) $('pin').hidden = true;

/* ---------- housekeeping ---------- */
for (const n of ['gesturestart', 'dblclick', 'contextmenu', 'selectstart', 'dragstart']) document.addEventListener(n, e => e.preventDefault());
document.addEventListener('touchmove', e => { if (e.target.id !== 'hgt') e.preventDefault(); }, { passive: false });
function place() { release(); for (const s of Object.values(sticks)) home(s); }
addEventListener('resize', place);
place();
setInterval(() => {
  $('rate').textContent = frames + ' fps'; frames = 0;
  if (authed) send('p ' + Math.round(performance.now()));
  if (Date.now() - lastPicAt > 3000) $('nopic').hidden = false;
  if (authed && !document.hidden) {
    if (Date.now() - telAt > 2500) { drop(); setTimeout(connect, 300); }          // the line went quiet: start again
    else if (pic && pic.readyState === 1 && Date.now() - Math.max(askedAt, lastPicAt) > 3000) openPic();
  }
}, 1000);
connect();
</script>
</body>
</html>
)LEOPAGE";
