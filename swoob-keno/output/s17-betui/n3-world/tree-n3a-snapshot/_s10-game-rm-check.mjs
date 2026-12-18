// S10 M2 · V60 + V62 (HIT-RULES-D14 S8.42 / S8.47) on the REAL game, ported from the V60 / V62 part of _s9-rm-check.mjs (whose V61
// machinery stays the preview's instrument; the game's V61 runs in _s10-game-v61.mjs). Reduced motion = the OS setting here; the
// CALM (RUSTIG) setting takes the same js/rm.js path (checked in the setup lines below).
//  V60 · no motion effects under reduced motion, a full seeded 10-shot round: 0 shell nodes, 0 muzzle bursts, 0 fire / muzzle /
//        impact rig clips, 0 impact surfaces, 0 hit flashes, 0 wreck / break / sink strip animations, 0 coin animations, 0 transform
//        animations on tiles. Must-fail control: the same probe without reduced motion counts > 0 for each item.
//  V62 · order and timing parity, the same seeded draw with reduced motion on and off: landings within 16 ms of the normal landing
//        times (M1 finding m7 fixed: the RM landing keeps fire + flight), received order + round record byte-equal, start-to-start
//        >= step, settle within 16 ms; the V50 receipt stall under RM (shot 5 starts on receipt, then 340 apart, no catch-up); end of
//        the draw: every hit shows its chest with the badge, every drawn-not-picked tile its ring at .7, the ceremony lid crossfaded.
//        Must-fail control: reduced motion with --shot-step-ms forced to 100 ms -> start-to-start < 340 -> FAIL.
//  Setup: the CALM button switches the same path (html[data-rm] = 1, idle loops stop, glow layers on) and back.
//  M3 · TURBO: V60 and V62 run again with the player's TURBO tap (step 150). The turbo step equals the 150 ms floor, so the V62 control
//  in turbo is the M1 snapshot (no floor) with --shot-step-ms 100 ms in html.turbo -> 100 < 150 -> FAIL.
// Timing lines count only with CPU < 60 % before AND after (else RESULT INVALID, exit 2). Run: node _s10-game-rm-check.mjs
import * as H from './_s10-game-harness.mjs';

const R = H.reporter();
let STEP = 340;
const cpu0 = H.cpu();
const server = await H.ensureServer();
await H.ensureSnapServer();
const { browser, close } = await H.launch('rmchk');
const r1 = x => Math.round(x * 10) / 10;

