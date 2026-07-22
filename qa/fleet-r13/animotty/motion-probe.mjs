/* animotty R13 motion-flow probe. READ-ONLY. Serves nothing (uses :8302).
 * Captures: doors, entry push-in/breathe, full intro beats, DENSE heartbeat luminance trace
 * (rAF sampling of the browser-computed animated brightness/opacity driver, 60Hz, >=5s),
 * in-game board + section-advance fps, and a prefers-reduced-motion pass.
 * Owner note: this MEASURES; it edits no game file. Frames + trace JSON -> ./evidence/. */
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync } from 'fs';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const URL = 'http://127.0.0.1:8302';
const OUT = 'evidence';
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const launch = (reduced) => puppeteer.launch({ executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required',
    ...(reduced ? ['--force-prefers-reduced-motion'] : [])] });

const errors = [], reqfails = [];
function wire(page) {
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
  page.on('requestfailed', r => reqfails.push(r.url() + ' :: ' + (r.failure() && r.failure().errorText)));
}
const vis = (page, id) => page.evaluate((i) => { const e = document.getElementById(i); return !!e && !e.hidden && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden'; }, id);

// ---------------- (1) DOORS ----------------
async function doors() {
  const b = await launch(false); const p = await b.newPage(); wire(p);
  await p.setViewport({ width: 1180, height: 780, deviceScaleFactor: 1.5 });
  // throttle plates+fonts so 'load' fires late -> clean closed-door window
  await p.setRequestInterception(true);
  p.on('request', (req) => { const u = req.url();
    if (/\.webp|fonts\.(googleapis|gstatic)/.test(u)) setTimeout(() => req.continue(), 1600); else req.continue(); });
  await p.goto(URL, { waitUntil: 'domcontentloaded' });
  await sleep(200);
  await p.screenshot({ path: `${OUT}/d1-closed.png` });
  const closed = await p.evaluate(() => { const d = document.getElementById('shoji-doors');
    const L = d && d.querySelector('.shoji-panel'); const cs = L && getComputedStyle(L);
    return { present: !!d, open: !!(d && d.classList.contains('is-open')),
      display: d && getComputedStyle(d).display,
      willChange: cs && cs.willChange, transition: cs && cs.transition, transform: cs && cs.transform }; });
  // mid-slide + open (no throttle path already open here since we throttled; wait for is-open)
  await p.waitForFunction(() => { const d = document.getElementById('shoji-doors'); return d && d.classList.contains('is-open'); }, { timeout: 8000 });
  await sleep(120); await p.screenshot({ path: `${OUT}/d2-midopen.png` });
  await p.waitForFunction(() => { const d = document.getElementById('shoji-doors'); return !d || d.hidden; }, { timeout: 8000 });
  await sleep(150); await p.screenshot({ path: `${OUT}/d3-open.png` });
  await b.close();
  return closed;
}

// ---------------- (2) ENTRY push-in + breathing ----------------
async function entry() {
  const b = await launch(false); const p = await b.newPage(); wire(p);
  await p.setViewport({ width: 1180, height: 780, deviceScaleFactor: 1.5 });
  await p.goto(URL, { waitUntil: 'load' });
  await p.waitForFunction(() => { const d = document.getElementById('shoji-doors'); return !d || d.hidden; }, { timeout: 8000 });
  await sleep(300);
  await p.screenshot({ path: `${OUT}/e1-entry.png` });
  // sample the cinematic pane transform (push-in drift) + any breathing element opacity over 4s @60Hz
  const trace = await p.evaluate(async () => {
    const pane = document.querySelector('.entry-cine, .entry-panel-cine, .entry-cine-plate, .entry-hero, [class*="cine"]');
    const breathers = Array.from(document.querySelectorAll('[class*="breathe"],[class*="Breathe"],[class*="glow"],[class*="core"]')).slice(0, 4);
    const out = []; const t0 = performance.now();
    return await new Promise(res => {
      function loop() { const t = performance.now() - t0;
        const rec = { t, tf: pane ? getComputedStyle(pane).transform : null,
          op: breathers.map(e => parseFloat(getComputedStyle(e).opacity)) };
        out.push(rec);
        if (t < 4000) requestAnimationFrame(loop); else res({ paneFound: !!pane, breatherCount: breathers.length, samples: out }); }
      requestAnimationFrame(loop);
    });
  });
  await sleep(200); await p.screenshot({ path: `${OUT}/e2-entry-later.png` });
  await b.close();
  return trace;
}

// ---------------- (3) INTRO beats + DENSE heartbeat luminance trace ----------------
async function intro() {
  const b = await launch(false); const p = await b.newPage(); wire(p);
  await p.setViewport({ width: 1180, height: 780, deviceScaleFactor: 1.5 });
  await p.goto(URL, { waitUntil: 'load' });
  await p.waitForFunction(() => { const d = document.getElementById('shoji-doors'); return !d || d.hidden; }, { timeout: 8000 });
  const startBtn = await p.$('#entry-start');
  if (!startBtn) { await b.close(); return { error: 'no #entry-start' }; }
  await startBtn.click();               // intro play() fires here (t=0)
  const t0 = Date.now();
  const beats = [[900, 'i1-exterior'], [3300, 'i2-trapline'], [4600, 'i3-drop'], [5600, 'i4-shaft'],
    [7500, 'i5-land'], [8900, 'i6-boss-loom'], [9300, 'i7-dialogue']];
  for (const [t, name] of beats) { const w = t - (Date.now() - t0); if (w > 0) await sleep(w); await p.screenshot({ path: `${OUT}/${name}.png` }); }
  // start the DENSE heartbeat trace at ~9.7s (introBeat delay 9.6s), sample @rAF until ~15.4s
  // reconstruct pulsing-region per-frame luminance from the browser-computed animated driver:
  //   boss brightness() filter (mix-blend screen) + redveil opacity, both on the 0.833s pulse.
  const hb = await p.evaluate(async () => {
    const boss = document.querySelector('.intro-boss');
    const redveil = document.querySelector('.intro-redveil');
    // base boss luminance sampled once via drawImage of the same-origin webp (CSS filter excluded by drawImage -> we apply it numerically)
    let baseLum = 0.6;
    try { const img = boss && boss.querySelector('img'); const src = img ? img : boss;
      // .intro-boss is itself the <img>? fall through to a canvas sample of the element's image
    } catch (e) {}
    const parseB = (f) => { const m = /brightness\(([-0-9.]+)\)/.exec(f || ''); return m ? parseFloat(m[1]) : null; };
    const out = []; const t0 = performance.now();
    return await new Promise(res => {
      function loop() { const t = performance.now() - t0;
        const bf = boss ? getComputedStyle(boss).filter : null;
        const bright = parseB(bf);
        const rvo = redveil ? parseFloat(getComputedStyle(redveil).opacity) : null;
        // reconstructed on-screen pulse luminance proxy (0..~1.3): boss screen-blend brightness + red veil lift
        const lum = (bright == null ? null : bright) ;
        out.push({ t, bright, rvo, lum });
        if (t < 5700) requestAnimationFrame(loop); else res({ bossFound: !!boss, redveilFound: !!redveil, samples: out }); }
      requestAnimationFrame(loop);
    });
  });
  // grab a peak + trough screenshot for visual corroboration
  await p.screenshot({ path: `${OUT}/i8-heartbeat-sample.png` });
  const introUp = await vis(p, 'intro-overlay');
  await b.close();
  return { introPlayed: introUp, hb };
}

// ---------------- (4) IN-GAME board + section-advance fps ----------------
async function ingame() {
  const b = await launch(false); const p = await b.newPage(); wire(p);
  await p.setViewport({ width: 1180, height: 780, deviceScaleFactor: 1.5 });
  await p.goto(URL, { waitUntil: 'load' });
  await sleep(600); await p.keyboard.press('Escape'); await sleep(700);   // single-Escape -> idle
  const esc = { introHidden: !(await vis(p, 'intro-overlay')), entryHidden: !(await vis(p, 'entry-overlay')) };
  await p.screenshot({ path: `${OUT}/g0-idle.png` });
  const act = await p.$('#btn-action'); if (act) await act.click();
  await sleep(1400); await p.screenshot({ path: `${OUT}/g1-board-amber.png` });
  // fps probe over ~3s of idle board (rAF frame deltas)
  const fpsIdle = await p.evaluate(() => new Promise(res => { const ft = []; let last = performance.now();
    function loop(t) { ft.push(t - last); last = t; if (ft.length < 180) requestAnimationFrame(loop); else res(ft); } requestAnimationFrame(loop); }));
  // advance a few tiles to trigger section beats + capture; start an fps probe DURING interaction
  await p.evaluate(() => { window.__ft = []; let last = performance.now();
    (function loop(t){ window.__ft.push(t-last); last=t; if(window.__ft.length<300) requestAnimationFrame(loop); })(performance.now()); });
  // click through the active row a few times (geometric: center of canvas active band)
  const canvas = await p.$('#board, canvas');
  for (let i = 0; i < 4; i++) {
    const bb = await (canvas ? canvas.boundingBox() : null);
    if (bb) { await p.mouse.click(bb.x + bb.width * (0.3 + 0.12 * i), bb.y + bb.height * 0.5); }
    await sleep(700);
  }
  await p.screenshot({ path: `${OUT}/g2-advanced.png` });
  const fpsPlay = await p.evaluate(() => window.__ft || []);
  await b.close();
  return { esc, fpsIdle, fpsPlay };
}

// ---------------- (5) reduced-motion ----------------
async function reduced() {
  const b = await launch(true); const p = await b.newPage(); wire(p);
  await p.setViewport({ width: 1180, height: 780, deviceScaleFactor: 1.5 });
  await p.goto(URL, { waitUntil: 'load' });
  await sleep(400);
  const doorsPaint = await p.evaluate(() => { const d = document.getElementById('shoji-doors');
    if (!d) return { present: false };
    const cs = getComputedStyle(d); const L = d.querySelector('.shoji-panel'); const lc = L && getComputedStyle(L);
    return { present: true, hidden: d.hidden, display: cs.display, leafAnim: lc && lc.animationName, leafTransition: lc && lc.transition }; });
  await p.screenshot({ path: `${OUT}/r1-reduced-doors.png` });
  // reach intro under reduced motion
  await p.waitForFunction(() => { const d = document.getElementById('shoji-doors'); return !d || d.hidden || getComputedStyle(d).display==='none'; }, { timeout: 6000 }).catch(()=>{});
  const sb = await p.$('#entry-start');
  const introReduced = { paneAnim: null };
  if (sb) { await sb.click(); await sleep(600);
    Object.assign(introReduced, await p.evaluate(() => { const o = document.getElementById('intro-overlay');
      const ext = document.querySelector('.intro-ext-plate'); const boss = document.querySelector('.intro-boss');
      return { overlayClass: o ? o.className : null, extAnim: ext ? getComputedStyle(ext).animationName : null,
        bossAnim: boss ? getComputedStyle(boss).animationName : null }; }));
    await p.screenshot({ path: `${OUT}/r2-reduced-intro.png` });
  }
  await b.close();
  return { doorsPaint, introReduced };
}

// ---------------- run ----------------
const results = {};
try { results.doors = await doors(); } catch (e) { results.doors = { error: String(e) }; }
try { results.entry = await entry(); } catch (e) { results.entry = { error: String(e) }; }
try { results.intro = await intro(); } catch (e) { results.intro = { error: String(e) }; }
try { results.ingame = await ingame(); } catch (e) { results.ingame = { error: String(e) }; }
try { results.reduced = await reduced(); } catch (e) { results.reduced = { error: String(e) }; }

writeFileSync(`${OUT}/heartbeat-trace.json`, JSON.stringify(results.intro && results.intro.hb ? results.intro.hb : {}, null, 1));
// strip bulky sample arrays from the console summary
const summary = JSON.parse(JSON.stringify(results));
if (summary.entry && summary.entry.samples) summary.entry.samples = `[${summary.entry.samples.length} samples -> see analysis]`;
if (summary.intro && summary.intro.hb) summary.intro.hb.samples = `[${(results.intro.hb.samples||[]).length} samples -> heartbeat-trace.json]`;
if (summary.ingame) { summary.ingame.fpsIdle = `[${(results.ingame.fpsIdle||[]).length} deltas]`; summary.ingame.fpsPlay = `[${(results.ingame.fpsPlay||[]).length} deltas]`; }
writeFileSync(`${OUT}/results-summary.json`, JSON.stringify(summary, null, 1));
writeFileSync(`${OUT}/entry-trace.json`, JSON.stringify(results.entry || {}, null, 1));
writeFileSync(`${OUT}/fps-trace.json`, JSON.stringify({ fpsIdle: results.ingame && results.ingame.fpsIdle, fpsPlay: results.ingame && results.ingame.fpsPlay }, null, 1));
console.log('DOORS closed state:', JSON.stringify(results.doors));
console.log('ENTRY paneFound:', results.entry && results.entry.paneFound, 'breatherCount:', results.entry && results.entry.breatherCount);
console.log('INTRO played:', results.intro && results.intro.introPlayed, 'bossFound:', results.intro && results.intro.hb && results.intro.hb.bossFound, 'hb samples:', results.intro && results.intro.hb && (results.intro.hb.samples||[]).length);
console.log('INGAME esc:', JSON.stringify(results.ingame && results.ingame.esc));
console.log('REDUCED:', JSON.stringify(results.reduced));
console.log('requestfailed:', reqfails.length ? reqfails.join(' | ') : 'NONE');
console.log('console errors:', errors.length ? errors.join(' | ') : 'NONE');
console.log('DONE');
