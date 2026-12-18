// S11 T2 · NO BIG-WIN SHAKE (Tim 2026-09-29: the payout-gated screen/board shake is removed; the local chest, its light and its sound stay;
// board and controls stay still). A forced 7-of-7 round (DEV forceDraw: pick 7, 7 hits = the biggest pay of that row, far above the old
// 10x shake line), desktop 1440 and phone 393, normal motion.
//  STILL: from PLAY until the re-arm (after it SAME NUMBERS may appear and re-flow the controls once), every animation frame records the computed transform and the rect of the stage,
//    the board, the cabinet, the ladder, the action plaque, the PLAY button and the money wells, plus any element with class "shake" and
//    (until 2 s after the settle) any CSS animation named "shake". PASS = every one of them holds ONE transform and ONE position (within 0.5 px) for the whole win,
//    no .shake element, no shake animation.
//  STILL FIRES: the same round still shows the chest ceremony (every hit tile's lid moves, the coins show) and plays its sound (HINGE per
//    hit, one JINGLE: the module's own log), and the landing impacts attach.
//  MUST-FAIL CONTROL: the same instrument on the M3g build of record (output/s10-m3g-snapshot, which still shook the stage at >= 10x).
// Static pass/fail on motion, not a timing measure: no CPU gate. Run from swoob-keno/:  node _s11-t2-shake-check.mjs   (env KENO_PORT)
import * as H from './_s10-game-harness.mjs';

