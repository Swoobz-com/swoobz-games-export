// S10 M2b · INT-C2-T, the REAL-CLOCK half (verotty M-1): a switch into reduced motion mid-draw must not hold a landing back and must
// not block the main thread. The virtual-clock half (_s10-int-c2-check.mjs) cannot see main-thread cost, so this one runs on the real
// clock. Views: desktop 1440x900 at 1x CPU, phone 393x852 at 4x CPU (CDP throttling). Per view RUNS no-flip rounds and 2 x RUNS flip
// rounds: the OS setting flips into reduced motion at +300 ms (20 ms before shot 5's scheduled landing) and at +340 ms (just after),
// timed from the game's own shot-start trace. M3: both views again in TURBO, flips at +120 / +160 (shot 5 lands at +140). Lateness = actual landing - scheduled landing (fire + shell start + flight), per shot.
// Both arms use a LIGHT in-page recorder (trace bus, LoAF, a class-mutation stamp of the per-tile .rml switch), no instrument cost.
//  (a) switch frames: every long animation frame that holds switch work (the rm-change, or a tile's .rml toggle) <= 50 ms
//  (b) landings, shots 5-10:
//      desktop 1x, per run, two-sided: inside [no-flip min - 16, no-flip max + 16] for each shot;
//      phone 4x, POOLED, one-sided, over the SWITCH WINDOW only (M3, verotty m-a): the landings scheduled for, or actually happening
//      in, [flip, the last tile's .rml toggle]; mean over those (run, shot) pairs of (lateness - the no-flip median of that shot)
//      <= 16 ms. Later landings are left out: reduced motion pulls them EARLIER and would cancel a delay. At 4x the normal board's
//      frames are 21-25 ms and one landing is quantised to them: a no-flip run against the other no-flip runs already moves 33-71 ms
//      (the "instrument resolution" line), so a single-run 16 ms bound cannot be resolved there; the pooled mean can (its standard
//      error is printed). One-sided because M-1 is a DELAY; reduced motion lands on time (4 ms frames), so after a flip the landings
//      come back towards their scheduled time (earlier than the normal board at 4x) and that is not a defect.
//  (c) the round record is byte-equal to the no-flip record; all 40 tiles switched; no page errors
// Must-fail controls: the M2 build (output/s10-m2-snapshot on the same art + Spine vendor, /snap/ server), phone 4x: FAILS (a) and (b).
// Lost-flip fallback (a Chrome/CDP artifact, both builds alike): under CDP CPU throttling, emulateMediaFeatures sometimes never delivers
// the MediaQueryList 'change' event although matchMedia(...).matches already reads true (seen on the M2 build 3/4, M2b 3/3 at 4x; rare at
// 1x: 1/8 desktop runs once). The flip stays native; when no rm-change is traced two frames after it while the query matches, the recorder dispatches
// 'change' on the page's own prefers-reduced-motion MediaQueryLists (captured by wrapping matchMedia). js/rm.js publish() is
// idempotent, so a late native event does nothing. The number of runs that needed it is printed per view.
// Timing counts only with CPU < 60 % (5-sample mean) before AND after (else RESULT INVALID, exit 2).
// M3b (coordinator): RUNS >= 8 per build (the M2 control too), and every pooled line reports mean +- a 95 % confidence interval
// (t over the flip pairs, combined with the no-flip median's own standard error, 1.2533 x sd / sqrt n) against the 16 ms bound.
// Verdict: the mean <= 16 ms; the interval says whether 16 is resolved at this n (the instrument resolution is about +-5 ms).
// Run: node _s10-int-c2-realclock.mjs   (env RUNS, default 8; ONLY=desktop|phone runs one view; the M2 controls always run)
import * as H from './_s10-game-harness.mjs';

