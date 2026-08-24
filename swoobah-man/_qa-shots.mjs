/**
 * _qa-shots.mjs — the ORCHESTRATOR'S OWN instrument. Not part of the build
 * (gitignored via `**\/_qa-*.mjs`).
 *
 * Exists because the two obvious ways to look at this game both lie:
 *   1. The Chrome extension's tab is never focused, so rAF is paused and every
 *      screenshot of motion shows a frozen canvas (HANDOFF §0).
 *   2. The extension's resize_window silently no-ops below ~1000px, so the
 *      412x915 mobile check cannot be done that way at all.
 * A real headless Chrome with CDP device emulation has neither problem: rAF
 * runs, and the viewport/DPR are whatever we say they are.
 *
 * Usage:  node _qa-shots.mjs [port] [outdir]
 * Emits:  shots/<profile>-<state>.png  +  a JSON metrics block on stdout.
 */
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const PORT = process.argv[2] || '5188';
const OUT = process.argv[3] || 'shots';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const URL = `http://127.0.0.1:${PORT}/`;

/* Device truth: a real phone runs DPR 3, and this build computes its integer
 * pixel scale in DEVICE pixels — so DPR is load-bearing here, not cosmetic.
 * Faking mobile at DPR 1 would test a scale the hardware never picks. */
const PROFILES = [
  { name: 'desktop-1440x900', width: 1440, height: 900, dpr: 1, mobile: false },
  { name: 'pixel7-412x915', width: 412, height: 915, dpr: 3, mobile: true },
  { name: 'iphone14pro-393x852', width: 393, height: 852, dpr: 3, mobile: true },
];

/** Everything measured, in one page-side pass, so the report is numbers. */
const MEASURE = `(() => {
  const d = document.documentElement;
  const c = document.querySelector('canvas');
  const st = document.getElementById('stage');
  const r = c.getBoundingClientRect(), sr = st.getBoundingClientRect();
  const dpadBox = document.querySelector('.dpad');
  const dpadVisible = dpadBox ? getComputedStyle(dpadBox).display !== 'none' : false;
  /* WHO overflows? Report the actual offenders, not just the boolean — a
   * horizontal scrollbar with no named culprit is an unactionable finding. */
  const vw = d.clientWidth;
  const offenders = [...document.querySelectorAll('body *')]
    .map((e) => ({ e, b: e.getBoundingClientRect() }))
    .filter(({ b }) => b.width > 0 && b.right > vw + 1)
    .map(({ e, b }) => ({ sel: (e.id ? '#' + e.id : e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).join('.') : '')), right: Math.round(b.right), overBy: Math.round(b.right - vw), w: Math.round(b.width) }))
    .sort((a, b2) => b2.overBy - a.overBy).slice(0, 6);
  const rectOf = (el) => { if (!el) return null; const b = el.getBoundingClientRect();
    return { top: Math.round(b.top + scrollY), left: Math.round(b.left), w: Math.round(b.width), h: Math.round(b.height) }; };
  return {
    viewport: [innerWidth, innerHeight], dpr: devicePixelRatio,
    scrollH: d.scrollHeight, horizOverflow: d.scrollWidth > d.clientWidth + 1,
    deviceScale: c.width / 224,
    backbuffer: [c.width, c.height],
    canvasCSS: [Math.round(r.width), Math.round(r.height)],
    stageCSS: [Math.round(sr.width), Math.round(sr.height)],
    canvasShareOfStage: +(r.width / sr.width).toFixed(3),
    deadStageWidthPx: Math.round(sr.width - r.width),
    /* The board is a VECTOR SLAB now: no integer-scale blit, no scanlines.
       scanlinesActive used to be inferred from "c.width / 224 >= 2", which
       would report true forever regardless of whether scanlines still
       existed — an instrument that lies while printing a pass. Read the engine
       instead, and report the two numbers that now describe the board:
       device pixels per LOGICAL pixel (fractional by design), and the tile in
       CSS px, which is the number a human can actually judge. */
    scanlinesActive: typeof drawScanlines === 'function',
    devicePxPerLogical: window.SwoobahGame ? +window.SwoobahGame.VIEW.scale().toFixed(4) : null,
    tilePxCSS: window.SwoobahGame ? +(r.width / window.SwoobahGame.VIEW.W * window.SwoobahGame.VIEW.TILE).toFixed(2) : null,
    /* Can a thumb reach the pad while the maze is on screen? The pad sits
       BELOW the stage, so co-visibility is: does the bottom of the pad fit in
       the viewport when the top of the stage is at the top of it. */
    coVisibleWithDpad: (() => {
      if (!dpadBox || getComputedStyle(dpadBox).display === 'none') return null;
      const db = dpadBox.getBoundingClientRect();
      const need = (db.top + db.height + scrollY) - (sr.top + scrollY);
      return { needPx: Math.round(need), viewportPx: innerHeight, fits: need <= innerHeight,
               sparePx: Math.round(innerHeight - need) };
    })(),
    stagePadding: getComputedStyle(st).padding,
    stage: rectOf(st), dpad: rectOf(dpadBox), dpadVisible, offenders,
    dpadBelowStage: dpadVisible && st ? (dpadBox.getBoundingClientRect().top > st.getBoundingClientRect().bottom) : null,
    dpadGapFromStage: dpadVisible && st ? Math.round(dpadBox.getBoundingClientRect().top - st.getBoundingClientRect().bottom) : null,
    /* The reading order a thumb actually travels: every card, top to bottom. */
    cards: [...document.querySelectorAll('#col > *, #shell > *, .dpad')]
      .filter((e) => getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 8)
      .map((e) => ({ id: e.id || (typeof e.className === 'string' ? e.className.trim().split(/\s+/)[0] : e.tagName), top: Math.round(e.getBoundingClientRect().top + scrollY), h: Math.round(e.getBoundingClientRect().height) }))
      .sort((a, b2) => a.top - b2.top),
    fps: (document.getElementById('fps') || {}).textContent || null,
    visibility: document.visibilityState,
  };
})()`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'shell' === '' ? false : true,
  args: ['--no-sandbox', '--disable-lcd-text', '--force-color-profile=srgb', '--hide-scrollbars'],
});

