// S10 M3 (verotty M2b m-b + m-c) · reduced motion, static checks on the REAL game (root index.html)
//  SWEEP: under reduced motion every element of the document, and its ::before / ::after, has NO CSS transition longer than 1 ms and
//         NO CSS animation longer than 1 ms (M2's universal @media clamp is gone since M2b; this proves the per-subject rules cover
//         everything). Modes: OS reduced motion from first paint; a live OS flip at idle with 3 picks; CALM at idle; desktop also
//         with the pointer hovering a picked and an unpicked tile (the (hover: hover) filter rule). Views desktop 1440 + phone 393.
//         Running Web Animations on the board are listed too (the idle loops must be gone: 0).
//  SELF-HEAL: the OS setting flips while the page's prefers-reduced-motion MediaQueryLists are DEAF (a shim swallows their
//         'change' listeners, as a lost event would). First an instrument check: data-rm must still read 0 after the flip. Then
//         one trigger per run must bring data-rm to 1 and trace rm-change: visibilitychange, pageshow, round start (PLAY; the
//         rm-change must come before the commit trace); M3b: shot start (the flip lands mid-draw after shot 3's start; the rm-change
//         must come before the NEXT shot's start trace; control: the M3 build, which syncs only per round).
// Must-fail controls: the M2b build (output/s10-m2b-snapshot over the same art, /snap/ server) -> the SWEEP fails (hover filter
// 120 ms, .rmhl scale 80 ms, tile button 140 ms) and no SELF-HEAL trigger brings data-rm to 1. Static: no CPU gate.
// Run from swoob-keno/:  node _s10-game-rm-sweep.mjs
import * as H from './_s10-game-harness.mjs';

const R = H.reporter();
const server = await H.ensureServer();
await H.ensureSnapServer();
const { browser, close } = await H.launch('rmsweep');
const M2B = H.snapUrl('s10-m2b-snapshot', `?serverSeeds=${H.SEEDS.lastHit}&clientSeed=int-c1`);

// every run starts from a clean store: CALM is a persisted setting, and one run's CALM must never leak into the next (shared profile)
const CLEAN = () => { try { localStorage.clear(); } catch (e) { /* no storage */ }
  // the lost-flip fallback (as _s10-int-c2-realclock.mjs): the page's own prefers-reduced-motion MediaQueryLists, to re-dispatch a
  // 'change' that CDP emulateMediaFeatures failed to deliver (a Chrome/CDP artifact; both builds alike)
  const o = window.matchMedia.bind(window), mqls = []; window.matchMedia = q => { const m = o(q); if (/prefers-reduced-motion/.test(q)) mqls.push(m); return m; };
  window.__kickRM = () => mqls.forEach(m => m.dispatchEvent(new Event('change'))); };
