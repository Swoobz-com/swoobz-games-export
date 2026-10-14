// capture-pick-menu.mjs: DRIVE THE REAL GAME to its pick menu and photograph every state, with DOM probes beside each frame,
// so the pick menu (src/ui/pickMenu.tsx) can be LOOKED AT and MEASURED (JSX has no unit coverage here).
//
//   node scripts/ui/capture-pick-menu.mjs --out dir [--port 5391] [--vp 1920x1080] [--touch] [--reduced] [--scenario cpu|friend]
//        [--only idle,hover,focus,touch,low,reveal,rm]
//   cpu     one VERSUS CPU match; each step uses one fresh pick phase (the 5 s shot clock restarts every exchange):
//           idle, hover (real mouse), focus (real Tab), touch (CDP touchStart held, needs --touch), low (clock <= 2 s),
//           reveal (the reveal plate), rm (hover on BLOCK; run it with --reduced)
//   friend  two browser contexts, one locks in and the other has not answered: the LOCKED IN / WAITING state
// Writes <out>/<size>-<step>.png (full viewport) + <out>/<size>-<step>-bar.png (the bar, cropped) + <out>/probes-<size>.json.
// Input is TRUSTED (page.mouse / page.keyboard / CDP touch), never el.click(). One headless Chrome at a time. The dev server is NOT started here.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf('--' + n); return i === -1 ? d : argv[i + 1]; };
const has = (n) => argv.includes('--' + n);
const out = opt('out', null);
if (!out) { console.error('usage: --out <dir> [--port N] [--vp WxH] [--touch] [--reduced] [--scenario cpu|friend] [--only a,b]'); process.exit(2); }
const port = Number(opt('port', 5391));
const [VW, VH] = opt('vp', '1920x1080').split('x').map(Number);
const tag = `${VW}x${VH}`;
const scenario = opt('scenario', 'cpu');
const only = opt('only', null)?.split(',') ?? null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(out, { recursive: true });

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const errors = [];
const probes = [];

