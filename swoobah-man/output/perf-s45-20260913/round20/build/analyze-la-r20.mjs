/* Round 20: LAYER A clause verdicts from build/layer-a/rows.jsonl under criterion v7 (BRIEF-R20 section 2)
 * and USER-RULINGS-R20. Every verdict is computed from the rows; nothing is typed in by hand.
 *   - INVALID = NOT MEASURED: no row, after the stop mark, page errors, launched Chrome flags not read back
 *     OK (MINOR 6), unattributed rAF gap > 250 ms in the measured window.
 *   - LOADED LAW: a launch with foreign CPU > 60 % (10 s before or over the arm) is LOADED. Timing clauses
 *     (A1 A2 A5 A6 A7): neither pass nor fail; a clause that lacks enough non-LOADED arms is NOT REACHED.
 *     Count clauses (A3 A4): still scored, marked LOADED.
 *   - A4 (R20-1, E1 = YES): line 72.0 MiB on PROJECTED six-figure = MEASURED two-figure x 3, unit MiB; the
 *     HEAD leg is a DELTA row (informational, INVALID when the HEAD arm is unsaturated); U3 as ruled; cA4 =
 *     budgetup read on the SAME instrument must exceed 72.0, else A4 INVALID. MEASURED and PROJECTED are
 *     printed on every A4 and cA4 row, labelled; a PROJECTED number is never written as measured.
 *   - A7 (R20-2): 5 fixed arms, RED at 2 of 5 over 4.0 ms; must-fail = 5 nodeadlineforcewant arms reading
 *     p95 > 4.0 in >= 2 of 5 (the gate itself RED); the 20 ms line is retired.
 *   - Reporting law: nothing missing, INVALID, LOADED or NOT REACHED is summarised as green.
 * Env VROWS=<rows.jsonl> runs a STATIC SELF-CHECK on another rows file: printed only, never logged. */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { BUILD, log, STOP_MARK } from './lib-r20.mjs';
