/**
 * _qa-ladder.mjs — the RUNG LADDER's own instrument. Not part of the build
 * (gitignored via `**\/_qa-*.mjs`).
 *
 * Two things this build claims and must therefore MEASURE:
 *
 *  A. FOLD GEOMETRY — where the ladder's current rung sits relative to the
 *     maze, the d-pad and the bottom of the viewport, at all three device
 *     profiles. "Co-visible" is a number here, not an impression.
 *
 *  B. RG-C5 IN REAL PIXELS — a rung-1 ladder and a rung-400 ladder are
 *     rasterised at device resolution and diffed byte for byte. Every
 *     differing pixel must fall INSIDE a numeral cell; a single differing
 *     pixel outside one would mean the layout read the size of the win.
 *     Runs a SAME-RUNG control (rung 400 vs rung 400) first, because a diff
 *     tool that cannot report zero cannot report anything.
 *
 * The PNGs come back from puppeteer, but the pixel comparison happens IN THE
 * PAGE — decode both captures onto canvases and read getImageData, the same
 * trick _qa-rgc5.mjs uses for the backbuffer. Node has no PNG decoder and the
 * browser is already right there.
 *
 * Usage:  node _qa-ladder.mjs [port] [outdir]
 */
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const PORT = process.argv[2] || '5188';
const OUT = process.argv[3] || 'shots-ladder';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const URL = `http://127.0.0.1:${PORT}/`;

const PROFILES = [
  { name: 'desktop-1440x900', width: 1440, height: 900, dpr: 1, mobile: false },
  { name: 'pixel7-412x915', width: 412, height: 915, dpr: 3, mobile: true },
  { name: 'iphone14pro-393x852', width: 393, height: 852, dpr: 3, mobile: true },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--disable-lcd-text', '--force-color-profile=srgb', '--hide-scrollbars'],
});
mkdirSync(OUT, { recursive: true });

async function open(p) {
  const page = await browser.newPage();
  await page.setViewport({ width: p.width, height: p.height, deviceScaleFactor: p.dpr, isMobile: p.mobile, hasTouch: p.mobile });
  // puppeteer's emulateMediaFeatures() rejects hover/pointer; the d-pad is
  // gated on them, so this has to go through raw CDP (HANDOFF §2).
  const cdp = await page.createCDPSession();
  await cdp.send('Emulation.setEmulatedMedia', {
    features: p.mobile
      ? [{ name: 'hover', value: 'none' }, { name: 'pointer', value: 'coarse' }]
      : [{ name: 'hover', value: 'hover' }, { name: 'pointer', value: 'fine' }],
  });
  await page.goto(URL, { waitUntil: 'load' });
  await sleep(700);
  return page;
}

/** Put the chassis into a chosen rung with everything else held identical.
 *
 * `paused` FIRST, and it is load-bearing. Without it the fixed-timestep loop
 * keeps running while the capture settles: the player keeps eating dots, so
 * `round.rung` walks away from the value just set, and a mote — position:fixed,
 * therefore captured by an element screenshot even though it is not inside the
 * element — drifts across the ladder. The same-rung control caught exactly that
 * (49 differing pixels between two captures of one state, all of them outside
 * the numerals, i.e. a 2px gold square at DPR 3). An instrument that cannot
 * report zero on a control cannot be trusted to report a number on a test. */
const ARM = (rung) => `(() => {
  const S = SwoobahGame.state();
  S.paused = true;
  SwoobahUI.cancelMotes();
  S.round.phase = { kind: 'active' };
  S.round.rung = ${rung};
  S.round.survived = 100000;
  S.round.wagerLamports = 10000000n;
  S.round.profile = 'medium';
  S.round.outcome = null;
  S.phase = 'play';
  SwoobahUI.render();
  return {
    mult: document.getElementById('mult').textContent,
    cash: document.getElementById('cash').textContent,
    rows: [...document.querySelectorAll('.rung')].map((r) => ({
      cls: r.className,
      tag: r.querySelector('.t').textContent,
      x: r.querySelector('.x').textContent,
      v: r.querySelector('.v').textContent,
    })),
  };
})()`;

