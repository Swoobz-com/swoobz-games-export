/* Round 18 continuation: LAYER A clause verdicts from build/cont/layer-a/rows.jsonl (criterion v5).
 * Every verdict is computed from the rows; nothing is typed in by hand. Writes layer-a/verdicts.json and
 * appends one line per clause to the build log. */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { CONT, log, STOP_MARK } from './lib.mjs';
const OUT = join(CONT, 'layer-a');
const rows = existsSync(join(OUT, 'rows.jsonl')) ? readFileSync(join(OUT, 'rows.jsonl'), 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
const r1rows = existsSync(join(OUT, 'r1-rows.jsonl')) ? readFileSync(join(OUT, 'r1-rows.jsonl'), 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
const late = (x) => Date.parse(x.began) > STOP_MARK;
/* rows with a measurement first, then the latest launch: a relaunch of the same arm supersedes an INVALID no-row attempt */
const pick = (c, tree, control, phone, suffix) => rows.filter((x) => x.c === c && x.tree === tree && x.control === (control || '') && x.phone === !!phone && (!suffix || x.tag.endsWith(suffix))).sort((a, b) => ((b.row ? 1 : 0) - (a.row ? 1 : 0)) || (Date.parse(b.began) - Date.parse(a.began)));
const invalidWhy = (x) => { if (!x || !x.row) return 'no row (exit ' + (x && x.exit) + ')'; if (late(x)) return 'after stop mark'; if (x.row.pageErrors > 0) return 'page errors ' + x.row.pageErrors; return null; };
const ctx = (x) => x && x.row ? `[chrome.exe ${x.row.chromeExeBeforeLaunch}, ${x.row.displayRefresh && x.row.displayRefresh.hz} Hz]` : '[no row]';
const V = {};
function say(clause, status, detail) { V[clause] = { status, detail }; log(`LAYER-A VERDICT ${clause}: ${status} - ${detail}`); }

/* ---------------- A1 ---------------- */
{
  const pairs = []; const notes = [];
  for (let p = 1; p <= 5; p++) {
    const m = pick('A1', 'r18', '', false, '-p' + p)[0], n = pick('A1', 'r18', 'nocache', false, '-p' + p)[0], h = pick('A1', 'head', '', false, '-p' + p)[0];
    const inv = invalidWhy(m) || invalidWhy(n);
    if (inv) { pairs.push({ p, status: 'INVALID', why: inv }); continue; }
    const L = m.row.last10, bound = 1.25 * n.row.last10.firstDemandPerSec;
    /* (ii) read on the SAME instrument in both windows (fill-attributed off-paint draws/s). The r17 verifier's
     * form (first10 total off-paint draws/s, VERDICT.txt:83) is printed beside it as iiR17; the clause uses (ii). */
    const i = L.lateFillPerSec <= bound, ii = L.lateFillPerSec < m.row.first10.lateFillPerSec, iii = L.nonFillOffPaintPerSec === 0, iiR17 = L.lateFillPerSec < m.row.first10.offPaintPerSec;
    const bare = L.lateFillPerSec === 0 && !(m.row.product.lateEvictedDelta > 0);
    const st = bare ? 'INVALID' : (i && ii && iii ? 'GREEN' : 'RED');
    pairs.push({ p, status: st, fills: L.lateFillPerSec, bound: +bound.toFixed(2), noCacheFirstDemand: n.row.last10.firstDemandPerSec, first10Fills: m.row.first10.lateFillPerSec, first10OffPaintR17form: m.row.first10.offPaintPerSec, i, ii, iiR17, iii, nonFill: L.nonFillOffPaintPerSec, evictions: m.row.product.lateEvictedDelta, headRow: h ? (invalidWhy(h) || 'N-A asserted absence ' + JSON.stringify(h.row.absent) + ' nonFillOffPaint/s ' + h.row.last10.nonFillOffPaintPerSec) : 'MISSING', ctx: ctx(m) + ctx(n) + ctx(h) });
  }
  const c1 = pick('A1', 'r18', 'cA1')[0], c1h = pick('A1', 'head', 'cA1')[0];
  const mainR = pick('A1', 'r18', '', false).map((x) => x.row).filter(Boolean), mainH = pick('A1', 'head', '', false).map((x) => x.row).filter(Boolean);
  const avg = (a, f) => a.length ? a.reduce((s, r) => s + f(r), 0) / a.length : 0;
  const fire = (c, base) => { if (!c || !c.row) return { fired: false, why: 'no row' }; const d = c.row.last10.nonFillOffPaintPerSec - avg(base, (r) => r.last10.nonFillOffPaintPerSec); const exp = 3 * c.row.paintsPerSec; return { fired: Math.abs(d - exp) <= 0.1 * exp && d > 0, delta: +d.toFixed(2), expected: +exp.toFixed(2) }; };
  const f1 = fire(c1, mainR), f1h = fire(c1h, mainH);
  const ph = pick('A1', 'r18', '', true)[0], phh = pick('A1', 'head', '', true)[0];
  const allGreen = pairs.length === 5 && pairs.every((x) => x.status === 'GREEN');
  const anyRed = pairs.some((x) => x.status === 'RED');
  const st = !f1.fired || !f1h.fired ? 'INVALID (control cA1 did not fire on both trees)' : anyRed ? 'RED' : allGreen ? 'GREEN' : 'INVALID';
  say('A1 desktop-4x', st, `pairs ${JSON.stringify(pairs)} | cA1 r18 ${JSON.stringify(f1)} ${ctx(c1)} | cA1 HEAD ${JSON.stringify(f1h)} ${ctx(c1h)}`);
  const cen = ph && ph.row && ph.row.phoneCensus;
  say('A1 phone-4x', !ph ? 'NOT-RUN (not scheduled on the saturated box)' : cen && !cen.vacuous ? 'MEASURABLE (see row)' : 'N-A (vacuity law)', `r18 census ${JSON.stringify(cen)} ${ctx(ph)}; HEAD ${phh && phh.row ? 'absent=' + JSON.stringify(phh.row.absent) : 'no row'} ${ctx(phh)}`);
}
/* ---------------- A2 ---------------- */
{
  const res = [];
  for (let p = 1; p <= 3; p++) {
    const m = pick('A2', 'r18', 'split', false, '-p' + p)[0], c = pick('A2', 'r18', 'splitnocache', false, '-p' + p)[0];
    if (!m && !c) continue; /* pair not scheduled in this session */
    const inv = invalidWhy(m) || invalidWhy(c);
    if (inv) { res.push({ p, status: 'INVALID', why: inv }); continue; }
    const L = m.row.last10, CL = c.row.last10, w = m.row.split.win || {}, cw = c.row.split.win || {};
    const demands = Object.values(w).reduce((s, v) => s + v, 0);
    const bodyPct = 100 * L.productDirectBodyPerPaint / CL.productDirectBodyPerPaint, rimPct = 100 * L.productDirectRimPerPaint / CL.productDirectRimPerPaint;
    const evPct = 100 * (w.evicted || 0) / Math.max(1, demands);
    const as1 = (cw.hit || 0) === 0;
    const compPer = CL.productDirectBodyPerPaint + CL.productDirectRimPerPaint, mainPer = L.lateHitsPerPaint + L.productDirectBodyPerPaint + L.productDirectRimPerPaint;
    const as2 = Math.abs(compPer - mainPer) <= 0.10 * mainPer;
    const st = !as1 || !as2 ? 'INVALID (comparator assertion failed)' : (bodyPct <= 41 && rimPct <= 41 && evPct <= 1 ? 'GREEN' : 'RED');
    res.push({ p, status: st, bodyPct: +bodyPct.toFixed(2), rimPct: +rimPct.toFixed(2), evictedPct: +evPct.toFixed(3), classes: w, comparatorHitClass: cw.hit || 0, comparatorPerPaint: +compPer.toFixed(3), mainHitsPlusDirectPerPaint: +mainPer.toFixed(3), ctx: ctx(m) + ctx(c) });
  }
  const base = pick('A2', 'r18', 'split').map((x) => x.row).filter(Boolean);
  const avg = (f) => base.length ? base.reduce((s, r) => s + f(r), 0) / base.length : 0;
  const cb = pick('A2', 'r18', 'cA2')[0], cr = pick('A2', 'r18', 'cA2rim')[0];
  const fb = cb && cb.row ? { delta: +(cb.row.last10.productDirectBodyPerPaint - avg((r) => r.last10.productDirectBodyPerPaint)).toFixed(3), K: 3 } : null;
  const fr = cr && cr.row ? { delta: +(cr.row.last10.productDirectRimPerPaint - avg((r) => r.last10.productDirectRimPerPaint)).toFixed(3), K: 3 } : null;
  const fired = (f) => f && Math.abs(f.delta - 3) <= 0.3;
  const h = pick('A2', 'head', '')[0];
  const st = !fired(fb) || !fired(fr) ? 'INVALID (cA2/cA2rim did not move the product counter by K)' : res.some((x) => x.status === 'RED') ? 'RED' : res.length >= 1 && res.every((x) => x.status === 'GREEN') ? 'GREEN' : 'INVALID';
  say('A2 desktop-4x', st, `pairs ${JSON.stringify(res)} | cA2 body ${JSON.stringify(fb)} ${ctx(cb)} | cA2rim ${JSON.stringify(fr)} ${ctx(cr)} | HEAD ${h && h.row ? 'N-A asserted absence ' + JSON.stringify(h.row.symbols && h.row.symbols.map((s) => s.clause + ': ' + s.status)) : 'no row'} ${ctx(h)}; cA2 on HEAD: asserted absence in writing (s41DispDirectCells grep 0 on 18650781, the counter the control would move does not exist)`);
}
/* ---------------- A3 ---------------- */
{
  const m = pick('A3', 'r18', '')[0], c = pick('A3', 'r18', 'cA3')[0], h = pick('A3', 'head', '')[0], ch = pick('A3', 'head', 'cA3')[0];
  const zero = (x) => x && x.row && x.row.lateAttrib.lateFillInPaint === 0 && x.row.lateAttrib.lateReserveInPaint === 0 && x.row.lateAttrib.lateAnyInPaint === 0;
  const attached = (x) => x && x.row && x.row.lateAttrib.lateFillOffPaint > 0;
  const evict = c && c.row ? c.row.product.lateEvictedLast10 : null;
  const inv = invalidWhy(m) || invalidWhy(c);
  const st = inv ? 'INVALID (' + inv + ')' : !(evict > 0) ? 'INVALID (width-change control produced 0 product evictions in the measured window)' : zero(m) && zero(c) && attached(m) && attached(c) ? 'GREEN' : 'RED';
  say('A3 desktop-4x', st, `main ${JSON.stringify(m && m.row && m.row.lateAttrib)} ${ctx(m)} | cA3 width sweep in window: evictions last10 ${evict}, arm ${c && c.row && c.row.product.lateEvictedDelta}, ${JSON.stringify(c && c.row && c.row.lateAttrib)} ${ctx(c)} | HEAD reads 0 by asserted absence ${JSON.stringify(h && h.row && h.row.absent)} (never offered as proof of attachment) ${ctx(h)}; HEAD cA3 ${JSON.stringify(ch && ch.row && ch.row.lateAttrib)} ${ctx(ch)}`);
  say('ITEM 4 must-fail (width change -> evictions > 0 in the gate arm)', evict > 0 ? 'GREEN' : 'RED', `A3 cA3 arm lateEvicted in the measured last-10 window = ${evict}; arm total ${c && c.row && c.row.product.lateEvictedDelta}; A1 arms with 0 fills and 0 evictions would be INVALID (none counted above)`);
}
/* ---------------- A4 ---------------- */
{
  const res = [];
  for (let p = 1; p <= 2; p++) {
    const h = pick('A4', 'head', '', false, '-p' + p)[0], r = pick('A4', 'r18', '', false, '-p' + p)[0];
    if (!h && !r) continue;
    const inv = invalidWhy(h) || invalidWhy(r);
    if (inv) { res.push({ p, status: 'INVALID', why: inv }); continue; }
    const rp = r.row.product.sixFigureProjectionMb, hp = h.row.product.sixFigureProjectionMb;
    res.push({ p, status: rp <= 65 && rp <= hp ? 'GREEN' : 'RED', r18ProjectionMb: rp, headProjectionMb: hp, r18Instrument: r.row.product.instrument, headInstrument: h.row.product.instrument, headLateHalf: 'asserted absence ' + JSON.stringify(h.row.absent), ctx: ctx(h) + ctx(r) });
  }
  const c4 = pick('A4', 'r18', 'cA4')[0], c4h = pick('A4', 'head', 'cA4')[0], bu = pick('A4', 'r18', 'budgetup')[0];
  const f4 = c4 && c4.row && c4.row.product.sixFigureProjectionMb > 65, f4h = c4h && c4h.row && c4h.row.product.sixFigureProjectionMb > 65;
  const mains = res.filter((x) => x.r18ProjectionMb !== undefined);
  const buDelta = bu && bu.row && mains.length ? +(bu.row.product.sixFigureProjectionMb - mains.reduce((s, x) => s + x.r18ProjectionMb, 0) / mains.length).toFixed(3) : null;
  const st = res.some((x) => x.status === 'RED') ? 'RED' : !(f4 && f4h) ? 'INVALID (cA4 did not raise the projection above 65 MB on both trees)' : res.length >= 1 && res.every((x) => x.status === 'GREEN') ? 'GREEN' : 'INVALID';
  say('A4 desktop-4x', st, `pairs ${JSON.stringify(res)} | cA4 r18 ${c4 && c4.row && c4.row.product.sixFigureProjectionMb} MB ${ctx(c4)}, HEAD ${c4h && c4h.row && c4h.row.product.sixFigureProjectionMb} MB ${ctx(c4h)} | instrument must-fail budgetup (30 MiB/fig): projection ${bu && bu.row && bu.row.product.sixFigureProjectionMb} MB, delta vs same-session mains ${buDelta} MB, the budget constant it reads back would be ${bu && bu.row && bu.row.product.lateMaxMb} MB (not used) ${ctx(bu)}`);
  const ph = pick('A4', 'r18', '', true)[0], phh = pick('A4', 'head', '', true)[0];
  const cen = ph && ph.row && ph.row.phoneCensus;
  say('A4 phone-4x (PROVISIONAL 25 MB)', !ph ? 'NOT-RUN (not scheduled on the saturated box)' : cen && !cen.vacuous ? (ph.row.product.sixFigureProjectionMb <= 25 ? 'GREEN' : 'RED') : 'N-A (vacuity law)', `r18 census ${JSON.stringify(cen)} projection ${ph && ph.row && ph.row.product.sixFigureProjectionMb} MB ${ctx(ph)}; HEAD projection ${phh && phh.row && phh.row.product.sixFigureProjectionMb} MB ${ctx(phh)}`);
}
/* ---------------- A5 / A6 ---------------- */
for (const [C, ctl, f, lim, lab] of [['A5', 'cA5', (r) => r.last10.toDataURLPerSec, 0, 'toDataURL/s'], ['A6', 'cA6', (r) => Math.max(r.last10.readbackMpxInPerSec, r.last10.readbackMpxOffPerSec), 0.05, 'max(in,off) read-back Mpx/s']]) {
  for (const phone of [false, true]) {
    const m = pick(C, 'r18', '', phone)[0], h = pick(C, 'head', '', phone)[0], c = pick(C, 'r18', ctl, phone)[0], ch = pick(C, 'head', ctl, phone)[0];
    const val = (x) => x && x.row ? f(x.row) : null;
    const firedR = val(c) > lim && val(c) > val(m), firedH = val(ch) > lim && val(ch) > val(h);
    const inv = invalidWhy(m) || invalidWhy(h);
    const cen = phone && m && m.row ? m.row.phoneCensus : null;
    let st = !m && !h ? 'NOT-RUN (not scheduled on the saturated box)' : inv ? 'INVALID (' + inv + ')' : !(firedR && firedH) ? 'INVALID (control did not fire on both trees)' : (val(m) <= lim ? 'GREEN' : 'RED');
    if (phone && cen && cen.vacuous && st === 'GREEN') st = 'N-A (vacuity law: a 0 over ' + cen.residentTotal + ' resident cells is not a pass)';
    say(`${C} ${phone ? 'phone' : 'desktop'}-4x`, st, `${lab}: r18 ${val(m)} ${ctx(m)}, HEAD ${val(h)} ${ctx(h)} (HEAD also reads this, so the clause does not separate the trees) | ${ctl} r18 ${val(c)} ${ctx(c)}, HEAD ${val(ch)} ${ctx(ch)}${cen ? ' | census ' + JSON.stringify(cen) : ''}`);
  }
}
/* ---------------- A7 ---------------- */
{
  const arms = pick('A7', 'r18', '').map((x) => ({ tag: x.tag, row: x.row, inv: x.row ? (late(x) ? 'after stop mark' : null) : 'no row' }));
  const valid = arms.filter((a) => a.row && !a.inv && /ARM$/.test(a.row.status));
  const over = valid.filter((a) => a.row.p95 > 4.0);
  const h = pick('A7', 'head', '')[0], mf = pick('A7', 'r13', '')[0];
  const mfOk = mf && mf.row && mf.row.p95 >= 20;
  const st = !mfOk ? 'INVALID (r13 backup must-fail read p95 ' + (mf && mf.row && mf.row.p95) + ' ms, needs >= 20 ms)' : valid.length < 5 ? `INVALID (${valid.length} of 5 fixed arms valid)` : over.length >= 2 ? 'RED' : 'GREEN';
  say('A7 desktop-4x', st, `arms ${JSON.stringify(arms.map((a) => ({ tag: a.tag, p95: a.row && a.row.p95, max: a.row && a.row.max, n: a.row && a.row.slicesTimed, status: a.row ? a.row.status : a.inv, hz: a.row && a.row.displayRefresh && a.row.displayRefresh.hz, chrome: a.row && a.row.chromeExeBeforeLaunch })))} | single arm over line (informational): ${over.map((a) => a.tag).join(',') || 'none'} | HEAD ${h && h.row && h.row.status} | r13 must-fail p95 ${mf && mf.row && mf.row.p95} max ${mf && mf.row && mf.row.max} n ${mf && mf.row && mf.row.slicesTimed} ${ctx(mf)}`);
}
/* ---------------- R1 ---------------- */
if (r1rows.length) {
  const runs = r1rows.filter((x) => x.tree === 'r18' && !x.control);
  const ctlR = r1rows.find((x) => x.tree === 'r18' && x.control === 'cR1'), ctlH = r1rows.find((x) => x.tree === 'head' && x.control === 'cR1');
  const h = r1rows.find((x) => x.tree === 'head' && !x.control);
  /* the control fires only if it MOVES a measured key relative to the same key uncontrolled */
  const base = {}; for (const x of runs) for (const k of (x.row && x.row.keys) || []) if (k.max !== null) base[k.key] = Math.max(base[k.key] || 0, k.max);
  const moved = ((ctlR && ctlR.row && ctlR.row.keys) || []).filter((k) => k.max !== null && base[k.key] !== undefined && k.max > base[k.key] && k.max > 1);
  const fired = moved.length > 0;
  const allGreen = runs.length === 3 && runs.every((x) => x.row && String(x.row.status).startsWith('GREEN-RUN'));
  const anyRed = runs.some((x) => x.row && x.row.status === 'RED-RUN');
  const st = !fired ? 'INVALID (cR1 moved no measured key: the phone body is a screen-context draw, not a kernel fill; the same keys read the same values with and without the control)' + (anyRed ? ' - AND the uncontrolled fixed sample reads RED (real finding, stands)' : '') : anyRed ? 'RED' : allGreen ? 'GREEN (fixed-sample screen/pad form)' : 'INVALID';
  say('R1 phone-4x', st, `runs ${JSON.stringify(runs.map((x) => x.row && { worst: x.row.worstLsb, status: x.row.status, keys: x.row.keys && x.row.keys.map((k) => k.key + ' max ' + k.max), settledForm: x.row.briefSettledForm, hz: x.row.displayRefresh && x.row.displayRefresh.hz, chrome: x.row.chromeExeBeforeLaunch }))} | cR1 r18 worst ${ctlR && ctlR.row && ctlR.row.worstLsb} | cR1 HEAD ${ctlH && ctlH.row && ctlH.row.status} | HEAD ${h && h.row && (h.row.status + ' grepKernel ' + h.row.grepKernel)}`);
}
writeFileSync(join(OUT, 'verdicts.json'), JSON.stringify(V, null, 2));
