// Fails if the feeling table of the demo page differs from the one in leo_face.cc.
// Run: node tools/face_demo/check.js
const fs = require('fs');
const path = require('path');

function rows(file) {
  const text = fs.readFileSync(file, 'utf8');
  const part = text.split('// FACE TABLE BEGIN')[1].split('// FACE TABLE END')[0];
  return part.split('\n').map(l => l.trim()).filter(Boolean)
    .map(l => l.replace(/[\s{}\[\]]/g, '').replace(/'/g, '"').replace(/,$/, ''));
}

const firmware = rows(path.join(__dirname, '../../firmware/head_leo/main/boards/guition/jc4880p443c-leo/leo_face.cc'));
const demo = rows(path.join(__dirname, 'index.html'));
let bad = 0;
for (let i = 0; i < Math.max(firmware.length, demo.length); i++) {
  if (firmware[i] !== demo[i]) {
    console.log('row ' + (i + 1) + ' differs:\n  leo_face.cc: ' + firmware[i] + '\n  index.html:  ' + demo[i]);
    bad++;
  }
}
console.log(bad ? bad + ' row(s) differ' : 'OK: ' + firmware.length + ' feelings are the same');
process.exit(bad ? 1 : 0);