async function open(url) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  await page.setViewport({ width: VW, height: VH, deviceScaleFactor: 1, isMobile: has('touch'), hasTouch: has('touch') });
  if (has('reduced')) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 200)); });
  await page.goto(url, { waitUntil: 'networkidle0', timeout: 60000 });
  return { page, context };
}
const click = async (page, needle, wait = 900) => {
  const box = await page.evaluate((n) => {
    const el = [...document.querySelectorAll('button,[role=button],.fr-btn,.fr-map-node')]
      .filter((e) => e.offsetParent !== null && !e.disabled)
      .find((e) => (e.getAttribute('aria-label') || e.textContent || '').toUpperCase().includes(n.toUpperCase()));
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, needle);
  if (!box) return false;
  await page.mouse.click(box.x, box.y);
  if (wait) await sleep(wait);
  return true;
};
const phase = (page) => page.evaluate(() => document.querySelector('.fr-viewport')?.dataset.phase || '');
async function waitPhase(page, want, ms = 30000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { if ((await phase(page)) === want) return true; await sleep(60); }
  return false;
}
const btnBox = (page, move) => page.evaluate((m) => {
  const b = document.querySelector(`.fr-pickbar .pk-btn[data-move="${m}"]`);
  if (!b) return null;
  const r = b.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
}, move);

// ---- the DOM probe: geometry, text sizes, tags, status, intersection with the fighters and the HUD band ----
const PROBE = () => {
  const bar = document.querySelector('.fr-pickbar');
  if (!bar) return { present: false };
  const rect = (el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
  const visible = (el) => { for (let e = el; e && e !== document.body; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return false; } return true; };
  const btns = [...bar.querySelectorAll('.pk-btn')];
  const parts = [...btns, ...bar.querySelectorAll('.pk-status, .pk-tag')].filter(visible).map(rect);
  const fighters = [...document.querySelectorAll('.fr-fighter')].map(rect);
  const sides = [...document.querySelectorAll('.fr-blade .a-side')].map(rect);
  const hudBand = sides.length ? [{ x: 0, y: 0, w: innerWidth, h: Math.max(...sides.map((s) => s.y + s.h)) }] : [];
  const cell = 2, gw = Math.ceil(innerWidth / cell), gh = Math.ceil(innerHeight / cell);
  const grid = new Uint8Array(gw * gh);
  for (const r of parts) for (let y = Math.max(0, Math.floor(r.y / cell)); y < Math.min(gh, Math.ceil((r.y + r.h) / cell)); y++) for (let x = Math.max(0, Math.floor(r.x / cell)); x < Math.min(gw, Math.ceil((r.x + r.w) / cell)); x++) grid[y * gw + x] = 1;
  const inter = (boxes) => { let n = 0; for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) if (grid[y * gw + x] && boxes.some((b) => x * cell >= b.x && x * cell < b.x + b.w && y * cell >= b.y && y * cell < b.y + b.h)) n++; return n * cell * cell; };
  let total = 0; for (const v of grid) total += v; total *= cell * cell;
  let minFont = 999;
  for (const el of bar.querySelectorAll('*')) {
    if (el instanceof SVGElement || !visible(el)) continue;
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (own) minFont = Math.min(minFont, parseFloat(getComputedStyle(el).fontSize));
  }
  const pk = bar.querySelector('.pk');
  const lift = (b) => getComputedStyle(b.querySelector('.pk-lift')).transform;
  return {
    present: true,
    state: pk?.dataset.state, preview: pk?.dataset.preview ?? null,
    phase: document.querySelector('.fr-viewport')?.dataset.phase,
    status: (bar.querySelector('.pk-status')?.textContent || '').trim(), statusVisible: visible(bar.querySelector('.pk-status')),
    tags: [...bar.querySelectorAll('.pk-tag')].map((t) => ({ on: t.closest('.pk-btn')?.dataset.move, text: t.textContent, kind: t.className.replace('pk-tag ', '') })),
    buttons: btns.map((b) => ({ move: b.dataset.move, rect: rect(b), disabled: b.disabled, chosen: b.classList.contains('chosen'), aria: b.getAttribute('aria-label'), lift: lift(b) })),
    minHit: Math.min(...btns.map((b) => Math.min(b.getBoundingClientRect().width, b.getBoundingClientRect().height))),
    minFont,
    menuArea: total, overFighters: inter(fighters), overHud: inter(hudBand),
    tagOpacity: [...bar.querySelectorAll('.pk-tag')].map((t) => +getComputedStyle(t).opacity),
    barRect: rect(bar), active: document.activeElement?.className + ':' + (document.activeElement?.dataset?.move ?? ''),
    emoji: /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(bar.textContent || ''),
  };
};
async function shoot(page, name) {
  const p = await page.evaluate(PROBE);
  probes.push({ name, ...p });
  await page.screenshot({ path: path.join(out, `${tag}-${name}.png`) });
  if (p.present) {
    const r = p.barRect, pad = 40;
    const clip = { x: Math.max(0, r.x - pad), y: Math.max(0, r.y - pad), width: Math.min(VW, r.w + 2 * pad), height: Math.min(VH - Math.max(0, r.y - pad), r.h + 2 * pad) };
    await page.screenshot({ path: path.join(out, `${tag}-${name}-bar.png`), clip });
  }
  console.log(`  shot ${tag}-${name}: state=${p.state} preview=${p.preview} tags=${JSON.stringify((p.tags || []).map((t) => t.text))} minHit=${p.minHit} minFont=${p.minFont}`);
  return p;
}

async function toPicking(page) {
  await sleep(800);
  await click(page, 'PRESS TO BEGIN');
  await click(page, 'BRUTE', 700);
  await click(page, 'CONFIRM', 700);
  await sleep(1200);
  if (!(await click(page, '+ FIGHT', 0)) && !(await click(page, 'STAKE', 0))) throw new Error('no stake commit button');
}
/** Wait for a FRESH picking phase (the menu present and unlocked), advancing the match screens on the way. */
async function freshPicking(page, ms = 60000) {
  const t0 = Date.now();
  let sawOther = (await phase(page)) !== 'picking';
  while (Date.now() - t0 < ms) {
    const ph = await phase(page);
    if (ph !== 'picking') sawOther = true;
    else if (sawOther) { const st = await page.evaluate(() => document.querySelector('.fr-pickbar .pk')?.dataset.state); if (st === 'idle') { await page.mouse.move(5, 5); await sleep(120); return true; } }
    for (const n of ['NEXT ROUND', 'CONTINUE', 'FIGHT ON']) await click(page, n, 0);
    await sleep(80);
  }
  return false;
}

const STEPS = {
  async idle(page) { await shoot(page, 'idle'); },
  async hover(page) {
    const b = await btnBox(page, 'strike'); await page.mouse.move(b.x, b.y, { steps: 3 }); await sleep(300);
    await shoot(page, 'hover-strike');
    const b2 = await btnBox(page, 'throw'); await page.mouse.move(b2.x, b2.y, { steps: 3 }); await sleep(300);
    await shoot(page, 'hover-throw');
    await page.mouse.move(5, 5);
  },
  async focus(page) {
    for (let i = 0; i < 40; i++) { await page.keyboard.press('Tab'); const a = await page.evaluate(() => document.activeElement?.dataset?.move || ''); if (a === 'strike') break; }
    await sleep(300); await shoot(page, 'focus-strike');
  },
  async touch(page) {
    const b = await btnBox(page, 'strike');
    const cdp = await page.createCDPSession();
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x, y: b.y }] });
    await sleep(350);
    const held = await shoot(page, 'touch-hold-strike');
    const stillPicking = held.phase === 'picking' && held.buttons.every((x) => !x.disabled);
    probes.push({ name: 'touch-hold-not-committed', ok: stillPicking });
    console.log(`  touch-hold commits nothing before release: ${stillPicking}`);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sleep(120);
    const after = await page.evaluate(() => ({ phase: document.querySelector('.fr-viewport')?.dataset.phase, locked: [...document.querySelectorAll('.fr-pickbar .pk-btn')].some((x) => x.disabled) }));
    probes.push({ name: 'touch-release-commits', ok: after.phase !== 'picking' || after.locked, after });
    console.log(`  touch release commits: ${after.phase !== 'picking' || after.locked} (${JSON.stringify(after)})`);
  },
  async low(page) {
    const t0 = Date.now();
    while (Date.now() - t0 < 6000) { if (await page.evaluate(() => document.querySelector('.fr-pickbar .pk')?.dataset.state === 'low')) break; await sleep(60); }
    await sleep(250); await shoot(page, 'low');
  },
  async reveal(page) {
    const b = await btnBox(page, 'throw'); await page.mouse.click(b.x, b.y); await page.mouse.move(5, 5);
    const t0 = Date.now();
    while (Date.now() - t0 < 3000) { if (await page.evaluate(() => !!document.querySelector('.fr-reveal-plate .pk-icon'))) break; await sleep(30); }
    await sleep(260); await shoot(page, 'reveal');
    await page.screenshot({ path: path.join(out, `${tag}-reveal-plate.png`), clip: await page.evaluate(() => { const r = document.querySelector('.fr-reveal-plate')?.getBoundingClientRect(); return r ? { x: Math.max(0, r.x - 30), y: Math.max(0, r.y - 30), width: r.width + 60, height: r.height + 60 } : { x: 0, y: 0, width: 10, height: 10 }; }) });
  },
  async rm(page) {
    const b = await btnBox(page, 'block'); await page.mouse.move(b.x, b.y, { steps: 3 }); await sleep(700);
    await shoot(page, 'rm-hover-block'); await page.mouse.move(5, 5);
  },
};
const ORDER = ['idle', 'hover', 'focus', 'touch', 'low', 'reveal', 'rm'];

