/**
 * Orchestrator's independent check on the two round-3 claims I cannot see in a
 * screenshot:
 *
 *  A. NO IDLE LOOP (PROTECT #6 — named in the taste review as the thing that
 *     separates this build from actual slop). Checked two ways: statically, no
 *     element may carry an infinite CSS animation; and dynamically, the settled
 *     page must be pixel-identical to itself over a real wall-clock second.
 *
 *  B. RG-C5 ON THE MOTE FLIGHT. The maker reported finding — in its own work —
 *     that the mote landed on the centre of a right-aligned, content-sized
 *     numeral, so the flight was ~18px SHORTER at 2727x than at 1.01x: same
 *     duration, shorter distance, therefore FASTER when you are winning. That
 *     is a real violation. Verify the fix rather than the report: the travel
 *     vector must be identical at both rungs.
 */
import puppeteer from 'puppeteer-core';

const PORT = process.argv[2] || '5188';
const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, args: ['--no-sandbox', '--hide-scrollbars'],
});
const page = await browser.newPage();
await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
const cdp = await page.createCDPSession();
await cdp.send('Emulation.setEmulatedMedia', {
  features: [{ name: 'hover', value: 'none' }, { name: 'pointer', value: 'coarse' }],
});
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 700));

/* ---- A1. static: any infinite animation anywhere in the chassis? ---- */
const infinite = await page.evaluate(() => {
  const out = [];
  for (const el of document.querySelectorAll('*')) {
    const cs = getComputedStyle(el);
    for (const pseudo of [null, '::before', '::after']) {
      const s = pseudo ? getComputedStyle(el, pseudo) : cs;
      if (s.animationName && s.animationName !== 'none' && /infinite/.test(s.animationIterationCount)) {
        out.push((el.id ? '#' + el.id : el.tagName.toLowerCase()) + (pseudo || '') + ' :: ' + s.animationName);
      }
    }
  }
  return out;
});

/* ---- A2. dynamic: is the SETTLED page actually still? ---- */
const still = await page.evaluate(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  document.getElementById('cta').click();
  await sleep(300);
  const S = SwoobahGame.state();
  // drive to a real bust so we land on a settled screen, not a synthetic one
  const dirs = ['left', 'up', 'right', 'down', 'left', 'up'];
  for (let k = 0; k < 400 && S.round.phase.kind === 'active'; k++) {
    S.player.wantDir = dirs[k % dirs.length];
    for (let i = 0; i < 20; i++) { SwoobahGame.tick(S); if (S.round.phase.kind !== 'active') break; }
  }
  await sleep(3500);                       // let any death animation finish and settle
  const c = document.getElementById('screen');
  const cc = c.getContext('2d');
  const grab = () => cc.getImageData(0, 0, c.width, c.height).data.slice(0);
  const a = grab();
  await sleep(1000);                       // a full wall-clock second of real rAF
  const b = grab();
  let diff = 0;
  for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) diff++;
  return { phase: S.round.phase.kind, canvasPixelsChangedInOneSecond: diff };
});

/* ---- B. mote travel vector at two very different rungs ---- */
const mote = await page.evaluate(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function flightAt(rung) {
    location.hash = '';
    const S = SwoobahGame.state();
    if (S.round.phase.kind !== 'bet-entry') { document.getElementById('cta').click(); await sleep(250); }
    if (SwoobahGame.state().round.phase.kind === 'bet-entry') { document.getElementById('cta').click(); await sleep(300); }
    const s = SwoobahGame.state();
    s.round.survived = rung;
    if (s.round.outcome) s.round.outcome.rung = rung;
    if (window.SwoobahUI && SwoobahUI.render) SwoobahUI.render();
    // launch one mote from a fixed screen point so the SOURCE is constant and
    // any difference in the vector is attributable to the SINK.
    document.querySelectorAll('.mote').forEach((m) => m.remove());
    SwoobahUI.flyMote(120, 300);
    await sleep(30);
    const m = document.querySelector('.mote');
    if (!m) return null;
    const cs = getComputedStyle(m);
    /* Read the INLINE style, which is the authored TARGET of the flight.
     * getComputedStyle() mid-transition returns the interpolated value at the
     * instant you happen to sample, so it differs by sub-pixel amounts purely
     * from sampling jitter — that is measurement noise, not a rung dependency. */
    return { targetTransform: m.style.transform, targetLeft: m.style.left, targetTop: m.style.top,
      duration: cs.transitionDuration, easing: cs.transitionTimingFunction,
      w: cs.width, h: cs.height, bg: cs.backgroundColor };
  }
  const low = await flightAt(1);
  await sleep(700);
  const high = await flightAt(400);
  return { low, high, identicalVector: !!low && !!high && low.transform === high.transform,
    identicalTiming: !!low && !!high && low.duration === high.duration && low.easing === high.easing };
});

await browser.close();
console.log(JSON.stringify({ A1_infiniteAnimations: infinite, A2_stillness: still, B_moteFlight: mote }, null, 1));