const R = H.reporter();
const RUNS = Math.max(8, +(process.env.RUNS || 8));
const cpu0 = H.cpu();
const server = await H.ensureServer();
await H.ensureSnapServer();
const { browser, close } = await H.launch('c2rc');
const r1 = x => Math.round(x * 10) / 10;
const med = a => { const s = a.slice().sort((p, q) => p - q); return s[s.length >> 1]; };
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const sd = a => Math.sqrt(a.reduce((q, v) => q + (v - mean(a)) ** 2, 0) / Math.max(1, a.length - 1));
// two-sided 95 % t critical value by degrees of freedom (1..30, then the normal value)
const T95 = [12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228, 2.201, 2.179, 2.16, 2.145, 2.131, 2.12, 2.11, 2.101, 2.093, 2.086, 2.08, 2.074, 2.069, 2.064, 2.06, 2.056, 2.052, 2.048, 2.045, 2.042];
const t95 = df => (df >= 1 && df <= 30 ? T95[df - 1] : 1.96);
// mean +- 95 % CI of (flip lateness - no-flip median) over pairs; ctlSeByShot = the no-flip median's standard error per shot
function ci(pairs, ctlSeByShot) {
  const d = pairs.map(p => p.d), n = d.length, m = mean(d), seP = n > 1 ? sd(d) / Math.sqrt(n) : Infinity;
  const seC = Math.sqrt(mean(pairs.map(p => (ctlSeByShot[p.k] || 0) ** 2)));
  const se = Math.sqrt(seP ** 2 + seC ** 2), h = t95(Math.max(1, n - 1)) * se;
  const where = m + h <= 16 ? '16 lies above the whole interval' : m - h > 16 ? 'the whole interval lies ABOVE 16: a delay' : '16 lies INSIDE the interval: not resolved at this n';
  return { n, m, h, lo: m - h, hi: m + h, where, txt: `mean ${r1(m)} +- ${r1(h)} ms (95 % CI ${r1(m - h)} .. ${r1(m + h)}, n ${n}; ${where})` };
}
const LIGHT = () => {
  const R = window.__rec = { trace: [], errors: [], loaf: [], rml: [] };
  const oMM = window.matchMedia.bind(window), mqls = [];
  window.matchMedia = q => { const m = oMM(q); if (/prefers-reduced-motion/.test(q)) mqls.push(m); return m; };
  window.__kickRM = () => mqls.forEach(m => m.dispatchEvent(new Event('change')));
  addEventListener('swoob:presentation-trace', e => R.trace.push(JSON.parse(JSON.stringify(e.detail))));
  addEventListener('error', e => R.errors.push(String(e.message)));
  addEventListener('unhandledrejection', e => R.errors.push('unhandled ' + String(e.reason && e.reason.message || e.reason)));
  try {
    new PerformanceObserver(l => l.getEntries().forEach(e => R.loaf.push({ s: e.startTime, d: e.duration,
      scripts: (e.scripts || []).filter(x => x.duration > 3).map(x => (x.sourceFunctionName || x.invoker || x.invokerType) + ':' + Math.round(x.duration)).slice(0, 4) }))).observe({ type: 'long-animation-frame', buffered: true });
  } catch (e) { R.errors.push('no LoAF observer'); }
  // the per-tile switch stamp: a tile's class list gains or loses .rml (the observer callback runs in the same task as the chunk)
  document.addEventListener('DOMContentLoaded', () => new MutationObserver(list => { const now = performance.now();
    list.forEach(m => { const t = m.target; if (t.classList && t.classList.contains('cell') && /\brml\b/.test(t.className) !== /\brml\b/.test(m.oldValue || '')) R.rml.push(now); });
  }).observe(document.getElementById('board') || document.body, { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true }));
};

