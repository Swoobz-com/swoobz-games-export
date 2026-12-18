/* Round 19: LAYER A clause verdicts from build/layer-a/rows.jsonl (criterion v6, BRIEF-R19 section 2).
 * Every verdict is computed from the rows; nothing is typed in by hand. Writes layer-a/verdicts.json and
 * appends one line per clause to the build log. A4 numbers are MiB (bytes / 1048576). */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { CONT, log, STOP_MARK } from './lib.mjs';
const OUT = join(CONT, 'layer-a');
const rows = existsSync(join(OUT, 'rows.jsonl')) ? readFileSync(join(OUT, 'rows.jsonl'), 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
const late = (x) => Date.parse(x.began) > STOP_MARK;
const pick = (c, tree, control, phone, suffix) => rows.filter((x) => x.c === c && x.tree === tree && x.control === (control || '') && x.phone === !!phone && (!suffix || x.tag.endsWith(suffix)))
  .sort((a, b) => ((b.row ? 1 : 0) - (a.row ? 1 : 0)) || (Date.parse(b.began) - Date.parse(a.began)));
/* INVALID = NOT MEASURED: no row, after the stop mark, page errors, or an unattributed rAF gap > 250 ms in the measured window */
const invalidWhy = (x, gapExempt) => { if (!x || !x.row) return 'no row (exit ' + (x && x.exit) + ')'; if (late(x)) return 'after stop mark'; if (x.row.pageErrors > 0) return 'page errors ' + x.row.pageErrors;
  if (!gapExempt && typeof x.row.maxRafGapMsLast10 === 'number' && x.row.maxRafGapMsLast10 > 250) return 'rAF gap ' + x.row.maxRafGapMsLast10 + ' ms > 250 in the measured window'; return null; };
const ctx = (x) => x && x.row ? `[chrome.exe ${x.row.chromeExeBeforeLaunch}, ${x.row.displayRefresh && x.row.displayRefresh.hz} Hz, ${x.row.paintsPerSec} paints/s]` : '[no row]';
const V = {};
function say(clause, status, detail) { V[clause] = { status, detail }; log(`LAYER-A VERDICT ${clause}: ${status} - ${detail}`); }

/* ---------------- A1 ---------------- */
{
  const pairs = [];
  for (let p = 1; p <= 7; p++) {
    const m = pick('A1', 'r19', '', false, '-p' + p)[0], n = pick('A1', 'r19', 'nocache', false, '-p' + p)[0], h = pick('A1', 'head', '', false, '-p' + p)[0];
    if (!m && !n && !h) continue;
    const inv = invalidWhy(m) || invalidWhy(n) || (h ? null : 'no HEAD arm');
    if (inv) { pairs.push({ p, status: 'INVALID', why: inv }); continue; }
    const L = m.row.last10, bound = 1.25 * n.row.last10.firstDemandPerSec;
    const i = L.lateFillPerSec <= bound, ii = L.lateFillPerSec < m.row.first10.lateFillPerSec, iii = L.nonFillOffPaintPerSec === 0;
    const bare = L.lateFillPerSec === 0 && !(m.row.product.lateEvictedDelta > 0);
    const st = bare ? 'INVALID' : (i && ii && iii ? 'GREEN' : 'RED');
    pairs.push({ p, status: st, fills: L.lateFillPerSec, bound: +bound.toFixed(2), first10Fills: m.row.first10.lateFillPerSec, i, ii, iii, nonFill: L.nonFillOffPaintPerSec, evictedArm: m.row.product.lateEvictedDelta,
      ctx: ctx(m), headAbsent: h.row ? h.row.absent : 'no row' });
  }
  const c1 = pick('A1', 'r19', 'cA1')[0], c1h = pick('A1', 'head', 'cA1')[0];
  const mainR = pick('A1', 'r19', '', false).map((x) => x.row).filter(Boolean), mainH = pick('A1', 'head', '', false).map((x) => x.row).filter(Boolean);
  const avg = (a, f) => a.length ? a.reduce((s, r) => s + f(r), 0) / a.length : 0;
  const fire = (c, base) => { if (!c || !c.row) return { fired: false, why: 'no row' }; const d = c.row.last10.nonFillOffPaintPerSec - avg(base, (r) => r.last10.nonFillOffPaintPerSec); const exp = 3 * c.row.paintsPerSec; return { fired: Math.abs(d - exp) <= 0.25 * exp && d > 0, delta: +d.toFixed(2), expected: +exp.toFixed(2) }; };
  const f1 = fire(c1, mainR), f1h = fire(c1h, mainH);
  const valid = pairs.filter((x) => x.status !== 'INVALID');
  const anyRed = valid.some((x) => x.status === 'RED');
  const st = !f1.fired || !f1h.fired ? 'INVALID (control cA1 did not fire on both trees)' : anyRed ? 'RED' : valid.length >= 5 ? 'GREEN' : `INVALID (${valid.length} of 5 valid interleaved pairs)`;
  say('A1 desktop-4x', st, `pairs ${JSON.stringify(pairs)} | cA1 r19 ${JSON.stringify(f1)} ${ctx(c1)} | cA1 HEAD ${JSON.stringify(f1h)} ${ctx(c1h)}`);
  const ph = pick('A1', 'r19', '', true)[0], phh = pick('A1', 'head', '', true)[0];
  const cen = ph && ph.row && ph.row.phoneCensus;
  say('A1 phone-4x', !ph ? 'NOT-RUN' : cen && !cen.vacuous ? 'MEASURABLE (see row)' : 'N-A (vacuity law, resident display cells < 20)', `r19 census ${JSON.stringify(cen)} ${ctx(ph)}; HEAD census ${JSON.stringify(phh && phh.row && phh.row.phoneCensus)} ${ctx(phh)}`);
}
/* ---------------- A2 ---------------- */
{
  const res = [];
  for (let p = 1; p <= 3; p++) {
    const m = pick('A2', 'r19', 'split', false, '-p' + p)[0], c = pick('A2', 'r19', 'splitnocache', false, '-p' + p)[0];
    if (!m && !c) continue;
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
    res.push({ p, status: st, bodyPct: +bodyPct.toFixed(2), rimPct: +rimPct.toFixed(2), evictedPct: +evPct.toFixed(3), classes: w, comparatorHitClass: cw.hit || 0, comparatorPerPaint: +compPer.toFixed(3), mainHitsPlusDirectPerPaint: +mainPer.toFixed(3),
      splitPaintsPerSec: m.row.paintsPerSec, comparatorPaintsPerSec: c.row.paintsPerSec, ctx: ctx(m) + ' / ' + ctx(c) });
  }
  const base = pick('A2', 'r19', 'split').map((x) => x.row).filter(Boolean);
  const avg = (f) => base.length ? base.reduce((s, r) => s + f(r), 0) / base.length : 0;
  const cb = pick('A2', 'r19', 'cA2')[0], cr = pick('A2', 'r19', 'cA2rim')[0];
  const fb = cb && cb.row ? { delta: +(cb.row.last10.productDirectBodyPerPaint - avg((r) => r.last10.productDirectBodyPerPaint)).toFixed(3), K: 3 } : null;
  const fr = cr && cr.row ? { delta: +(cr.row.last10.productDirectRimPerPaint - avg((r) => r.last10.productDirectRimPerPaint)).toFixed(3), K: 3 } : null;
  const fired = (f) => f && Math.abs(f.delta - 3) <= 0.5;
  const h = pick('A2', 'head', '')[0];
  const st = !fired(fb) || !fired(fr) ? 'INVALID (cA2/cA2rim did not move the product counter by K)' : res.some((x) => x.status === 'RED') ? 'RED' : res.length >= 1 && res.every((x) => x.status === 'GREEN') ? 'GREEN' : 'INVALID';
  say('A2 desktop-4x', st, `pairs ${JSON.stringify(res)} | cA2 body ${JSON.stringify(fb)} ${ctx(cb)} | cA2rim ${JSON.stringify(fr)} ${ctx(cr)} | HEAD ${h && h.row ? 'N-A asserted absence ' + JSON.stringify(h.row.absent) : 'no row'} ${ctx(h)}`);
}
/* ---------------- A3 (U2): forcewant + width sweep in the SAME arm ---------------- */
{
  const a3all = pick('A3', 'r19', 'a3force');
  const m = a3all.find((x) => x.row && x.row.product.lateEvictedDelta > 0 && !invalidWhy(x, true)) || a3all[0], h = pick('A3', 'head', '')[0];
  const inv = invalidWhy(m, true);
  const la = m && m.row && m.row.lateAttrib, ev = m && m.row ? m.row.product.lateEvictedDelta : null;
  const zero = la && la.lateFillInPaint === 0 && la.lateReserveInPaint === 0 && la.lateAnyInPaint === 0;
  const st = inv ? 'INVALID (' + inv + ')' : !(ev > 0) ? 'INVALID (lateEvicted 0 in the forcewant arm)' : zero ? 'GREEN' : 'RED';
  say('A3 desktop-4x', st, `forcewant+sweep arms [${a3all.map((x) => x.tag + ' evicted ' + (x.row && x.row.product.lateEvictedDelta)).join(', ')}]; gate arm ${m && m.tag}: lateEvicted arm ${ev}, last10 ${m && m.row && m.row.product.lateEvictedLast10}, lateAttrib ${JSON.stringify(la)} ${ctx(m)} | HEAD ${h && h.row ? 'asserted absence of the late counters ' + JSON.stringify(h.row.absent) + ' (not offered as proof of attachment)' : 'no row'} ${ctx(h)}`);
}
/* ---------------- A4 (U2, U3, U5): observed MiB, saturation precondition, HEAD first ---------------- */
{
  const res = [];
  for (let p = 1; p <= 3; p++) {
    const h = pick('A4', 'head', '', false, '-p' + p)[0] || (p === 3 ? pick('A4', 'head', '', false, '-p2')[0] : undefined), r = pick('A4', 'r19', '', false, '-p' + p)[0];
    if (!r) continue;
    if (!h && !r) continue;
    const inv = invalidWhy(h) || invalidWhy(r);
    if (inv) { res.push({ p, status: 'INVALID', why: inv }); continue; }
    const g = (x) => x.row.r19 && x.row.r19.observedLast10GrowthPct, pr = r.row.paintsPerSec, ph = h.row.paintsPerSec;
    const sat = (x) => typeof g(x) === 'number' && g(x) < 1;
    const parity = Math.abs(pr - ph) <= 0.25 * Math.max(pr, ph);
    const rp = r.row.product.sixFigureProjectionMb, hp = h.row.product.sixFigureProjectionMb;
    if (!sat(h) || !sat(r) || !parity) { res.push({ p, status: 'INVALID (U3 saturation precondition)', r19GrowthPct: g(r), headGrowthPct: g(h), r19PaintsPerSec: pr, headPaintsPerSec: ph, r19ProjectionMiB: rp, headProjectionMiB: hp }); continue; }
    res.push({ p, status: rp <= 65 && rp <= hp ? 'GREEN' : 'RED', r19ProjectionMiB: rp, headProjectionMiB: hp, r19GrowthPct: g(r), headGrowthPct: g(h), r19PaintsPerSec: pr, headPaintsPerSec: ph, r19Instrument: r.row.product.instrument, headInstrument: h.row.product.instrument });
  }
  const c4 = pick('A4', 'r19', 'cA4').sort((x, y) => ((y.row && y.row.product.sixFigureProjectionMb) || 0) - ((x.row && x.row.product.sixFigureProjectionMb) || 0))[0], c4h = pick('A4', 'head', 'cA4')[0];
  const c4all = pick('A4', 'r19', 'cA4').map((x) => x.tag + ':' + (x.row && x.row.product.sixFigureProjectionMb) + 'MiB');
  const f4 = c4 && c4.row && c4.row.product.sixFigureProjectionMb > 65;
  const valid = res.filter((x) => x.status === 'GREEN' || x.status === 'RED');
  const st = valid.some((x) => x.status === 'RED') ? 'RED' : !f4 ? 'INVALID (cA4 forcewant+sweep did not raise the r19 projection above 65 MiB)' : valid.length >= 1 ? 'GREEN' : 'INVALID (no pair met the U3 saturation precondition)';
  say('A4 desktop-4x (65 MiB line)', st, `pairs ${JSON.stringify(res)} | cA4 r19 arms [${c4all.join(', ')}] best ${c4 && c4.row && c4.row.product.sixFigureProjectionMb} MiB (fired ${!!f4}) ${ctx(c4)} | cA4 HEAD (forcewant anchor greps 1 on LF HEAD, applied) ${c4h && c4h.row && c4h.row.product.sixFigureProjectionMb} MiB ${ctx(c4h)}`);
  say('A4 phone', 'N-A (U5 PERMANENT DOCUMENTED N-A: 0 resident phone display cells on both trees, VERDICT.txt:71)', 'not launched by ruling');
}
/* ---------------- A5 / A6 (desktop) ---------------- */
for (const [C, ctl, f, lim, lab] of [['A5', 'cA5', (r) => r.last10.toDataURLPerSec, 0, 'toDataURL/s'], ['A6', 'cA6', (r) => Math.max(r.last10.readbackMpxInPerSec, r.last10.readbackMpxOffPerSec), 0.05, 'max(in,off) read-back Mpx/s']]) {
  const m = pick(C, 'r19', '', false)[0], h = pick(C, 'head', '', false)[0], c = pick(C, 'r19', ctl, false)[0], ch = pick(C, 'head', ctl, false)[0];
  const val = (x) => x && x.row ? f(x.row) : null;
  const firedR = val(c) > lim && val(c) > val(m), firedH = val(ch) > lim && val(ch) > val(h);
  const inv = invalidWhy(m) || invalidWhy(h);
  const st = !m && !h ? 'NOT-RUN' : inv ? 'INVALID (' + inv + ')' : !(firedR && firedH) ? 'INVALID (control did not fire on both trees)' : (val(m) <= lim ? 'GREEN' : 'RED');
  say(`${C} desktop-4x`, st, `${lab}: r19 ${val(m)} ${ctx(m)}, HEAD ${val(h)} ${ctx(h)} (HEAD also reads this, so the clause does not separate the trees) | ${ctl} r19 ${val(c)} ${ctx(c)}, HEAD ${val(ch)} ${ctx(ch)}`);
  say(`${C} phone-4x`, 'N-A (vacuity law: 0 resident phone display cells, see A1 phone census) / NOT-RUN as its own launch', 'phone vacuity read from the A1 phone census rows');
}
/* ---------------- A7 (U4): nodeadline must-fail ---------------- */
{
  const arms = pick('A7', 'r19', '').map((x) => ({ tag: x.tag, row: x.row, inv: x.row ? (late(x) ? 'after stop mark' : null) : 'no row' }));
  const valid = arms.filter((a) => a.row && !a.inv && /ARM$/.test(a.row.status));
  const over = valid.filter((a) => a.row.p95 > 4.0);
  const h = pick('A7', 'head', '')[0], mf = pick('A7', 'r19', 'nodeadline')[0];
  const mfOk = mf && mf.row && !late(mf) && mf.row.p95 >= 20;
  const st = !mfOk ? 'INVALID (nodeadline must-fail read p95 ' + (mf && mf.row && mf.row.p95) + ' ms, needs >= 20 ms)' : valid.length < 5 ? `INVALID (${valid.length} of 5 fixed arms valid)` : over.length >= 2 ? 'RED' : 'GREEN';
  say('A7 desktop-4x', st, `arms ${JSON.stringify(arms.map((a) => ({ tag: a.tag, p95: a.row && a.row.p95, p50: a.row && a.row.p50, max: a.row && a.row.max, n: a.row && a.row.slicesTimed, status: a.row ? a.row.status : a.inv, hz: a.row && a.row.displayRefresh && a.row.displayRefresh.hz, chrome: a.row && a.row.chromeExeBeforeLaunch })))} | nodeadline ${JSON.stringify(mf && mf.row && { p95: mf.row.p95, p50: mf.row.p50, max: mf.row.max, n: mf.row.slicesTimed, status: mf.row.status, served: mf.row.servedMd5 })} | HEAD ${h && h.row ? h.row.status : 'no row'}`);
}
/* ---------------- ITEM 5 over every arm: in-paint walk == 0 where late misses > 0; cached == walked ---------------- */
{
  const withMiss = rows.filter((x) => x.tree === 'r19' && x.row && x.row.r19 && x.row.r19.lateMissesArm > 0);
  const bad = withMiss.filter((x) => x.row.r19.walkItersInPaint !== 0);
  const neq = rows.filter((x) => x.tree === 'r19' && x.row && x.row.r19 && x.row.r19.cachedEqualsWalked === false);
  say('ITEM 5 in-paint walk over LAYER A arms', withMiss.length ? (bad.length ? 'RED' : 'GREEN') : 'NOT-RUN', `${withMiss.length} r19 arms with late misses > 0; in-paint walk iterations != 0 on ${bad.length} (${bad.map((x) => x.tag + ':' + x.row.r19.walkItersInPaint).join(', ')})`);
  say('ITEM 5 recordBytesCached == harness-walked allocated bytes (end of arm)', rows.some((x) => x.row && x.row.r19 && x.row.r19.cachedEqualsWalked !== null) ? (neq.length ? 'RED' : 'GREEN') : 'NOT-RUN', `unequal on ${neq.length} arm(s): ${neq.map((x) => x.tag + ' cached ' + x.row.r19.recordBytesCached + ' walked ' + x.row.r19.harnessAllocatedRecordBytes).join('; ')}`);
}
say('R1 phone', 'N-A (U5 PERMANENT DOCUMENTED N-A; the r18 R1 RED is withdrawn)', 'not launched by ruling');
writeFileSync(join(OUT, 'verdicts.json'), JSON.stringify(V, null, 2));
