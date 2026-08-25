/* Q1 — IEEE-754 SCANNER for the Swoobah Man XL money engine.
 *
 *   node _qa-swoobz-float.mjs
 *
 * The two modules CLAIM "NO IEEE-754 floats anywhere in the payout or
 * resolution path" (js/xlmath.js header, js/xlround.js header) and js/xlround.js
 * goes further at line ~905: "this file must contain no float literal at all".
 * A grep cannot check either claim, because both files are 40% comment and every
 * comment is full of "0.35%", "1.00x", "96.000000%" and "0.0923%/dot".
 *
 * So this file STRIPS first — a character state machine over block comments,
 * line comments, '', "", `` and regex literals, replacing their bodies with
 * spaces so line and column numbers survive — and only then hunts the remaining
 * CODE.
 *
 * It prints EVERY hit with file, enclosing function, line(s) and the source
 * line, and it separates
 * the two questions that get conflated: (a) is this a float LITERAL, and (b) is
 * this a float OPERATION on a money quantity. `Math.min` on a rung index is a
 * float operation on an integer that can never leave [0, 40]; it is not an
 * IEEE-754 money defect and saying so is the whole job.
 *
 * NOTHING here is a judgement call the script makes: it emits facts, and the
 * CLASSIFY table below is the auditor's hand-written verdict per hit.
 *
 * ── WHAT THE VERDICT TABLE IS KEYED ON, AND WHY IT CHANGED ─────────────────
 *
 * It used to be keyed on `file:line:PATTERN`. That is a defect, and on
 * 2026-08-25 it fired: an unrelated security fix inserted lines into
 * js/xlround.js and js/xlmath.js, every hit below the insertion point shifted,
 * and 18 of 24 divisions came back UNCLASSIFIED. Nothing about the code under
 * audit had changed — the gate went red because a line number moved. A gate
 * that cries wolf on a line shift gets "fixed" by editing the numbers, and the
 * next person to edit the numbers is one keystroke from re-classifying a MONEY
 * division as INERT without ever reading it. The line number is not a property
 * of the thing being judged; it is a property of everything ABOVE the thing
 * being judged.
 *
 * THE KEY IS NOW:
 *
 *     file  |  enclosing function  |  PATTERN  |  the normalised STATEMENT
 *
 * where the statement is the STRIPPED code line (comments and string bodies
 * already blanked) with all whitespace runs collapsed to one space, and the
 * enclosing function is resolved by brace depth over the stripped source.
 *
 * Why each part earns its place:
 *   - the STATEMENT is the thing the verdict is about. "(wagerLamports *
 *     mulBps) / ONE_X_BPS is BigInt-over-BigInt, floor toward the house" is
 *     true wherever that expression sits.
 *   - the FUNCTION is what separates the two categories that actually differ
 *     here: an identical BigInt division is MONEY inside settleLamports and
 *     INERT inside selfCheck, because selfCheck runs once at load and pays
 *     nobody. Without it the table could not tell those apart.
 *   - the PATTERN keeps one line's DIVISION verdict from covering its MODULO.
 *
 * What survives: inserting, deleting or re-wrapping any amount of code above a
 * hit; re-indenting it; rewriting its comments; moving the whole function.
 * What does NOT survive, by design: editing the expression itself, or moving it
 * into a different function. Both of those mean a human has to look again, and
 * both come back UNCLASSIFIED, which exits 1. A verdict can never be inherited
 * by an expression nobody has read.
 *
 * The residual: two textually identical statements in the same function share
 * one verdict. That is correct rather than lossy — the verdict is about the
 * expression — and the occurrence count is printed so nothing is hidden.
 */
import { readFileSync } from 'node:fs';