// ── A. fold geometry ────────────────────────────────────────────────────────
const geo = {};
for (const p of PROFILES) {
  const page = await open(p);
  geo[p.name] = await page.evaluate(() => {
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect();
      return { top: Math.round(b.top), bottom: Math.round(b.bottom), left: Math.round(b.left), w: Math.round(b.width), h: Math.round(b.height) }; };
    const stage = document.getElementById('stage');
    const dpad = document.querySelector('.dpad');
    const dpadOn = dpad && getComputedStyle(dpad).display !== 'none';
    const now = document.querySelector('.rung.now');
    const c = document.querySelector('canvas');
    return {
      viewport: [innerWidth, innerHeight], dpr: devicePixelRatio,
      deviceScale: c.width / window.SwoobahGame.VIEW.W,
      canvasCSS: [Math.round(c.getBoundingClientRect().width), Math.round(c.getBoundingClientRect().height)],
      stagePad: getComputedStyle(stage).padding,
      horizOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      stage: r(stage), dpad: dpadOn ? r(dpad) : null,
      ladder: r(document.getElementById('ladder')),
      nowRung: r(now),
      rungHeights: [...document.querySelectorAll('.rung')].map((e) => Math.round(e.getBoundingClientRect().height)),
      // everything that must be on screen at once, without scrolling
      coVisible: {
        maze: r(c).bottom <= innerHeight,
        dpad: dpadOn ? r(dpad).bottom <= innerHeight : null,
        currentRung: now ? r(now).bottom <= innerHeight : null,
        wholeLadder: r(document.getElementById('ladder')).bottom <= innerHeight,
      },
    };
  });
  await page.close();
}

// ── B. RG-C5: rung 1 vs rung 400, in device pixels ──────────────────────────
const page = await open(PROFILES[1]);            // Pixel 7, DPR 3
const LOW = 1, HIGH = 400;

async function shotLadder(rung) {
  const state = await page.evaluate(ARM(rung));
  await sleep(400);                              // > LAND_FLASH_MS: nothing in flight
  // one more sweep AFTER the wait, in case anything was launched into it
  await page.evaluate(() => { SwoobahUI.cancelMotes(); });
  await sleep(60);
  const cells = await page.evaluate(() => {
    const lad = document.getElementById('ladder').getBoundingClientRect();
    const d = devicePixelRatio;
    // Numeral cells only. A pixel differing anywhere else is a layout that
    // read the size of the win.
    return [...document.querySelectorAll('.rung .x, .rung .v, .rung .t')].map((e) => {
      const b = e.getBoundingClientRect();
      return { x0: Math.floor((b.left - lad.left) * d) - 2, x1: Math.ceil((b.right - lad.left) * d) + 2,
               y0: Math.floor((b.top - lad.top) * d) - 2, y1: Math.ceil((b.bottom - lad.top) * d) + 2 };
    });
  });
  const el = await page.$('#ladder');
  const png = await el.screenshot({ encoding: 'base64' });
  return { state, cells, png };
}

const A = await shotLadder(LOW);
const B = await shotLadder(HIGH);
const B2 = await shotLadder(HIGH);               // the control

writeFileSync(join(OUT, `ladder-rung${LOW}.png`), Buffer.from(A.png, 'base64'));
writeFileSync(join(OUT, `ladder-rung${HIGH}.png`), Buffer.from(B.png, 'base64'));

const diff = await page.evaluate(async (a, b, c, maskA, maskB) => {
  const load = (b64) => new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im); im.onerror = rej;
    im.src = 'data:image/png;base64,' + b64;
  });
  const px = async (b64) => {
    const im = await load(b64);
    const cv = document.createElement('canvas');
    cv.width = im.naturalWidth; cv.height = im.naturalHeight;
    const cx = cv.getContext('2d', { willReadFrequently: true });
    cx.drawImage(im, 0, 0);
    return { w: cv.width, h: cv.height, d: cx.getImageData(0, 0, cv.width, cv.height).data };
  };
  const compare = (p, q, mask) => {
    if (p.w !== q.w || p.h !== q.h) return { sizeMismatch: [p.w, p.h, q.w, q.h] };
    let n = 0, outside = 0;
    const box = { x0: 1e9, y0: 1e9, x1: -1, y1: -1 };
    for (let i = 0; i < p.d.length; i += 4) {
      if (p.d[i] === q.d[i] && p.d[i + 1] === q.d[i + 1] && p.d[i + 2] === q.d[i + 2]) continue;
      n++;
      const idx = i / 4, x = idx % p.w, y = (idx - x) / p.w;
      if (x < box.x0) box.x0 = x; if (x > box.x1) box.x1 = x;
      if (y < box.y0) box.y0 = y; if (y > box.y1) box.y1 = y;
      if (mask && !mask.some((m) => x >= m.x0 && x < m.x1 && y >= m.y0 && y < m.y1)) outside++;
    }
    return { w: p.w, h: p.h, differing: n, outsideNumerals: outside, box: n ? box : null };
  };
  const pa = await px(a), pb = await px(b), pc = await px(c);
  const mask = maskA.concat(maskB);
  return {
    control_HIGH_vs_HIGH: compare(pb, pc, mask),
    LOW_vs_HIGH: compare(pa, pb, mask),
  };
}, A.png, B.png, B2.png, A.cells, B.cells);

// ── C. the MOTION, not just the layout ──────────────────────────────────────
/* The pixel test above proves the ladder does not LAY OUT differently at 400x.
 * This proves it does not MOVE differently: fire a mote from the identical
 * screen point at each rung and read back the flight the browser actually
 * computed, plus the landing animation on the rung it arrives at. */
