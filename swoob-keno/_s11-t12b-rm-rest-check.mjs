// S11 t12b · reduced motion switched AT REST with the 'change' event MISSED (HANDOFF S11b B.4). The game plays one round to
// completion, sits at rest (no frame clock), then the emulated prefers-reduced-motion flips normal -> reduce while the rm.js 'change'
// listener is suppressed (the same MUTE shim as _s10-game-rm-toggle.mjs t11b). Only the at-rest self-heal can notice it.
//  P · live build: within HEAL_MS (1500) the board runs 0 endless loops and <html data-rm> = 1 (sampled every frame, no input)
//  D · live build with the idle poll pushed out (REST_POLL_MS -> 600000 via a served copy): unhealed 400 ms after the flip (so the
//      poll, not something else, healed P), then healed at the first sample PD_MS (150) + read time after one pointerdown on a
//      neutral spot (the printed gap is wall time from the pointerup to the end of the read)
//  L · idle-poll lifecycle (setInterval/clearInterval of REST_POLL_MS recorded in the page): 1 armed at rest before PLAY, 0 armed
//      at the first landing (a round pays nothing), 1 armed again after the settle
// Must-fail controls: P on the s11-t11 snapshot (the old build: loops stay up, verotty measured 206) and P on the live build served
// with REST_HEAL = false (the const that switches both heals off); D's pointerdown on the REST_HEAL = false copy.
// Timed lines: the mean CPU load is logged before each timed block; > CPU_MAX % = COULD NOT RUN (never a pass).
// Run from swoob-keno/:  node _s11-t12b-rm-rest-check.mjs
import * as H from './_s10-game-harness.mjs';

const HEAL_MS = 1500, PD_MS = 150, PD_QUIET_MS = 400, CPU_MAX = 60, POLL_MS = 1000;
const TRIALS = +(process.env.REST_TRIALS || 3);
const R = H.reporter();
const server = await H.ensureServer();
const { browser, close } = await H.launch('rmrest');

const MUTE = { fn: on => { if (!on) return; const P = MediaQueryList.prototype, ae = P.addEventListener, al = P.addListener;
  P.addEventListener = function (t, ...a) { if (t === 'change' && /reduced-motion/.test(this.media)) return; return ae.call(this, t, ...a); };
  P.addListener = function (...a) { if (/reduced-motion/.test(this.media)) return; return al.apply(this, a); }; } };
// records every setInterval of the poll period (rm.js REST_POLL_MS) and its clear
const TRACK = { fn: ms => { const L = window.__iv = { active: new Set(), log: [] }; const si = window.setInterval, ci = window.clearInterval;
  window.setInterval = function (f, d, ...a) { const id = si.call(window, f, d, ...a); if (d === ms) { L.active.add(id); L.log.push(['set', performance.now()]); } return id; };
  window.clearInterval = function (id) { if (L.active.delete(id)) L.log.push(['clear', performance.now()]); return ci.call(window, id); }; }, arg: POLL_MS };

// a served copy of the LIVE js/rm.js with one const rewritten (exactly one match, else instrument fault)
const PATCH = {
  noheal: [/const REST_HEAL = true;/, 'const REST_HEAL = false;'],
  slowpoll: [/const REST_POLL_MS = 1000;/, 'const REST_POLL_MS = 600000;'],
};
async function open(url, patch) {
  const page = await browser.newPage(); await page.setViewport(H.VIEWS.desktop);
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
  await page.evaluateOnNewDocument(() => { try { localStorage.clear(); } catch (e) { /* no storage */ } });
  await page.evaluateOnNewDocument(H.RECORDER);
  await page.evaluateOnNewDocument(MUTE.fn, true);
  await page.evaluateOnNewDocument(TRACK.fn, TRACK.arg);
  let patched = null;
  if (patch) {
    const src = await (await fetch(H.BASE + '/js/rm.js', { cache: 'no-store' })).text(), [re, to] = PATCH[patch];
    const hits = (src.match(new RegExp(re.source, 'g')) || []).length;
    if (hits !== 1) throw new Error(`patch ${patch}: ${hits} matches in js/rm.js (need exactly 1)`);
    const body = src.replace(re, to); patched = 0;
    await page.setRequestInterception(true);
    page.on('request', req => { if (new URL(req.url()).pathname === '/js/rm.js') { patched++; req.respond({ status: 200, contentType: 'text/javascript; charset=utf-8', body }); } else req.continue(); });
  }
  const pageErrors = []; page.on('pageerror', e => pageErrors.push(String(e).slice(0, 160)));
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => document.documentElement.dataset.roundState === 'idle' && /^(spine|procedural|procedural-fallback)$/.test(document.documentElement.dataset.rig || ''), { timeout: 20000 });
  await H.sleep(400);
  if (patch && patched !== 1) throw new Error(`patch ${patch}: rm.js served ${patched} times (need 1)`);
  return { page, pageErrors };
}
const LOOPS = () => document.getAnimations().filter(a => a.playState === 'running' && a.effect && a.effect.getComputedTiming().iterations === Infinity && a.effect.target && a.effect.target.closest && a.effect.target.closest('#board')).length;