/* MUST-FAIL CONTROL SEAM. With no args the gate scans the two shipped modules.
 *
 * With args it scans those files instead, and each arg may be written
 * `path=identity` — scan `path`, but look its verdicts up under `identity`.
 * That is what makes the control SHARP. Before the re-key the control ran a
 * mutant copy under its own path, so ALL of its hits came back UNCLASSIFIED and
 * the gate went red — which proved only that the table is path-keyed, not that
 * the scanner can see a float. With the identity mapping, a mutant copy of
 * js/xlround.js is judged by the same table as js/xlround.js, so every
 * pre-existing hit stays classified and the ONLY red is the defect injected:
 *
 *   node -e "const f=require('fs');f.writeFileSync('output/swoobzqa/mutant-F.js',
 *     f.readFileSync('js/xlround.js','utf8').replace(
 *       'var idx = Number((uNum * ROPE_CELLS) / XL.U_DEN);',
 *       'var idx = Math.floor(Number(uNum) * 154.0 / 4294967296.0);'))"
 *   node _qa-swoobz-float.mjs js/xlmath.js output/swoobzqa/mutant-F.js=js/xlround.js
 *
 * THE THREE CONTROLS, MEASURED 2026-08-25:
 *
 *   F1  A REAL FLOAT, INJECTED. In ropeCellForDraw, replace the exact BigInt
 *       bucketing with the float one:
 *         "var idx = Number((uNum * ROPE_CELLS) / XL.U_DEN);"
 *         ->  "var idx = Math.floor(Number(uNum) * 154.0 / 4294967296.0);"
 *       MEASURED: 1 float LITERAL at js/xlround.js:572, FOUR hits UNCLASSIFIED
 *       (the literal pair, the Number cast, the Math.floor and the divide) and
 *       the TWO verdicts that judged the old statement reported STALE. exit 1.
 *       Nothing else moved: MONEY 4, PRESENTATION 5 unchanged.
 *
 *   F2  A PURE LINE SHIFT — 200 blank lines prepended, not one character of
 *       code altered. MEASURED: GREEN, exit 0, 24 of 24 hits still classified,
 *       0 stale.
 *       THIS IS THE CONTROL THE RE-KEY EXISTS FOR. Under the old file:line
 *       table this exact input turned 18 of 24 divisions UNCLASSIFIED and
 *       exited 1 — a red with nothing wrong behind it, which is how a
 *       classification table gets "repaired" by editing numbers instead of
 *       reading code.
 *
 *   F3  THE VERDICT MUST NOT TRAVEL. The MONEY settlement statement
 *       "return (wagerLamports * mulBps) / ONE_X_BPS;" copied VERBATIM into
 *       selfCheck. MEASURED: UNCLASSIFIED at js/xlmath.js selfCheck() line 352,
 *       exit 1 — a byte-identical expression in a different function is a
 *       different verdict, which is exactly the MONEY-vs-INERT distinction this
 *       table is made of. F2 and F3 together are the pair: the key ignores
 *       WHERE THE LINE IS and respects WHAT IT IS AND WHOSE IT IS. */
const RAW_FILES = process.argv.length > 2 ? process.argv.slice(2) : ['js/xlmath.js', 'js/xlround.js'];
const FILES = RAW_FILES.map((a) => { const i = a.indexOf('='); return i < 0 ? { path: a, id: a } : { path: a.slice(0, i), id: a.slice(i + 1) }; });
const SHIPPED = FILES.length === 2 && FILES[0].path === 'js/xlmath.js' && FILES[1].path === 'js/xlround.js';

/* ── the stripper ────────────────────────────────────────────────────────── */

/** Replace comment / string / regex bodies with spaces, keeping every newline
 *  and every column. Returns { code, stats }. */