async function motion(rung) {
  await page.evaluate(ARM(rung));
  await sleep(400);
  await page.evaluate(() => { SwoobahUI.cancelMotes(); });
  const flight = await page.evaluate(() => {
    SwoobahUI.flyMote(120, 300);                 // fixed origin, no value passed
    const m = document.querySelector('.mote');
    const cs = getComputedStyle(m);
    return { transition: cs.transitionDuration + ' ' + cs.transitionTimingFunction,
             size: cs.width + 'x' + cs.height, colour: cs.backgroundColor,
             target: m.style.transform };
  });
  await sleep(620);                              // > MOTE_FLY_MS: it has landed
  const landing = await page.evaluate(() => {
    const cs = getComputedStyle(document.querySelector('.rung.now'));
    return { name: cs.animationName, duration: cs.animationDuration, timing: cs.animationTimingFunction };
  });
  await page.evaluate(() => { SwoobahUI.cancelMotes(); });
  return { flight, landing };
}
const mLow = await motion(LOW);
const mHigh = await motion(HIGH);

await page.close();
await browser.close();

const report = { geometry: geo, rgc5: { low: LOW, high: HIGH, stateLow: A.state, stateHigh: B.state, diff },
                 motion: { low: mLow, high: mHigh } };
writeFileSync(join(OUT, 'ladder.json'), JSON.stringify(report, null, 2));

console.log('\n── A. LADDER FOLD GEOMETRY ─────────────────────────────────────────');
for (const [k, g] of Object.entries(geo)) {
  console.log(`\n  ${k}  viewport ${g.viewport.join('x')} @dpr${g.dpr}`);
  console.log(`    canvas        ${g.canvasCSS.join('x')} css · integer deviceScale ${g.deviceScale} · stage pad ${g.stagePad}`);
  console.log(`    horizOverflow ${g.horizOverflow}`);
  console.log(`    stage         ${g.stage.top}..${g.stage.bottom}  (w ${g.stage.w})`);
  console.log(`    d-pad         ${g.dpad ? g.dpad.top + '..' + g.dpad.bottom : 'hidden'}`);
  console.log(`    ladder        ${g.ladder.top}..${g.ladder.bottom}   rows ${g.rungHeights.join('/')}`);
  console.log(`    HOLDING rung  ${g.nowRung.top}..${g.nowRung.bottom}`);
  console.log(`    co-visible at scroll 0 → maze ${g.coVisible.maze} · d-pad ${g.coVisible.dpad} · current rung ${g.coVisible.currentRung} · whole ladder ${g.coVisible.wholeLadder}`);
}

console.log('\n── B. RG-C5: rung 1 vs rung 400, real pixels ───────────────────────');
console.log(`  rung ${LOW}:   ${A.state.mult}  ${A.state.cash}`);
console.log(`  rung ${HIGH}: ${B.state.mult}  ${B.state.cash}`);
console.log(`  row roles LOW : ${A.state.rows.map((r) => r.cls).join(' | ')}`);
console.log(`  row roles HIGH: ${B.state.rows.map((r) => r.cls).join(' | ')}`);
const c0 = diff.control_HIGH_vs_HIGH, d0 = diff.LOW_vs_HIGH;
console.log(`  CONTROL (400 vs 400): ${c0.w}x${c0.h}px · differing ${c0.differing} · outside numerals ${c0.outsideNumerals}`);
console.log(`  TEST      (1 vs 400): ${d0.w}x${d0.h}px · differing ${d0.differing} · outside numerals ${d0.outsideNumerals}`);
console.log(`  diff bounding box: ${JSON.stringify(d0.box)}`);
console.log('\n── C. THE MOTION (flight + landing), rung 1 vs rung 400 ────────────');
const j = (o) => JSON.stringify(o);
console.log(`  flight  LOW  ${j(mLow.flight)}`);
console.log(`  flight  HIGH ${j(mHigh.flight)}`);
console.log(`  landing LOW  ${j(mLow.landing)}`);
console.log(`  landing HIGH ${j(mHigh.landing)}`);
const motionSame = j(mLow.flight) === j(mHigh.flight) && j(mLow.landing) === j(mHigh.landing);
console.log(`  identical: ${motionSame}`);

const pass = c0.differing === 0 && d0.outsideNumerals === 0 && d0.differing > 0 && motionSame;
console.log(pass
  ? '\n  VERDICT: PASS — the control sees zero; every pixel that differs between\n' +
    '           a 1.01x ladder and a 2727x ladder is a numeral; and the mote\n' +
    '           flight and the landing animation are byte-identical strings.\n'
  : '\n  VERDICT: FAIL\n');
process.exit(pass ? 0 : 1);
