// S10 M1 · port of _s9-rm-toggle-check.mjs to the REAL game: reduced motion switched DURING a round, after the last landing and
// before the first lid (the window INT-C1 now waits in). The chest ceremony reads the mode in force when it starts.
//  A · commit under reduced motion -> flip to normal after the 10th landing -> the round completes on its normal path (trace
//      `rearm`, no recovery), the normal ceremony ran (a gfx-chest-open lid animation on every hit), first lid >= 593 ms after the
//      actual last landing, 0 page errors (M2: which lid path ran is read from the lid trace; the lid start from it too)
//  B · commit normal -> flip to reduced motion after the 10th landing -> completes, every lid took the reduced path (lid trace
//      reduced, no gfx-chest-open), first lid >= 593 ms after the last landing, 0 infinite loops left running on the board, 0 errors
// Must-fail control: A with a sabotage shim (Element.getAnimations throws on board tiles once the flip happened: the relevant-
// effects wait then throws) -> the round only ends through the recovery path, no `rearm` trace -> FAIL.
// S11 t11b: every trial also samples the board loops 4 s after the settle; B is repeated TOGGLE_TRIALS (10) times on desktop with a
// "+4 s" line; a DETERMINISTIC missed switch (the 'change' listener suppressed) must be healed by the live build, and the s11-t10 build
// (the race, inherited from M3g) is its must-fail control; the s11-t10 natural-trial count is INFO (intermittent).
// Flip timing is not measured (no CPU gate). Run from swoob-keno/:  node _s10-game-rm-toggle.mjs
import * as H from './_s10-game-harness.mjs';

const R = H.reporter();
const server = await H.ensureServer();
const { browser, close } = await H.launch('toggle');
const SABOTAGE = { fn: on => { if (!on) return; const o = Element.prototype.getAnimations;
  Element.prototype.getAnimations = function (...a) { if (window.__flipped && this.classList && this.classList.contains('cell')) throw new Error('sabotage: getAnimations'); return o.apply(this, a); }; } };

// S11 t11b: a DETERMINISTIC missed switch: the prefers-reduced-motion 'change' listener is never registered (the page still sees the
// new value through matchMedia().matches), so only the game's own self-heal can notice the flip
const MUTE = { fn: on => { if (!on) return; const P = MediaQueryList.prototype, ae = P.addEventListener, al = P.addListener;
  P.addEventListener = function (t, ...a) { if (t === 'change' && /reduced-motion/.test(this.media)) return; return ae.call(this, t, ...a); };
  P.addListener = function (...a) { if (/reduced-motion/.test(this.media)) return; return al.apply(this, a); }; } };