function strip(src) {
  const out = new Array(src.length);
  let i = 0;
  const n = src.length;
  const stats = { block: 0, line: 0, sq: 0, dq: 0, tpl: 0, regex: 0 };
  /* last significant code character, for the regex-vs-divide decision */
  let lastSig = '';
  const blank = (a, b) => { for (let k = a; k < b; k++) out[k] = src[k] === '\n' ? '\n' : ' '; };

  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '*') {
      const e = src.indexOf('*/', i + 2);
      const end = e === -1 ? n : e + 2;
      blank(i, end); stats.block++; i = end; continue;
    }
    if (c === '/' && d === '/') {
      let e = src.indexOf('\n', i); if (e === -1) e = n;
      blank(i, e); stats.line++; i = e; continue;
    }
    if (c === "'" || c === '"') {
      let k = i + 1;
      while (k < n) { if (src[k] === '\\') { k += 2; continue; } if (src[k] === c || src[k] === '\n') break; k++; }
      const end = Math.min(k + 1, n);
      out[i] = c; blank(i + 1, end - 1); out[end - 1] = src[end - 1] === '\n' ? '\n' : c;
      if (c === "'") stats.sq++; else stats.dq++;
      lastSig = c; i = end; continue;
    }
    if (c === '`') {
      let k = i + 1;
      while (k < n) { if (src[k] === '\\') { k += 2; continue; } if (src[k] === '`') break; k++; }
      const end = Math.min(k + 1, n);
      out[i] = c; blank(i + 1, end - 1); if (end - 1 > i) out[end - 1] = '`';
      stats.tpl++; lastSig = '`'; i = end; continue;
    }
    if (c === '/') {
      /* regex literal only where a value cannot precede: after an operator,
       * '(', ',', '=', ':', '[', '!', '&', '|', '?', '{', '}', ';' or nothing */
      const canBeRegex = lastSig === '' || '(,=:[!&|?{};+-*%<>~^'.includes(lastSig);
      if (canBeRegex) {
        let k = i + 1, inClass = false, closed = -1;
        while (k < n) {
          const ch = src[k];
          if (ch === '\\') { k += 2; continue; }
          if (ch === '\n') break;
          if (ch === '[') inClass = true;
          else if (ch === ']') inClass = false;
          else if (ch === '/' && !inClass) { closed = k; break; }
          k++;
        }
        if (closed !== -1) {
          let e = closed + 1;
          while (e < n && /[a-z]/.test(src[e])) e++;
          out[i] = '/'; blank(i + 1, e); stats.regex++; lastSig = '/'; i = e; continue;
        }
      }
      out[i] = c; lastSig = c; i++; continue;
    }
    out[i] = c;
    if (!/\s/.test(c)) lastSig = c;
    i++;
  }
  return { code: out.join(''), stats };
}

/* ── the hunt ────────────────────────────────────────────────────────────── */

