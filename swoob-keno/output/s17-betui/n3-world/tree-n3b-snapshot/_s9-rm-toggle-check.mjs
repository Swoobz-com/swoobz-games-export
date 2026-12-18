// S9 r11 gate: reduced motion switched DURING a draw, between the last landing and the win ceremony (fable MAJOR, r11 item 1).
// Chests are prebuilt at commit under the mode in force then; the ceremony runs under the mode in force at settle.
//  A · commit under reduced motion (no coin layer built) -> flip to normal before the ceremony -> the draw completes, the board
//      re-arms (state ARMED, veil off), the normal ceremony ran (coin spray on every hit chest), 0 page errors.
//  B · commit normal -> flip to reduced before the ceremony -> re-arms, the lid crossfaded (lid2 at 1), 0 page errors.
//  The RUSTIG button is disabled while the board is locked (checked), so a mid-draw flip can only come from the media query;
//  the gate flips it with emulated prefers-reduced-motion, as a phone setting change would.
// Must-fail control: A with window.__s8ProbeNoGuard (PROBE-ONLY: the r9 path, no coin layer and no null guard) -> the ceremony
//  throws, the board never re-arms -> FAIL.
// Run from swoob-keno/:  node _s9-rm-toggle-check.mjs
import { createRequire } from 'node:module';
const puppeteer = createRequire(new URL('../package.json', import.meta.url))('puppeteer-core');
import { mkdtemp, rm } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const profile = await mkdtemp(join(tmpdir(), 'swoob-keno-tog-'));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: profile, protocolTimeout: 120000, args: ['--no-sandbox'] });
const URL0 = pathToFileURL(process.cwd() + '/preview-s8/keno-s8-motions.html').href;
const PICKS = [14, 20, 27, 33, 38];                     // demo draw (seed 43) hits 14, 33, 38
let fails = 0; const out = [];
const verdict = (ok, name, info, mustFail = false) => { const good = mustFail ? !ok : ok; if (!good) fails++; out.push(`${good ? 'OK  ' : 'BAD '} ${mustFail ? '[must-fail control ' + (ok ? 'PASSED = BAD' : 'FAILED = good') + '] ' : ''}${name} ${ok ? 'PASS' : 'FAIL'} ${info}`); };
async function trial(vp, from, to, noGuard) {
  const page = await browser.newPage(); await page.setViewport(vp);
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: from }]);
  await page.evaluateOnNewDocument(ng => { window.__lands = 0; window.__ev = []; window.__s8Event = (k, d) => { window.__ev.push(k); if (k === 'land') window.__lands++; }; if (ng) window.__s8ProbeNoGuard = true; }, noGuard);
  const errs = []; page.on('pageerror', e => errs.push(String(e).slice(0, 120)));
  await page.goto(URL0, { waitUntil: 'load' }); await new Promise(r => setTimeout(r, 1500));
  await page.evaluate(P => { P.forEach(n => window.__s8.placeBoat(n)); window.__done = false; setTimeout(() => window.S8draw.run().then(() => { window.__done = true; }), 400); }, PICKS);
  await page.waitForFunction(() => window.__lands >= 10, { timeout: 15000 });
  const rustigDisabled = await page.evaluate(() => document.getElementById('rustig').disabled);
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: to }]);      // after the last landing, before the ceremony (settle = +530 ms)
  const flippedBeforeSettle = await page.evaluate(() => window.__ev.indexOf('settle') < 0);
  // r12 minor (a): a flip INTO reduced motion mid-round stops every running idle loop (bob, float, chest) at once
  const loops = () => page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running' && a.effect && a.effect.getComputedTiming().iterations === Infinity && a.effect.target && a.effect.target.closest && a.effect.target.closest('.board')).length);
  await new Promise(r => setTimeout(r, 60)); const loopsAfterFlip = await loops();
  let rearmed = true; try { await page.waitForFunction(() => window.__done, { timeout: 8000 }); } catch { rearmed = false; }
  // r12 minor (b): an OS flip with a HELD result keeps the result (same as mid-round); flip back and count again
  const heldBefore = await page.evaluate(() => ({ held: window.S8draw.held(), hits: document.querySelectorAll('.cell.hit').length }));
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: from }]); await new Promise(r => setTimeout(r, 300));
  const heldAfter = await page.evaluate(() => ({ held: window.S8draw.held(), hits: document.querySelectorAll('.cell.hit').length }));
  const loopsIdle = await loops();
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: to }]); await new Promise(r => setTimeout(r, 300));
  const st = await page.evaluate(() => ({ state: window.S8draw.state(), locked: !!window.S8.locked, rm: window.S8.reduced,
    hits: [...document.querySelectorAll('.cell.hit')].map(c => ({ n: +c.dataset.n, coins: c.querySelectorAll('.coins').length, coinAnim: [...c.querySelectorAll('.coins')].some(e => e.getAnimations().length > 0 || e.style.backgroundImage),
      lid2: c.querySelector('.lid2') ? +getComputedStyle(c.querySelector('.lid2')).opacity : null })) }));
  await page.close();
  return { rearmed, rustigDisabled, flippedBeforeSettle, errs, loopsAfterFlip, keptOnIdleFlip: heldBefore.held && heldAfter.held && heldAfter.hits === heldBefore.hits, loopsIdle, ...st };
}
try {
  for (const [name, vp] of [['desktop', { width: 1440, height: 900 }], ['phone393', { width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true }]]) {
    const a = await trial(vp, 'reduce', 'no-preference', false);
    verdict(a.rearmed && a.state === 'ARMED' && !a.locked && !a.errs.length && a.hits.length === 3 && a.hits.every(h => h.coins === 1) && a.flippedBeforeSettle && a.rustigDisabled && a.keptOnIdleFlip && a.loopsIdle === 0,
      `toggle ${name} A reduced -> normal before the ceremony`, JSON.stringify({ keptOnIdleFlip: a.keptOnIdleFlip, loopsIdleAfterFlipBackToRM: a.loopsIdle, rearmed: a.rearmed, state: a.state, locked: a.locked, rm: a.rm, hits: a.hits, flippedBeforeSettle: a.flippedBeforeSettle, rustigDisabledWhileLocked: a.rustigDisabled, errs: a.errs }));
    const b = await trial(vp, 'no-preference', 'reduce', false);
    verdict(b.rearmed && b.state === 'ARMED' && !b.locked && !b.errs.length && b.hits.length === 3 && b.hits.every(h => h.lid2 === 1) && b.flippedBeforeSettle && b.loopsAfterFlip === 0 && b.keptOnIdleFlip,
      `toggle ${name} B normal -> reduced before the ceremony`, JSON.stringify({ loopsAfterFlipIntoRM: b.loopsAfterFlip, keptOnIdleFlip: b.keptOnIdleFlip, rearmed: b.rearmed, state: b.state, locked: b.locked, rm: b.rm, hits: b.hits, flippedBeforeSettle: b.flippedBeforeSettle, errs: b.errs }));
  }
  const c = await trial({ width: 1440, height: 900 }, 'reduce', 'no-preference', true);
  verdict(c.rearmed && c.state === 'ARMED' && !c.locked && !c.errs.length, 'toggle desktop A with __s8ProbeNoGuard (the r9 path)', JSON.stringify({ rearmed: c.rearmed, state: c.state, locked: c.locked, errs: c.errs }), true);
} finally { await browser.close(); await rm(profile, { recursive: true, force: true }); }
out.forEach(l => console.log(l)); console.log(fails ? `RESULT FAIL (${fails})` : 'RESULT PASS (the must-fail control fails)');
process.exit(fails ? 1 : 0);
