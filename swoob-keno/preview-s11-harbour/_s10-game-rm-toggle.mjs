// S10 M1 · port of _s9-rm-toggle-check.mjs to the REAL game: reduced motion switched DURING a round, after the last landing and
// before the first lid (the window INT-C1 now waits in). The chest ceremony reads the mode in force when it starts.
//  A · commit under reduced motion -> flip to normal after the 10th landing -> the round completes on its normal path (trace
//      `rearm`, no recovery), the normal ceremony ran (a gfx-chest-open lid animation on every hit), first lid >= 593 ms after the
//      actual last landing, 0 page errors (M2: which lid path ran is read from the lid trace; the lid start from it too)
//  B · commit normal -> flip to reduced motion after the 10th landing -> completes, every lid took the reduced path (lid trace
//      reduced, no gfx-chest-open), first lid >= 593 ms after the last landing, 0 infinite loops left running on the board, 0 errors
// Must-fail control: A with a sabotage shim (Element.getAnimations throws on board tiles once the flip happened: the relevant-
// effects wait then throws) -> the round only ends through the recovery path, no `rearm` trace -> FAIL.
// Flip timing is not measured (no CPU gate). Run from swoob-keno/:  node _s10-game-rm-toggle.mjs
import * as H from './_s10-game-harness.mjs';

const R = H.reporter();
const server = await H.ensureServer();
const { browser, close } = await H.launch('toggle');
const SABOTAGE = { fn: on => { if (!on) return; const o = Element.prototype.getAnimations;
  Element.prototype.getAnimations = function (...a) { if (window.__flipped && this.classList && this.classList.contains('cell')) throw new Error('sabotage: getAnimations'); return o.apply(this, a); }; } };

async function trial(vp, from, to, sabotage = false) {
  const { page, pageErrors } = await H.openGame(browser, { url: H.gameUrl(H.SEEDS.lastHit), vp, rm: from === 'reduce', onNewDoc: { fn: SABOTAGE.fn, arg: sabotage } });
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
  await page.close();
  const lands = H.byType(st.T, 'landing'), tLast = Math.max(...lands.map(l => l.landingAt)), lids = H.byType(st.T, 'lid');
  const opens = lids.filter(l => !l.reduced).map(l => l.at).sort((a, b) => a - b);   // M2: the lid ladder is a Web Animation; the trace says which path ran
  const first = Math.min(...lids.map(l => l.at));
  return { done, recovered, rearm: H.byType(st.T, 'rearm').length === 1, flippedBeforeLid, lids: lids.length, lidsReduced: lids.filter(l => l.reduced).length, opens: opens.length,
    sep: first - tLast, loops: st.loops, errors: st.errors.concat(pageErrors) };
}
const txt = o => JSON.stringify({ ...o, sep: Math.round(o.sep * 10) / 10 });
try {
  for (const [name, vp] of [['desktop', H.VIEWS.desktop], ['phone393', H.VIEWS.phone393]]) {
    const a = await trial(vp, 'reduce', 'no-preference');
    R.verdict(a.done && a.rearm && !a.recovered && a.flippedBeforeLid && a.opens === 3 && a.lidsReduced === 0 && a.sep >= 610 - 1000 / 60 && !a.errors.length, `toggle ${name} A reduced -> normal after the last landing, before the lid`, txt(a));
    const b = await trial(vp, 'no-preference', 'reduce');
    R.verdict(b.done && b.rearm && !b.recovered && b.flippedBeforeLid && b.opens === 0 && b.lidsReduced === 3 && b.sep >= 610 - 1000 / 60 && b.loops === 0 && !b.errors.length, `toggle ${name} B normal -> reduced after the last landing, before the lid`, txt(b));
  }
  const c = await trial(H.VIEWS.desktop, 'reduce', 'no-preference', true);
  R.verdict(c.done && c.rearm && !c.recovered && !c.errors.length, '[control] toggle desktop A with a sabotage shim (getAnimations throws on tiles after the flip) (must FAIL)', txt(c), true);
} catch (err) { R.fault('crash', String(err && err.stack || err).split('\n').slice(0, 3).join(' | ')); }
finally { await close(); H.stopServer(); }
R.out.forEach(l => console.log(l));
console.log(`server: ${server}`);
console.log(R.fails ? `RESULT FAIL (${R.fails} bad lines${R.faults ? `, of which ${R.faults} INSTRUMENT FAULT(s)` : ''})` : 'RESULT PASS (every line passes, the must-fail control fails)');
process.exit(R.fails ? 1 : 0);
