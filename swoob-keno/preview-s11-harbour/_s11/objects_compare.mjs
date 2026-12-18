// S11b · one example raft (b), play boat and chest (closed + opened) swapped IN THE RUNNING PREVIEW, next to today's art.
// Usage (from preview-s11-harbour/, `node serve.mjs 5341` up): node _s11/objects_compare.mjs [layout ...]
// No game file changes: after load, only the example cells get their layer backgrounds pointed at art/s11/objects/crop/<same name>.
// Scene per layout: a pair of adjacent unpicked b-rafts (right = NEW), a pair of boats (right = NEW), a pair of closed chests
// (lid frame 0, right = NEW) and a pair of opened chests at the layout's own lid rest frame (right = NEW). Motion is paused.
// Output: renders/objects/<layout>.png (full screen, device px) + objects.json (cell rects, pairs, contrast readings).
import { createRequire } from 'node:module';
import { mkdtemp, rm, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = dirname(dirname(fileURLToPath(import.meta.url)));
const puppeteer = createRequire(join(HERE, '..', '..', 'package.json'))('puppeteer-core');
const PORT = +(process.env.KENO_S11_PORT || 5341), MODE = process.env.S11_MODE || 'new';   // MODE=old: same scene, nothing swapped
const VIEWS = {
  d1920: { width: 1920, height: 1080, deviceScaleFactor: 1 }, d1440: { width: 1440, height: 900, deviceScaleFactor: 1 },
  pixel7: { width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true },
  iphone14pro: { width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  phone360: { width: 360, height: 780, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
const out = join(HERE, 'renders', 'objects' + (MODE === 'old' ? '-old' : '')); await mkdir(out, { recursive: true });
const profile = await mkdtemp(join(tmpdir(), 'keno-s11b-'));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: profile, args: ['--no-sandbox', '--hide-scrollbars'] });
const all = {};
try {
  for (const name of (process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(VIEWS))) {
    const page = await browser.newPage(); await page.setViewport(VIEWS[name]);
    const phone = VIEWS[name].width < 1024, cols = phone ? 5 : 8, row = r => r * cols;
    // 1-based cells: boats pair (picked, not drawn), chest pairs (picked + drawn = hit), rafts pair (never picked or drawn)
    const PAIRS = { boat: [row(1) + 2, row(1) + 3], chestClosed: [row(2) + 2, row(2) + 3], chestOpen: [row(3) + 2, row(3) + 3] };
    const picks = [...PAIRS.boat, ...PAIRS.chestClosed, ...PAIRS.chestOpen];
    const draw = [...PAIRS.chestClosed, ...PAIRS.chestOpen]; for (let n = 40; n >= 1 && draw.length < 10; n--) if (!picks.includes(n) && n > cols) draw.push(n);   // misses land on the bottom rows; row 0 (the raft pair's row) stays undrawn
    await page.goto(`http://localhost:${PORT}/index.html?forceDraw=${draw.join(',')}`, { waitUntil: 'networkidle0' });
    await page.waitForFunction(() => document.documentElement.dataset.roundState === 'idle' && /^(spine|procedural|procedural-fallback)$/.test(document.documentElement.dataset.rig || '') && window.__kenoDev, { timeout: 30000 });
    await page.evaluate(() => document.fonts.ready); await sleep(1200);
    await page.evaluate(p => p.forEach(n => document.querySelector(`#board .cell[data-n="${n}"]`).click()), picks); await sleep(900);
    await page.evaluate(() => document.querySelector('#play').click());
    await page.waitForFunction(() => document.documentElement.dataset.roundState === 'settled', { timeout: 60000 }); await sleep(2500);
    const info = await page.evaluate(async (MODE, PAIRS) => {
      const cells = [...document.querySelectorAll('#board .cell')]; const cols = matchMedia('(max-width: 1023px) and (orientation: portrait)').matches ? 5 : 8;
      const sameRow = (i, j) => Math.floor(i / cols) === Math.floor(j / cols);
      // raft pair: two adjacent b rafts in one row (the second = NEW); else a b raft with any raft left of it
      let rp = null; for (let i = 0; i + 1 < cols && !rp; i++) if (cells[i].dataset.raft === 'b' && cells[i + 1].dataset.raft === 'b') rp = [i, i + 1];
      if (!rp) for (let i = 1; i < cols && !rp; i++) if (cells[i].dataset.raft === 'b') rp = [i - 1, i];
      if (!rp) for (let i = 1; i < 40 && !rp; i++) if (sameRow(i - 1, i) && cells[i].dataset.raft === 'b') rp = [i - 1, i];
      const pairs = { raft: rp, boat: PAIRS.boat.map(n => n - 1), chestClosed: PAIRS.chestClosed.map(n => n - 1), chestOpen: PAIRS.chestOpen.map(n => n - 1) };
      if (pairs.raft.some(i => [...pairs.boat, ...pairs.chestClosed, ...pairs.chestOpen].includes(i))) { rp = null; for (let i = 0; i + 1 < 40 && !rp; i++) if (sameRow(i, i + 1) && cells[i].dataset.raft === 'b' && cells[i + 1].dataset.raft === 'b' && ![...pairs.boat, ...pairs.chestClosed, ...pairs.chestOpen].some(k => k === i || k === i + 1) && !cells[i].classList.contains('drawn') && !cells[i + 1].classList.contains('drawn')) rp = [i, i + 1]; pairs.raft = rp; }
      const cap = window.__kenoDev.lidCap() || window.__kenoDev.lidTable();
      pairs.chestClosed.forEach(i => cells[i].querySelectorAll('.lid .strip, .lid2 .strip').forEach(e => { e.getAnimations().forEach(a => a.cancel()); e.style.transform = 'translateX(0%)'; }));   // closed = lid strip frame 0
      const NEW = n => `url("/art/s11/objects/crop/${n}")`;
      const swap = (el, n) => { if (el) el.style.backgroundImage = NEW(n); return !!el; };
      const done = {};
      if (MODE !== 'old') {
        const r = cells[pairs.raft[1]], b = cells[pairs.boat[1]], cc = cells[pairs.chestClosed[1]], co = cells[pairs.chestOpen[1]];
        done.raft = [swap(r.querySelector('.raft'), 'raft_b_idle.png'), swap(r.querySelector('.brk .strip'), 'raft_b_break_strip.png'), swap(r.querySelector('.ret .strip'), 'raft_b_return_strip.png'), swap(r.querySelector('.rfoam'), 'raft_b_foam.png')];
        done.boat = [swap(b.querySelector('.hull'), 'boat_hull.png'), swap(b.querySelector('.rig'), 'boat_rig.png'), swap(b.querySelector('.bshadow'), 'boat_water_shadow.png'), swap(b.querySelector('.foam'), 'boat_foam.png')];
        for (const [k, c] of [['chestClosed', cc], ['chestOpen', co]]) done[k] = [swap(c.querySelector('.chshadow'), 'chest_water_shadow.png'), ...[...c.querySelectorAll('.lid .strip, .lid2 .strip')].map(e => swap(e, 'chest_lid_open_strip.png')), swap(c.querySelector('.chfoam'), 'chest_foam.png')];
        if (cells[pairs.raft[1]].dataset.raft !== 'b') done.raftWarning = 'example raft cell is not variant b';
      }
      await Promise.all([...document.querySelectorAll('#board .cell')].flatMap(c => [...c.querySelectorAll('*')]).map(e => getComputedStyle(e).backgroundImage).filter(u => u.includes('/s11/objects/')).map(u => { const i = new Image(); i.src = u.slice(5, -2); return i.decode().catch(() => {}); }));
      await new Promise(r => setTimeout(r, 500));
      document.getAnimations().forEach(a => { try { a.pause(); } catch {} });
      const R = e => { const q = e.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom].map(v => +v.toFixed(2)); };
      const rects = {}; for (const [k, v] of Object.entries(pairs)) rects[k] = v.map(i => ({ n: i + 1, rect: R(cells[i]), num: R(cells[i].querySelector('.num')), badge: cells[i].querySelector('.badge') ? R(cells[i].querySelector('.badge')) : null }));
      const marquee = R(document.querySelector('#marquee'));
      return { cols, pairs, rects, lidRest: cap.rest, lidStep: cap.step, swapped: done, marquee, vw: innerWidth, vh: innerHeight };
    }, MODE, PAIRS);
    await sleep(300);
    await page.screenshot({ path: join(out, `${name}.png`) });
    // measurement view: both open-chest cells show the gold-coverage strip (magenta = gold) -> gold px positions at game size
    await page.evaluate(pairs => { pairs.chestOpen.forEach(i => document.querySelectorAll('#board .cell')[i].querySelectorAll('.lid .strip, .lid2 .strip').forEach(e => { e.style.backgroundImage = 'url("/art/s11/objects/crop/_measure/gold_mask_strip.png")'; })); }, info.pairs);
    await sleep(400); await page.screenshot({ path: join(out, `${name}-goldmask.png`) });
    all[name] = info; console.log(name, MODE, JSON.stringify(info.pairs), 'lid rest', info.lidRest, info.lidStep, JSON.stringify(info.swapped));
    await page.close();
  }
} finally { await browser.close(); await rm(profile, { recursive: true, force: true }); }
await writeFile(join(out, 'objects.json'), JSON.stringify(all, null, 1));