// one full round, then rest; returns the page at rest plus the poll lifecycle samples
async function playToRest(url, patch) {
  const { page, pageErrors } = await open(url, patch);
  const ivRestBefore = await page.evaluate(() => window.__iv.active.size);
  for (const n of H.PICKS) { await page.click(`#board .cell[data-index="${n}"]`); await H.sleep(60); }
  await H.sleep(300);
  await page.click('#play');
  await page.waitForFunction(() => window.__rec.trace.some(t => t.type === 'landing'), { timeout: 20000 });
  const ivInRound = await page.evaluate(() => window.__iv.active.size);
  await page.waitForFunction(() => window.__rec.trace.some(t => t.type === 'round-settled'), { timeout: 25000 });
  await H.sleep(1500);   // ceremony tail + plate: the board is back on its idle loops
  const rest = await page.evaluate(`(() => ({ iv: window.__iv.active.size, loops: (${LOOPS})(), rm: document.documentElement.dataset.rm, state: document.documentElement.dataset.roundState, hidden: document.hidden }))()`);
  return { page, pageErrors, ivRestBefore, ivInRound, rest };
}
// flip normal -> reduce with the change event muted; sample every frame for `ms`: first frame with 0 loops AND data-rm 1
async function flipAndWatch(page, ms) {
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  return page.evaluate(`new Promise(res => { const loops = ${LOOPS}, t0 = performance.now(), mq = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let healedAt = null; const f = ts => { if (healedAt == null && loops() === 0 && document.documentElement.dataset.rm === '1') healedAt = performance.now() - t0;
      if (performance.now() - t0 < ${ms}) requestAnimationFrame(f); else res({ mqReduce: mq, healedAt, loopsEnd: loops(), rmEnd: document.documentElement.dataset.rm, rmChange: window.__rec.trace.filter(t => t.type === 'rm-change').length }); };
    requestAnimationFrame(f); })`);
}
const snap = (page) => page.evaluate(`(() => ({ loops: (${LOOPS})(), rm: document.documentElement.dataset.rm }))()`);
const fmt = t => `rest loops ${t.rest.loops} (state ${t.rest.state}, hidden ${t.rest.hidden}) · mq reduce ${t.w.mqReduce} · healed ${t.w.healedAt == null ? 'NEVER' : '+' + Math.round(t.w.healedAt) + ' ms'} · end loops ${t.w.loopsEnd} data-rm ${t.w.rmEnd}${t.errors.length ? ' · errors ' + t.errors.join(' | ') : ''}`;
async function restTrial(url, patch = null) {
  const t = await playToRest(url, patch);
  t.w = await flipAndWatch(t.page, HEAL_MS);
  t.errors = await t.page.evaluate(() => window.__rec.errors).then(e => e.concat(t.pageErrors));
  await t.page.close();
  return t;
}
const healedOk = t => t.rest.loops > 0 && !t.rest.hidden && t.w.mqReduce && t.w.healedAt != null && t.w.healedAt <= HEAL_MS && t.w.loopsEnd === 0 && t.w.rmEnd === '1' && !t.errors.length;
function cpuGate(label) { const c = H.cpu(); R.info(`CPU before ${label}: ${c} %`); if (!(c <= CPU_MAX)) { R.fault(`COULD NOT RUN ${label}`, `CPU ${c} % > ${CPU_MAX} %`); return false; } return true; }

