/* G5: js/xlplay.js equals the pre-r4f file once comments are stripped. node g5.mjs
 * Method: a small JS lexer that keeps string, template and regex literals intact and removes // and block comments, then collapses
 * whitespace runs to one space. Applied to the saved old file and the current CA file; sha256 of each stripped text.
 * Must-fail controls: (1) the old file with one code character changed (the first "0.012" -> "0.013"); (2) the same old file with only
 * a comment changed (must stay equal, shows the stripper removes comments). */
import fs from 'node:fs';
import crypto from 'node:crypto';
const OLD = 'C:/Users/Erstr/swoobz-work/m4/r4f/before/js/xlplay.js', NEW = 'C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man/js/xlplay.js';
function strip(s) {
  let o = '', i = 0, last = '';   // last significant char, to tell a regex from a division
  const re = (c) => !c || /[(,=:[!&|?{};+\-*%<>~^]/.test(c);
  while (i < s.length) {
    const c = s[i], d = s[i + 1];
    if (c === '/' && d === '/') { while (i < s.length && s[i] !== '\n') i++; continue; }
    if (c === '/' && d === '*') { const e = s.indexOf('*/', i + 2); i = e < 0 ? s.length : e + 2; o += ' '; continue; }
    if (c === '"' || c === "'" || c === '`') { let j = i + 1; while (j < s.length && s[j] !== c) { if (s[j] === '\\') j++; j++; } o += s.slice(i, j + 1); i = j + 1; last = c; continue; }
    if (c === '/' && re(last)) { let j = i + 1, cls = false; while (j < s.length) { const x = s[j]; if (x === '\\') { j += 2; continue; } if (x === '[') cls = true; else if (x === ']') cls = false; else if (x === '/' && !cls) break; else if (x === '\n') break; j++; } j++; while (/[a-z]/i.test(s[j] || '')) j++; o += s.slice(i, j); i = j; last = 'r'; continue; }
    o += c; if (!/\s/.test(c)) last = c; i++;
  }
  return o.replace(/\s+/g, ' ').trim();
}
const h = (t) => crypto.createHash('sha256').update(t).digest('hex').slice(0, 16);
const o = fs.readFileSync(OLD, 'utf8'), n = fs.readFileSync(NEW, 'utf8');
const so = strip(o), sn = strip(n);
console.log('raw bytes old/new', Buffer.byteLength(o), Buffer.byteLength(n), 'raw equal', o === n);
console.log('stripped length old/new', so.length, sn.length, 'sha256/16 old', h(so), 'new', h(sn), 'EQUAL', so === sn);
const codeMut = o.replace('0.012', '0.013'), comMut = o.replace('Write-only: no logic reads cn.', 'comment changed for the control');
console.log('control 1 (one code char changed) equal?', strip(codeMut) === so, '(must be false); replaced', codeMut !== o);
console.log('control 2 (comment only changed) equal?', strip(comMut) === so, '(must be true); replaced', comMut !== o);
