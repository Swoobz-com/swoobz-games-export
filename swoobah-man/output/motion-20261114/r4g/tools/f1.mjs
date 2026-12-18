/* F1: xlplay.js new vs before differ in comments only. Own lexer (written here, not the maker's) + hunk-in-comment check. */
import fs from 'node:fs';
import crypto from 'node:crypto';
const NEW = 'C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man/js/xlplay.js';
const OLD = 'C:/Users/Erstr/swoobz-work/m4/r4f/before/js/xlplay.js';
const a = fs.readFileSync(OLD, 'utf8'), b = fs.readFileSync(NEW, 'utf8');
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);

function strip(src) {
  let out = '', i = 0, prev = '', n = src.length, comments = 0;
  const RX_OK = new Set(['', '(', ',', '=', ':', '[', '!', '&', '|', '?', '{', '}', ';', '+', '-', '*', '%', '<', '>', '~', '^']);
  const KW = new Set(['return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void', 'throw', 'case', 'do', 'else']);
  let lastWord = '';
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') { while (i < n && src[i] !== '\n') i++; comments++; continue; }
    if (c === '/' && d === '*') { const e = src.indexOf('*/', i + 2); if (e < 0) throw new Error('unterminated comment'); i = e + 2; out += ' '; comments++; continue; }
    if (c === '"' || c === "'") { let j = i + 1; while (src[j] !== c) { if (src[j] === '\\') j++; if (src[j] === '\n') throw new Error('nl in string at ' + j); j++; } out += src.slice(i, j + 1); i = j + 1; prev = 'S'; lastWord = ''; continue; }
    if (c === '`') { let j = i + 1, depth = 0; while (true) { if (src[j] === '\\') { j += 2; continue; } if (src[j] === '`' && depth === 0) break; if (src[j] === '$' && src[j + 1] === '{') { depth++; j += 2; continue; } if (src[j] === '}' && depth > 0) depth--; j++; } out += src.slice(i, j + 1); i = j + 1; prev = 'S'; lastWord = ''; continue; }
    if (c === '/') {
      const rx = RX_OK.has(prev) || (prev === 'W' && KW.has(lastWord));
      if (rx) { let j = i + 1, cls = false; while (true) { const ch = src[j]; if (ch === '\\') { j += 2; continue; } if (ch === '[') cls = true; else if (ch === ']') cls = false; else if (ch === '/' && !cls) break; else if (ch === '\n') throw new Error('nl in regex at ' + i); j++; } j++; while (/[a-z]/i.test(src[j])) j++; out += src.slice(i, j); i = j; prev = 'S'; lastWord = ''; continue; }
    }
    if (/[A-Za-z_$]/.test(c)) { let j = i; while (/[\w$]/.test(src[j])) j++; lastWord = src.slice(i, j); out += lastWord; i = j; prev = 'W'; continue; }
    if (/[0-9]/.test(c)) { let j = i; while (/[\w.]/.test(src[j])) j++; out += src.slice(i, j); i = j; prev = 'N'; lastWord = ''; continue; }
    if (/\s/.test(c)) { out += c; i++; continue; }
    out += c; i++; if (c === ')' || c === ']') prev = c === ')' ? 'P' : 'B'; else prev = c; lastWord = '';
  }
  return { code: out.replace(/\s+/g, ' ').trim(), comments };
}

console.log('raw bytes old/new', a.length, b.length, 'raw equal', a === b);
const la = a.split('\n'), lb = b.split('\n');
console.log('line count old/new', la.length, lb.length);
const diffl = [];
for (let k = 0; k < Math.max(la.length, lb.length); k++) if (la[k] !== lb[k]) diffl.push(k + 1);
console.log('differing line numbers', JSON.stringify(diffl));
// hunk-in-comment method
const L = 7754;
console.log('old L', JSON.stringify(la[L - 1]));
console.log('new L', JSON.stringify(lb[L - 1]));
let open = -1;
for (let k = L - 1; k >= 1; k--) { if (lb[k - 1].includes('*/')) { console.log('hit a */ above at', k, '(would mean not inside a comment)'); break; } if (/^\s*\/\*/.test(lb[k - 1])) { open = k; break; } }
console.log('block comment opens at line', open, JSON.stringify(lb[open - 1]), '| line before:', JSON.stringify(lb[open - 2]));
const closeIdx = lb[L - 1].indexOf('*/');
console.log('line L: first */ at col', closeIdx, 'of', lb[L - 1].length, 'tail after it', JSON.stringify(lb[L - 1].slice(closeIdx + 2)));
let stray = 0; for (let k = open; k < L; k++) if (lb[k - 1].includes('*/')) stray++;
console.log('*/ between open and L (exclusive)', stray, '| old line L is in the same comment, old */ at col', la[L - 1].indexOf('*/'), 'tail', JSON.stringify(la[L - 1].slice(la[L - 1].indexOf('*/') + 2)));
// lexer
const sa = strip(a), sb = strip(b);
console.log('stripped length old/new', sa.code.length, sb.code.length, 'sha', sha(sa.code), sha(sb.code), 'EQUAL', sa.code === sb.code, 'comments seen', sa.comments, sb.comments);
// controls
const mut = b.replace('PUNCH_K = 7;', 'PUNCH_K = 8;');
console.log('control A: one code char changed -> replaced', mut !== b, 'stripped equal (must be false)', strip(mut).code === sa.code);
const mut2 = b.replace('No game logic reads cn', 'No game logic reads xx');
console.log('control B: comment word changed -> replaced', mut2 !== b, 'stripped equal (must be true)', strip(mut2).code === sa.code);
const mut3 = a.replace('/* r4a IMPACT + CUES', '/* r4a IMPACT + CUES */ var x = 1; /* ');
console.log('control C: code smuggled into a comment boundary -> replaced', mut3 !== a, 'stripped equal (must be false)', strip(mut3).code === sa.code);