const SWEEP = () => {
  const ms = v => Math.max(...String(v).split(',').map(x => (x.trim().endsWith('ms') ? parseFloat(x) : parseFloat(x) * 1000) || 0));
  const label = e => (e.id ? '#' + e.id : e.tagName.toLowerCase()) + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
  const tr = {}, an = {}; let nodes = 0;
  for (const e of document.querySelectorAll('*')) {
    for (const pseudo of [null, '::before', '::after']) {
      const cs = getComputedStyle(e, pseudo);
      if (pseudo && (cs.content === 'none' || cs.content === 'normal')) continue;
      nodes++;
      const td = ms(cs.transitionDuration), tp = cs.transitionProperty;
      if (td > 1 && tp !== 'none') { const k = `${label(e)}${pseudo || ''} [${tp.slice(0, 40)} ${td}ms]`; tr[k] = (tr[k] || 0) + 1; }
      const ad = ms(cs.animationDuration);
      if (cs.animationName !== 'none' && ad > 1) { const k = `${label(e)}${pseudo || ''} [${cs.animationName} ${ad}ms]`; an[k] = (an[k] || 0) + 1; }
    }
  }
  const boardWaapi = document.getAnimations().filter(a => a.playState === 'running' && a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest('#board')).length;
  return { nodes, tr, an, boardWaapi, rm: document.documentElement.dataset.rm };
};
async function sweep(url, vp, mode) {
  const page = await browser.newPage(); await page.setViewport(vp);
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: mode === 'load' ? 'reduce' : 'no-preference' }]);
  const errors = []; page.on('pageerror', e => errors.push(String(e).slice(0, 160)));
  await page.evaluateOnNewDocument(CLEAN);
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => document.documentElement.dataset.roundState === 'idle' && /^(spine|procedural)/.test(document.documentElement.dataset.rig || ''), { timeout: 20000 });
  if (await page.evaluate(() => document.getElementById('rustig').getAttribute('aria-pressed')) !== 'false') errors.push('CALM was already on at load (stored setting leaked into the run)');
  for (const n of [4, 11, 17]) { await page.click(`#board .cell[data-index="${n}"]`); await H.sleep(90); }
  let kicked = false;
  if (mode === 'flip') {
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    kicked = await page.evaluate(() => new Promise(res => requestAnimationFrame(() => requestAnimationFrame(() => {
      const lost = document.documentElement.dataset.rm !== '1' && matchMedia('(prefers-reduced-motion: reduce)').matches; if (lost) window.__kickRM(); res(lost); }))));
  }
  if (mode === 'calm') await page.evaluate(() => document.getElementById('rustig').click());   // the CALM button sits in the (closed) drawer
  await H.sleep(1200);
  const out = [];
  out.push({ at: 'idle', ...(await page.evaluate(SWEEP)) });
  if (vp.width >= 1024) {   // desktop: (hover: hover) and (pointer: fine) -> the hover filter rules apply
    for (const n of [11, 23]) { await page.hover(`#board .cell[data-index="${n}"]`); await H.sleep(300); out.push({ at: `hover tile ${n}${n === 11 ? ' (picked)' : ''}`, ...(await page.evaluate(SWEEP)) }); }
  }
  await page.close();
  return { out, errors, kicked };
}
const fmt = o => { const t = Object.entries(o).map(([k, v]) => `${k} x${v}`); return t.length ? t.slice(0, 8).join(' | ') + (t.length > 8 ? ` (+${t.length - 8})` : '') : 'none'; };

// the deaf shim: the page's prefers-reduced-motion MediaQueryLists swallow every 'change' listener (a lost event, by construction)
const DEAF = () => { const o = window.matchMedia.bind(window);
  window.matchMedia = q => { const m = o(q); if (/prefers-reduced-motion/.test(q)) { m.addEventListener = () => {}; m.addListener = () => {}; m.onchange = null; } return m; };
  window.__rmTrace = []; addEventListener('swoob:presentation-trace', e => { const d = e.detail; if (d.type === 'rm-change' || d.type === 'commit') window.__rmTrace.push(d.type); if (d.type === 'shot-start') window.__rmTrace.push('shot' + d.drawIndex); }); };