try {
  const LIVE = H.gameUrl(H.SEEDS.lastHit);
  await H.ensureSnapServer();
  const T11 = H.snapUrl('s11-t11-snapshot', `?serverSeeds=${H.SEEDS.lastHit}&clientSeed=int-c1`);

  // P · live
  if (cpuGate('P live')) {
    const live = []; for (let i = 0; i < TRIALS; i++) live.push(await restTrial(LIVE));
    R.verdict(live.every(healedOk), `P at-rest missed switch, live build: 0 endless board loops + data-rm 1 within ${HEAL_MS} ms, no input (${TRIALS} trials)`, live.map(fmt).join(' || '));
    // L · lifecycle from the same trials
    R.verdict(live.every(t => t.ivRestBefore === 1 && t.ivInRound === 0 && t.rest.iv === 1), `L idle poll: 1 armed at rest before PLAY, 0 during the round, 1 after the settle`,
      live.map(t => `${t.ivRestBefore}/${t.ivInRound}/${t.rest.iv}`).join(' · '));
  }
  // controls
  if (cpuGate('P controls')) {
    const c1 = []; for (let i = 0; i < 2; i++) c1.push(await restTrial(T11));
    R.verdict(c1.every(healedOk), '[control] P on the s11-t11 snapshot (no at-rest heal) (must FAIL)', c1.map(fmt).join(' || '), true);
    R.info(`L on s11-t11 (no poll expected): ${c1.map(t => `${t.ivRestBefore}/${t.ivInRound}/${t.rest.iv}`).join(' · ')}`);
    const c2 = []; for (let i = 0; i < 2; i++) c2.push(await restTrial(LIVE, 'noheal'));
    R.verdict(c2.every(healedOk), '[control] P on the live build served with REST_HEAL = false (must FAIL)', c2.map(fmt).join(' || '), true);
  }
  // D · pointerdown
  if (cpuGate('D pointerdown')) {
    const pd = async patch => {
      const t = await playToRest(LIVE, patch);
      const w = await flipAndWatch(t.page, PD_QUIET_MS);
      await t.page.mouse.move(6, 6); await t.page.mouse.down(); await t.page.mouse.up();
      const tDown = Date.now(); await H.sleep(PD_MS); const after = await snap(t.page); const dt = Date.now() - tDown;
      const errors = (await t.page.evaluate(() => window.__rec.errors)).concat(t.pageErrors);
      await t.page.close();
      return { restLoops: t.rest.loops, quiet: w, after, dt, errors };
    };
    const fd = d => `rest loops ${d.restLoops} · ${PD_QUIET_MS} ms after the flip: loops ${d.quiet.loopsEnd} data-rm ${d.quiet.rmEnd} (healed ${d.quiet.healedAt == null ? 'no' : '+' + Math.round(d.quiet.healedAt)}) · ${d.dt} ms after pointerdown: loops ${d.after.loops} data-rm ${d.after.rm}${d.errors.length ? ' · errors ' + d.errors.join(' | ') : ''}`;
    const pdOk = d => d.restLoops > 0 && d.quiet.healedAt == null && d.quiet.loopsEnd > 0 && d.after.loops === 0 && d.after.rm === '1' && !d.errors.length;
    const d1 = []; for (let i = 0; i < 2; i++) d1.push(await pd('slowpoll'));
    R.verdict(d1.every(pdOk), `D pointerdown heal (idle poll pushed to 600 s): unhealed ${PD_QUIET_MS} ms after the flip, healed at the first sample after one pointerdown (sleep ${PD_MS} ms + read; the measured gap is printed)`, d1.map(fd).join(' || '));
    const d2 = await pd('noheal');
    R.verdict(pdOk(d2), '[control] D on the live build served with REST_HEAL = false (must FAIL)', fd(d2), true);
  }
} catch (err) { R.fault('crash', String(err && err.stack || err).split('\n').slice(0, 3).join(' | ')); }
finally { await close(); H.stopServer(); H.stopSnapServer(); }
R.out.forEach(l => console.log(l));
if (R.notRun.length) console.log('NOT RUN: ' + R.notRun.join('; '));
console.log(`server: ${server}`);
console.log(R.fails ? `RESULT FAIL (${R.fails} bad lines${R.faults ? `, of which ${R.faults} INSTRUMENT FAULT(s)` : ''})` : 'RESULT PASS (every line passes, every must-fail control fails)');
process.exit(R.fails ? 1 : 0);