try {
  if (scenario === 'cpu') {
    const { page, context } = await open(`http://localhost:${port}/?dev`);
    await toPicking(page);
    const todo = ORDER.filter((s) => (only ? only.includes(s) : s !== 'touch' || has('touch')) && (s !== 'rm' || has('reduced') || (only && only.includes('rm'))));
    for (const s of todo) {
      if (!(await freshPicking(page))) { console.log(`  step ${s}: no fresh picking phase (the match ended?)`); break; }
      console.log(`step ${s}`);
      await STEPS[s](page);
      if (s !== 'reveal' && s !== 'touch' && (await phase(page)) === 'picking') {
        const b = await btnBox(page, 'strike'); if (b) await page.mouse.click(b.x, b.y);
      }
      await page.mouse.move(5, 5); // a resting pointer would keep a hover preview alive on the next menu
    }
    await context.close();
  } else {
    const A = await open(`http://localhost:${port}/?dev`);
    const B = await open(`http://localhost:${port}/?dev`);
    await A.page.bringToFront(); await sleep(600);
    await click(A.page, 'PRESS TO BEGIN'); await click(A.page, 'CREATE ROOM');
    await click(A.page, 'CONFIRM', 900); await click(A.page, '+ FIGHT', 900);
    let code = null;
    for (let k = 0; k < 60 && !code; k++) { code = await A.page.evaluate(() => { const t = (document.querySelector('.fr-roomcode')?.textContent || '').trim(); return /^[A-Z0-9]{3,6}$/.test(t) ? t : null; }); if (!code) await sleep(250); }
    if (!code) throw new Error('no room code (is the relay on this server?)');
    await B.page.bringToFront(); await sleep(600);
    await click(B.page, 'PRESS TO BEGIN');
    const input = await B.page.$('.fr-input'); const ib = await input.boundingBox();
    await B.page.mouse.click(ib.x + ib.width / 2, ib.y + ib.height / 2); await B.page.keyboard.type(code, { delay: 40 });
    await click(B.page, 'JOIN', 900); await click(B.page, 'CONFIRM', 900); await click(B.page, '+ FIGHT', 900);
    await A.page.bringToFront();
    if (!(await waitPhase(A.page, 'picking', 60000))) throw new Error('A never reached picking');
    await sleep(500);
    const b = await btnBox(A.page, 'throw'); await A.page.mouse.click(b.x, b.y); await sleep(500);
    await shoot(A.page, 'locked-waiting');
    await A.context.close(); await B.context.close();
  }
} finally {
  fs.writeFileSync(path.join(out, `probes-${tag}${scenario === 'friend' ? '-friend' : has('reduced') ? '-rm' : ''}.json`), JSON.stringify({ errors, probes }, null, 1));
  await browser.close();
}
console.log(`errors ${errors.length}`);
for (const e of errors.slice(0, 8)) console.log('  ' + e);
