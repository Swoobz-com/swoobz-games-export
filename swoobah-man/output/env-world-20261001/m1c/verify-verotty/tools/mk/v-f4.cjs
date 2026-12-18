/* F4: at the two sites (CAP_WN statement; restartMotion body) the code (comments stripped, whitespace collapsed) is identical v6 vs v7; only comments changed. Must-fail: a one-char code change is caught. */
const fs = require('fs'), path = require('path');
const ENV = path.join(__dirname, '..', '..', '..', '..');
const v6 = fs.readFileSync(path.join(ENV, 'zone1/engine/source-snapshot/envworld.v6-9ddd9ab0.js'), 'utf8'), v7 = fs.readFileSync('C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/js/envworld.js', 'utf8');
const code = (s) => s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\s+/g, ' ').trim();
const site = (s, start, end) => { const i = s.indexOf(start); const j = s.indexOf(end, i); return s.slice(i, j + end.length); };
const A = (s) => code(site(s, 'var CAP_WN', ';')), Bf = (s) => code(site(s, 'restartMotion: function', 'return true;'));
const c6 = site(v6, 'var CAP_WN', '\n'), c7 = site(v7, 'var CAP_WN', '\n');
const out = { capwn: { v6: A(v6), v7: A(v7), equal: A(v6) === A(v7), commentV6: c6.slice(c6.indexOf('/*'), c6.indexOf('/*') + 60), commentV7: c7.slice(c7.indexOf('/*'), c7.indexOf('/*') + 90) },
  restartMotion: { equal: Bf(v6) === Bf(v7), len: Bf(v7).length }, control: { equal: Bf(v6) === Bf(v7.replace('rmW = 1; return true;', 'rmW = 2; return true;')) } };
fs.writeFileSync(path.join(__dirname, '..', '..', 'v-f4.json'), JSON.stringify(out, null, 1)); console.log(JSON.stringify(out));