const PATTERNS = [
  ['DECIMAL_LITERAL', /(?<![\w.$])\d+\.\d+/g],
  ['DECIMAL_LEADING_DOT', /(?<![\w.$)\]])\.\d+/g],
  ['EXPONENT_LITERAL', /(?<![\w.$])\d+(?:\.\d+)?[eE][+-]?\d+/g],
  ['MATH_RANDOM', /Math\s*\.\s*random/g],
  ['DATE_NOW', /Date\s*\.\s*now|new\s+Date/g],
  ['PERFORMANCE_NOW', /performance\s*\.\s*now/g],
  ['MATH_CALL', /Math\s*\.\s*(floor|round|ceil|pow|trunc|abs|sqrt|log|exp|sign|max|min|imul|hypot|cbrt)\b/g],
  ['PARSE_FLOAT', /\bparseFloat\s*\(/g],
  ['PARSE_INT', /\bparseInt\s*\(/g],
  ['NUMBER_CAST', /(?<![\w.$])Number\s*\(/g],
  ['TO_FIXED', /\.\s*toFixed\s*\(/g],
  ['TO_PRECISION', /\.\s*toPrecision\s*\(/g],
  ['EXPONENT_OPERATOR', /\*\*/g],
  /* a REAL unary plus (string-to-number coercion), not a binary addition: a '+'
   * that can only be prefix because what precedes it is an operator, an opening
   * bracket, a comma, or `return`. */
  ['UNARY_PLUS_COERCE', /(?:(?<=[=(,:[!&|?*\/%<>~^])|(?<=return)|(?<=typeof))\s*\+\s*(?=[a-zA-Z_$(])/g],
  ['DIVISION', /(?<![\/*])\/(?![\/*=])/g],
  ['MODULO', /(?<![%])%(?![%=])/g],
];

/* AUTHORED VERDICTS.
 *
 *   cl(file, enclosingFunction, PATTERN, normalisedStatement, class, why)
 *
 * key = file | function | PATTERN | statement   (see the header for why).
 * `why` must name the path. MONEY / PRESENTATION / INERT. Anything not listed
 * prints UNCLASSIFIED and the script exits 1 — a new hit, or an EDITED one, can
 * never inherit an old pass.
 *
 * The statement text is the STRIPPED line: comment bodies and string bodies are
 * already blanked to spaces before the whitespace is collapsed, which is why
 * the badIdx probe below reads `' '` where the source says `'7'`. That is
 * intentional — a string's contents cannot be a float defect, and keying on
 * them would make the table brittle for no gain.
 */
const CLASSIFY = {};
const CLASS_KEYS_USED = new Set();
const normStmt = (l) => l.trim().replace(/\s+/g, ' ');
const clKey = (file, fn, pat, stmt) => file + ' | ' + fn + ' | ' + pat + ' | ' + normStmt(stmt);
const cl = (file, fn, pat, stmt, klass, why) => {
  const k = clKey(file, fn, pat, stmt);
  if (CLASSIFY[k]) throw new Error('duplicate verdict key: ' + k);
  CLASSIFY[k] = { klass, why, key: k };
};

/* ---- js/xlmath.js ---- */
cl('js/xlmath.js', '(module scope)', 'DIVISION',
   'var DEATH_WEIGHT_TOTAL = BigInt(RUNUP_RUNGS * (RUNUP_RUNGS + 1) / 2);',
   'INERT', 'DEATH_WEIGHT_TOTAL: Number arithmetic on three small exact integers (40*41 = 1640, exactly representable; /2 is exact) evaluated ONCE at load, then converted to BigInt. selfCheck section 2 re-derives it.');
cl('js/xlmath.js', '(module scope)', 'DIVISION',
   'var next = (L[L.length - 1] * STEP_NUM + STEP_DEN / 2n) / STEP_DEN;',
   'MONEY', 'THE LADDER RECURRENCE. Both operands BigInt; STEP_DEN / 2n is BigInt/BigInt. This is the ONE documented half-up rounding; see Q7.');
cl('js/xlmath.js', 'outcomeFor', 'DIVISION',
   'bC = (w.climb * U_DEN + w.total - 1n) / w.total;',
   'MONEY', 'BAND_CLIMB threshold — all BigInt, ceil-by-add-den-minus-one.');
cl('js/xlmath.js', 'outcomeFor', 'DIVISION',
   'BAND_CUT[rung] = ((w.climb + w.cut) * U_DEN + w.total - 1n) / w.total;',
   'MONEY', 'BAND_CUT threshold — same shape, all BigInt.');
cl('js/xlmath.js', 'settleLamports', 'DIVISION',
   'return (wagerLamports * mulBps) / ONE_X_BPS;',
   'MONEY', 'THE settlement rounding: both BigInt, floor toward zero, i.e. toward the house. The only rounding in the whole payout path.');
cl('js/xlmath.js', 'formatMultiplier', 'DIVISION',
   'var whole = bps / ONE_X_BPS;',
   'PRESENTATION', 'formatMultiplier whole part, BigInt/BigInt.');
cl('js/xlmath.js', 'formatMultiplier', 'DIVISION',
   'var thousandths = (bps % ONE_X_BPS) / 10n;',
   'PRESENTATION', 'formatMultiplier thousandths, BigInt/BigInt.');
cl('js/xlmath.js', 'formatMultiplier', 'DIVISION',
   'var hundredths = (bps % ONE_X_BPS) / 100n;',
   'PRESENTATION', 'formatMultiplier hundredths, BigInt/BigInt.');
cl('js/xlmath.js', 'formatMultiplier', 'MODULO',
   'var thousandths = (bps % ONE_X_BPS) / 10n;',
   'PRESENTATION', 'formatMultiplier bps % ONE_X_BPS, BigInt.');
cl('js/xlmath.js', 'formatMultiplier', 'MODULO',
   'var hundredths = (bps % ONE_X_BPS) / 100n;',
   'PRESENTATION', 'formatMultiplier bps % ONE_X_BPS, BigInt.');
cl('js/xlmath.js', 'selfCheck', 'DIVISION',
   'bustPpm.push(pw.bust * PPM / pw.total);',
   'INERT', 'selfCheck 0b: all BigInt, load-time assertion only.');
cl('js/xlmath.js', 'selfCheck', 'DIVISION',
   'climbPpm.push(pw.climb * PPM / pw.total);',
   'INERT', 'selfCheck 0b: all BigInt, load-time assertion only.');
cl('js/xlmath.js', 'selfCheck', 'DIVISION',
   'if (DEATH_WEIGHT_TOTAL !== BigInt(RUNUP_RUNGS * (RUNUP_RUNGS + 1) / 2)) {',
   'INERT', 'selfCheck section 2: the DEATH_WEIGHT_TOTAL expression restated and compared — Number arithmetic on exact small ints, load-time only.');
cl('js/xlmath.js', 'selfCheck', 'DIVISION',
   'var uLast = (cum * U_DEN + DEATH_WEIGHT_TOTAL - 1n) / DEATH_WEIGHT_TOTAL - 1n;',
   'INERT', 'selfCheck section 2 boundary draw, all BigInt.');
cl('js/xlmath.js', 'selfCheck', 'DIVISION',
   'var uDeadLast = (DEATH_NUM * U_DEN + DEATH_DEN - 1n) / DEATH_DEN - 1n;',
   'INERT', 'selfCheck section 2, the 4% coin boundary, all BigInt.');
cl('js/xlmath.js', 'selfCheck', 'DIVISION',
   'var BAND = STEP_DEN / 2n;',
   'INERT', 'selfCheck section 4: the one legal rounding band, BigInt.');
cl('js/xlmath.js', 'selfCheck', 'DIVISION',
   'var uc = (pw.climb * U_DEN + pw.total - 1n) / pw.total - 1n;',
   'INERT', 'selfCheck section 6 climb boundary, all BigInt.');
cl('js/xlmath.js', 'selfCheck', 'DIVISION',
   'var ut = ((pw.climb + pw.cut) * U_DEN + pw.total - 1n) / pw.total - 1n;',
   'INERT', 'selfCheck section 6 cut boundary, all BigInt.');

/* ---- js/xlround.js ---- */
cl('js/xlround.js', 'fillAsync', 'MATH_CALL',
   'var want = Math.min(n, TAPE_WINDOW - (tape.ready - tape.taken));',
   'INERT', 'a draw COUNT — integers under 512. Not money, not a rate.');
cl('js/xlround.js', 'eatDotRunup', 'MATH_CALL',
   's.runupRung = Math.min(s.runupRung + 1, XL.RUNUP_RUNGS);',
   'INERT', 'a RUNG INDEX in [0,40]. The run-up meter is read back through XL.runupValueBps(rung) = BigInt(rung)*250n, so no float touches money.');
cl('js/xlround.js', 'ropeCellForDraw', 'DIVISION',
   'var idx = Number((uNum * ROPE_CELLS) / XL.U_DEN);',
   'INERT', 'BigInt/BigInt first, THEN Number() — the divide is exact integer bucketing over 2^32 and the float never touches the arithmetic.');
cl('js/xlround.js', 'ropeCellForDraw', 'NUMBER_CAST',
   'var idx = Number((uNum * ROPE_CELLS) / XL.U_DEN);',
   'INERT', 'Number(bigint) of a rope-cell INDEX in [0,154), fail-closed range-checked on the next line. Not a money quantity.');
cl('js/xlround.js', 'selfCheck', 'DIVISION',
   'var lastU = (BigInt(b + 1) * XL.U_DEN + ROPE_CELLS - 1n) / ROPE_CELLS - 1n;',
   'INERT', 'selfCheck: rope-bucket boundary draw, all BigInt, load-time only.');
cl('js/xlround.js', 'selfCheck', 'DIVISION',
   "var fc = 0, badIdx = [0, -1, 1 / 3, NaN, ' ', 0x100000000];",
   'INERT', "selfCheck section 4: 1/3 as a deliberate NON-INTEGER probe fed to prfInput() to prove it fails closed. Written as 1/3 precisely so the file contains no float LITERAL. Never evaluated in a money path. (The ' ' is a stripped string literal — see the table header.)");

/* ── the enclosing-function resolver ─────────────────────────────────────── */

/** Every module-level function and the line span it covers, by brace depth over
 *  the STRIPPED source — so a `{` inside a comment or a string cannot move it. */
function scopeMap(code) {
  const lines = code.split('\n');
  const spans = [];
  let depth = 0, cur = null;
  lines.forEach((l, i) => {
    const ln = i + 1;
    const m = /^\s{2}function\s+([A-Za-z_$][\w$]*)\s*\(/.exec(l);
    if (m && depth === 1) cur = { name: m[1], from: ln, to: null };
    for (const ch of l) { if (ch === '{') depth++; else if (ch === '}') depth--; }
    if (cur && depth === 1 && ln >= cur.from && /\}/.test(l)) { cur.to = ln; spans.push(cur); cur = null; }
  });
  return spans;
}

const rows = [];
for (const f of FILES) {
  const src = readFileSync(f.path, 'utf8');
  const { code, stats } = strip(src);
  const srcLines = src.split('\n');
  const codeLines = code.split('\n');
  const spans = scopeMap(code);
  const scopeOf = (ln) => { const h = spans.find((sp) => ln >= sp.from && ln <= sp.to); return h ? h.name : '(module scope)'; };
  console.log('--- ' + f.path + (f.id === f.path ? '' : '  (judged as ' + f.id + ')') + ' : ' + srcLines.length +
              ' lines; stripped ' + stats.block + ' block comments, ' +
              stats.line + ' line comments, ' + (stats.sq + stats.dq) + ' strings, ' + stats.tpl +
              ' templates, ' + stats.regex + ' regex literals; ' + spans.length + ' module-level functions mapped');
  for (const [name, re] of PATTERNS) {
    for (let li = 0; li < codeLines.length; li++) {
      const L = codeLines[li];
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(L)) !== null) {
        rows.push({ file: f.id, path: f.path, line: li + 1, col: m.index + 1, pat: name, text: m[0],
                    fn: scopeOf(li + 1), stmt: normStmt(L), src: srcLines[li].trim() });
        if (re.lastIndex === m.index) re.lastIndex++;
      }
    }
  }
}

/* DE-DUPLICATE ON THE VERDICT KEY, not on the line number. Two occurrences of
 * the same statement in the same function are ONE verdict; the count is kept so
 * nothing is hidden, and every line number the key covers is printed. */
const byKey = new Map();
for (const r of rows) {
  const k = clKey(r.file, r.fn, r.pat, r.stmt);
  if (!byKey.has(k)) byKey.set(k, { ...r, key: k, n: 0, texts: [], lines: [] });
  const e = byKey.get(k); e.n++; e.texts.push(r.text);
  if (!e.lines.includes(r.line)) e.lines.push(r.line);
}

let unclassified = 0, money = 0, pres = 0, inert = 0;
const order = ['DECIMAL_LITERAL', 'DECIMAL_LEADING_DOT', 'EXPONENT_LITERAL', 'MATH_RANDOM', 'DATE_NOW',
  'PERFORMANCE_NOW', 'PARSE_FLOAT', 'PARSE_INT', 'TO_FIXED', 'TO_PRECISION', 'EXPONENT_OPERATOR',
  'NUMBER_CAST', 'MATH_CALL', 'UNARY_PLUS_COERCE', 'DIVISION', 'MODULO'];
console.log('\n=========== HITS IN CODE (comments and strings removed) ===========\n');
for (const pat of order) {
  const hits = [...byKey.values()].filter((r) => r.pat === pat).sort((a, b) => a.file < b.file ? -1 : a.file > b.file ? 1 : a.line - b.line);
  console.log(pat + ': ' + hits.length + ' line(s)');
  for (const h of hits) {
    const v = CLASSIFY[h.key];
    const klass = v ? v.klass : 'UNCLASSIFIED';
    if (v) CLASS_KEYS_USED.add(h.key);
    if (klass === 'MONEY') money++; else if (klass === 'PRESENTATION') pres++;
    else if (klass === 'INERT') inert++; else unclassified++;
    console.log('  [' + klass + '] ' + h.file + ' ' + h.fn + '()  line' + (h.lines.length > 1 ? 's ' : ' ') +
                h.lines.join(',') + '  x' + h.n + '  «' + h.texts.join(' ') + '»');
    console.log('      | ' + h.src);
    if (v) console.log('      -> ' + v.why);
    else console.log('      -> NO VERDICT for key: ' + h.key +
                     '\n         (the statement or its enclosing function CHANGED — a human must read it and author a verdict.\n' +
                     '          a line number moving is NOT enough to land here; that was the point of the 2026-08-25 re-key.)');
  }
}

/* the headline claims, judged */
const LIT = ['DECIMAL_LITERAL', 'DECIMAL_LEADING_DOT', 'EXPONENT_LITERAL'];
const litHits = [...byKey.values()].filter((r) => LIT.includes(r.pat));
const banned = [...byKey.values()].filter((r) => ['MATH_RANDOM', 'DATE_NOW', 'PERFORMANCE_NOW', 'PARSE_FLOAT', 'PARSE_INT', 'TO_FIXED', 'TO_PRECISION', 'EXPONENT_OPERATOR'].includes(r.pat));

console.log('\n=========== VERDICT ===========');
console.log('float LITERALS in code (either file):        ' + litHits.length + (litHits.length ? '  <-- ' + litHits.map(h => h.file + ':' + h.line).join(', ') : '   (js/xlround.js:905 claim HOLDS for both files)'));
console.log('Math.random / Date.now / parseFloat / parseInt / toFixed / ** : ' + banned.length);
console.log('classified MONEY ' + money + ' | PRESENTATION ' + pres + ' | INERT ' + inert + ' | UNCLASSIFIED ' + unclassified);

/* A VERDICT THAT MATCHED NOTHING IS ALSO A FINDING — in the other direction.
 * With the old file:line key this was invisible: a stale entry simply never
 * matched and nobody noticed, while the hit it used to cover came back
 * UNCLASSIFIED somewhere else in the list. Under the statement key a stale
 * verdict means the expression it judged has GONE, which is either a real
 * removal (delete the row) or a rename this table has not been told about.
 * Reported, and on a full shipped scan it is red. */
const staleKeys = Object.keys(CLASSIFY).filter((k) => !CLASS_KEYS_USED.has(k));
if (staleKeys.length) {
  console.log('STALE VERDICTS (in the table, matched by no hit): ' + staleKeys.length);
  for (const k of staleKeys) console.log('   ' + k);
} else {
  console.log('STALE VERDICTS (in the table, matched by no hit): 0 — every authored verdict judged a real hit');
}

/* Every MONEY-classified division must be BigInt on both sides. Prove it by
 * EXECUTION, not by reading: BigInt/Number throws TypeError in JS, so if any of
 * the money divisions had a Number operand the module's own load-time selfCheck
 * — which walks all 2438 rungs through outcomeWeights + outcomeFor and calls
 * settleLamports twice — would already have thrown. Restate that here so the
 * claim is executed rather than asserted. */
let loadOk = false, loadErr = '';
if (!SHIPPED) { loadOk = true; loadErr = '(control run — load probe skipped)'; }
else try {
  const XLMATH_SRC = readFileSync('js/xlmath.js', 'utf8');
  new Function(XLMATH_SRC).call(globalThis);
  const X = globalThis.SwoobahXL;
  X.selfCheck();
  /* and a direct type probe on the settlement divide */
  let threw = '';
  try { X.settleLamports(10000000n, 10000); } catch (e) { threw = e.message; }
  loadOk = !!globalThis.SwoobahXL && threw.length > 0;
  loadErr = 'settleLamports(bigint, NUMBER) threw: "' + threw + '"';
} catch (e) { loadErr = 'THREW: ' + e.message; }
console.log('load + selfCheck of js/xlmath.js under a BigInt-strict engine: ' + (loadOk ? 'PASS' : 'FAIL') + ' — ' + loadErr);

const fail = unclassified > 0 || litHits.length > 0 || banned.length > 0 || !loadOk || (SHIPPED && staleKeys.length > 0);
console.log(fail ? '\nFAIL' : '\nPASS — no float literal, no banned float call, every division classified, no stale verdict');
process.exit(fail ? 1 : 0);
