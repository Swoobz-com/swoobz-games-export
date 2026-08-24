/**
 * _qa-orch-motes.mjs — the ORCHESTRATOR'S OWN mote probe. Deliberately written
 * independently of the maker's `_qa-motes.mjs`: verifying a maker's claim with
 * the maker's own instrument proves only that the instrument is consistent.
 *
 * The measurement has to run against the REAL rAF loop. Driving the engine by
 * calling tick() in a for-loop compresses ~1.5s of game time into ~2ms of wall
 * clock, which FLATTERS a time-window coalescer — 40 eats inside one 300ms
 * window is the easiest case it will ever see. So: steer only, let rAF run, and
 * sample the live DOM on a wall-clock interval.
 */
import puppeteer from 'puppeteer-core';

const PORT = process.argv[2] || '5188';
const SECONDS = +(process.argv[3] || 20);
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--hide-scrollbars'],
});
const page = await browser.newPage();
await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
const cdp = await page.createCDPSession();
await cdp.send('Emulation.setEmulatedMedia', {
  features: [{ name: 'hover', value: 'none' }, { name: 'pointer', value: 'coarse' }],
});
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 600));

const result = await page.evaluate(async (secs) => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const S0 = SwoobahGame.state();

  /* Body check first — computed, not from the stylesheet text. */
  document.getElementById('cta').click();
  await sleep(400);
  const S = SwoobahGame.state();
  S.player.wantDir = 'left';
  await sleep(700);
  const probe = document.querySelector('.mote');
  const cs = probe ? getComputedStyle(probe) : null;
  const body = cs ? {
    width: cs.width, height: cs.height, borderRadius: cs.borderRadius,
    boxShadow: cs.boxShadow, background: cs.backgroundColor, filter: cs.filter,
    transitionDuration: cs.transitionDuration,
  } : null;

  /* Now the airborne census, on wall-clock, with rAF driving the game. */
  const dirs = ['left', 'up', 'right', 'up', 'left', 'down', 'left', 'up', 'right', 'down'];
  let di = 0;
  const steer = setInterval(() => {
    const st = SwoobahGame.state();
    if (st.round.phase.kind === 'settled') { document.getElementById('cta').click(); return; }
    if (st.round.phase.kind === 'bet-entry') { document.getElementById('cta').click(); return; }
    st.player.wantDir = dirs[di++ % dirs.length];
  }, 420);

  const samples = [];
  let peakDots = 0;
  const t0 = performance.now();
  while (performance.now() - t0 < secs * 1000) {
    samples.push(document.querySelectorAll('.mote').length);
    const st = SwoobahGame.state();
    if (st.round.dots > peakDots) peakDots = st.round.dots;
    await sleep(50);
  }
  clearInterval(steer);

  const max = Math.max(...samples);
  const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
  const hist = {};
  for (const s of samples) hist[s] = (hist[s] || 0) + 1;
  return { body, max, mean: +mean.toFixed(3), samples: samples.length, hist, peakDots };
}, SECONDS);

/* Does the mote gold match the canvas gold byte for byte? HANDOFF §8 says the
 * GOLD family is the one family that must NOT be split across the seam. */
const canvasGold = await page.evaluate(() => SwoobahGame.PAL && (SwoobahGame.PAL.orb || SwoobahGame.PAL.dot || null));
await browser.close();

const rgb = (result.body?.background || '').match(/\d+/g);
const hex = rgb ? '#' + rgb.slice(0, 3).map((n) => (+n).toString(16).padStart(2, '0')).join('') : null;
console.log(JSON.stringify({ ...result, moteHex: hex, canvasGold, goldMatches: hex && canvasGold && hex.toLowerCase() === String(canvasGold).toLowerCase() }, null, 2));
