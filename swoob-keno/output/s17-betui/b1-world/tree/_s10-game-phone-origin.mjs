// S10 M3 · V63 (HIT-RULES-D14 S8.43 P2-P4 / V63) on the REAL game, ported from _s9-phone-origin-check.mjs onto the game's trace bus.
// Phones 360 / 393 / Pixel 7 412, board 40, gun HIDDEN. On these phones the game's bastion gun fits, so the gate forces the hidden
// path the way a real layout would: an invisible <button> (opacity 0.001, pointer-events none) over the bottom-left gun box, present
// from DOMContentLoaded; the game's P1 clearance test counts every button as a control, so the gun is hidden for every round (checked:
// the rig's layout reports hidden). The board, the bar and the draw are untouched. Per phone, 5 rounds x 10 shots (normal motion):
//  - ONE shot origin for all 50 shells: x = 5 px (S8.43 P2, orchestrator ruling r10), y below the centre of the bottom board row and
//    the whole 40 px shell sprite above the bar (the bottom zone); read from each shell node's own start (left / top)
//  - P3: >= 60 % of the shell sprite on screen on its first flight frame; >= 80 % of each flight's frames with >= 50 % on screen;
//    the bar never overlaps the shell (per-rAF rects of every .cannon-shell)
//  - P4: flag and crab never shown below 480 px (sampled every 100 ms over the whole run); 40 tiles; 10 shot-start traces per round
// Must-fail control: the M2b build (/snap/ server, same art + blocker) whose hidden-gun origin is x = 0 -> first-frame share 50 % -> FAIL.
// Static geometry (no timing bound): no CPU gate. Run from swoob-keno/:  node _s10-game-phone-origin.mjs
import * as H from './_s10-game-harness.mjs';

const R = H.reporter();
const server = await H.ensureServer();
await H.ensureSnapServer();
const { browser, close } = await H.launch('v63');
const ROUNDS = +(process.env.ROUNDS || 5), SHELL = 40;
const r1 = x => Math.round(x * 10) / 10;

const TRACK = () => {
  const V = window.__v63 = { shells: [], acc: { flag: 0, crab: 0, samples: 0 } };
  const track = el => {
    const f = { left: parseFloat(el.style.left), top: parseFloat(el.style.top), first: null, firstCx: null, firstDt: null, added: performance.now(), n: 0, on: 0, barHits: 0 };
    V.shells.push(f);
    const tick = () => {
      if (!el.isConnected) return;
      // the SPRITE's own square (its untransformed size about the centre): the bounding box of a rotated shell is larger than the
      // sprite and would count empty corners off-screen
      const r = el.getBoundingClientRect(), hw = el.offsetWidth / 2, hh = el.offsetHeight / 2, cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2;
      const vis = Math.max(0, Math.min(cx + hw, innerWidth) - Math.max(cx - hw, 0)) * Math.max(0, Math.min(cy + hh, innerHeight) - Math.max(cy - hh, 0)) / ((4 * hw * hh) || 1);
      const b = document.querySelector('.bottom-zone').getBoundingClientRect();
      if (f.first === null) { f.first = +vis.toFixed(3); f.firstCx = +cx.toFixed(2); f.firstDt = +(performance.now() - f.added).toFixed(1); f.firstW = innerWidth; f.firstSx = scrollX; f.firstVv = window.visualViewport ? +visualViewport.offsetLeft.toFixed(2) : null; }
      f.n++; if (vis >= 0.5) f.on++;
      if (r.right > b.left && r.left < b.right && r.bottom > b.top && r.top < b.bottom) f.barHits++;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  document.addEventListener('DOMContentLoaded', () => {
    // the gate's blocker: a near-invisible button over the bottom-left gun box -> the game's P1 test hides the gun
    const b = document.createElement('button'); b.id = 'v63-blocker'; b.tabIndex = -1; b.setAttribute('aria-hidden', 'true');
    b.style.cssText = 'position:fixed;left:0;bottom:0;width:170px;height:150px;opacity:0.001;pointer-events:none;z-index:1;border:0;padding:0;background:#000';
    document.body.appendChild(b);
    new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.classList && n.classList.contains('cannon-shell')) track(n); })))
      .observe(document.body, { childList: true, subtree: true });
  });
  setInterval(() => { const f = document.querySelector('.amb-flag'), c = document.querySelector('.amb-crab'); V.acc.samples++; if (f && !f.hidden) V.acc.flag++; if (c && !c.hidden) V.acc.crab++; }, 100);
};

