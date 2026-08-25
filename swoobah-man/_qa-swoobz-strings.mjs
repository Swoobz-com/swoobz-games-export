/* _qa-swoobz-strings.mjs — brand-register scan of the PUBLISHED STRING SURFACE
 * of the headless money engine (js/xlmath.js + js/xlround.js).
 *
 * READ ONLY. Writes nothing except output/swoobzqa/*.json.
 *
 * C1 · typographic-tell scan that SEPARATES comments from string literals.
 *      A hand-rolled tokenizer, because a plain grep cannot tell the two apart
 *      and these files are full of box-drawing comment headers with em-dashes.
 *      Verified there are ZERO regex literals in either file (grep for
 *      replace(/ match( test( exec( split(/ returned nothing), so a bare `/`
 *      is always division or a comment opener - no regex state needed.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.argv[2] || '.');
const FILES = ['js/xlmath.js', 'js/xlround.js'];

const TELLS = [
  ['EM-DASH',        '—'],
  ['EN-DASH',        '–'],
  ['CURLY-SQ-OPEN',  '‘'],
  ['CURLY-SQ-CLOSE', '’'],
  ['CURLY-DQ-OPEN',  '“'],
  ['CURLY-DQ-CLOSE', '”'],
  ['ELLIPSIS',       '…'],
  ['NBSP',           ' '],
  ['MINUS-SIGN',     '−'],
  ['MIDDLE-DOT',     '·'],
  ['BULLET',         '•'],
  ['PRIME',          '′'],
  ['NARROW-NBSP',    ' '],
];

/** Classify every character of a JS source as code | comment | string. */
function classify(src) {
  const cls = new Uint8Array(src.length); // 0 code, 1 comment, 2 string
  const CODE = 0, COMMENT = 1, STRING = 2;
  let i = 0;
  let state = 'code';
  let quote = '';
  while (i < src.length) {
    const c = src[i], d = src[i + 1];
    if (state === 'code') {
      if (c === '/' && d === '/') { state = 'line'; cls[i] = COMMENT; cls[i + 1] = COMMENT; i += 2; continue; }
      if (c === '/' && d === '*') { state = 'block'; cls[i] = COMMENT; cls[i + 1] = COMMENT; i += 2; continue; }
      if (c === '"' || c === "'" || c === '`') { state = 'str'; quote = c; cls[i] = STRING; i++; continue; }
      cls[i] = CODE; i++; continue;
    }
    if (state === 'line') {
      if (c === '\n') { state = 'code'; cls[i] = CODE; i++; continue; }
      cls[i] = COMMENT; i++; continue;
    }
    if (state === 'block') {
      if (c === '*' && d === '/') { cls[i] = COMMENT; cls[i + 1] = COMMENT; state = 'code'; i += 2; continue; }
      cls[i] = COMMENT; i++; continue;
    }
    if (state === 'str') {
      if (c === '\\') { cls[i] = STRING; if (i + 1 < src.length) cls[i + 1] = STRING; i += 2; continue; }
      cls[i] = STRING;
      if (c === quote) { state = 'code'; }
      i++; continue;
    }
  }
  return cls;
}

function lineOf(src, idx) {
  let n = 1;
  for (let i = 0; i < idx; i++) if (src[i] === '\n') n++;
  return n;
}

/** Every string literal, with its line and its raw body. */
function literals(src, cls) {
  const out = [];
  let i = 0;
  while (i < src.length) {
    if (cls[i] === 2) {
      const start = i;
      const q = src[i];
      i++;
      while (i < src.length && cls[i] === 2) {
        if (src[i] === '\\') { i += 2; continue; }
        if (src[i] === q) { i++; break; }
        i++;
      }
      out.push({ line: lineOf(src, start), raw: src.slice(start, i) });
      continue;
    }
    i++;
  }
  return out;
}

const report = { snapshot: {}, perFile: {}, allLiterals: {}, totals: {} };
const totals = {};

