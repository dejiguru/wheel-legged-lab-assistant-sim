// Turns the hardware-free firmware headers into JavaScript, so that the code of the real robot can drive the simulated one.
// It knows only the simple C++ that those headers use. It is not a compiler: Arduino can still find mistakes that this does not.
const fs = require('fs'), path = require('path');
const FW = process.env.LEO_FW || path.join(__dirname, '..', '..', 'firmware', 'base_esp32_balance');
const TYPE = '(?:float|int|bool|void|auto|StanceAnswer|StanceSense|BalanceAnswer|GetupAnswer|TurnControl|LeanFilter)';

function splitTop(s) {                                   // split at commas that are outside every bracket
  const out = []; let depth = 0, cur = '';
  for (const c of s) { if ('([{'.includes(c)) depth++; if (')]}'.includes(c)) depth--; if (c === ',' && !depth) { out.push(cur); cur = ''; } else cur += c; }
  out.push(cur); return out.map(q => q.trim());
}
const names = list => list.trim() ? splitTop(list).map(p => p.match(/(\w+)\s*(?:\[\w*\])?\s*$/)[1]).join(', ') : '';
function declare(list) {                                 // "a[24], b = {1, 2}, c" -> [name, value]
  return splitTop(list).map(d => {
    const m = d.match(/^[*&]?\s*(\w+)\s*((?:\[[^\]]*\])*)\s*(?:=\s*([\s\S]*))?$/); if (!m) throw Error('cannot read: ' + d);
    let v = m[3];
    if (m[2] && (v === undefined || /^\{\s*0?\s*\}$/.test(v))) v = `new Array(${m[2].slice(1, -1)}).fill(0)`;
    else if (m[2]) v = v.replace(/\{/g, '[').replace(/\}/g, ']');
    return [m[1], v];
  });
}
function basic(t) {
  return t.replace(/\/\/.*$/gm, '').replace(/^\s*#.*$/gm, '').replace(/(0x[0-9a-f]+)u\b/gi, '$1').replace(/(?<![\w.])(\d+\.?\d*(?:e[-+]?\d+)?)f\b/gi, '$1').replace(/\bin\b/g, 'in_')
    .replace(/\b(sin|cos|tan|atan2|atan|sqrt|exp|tanh)f\(/g, 'Math.$1(').replace(/\bfabsf\(/g, 'Math.abs(').replace(/\bfminf\(/g, 'Math.min(').replace(/\bfmaxf\(/g, 'Math.max(')
    .replace(/\bcopysignf\(/g, 'copysign(').replace(/\benum \w+ \{([^}]*)\};/g, 'const $1;').replace(/\[\]\(([^)]*)\)\s*\{/g, (m, a) => `(${names(a)}) => {`);
}
// statements inside functions, and constants outside
const VALUE_TYPES = new Set(['StanceAnswer', 'StanceSense', 'BalanceAnswer', 'GetupAnswer', 'TurnControl', 'LeanFilter']);
function locals(t) {
  return t.replace(new RegExp(`(^|[;{(}]|\\n)(\\s*)(?:static\\s+)?(?:constexpr\\s+|const\\s+)?(${TYPE})\\s+(?![\\w]+\\s*\\()([^;]*);`, 'g'), (m, a, sp, ty, list) => a + sp + 'let ' + declare(list).map(([n, v]) => v === undefined ? (VALUE_TYPES.has(ty) ? `${n} = new ${ty}()` : n) : `${n} = ${v}`).join(', ') + ';');
}
const funcs = (t, word) => t.replace(new RegExp(`^([ \\t]*)(?:static\\s+)?(?:inline\\s+)?${TYPE}\\s+(\\w+)\\(([^)]*)\\)\\s*(?:const\\s*)?\\{`, 'gm'), (m, sp, n, a) => `${sp}${word}${n}(${names(a)}) {`);

function classes(t) {
  return t.replace(/^(?:class|struct) (\w+) \{\n([\s\S]*?)^\};$|^struct (\w+) \{(.*)\};$/gm, (m, n1, b1, n2, b2) => {
    const name = n1 || n2, body = (b1 || b2).replace(/^\s*(public|private):/gm, ''), members = new Set();
    // separate the methods from the fields
    let fields = '', methods = '', i = 0; const head = new RegExp(`^[ \\t]*(?:static\\s+)?${TYPE}\\s+(\\w+)\\(([^)]*)\\)\\s*(?:const\\s*)?\\{`, 'gm');
    for (let h; (h = head.exec(body));) {
      fields += body.slice(i, h.index); let d = 1, k = head.lastIndex; while (d) { if (body[k] === '{') d++; if (body[k] === '}') d--; k++; }
      members.add(h[1]); methods += `\n  ${h[1]}(${names(h[2])}) {` + locals(body.slice(head.lastIndex, k)); i = head.lastIndex = k;
    }
    fields += body.slice(i); let made = '';
    for (const s of fields.split(';')) {
      const q = s.trim().match(/^(?:static\s+)?(?:constexpr\s+)?(\w+)\s+([\s\S]*)$/); if (!q) continue;
      for (const [f, v] of declare(q[2])) { members.add(f); made += `  ${f} = ${v !== undefined ? v : /^[A-Z]/.test(q[1]) ? `new ${q[1]}()` : 0};\n`; }
    }
    const own = new RegExp(`(?<![.\\w])(${[...members].join('|')})\\b`, 'g');
    methods = methods.replace(/^( {2}\w+\([^)]*\) \{)|(?<![.\w])(\w+)\b/gm, (x, start, w) => start ? start : members.has(w) ? 'this.' + w : x);
    return `class ${name} {\n${made.replace(own, (x, w, at, all) => /(^|\n) {2}$/.test(all.slice(0, at)) ? x : 'this.' + x)}${methods}\n}`;
  });
}
function translate(file) {
  let t = basic(fs.readFileSync(path.join(FW, file), 'utf8').replace(/\r/g, ''));
  t = t.replace(/return \{(y\[0\][^;]*)\};/, (m, a) => { const k = ['slopeDeg', 'cargoGrams', 'trimPercent', 'safeSpeed', 'crouchDeg']; return 'return { ' + splitTop(a).map((v, i) => `${k[i]}: ${v}`).join(', ') + ' };'; });
  t = t.replace(/return \{(side \* 100[^;]*)\};/, (m, a) => { const k = ['motor', 'crouchDeg']; return 'return { ' + splitTop(a).map((v, i) => `${k[i]}: ${v}`).join(', ') + ' };'; });
  t = classes(t);
  const kept = []; t = t.replace(/^class [\s\S]*?^\}$/gm, m => { kept.push(m); return `@@${kept.length - 1}@@`; });
  t = locals(funcs(t, 'function '));
  return t.replace(/@@(\d+)@@/g, (m, i) => kept[+i]);
}
function load() {
  const js = ['nn_weights_2v2_full.h', 'balance_angles.h', 'stance_net.h', 'turn_control.h', 'getup_net.h', 'event_net.h', 'leo_control.h', 'leo_sense.h'].map(translate).join('\n').replace(/\bconstexpr \w+ /g, 'let ');
  const code = 'const copysign = (a, b) => b < 0 ? -Math.abs(a) : Math.abs(a);\n' + js + '\nreturn { LeoControl, LeanFilter, Lasers, stanceSelfTest, balanceNet, balanceNetSelfTest, getupNet, eventNetClassify, legHeight, crouchFor, REST, BALANCING, FALLEN, GETTING_UP, SWAY, BOUNCE, DANCE, BOW, WIGGLE, STARTLE, SLEEPY, NOD, MC_NORMAL, MC_LIFTED, MC_STUCK, MC_SLIPPING, MC_PUSHED, EV_NONE, EV_BALANCING, EV_FALLEN, EV_UP, EV_GETUP_FAILED, EV_STALL, EV_LIFTED, EV_DONE };';
  if (process.env.SHOW) fs.writeFileSync(process.env.SHOW, code);
  return new Function(code)();
}
module.exports = { load };