async function run(url, vp) {
  const { page, pageErrors } = await H.openGame(browser, { url, vp, onNewDoc: { fn: TRACK } });
  for (const n of H.PICKS) { await page.click(`#board .cell[data-index="${n}"]`); await H.sleep(60); }
  const geo = [];
  for (let i = 0; i < ROUNDS; i++) {
    const before = await page.evaluate(() => window.__rec.trace.filter(t => t.type === 'round-settled').length);
    await page.click('#play');
    await page.waitForFunction(n => window.__rec.trace.filter(t => t.type === 'round-settled').length > n, { timeout: 40000 }, before);
    await H.sleep(400);
    geo.push(await page.evaluate(() => { const L = window.__swoobRig && window.__swoobRig.state ? window.__swoobRig.state.layout : null;
      const cells = [...document.querySelectorAll('#board .cell')], last = cells[cells.length - 1].getBoundingClientRect(), bar = document.querySelector('.bottom-zone').getBoundingClientRect();
      return { hidden: L ? L.hidden : null, mode: L ? L.mode : null, rowCentre: last.top + last.height / 2, barTop: bar.top, tiles: cells.length }; }));
  }
  const r = await page.evaluate(() => ({ v: window.__v63, shots: window.__rec.trace.filter(t => t.type === 'shot-start').length, errors: window.__rec.errors }));
  await page.close();
  return { ...r, geo, errors: r.errors.concat(pageErrors) };
}
function judge(r) {
  const S = r.v.shells, o = [...new Set(S.map(s => `${r1(s.left)},${r1(s.top)}`))], g = r.geo[0];
  const x = S.length ? S[0].left : NaN, y = S.length ? S[0].top : NaN;
  const firstMin = Math.min(...S.map(s => s.first ?? 0)), onMin = Math.min(...S.map(s => (s.n ? s.on / s.n : 0))), barHits = S.reduce((a, s) => a + s.barHits, 0);
  return { S, o, x, y, g, firstMin, onMin, barHits, hidden: r.geo.every(q => q.hidden === true), rowOk: y > g.rowCentre, barOk: y + SHELL / 2 <= g.barTop };
}
try {
  for (const [vname, vp] of [['phone 360', H.VIEWS.phone360], ['phone 393', H.VIEWS.phone393], ['pixel7 412', H.VIEWS.pixel7]]) {
    const r = await run(H.gameUrl(H.SEEDS.lastHit), vp), j = judge(r);
    if (!j.hidden) { R.fault(`V63 ${vname}`, `the gun was not hidden in every round (${JSON.stringify(r.geo.map(q => q.hidden))}): the hidden-gun path was not tested`); continue; }
    if (j.S.length !== ROUNDS * 10) R.fault(`V63 ${vname}`, `${j.S.length} shells tracked for ${ROUNDS * 10} shots (${r.shots} shot-start traces)`);
    R.verdict(j.o.length === 1 && Math.abs(j.x - 5) <= 0.5 && j.rowOk && j.barOk && !r.errors.length, `V63 ${vname} P2: ONE shot origin for all ${j.S.length} shells, x = 5, y below the bottom row centre, the whole shell above the bar`,
      `origin(s) ${JSON.stringify(j.o)} · bottom row centre ${r1(j.g.rowCentre)} < y ${r1(j.y)} · y + ${SHELL / 2} = ${r1(j.y + SHELL / 2)} <= bar top ${r1(j.g.barTop)}${r.errors.length ? ' · errors ' + r.errors.join('; ') : ''}`);
    R.verdict(j.firstMin >= 0.6 && j.onMin >= 0.8 && j.barHits === 0, `V63 ${vname} P3: >= 60 % of the sprite on screen on the first flight frame, >= 80 % of every flight on screen, the bar never over the shell`,
      `first frame min ${(100 * j.firstMin).toFixed(1)} % (worst shell: ${JSON.stringify((() => { const w = j.S.reduce((a, x) => ((x.first ?? 1) < (a.first ?? 1) ? x : a)); return { cx: w.firstCx, dt: w.firstDt, innerW: w.firstW, scrollX: w.firstSx, vvLeft: w.firstVv }; })())}) · flight frames >= 50 % on screen, min per shell ${(100 * j.onMin).toFixed(1)} % · bar overlaps ${j.barHits}`);
    R.verdict(r.v.acc.flag === 0 && r.v.acc.crab === 0 && r.v.acc.samples > 50 && j.g.tiles === 40, `V63 ${vname} P4: flag and crab never shown below 480 px; 40 tiles`,
      `flag shown in ${r.v.acc.flag} / crab in ${r.v.acc.crab} of ${r.v.acc.samples} samples · tiles ${j.g.tiles}`);
  }
  { const r = await run(H.snapUrl('s10-m2b-snapshot', `?serverSeeds=${H.SEEDS.lastHit}&clientSeed=int-c1`), H.VIEWS.phone393), j = judge(r);
    if (!j.hidden) R.fault('V63 control', 'the gun was not hidden on the M2b build: the control did not run');
    else R.verdict(j.firstMin >= 0.6 && Math.abs(j.x - 5) <= 0.5, 'V63 control: the M2b build (hidden-gun origin x = 0), phone 393 (must FAIL)', `origin(s) ${JSON.stringify(j.o)} · first frame min ${(100 * j.firstMin).toFixed(1)} %`, true); }
} catch (err) { R.fault('crash', String(err && err.stack || err).split('\n').slice(0, 3).join(' | ')); }
finally { await close(); H.stopServer(); H.stopSnapServer(); }
R.out.forEach(l => console.log(l));
console.log(`server: ${server} · static geometry (no timing bound, no CPU gate)`);
console.log(R.fails ? `RESULT FAIL (${R.fails} bad lines${R.faults ? `, of which ${R.faults} INSTRUMENT FAULT(s)` : ''})` : 'RESULT PASS (every line passes, the must-fail control fails)');
process.exit(R.fails ? 1 : 0);
