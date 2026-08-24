/**
 * _qa-motes.mjs — MOTE DISCIPLINE probe. Not part of the build (gitignored).
 *
 * The shots harness drives the round by calling SwoobahGame.tick() in a tight
 * synchronous loop, which compresses ~1.5s of game time into ~2ms of wall
 * clock. Mote timings are wall-clock (setTimeout / CSS transitions), so that
 * harness would FLATTER a rate-coalescer: 40 eats inside one 300ms window is
 * the easiest case there is.
 *
 * This probe instead lets the real rAF loop run at real speed and only steers,
 * then samples how many `.mote` elements are airborne every 25ms.
 *
 * Usage: node _qa-motes.mjs [port] [seconds]
 */
import puppeteer from 'puppeteer-core';

const PORT = process.argv[2] || '5188';
const SECS = Number(process.argv[3] || 8);
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-sandbox', '--disable-lcd-text', '--force-color-profile=srgb', '--hide-scrollbars'],
});
const page = await browser.newPage();
await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
const cdp = await page.createCDPSession();
await cdp.send('Emulation.setEmulatedMedia', {
  features: [{ name: 'hover', value: 'none' }, { name: 'pointer', value: 'coarse' }],
});
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 700));

const out = await page.evaluate(async (secs) => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let launched = 0;
  const obs = new MutationObserver((recs) => {
    for (const r of recs) for (const n of r.addedNodes) {
      if (n.nodeType === 1 && n.classList && n.classList.contains('mote')) launched++;
    }
  });
  obs.observe(document.body, { childList: true });

  document.getElementById('cta').click();
  await sleep(600);
  const S = SwoobahGame.state();

  const dirs = ['left', 'up', 'right', 'down'];
  const samples = [];
  const kicks = [];
  let dots = 0, lastRung = S.round.rung, restarts = 0;
  const t0 = performance.now();
  let di = 0;
  const steer = setInterval(() => { S.player.wantDir = dirs[(di = (di + 1) % 4)]; }, 380);
  while (performance.now() - t0 < secs * 1000) {
    /* The Warden ends ~1 run in 8s of eating, so a single run is too short a
     * sample to see a fountain. Re-arm and keep going — the measurement is
     * about mote RATE, not about surviving. */
    if (S.round.phase.kind !== 'active') {
      dots += Math.max(0, S.round.rung - lastRung);
      document.getElementById('cta').click();       // NEW RUN  -> bet-entry
      await sleep(60);
      document.getElementById('cta').click();       // START RUN -> commit
      await sleep(500);
      lastRung = S.round.rung; restarts++;
      continue;
    }
    if (S.round.rung >= lastRung) { dots += S.round.rung - lastRung; lastRung = S.round.rung; }
    samples.push(document.querySelectorAll('.mote').length);
    kicks.push(document.getElementById('gauge-well').classList.contains('kick') ? 1 : 0);
    await sleep(25);
  }
  clearInterval(steer);
  const elapsed = (performance.now() - t0) / 1000;
  obs.disconnect();
  const max = Math.max(...samples);
  const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
  const hist = {};
  for (const s of samples) hist[s] = (hist[s] || 0) + 1;
  return {
    elapsedSec: +elapsed.toFixed(2),
    phase: S.round.phase.kind,
    restarts,
    dotsEaten: dots,
    dotsPerSec: +(dots / elapsed).toFixed(2),
    motesLaunched: launched,
    motesPerSec: +(launched / elapsed).toFixed(2),
    airborneMax: max,
    airborneMean: +mean.toFixed(2),
    airborneHistogram: hist,
    gaugeKickDutyPct: +((kicks.reduce((a, b) => a + b, 0) / kicks.length) * 100).toFixed(1),
    moteBox: (() => {
      const m = document.createElement('div'); m.className = 'mote';
      document.body.appendChild(m);
      const cs = getComputedStyle(m);
      const v = { w: cs.width, h: cs.height, radius: cs.borderRadius, shadow: cs.boxShadow, bg: cs.backgroundColor };
      m.remove(); return v;
    })(),
  };
}, SECS);

console.log(JSON.stringify(out, null, 2));
await browser.close();
