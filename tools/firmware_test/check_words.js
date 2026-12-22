// Checks LEO's offline words and hand signs: node tools/firmware_test/check_words.js
const fs = require('fs'), path = require('path');
const HD = path.join(__dirname, '../../firmware/head_leo/main/boards/guition/jc4880p443c-leo/');
const read = f => fs.readFileSync(HD + f, 'utf8');
const words = read('leo_words.cc'), brain = read('leo_brain.cc'), face = read('leo_face.cc');
const list = name => [...words.split(`// ${name} BEGIN`)[1].split(`// ${name} END`)[0].matchAll(/\{"([^"]*)",\s*"([^"]*)"\}/g)].map(m => [m[1], m[2]]);
let bad = 0; const fail = t => { bad++; console.log('WRONG', t); };

const feelings = [...face.split('FACE TABLE BEGIN')[1].split('FACE TABLE END')[0].matchAll(/\{"(\w+)"/g)].map(m => m[1]);
const between = (v, a, b) => v !== '' && Number(v) >= a && Number(v) <= b;
const allowed = {                                   // verb: is the rest right?
  stop: a => a === '', follow: a => a === '', come: a => a === '', look: a => a === '',
  forward: a => between(a, 0.05, 3), back: a => between(a, 0.05, 1), turn: a => between(a, -360, 360),
  act: a => ['sway', 'bounce', 'dance', 'crouch', 'stand', 'get_up'].includes(a), cargo: a => between(a, 0, 400),
  manual: a => ['on', 'off'].includes(a), screen: a => ['eyes', 'chat', 'status', 'camera', 'clock'].includes(a),
  face: a => feelings.includes(a),
};
const code = (brain.split('ToolResult Do(')[1] || '').split('\n}\n')[0] + ((brain.split('void BrainDo(')[1] || '').split('\n}\n')[0]).replace('action == ', 'verb == ');
for (const verb of Object.keys(allowed)) if (!code.includes(`verb == "${verb}"`)) fail(`BrainDo does not know "${verb}"`);
function check(kind, rows) {
  const seen = new Set();
  for (const [said, action] of rows) {
    if (seen.has(said)) fail(`${kind} "${said}" is there twice`); seen.add(said);
    const at = action.indexOf(' '), verb = at < 0 ? action : action.slice(0, at), rest = at < 0 ? '' : action.slice(at + 1);
    if (!allowed[verb] || !allowed[verb](rest)) fail(`${kind} "${said}": unknown action "${action}"`);
    if (kind === 'word' && !/^[a-z]+( [a-z]+)*$/.test(said)) fail(`word "${said}": small letters and single spaces only`);
    if (kind === 'word' && verb !== 'stop' && !said.startsWith('leo ')) fail(`word "${said}" must start with leo`);
    if (kind === 'sign' && !['one', 'two', 'three', 'four', 'five', 'like', 'ok', 'call', 'dislike'].includes(said)) fail(`the model has no sign "${said}"`);
  }
}
const W = list('WORDS'), S = list('SIGNS'); check('word', W); check('sign', S);
if (W.length > 300 || W.length < 1 || S.length < 1) fail('number of lines');
console.log(bad ? `${bad} wrong` : `OK: ${W.length} phrases and ${S.length} hand signs, all with a known action`);
process.exitCode = bad ? 1 : 0;