const OUT = join(BUILD, 'layer-a');
const DRY = !!process.env.VROWS;
const ROWSF = process.env.VROWS || join(OUT, 'rows.jsonl');
const rows = existsSync(ROWSF) ? readFileSync(ROWSF, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
const stopMark = DRY ? Infinity : STOP_MARK;
const late = (x) => Date.parse(x.began) > stopMark;
const TREE_R = process.env.VRTREE || 'r20';   /* the self-check reads round-19 rows, whose tree is 'r19' */
const sfx = (x, s) => new RegExp(s.replace(/[-]/g, '\\-') + '(-rerun)?$').test(x.tag);
const pickAll = (c, tree, control, phone, suffix) => rows.filter((x) => x.c === c && x.tree === tree && x.control === (control || '') && x.phone === !!phone && (!suffix || sfx(x, suffix)))
  .sort((a, b) => Date.parse(b.began) - Date.parse(a.began));
const isLoaded = (x) => !!(x && x.load && x.load.loaded);
const invalidWhy = (x, gapExempt) => { if (!x) return 'no arm'; if (x.notReached) return 'NOT REACHED (' + x.notReached + ')'; if (!x.row) return 'no row (exit ' + x.exit + ')'; if (late(x)) return 'after stop mark';
  if (x.row.pageErrors > 0) return 'page errors ' + x.row.pageErrors; if (!DRY && x.row.launchedFlagsOk !== true) return 'launched Chrome flags not read back OK (MINOR 6)';
  if (!DRY && !(x.load && x.load.pre10s && typeof x.load.arm?.foreignPct === 'number')) return 'LOADED law not measured';
  if (!gapExempt && typeof x.row.maxRafGapMsLast10 === 'number' && x.row.maxRafGapMsLast10 > 250) return 'rAF gap ' + x.row.maxRafGapMsLast10 + ' ms > 250 in the measured window'; return null; };
/* the arm a timing clause uses: newest valid non-LOADED; else report why */
const bestTiming = (list) => list.find((x) => !invalidWhy(x) && !isLoaded(x)) || null;
const whyNone = (list) => !list.length ? 'NOT REACHED (no arm)' : list.every((x) => !invalidWhy(x) && isLoaded(x)) ? 'NOT REACHED (LOADED: ' + list.map((x) => x.tag + ' foreign ' + x.load.pre10s.foreignPct + '/' + x.load.arm.foreignPct + ' %').join('; ') + ')' : 'INVALID (' + list.map((x) => x.tag + ': ' + (invalidWhy(x) || (isLoaded(x) ? 'LOADED' : '?'))).join('; ') + ')';
const ctx = (x) => x && x.row ? `[chrome.exe ${x.row.chromeExeBeforeLaunch}, ${x.row.displayRefresh && x.row.displayRefresh.hz} Hz, ${x.row.paintsPerSec} paints/s, foreign pre ${x.load?.pre10s?.foreignPct ?? 'n/a'} % arm ${x.load?.arm?.foreignPct ?? 'n/a'} %${isLoaded(x) ? ' LOADED' : ''}]` : '[no row]';
const V = {};
const flagged = [];   /* every RED / INVALID / LOADED / NOT REACHED, for the FINAL STATUS line */
function say(clause, status, detail) { V[clause] = { status, detail }; if (!/^(GREEN|N-A)/.test(status) || /LOADED|NOT REACHED|INVALID|RED/.test(status)) flagged.push(clause + ': ' + status); const line = `LAYER-A VERDICT ${clause}: ${status} - ${detail}`; if (DRY) console.log('[STATIC SELF-CHECK, not a measurement] ' + line); else log(line); }

/* ---------------- A1 (timing) ---------------- */
{
  const pairs = [];
  for (let p = 1; p <= 7; p++) {
    const ml = pickAll('A1', TREE_R, '', false, '-p' + p), nl = pickAll('A1', TREE_R, 'nocache', false, '-p' + p), hl = pickAll('A1', 'head', '', false, '-p' + p);
    if (!ml.length && !nl.length && !hl.length) continue;
    const m = bestTiming(ml), n = bestTiming(nl), h = bestTiming(hl);
    if (!m || !n || !h) { pairs.push({ p, status: !m ? whyNone(ml) : !n ? whyNone(nl) : whyNone(hl) }); continue; }
    const L = m.row.last10, bound = 1.25 * n.row.last10.firstDemandPerSec;
    const i = L.lateFillPerSec <= bound, ii = L.lateFillPerSec < m.row.first10.lateFillPerSec, iii = L.nonFillOffPaintPerSec === 0;
    const bare = L.lateFillPerSec === 0 && !(m.row.product.lateEvictedDelta > 0);
    pairs.push({ p, status: bare ? 'INVALID (bare arm)' : (i && ii && iii ? 'GREEN' : 'RED'), fills: L.lateFillPerSec, bound: +bound.toFixed(2), first10Fills: m.row.first10.lateFillPerSec, nonFill: L.nonFillOffPaintPerSec, ctx: ctx(m), headAbsent: h.row.absent });
  }
  const mainR = pickAll('A1', TREE_R, '', false).filter((x) => !invalidWhy(x) && !isLoaded(x)).map((x) => x.row), mainH = pickAll('A1', 'head', '', false).filter((x) => !invalidWhy(x) && !isLoaded(x)).map((x) => x.row);
  const avg = (a, f) => a.length ? a.reduce((s, r) => s + f(r), 0) / a.length : 0;
  const fire = (list, base) => { const c = bestTiming(list); if (!c) return { fired: false, why: whyNone(list) }; const d = c.row.last10.nonFillOffPaintPerSec - avg(base, (r) => r.last10.nonFillOffPaintPerSec); const exp = 3 * c.row.paintsPerSec; return { fired: Math.abs(d - exp) <= 0.25 * exp && d > 0, delta: +d.toFixed(2), expected: +exp.toFixed(2), ctx: ctx(c) }; };
  const f1 = fire(pickAll('A1', TREE_R, 'cA1'), mainR), f1h = fire(pickAll('A1', 'head', 'cA1'), mainH);
  const valid = pairs.filter((x) => x.status === 'GREEN' || x.status === 'RED');
  const st = valid.some((x) => x.status === 'RED') ? 'RED' : (!f1.fired || !f1h.fired) ? 'INVALID (control cA1 did not fire on both trees: r20 ' + (f1.why || f1.fired) + ', HEAD ' + (f1h.why || f1h.fired) + ')' : valid.length >= 5 ? 'GREEN (5 of 5 valid interleaved pairs, cA1 fired on both trees)' : pairs.some((x) => /LOADED/.test(x.status)) ? `NOT REACHED (${valid.length} of 5 valid pairs; LOADED arms)` : `INVALID (${valid.length} of 5 valid interleaved pairs)`;
  say('A1 desktop-4x', st, `pairs ${JSON.stringify(pairs)} | cA1 r20 ${JSON.stringify(f1)} | cA1 HEAD ${JSON.stringify(f1h)}`);
}
/* ---------------- phone census (vacuity law N = 20) -> A1 / A5 / A6 phone ---------------- */
{
  const ph = pickAll('A1', TREE_R, '', true)[0], phh = pickAll('A1', 'head', '', true)[0];
  const cen = (x) => x && x.row && x.row.phoneCensus;
  const one = (x, t) => { const inv = invalidWhy(x, true); if (inv) return { tree: t, status: inv }; const c = cen(x); const n = c && typeof c.residentTotal === 'number' ? c.residentTotal : null;
    return { tree: t, census: n === null ? 'residentCells absent on this tree (typeof undefined)' : n, status: n === null ? 'N-A (census field absent; 0 resident display cells by asserted absence)' : n < 20 ? `N-A (census ${n} < 20)` : `MEASURABLE (census ${n} >= 20)`, ctx: ctx(x) }; };
  const a = one(ph, TREE_R), b = one(phh, 'head');
  const st = /^(N-A)/.test(a.status) && /^(N-A)/.test(b.status) ? `N-A by the vacuity law (census r20 ${a.census}, HEAD ${b.census})` : /MEASURABLE/.test(a.status + b.status) ? 'MEASURABLE - the phone clauses must be run as their own launches (NOT REACHED here)' : 'NOT REACHED / INVALID (' + a.status + ' | ' + b.status + ')';
  for (const cl of ['A1 phone-4x', 'A5 phone-4x', 'A6 phone-4x']) say(cl, st, JSON.stringify({ r20: a, head: b }));
}
/* ---------------- A2 (timing) ---------------- */
{
  const res = [];
  for (let p = 1; p <= 3; p++) {
    const ml = pickAll('A2', TREE_R, 'split', false, '-p' + p), cl = pickAll('A2', TREE_R, 'splitnocache', false, '-p' + p);
    if (!ml.length && !cl.length) continue;
    const m = bestTiming(ml), c = bestTiming(cl);
    if (!m || !c) { res.push({ p, status: !m ? whyNone(ml) : whyNone(cl) }); continue; }
    const L = m.row.last10, CL = c.row.last10, w = m.row.split.win || {}, cw = c.row.split.win || {};
    const demands = Object.values(w).reduce((s, v) => s + v, 0);
    const bodyPct = 100 * L.productDirectBodyPerPaint / CL.productDirectBodyPerPaint, rimPct = 100 * L.productDirectRimPerPaint / CL.productDirectRimPerPaint;
    const evPct = 100 * (w.evicted || 0) / Math.max(1, demands);
    const as1 = (cw.hit || 0) === 0;
    const compPer = CL.productDirectBodyPerPaint + CL.productDirectRimPerPaint, mainPer = L.lateHitsPerPaint + L.productDirectBodyPerPaint + L.productDirectRimPerPaint;
    const as2 = Math.abs(compPer - mainPer) <= 0.10 * mainPer;
    res.push({ p, status: !as1 || !as2 ? 'INVALID (comparator assertion failed)' : (bodyPct <= 41 && rimPct <= 41 && evPct <= 1 ? 'GREEN' : 'RED'), bodyPct: +bodyPct.toFixed(2), rimPct: +rimPct.toFixed(2), evictedPct: +evPct.toFixed(3),
      splitPaintsPerSec: m.row.paintsPerSec, comparatorPaintsPerSec: c.row.paintsPerSec, ctx: ctx(m) + ' / ' + ctx(c) });
  }
  const base = pickAll('A2', TREE_R, 'split').filter((x) => !invalidWhy(x) && !isLoaded(x)).map((x) => x.row);
  const avg = (f) => base.length ? base.reduce((s, r) => s + f(r), 0) / base.length : 0;
  const cb = bestTiming(pickAll('A2', TREE_R, 'cA2')), cr = bestTiming(pickAll('A2', TREE_R, 'cA2rim'));
  const fb = cb ? { delta: +(cb.row.last10.productDirectBodyPerPaint - avg((r) => r.last10.productDirectBodyPerPaint)).toFixed(3), K: 3 } : null;
  const fr = cr ? { delta: +(cr.row.last10.productDirectRimPerPaint - avg((r) => r.last10.productDirectRimPerPaint)).toFixed(3), K: 3 } : null;
  const fired = (f) => f && Math.abs(f.delta - 3) <= 0.5;
  const h = pickAll('A2', 'head', '')[0];
  const valid = res.filter((x) => x.status === 'GREEN' || x.status === 'RED');
  const st = valid.some((x) => x.status === 'RED') ? 'RED' : !fired(fb) || !fired(fr) ? 'INVALID (cA2/cA2rim did not move the product counter by K, or NOT REACHED)' : valid.length >= 1 && res.every((x) => x.status === 'GREEN') ? `GREEN (${valid.length} valid pair(s))` : res.some((x) => /LOADED|NOT REACHED/.test(x.status)) ? 'NOT REACHED (LOADED / missing pairs)' : 'INVALID';
  say('A2 desktop-4x', st, `pairs ${JSON.stringify(res)} | cA2 body ${JSON.stringify(fb)} ${ctx(cb)} | cA2rim ${JSON.stringify(fr)} ${ctx(cr)} | HEAD ${h && h.row ? 'N-A asserted absence ' + JSON.stringify(h.row.absent) : 'no row'} ${ctx(h)}`);
}
/* ---------------- A3 (count, forcewant + sweep in the SAME arm) ---------------- */
{
  const a3all = pickAll('A3', TREE_R, 'a3force');
  const m = a3all.find((x) => x.row && x.row.product.lateEvictedDelta > 0 && !invalidWhy(x, true)) || a3all[0], h = pickAll('A3', 'head', '')[0];
  const inv = invalidWhy(m, true);
  const la = m && m.row && m.row.lateAttrib, ev = m && m.row ? m.row.product.lateEvictedDelta : null;
  const zero = la && la.lateFillInPaint === 0 && la.lateReserveInPaint === 0 && la.lateAnyInPaint === 0;
  const st0 = inv ? 'INVALID (' + inv + ')' : !(ev > 0) ? 'INVALID (lateEvicted 0 in the forcewant arm)' : zero ? 'GREEN' : 'RED';
  const st = st0 + (m && isLoaded(m) ? ' (LOADED: count clause, scored)' : '');
  say('A3 desktop-4x', st, `arms [${a3all.map((x) => x.tag + ' evicted ' + (x.row && x.row.product.lateEvictedDelta)).join(', ')}]; gate arm ${m && m.tag}: lateEvicted ${ev}, lateAttrib ${JSON.stringify(la)} ${ctx(m)} | HEAD ${h && h.row ? 'asserted absence of the late counters ' + JSON.stringify(h.row.absent) : 'no row'} ${ctx(h)}`);
}
/* ---------------- A4 (count; R20-1, U3 as decided in item 1d, E1 = YES) ---------------- */
{
  const LINE = 72.0, HEAD_STRIPS = 364, HEAD_BYTES = 22730460;
  const mp = (x) => { const a = x && x.row && x.row.a4r20; if (a) return a; const P = x && x.row && x.row.product; if (!P) return null;   /* round-19 rows carry no a4r20: rebuilt from the same instrument */
    const I = P.instrument || {}; const m = (I.totalBytes || 0) / 1048576; return { MEASURED_twoFigureMiB: +m.toFixed(3), PROJECTED_sixFigureMiB_x3_notMeasured: +(m * 3).toFixed(3), strips: I.recordAllocations, recordBytes: I.recordBytes, lateBytes: I.lateBytes, last30: null, armSecs: x.row.secs, paintsPerSec: x.row.paintsPerSec, fromRound19Row: true }; };
  const lab = (a) => a ? `MEASURED two-figure ${a.MEASURED_twoFigureMiB} MiB / PROJECTED six-figure (x3, not measured) ${a.PROJECTED_sixFigureMiB_x3_notMeasured} MiB` : 'no instrument';
  const headSat = (x) => { const a = mp(x); if (!a) return { sat: false, why: 'no row' }; const long = (a.armSecs || 0) >= 149; const strips = a.strips === HEAD_STRIPS, bytes = a.recordBytes === HEAD_BYTES;
    return { sat: long && strips && bytes, why: `armSecs ${a.armSecs} (>= 150 ${long}), strips ${a.strips} (== ${HEAD_STRIPS} ${strips}), recordBytes ${a.recordBytes} (== ${HEAD_BYTES} ${bytes})` }; };
  const u3r = (x, h) => { const a = mp(x); if (!a) return { ok: false, why: 'no row' }; const long = (a.armSecs || 0) >= 149; const l30 = a.last30;
    const cap = !!(l30 && l30.lateEvictedDelta > 0), flat = !!(l30 && typeof l30.observedGrowthPct === 'number' && l30.observedGrowthPct < 1);
    const hp = h && h.row ? h.row.paintsPerSec : null, rp = x.row.paintsPerSec; const parity = hp !== null && Math.abs(rp - hp) <= 0.25 * Math.max(rp, hp);
    return { ok: long && (cap || flat) && parity, why: `armSecs ${a.armSecs} (>= 150 ${long}); last30 lateEvicted +${l30 ? l30.lateEvictedDelta : 'n/a'} (at the cap ${cap}) / growth ${l30 ? l30.observedGrowthPct : 'n/a'} % (< 1 % ${flat}); paints/s ${rp} vs paired HEAD ${hp} (within 25 % ${parity})` }; };
  const res = [];
  for (const p of [1, 2, 3]) {
    const r = pickAll('A4', TREE_R, '', false, '-p' + p)[0], h = pickAll('A4', 'head', '', false, '-p' + p)[0];
    if (!r && !h) continue;
    const ir = invalidWhy(r, true), ih = invalidWhy(h, true);
    const rowOut = { p, r20: r ? { tag: r.tag, a4: mp(r), ctx: ctx(r) } : null, head: h ? { tag: h.tag, a4: mp(h), ctx: ctx(h) } : null };
    if (ir) { rowOut.status = 'INVALID r20 arm (' + ir + ')'; res.push(rowOut); continue; }
    const u = u3r(r, ih ? null : h); rowOut.u3 = u.why;
    if (!u.ok) { rowOut.status = 'INVALID (U3: ' + u.why + ')'; res.push(rowOut); continue; }
    const a = mp(r); rowOut.status = (a.PROJECTED_sixFigureMiB_x3_notMeasured <= LINE ? 'GREEN' : 'RED') + ` (${lab(a)} vs line ${LINE} MiB)` + (isLoaded(r) ? ' LOADED (count clause, scored)' : '');
    /* the DELTA row: informational, never gating; INVALID when the HEAD arm is unsaturated */
    const hs = h && !ih ? headSat(h) : { sat: false, why: ih || 'no HEAD arm' };
    if (!hs.sat) rowOut.delta = 'INVALID (HEAD arm unsaturated: ' + hs.why + ')';
    else { const hp = mp(h).PROJECTED_sixFigureMiB_x3_notMeasured, rp = a.PROJECTED_sixFigureMiB_x3_notMeasured; rowOut.delta = `r20 - HEAD = ${(rp - hp).toFixed(3)} MiB (${(100 * (rp - hp) / hp).toFixed(1)} %) on the PROJECTED six-figure numbers; HEAD ${lab(mp(h))} (informational)`; }
    res.push(rowOut);
  }
  /* item-1 must-fail: the HEAD 50 s arm must read UNSATURATED, never delta-valid */
  const mf = pickAll('A4', 'head', '', false, '-mf50s')[0];
  const mfs = mf ? (invalidWhy(mf, true) ? 'INVALID (' + invalidWhy(mf, true) + ')' : (() => { const s = headSat(mf); return s.sat ? 'DID NOT FIRE (a 50 s HEAD arm read saturated: ' + s.why + ')' : 'FIRED: reported unsaturated, never delta-valid (' + s.why + '; ' + lab(mp(mf)) + ')'; })()) : 'NOT REACHED';
  /* cA4 = budgetup on the SAME instrument (E1 = YES); a constant-only check is INVALID by construction here */
  const c4 = pickAll('A4', TREE_R, 'budgetup')[0], c4h = pickAll('A4', 'head', 'budgetup')[0];
  let c4s;
  if (!c4) c4s = 'NOT REACHED';
  else if (invalidWhy(c4, true)) c4s = 'INVALID (' + invalidWhy(c4, true) + ')';
  else { const a = mp(c4); const measured = a && a.lateBytes > 0 && a.MEASURED_twoFigureMiB > 0;
    c4s = !measured ? 'INVALID (instrument read no late bytes - not a measurement)' : a.PROJECTED_sixFigureMiB_x3_notMeasured > LINE ? `FIRED: the A4 line reads RED under budgetup (${lab(a)} > ${LINE} MiB)` : `DID NOT FIRE (${lab(a)} <= ${LINE} MiB)`; }
  const c4hs = c4h ? (c4h.naRow ? 'N-A asserted absence (budgetup anchor greps ' + c4h.naRow.anchorGrep + ' on LF HEAD)' : c4h.row ? lab(mp(c4h)) : 'INVALID (' + invalidWhy(c4h, true) + ')') : 'NOT REACHED';
  const fw = pickAll('A4', TREE_R, 'cA4')[0];
  const valid = res.filter((x) => /^(GREEN|RED)/.test(x.status || ''));
  const st = valid.some((x) => /^RED/.test(x.status)) ? 'RED' : !/^FIRED/.test(c4s) ? 'INVALID (cA4 budgetup: ' + c4s + ')' : valid.length >= 1 ? `GREEN (${valid.length} valid r20 arm(s) <= ${LINE} MiB PROJECTED; cA4 fired)` : 'INVALID (no r20 arm met U3: ' + res.map((x) => x.status).join(' | ') + ')';
  say('A4 desktop-4x (72.0 MiB line, R20-1)', st, `arms ${JSON.stringify(res)} | cA4 budgetup r20: ${c4s} ${ctx(c4)} | cA4 budgetup HEAD: ${c4hs} | forcewant+sweep (reported only, not the must-fail): ${fw ? lab(mp(fw)) + ' ' + ctx(fw) : 'not run'}`);
  say('A4 item-1 must-fail (HEAD 50 s arm unsaturated)', /^FIRED/.test(mfs) ? 'GREEN (must-fail fired)' : mfs, mf ? ctx(mf) : '');
  say('A4 phone', 'N-A (U5 PERMANENT DOCUMENTED N-A: 0 resident phone display cells on both trees)', 'no phone A4 line (BRIEF-R20 R20-1)');
}
/* ---------------- A5 / A6 (timing, desktop) ---------------- */
for (const [C, ctl, f, lim, labl] of [['A5', 'cA5', (r) => r.last10.toDataURLPerSec, 0, 'toDataURL/s'], ['A6', 'cA6', (r) => Math.max(r.last10.readbackMpxInPerSec, r.last10.readbackMpxOffPerSec), 0.05, 'max(in,off) read-back Mpx/s']]) {
  const ml = pickAll(C, TREE_R, '', false), hl = pickAll(C, 'head', '', false), cl = pickAll(C, TREE_R, ctl, false), chl = pickAll(C, 'head', ctl, false);
  const m = bestTiming(ml), h = bestTiming(hl), c = bestTiming(cl), ch = bestTiming(chl);
  const val = (x) => x && x.row ? f(x.row) : null;
  const firedR = c && m && val(c) > lim && val(c) > val(m), firedH = ch && h && val(ch) > lim && val(ch) > val(h);
  const missing = [[ml, m, 'r20'], [hl, h, 'HEAD'], [cl, c, ctl + ' r20'], [chl, ch, ctl + ' HEAD']].filter((q) => !q[1]).map((q) => q[2] + ': ' + whyNone(q[0]));
  const st = missing.length ? (missing.every((q) => /LOADED|no arm/.test(q)) ? 'NOT REACHED (' + missing.join('; ') + ')' : 'INVALID (' + missing.join('; ') + ')') : !(firedR && firedH) ? 'INVALID (control did not fire on both trees)' : (val(m) <= lim ? 'GREEN' : 'RED');
  say(`${C} desktop-4x`, st, `${labl}: r20 ${val(m)} ${ctx(m)}, HEAD ${val(h)} ${ctx(h)} | ${ctl} r20 ${val(c)} ${ctx(c)}, HEAD ${val(ch)} ${ctx(ch)}`);
}
/* ---------------- A7 (timing; R20-2) ---------------- */
{
  const okArm = (x) => !invalidWhy(x, true) && !isLoaded(x) && /ARM$/.test(x.row.status);
  const armsAll = pickAll('A7', TREE_R, ''), mfAll = pickAll('A7', TREE_R, 'nodeadlineforcewant');
  const sum = (x) => ({ tag: x.tag, p95: x.row && x.row.p95, max: x.row && x.row.max, n: x.row && x.row.slicesTimed, status: x.row ? x.row.status : (x.notReached || 'no row'), loaded: isLoaded(x), inv: invalidWhy(x, true), hz: x.row && x.row.displayRefresh && x.row.displayRefresh.hz, sweepSteps: x.row && x.row.sweepSteps });
  const valid = armsAll.filter(okArm).slice(0, 5), over = valid.filter((a) => a.row.p95 > 4.0);
  const mfValid = mfAll.filter(okArm).slice(0, 5), mfOver = mfValid.filter((a) => a.row.p95 > 4.0);
  const mfFired = mfOver.length >= 2;
  const mfSt = mfFired ? `FIRED (the A7 gate reads RED on the must-fail set: p95 > 4.0 ms in ${mfOver.length} of ${mfValid.length})` : mfValid.length >= 5 ? `DID NOT FIRE (p95 > 4.0 ms in ${mfOver.length} of 5) -> A7 INVALID + escalation (E2)` : mfAll.length ? `NOT REACHED (${mfValid.length} of 5 valid must-fail arms; ${mfAll.filter((x) => !okArm(x)).map((x) => x.tag + ':' + (invalidWhy(x, true) || (isLoaded(x) ? 'LOADED' : x.row.status))).join(', ')})` : 'NOT REACHED (no must-fail arm)';
  const h = pickAll('A7', 'head', '')[0];
  const st = !mfFired ? 'INVALID (must-fail: ' + mfSt + ')' : valid.length < 5 ? `NOT REACHED / INVALID (${valid.length} of 5 fixed arms valid and not LOADED)` : over.length >= 2 ? 'RED' : `GREEN (${valid.length} arms, ${over.length} over 4.0 ms; must-fail fired)`;
  say('A7 desktop-4x (R20-2)', st, `fixed arms ${JSON.stringify(armsAll.map(sum))} | must-fail nodeadline+forcewant+sweep: ${mfSt} ${JSON.stringify(mfAll.map(sum))} | HEAD ${h && h.row ? h.row.status : 'no row'}`);
}
/* ---------------- ITEM 5 over every r20 arm ---------------- */
{
  const withMiss = rows.filter((x) => x.tree === TREE_R && x.row && x.row.r19 && x.row.r19.lateMissesArm > 0);
  const bad = withMiss.filter((x) => x.row.r19.walkItersInPaint !== 0);
  const neq = rows.filter((x) => x.tree === TREE_R && x.row && x.row.r19 && x.row.r19.cachedEqualsWalked === false);
  say('ITEM 5 in-paint walk over LAYER A arms', withMiss.length ? (bad.length ? 'RED' : `GREEN (${withMiss.length} arms scored)`) : 'NOT REACHED', `${withMiss.length} r20 arms with late misses > 0; in-paint walk != 0 on ${bad.length} (${bad.map((x) => x.tag + ':' + x.row.r19.walkItersInPaint).join(', ')})`);
  say('ITEM 5 recordBytesCached == harness-walked allocated bytes (end of arm)', rows.some((x) => x.row && x.row.r19 && x.row.r19.cachedEqualsWalked !== null) ? (neq.length ? 'RED' : 'GREEN (scored on every r20 arm)') : 'NOT REACHED', `unequal on ${neq.length} arm(s): ${neq.map((x) => x.tag).join('; ')}`);
}
say('R1 phone', 'N-A (U5 PERMANENT DOCUMENTED N-A)', 'not launched by ruling');
const loadedArms = rows.filter(isLoaded).map((x) => x.tag + ' (foreign pre ' + x.load.pre10s.foreignPct + ' % / arm ' + x.load.arm.foreignPct + ' %)');
const summary = { flagged, loadedArms, clauses: V };
if (DRY) console.log('[STATIC SELF-CHECK] FLAGGED ' + JSON.stringify(flagged));
else { writeFileSync(join(OUT, 'verdicts.json'), JSON.stringify(summary, null, 2)); log('LAYER-A FLAGGED (every RED / INVALID / LOADED / NOT REACHED): ' + (flagged.length ? flagged.join(' || ') : 'none') + ' | LOADED arms: ' + (loadedArms.join('; ') || 'none')); }