async function trial(vp, from, to, sabotage = false, url = H.gameUrl(H.SEEDS.lastHit), mute = false) {
  const { page, pageErrors } = await H.openGame(browser, { url, vp, rm: from === 'reduce', onNewDoc: [{ fn: SABOTAGE.fn, arg: sabotage }, { fn: MUTE.fn, arg: mute }] });
  for (const n of H.PICKS) { await page.click(`#board .cell[data-index="${n}"]`); await H.sleep(60); }
  await H.sleep(300);
  let recovered = false; await page.exposeFunction('__recovered', () => { recovered = true; });
  await page.evaluate(() => addEventListener('swoob:round-settled', e => { if (e.detail && e.detail.recovered) window.__recovered(); }));
  await page.click('#play');
  await page.waitForFunction(() => window.__rec.trace.filter(t => t.type === 'landing').length >= 10, { timeout: 20000 });
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: to }]);
  const flippedBeforeLid = await page.evaluate(() => { window.__flipped = true; return !window.__rec.trace.some(t => t.type === 'lid' || t.type === 'ceremony-start'); });
  let done = true; try { await page.waitForFunction(() => document.documentElement.dataset.roundState === 'settled', { timeout: 15000 }); } catch { done = false; }
  await H.sleep(300);
  const st = await page.evaluate(() => ({ T: window.__rec.trace, anims: window.__rec.anims, errors: window.__rec.errors,
    loops: document.getAnimations().filter(a => a.playState === 'running' && a.effect && a.effect.getComputedTiming().iterations === Infinity && a.effect.target && a.effect.target.closest && a.effect.target.closest('#board')).length }));
  // S11 t11b: a second sample 4 s after the settle (a missed switch left the loops running for good: verotty 206 at +4 s)
  await H.sleep(3700);
  const loops4 = await page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running' && a.effect && a.effect.getComputedTiming().iterations === Infinity && a.effect.target && a.effect.target.closest && a.effect.target.closest('#board')).length);
  await page.close();
  const lands = H.byType(st.T, 'landing'), tLast = Math.max(...lands.map(l => l.landingAt)), lids = H.byType(st.T, 'lid');
  const opens = lids.filter(l => !l.reduced).map(l => l.at).sort((a, b) => a - b);   // M2: the lid ladder is a Web Animation; the trace says which path ran
  const first = Math.min(...lids.map(l => l.at));
  return { done, recovered, rearm: H.byType(st.T, 'rearm').length === 1, flippedBeforeLid, lids: lids.length, lidsReduced: lids.filter(l => l.reduced).length, opens: opens.length,
    sep: first - tLast, loops: st.loops, loops4, rmChangeAt: (H.byType(st.T, 'rm-change')[0] || {}).at, lastLanding: tLast, errors: st.errors.concat(pageErrors) };
}
const txt = o => JSON.stringify({ ...o, sep: Math.round(o.sep * 10) / 10 });
try {
  for (const [name, vp] of [['desktop', H.VIEWS.desktop], ['phone393', H.VIEWS.phone393]]) {
    const a = await trial(vp, 'reduce', 'no-preference');
    R.verdict(a.done && a.rearm && !a.recovered && a.flippedBeforeLid && a.opens === 3 && a.lidsReduced === 0 && a.sep >= 610 - 1000 / 60 && !a.errors.length, `toggle ${name} A reduced -> normal after the last landing, before the lid`, txt(a));
    const b = await trial(vp, 'no-preference', 'reduce');
    R.verdict(b.done && b.rearm && !b.recovered && b.flippedBeforeLid && b.opens === 0 && b.lidsReduced === 3 && b.sep >= 610 - 1000 / 60 && b.loops === 0 && !b.errors.length, `toggle ${name} B normal -> reduced after the last landing, before the lid`, txt(b));
  }
  // S11 t11b · the +4 s line: B (normal -> reduced after the 10th landing) leaves 0 endless board loops running 4 s after the settle, in
  // TRIALS_4S more desktop trials (the failure was intermittent: verotty 4/12 on s11-t10, 5/12 on M3g). Must-fail control: the s11-t10
  // build in the same number of trials (at least one trial must leave loops running).
  const TRIALS_4S = +(process.env.TOGGLE_TRIALS || 10), live4 = [], ctl4 = [];
  const tag = t => `${t.loops4}${t.rmChangeAt == null ? ' (no rm-change trace)' : ` (rm-change +${Math.round(t.rmChangeAt - t.lastLanding)} ms)`}`;
  for (let i = 0; i < TRIALS_4S; i++) live4.push(await trial(H.VIEWS.desktop, 'no-preference', 'reduce'));
  R.verdict(live4.every(x => x.loops4 === 0), `toggle desktop B +4 s: 0 endless board loops 4 s after the settle in ${TRIALS_4S} trials (normal -> reduced after the 10th landing)`, `loops at +4 s per trial (the game's rm-change trace vs the last landing): ${live4.map(tag).join(', ')}`);
  await H.ensureSnapServer();
  for (let i = 0; i < TRIALS_4S; i++) ctl4.push(await trial(H.VIEWS.desktop, 'no-preference', 'reduce', false, H.snapUrl('s11-t10-snapshot', `?serverSeeds=${H.SEEDS.lastHit}&clientSeed=int-c1`)));
  // the natural miss is intermittent (0-3 in 10 here), so this is INFO; the deterministic must-fail control is the suppressed switch below
  R.info(`toggle desktop B +4 s on the s11-t10 build, ${TRIALS_4S} natural trials: ${ctl4.filter(x => x.loops4 > 0).length} left loops running (${ctl4.map(tag).join(', ')})`);
  // the same with the 'change' event suppressed (a missed switch, every time): the live build heals, the s11-t10 build must not
  const m1 = [], m2 = [];
  for (let i = 0; i < 3; i++) m1.push(await trial(H.VIEWS.desktop, 'no-preference', 'reduce', false, H.gameUrl(H.SEEDS.lastHit), true));
  R.verdict(m1.every(x => x.loops4 === 0 && x.loops === 0 && x.lidsReduced === 3), 'toggle desktop B with the change event SUPPRESSED (a missed switch): the self-heal tears the loops down before the settle and they stay down (+4 s), every lid reduced',
    m1.map(x => `loops ${x.loops}/+4 s ${x.loops4} · lids reduced ${x.lidsReduced}/3 · rm-change ${x.rmChangeAt == null ? 'none' : '+' + Math.round(x.rmChangeAt - x.lastLanding) + ' ms'}`).join(' · '));
  for (let i = 0; i < 2; i++) m2.push(await trial(H.VIEWS.desktop, 'no-preference', 'reduce', false, H.snapUrl('s11-t10-snapshot', `?serverSeeds=${H.SEEDS.lastHit}&clientSeed=int-c1`), true));
  R.verdict(m2.every(x => x.loops4 === 0), '[control] the same suppressed switch on the s11-t10 build (must FAIL)', m2.map(x => `loops ${x.loops}/+4 s ${x.loops4}`).join(' · '), true);
  const c = await trial(H.VIEWS.desktop, 'reduce', 'no-preference', true);
  R.verdict(c.done && c.rearm && !c.recovered && !c.errors.length, '[control] toggle desktop A with a sabotage shim (getAnimations throws on tiles after the flip) (must FAIL)', txt(c), true);
} catch (err) { R.fault('crash', String(err && err.stack || err).split('\n').slice(0, 3).join(' | ')); }
finally { await close(); H.stopServer(); H.stopSnapServer(); }
R.out.forEach(l => console.log(l));
console.log(`server: ${server}`);
console.log(R.fails ? `RESULT FAIL (${R.fails} bad lines${R.faults ? `, of which ${R.faults} INSTRUMENT FAULT(s)` : ''})` : 'RESULT PASS (every line passes, the must-fail control fails)');
process.exit(R.fails ? 1 : 0);
