// S11 harbour · A2 layout measurement of the REAL game (this folder = byte copy of the M3g tree, BASE-HASHES.txt).
// Usage (from preview-s11-harbour/):  node _s11/measure-layout.mjs [layout ...]      layouts: d1920 d1440 pixel7 iphone14pro
// Needs `node serve.mjs 5341` running in this folder (or env KENO_S11_PORT). Read-only on the game: it drives the DEV hooks
// the M3g build already has (window.__kenoDev.layout/heroBox/placeBoat/showChest, the programmatic click path, ?serverSeeds)
// and pauses/scrubs the page's own Web Animations to sample every pose. Writes layout/<layout>.json here; per-frame masks and
// scratch go to ARCHIVE (outside OneDrive).
import { createRequire } from 'node:module';
import { mkdtemp, rm, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = dirname(dirname(fileURLToPath(import.meta.url)));
const puppeteer = createRequire(join(HERE, '..', '..', 'package.json'))('puppeteer-core');
const ARCHIVE = 'C:/Users/Erstr/swoobz-archive/keno-s11-art/measure';
const PORT = +(process.env.KENO_S11_PORT || 5341);
const QS = process.env.KENO_S11_QS || '';
const TAG = process.env.KENO_S11_TAG || '';          // output suffix: layout/<name><TAG>.json, ARCHIVE/<name><TAG>/ (empty = the M3g measurement of record)
const SEED_HIT = '8669e90226c24f161a939dae8470861a222eddb835b2fc34215ba26011b91249';   // harness SEEDS.lastHit: picks 2 7 13 19 26 31 38 → hits 7 26 38
const PICKS = [2, 7, 13, 19, 26, 31, 38];
const VIEWS = {
  d1920: { width: 1920, height: 1080, deviceScaleFactor: 1 },
  d1440: { width: 1440, height: 900, deviceScaleFactor: 1 },
  pixel7: { width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true },
  iphone14pro: { width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
const url = () => `http://localhost:${PORT}/index.html?serverSeeds=${SEED_HIT}&clientSeed=int-c1${QS}`;

async function load(page) {
  await page.goto(url(), { waitUntil: 'networkidle0' });
  await page.waitForFunction(() => document.documentElement.dataset.roundState === 'idle' && /^(spine|procedural|procedural-fallback)$/.test(document.documentElement.dataset.rig || '') && window.__kenoDev, { timeout: 30000 });
  await page.evaluate(() => document.fonts.ready);
  await sleep(900);
}
// the object-only render: backdrop -> flat magenta, every non-board layer hidden (a measurement view, never shipped)
const ISOLATE = `html.gfx .ground, .ground { background: #ff00ff !important; } .ground > *, .ambient, .fx-layer, .waterlight, #marquee, .bottom-zone,
  .ladder, .ladder-hint, .ladder-cap, #sideDrawer, .layout-drawer, .toast, .scrim, canvas, .run-controls { visibility: hidden !important; }
  body, main.cabinet, .stage-wrap, .stage { background: transparent !important; } .cell .lbl { visibility: visible; }`;
async function isolate(page) { await page.addStyleTag({ content: ISOLATE }); await sleep(120); }
// pause every animation and remember its current time, then scrub all of them together (same relative phases = the real pose)
const PAUSE = () => { window.__s11A = document.getAnimations().map(a => { a.pause(); return [a, a.currentTime || 0]; }); return window.__s11A.length; };
const SCRUB = tau => { (window.__s11A || []).forEach(([a, t0]) => { try { a.currentTime = t0 + tau; } catch { /* finished non-fill */ } }); };
// screenshot -> per CSS-px mask of "anything that is not the magenta ground" (max channel distance > 40), plus its bbox rows
async function maskShot(page, vp) {
  const buf = await page.screenshot({ encoding: 'base64', type: 'png', captureBeyondViewport: false });
  return page.evaluate(async (b64, W, H) => {
    const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode();
    const cv = new OffscreenCanvas(im.width, im.height), x = cv.getContext('2d'); x.drawImage(im, 0, 0);
    const d = x.getImageData(0, 0, im.width, im.height).data, k = im.width / W, m = new Uint8Array(W * H);
    for (let py = 0; py < im.height; py++) for (let px = 0; px < im.width; px++) {
      const i = (py * im.width + px) * 4, dist = Math.max(Math.abs(d[i] - 255), d[i + 1], Math.abs(d[i + 2] - 255));
      if (dist > 40) m[Math.min(H - 1, Math.floor(py / k)) * W + Math.min(W - 1, Math.floor(px / k))] = 1;
    }
    let s = ''; for (let i = 0; i < m.length; i++) s += m[i] ? '1' : '0';
    return s;
  }, buf, vp.width, vp.height);
}
const orMask = (a, b) => { if (!a) return b; let o = ''; for (let i = 0; i < a.length; i++) o += (a[i] === '1' || b[i] === '1') ? '1' : '0'; return o; };

async function domRead(page) {
  return page.evaluate(() => {
    const R = e => { if (!e) return null; const r = e.getBoundingClientRect(); return [+r.left.toFixed(2), +r.top.toFixed(2), +r.right.toFixed(2), +r.bottom.toFixed(2)]; };
    const vis = e => e && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden' && e.getBoundingClientRect().width > 0;
    const q = s => document.querySelector(s), L = window.__kenoDev.layout(), hb = window.__kenoDev.heroBox();
    const s = L.zoom, ox = hb.left - 1200 * s, oy = hb.top - 190 * s;     // board-fx HERO X0/Y0 = 1200/190 backdrop px
    const cells = [...document.querySelectorAll('#board .cell')].map(c => ({ n: +c.dataset.n, i: +c.dataset.index, raft: c.dataset.raft, rect: R(c), num: R(c.querySelector('.num')) }));
    const ui = {};
    for (const [k, sel] of Object.entries({ marquee: '#marquee', title: '#marquee .title', status: '#status', roundNo: '#roundNo', bottomZone: '.bottom-zone', actionPlaque: '.action-plaque', controls: '.controls', play: '#play', quick: '#quick', clear: '#clear', money: '.money', runControls: '.run-controls', turbo: '#turbo', auto: '#auto', ladder: '#ladder', ladderHint: '#ladderHint', ladderCap: '#ladderCap', stageWrap: '.stage-wrap', board: '#board', drawer: '#sideDrawer', drawerTab: '#layoutDrawerToggle', drawerBody: '#layoutDrawerBody', drawerUtilities: '.drawer-utilities' })) {
      const e = q(sel); if (e) ui[k] = { rect: R(e), visible: vis(e), position: getComputedStyle(e).position };
    }
    ui.drawerButtons = [...document.querySelectorAll('.drawer-utilities > *')].map(b => ({ id: b.id, rect: R(b), visible: vis(b) }));
    const canvases = [...document.querySelectorAll('canvas')].map(c => ({ cls: c.className, id: c.id, rect: R(c), visible: vis(c), parent: c.parentElement?.className || '' }));
    const ground = R(q('.ground')), gcs = getComputedStyle(q('.ground'));
    return { layout: L, heroBox: hb, backdropXf: { s, ox: +ox.toFixed(2), oy: +oy.toFixed(2), W: 2752, H: 1536, groundRect: ground, bgImage: gcs.backgroundImage.slice(0, 120), bgSize: gcs.backgroundSize, bgPos: gcs.backgroundPosition },
      cells, ui, canvases, rig: document.documentElement.dataset.rig, phone: matchMedia('(max-width: 1023px) and (orientation: portrait)').matches, dpr: devicePixelRatio, vw: innerWidth, vh: innerHeight };
  });
}
async function drawerOpen(page) {
  return page.evaluate(async () => {
    const t = document.querySelector('#layoutDrawerToggle'); if (!t || getComputedStyle(t).display === 'none') return null;
    t.click(); await new Promise(r => setTimeout(r, 700));
    const R = e => { const r = e.getBoundingClientRect(); return [+r.left.toFixed(2), +r.top.toFixed(2), +r.right.toFixed(2), +r.bottom.toFixed(2)]; };
    const out = { expanded: t.getAttribute('aria-expanded'), drawer: R(document.querySelector('#sideDrawer')), body: R(document.querySelector('#layoutDrawerBody')), tab: R(t),
      buttons: [...document.querySelectorAll('.drawer-utilities > *')].map(b => ({ id: b.id, rect: R(b) })) };
    t.click(); await new Promise(r => setTimeout(r, 700));
    return out;
  });
}
function colTops(mask, W, H, x0, x1) {    // topmost mask row inside [x0,x1)
  for (let y = 0; y < H; y++) for (let x = Math.max(0, Math.floor(x0)); x < Math.min(W, Math.ceil(x1)); x++) if (mask[y * W + x] === '1') return y;
  return null;
}
function bboxOf(mask, W, H, r) {           // bbox of mask pixels inside rect r (css px)
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let y = Math.max(0, Math.floor(r[1])); y < Math.min(H, Math.ceil(r[3])); y++) for (let x = Math.max(0, Math.floor(r[0])); x < Math.min(W, Math.ceil(r[2])); x++)
    if (mask[y * W + x] === '1') { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : [x0, y0, x1 + 1, y1 + 1];
}

async function measure(name) {
  const vp = VIEWS[name], W = vp.width, H = vp.height, dir = join(ARCHIVE, name + TAG); await mkdir(dir, { recursive: true });
  const profile = await mkdtemp(join(tmpdir(), 'keno-s11-meas-'));
  const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: profile, args: ['--no-sandbox', '--hide-scrollbars'] });
  const out = { layout: name, viewport: vp, measuredAt: new Date().toISOString(), url: url(), method: {} };
  try {
    const page = await browser.newPage(); await page.setViewport(vp);
    // ---- 1. DOM + layout + UI (idle, closed drawer), then the open drawer ----
    await load(page);
    Object.assign(out, await domRead(page));
    out.drawerOpenState = await drawerOpen(page);
    await page.screenshot({ path: join(dir, 'idle.png') });
    // ---- 2. rafts idle: 6 poses over one 7 s raft period ----
    await isolate(page); await page.evaluate(PAUSE);
    let rafts = null; for (const tau of [0, 1167, 2333, 3500, 4667, 5833]) { await page.evaluate(SCRUB, tau); await sleep(60); rafts = orMask(rafts, await maskShot(page, vp)); }
    // ---- 3. pick beat (the tallest boat pose: the drop starts 0.28 S above rest): top row + next cells up to 10 picks, all
    //         started in ONE task through the programmatic click path, then paused and scrubbed 0..600 ms in 15 ms steps ----
    await load(page); await isolate(page);
    const cols = out.phone ? 5 : 8, pickSet = [...Array(cols).keys()].concat(out.phone ? [35, 36, 37, 38, 39] : [38, 39]).slice(0, 10);
    out.method.pickBeatCells = pickSet.map(i => i + 1);
    const nAnim = await page.evaluate((set) => { set.forEach(i => document.querySelector(`#board .cell[data-index="${i}"]`).click()); window.__s11A = document.getAnimations().map(a => { a.pause(); return [a, a.currentTime || 0]; }); return window.__s11A.length; }, pickSet);
    out.method.pickBeatAnimations = nAnim;
    let pickM = null, pickTopByTau = [];
    for (let tau = 0; tau <= 600; tau += 15) { await page.evaluate(SCRUB, tau); await sleep(30); const m = await maskShot(page, vp); pickM = orMask(pickM, m); pickTopByTau.push([tau, colTops(m, W, H, 0, W)]); }
    // ---- 4. all 40 boats idle (placeBoat, the DEV rest path), one full 3.4 s boat period in 20 steps ----
    await load(page); await isolate(page);
    await page.evaluate(() => { for (let i = 0; i < 40; i++) window.__kenoDev.placeBoat(i); });
    await sleep(700); await page.evaluate(PAUSE);
    let boats = null; for (let tau = 0; tau < 3400; tau += 170) { await page.evaluate(SCRUB, tau); await sleep(30); boats = orMask(boats, await maskShot(page, vp)); }
    // ---- 5. all 40 chests open at rest (the lid table's rest frame) ----
    await load(page); await isolate(page);
    await page.evaluate(() => { for (let i = 0; i < 40; i++) window.__kenoDev.showChest(i, true); });
    await sleep(500); await page.evaluate(PAUSE);
    let chests = null; for (const tau of [0, 400, 800]) { await page.evaluate(SCRUB, tau); await sleep(40); chests = orMask(chests, await maskShot(page, vp)); }
    // ---- 6. a live hit round (seed lastHit, picks 3 8 14 20 27 32 39 → hits 8 27 39): the moment the first TEMPORARY coin spray
    //         animation runs, every animation is paused; then all are scrubbed together 0..600 ms (30 ms) on the isolated render
    //         = the opened chest WITH lid, glow and coins at every pose of the ceremony ----
    await load(page); await isolate(page);
    const live = await page.evaluate(async (picks) => {
      picks.forEach(i => document.querySelector(`#board .cell[data-index="${i}"]`).click());
      await new Promise(r => setTimeout(r, 700));
      document.querySelector('#play').click();
      const t0 = performance.now();
      return await new Promise(res => {
        const tick = () => {
          const coin = [...document.querySelectorAll('#board .coins')].find(e => e.getAnimations().some(a => a.playState === 'running' && (a.currentTime || 0) >= 0));
          if (coin) { window.__s11A = document.getAnimations().map(a => { a.pause(); return [a, a.currentTime || 0]; });
            res({ pausedAfterMs: Math.round(performance.now() - t0), hitCells: [...document.querySelectorAll('#board .cell.hit')].map(c => +c.dataset.n), cellRects: Object.fromEntries([...document.querySelectorAll('#board .cell.hit')].map(c => { const r = c.getBoundingClientRect(); return [c.dataset.n, [r.left, r.top, r.right, r.bottom]]; })) }); return; }
          if (performance.now() - t0 > 30000) { res({ error: 'no coin animation within 30 s' }); return; }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
    }, PICKS);
    let cer = null;
    if (!live.error) await page.addStyleTag({ content: '#board .cell:not(.hit) { visibility: hidden !important; }' });
    if (!live.error) for (let tau = 0; tau <= 900; tau += 30) { await page.evaluate(SCRUB, tau); await sleep(30); cer = orMask(cer, await maskShot(page, vp)); }
    if (cer) {
      await writeFile(join(dir, 'mask_ceremony.txt'), cer);
      live.perHitCell = Object.fromEntries(Object.entries(live.cellRects).map(([n, r]) => { const b = bboxOf(cer, W, H, [r[0] - 0.4 * (r[2] - r[0]), r[1] - 1.1 * (r[3] - r[1]), r[2] + 0.4 * (r[2] - r[0]), r[1] + 0.2 * (r[3] - r[1])]);
        return [n, { cellRect: r, extentAboveCellTopBox: b, topAboveCellTopPx: b ? +(r[1] - b[1]).toFixed(1) : null }]; }));
    }
    out.liveCeremony = live;
    // ---- summaries ----
    const all = orMask(orMask(orMask(rafts, pickM), boats), chests);
    await writeFile(join(dir, 'mask_union.txt'), all); await writeFile(join(dir, 'mask_rafts.txt'), rafts); await writeFile(join(dir, 'mask_pick.txt'), pickM);
    await writeFile(join(dir, 'mask_boats.txt'), boats); await writeFile(join(dir, 'mask_chests.txt'), chests);
    const perCell = out.cells.map(c => {
      const r = c.rect, pad = [r[0] - 0.35 * (r[2] - r[0]), r[1] - 1.2 * (r[3] - r[1]), r[2] + 0.35 * (r[2] - r[0]), r[3] + 0.5 * (r[3] - r[1])];
      // attribute by column band only for the TOP row (nothing above it); other rows are reported for their own column band below the row above
      return { n: c.n, rect: r, raftBox: bboxOf(rafts, W, H, [r[0] - 20, r[1] - 60, r[2] + 20, r[3] + 30]) };
    });
    const top = out.cells.filter(c => c.i < cols);
    out.topRow = top.map(c => {
      const r = c.rect, band = [r[0] - 6, 0, r[2] + 6, r[3]];
      return { n: c.n, cellRect: r, top_rafts: colTops(rafts, W, H, band[0], band[2]), top_pickBeat: colTops(pickM, W, H, band[0], band[2]), top_boatsIdle: colTops(boats, W, H, band[0], band[2]), top_chestOpen: colTops(chests, W, H, band[0], band[2]) };
    });
    out.objectEnvelope = { union: bboxOf(all, W, H, [0, 0, W, H]), rafts: bboxOf(rafts, W, H, [0, 0, W, H]), pickBeat: bboxOf(pickM, W, H, [0, 0, W, H]), boatsIdle: bboxOf(boats, W, H, [0, 0, W, H]), chestsOpen: bboxOf(chests, W, H, [0, 0, W, H]) };
    out.pickBeatTopByTau = pickTopByTau;
    out.method.notes = [
      'object masks: backdrop replaced by flat #ff00ff and every non-board layer hidden (measurement CSS, never shipped); a CSS px counts when any device pixel in it differs from magenta by > 40 in a channel (shadows, foam and glow count: conservative).',
      'poses: document.getAnimations() paused and scrubbed together (relative phases kept): rafts 6 poses / 7 s, pick beat 0..600 ms / 15 ms (programmatic click, all cells in one task), 40 boats idle 20 poses / 3.4 s, 40 chests open at rest 3 poses.',
      'coins: the TEMPORARY coin spray only exists in a live ceremony; liveCeremony = isolated render of a real hit round, paused when the first coin animation runs and scrubbed 0..900 ms; perHitCell = mask top inside a band from 1.1 cell heights above the cell top down to 0.2 cell heights into it, with every non-hit cell hidden during the scrub.',
      'backdropXf: s = layout().zoom, ox/oy from heroBox() (HERO X0 1200 / Y0 190 backdrop px); desktop draws `center / cover` on the -8 px ground.',
    ];
    out.perCellRaftBox = perCell;
  } finally { await browser.close(); await rm(profile, { recursive: true, force: true }); }
  await mkdir(join(HERE, 'layout'), { recursive: true });
  await writeFile(join(HERE, 'layout', name + TAG + '.json'), JSON.stringify(out, null, 1));
  console.log(name, 'done: board', out.ui.board.rect, 'env', out.objectEnvelope.union, 'S', out.layout.S.toFixed(2));
}
for (const n of (process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(VIEWS))) await measure(n);