const report = {};
mkdirSync(OUT, { recursive: true });

for (const p of PROFILES) {
  const page = await browser.newPage();
  await page.setViewport({ width: p.width, height: p.height, deviceScaleFactor: p.dpr, isMobile: p.mobile, hasTouch: p.mobile });
  /* setViewport does NOT set the pointer/hover media features, and the touch
   * d-pad is gated on `(hover:none) and (pointer:coarse)`. Without this the
   * mobile shots come back with no d-pad at all — an instrument artefact that
   * reads exactly like a missing-controls defect.
   * Goes through raw CDP because puppeteer's emulateMediaFeatures() has an
   * allowlist that rejects `hover`/`pointer` outright. */
  const cdp = await page.createCDPSession();
  await cdp.send('Emulation.setEmulatedMedia', {
    features: p.mobile
      ? [{ name: 'hover', value: 'none' }, { name: 'pointer', value: 'coarse' }]
      : [{ name: 'hover', value: 'hover' }, { name: 'pointer', value: 'fine' }],
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('requestfailed', (r) => errors.push('404/failed: ' + r.url()));
  page.on('response', (r) => { if (r.status() >= 400) errors.push(r.status() + ': ' + r.url()); });
  await page.goto(URL, { waitUntil: 'load' });
  await sleep(700);

  const idle = await page.evaluate(MEASURE);
  await page.screenshot({ path: join(OUT, `${p.name}-idle.png`), fullPage: true });

  /* rAF IS alive here, so a live frame is real. Drive the round through the
   * real CTA + the real fixed-timestep loop, never by poking state. */
  const live = await page.evaluate(async () => {
    document.getElementById('cta').click();
    await new Promise((r) => setTimeout(r, 500));
    const S = SwoobahGame.state();
    const path = ['left', 'up', 'left', 'down', 'left', 'up', 'right', 'up', 'left', 'up', 'right', 'down'];
    for (const dir of path) {
      S.player.wantDir = dir;
      for (let i = 0; i < 45; i++) { SwoobahGame.tick(S); if (S.round.phase.kind !== 'active') break; }
      if (S.round.phase.kind !== 'active') break;
    }
    SwoobahGame.render(S);
    const txt = (id) => (document.getElementById(id) || {}).textContent?.trim() ?? null;
    return { roundPhase: S.round.phase.kind, gamePhase: S.phase, score: S.score,
      mult: txt('mult'), cash: txt('cash'), cta: txt('cta'), balance: String(S.round.balanceLamports) };
  });
  await sleep(250);
  const liveMetrics = await page.evaluate(MEASURE);
  await page.screenshot({ path: join(OUT, `${p.name}-live.png`), fullPage: true });

  report[p.name] = { idle, live, liveMetrics, errors };
  await page.close();
}

await browser.close();
writeFileSync(join(OUT, 'metrics.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
