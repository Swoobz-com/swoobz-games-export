// S13-T3 · the FULL object set in the RUNNING preview at real game size. No game file is changed: Chrome's requests for
// /art/s8/crop/<name> (and /art/r3/deck/chest_coins.png) are answered with art/s11/objects/crop/<name> when that file exists
// (= the file-level swap the integrator will do). S13_MODE=old answers nothing (today's art on the new plate).
// Usage (from preview-s11-harbour/, `node serve.mjs 5343` up): node _s11/s13_set_render.mjs [layout ...]
// Per layout -> renders/s13[-old]/<layout>-{idle,pick-tNNN,wreck,break,splash,settled,lid,sfoam,coins}.png + s13.json (rects, swapped list)
import { createRequire } from 'node:module';
import { mkdtemp, rm, mkdir, writeFile, readFile, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = dirname(dirname(fileURLToPath(import.meta.url)));
const puppeteer = createRequire(join(HERE, '..', '..', 'package.json'))('puppeteer-core');
const PORT = +(process.env.KENO_S11_PORT || 5343), MODE = process.env.S13_MODE || 'new';
const NEWDIR = join(HERE, 'art', 's11', 'objects', 'crop'), RAFTDIR = process.env.S13_RAFTDIR ? join(HERE, process.env.S13_RAFTDIR) : null;   // S13_RAFTDIR: raft_* files from another folder (Tim's A/B)
const VIEWS = {
  d1440: { width: 1440, height: 900, deviceScaleFactor: 1 },
  phone360: { width: 360, height: 780, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  iphone14pro: { width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  pixel7: { width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true },
};
const PICK_T = [0, 40, 80, 120, 140, 165, 190, 225, 260, 295, 330, 375, 420];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const out = join(HERE, 'renders', process.env.S13_OUT || ('s13' + (MODE === 'old' ? '-old' : ''))); await mkdir(out, { recursive: true });
const profile = await mkdtemp(join(tmpdir(), 'keno-s13-'));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: profile, args: ['--no-sandbox', '--hide-scrollbars'] });
const all = {};
async function open(name, query, swapped) {
  const page = await browser.newPage(); await page.setViewport(VIEWS[name]);
  await page.setRequestInterception(true);
  page.on('request', async req => {
    const u = new URL(req.url()); let f = null;
    if (MODE !== 'old') {
      if (u.pathname.startsWith('/art/s8/crop/')) f = u.pathname.slice('/art/s8/crop/'.length);
      else if (u.pathname === '/art/r3/deck/chest_coins.png') f = 'chest_coins.png';
    }
    if (f && /^[\w.-]+\.png$/.test(f)) {
      try { const body = await readFile(join(RAFTDIR && f.startsWith('raft_') ? RAFTDIR : NEWDIR, f)); swapped.add(u.pathname + ' -> crop/' + f); await req.respond({ status: 200, contentType: 'image/png', headers: { 'Cache-Control': 'no-store' }, body }); return; }
      catch { swapped.add(u.pathname + ' -> (NOT in the set, live file served)'); }
    }
    req.continue();
  });
  await page.goto(`http://localhost:${PORT}/index.html${query}`, { waitUntil: 'networkidle0' });
  await page.waitForFunction(() => document.documentElement.dataset.roundState === 'idle' && /^(spine|procedural|procedural-fallback)$/.test(document.documentElement.dataset.rig || '') && window.__kenoDev, { timeout: 30000 });
  await page.evaluate(() => document.fonts.ready); await sleep(1500);
  return page;
}
const RECTS = `(() => { const R = e => { const q = e.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom].map(v => +v.toFixed(2)); };
  return [...document.querySelectorAll('#board .cell')].map(c => ({ n: +c.dataset.n, raft: c.dataset.raft, rect: R(c), num: R(c.querySelector('.num')) })); })()`;
const pauseAll = page => page.evaluate(() => document.getAnimations().forEach(a => { try { a.pause(); } catch {} }));
try {
  for (const name of (process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(VIEWS))) {
    const phone = VIEWS[name].width < 1024, cols = phone ? 5 : 8, swapped = new Set(), info = { cols, vw: VIEWS[name].width, vh: VIEWS[name].height, dpr: VIEWS[name].deviceScaleFactor };
    // ================= load 1: idle, pick beat (scrubbed), wreck / break / splash strip frames =================
    let page = await open(name, '', swapped);
    info.cells = await page.evaluate(RECTS);
    await pauseAll(page); await page.screenshot({ path: join(out, `${name}-idle.png`) });
    await page.evaluate(() => document.getAnimations().forEach(a => { try { a.play(); } catch {} }));
    // pick beat: the cell's own kit animations (board-fx pickSpecs), paused and scrubbed; the idle boat loop is held back
    const pc = cols + 2;                       // 1-based cell number: row 1, col 1
    await page.evaluate(n => { const c = document.querySelector(`#board .cell[data-n="${n}"]`); c.click(); clearTimeout(c._boatTimer); c._boatTimer = 0; c._beat.forEach(a => a.pause()); c._raft.forEach(a => a.pause()); window.__s13c = c; }, pc);
    info.pick = { cell: pc, times: PICK_T, beat: await page.evaluate(() => window.__s13c._beat.length) };
    const pr = info.cells.find(c => c.n === pc).rect, S = pr[2] - pr[0];
    const clip = { x: Math.max(0, pr[0] - 0.35 * S), y: Math.max(0, pr[1] - 1.25 * S), width: 1.7 * S, height: 2.5 * S };
    info.pick.clip = clip;
    for (const t of PICK_T) {
      await page.evaluate(t => window.__s13c._beat.forEach(a => { a.currentTime = t; }), t); await sleep(60);
      await page.screenshot({ path: join(out, `${name}-pick-t${String(t).padStart(3, '0')}.png`), clip });
    }
    await page.evaluate(() => window.__s13c._beat.forEach(a => { a.currentTime = 420; }));
    // 5 boats on row 3 (settled picks) -> wreck strip frames 0..4 forced in place; frame 0 next to a real hull + rig boat (row 1)
    const wk = [0, 1, 2, 3, 4].map(k => cols * 3 + 1 + k);
    await page.evaluate(p => p.forEach(n => document.querySelector(`#board .cell[data-n="${n}"]`).click()), wk); await sleep(1400);
    await pauseAll(page);
    await page.evaluate(p => p.forEach((n, k) => { const c = document.querySelector(`#board .cell[data-n="${n}"]`);
      c.querySelector('.hull').style.opacity = 0; c.querySelector('.rf').style.opacity = 0;
      const w = c.querySelector('.wreck'); w.getAnimations().forEach(a => a.cancel()); w.style.opacity = 1;
      const s = w.querySelector('.strip'); s.getAnimations().forEach(a => a.cancel()); s.style.opacity = 1; s.style.transform = `translateX(${-k / 5 * 100}%)`;
      c.querySelector('.bA').style.opacity = [1, 0.7, 0.4, 0.1, 0][k]; c.querySelector('.bF').style.opacity = [1, 0.5, 0, 0, 0][k]; }), wk);
    info.wreck = wk;
    // raft break frames 0..7 on 8 unpicked cells (row 0 [+ row 2 on phones]); splash frames 0..5 on row 4+
    const br = phone ? [1, 2, 3, 4, 5, 11, 12, 13] : [1, 2, 3, 4, 5, 6, 7, 8];
    await page.evaluate(p => p.forEach((n, k) => { const c = document.querySelector(`#board .cell[data-n="${n}"]`);
      c.querySelector('.raft').style.opacity = 0; c.querySelector('.rfoamc').style.opacity = k < 2 ? 1 : 0;
      const s = c.querySelector('.brk .strip'); s.style.opacity = 1; s.style.transform = `translateX(${-k / 8 * 100}%)`;
      if (k > 2) c.querySelector('.num').style.opacity = 0; }), br);
    info.break = br;
    const sp = [0, 1, 2, 3, 4, 5].map(k => cols * 4 + 1 + (phone ? k : k + 1)).map((n, k) => (phone && k === 5 ? cols * 5 + 1 : n));
    await page.evaluate(p => p.forEach((n, k) => { const c = document.querySelector(`#board .cell[data-n="${n}"]`);
      const s = c.querySelector('.spl .strip'); s.style.opacity = 1; s.style.transform = `translateX(${-k / 6 * 100}%)`; }), sp);
    info.splash = sp;
    await sleep(300); await page.screenshot({ path: join(out, `${name}-strips.png`) });
    await page.close();
    // ================= load 2: 6 hits -> settled chests; lid frames, surface foam frames, coin spray =================
    const picks = [0, 1, 2, 3, 4, 5].map(k => cols * 2 + 1 + k), draw = picks.slice();
    for (let n = 40; n >= 1 && draw.length < 10; n--) if (!picks.includes(n) && n > cols * 4) draw.push(n);
    page = await open(name, `?forceDraw=${draw.join(',')}`, swapped);
    await page.evaluate(p => p.forEach(n => document.querySelector(`#board .cell[data-n="${n}"]`).click()), picks); await sleep(1000);
    await page.evaluate(() => document.querySelector('#play').click());
    await page.waitForFunction(() => document.documentElement.dataset.roundState === 'settled', { timeout: 60000 }); await sleep(2500);
    await pauseAll(page); await page.screenshot({ path: join(out, `${name}-settled.png`) });
    const cap = await page.evaluate(() => { const c = window.__kenoDev.lidCap() || window.__kenoDev.lidTable(); return { rest: c.rest, step: c.step, min: c.min }; });
    info.lid = { cells: picks, ...cap };
    await page.evaluate(p => p.forEach((n, k) => { const c = document.querySelector(`#board .cell[data-n="${n}"]`);
      c.querySelectorAll('.lid .strip, .lid2 .strip').forEach(e => { e.getAnimations().forEach(a => a.cancel()); e.style.opacity = 1; e.style.transform = `translateX(${-k / 6 * 100}%)`; }); }), picks);
    await sleep(300); await page.screenshot({ path: join(out, `${name}-lid.png`) });
    await page.evaluate((p, rest) => p.forEach((n, k) => { const c = document.querySelector(`#board .cell[data-n="${n}"]`);
      c.querySelectorAll('.lid .strip, .lid2 .strip').forEach(e => { e.style.transform = `translateX(${-rest / 6 * 100}%)`; });
      const s = c.querySelector('.sfoam .strip'); if (s) { s.getAnimations().forEach(a => a.cancel()); s.style.opacity = 1; s.style.transform = `translateX(${-k / 6 * 100}%)`; }
      const co = c.querySelector('.coins'); if (co) { co.getAnimations().forEach(a => a.cancel()); const u = [0.15, 0.3, 0.4545, 0.6, 0.75, 0.9][k];
        const y = u < 0.4545 ? -30 * u / 0.4545 : -30 - 4 * (u - 0.4545) / 0.5455, o = u < 0.4545 ? u / 0.4545 : 1 - (u - 0.4545) / 0.5455, sc = u < 0.4545 ? 0.9 + 0.1 * u / 0.4545 : 1;
        co.style.opacity = o; co.style.transform = `translateY(${y}%) scale(${sc})`; } }), picks, cap.rest);
    info.coins = await page.evaluate(p => p.map(n => !!document.querySelector(`#board .cell[data-n="${n}"] .coins`)), picks);
    await sleep(300); await page.screenshot({ path: join(out, `${name}-sfoam-coins.png`) });
    await page.close();
    info.swapped = [...swapped].sort(); all[name] = info;
    console.log(name, MODE, 'swapped', info.swapped.length, 'lid', JSON.stringify(cap), 'coins', JSON.stringify(info.coins));
  }
} finally { await browser.close(); await rm(profile, { recursive: true, force: true }); }
await writeFile(join(out, 's13.json'), JSON.stringify(all, null, 1));