const R = H.reporter();
const server = await H.ensureServer();
await H.ensureSnapServer();
const { browser, close } = await H.launch('t2');
const FORCE = [...H.PICKS.map(i => i + 1), 1, 5, 6].join(',');   // 1-based: the 7 picks + 3 non-picks
const SEL = ['#stage', '#board', 'main.cabinet', '#ladder', '.action-plaque', '#play', 'footer.money', '.bottom-zone'];
const WATCH = (sel) => {
  const W = window.__t2 = { on: false, all: false, frames: 0, per: {}, shakeEls: 0, shakeAnims: 0, coinCells: [] };
  document.addEventListener('animationstart', e => { if (/shake/i.test(e.animationName)) W.shakeAnims++; }, true);
  // the position window ends at the re-arm (after it the SAME NUMBERS button may appear and re-flow the controls once: not the win);
  // .shake and shake animations are watched until the capture ends
  addEventListener('swoob:presentation-trace', e => { if (e.detail && e.detail.type === 'rearm') W.on = false; });
  const tick = () => {
    if (W.all) { if (document.querySelector('.shake')) W.shakeEls++;
      document.querySelectorAll('#board .coins').forEach(c => { const i = c.closest('.cell') && c.closest('.cell').dataset.index; if (i != null && !W.coinCells.includes(i) && +getComputedStyle(c).opacity > 0.01) W.coinCells.push(i); }); }
    if (W.on) { W.frames++;
      for (const s of sel) { const e = document.querySelector(s); if (!e) continue; const r = e.getBoundingClientRect(), k = `${getComputedStyle(e).transform}|${Math.round(r.left * 2) / 2},${Math.round(r.top * 2) / 2}`;
        (W.per[s] = W.per[s] || {})[k] = ((W.per[s] || {})[k] || 0) + 1; } }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};
async function run(url, vp) {
  const { page, pageErrors } = await H.openGame(browser, { url, vp, onNewDoc: { fn: WATCH, arg: SEL } });
  for (const n of H.PICKS) { await page.click(`#board .cell[data-index="${n}"]`); await H.sleep(120); }
  await page.waitForFunction(() => window.KenoAudio && window.KenoAudio.state().data === 'ready', { timeout: 30000 }).catch(() => {});
  await H.sleep(500);
  const mark = await page.evaluate(() => (window.KenoAudio ? window.KenoAudio.log().length : 0));
  await page.evaluate(() => { window.__t2.on = true; window.__t2.all = true; });
  await page.click('#play');
  await page.waitForFunction(() => window.__rec.trace.some(t => t.type === 'round-settled'), { timeout: 60000 });
  await H.sleep(2000);
  const r = await page.evaluate(mark => ({ w: window.__t2, trace: window.__rec.trace, lidVisible: window.__rec.lidVisible, impacts: window.__rec.impacts.length,
    coinsShown: window.__t2.coinCells.length,
    cues: (window.KenoAudio ? window.KenoAudio.log().slice(mark) : []).filter(x => x.cue && x.status).reduce((o, x) => (o[`${x.cue}:${x.status}`] = (o[`${x.cue}:${x.status}`] || 0) + 1, o), {}) }), mark);
  await page.close();
  const set = JSON.parse(H.byType(r.trace, 'round-settled')[0].record);
  return { ...r, set, errors: pageErrors };
}
try {
  for (const [vname, vp] of [['desktop 1440', H.VIEWS.desktop], ['phone 393', H.VIEWS.phone393]]) {
    for (const [bname, url, control] of [['S11', H.gameUrl(H.SEEDS.lastHit, `&forceDraw=${FORCE}`), false], ['M3g of record [control]', H.snapUrl('s10-m3g-snapshot', `?clientSeed=int-c1&forceDraw=${FORCE}`), true]]) {
      const r = await run(url, vp), mult = Number(set(r).multBps) / 10000, hits = r.set.hits;
      const moved = Object.entries(r.w.per).filter(([, v]) => Object.keys(v).length > 1).map(([s, v]) => `${s} ${Object.keys(v).length} states (${Object.keys(v).slice(0, 3).join(' / ')})`);
      const still = r.w.frames > 30 && !moved.length && !r.w.shakeEls && !r.w.shakeAnims;
      R.verdict(still, `${control ? '[control] ' : ''}T2 ${bname} ${vname}: a ${hits}-hit ${mult}x win: stage, board, cabinet, ladder, plaque, PLAY and wells hold one transform and one position; no .shake element or shake animation${control ? ' (must FAIL)' : ''}`,
        `frames ${r.w.frames} · moved: ${moved.length ? moved.join(' · ') : 'none'} · .shake frames ${r.w.shakeEls} · shake animations ${r.w.shakeAnims}`, control);
      if (!control) {
        const lids = Object.keys(r.lidVisible).length, c = r.cues, hinge = c['HINGE:played'] || 0, jingle = c['JINGLE:played'] || 0, hit = c['HIT:played'] || 0, chest = c['CHEST:played'] || 0;
        R.verdict(mult >= 10 && lids === hits && r.coinsShown === hits && hinge === hits && jingle === 1 && hit === hits && chest === hits && r.impacts >= 10 && !r.errors.length,
          `T2 ${bname} ${vname}: the local win beat still fires (every chest lid moves and shows its coins, HIT + CHEST + HINGE per hit, one JINGLE, 10 impacts)`,
          `payout ${mult}x (>= 10x: ${mult >= 10}) · hits ${hits} · lids moved ${lids} · coins shown ${r.coinsShown} · impacts ${r.impacts} · cues ${JSON.stringify(c)} · page errors ${r.errors.length}`);
      }
    }
  }
} catch (err) { R.fault('crash', String(err && err.stack || err).split('\n').slice(0, 3).join(' | ')); }
finally { await close(); H.stopServer(); H.stopSnapServer(); }
function set(r) { return r.set; }
R.out.forEach(l => console.log(l));
console.log(`server: ${server} · forceDraw ${FORCE} (DEV only) · motion pass/fail, no timing, no CPU gate`);
console.log(R.fails ? `RESULT FAIL (${R.fails} bad lines${R.faults ? `, of which ${R.faults} INSTRUMENT FAULT(s)` : ''})` : 'RESULT PASS (every line passes, every must-fail control fails)');
process.exit(R.fails ? 1 : 0);
