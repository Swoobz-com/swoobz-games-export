/* WACKER MOLE — DOES THE FIGHT CLOUD ACTUALLY HIDE THE SWAP?
 *
 *   node _qa-cloudcover.mjs [port]        (starts its own server on 5311)
 *
 * The cloud is the cover for the swoob->fox swap. If it does not fully cover
 * the crew at the frame the swap happens on, the player watches a rabbit turn
 * into a fox in the open and the whole reveal is dead. "The cloud looks big
 * enough" is not a check — this measures INK.
 *
 * Method: freeze the cloud at CLOUD_SWAP_FRAME on a live crew, read the image
 * back through a canvas, and ask of every point in the crew's rectangle whether
 * it lands on cloud alpha >= 200. Bounding boxes are NOT enough: the PNG is
 * ~20% transparent padding, so a box that contains the crew can still leave it
 * showing through.
 *
 * THE CONTROL IS THE POINT. The same measurement is run on the IMPACT frame,
 * which is small and must come back UNCOVERED. A coverage test that reports
 * 100% for everything is not looking at anything — this one has to report a
 * low number for the small frame before its high number for the big one means
 * anything. Identical output across genuinely different inputs is the signal
 * that an instrument is blind, never that the inputs match.
 *
 * It also re-measures per BOARD CONFIG, because coverage is a property of the
 * rendered layout, not of the CSS numbers — change the board geometry and this
 * is what tells you the cover broke.
 */
import puppeteer from 'puppeteer-core';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const PORT = process.argv[2] || '5311';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const MIN_COVER = 100;      // the swap frame must be total, not nearly total
const MAX_CONTROL = 90;     // the impact frame must NOT cover, or we are blind

const server = spawn(process.execPath, [join(here, 'serve.mjs'), PORT], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* WAIT for the server, never sleep-and-hope. A fixed sleep passes on an idle
 * machine and fails the moment this runs after something CPU-heavy (it did:
 * straight after a 30k-round rtp.mjs it reported "no live cell" and went red on
 * art that was fine). A gate that fails under load is a gate nobody trusts. */
for (let i = 0; ; i++) {
  try { const r = await fetch(`http://127.0.0.1:${PORT}/index.html`); if (r.ok) break; } catch { /* not up yet */ }
  if (i > 100) { console.log('  server never came up on ' + PORT); server.kill(); process.exit(1); }
  await sleep(100);
}

let fails = 0;
const line = (a, b) => console.log('  ' + a.padEnd(50) + b);

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true, args: ['--no-sandbox', '--force-color-profile=srgb'],
});