async function run(vp, rate, flipMs, url = H.gameUrl(H.SEEDS.lastHit), turbo = false) {
  const page = await browser.newPage(); await page.setViewport(vp);
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
  await page.evaluateOnNewDocument(LIGHT);
  const pageErrors = []; page.on('pageerror', e => pageErrors.push(String(e).slice(0, 160)));
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => document.documentElement.dataset.roundState === 'idle' && /^(spine|procedural|procedural-fallback)$/.test(document.documentElement.dataset.rig || ''), { timeout: 20000 });
  if (turbo) { await page.evaluate(() => document.getElementById('turbo').click()); await page.waitForFunction(() => document.documentElement.classList.contains('turbo'), { timeout: 5000 }); }
  for (const n of H.PICKS) { await page.click(`#board .cell[data-index="${n}"]`); await H.sleep(80); }
  await H.sleep(1500);
  const cdp = await page.target().createCDPSession();
  if (rate > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate });
  await H.sleep(300);
  await page.click('#play');
  let kicked = false;
  if (flipMs != null) {
    await page.waitForFunction(() => window.__rec.trace.some(t => t.type === 'shot-start' && t.drawIndex === 4), { timeout: 30000, polling: 'raf' });
    const wait = await page.evaluate(ms => window.__rec.trace.find(t => t.type === 'shot-start' && t.drawIndex === 4).scheduledAt + ms - performance.now(), flipMs);
    if (wait > 0) await H.sleep(wait);
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    kicked = await page.evaluate(() => new Promise(res => requestAnimationFrame(() => requestAnimationFrame(() => {
      const lost = !window.__rec.trace.some(t => t.type === 'rm-change') && matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (lost) window.__kickRM();
      res(lost);
    }))));
  }
  await page.waitForFunction(() => window.__rec.trace.some(t => t.type === 'round-settled'), { timeout: 60000 });
  await H.sleep(300);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  const r = await page.evaluate(() => window.__rec);
  await page.close();
  const lands = H.byType(r.trace, 'landing').sort((a, b) => a.drawIndex - b.drawIndex), rmc = H.byType(r.trace, 'rm-change')[0];
  const shot5 = H.byType(r.trace, 'shot-start').find(s => s.drawIndex === 4)?.scheduledAt, w0 = rmc ? rmc.at : shot5 + 320;
  // switch frames: a LoAF whose span holds the rm-change stamp or an .rml toggle stamp
  const stamps = (rmc ? [rmc.at] : []).concat(r.rml), sw = r.loaf.filter(e => stamps.some(t => t >= e.s && t <= e.s + e.d + 1));
  const worst = sw.reduce((a, e) => (e.d > (a ? a.d : 0) ? e : a), null);
  const lastRml = r.rml.length ? Math.max(...r.rml) : null;
  const inWin = rmc && lastRml != null ? lands.filter(l => (l.scheduledLanding >= rmc.at && l.scheduledLanding <= lastRml) || (l.landingAt >= rmc.at && l.landingAt <= lastRml)).map(l => l.drawIndex) : [];
  return { late: lands.map(l => l.landingAt - l.scheduledLanding), inWin, flipAt: rmc ? rmc.at : null, shot5, rmlCount: r.rml.length, kicked,
    rmlSpan: r.rml.length && rmc ? Math.max(...r.rml) - rmc.at : null,
    maxSwitch: worst ? worst.d : 0, worstFrame: worst ? `${r1(worst.d)} ms at flip${worst.s - w0 >= 0 ? '+' : ''}${r1(worst.s - w0)} [${worst.scripts.join(' ')}]` : 'none over 50 ms',
    otherLong: r.loaf.filter(e => !sw.includes(e) && e.s + e.d >= w0 - 50 && e.s <= w0 + 1500).map(e => r1(e.d)),
    record: JSON.stringify(H.byType(r.trace, 'commit')[0]?.record?.map(({ k, n, hit }) => [k, n, hit])) + '|' + (H.byType(r.trace, 'round-settled')[0] || {}).record,
    errors: r.errors.concat(pageErrors) };
}
const m510 = r => mean(r.late.slice(4));
try {
  // M3: the same two views again in TURBO (the player's TURBO tap; shot 5 lands 140 ms after its start, so the flips come at +120 / +160)
  for (const [vname, vp, rate, perRun, turbo] of [['desktop 1x', H.VIEWS.desktop, 1, true, false], ['phone393 4x', H.VIEWS.phone393, 4, false, false],
    ['desktop 1x TURBO', H.VIEWS.desktop, 1, true, true], ['phone393 4x TURBO', H.VIEWS.phone393, 4, false, true]].filter(v => !process.env.ONLY || v[0].startsWith(process.env.ONLY))) {
    const U = H.gameUrl(H.SEEDS.lastHit), FLIPS = turbo ? [120, 160] : [300, 340];
    const ctl = []; for (let i = 0; i < RUNS; i++) ctl.push(await run(vp, rate, null, U, turbo));
    const base = ctl[0].late.map((_, k) => med(ctl.map(c => c.late[k])));
    const lo = base.map((_, k) => Math.min(...ctl.map(c => c.late[k]))), hi = base.map((_, k) => Math.max(...ctl.map(c => c.late[k])));
    const loo = ctl.map((c, j) => { const oth = ctl.filter((_, i) => i !== j); return Math.max(...c.late.map((l, k) => (k < 4 ? 0 : Math.abs(l - med(oth.map(o => o.late[k])))))); });
    R.info(`${vname} no-flip (${RUNS} runs): lateness median per shot ${JSON.stringify(base.map(r1))} ms · instrument resolution (one no-flip run vs the median of the others, shots 5-10, max |d|) ${JSON.stringify(loo.map(r1))} ms · long frames in the same window (no flip at all) ${JSON.stringify(ctl.map(c => c.otherLong))}`);
    const flips = [];
    for (const flipMs of FLIPS) for (let i = 0; i < RUNS; i++) {
      const f = await run(vp, rate, flipMs, U, turbo);
      if (f.flipAt == null) { R.fault(`${vname} flip +${flipMs}`, 'no rm-change trace: the flip did not reach the page'); continue; }
      flips.push(f);
      const same = f.record === ctl[0].record, d = f.late.map((l, k) => (k >= 4 ? l - base[k] : 0));
      const out = f.late.map((l, k) => (k < 4 ? 0 : Math.max(0, l - hi[k], lo[k] - l))), omax = Math.max(...out);
      const landOk = perRun ? omax <= 16 : true;
      R.verdict(landOk && f.maxSwitch <= 50 && same && !f.errors.length && f.rmlCount === 40, `INT-C2-T real clock ${vname}: OS flip into RM at +${r1(f.flipAt - f.shot5)} ms into shot 5 (run ${i + 1})`,
        `switch frames: longest ${f.worstFrame} (bound 50; ${f.rmlCount} tiles switched, the last ${r1(f.rmlSpan)} ms after the flip) · `
        + (perRun ? `landing outside the no-flip range, shots 5-10: ${JSON.stringify(out.slice(4).map(r1))} ms (max ${r1(omax)}, bound 16)` : `landing minus the no-flip median, shots 5-10: ${JSON.stringify(d.slice(4).map(r1))} ms (INFO; the bound is pooled, below)`)
        + ` · other long frames flip-50..+1500 (no switch work in them) ${JSON.stringify(f.otherLong)} · record byte-equal ${same}${f.errors.length ? ' · errors ' + f.errors.join('; ') : ''}`);
    }
    const pairs = flips.flatMap(f => f.inWin.map(k => ({ k, d: f.late[k] - base[k] })));
    const ctlSe = base.map((_, k) => 1.2533 * sd(ctl.map(c => c.late[k])) / Math.sqrt(ctl.length));
    if (!pairs.length) R.fault(`${vname} switch-window pool`, 'no landing fell in any switch window: the pooled bound cannot be tested');
    else { const c = ci(pairs, ctlSe);
      R.verdict(c.m <= 16, `INT-C2-T real clock ${vname}: pooled landing delay over the SWITCH WINDOW only (landings due or happening between the flip and the last tile's switch), bound 16 ms`,
        `${c.txt} · shots ${JSON.stringify([...new Set(pairs.map(p => p.k + 1))].sort((x, y) => x - y))} · ${RUNS} no-flip + ${flips.length} flip runs`); }
    const a = flips.map(m510), b = ctl.map(m510), diff = mean(a) - mean(b), se = Math.sqrt(sd(a) ** 2 / a.length + sd(b) ** 2 / b.length);
    R.info(`${vname}: the native OS flip reached the page in ${flips.filter(f => !f.kicked).length}/${flips.length} runs; ${flips.filter(f => f.kicked).length} needed the lost-flip fallback`);
    R.info(`${vname}: for comparison, shots 5-10 pooled (M2b form, biased low by the early reduced-motion landings): flip ${r1(mean(a))} - no-flip ${r1(mean(b))} = ${r1(diff)} ms (standard error ${r1(se)} ms)`);
  }
  // must-fail controls: the M2 build at phone 4x, 2 no-flip + 2 flip runs, the same (a) and pooled (b)
  { const q = `?serverSeeds=${H.SEEDS.lastHit}&clientSeed=int-c1`, url = H.snapUrl('s10-m2-snapshot', q);
    const c = [], f = [];
    for (let i = 0; i < RUNS; i++) c.push(await run(H.VIEWS.phone393, 4, null, url));
    for (let i = 0; i < RUNS; i++) f.push(await run(H.VIEWS.phone393, 4, i % 2 ? 340 : 300, url));
    const cm = c[0].late.map((_, k) => med(c.map(x => x.late[k]))), cSe = cm.map((_, k) => 1.2533 * sd(c.map(x => x.late[k])) / Math.sqrt(c.length));
    // the M2 build has no per-tile .rml switch, so no switch window: shots 5-10 of every flip run
    const pw = f.flatMap(x => (x.inWin.length ? x.inWin : [4, 5, 6, 7, 8, 9]).map(k => ({ k, d: x.late[k] - cm[k] })));
    const cc = ci(pw, cSe), diff = cc.m, sw = Math.max(...f.map(x => x.maxSwitch));
    R.info(`M2 control: native flip reached the page in ${f.filter(x => !x.kicked).length}/${f.length} runs; flip traced in ${f.filter(x => x.flipAt != null).length}/${f.length}`);
    if (f.some(x => x.flipAt == null)) R.fault('M2 control', 'a flip did not reach the page even with the fallback');
    R.verdict(sw <= 50, 'INT-C2-T real clock control (a): the M2 build, phone393 4x, switch frames <= 50 ms (must FAIL)', `longest switch frame ${f.map(x => x.worstFrame).join(' / ')}`, true);
    R.verdict(diff <= 16, 'INT-C2-T real clock control (b): the M2 build, phone393 4x, pooled landing delay <= 16 ms (must FAIL)', `${cc.txt} (shots 5-10: the M2 build has no per-tile switch window) · ${RUNS} no-flip + ${RUNS} flip runs`, true); }
} catch (err) { R.fault('crash', String(err && err.stack || err).split('\n').slice(0, 3).join(' | ')); }
finally { await close(); H.stopServer(); H.stopSnapServer(); }
await H.sleep(5000);
const cpu1 = H.cpu(), cpuOk = cpu0 < 60 && cpu1 < 60;
R.out.forEach(l => console.log(l));
console.log(`server: ${server} · CPU before ${cpu0} % after ${cpu1} % -> timing ${cpuOk ? 'COUNTS' : 'DOES NOT COUNT (box busy)'} · headless (unthrottled rAF, ~240 Hz); 16 ms = one 60 Hz frame`);
console.log(R.fails ? `RESULT FAIL (${R.fails} bad lines${R.faults ? `, of which ${R.faults} INSTRUMENT FAULT(s)` : ''})` : cpuOk ? 'RESULT PASS (every line passes, the must-fail controls fail)' : 'RESULT INVALID (CPU): timing not counted');
process.exit(R.fails ? 1 : cpuOk ? 0 : 2);
