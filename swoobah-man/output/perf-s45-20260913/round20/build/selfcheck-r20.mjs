/* Round 20 PART A static self-checks. NO Chrome, NO server, NO measurement: file reads, text diffs and
 * pure-function unit tests only. Writes selfcheck-r20.out.json + the two gate diffs beside this file and
 * prints one line per check (PASS / FAIL). Run from the game root: node <this> */
import { readFileSync, writeFileSync, existsSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const ROOT = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const B = join(ROOT, 'output/perf-s45-20260913/round20/build');
const md5 = (b) => createHash('md5').update(b).digest('hex');
const rd = (p) => readFileSync(p, 'utf8');
const out = { checks: [] };
let fails = 0;
const check = (name, ok, detail) => { out.checks.push({ name, ok: !!ok, detail }); if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail !== undefined ? ' | ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : ''}`); };

/* ---------- (a) js/xlplay.js differs from ade7362d in COMMENTS ONLY ---------- */
function codeTokens(src) {
  /* strip // and block comments with a small lexer (strings, template literals, regex literals by the
   * previous-significant-character heuristic), then collapse whitespace */
  let o = '', i = 0, prev = '';
  const n = src.length;
  const regexOk = () => /[(,=:[!&|?{};+\-*%<>~^]$/.test(prev) || prev === '' || /\b(return|typeof|case|do|else|in|of|new|delete|void|throw|yield|await)$/.test(o.trimEnd());
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && d === '*') { const e = src.indexOf('*/', i + 2); i = e < 0 ? n : e + 2; o += ' '; continue; }
    if (c === '"' || c === "'" || c === '`') { const q = c; let j = i + 1; while (j < n && src[j] !== q) { if (src[j] === '\\') j++; j++; } o += src.slice(i, j + 1); prev = q; i = j + 1; continue; }
    if (c === '/' && regexOk()) { let j = i + 1, cls = false; while (j < n) { const x = src[j]; if (x === '\\') { j += 2; continue; } if (x === '[') cls = true; else if (x === ']') cls = false; else if (x === '/' && !cls) break; else if (x === '\n') break; j++; } o += src.slice(i, j + 1); prev = '/'; i = j + 1; continue; }
    o += c; if (!/\s/.test(c)) prev = c; i++;
  }
  return o.replace(/\s+/g, ' ').trim();
}
const prodNow = rd(join(ROOT, 'js/xlplay.js')), prodR19 = rd(join(ROOT, 'optimization/_xlplay-r19-backup.js'));
check('backup optimization/_xlplay-r19-backup.js md5 == ade7362d (unchanged, not overwritten)', md5(Buffer.from(prodR19)) === 'ade7362d8b37447756d702e7128b9265', md5(Buffer.from(prodR19)));
const tNow = codeTokens(prodNow), tR19 = codeTokens(prodR19);
check('js/xlplay.js: code token stream (comments stripped, whitespace collapsed) identical to ade7362d = COMMENTS ONLY', tNow === tR19, { nowLen: tNow.length, r19Len: tR19.length, md5Now: md5(Buffer.from(prodNow)) });
{ /* independent second instrument: every changed line of the unified diff lies inside a block comment */
  const d = spawnSync('git', ['diff', '--no-index', '-U0', join(ROOT, 'optimization/_xlplay-r19-backup.js'), join(ROOT, 'js/xlplay.js')], { encoding: 'utf8' }).stdout;
  const changed = d.split('\n').filter((l) => /^[+-]/.test(l) && !/^(\+\+\+|---)/.test(l));
  const bad = changed.filter((l) => !/^[+-]\s*\*/.test(l));
  check('js/xlplay.js: every changed diff line is a block-comment continuation line (" * ...")', bad.length === 0, { changedLines: changed.length, nonCommentLines: bad });
}
check('grep "0 evictions" in js/xlplay.js == 0 (item 1 must-fail, text part)', prodNow.split('0 evictions').length - 1 === 0, prodNow.split('0 evictions').length - 1);
check('js/xlplay.js budget comment cites VERDICT.txt:169-199 and keeps 12 MiB', prodNow.includes('VERDICT.txt:169-199') && prodNow.includes('var S41_DISP_LATE_BYTES_PER_FIGURE = 12 * 1024 * 1024;'));

/* ---------- (b) gate diffs dc59b94b / 4eee80f1 -> r20, with every removed/changed line listed ---------- */
function gateDiff(base, cur, name) {
  const r = spawnSync('git', ['diff', '--no-index', '-U0', base, cur], { encoding: 'utf8' });
  writeFileSync(join(B, `gate-diff-${name}.diff`), r.stdout);
  const hunks = []; let h = null;
  for (const l of r.stdout.split('\n')) {
    if (l.startsWith('@@')) { h = { head: l, minus: [], plus: [] }; hunks.push(h); continue; }
    if (!h || l.startsWith('---') || l.startsWith('+++')) continue;
    if (l.startsWith('-')) h.minus.push(l.slice(1)); else if (l.startsWith('+')) h.plus.push(l.slice(1));
  }
  return hunks;
}
const CITE = /(R20-[123]|ITEM [1-8]\b|item [1-8]\b|MINOR (1|2|3|6|7|10)\b)/;
for (const [base, cur, name] of [[join(B, 'base-dispagree-dc59b94b.mjs'), join(ROOT, 'tools/s45/_probe-dispagree.mjs'), 'dispagree-dc59b94b-r20'], [join(B, 'base-s44-4eee80f1.mjs'), join(ROOT, 'tools/s41/_probe-s44.mjs'), 's44-4eee80f1-r20']]) {
  const hunks = gateDiff(base, cur, name);
  const removed = [];
  for (const hk of hunks) for (const m of hk.minus) removed.push({ hunk: hk.head, removed: m.trim().slice(0, 220), cited: hk.plus.some((p) => CITE.test(p)), citation: (hk.plus.join(' ').match(CITE) || [''])[0] });
  const uncited = removed.filter((q) => !q.cited);
  out[name] = { hunks: hunks.length, removedOrChangedLines: removed.length, removed };
  check(`gate diff ${name}: every removed/changed line sits in a hunk whose replacement cites R20-1..3 or an item/MINOR number`, uncited.length === 0, { removedOrChanged: removed.length, uncited });
  console.log(`  ${name}: ${hunks.length} hunks, ${removed.length} removed/changed lines:`);
  for (const q of removed) console.log(`    - [${q.citation}] ${q.removed}`);
}
{ /* R20-3 must-fail: exactly those two lines gone from dispagree, nothing else of the phone census */
  const cur = rd(join(ROOT, 'tools/s45/_probe-dispagree.mjs'));
  const goneA = !cur.includes("if (!phone.cells.length) report.failures.push('phone arm: no ghost body cell was measured - the arm is vacuous');");
  const goneB = !cur.includes("if (worst > PHONE_LSB_MAX) report.failures.push('phone arm: screen-context body resample vs the kernel max |delta| '");
  const kept852 = cur.includes("if (phone.records > 0) report.failures.push('phone arm: ' + phone.records + ' blit(s) were served from a RECORD on the phone");
  const kept855 = cur.includes("if (perrs.length) report.failures.push('phone arm: ' + perrs.length + ' page error(s): ' + perrs.join(' | '));");
  check('R20-3: the two phone-body lines (vacuity guard + harness-vs-harness LSB) are removed; records-on-phone (:852) and page errors (:855) kept', goneA && goneB && kept852 && kept855, { goneA, goneB, kept852, kept855 });
  check('R20-3: named row "phone-body pixel: permanent documented N-A (R20-3)" is written', cur.includes("status: 'permanent documented N-A (R20-3)'"));
}

/* ---------- (c) whole-token grep (MINOR 1 / item 4) and the xlplay-owned wait rule ---------- */
const disp = rd(join(ROOT, 'tools/s45/_probe-dispagree.mjs'));
const grab = (src, start) => { const i = src.indexOf(start); if (i < 0) throw new Error('not found ' + start); let depth = 0, j = src.indexOf('{', i); for (; j < src.length; j++) { if (src[j] === '{') depth++; else if (src[j] === '}') { depth--; if (!depth) break; } } return src.slice(i, j + 1); };
const wholeToken = new Function(grab(disp, 'function wholeToken(path)') + '; return wholeToken;')();
const tokenCount = new Function(grab(disp, 'function tokenCount(src, token)') + '; return tokenCount;')();
const XLW = eval(disp.match(/const XLPLAY_WAIT_SYMBOLS = (\[[^\]]*\]);/)[1]);
const headSrc = rd(join(B, 'head-xlplay-lf.js'));
check('MINOR 1: wholeToken("window.SwoobahXLPlay.__castS41().dispCache.off") == "dispCache.off" (never "off")', wholeToken('window.SwoobahXLPlay.__castS41().dispCache.off') === 'dispCache.off');
check('MINOR 1: wholeToken("window.SwoobahXLPlay.__castS41") == "__castS41"', wholeToken('window.SwoobahXLPlay.__castS41') === '__castS41');
const syms = ['__castS41', '__s41DispWarm', 'dispCache.off', '__s41Drawn', '__sheets', 'dispLate', 'recordByteWalkItersInPaint', 'displaySource', 'rimCells', 's41DispWants', 'residentCells', 'demandFailed', 'demandMsMax', 'syncBuilds', 'inBlit', 'inDemandBuild', 'demandSync', 'decodeDead', 'scratchBlits', 'building', 'fillsInPaint', 'recordBytesCached', 'warmComplete', '__artReady', '__warmReady', 'fillQueued', 'roundRunning', 'BOARD_XL_READY', 'pelletsReady'];
const leafOld = (p) => (p.match(/[A-Za-z_$][A-Za-z0-9_$]*$/) || [''])[0];
const tbl = syms.map((s) => ({ symbol: s, r20Old: prodNow.split(leafOld(s)).length - 1, r20Whole: tokenCount(prodNow, wholeToken(s)), headOld: headSrc.split(leafOld(s)).length - 1, headWhole: tokenCount(headSrc, wholeToken(s)) }));
out.grepTable = tbl;
console.log('  grep table (old leaf substring vs whole token), r20 / LF HEAD:');
for (const t of tbl) console.log(`    ${t.symbol}: r20 ${t.r20Old} -> ${t.r20Whole} | HEAD ${t.headOld} -> ${t.headWhole}${(t.r20Old > 0) !== (t.r20Whole > 0) || (t.headOld > 0) !== (t.headWhole > 0) ? '   <-- zero/non-zero class CHANGED' : ''}`);
const flipped = tbl.filter((t) => ((t.r20Old > 0) !== (t.r20Whole > 0) || (t.headOld > 0) !== (t.headWhole > 0)) && t.symbol !== 'dispCache.off');
check('whole-token grep changes the zero/non-zero class of NO symbol except dispCache.off (the MINOR 1 target)', flipped.length === 0, flipped);
check('item 4: BOARD_XL_READY and pelletsReady are NOT xlplay-owned wait symbols (expiry = INVALID, never N-A)', !XLW.includes('BOARD_XL_READY') && !XLW.includes('pelletsReady'), XLW);
check('item 4: every xlplay-owned wait symbol greps > 0 on r20 (so its expiry on r20 is INVALID)', XLW.every((s) => tokenCount(prodNow, s) > 0), XLW.map((s) => s + ':' + tokenCount(prodNow, s)));
check('item 4: waitforeign symbol window.__s45WaitForeign is not xlplay-owned (its expiry is INVALID)', !XLW.includes(wholeToken('window.__s45WaitForeign')), wholeToken('window.__s45WaitForeign'));
check('item 4: boundedWait N-A rule requires xlplayOwned && grep 0', /const absent = syms\.length > 0 && syms\.every\(\(q\) => q\.grep === 0 && q\.xlplayOwned\);/.test(disp));
check('item 4: page.goto is bounded on all three dispagree paths (0 bare page.goto left; 3 await boundedGoto call sites)', (disp.match(/await page\.goto\(/g) || []).length === 1 && grab(disp, 'async function boundedGoto(').includes('await page.goto(url') && (disp.match(/await boundedGoto\(page,/g) || []).length === 3, (disp.match(/await boundedGoto\(page,/g) || []).length);
const s44 = rd(join(ROOT, 'tools/s41/_probe-s44.mjs'));
check('item 4: S44 page.goto bounded with a named INVALID row, and its N-A rule requires xlplayOwned && whole-token grep 0', /try \{ await page\.goto\(/.test(s44) && s44.includes('q.wholeTokenGrep === 0 && q.xlplayOwned'));

/* ---------- (d) MINOR 6 launched-flags parser ---------- */
const lfo = new Function(grab(disp, 'function launchedFlagsOk(cmd)') + '; return launchedFlagsOk;')();
const good = ['--enable-automation', '--disable-features=Translate,AcceptCHFrame,CalculateNativeWinOcclusion', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'];
check('MINOR 6 parser: merged --disable-features with all four flags -> ok', lfo(good) === true);
check('MINOR 6 parser: a later --disable-features without CalculateNativeWinOcclusion -> NOT ok (last wins)', lfo([...good, '--disable-features=Translate']) === false);
check('MINOR 6 parser: missing --disable-renderer-backgrounding -> NOT ok', lfo(good.filter((a) => a !== '--disable-renderer-backgrounding')) === false);
check('MINOR 6 parser: null command line (read-back failed) -> NOT ok', lfo(null) === false);

/* ---------- (e) ITEM 6 HEAD pair keyed on the SERVED md5 ---------- */
{
  const HEADMD5 = disp.match(/const HEAD_LF_MD5 = '([0-9a-f]{32})';/)[1];
  const f = (servedMd5G, cast) => new Function('servedMd5G', 'HEAD_LF_MD5', 'cast', "return cast === 's41' && servedMd5G === HEAD_LF_MD5;")(servedMd5G, HEADMD5, cast);
  check('ITEM 6: HEAD_LF_MD5 in dispagree == 18650781923c1e7ad875167239c99625', HEADMD5 === '18650781923c1e7ad875167239c99625');
  check('ITEM 6: pair N-A only with served md5 18650781 on s41; r20 served md5 keeps the gate (rect mismatch -> INVALID)', f(HEADMD5, 's41') === true && f(md5(Buffer.from(prodNow)), 's41') === false && f(HEADMD5, 's38') === false);
  check('ITEM 6: the r20 rect-mismatch INVALID line is guarded only by !pairNA (same text as dc59b94b otherwise)', disp.includes("if (!sameKey && !pairNA) report.failures.push(`INVALID: ${cast} ${key}: the cached and direct loads painted a different figure/clip/frame/rect (U8: never skipped)`);"));
  check('ITEM 6: headPairNA reads servedMd5G (set from the HTTP-fetched served bytes), never a harness boolean', /const headPairNA = \(cast\) => cast === 's41' && servedMd5G === HEAD_LF_MD5;/.test(disp) && /servedMd5G = servedMd5;/.test(disp));
}

/* ---------- (f) ITEM 2 placement, ITEM 3 fired line, MINOR 2/3/7 ---------- */
{
  const iKey = disp.indexOf("ROUND 20 ITEM 2 (R20-2 / ESC-1): THE ONE-SHOT DEMAND KEY"), iWarm = disp.indexOf("try { await page.evaluate('window.SwoobahXLPlay.__s41DispWarm && window.SwoobahXLPlay.__s41DispWarm(true)'); }");
  const iDrain = disp.indexOf("120000, cast, 'warm-drain', ['fillQueued']);"), iRound = disp.indexOf("await page.evaluate('(function(){ var P=window.SwoobahXLPlay; P.startRound(); P.__pinClock(8000); })()');"), iPre = disp.indexOf('ITEM 2 pre-warm census');
  check('ITEM 2 (placement ESCALATED): the one-shot key sits AFTER the harness warm + warm-drain and BEFORE startRound in the cached load; the read-only pre-warm census sits BEFORE the harness warm', iPre > 0 && iPre < iWarm && iWarm < iDrain && iDrain < iKey && iKey < iRound, { iPre, iWarm, iDrain, iKey, iRound });
  check('ITEM 2: demandwarm FIRED line text present', disp.includes("'INVALID: demandwarm did not fire (demandSync '"));
  check('ADDENDUM R2: demandwarm has THREE applies (warm, drain, cap) and the cap apply targets the unique record-cap anchor', /kind \+ '-warm'\)/.test(disp) && /kind \+ '-drain'\)/.test(disp) && disp.includes('apply("    if (s41DispRecordsStarted >= S41_DISP_RECORDS_MAX) return null;", "    if (false) return null; /* demandwarm mutant */", kind + \'-cap\');'));
  check('ADDENDUM R3/(6): key row prints recordsStarted, oneShotQueued, lateBytes, fillQueued before AND after the key', disp.includes('out.censusBefore = { recordsStarted: c0.recordsStarted, oneShotQueued: c0.oneShotQueued, lateBytes: c0.lateBytes, fillQueued: c0.fillQueued') && disp.includes('out.censusAfter = { recordsStarted: c1.recordsStarted, oneShotQueued: c1.oneShotQueued, lateBytes: c1.lateBytes, fillQueued: c1.fillQueued'));
  check('ADDENDUM (4): expected readings coded - demandwarm FIRED needs recordsStarted >= 3 AND demandSync rise >= 1; uncontrolled expects 2/2 and 0 -> 0', disp.includes("ca.recordsStarted >= 3 && rise >= 1") && disp.includes("cb.recordsStarted === 2 && ca.recordsStarted === 2 && oneShot.demandSyncBefore === 0 && oneShot.demandSyncAfter === 0"));
  check('ADDENDUM (5): the pre-warm census gates nothing (no failures.push in its line)', (() => { const l = disp.split('\n').find((x) => x.includes('report.preWarmCensus = await')); return !!l && !l.includes('failures.push'); })());
  { const prod = readFileSync(join(ROOT, 'js/xlplay.js')); const m = createHash('md5').update(prod).digest('hex'); const src = prod.toString('utf8'); const apply = (x, a, b) => x.includes(a) ? x.replace(a, b) : null;
    let mu = apply(src, '  function s41DispWarmOpen() { return !s41DispWarmComplete(); }', '  function s41DispWarmOpen() { return true; }'); mu = mu && apply(mu, '  function s41DispDrainShots() {', '  function s41DispDrainShots() { return; /* demandwarm mutant */'); mu = mu && apply(mu, '    if (s41DispRecordsStarted >= S41_DISP_RECORDS_MAX) return null;', '    if (false) return null; /* demandwarm mutant */');
    check('ADDENDUM: product file still 546b89d6 and the three demandwarm applies all resolve on it (served source builds)', m === '546b89d6c02bd12c95f62058bf3257a5' && !!mu && mu.includes('if (false) return null; /* demandwarm mutant */'), m); }
  check('ITEM 3: walkinpaint FIRED line present and the old RED line kept', disp.includes("'INVALID: walkinpaint did not fire (walkItersInPaint '") && disp.includes('ITEM 5: record-byte sheet-walk iterations inside a paint'));
  check('MINOR 2: 12-key arm null per-draw source -> INVALID', disp.includes('with a null per-draw source (ITEM 8 MINOR 2)'));
  check('MINOR 3: twoghost premise asserted (same width -> INVALID)', disp.includes("'INVALID: twoghost premise unmet"));
  check('MINOR 7: no "GREEN-with-N-A" token left in either probe', !disp.includes("'GREEN-with-N-A'") && !s44.includes("'GREEN-with-N-A'"));
  check('MINOR 10: S44 reads typeof rows[0] only behind a rows.length guard', (s44.match(/if \(!perDrawSourceGrep && !rows\.length\) invalidRow/g) || []).length === 2);
  check('ITEM 4: artnever served on all three paths (cached load via SERVED_KINDS, phone census, phone-rim)', disp.includes("SERVED_KINDS.push('artnever')") && disp.includes("if (CONTROL === 'artnever') phoneLaunch.mutantMd5 = await installMutant(page, ['artnever']);") && disp.includes("else if (CONTROL === 'artnever') rimKinds = ['forcewant', 'artnever'];"));
}

/* ---------- (g) every served-mutation anchor resolves on the r20 product (and which exist on LF HEAD) ---------- */
{
  const anchors = {
    nomask: '    return !!mask[i];', lateshift: '    g2.drawImage(img, sx, 0, sw, sh, 0, 0, cw, ch);', strip: '      k = s41DispKernel(slot, img, i * rec.cell[0], rec.cell[0], rec.cell[1], d.cellW, d.cellH);',
    demandstick: '      s41DispInDemandBuild = false;', forcewant: '    return rec.scale > 1 && cw <= rec.cell[0] * S41_DISP_MAX_RATIO;', noservice_late: '    if (e && e.bmp) { e.used = ++s41DispLateSeq; s41DispLateHits += 1; s41DispLateWasHit = true; return e.bmp; }',
    walkinpaint: '    var bytes = cw * ch * 4, budget = s41DispLateBudgetBytes();', demandwarm_warm: '  function s41DispWarmOpen() { return !s41DispWarmComplete(); }', demandwarm_drain: '  function s41DispDrainShots() {',
    twoghost: "  var S41_GHOST_FIGURES = { 0: 'cyan', 1: 'violet' };", brokenwarm: '    __s41DispWarm: function (oneShotsToo) {',
    artnever: '      r.all = r.player && r.hunter && r.loom && r.ghosts && r.rope && r.pellets && r.clips && r.hunterClips && r.ghostClips;',
    budgetup: 'var S41_DISP_LATE_BYTES_PER_FIGURE = 12 * 1024 * 1024;', nodeadline: '        if (!all && root.performance && (root.performance.now() - t0) >= S41_DISP_FILL_SLICE_MS) break;',
    demandwarm_cap: '    if (s41DispRecordsStarted >= S41_DISP_RECORDS_MAX) return null;',   /* PART A ADDENDUM (RULING-ITEM2 R2) */
    drawEntry_cA1_cA5_cA6: '  function draw(ctx) {', cA2: '        s41DispShotDeadline = 0; s41DispShotAttempted = false;',
  };
  const res = Object.entries(anchors).map(([k, a]) => ({ kind: k, r20: prodNow.split(a).length - 1, head: headSrc.split(a).length - 1 }));
  out.anchors = res;
  for (const r of res) console.log(`    anchor ${r.kind}: r20 ${r.r20} | LF HEAD ${r.head}`);
  check('every served-mutation anchor greps exactly 1 on the r20 product (comment-only edits moved none)', res.every((r) => r.r20 === 1), res.filter((r) => r.r20 !== 1));
}

/* ---------- (h) analyzer unit tests on SYNTHETIC rows (labelled synthetic; not measurements) ---------- */
{
  const now = new Date().toISOString();
  const load = (f) => ({ chromeExeBeforeLaunch: 0, pre10s: { foreignPct: f, systemPct: f, ownPct: 0 }, arm: { foreignPct: f, systemPct: f, ownPct: 0 }, loaded: f > 60 });
  const a4row = (secs, strips, recBytes, totalMiB, pps, l30) => ({ criterion: 'A4', pageErrors: 0, launchedFlagsOk: true, paintsPerSec: pps, secs, chromeExeBeforeLaunch: 0, displayRefresh: { hz: 60 },
    product: { instrument: { totalBytes: totalMiB * 1048576, recordBytes: recBytes, lateBytes: totalMiB * 1048576 - recBytes, recordAllocations: strips }, lateEvictedDelta: 0 },
    a4r20: { MEASURED_twoFigureMiB: totalMiB, PROJECTED_sixFigureMiB_x3_notMeasured: +(totalMiB * 3).toFixed(3), strips, recordBytes: recBytes, lateBytes: totalMiB * 1048576 - recBytes, last30: l30, armSecs: secs, paintsPerSec: pps } });
  const a7row = (p95) => ({ criterion: 'A7', pageErrors: 0, launchedFlagsOk: true, p95, max: p95 * 2, slicesTimed: 500, status: p95 <= 4 ? 'GREEN-ARM' : 'OVER-LINE-ARM', displayRefresh: { hz: 60 } });
  const R = (c, tag, tree, control, row, f = 10, extra = {}) => ({ c, tag, tree, control, phone: false, exit: 0, began: now, load: load(f), row, ...extra });
  const syn = [
    R('A4', 'A4-head-main-mf50s', 'head', '', a4row(50, 331, 22172760, 21.146, 40, null)),
    R('A4', 'A4-head-main-p1', 'head', '', a4row(150, 364, 22730460, 21.677, 40, { lateEvictedDelta: 0, observedGrowthPct: 0 })),
    R('A4', 'A4-r20-main-p1', 'r20', '', a4row(150, 2, 260640, 23.99, 38, { lateEvictedDelta: 700, observedGrowthPct: -0.01 })),
    R('A4', 'A4-r20-budgetup-cA4', 'r20', 'budgetup', a4row(150, 2, 260640, 34.2, 38, { lateEvictedDelta: 0, observedGrowthPct: 2 })),
    ...[3.1, 5.2, 6.0, 3.9, 4.4].map((p, k) => R('A7', 'A7-r20-nodeadlineforcewant-mf' + (k + 1), 'r20', 'nodeadlineforcewant', a7row(p))),
    ...[2.0, 2.1, 2.2, 2.3, 2.4].map((p, k) => R('A7', 'A7-r20-main-arm' + (k + 1), 'r20', '', a7row(p), k === 0 ? 75 : 10)),
  ];
  const f1 = join(B, '_synthetic-rows-A.jsonl'); writeFileSync(f1, syn.map((x) => JSON.stringify(x)).join('\n') + '\n');
  const run = (f) => spawnSync(process.execPath, [join(B, 'analyze-la-r20.mjs')], { env: { ...process.env, VROWS: f }, encoding: 'utf8' }).stdout;
  const o1 = run(f1);
  out.syntheticA = o1.split('\n').filter((l) => /A4|A7/.test(l));
  check('analyzer (synthetic): HEAD 50 s arm with 331 strips -> item-1 must-fail FIRED (unsaturated, never delta-valid)', /A4 item-1 must-fail \(HEAD 50 s arm unsaturated\): GREEN \(must-fail fired\)/.test(o1));
  check('analyzer (synthetic): r20 23.99 MiB MEASURED -> PROJECTED 71.97 <= 72.0 GREEN with cA4 budgetup 34.2 MiB -> 102.6 > 72.0 FIRED', /A4 desktop-4x \(72\.0 MiB line, R20-1\): GREEN/.test(o1) && /FIRED: the A4 line reads RED under budgetup/.test(o1));
  check('analyzer (synthetic): every A4 row prints MEASURED and PROJECTED labelled', /MEASURED two-figure .* MiB \/ PROJECTED six-figure \(x3, not measured\)/.test(o1));
  check('analyzer (synthetic): DELTA row valid only on the saturated HEAD arm (364 strips / 22730460 B)', /r20 - HEAD = /.test(o1));
  check('analyzer (synthetic): A7 must-fail 2 of 5 over 4.0 -> FIRED; the LOADED fixed arm makes the 5-arm sample NOT REACHED (never GREEN)', /A7 desktop-4x \(R20-2\): NOT REACHED/.test(o1) && /FIRED \(the A7 gate reads RED on the must-fail set/.test(o1));
  const syn2 = syn.map((x) => x.c === 'A4' && x.control === 'budgetup' ? { ...x, row: a4row(150, 2, 260640, 23.9, 38, null) } : x.c === 'A7' && x.control ? { ...x, row: a7row(3.0) } : x);
  const f2 = join(B, '_synthetic-rows-B.jsonl'); writeFileSync(f2, syn2.map((x) => JSON.stringify(x)).join('\n') + '\n');
  const o2 = run(f2);
  out.syntheticB = o2.split('\n').filter((l) => /A4|A7/.test(l));
  check('analyzer (synthetic): budgetup at 23.9 MiB (71.7 <= 72) -> cA4 DID NOT FIRE -> A4 INVALID (never GREEN)', /A4 desktop-4x \(72\.0 MiB line, R20-1\): INVALID \(cA4 budgetup: DID NOT FIRE/.test(o2));
  check('analyzer (synthetic): A7 must-fail 0 of 5 over -> DID NOT FIRE -> A7 INVALID + escalation (E2)', /A7 desktop-4x \(R20-2\): INVALID \(must-fail: DID NOT FIRE/.test(o2));
  check('analyzer (synthetic): FLAGGED list carries every INVALID / NOT REACHED clause', /\[STATIC SELF-CHECK\] FLAGGED .*A4 desktop-4x.*INVALID/.test(o2));
  for (const f of [f1, f2]) if (existsSync(f)) unlinkSync(f);
  /* the round-19 rows through the r20 analyzer: classification only */
  const o3 = spawnSync(process.execPath, [join(B, 'analyze-la-r20.mjs')], { env: { ...process.env, VROWS: join(ROOT, 'output/perf-s45-20260913/round19/build/layer-a/rows.jsonl'), VRTREE: 'r19' }, encoding: 'utf8' }).stdout;
  out.round19RowsThroughR20Analyzer = o3.split('\n').filter((l) => /A4|A7/.test(l)).map((l) => l.slice(0, 900));
  check('analyzer on the ROUND-19 rows: HEAD 50 s arms (331 strips) are never delta-valid and no r19 arm passes U3 without a last-30-s window', /A4 desktop-4x \(72\.0 MiB line, R20-1\): INVALID/.test(o3) && !/r19 - HEAD|r20 - HEAD/.test(o3));
}

/* ---------- (i) node --check every changed / new script ---------- */
for (const f of ['tools/s45/_probe-dispagree.mjs', 'tools/s41/_probe-s44.mjs', ...['a1c', 'a2c', 'a3c', 'a4c', 'a5c', 'a6c', 'a7c'].map((n) => `output/perf-s45-20260913/round20/build/${n}-r20.mjs`), ...['lib-r20', 'la-run-r20', 'gates-r20', 'analyze-la-r20', 'selfcheck-r20'].map((n) => `output/perf-s45-20260913/round20/build/${n}.mjs`)]) {
  const r = spawnSync(process.execPath, ['--check', join(ROOT, f)], { encoding: 'utf8' });
  check('node --check ' + f, r.status === 0, (r.stderr || '').split('\n')[0]);
}
writeFileSync(join(B, 'selfcheck-r20.out.json'), JSON.stringify(out, null, 1));
console.log(`SELFCHECK ${fails ? 'FAIL' : 'PASS'}: ${out.checks.length - fails} of ${out.checks.length} checks pass`);
process.exit(fails ? 1 : 0);