try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });

  /* Runs inside the page: freeze one cloud frame on a live crew and count ink. */
  const sample = async (frameSrc, scale, seed) => page.evaluate(async (frameSrc, scale, seed) => {
    const nap = (ms) => new Promise((r) => setTimeout(r, ms));
    document.getElementById('seed').value = seed;
    document.getElementById('newround').click();
    /* WAIT for the deal, never sleep-and-hope for it. */
    let cell = null;
    for (let i = 0; i < 120 && !cell; i++) {
      cell = document.querySelector('.hole.live');
      if (!cell) await nap(25);
    }
    if (!cell) return { err: 'no live cell after 3s' };
    const crewEl = cell.querySelector('.crew');
    if (!crewEl.getBoundingClientRect().width) return { err: 'crew has no box' };
    const scrollAtStart = window.scrollY;

    const img = document.createElement('img');
    img.className = 'cloud';
    img.style.transition = 'none';
    img.style.transform = 'translate(-50%,-50%) scale(' + scale + ')';
    img.style.opacity = 1;
    crewEl.appendChild(img);
    /* `onload` is NOT enough. It fires when the bytes are in, not when the image
     * is decoded and paintable, so drawImage() straight after it can copy a
     * partially decoded bitmap — under CPU load (running right after rtp.mjs)
     * this gate read 19.7% and 3.3% coverage on art that measures 100%, and its
     * own control fell from 31.6% to 0.0%. When a CONTROL moves, the instrument
     * moved, not the subject. decode() resolves only when the frame can be
     * painted; the onload path stays as a fallback for anything that lacks it. */
    img.src = frameSrc;
    if (img.decode) { try { await img.decode(); } catch { return { err: 'decode failed' }; } }
    else await new Promise((res, rej) => { img.onload = res; img.onerror = rej; });
    if (!img.naturalWidth) return { err: 'image never decoded' };
    await nap(60);

    /* BOTH rects, back to back, in the same frame. Reading the crew's box early
     * and the cloud's box later put them in different coordinate frames if
     * anything moved in between, and the error grew sample by sample — which is
     * what made coverage decay 100% -> 19.7% -> 3.3% while the geometry printed
     * as correct. Viewport-relative rects are only comparable if nothing has
     * scrolled or reflowed between the two reads. */
    const crew = crewEl.getBoundingClientRect();
    const cl = img.getBoundingClientRect();
    const scrolled = window.scrollY - scrollAtStart;
    if (!cl.width) { img.remove(); return { err: 'cloud has no box' }; }
    const cv = document.createElement('canvas');
    cv.width = Math.round(cl.width); cv.height = Math.round(cl.height);
    const ctx = cv.getContext('2d');
    ctx.drawImage(img, 0, 0, cv.width, cv.height);
    const d = ctx.getImageData(0, 0, cv.width, cv.height).data;

    let total = 0, cov = 0, worst = 1, worstY = 0;
    for (let y = Math.round(crew.top); y < Math.round(crew.bottom); y++) {
      let rt = 0, rc = 0;
      for (let x = Math.round(crew.left); x < Math.round(crew.right); x++) {
        const cx = Math.round(x - cl.left), cy = Math.round(y - cl.top);
        total++; rt++;
        if (cx < 0 || cy < 0 || cx >= cv.width || cy >= cv.height) continue;
        if (d[(cy * cv.width + cx) * 4 + 3] >= 200) { cov++; rc++; }
      }
      if (rc / rt < worst) { worst = rc / rt; worstY = Math.round(y - crew.top); }
    }
    img.remove();
    return {
      pct: 100 * cov / total, worst: 100 * worst, worstY, scrolled,
      crew: Math.round(crew.width) + 'x' + Math.round(crew.height),
      cloud: Math.round(cl.width),
    };
  }, frameSrc, scale, seed);

  /* the frame the swap lands on, and its scale — keep in step with game.js */
  const SWAP = { src: 'assets/cloud-2-boilB.png', scale: 1.14 };
  const CONTROL = { src: 'assets/cloud-0-impact.png', scale: 0.55 };

  console.log('\n════ WACKER MOLE — fight cloud covers the swap ════\n');

  for (const seed of ['cov-a', 'cov-b', 'cov-c']) {
    const r = await sample(SWAP.src, SWAP.scale, seed);
    if (r.err) { fails++; line('swap frame ' + seed, 'ERROR ' + r.err); continue; }
    const ok = r.pct >= MIN_COVER && r.worst >= MIN_COVER;
    if (!ok) fails++;
    line((ok ? 'PASS ' : 'FAIL ') + 'swap frame covers the crew · ' + seed,
      r.pct.toFixed(1) + '% ink, worst row ' + r.worst.toFixed(1) + '% at y+' + r.worstY +
      '  (crew ' + r.crew + ', cloud ' + r.cloud + 'px, scroll drift ' + r.scrolled + 'px)');
  }

  const c = await sample(CONTROL.src, CONTROL.scale, 'cov-ctl');
  if (c.err) { fails++; line('CONTROL', 'ERROR ' + c.err); }
  else {
    const ok = c.pct <= MAX_CONTROL;
    if (!ok) fails++;
    line((ok ? 'PASS ' : 'FAIL ') + 'CONTROL: impact frame must NOT cover',
      c.pct.toFixed(1) + '% ink' + (ok ? '  — the test can see a gap' : '  — TEST IS BLIND'));
  }

  console.log('\n' + (fails === 0 ? '  cloudcover: ALL PASS\n' : '  cloudcover: ' + fails + ' FAILED\n'));
} finally {
  await browser.close();
  server.kill();
}
process.exit(fails === 0 ? 0 : 1);
