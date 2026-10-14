// capture-hud-vs.mjs: DRIVE THE REAL GAME and record a timeline of screenshots + DOM probes through a whole
// match, so the BLADE HUD and the comic-con VS card can be LOOKED AT (a green vitest says nothing about JSX).
// Companion to scripts/drive-game.mjs (same navigation). Writes <out>/f-<ms>.jpg + <out>/index.json
// (one probe row per frame: phase, card state, caps, ward counts, hp segments, clock).
//
//   node scripts/ui/capture-hud-vs.mjs --out dir --node "KUROHAMA" [--port 5391] [--vp 1920x1080] [--dpr 1]
//        [--reduced] [--frames 220] [--stop <js>] [--moves STRIKE,THROW,BLOCK]
//   --stop <js>   stop recording once this page expression is truthy (checked every frame)
//   --hitch       no screenshots: print the rAF frame gaps over the first 2.6 s after the stake commit (cold-card hitch check)
//   --tail N      keep recording N frames after --stop fires
//   --cpu         quick duel instead of a campaign node (title -> BRUTE -> CONFIRM -> stake)
//   --reduced     emulate prefers-reduced-motion: reduce
// One headless Chrome at a time (the machine is low on memory). The dev server is NOT started here.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf('--' + n); return i === -1 ? d : argv[i + 1]; };
const has = (n) => argv.includes('--' + n);
const out = opt('out', null);
if (!out) { console.error('usage: --out <dir> [--node NAME] [--port N] [--vp WxH] [--reduced] [--frames N] [--stop JS]'); process.exit(2); }
const port = Number(opt('port', 5391));
const [VW, VH] = opt('vp', '1920x1080').split('x').map(Number);
const dpr = Number(opt('dpr', 1));
const maxFrames = Number(opt('frames', 220));
const stop = opt('stop', null);
const tailN = Number(opt('tail', 0)); // frames to keep recording after --stop fires
let tailLeft = -1;
const moves = opt('moves', 'STRIKE,THROW,BLOCK').split(',');
fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(out)) if (/^f-.*\.jpg$/.test(f) || f === 'index.json') fs.rmSync(path.join(out, f));

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
await page.setViewport({ width: VW, height: VH, deviceScaleFactor: dpr, isMobile: false });
if (has('reduced')) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 200)); else if (m.text().startsWith('KODBG')) console.log(m.text()); });
await page.goto(`http://localhost:${port}/?dev`, { waitUntil: 'networkidle0', timeout: 60000 });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const click = async (needle, wait = 1200) => {
  const ok = await page.evaluate((n) => {
    const el = [...document.querySelectorAll('button,[role=button],.fr-btn,.fr-map-node')]
      .filter((e) => e.offsetParent !== null)
      .find((e) => ((e.getAttribute('aria-label') || e.textContent || '')).toUpperCase().includes(n.toUpperCase()));
    if (el) { el.click(); return true; }
    return false;
  }, needle);
  await sleep(wait);
  return ok;
};
await sleep(1000);
await click('PRESS TO BEGIN');
if (has('cpu')) {
  // quick duel: title -> BRUTE -> CONFIRM -> stake (no campaign node, no payout line)
  await click('BRUTE', 700);
  await click('CONFIRM', 700);
} else {
  await click('CONQUEST MAP');
  await click('CONQUER ALL');
  const node = opt('node', 'KUROHAMA');
  if (!(await click(node, 1500))) { console.error('no node ' + node); await browser.close(); process.exit(2); }
}
// sit on the stake screen a moment (preload + warm pass), then commit: the vsIntro starts here
await sleep(1800);

const PROBE = () => {
  const q = (s) => document.querySelector(s);
  const card = q('.fr-vs-card .pcard');
  const cs = card ? getComputedStyle(card) : null;
  const seg = (side) => document.querySelectorAll(`.fr-blade .a-${side} svg.a-blade g.seg`).length;
  const txt = (s) => (q(s)?.textContent || '').trim();
  return {
    phase: q('.fr-viewport')?.dataset.phase || '',
    card: card ? { kind: card.dataset.kind, op: +(+cs.opacity).toFixed(2), live: !!card.closest('.live'), warm: !!card.closest('.warm') } : null,
    cap1: txt('.fr-blade .a-p1 .a-cap'), cap2: txt('.fr-blade .a-p2 .a-cap'),
    seg1: seg('p1'), seg2: seg('p2'),
    wards: [document.querySelectorAll('.fr-shieldpip').length, document.querySelectorAll('.fr-shieldpip-filled').length],
    clock: txt('.fr-timer-digit'), round: txt('.fr-blade .a-round'), pay: txt('.fr-blade .a-pay'),
    seals: [document.querySelectorAll('.fr-blade .a-p1 .seal.won').length, document.querySelectorAll('.fr-blade .a-p2 .seal.won').length],
    koCls: !!q('.fr-blade .a-paint.ko'),
    banner: txt('.fr-banner'),
  };
};

// frame-gap recorder (rAF timestamps): the cold first-card hitch shows up as one long gap right after vsIntro starts
await page.evaluate(() => {
  window.__raf = [];
  const tick = (t) => { window.__raf.push(t); requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
});
await click('STAKE', 0);
if (has('hitch')) {
  // no screenshots (they stall rAF): just the frame gaps over the first 2.6 s after the stake commit (vsIntro starts here)
  const T = await page.evaluate(() => performance.now());
  await sleep(2600);
  const raf = await page.evaluate(() => window.__raf || []);
  const gaps = raf.slice(1).map((t, i) => ({ at: Math.round(raf[i] - T), gap: +(t - raf[i]).toFixed(1) })).filter((g) => g.at >= -50);
  const big = gaps.filter((g) => g.gap > 25);
  console.log(`hitch: frames ${gaps.length}, max gap ${Math.max(...gaps.map((g) => g.gap))} ms, gaps > 25 ms: ${JSON.stringify(big)}`);
  await browser.close();
  process.exit(0);
}
const t0 = Date.now();
const rows = [];
let pickIdx = 0;
let lastPickAt = 0;
let stopped = false;
for (let i = 0; i < maxFrames && !stopped; i++) {
  const t = Date.now() - t0;
  const probe = await page.evaluate(PROBE);
  const file = `f-${String(t).padStart(6, '0')}.jpg`;
  await page.screenshot({ path: path.join(out, file), type: 'jpeg', quality: 88 });
  rows.push({ t, file, ...probe });
  if (stop && tailLeft < 0 && (await page.evaluate((e) => { try { return !!eval(e); } catch { return false; } }, stop))) tailLeft = tailN;
  if (tailLeft === 0) stopped = true;
  else if (tailLeft > 0) tailLeft--;
  if (probe.phase === 'picking' && Date.now() - lastPickAt > 1500) {
    lastPickAt = Date.now();
    await click(moves[pickIdx++ % moves.length], 0);
  }
  if (probe.phase === 'matchEnd') { for (const n of ['NEXT ROUND', 'CONTINUE']) await click(n, 0); if (i > 20) stopped = true; }
}
fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify({ vp: [VW, VH], dpr, reduced: has('reduced'), errors, rows }, null, 1));
await browser.close();
console.log(`frames ${rows.length}, span ${rows.length ? rows[rows.length - 1].t : 0} ms, errors ${errors.length}`);
for (const e of errors.slice(0, 8)) console.log('  ' + e);
