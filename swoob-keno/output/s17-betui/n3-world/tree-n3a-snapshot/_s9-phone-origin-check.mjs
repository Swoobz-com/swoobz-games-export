// S9 gate V63 (HIT-RULES-D14 S8.43 / S8.47) on the standalone preview: phones 360 / 393 / 412 wide, board 40, gun hidden.
//  - ONE shot origin across 10 shots x 5 rounds, at the left viewport edge (r10: x = 5 px inward, orchestrator ruling), y below the bottom row's centre and with
//    the whole shell sprite above the bar (P2)
//  - >= 60 % of the shell sprite on screen on the first flight frame (r10 margin; spec floor 50 %); >= 80 % of the flight frames with >= 50 % on screen;
//    the bar never overlaps the shell (P3)
//  - flag and crab absent below 480 px (P4) for the whole run; touch target (tile) width >= 44 px; 40 tiles
// Must-fail control: origin at x = -200 (window.__s8ProbeOriginX, probe only) -> the first-frame check FAILS.
// Run from swoob-keno/:  node _s9-phone-origin-check.mjs
import { createRequire } from 'node:module';
const puppeteer = createRequire(new URL('../package.json', import.meta.url))('puppeteer-core');
import { mkdtemp, rm } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const profile = await mkdtemp(join(tmpdir(), 'swoob-keno-v63-'));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: profile, protocolTimeout: 300000, args: ['--no-sandbox'] });
const URL0 = pathToFileURL(process.cwd() + '/preview-s8/keno-s8-motions.html').href;
const PHONES = [['phone360', { width: 360, height: 780, deviceScaleFactor: 3, isMobile: true, hasTouch: true }], ['phone393', { width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true }],
  ['pixel7-412', { width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true }]];
const ROUNDS = +(process.argv[2] || 5);
let fails = 0; const out = [];
const verdict = (ok, name, info, mustFail = false) => { const good = mustFail ? !ok : ok; if (!good) fails++; out.push(`${good ? 'OK  ' : 'BAD '} ${mustFail ? '[must-fail control ' + (ok ? 'PASSED = BAD' : 'FAILED = good') + '] ' : ''}${name} ${ok ? 'PASS' : 'FAIL'} ${info}`); };
const INSTR = () => {
  window.__v = { shots: [], flights: [], acc: { flag: 0, crab: 0 } };
  window.__s8Event = (k, d) => { if (k === 'shot') window.__v.shots.push(d.from); };
  const track = el => {
    const f = { first: null, n: 0, on: 0, barHits: 0 };
    window.__v.flights.push(f);
    const tick = () => {
      if (!el.isConnected) return;
      const r = el.getBoundingClientRect(), a = r.width * r.height;
      const vis = Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)) / (a || 1);
      const b = document.querySelector('.bar').getBoundingClientRect();
      if (f.first === null) f.first = +vis.toFixed(3);
      f.n++; if (vis >= 0.5) f.on++;
      if (r.right > b.left && r.left < b.right && r.bottom > b.top && r.top < b.bottom) f.barHits++;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  const boot = () => new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.classList && n.classList.contains('shell')) track(n); }))).observe(document.getElementById('fx'), { childList: true });
  document.addEventListener('DOMContentLoaded', boot);
  setInterval(() => { const f = document.querySelector('.amb-flag'), c = document.querySelector('.amb-crab'); if (f && !f.hidden) window.__v.acc.flag++; if (c && !c.hidden) window.__v.acc.crab++; }, 100);
};
async function run(vp, originX) {
  const page = await browser.newPage(); await page.setViewport(vp);
  await page.evaluateOnNewDocument(INSTR);
  if (originX != null) await page.evaluateOnNewDocument(x => { window.__s8ProbeOriginX = x; }, originX);
  const errs = []; page.on('pageerror', e => errs.push(String(e)));
  await page.goto(URL0, { waitUntil: 'load' }); await new Promise(r => setTimeout(r, 1500));
  const r = await page.evaluate(async (ROUNDS) => {
    [3, 12, 19, 26, 35].forEach(n => window.__s8.placeBoat(n));
    await new Promise(r => setTimeout(r, 600));
    for (let i = 0; i < ROUNDS; i++) { await window.S8draw.run({ draw: [14, 5, 20, 9, 23, 3, 17, 11, 8, 40 - i] }); window.S8draw.reset(); await new Promise(r => setTimeout(r, 200)); }
    const cells = document.querySelectorAll('#board .cell'), c0 = cells[0].getBoundingClientRect(), o = window.S8rig.origin();
    return { v: window.__v, tiles: cells.length, tileW: c0.width, tileH: c0.height, origin: o, bar: document.querySelector('.bar').getBoundingClientRect().top, amb: window.S8ambient.state() };
  }, ROUNDS);
  await page.close();
  return { ...r, errs };
}
try {
  for (const [name, vp] of PHONES) {
    const r = await run(vp);
    const keys = [...new Set(r.v.shots.map(s => s.x.toFixed(1) + ',' + s.y.toFixed(1)))];
    const fl = r.v.flights, first = fl.map(f => f.first), onPct = fl.map(f => f.on / f.n), bar = fl.reduce((a, f) => a + f.barHits, 0);
    const ok = r.tiles === 40 && r.origin.hidden && keys.length === 1 && r.v.shots[0].x === 5 && r.origin.origin.ok && r.v.shots.length === 10 * ROUNDS &&
      Math.min(...first) >= 0.6 && Math.min(...onPct) >= 0.8 && bar === 0 && r.v.acc.flag === 0 && r.v.acc.crab === 0 && r.tileW >= 44 && !r.errs.length;
    verdict(ok, `V63 ${name}`, `tiles ${r.tiles} gun hidden ${r.origin.hidden} · origins ${JSON.stringify(keys)} over ${r.v.shots.length} shots (${r.origin.origin.rule}; bottom-row centre ${r.origin.origin.rowCentre.toFixed(1)}, bar top ${r.origin.origin.barTop.toFixed(1)}) · first-frame on-screen min ${Math.min(...first).toFixed(3)} · flight frames >= 50 % on screen min ${(Math.min(...onPct) * 100).toFixed(1)} % · bar overlaps ${bar} · flag/crab samples shown ${r.v.acc.flag}/${r.v.acc.crab} · tile ${r.tileW.toFixed(1)} x ${r.tileH.toFixed(1)} px${r.errs.length ? ' errs ' + r.errs : ''}`);
  }
  const c = await run(PHONES[1][1], -200);
  const first = c.v.flights.map(f => f.first);
  verdict(Math.min(...first) >= 0.6, 'V63 phone393 origin x = -200', `first-frame on-screen min ${Math.min(...first).toFixed(3)} (origin ${JSON.stringify(c.v.shots[0])})`, true);
} finally { await browser.close(); await rm(profile, { recursive: true, force: true }); }
out.forEach(l => console.log(l));
console.log('not re-run here: V45 numeral contrast and V54 labels-uncovered (r9 changes no layout, numeral or label); touch = tile width (tile height is 42-46 px on phones, see HANDOFF r8)');
console.log(fails ? `RESULT FAIL (${fails} bad lines)` : 'RESULT PASS (all gates pass, the must-fail control fails)');
process.exit(fails ? 1 : 0);
