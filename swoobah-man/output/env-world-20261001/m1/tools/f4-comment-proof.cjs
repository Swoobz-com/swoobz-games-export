/* F4: the two comment fixes change no code. Strip comments (string- and regex-aware enough for this file) from v6 and from v6 + F4 and compare the remaining text, whitespace-normalised.
 * Also: the control (a one-character code change must make the comparison fail).  node f4-comment-proof.cjs -> ../f4-comment-proof.json */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const M1 = path.join(__dirname, '..');
const v6 = fs.readFileSync(path.join(M1, '..', 'zone1', 'engine', 'source-snapshot', 'envworld.v6-9ddd9ab0.js'), 'utf8');
const f4 = fs.readFileSync(path.join(M1, 'source-snapshot', 'envworld.v6-plus-F4-comments-only.js'), 'utf8');
function strip(src) {
  let out = '', i = 0, n = src.length, prev = '';
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '*') { const e = src.indexOf('*/', i + 2); i = e < 0 ? n : e + 2; out += ' '; continue; }
    if (c === '/' && d === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '"' || c === "'" || c === '`') { let j = i + 1; while (j < n && src[j] !== c) { if (src[j] === '\\') j++; j++; } out += src.slice(i, j + 1); i = j + 1; prev = c; continue; }
    if (c === '/' && /[=(,:;!&|?{}\[]\s*$/.test(out.slice(-3) + ' ') ) { /* regex literal */ let j = i + 1, cls = false; while (j < n && (src[j] !== '/' || cls)) { if (src[j] === '\\') j++; else if (src[j] === '[') cls = true; else if (src[j] === ']') cls = false; j++; } out += src.slice(i, j + 1); i = j + 1; continue; }
    out += c; i++;
  }
  return out.replace(/\s+/g, ' ').trim();
}
const a = strip(v6), b = strip(f4);
const lines = (s) => s.length;
const ctrl = strip(f4.replace('var CAP_ZETA = 0.28', 'var CAP_ZETA = 0.29').replace('CAP_ZETA = 0.28;', 'CAP_ZETA = 0.29;'));
const res = { v6md5: crypto.createHash('md5').update(v6).digest('hex'), v6PlusF4md5: crypto.createHash('md5').update(f4).digest('hex'), strippedLengthV6: lines(a), strippedLengthF4: lines(b),
  codeIdenticalAfterStrippingComments: a === b, rawTextDiffers: v6 !== f4,
  controlOneCharCodeChangeDetected: ctrl !== a, hunks: 'CAP_WN comment moved onto its own line; restartMotion comment rewritten (accurate description of what it resets)' };
res.PASS = res.codeIdenticalAfterStrippingComments && res.rawTextDiffers && res.controlOneCharCodeChangeDetected;
fs.writeFileSync(path.join(M1, 'f4-comment-proof.json'), JSON.stringify(res, null, 1));
console.log(JSON.stringify(res, null, 1));