for (const rel of FILES) {
  const abs = path.join(ROOT, rel);
  const src = fs.readFileSync(abs, 'utf8');
  const cls = classify(src);
  const lits = literals(src, cls);

  let codeChars = 0, commentChars = 0, stringChars = 0;
  for (let i = 0; i < cls.length; i++) {
    if (cls[i] === 0) codeChars++; else if (cls[i] === 1) commentChars++; else stringChars++;
  }

  const per = { codeChars, commentChars, stringChars, tells: {}, literalCount: lits.length };
  for (const [name, ch] of TELLS) {
    const hits = { comment: [], string: [], code: [] };
    let idx = src.indexOf(ch);
    while (idx !== -1) {
      const bucket = cls[idx] === 1 ? 'comment' : cls[idx] === 2 ? 'string' : 'code';
      hits[bucket].push(lineOf(src, idx));
      idx = src.indexOf(ch, idx + 1);
    }
    per.tells[name] = {
      comment: hits.comment.length,
      string: hits.string.length,
      code: hits.code.length,
      stringLines: hits.string,
      codeLines: hits.code,
    };
    totals[name] = totals[name] || { comment: 0, string: 0, code: 0 };
    totals[name].comment += hits.comment.length;
    totals[name].string += hits.string.length;
    totals[name].code += hits.code.length;
  }
  report.perFile[rel] = per;
  report.allLiterals[rel] = lits;
  report.snapshot[rel] = { bytes: fs.statSync(abs).size, lines: src.split('\n').length };
}
report.totals = totals;

/* ---- print ---- */
console.log('=== C1 · TYPOGRAPHIC TELL SCAN (comments separated from strings) ===\n');
for (const rel of FILES) {
  const p = report.perFile[rel];
  console.log(`--- ${rel}  (${report.snapshot[rel].lines} lines, ${p.literalCount} string literals)`);
  console.log(`    chars: code ${p.codeChars} · comment ${p.commentChars} · string ${p.stringChars}`);
  for (const [name] of TELLS) {
    const t = p.tells[name];
    if (t.comment + t.string + t.code === 0) continue;
    console.log(
      `    ${name.padEnd(15)} comment=${String(t.comment).padStart(4)} (NON-FINDING)` +
      `  string=${String(t.string).padStart(3)}${t.string ? ' lines ' + t.stringLines.join(',') : ''}` +
      `  code=${String(t.code).padStart(3)}${t.code ? ' lines ' + t.codeLines.join(',') : ''}`
    );
  }
  console.log('');
}
console.log('--- TOTALS across both files');
for (const [name] of TELLS) {
  const t = totals[name];
  if (!t || t.comment + t.string + t.code === 0) continue;
  console.log(`    ${name.padEnd(15)} comment=${t.comment}  string=${t.string}  code=${t.code}`);
}

/* ---- the actual literal inventory, deduped, for the register judgement ---- */
console.log('\n=== C2 INPUT · EVERY DISTINCT STRING LITERAL IN THE TWO FILES ===\n');
const seen = new Map();
for (const rel of FILES) {
  for (const l of report.allLiterals[rel]) {
    const key = l.raw;
    if (!seen.has(key)) seen.set(key, []);
    seen.get(key).push(`${rel}:${l.line}`);
  }
}
const sorted = [...seen.entries()].sort((a, b) => a[0].localeCompare(b[0]));
for (const [raw, where] of sorted) {
  const short = where.length > 3 ? where.slice(0, 3).join(' ') + ` (+${where.length - 3} more)` : where.join(' ');
  console.log(`  ${raw.padEnd(48)} x${String(where.length).padStart(3)}  ${short}`);
}
console.log(`\n  distinct literals: ${sorted.length}`);

fs.mkdirSync(path.join(ROOT, 'output/swoobzqa'), { recursive: true });
fs.writeFileSync(
  path.join(ROOT, 'output/swoobzqa/strings-scan.json'),
  JSON.stringify(report, null, 2)
);
console.log('\nwrote output/swoobzqa/strings-scan.json');