async function heal(url, trigger) {
  const page = await browser.newPage(); await page.setViewport(H.VIEWS.desktop);
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
  await page.evaluateOnNewDocument(CLEAN);
  await page.evaluateOnNewDocument(DEAF);
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => document.documentElement.dataset.roundState === 'idle' && /^(spine|procedural)/.test(document.documentElement.dataset.rig || ''), { timeout: 20000 });
  for (const n of H.PICKS) { await page.click(`#board .cell[data-index="${n}"]`); await H.sleep(60); }
  if (trigger === 'shot start') { await page.click('#play'); await page.waitForFunction(() => window.__rmTrace.includes('shot3'), { timeout: 20000, polling: 'raf' }); }
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  const before = await page.evaluate(() => ({ rm: document.documentElement.dataset.rm, mq: matchMedia('(prefers-reduced-motion: reduce)').matches, at: window.__rmTrace.slice() }));
  if (trigger !== 'shot start') await H.sleep(600);
  if (trigger === 'visibilitychange') await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  if (trigger === 'pageshow') await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  if (trigger === 'round start') { await page.click('#play'); await page.waitForFunction(() => window.__rmTrace.includes('commit'), { timeout: 20000 }); }
  if (trigger === 'shot start') await page.waitForFunction(() => window.__rmTrace.includes('shot6'), { timeout: 20000 });
  await H.sleep(300);
  const after = await page.evaluate(() => ({ rm: document.documentElement.dataset.rm, order: window.__rmTrace.slice() }));
  await page.close();
  return { before, after };
}
try {
  for (const [vname, vp] of [['desktop', H.VIEWS.desktop], ['phone393', H.VIEWS.phone393]]) {
    for (const [mname, mode] of [['OS reduced motion from first paint', 'load'], ['live OS flip at idle', 'flip'], ['CALM at idle', 'calm']]) {
      const s = await sweep(H.gameUrl(H.SEEDS.lastHit), vp, mode);
      for (const x of s.out) {
        const nT = Object.keys(x.tr).length, nA = Object.keys(x.an).length;
        R.verdict(x.rm === '1' && !nT && !nA && x.boardWaapi === 0 && !s.errors.length, `SWEEP ${vname} ${mname}${s.kicked ? ' (the CDP change event was lost; the lost-flip fallback re-dispatched it)' : ''}, ${x.at}: no CSS transition or animation > 1 ms anywhere, no running board animation`,
          `data-rm ${x.rm} · ${x.nodes} element boxes checked · transitions > 1 ms: ${fmt(x.tr)} · css animations > 1 ms: ${fmt(x.an)} · running board WAAPI ${x.boardWaapi}${s.errors.length ? ' · errors ' + s.errors.join('; ') : ''}`);
      }
    }
  }
  { const s = await sweep(M2B, H.VIEWS.desktop, 'load'), x = s.out[1] || s.out[0];
    R.verdict(!Object.keys(x.tr).length && !Object.keys(x.an).length, '[control] SWEEP on the M2b build, desktop, OS reduced motion from first paint, hovering a picked tile (must FAIL)', `transitions > 1 ms: ${fmt(x.tr)}`, true); }
  for (const trigger of ['visibilitychange', 'pageshow', 'round start', 'shot start']) {
    const h = await heal(H.gameUrl(H.SEEDS.lastHit), trigger);
    if (h.before.rm !== '0' || !h.before.mq) R.fault(`SELF-HEAL ${trigger}`, `the deaf shim did not hold (data-rm ${h.before.rm} before the trigger, query matches ${h.before.mq}): the test cannot tell`);
    else {
      const o = h.after.order, iRm = o.indexOf('rm-change'), iFlipShot = h.before.at.length ? o.indexOf(h.before.at[h.before.at.length - 1]) : -1;
      const ok = h.after.rm === '1' && iRm >= 0 && (trigger !== 'round start' || iRm < o.indexOf('commit'))
        && (trigger !== 'shot start' || (iRm > iFlipShot && iRm < o.indexOf('shot' + (+h.before.at[h.before.at.length - 1].slice(4) + 1))));   // before the NEXT shot's trace
      R.verdict(ok, `SELF-HEAL ${trigger}: the OS flip's change event was lost (deaf MediaQueryLists; data-rm still 0), the ${trigger} brings reduced motion`,
        `data-rm 0 -> ${h.after.rm} · trace order ${JSON.stringify(h.after.order)}`);
    }
  }
  { const res = [];
    for (const trigger of ['visibilitychange', 'pageshow', 'round start']) { const h = await heal(M2B, trigger); res.push(`${trigger}: data-rm ${h.before.rm} -> ${h.after.rm}`); if (h.after.rm === '1') res.healed = true; }
    R.verdict(!!res.healed, '[control] SELF-HEAL on the M2b build (no self-heal): no trigger brings reduced motion (must FAIL)', res.join(' · '), true); }
  { const h = await heal(H.snapUrl('s10-m3-snapshot', `?serverSeeds=${H.SEEDS.lastHit}&clientSeed=int-c1`), 'shot start'), o = h.after.order;
    const iRm = o.indexOf('rm-change'), last = h.before.at[h.before.at.length - 1], due = last && last.startsWith('shot') ? o.indexOf('shot' + (+last.slice(4) + 1)) : -1;
    R.verdict(iRm >= 0 && iRm < due, '[control] SELF-HEAL shot start on the M3 build (it syncs at round start only) (must FAIL)', `trace order after the flip ${JSON.stringify(o.slice(-6))}`, true); }
} catch (err) { R.fault('crash', String(err && err.stack || err).split('\n').slice(0, 3).join(' | ')); }
finally { await close(); H.stopServer(); H.stopSnapServer(); }
R.out.forEach(l => console.log(l));
console.log(`server: ${server} · static (no timing, no CPU gate)`);
console.log(R.fails ? `RESULT FAIL (${R.fails} bad lines${R.faults ? `, of which ${R.faults} INSTRUMENT FAULT(s)` : ''})` : 'RESULT PASS (every line passes, every must-fail control fails)');
process.exit(R.fails ? 1 : 0);