async function round(vp, { rm, extra = '', css = null, turbo = false, url = null } = {}) {
  const { page, pageErrors } = await H.openGame(browser, { url: url || H.gameUrl(H.SEEDS.lastHit, extra), vp, rm, css, turbo });
  const r = await H.pickAndPlay(page, H.PICKS, { timeout: 40000 });
  r.end = await page.evaluate(() => {
    const op = e => (e ? +getComputedStyle(e).opacity : null);
    // null-safe: the must-fail control in turbo runs the M1 snapshot, whose chests are the old DOM (no .chB)
    const hits = [...document.querySelectorAll('#board .cell.hit')].map(c => ({ n: +c.dataset.n, chestShown: !!c.querySelector('.chB') && !c.querySelector('.chB').classList.contains('off'), grpC: op(c.querySelector('.swp .grpC')), badge: op(c.querySelector('.badge')), lid2: op(c.querySelector('.lid2')) }));
    const rings = [...document.querySelectorAll('#board .cell.drawn')].map(c => ({ n: +c.dataset.n, ring: op(c.querySelector('.ring')) }));
    return { hits, rings };
  });
  r.errors = r.errors.concat(pageErrors);
  await page.close();
  return r;
}
function v60(r) {
  const c = {
    shells: r.nodes.filter(n => n.kind === 'cannon-shell').length, bursts: r.nodes.filter(n => n.kind === 'cannon-burst').length,
    rigClips: r.rig.filter(x => ['fire', 'muzzle', 'impact'].includes(x.kind)).length, impactSurfaces: r.impacts.length,
    hitFlashes: r.nodes.filter(n => n.kind === 'hitflash').length,
    stripAnims: r.waapi.filter(w => /strip/.test(w.cls) && /wreck|brk/.test(w.parent) || (w.cls === 'bdrop' && w.tf && w.cell != null && w.start != null && w.created > (H.byType(r.trace, 'commit')[0] || {}).at)).length,
    coinAnims: r.waapi.filter(w => /coins/.test(w.cls)).length,
    tileTransforms: r.waapi.filter(w => w.cell != null && w.tf && w.created > (H.byType(r.trace, 'commit')[0] || {}).at).length,
  };
  return c;
}
const sum = c => Object.values(c).reduce((a, b) => a + b, 0);
try {
  for (const turbo of [false, true]) for (const [vn, vp] of [['desktop', H.VIEWS.desktop], ['phone393', H.VIEWS.phone393]]) {
    STEP = turbo ? 150 : 340;
    const vname = vn + (turbo ? ' TURBO' : '');
    const off = await round(vp, { rm: false, turbo }), on = await round(vp, { rm: true, turbo });
    const cOn = v60(on), cOff = v60(off);
    R.verdict(sum(cOn) === 0 && !on.errors.length, `V60 ${vname} reduced motion: no motion effects in a full round`, JSON.stringify(cOn) + ` · rig ${on.rigFlag}`);
    const gunShown = off.rig.some(x => x.kind === 'fire');
    const allPos = cOff.shells > 0 && cOff.rigClips > 0 && cOff.impactSurfaces > 0 && cOff.hitFlashes > 0 && cOff.stripAnims > 0 && cOff.coinAnims > 0 && cOff.tileTransforms > 0;
    R.verdict(!allPos, `V60 ${vname} control without reduced motion: every item must count > 0 (must FAIL the zero rule)`, JSON.stringify(cOff) + ` · rig ${off.rigFlag}${gunShown ? '' : ' (no fire clip: gun off-screen on this layout)'}`, true);
    // V62 parity
    const lOn = H.byType(on.trace, 'landing'), lOff = H.byType(off.trace, 'landing'), oOn = H.byType(on.trace, 'commit')[0].origin, oOff = H.byType(off.trace, 'commit')[0].origin;
    const dl = lOn.map(l => Math.abs((l.landingAt - oOn) - (lOff.find(x => x.drawIndex === l.drawIndex).landingAt - oOff))), dmax = Math.max(...dl);
    const recOk = H.byType(on.trace, 'round-settled')[0].record === H.byType(off.trace, 'round-settled')[0].record && JSON.stringify(H.byType(on.trace, 'commit')[0].record.map(({ k, n, hit }) => [k, n, hit])) === JSON.stringify(H.byType(off.trace, 'commit')[0].record.map(({ k, n, hit }) => [k, n, hit]));
    const orderOk = JSON.stringify(H.byType(on.trace, 'shot-start').map(s => s.cellIndex)) === JSON.stringify(H.byType(off.trace, 'shot-start').map(s => s.cellIndex));
    const starts = H.byType(on.trace, 'shot-start').map(s => s.scheduledAt), gaps = starts.slice(1).map((s, i) => r1(s - starts[i]));
    const dS = Math.abs((H.byType(on.trace, 'settle')[0].at - oOn) - (H.byType(off.trace, 'settle')[0].at - oOff));
    const endHits = on.end.hits.length === 3 && on.end.hits.every(h => h.chestShown && h.grpC === 1 && h.badge === 1);
    const endRings = on.end.rings.length > 0 && on.end.rings.every(r => Math.abs(r.ring - 0.7) < 0.01);
    const ceremonyOk = on.end.hits.every(h => h.lid2 === 1);
    R.verdict(dmax <= 16 && orderOk && recOk && gaps.every(g => g >= STEP - 0.5) && dS <= 16 && endHits && endRings && ceremonyOk && !on.errors.length, `V62 ${vname} parity RM vs normal`,
      `landing |d| max ${r1(dmax)} ms · order equal ${orderOk} · record byte-equal ${recOk} · start gaps ${JSON.stringify([...new Set(gaps)])} · settle d ${r1(dS)} ms · end: hits chest+badge ${endHits} (${on.end.hits.length}) · drawn rings .7 ${endRings} (${on.end.rings.length}) · lid crossfaded ${ceremonyOk}`);
    const st = await round(vp, { rm: true, turbo, extra: '&probeLate=4:2000' });
    const ss = H.byType(st.trace, 'shot-start'), rc = H.byType(st.trace, 'commit')[0].record, g2 = ss.slice(1).map((s, i) => r1(s.scheduledAt - ss[i].scheduledAt)), s4 = ss[4].scheduledAt - rc[4].at;
    R.verdict(s4 >= -0.5 && s4 <= 16 && g2.every(g => g >= STEP - 0.5) && g2.slice(4).every(g => Math.abs(g - STEP) <= 16), `V62 ${vname} V50 stall under RM (shot 5 starts on receipt, then ${STEP} apart, no catch-up)`, `shot 5 start - receipt ${r1(s4)} ms · gaps ${JSON.stringify(g2)}`);
    const k = turbo ? await round(vp, { rm: true, turbo, css: 'html.turbo{--shot-step-ms:100ms}', url: H.snapUrl('s10-m1-snapshot', `?serverSeeds=${H.SEEDS.lastHit}&clientSeed=int-c1`) })
      : await round(vp, { rm: true, css: ':root{--shot-step-ms:100ms}' }), sk = H.byType(k.trace, 'shot-start').map(s => s.scheduledAt), gk = sk.slice(1).map((s, i) => r1(s - sk[i]));
    R.verdict(gk.every(g => g >= STEP - 0.5), `V62 ${vname} control: reduced motion with --shot-step-ms 100 ms${turbo ? ' on the M1 snapshot (no floor)' : ''} (must FAIL)`, `gaps ${JSON.stringify([...new Set(gk)])}`, true);
  }
  // setup: the CALM button takes the same path as the OS setting
  { const { page } = await H.openGame(browser, { url: H.gameUrl(H.SEEDS.lastHit), vp: H.VIEWS.desktop });
    const st = await page.evaluate(async () => {
      const loops = () => document.getAnimations().filter(a => a.playState === 'running' && a.effect && a.effect.getComputedTiming().iterations === Infinity && a.effect.target.closest && a.effect.target.closest('#board')).length;
      const before = { rm: document.documentElement.dataset.rm, loops: loops(), glow: document.querySelectorAll('#board .rmhl.live').length };
      document.getElementById('rustig').click(); await new Promise(r => setTimeout(r, 300));
      const on = { rm: document.documentElement.dataset.rm, loops: loops(), glow: document.querySelectorAll('#board .rmhl.live').length, pressed: document.getElementById('rustig').getAttribute('aria-pressed') };
      document.getElementById('rustig').click(); await new Promise(r => setTimeout(r, 900));
      const off = { rm: document.documentElement.dataset.rm, loops: loops(), glow: document.querySelectorAll('#board .rmhl.live').length };
      return { before, on, off };
    });
    await page.close();
    R.verdict(st.before.rm === '0' && st.before.loops > 0 && st.on.rm === '1' && st.on.loops === 0 && st.on.glow === 80 && st.on.pressed === 'true' && st.off.rm === '0' && st.off.loops > 0 && st.off.glow === 0,
      'RM setup: the CALM button switches the reduced-motion path on (idle loops 0, glow layers 80) and off again', JSON.stringify(st)); }
} catch (err) { R.fault('crash', String(err && err.stack || err).split('\n').slice(0, 3).join(' | ')); }
finally { await close(); H.stopServer(); H.stopSnapServer(); }
await H.sleep(5000);
const cpu1 = H.cpu(), cpuOk = cpu0 < 60 && cpu1 < 60;
R.out.forEach(l => console.log(l));
console.log(`server: ${server} · CPU before ${cpu0} % after ${cpu1} % -> timing ${cpuOk ? 'COUNTS' : 'DOES NOT COUNT (box busy): the V62 timing lines are not counted'}`);
console.log(R.notRun.length ? 'NOT RUN / NIET UITGEVOERD (never counted as PASS): ' + R.notRun.join(' · ') : 'NOT RUN / NIET UITGEVOERD: none');
console.log(R.fails ? `RESULT FAIL (${R.fails} bad lines${R.faults ? `, of which ${R.faults} INSTRUMENT FAULT(s)` : ''})` : cpuOk ? 'RESULT PASS (every line passes, every must-fail control fails)' : 'RESULT INVALID (CPU): timing not counted');
process.exit(R.fails ? 1 : cpuOk ? 0 : 2);
