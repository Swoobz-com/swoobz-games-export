// S10 M2 · V45 + V54 (HIT-RULES-D14 S8 rev 2 V45, rev 3 V54) on the REAL game, ported from _s9-legibility-check.mjs (which stays
// the preview's instrument). Headless Chrome, DPR 2. The board states come from the DEV-only inspector (window.__kenoDev.placeBoat /
// showChest: a tile's boat or chest at rest, no draw), never from a preview global.
//  V45 · numeral contrast: per tile, the median relative luminance of the numeral FILL (glyph + stroke, found by repainting the
//        fill magenta, eroded 1 device px) vs the median of the pixels 1.5-3.5 CSS px beside it. PASS = worst tile >= 4.5:1.
//  V54 · labels uncovered: worst-case boards (boats in alternate rows x2, boats everywhere, chests with the lid at the cap's rest
//        frame in alternate rows x2 and everywhere), boats sampled at 8 phases of their bob. 0 boat/rig/chest pixels (alpha >= 0.1)
//        of another row inside any numeral ink box or badge box, both + 2 CSS px.
// Must-fail controls (phone 360): V54 counting the SAME row parity (a tile's own boat under its own badge) -> > 0 -> FAIL; V45 with
// the numeral fill + stroke repainted to a raft brown (#8a5a34, no shadow, no halo) -> < 4.5:1 -> FAIL.
// Layouts: desktop 1440 x 900, phones 360 / 393 / 412, board 40 (no 24 board and no SCHAAL toggle in the game). Static: no CPU gate.
// Run from swoob-keno/:  node _s10-game-legibility-check.mjs
import * as H from './_s10-game-harness.mjs';
const SAMPLES = 8, PERIOD = 3400, server = await H.ensureServer();
const { browser, close } = await H.launch('leg');
const PH = { deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const LAYOUTS = [['desktop 1440x900', { width: 1440, height: 900, deviceScaleFactor: 2 }], ['phone 360', { width: 360, height: 780, ...PH }], ['phone 393', { width: 393, height: 852, ...PH }], ['phone 412', { width: 412, height: 915, ...PH }]];
let fails = 0; const out = [];
const HELPERS = () => {
  window.__dec = async b64 => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); return { w: im.width, h: im.height, d: x.getImageData(0, 0, im.width, im.height).data }; };
  window.__Y = (d, i) => { const L = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * L(d[i]) + 0.7152 * L(d[i + 1]) + 0.0722 * L(d[i + 2]); };
  window.__iso = css => { let s = document.getElementById('iso'); if (!s) { s = document.createElement('style'); s.id = 'iso'; document.head.appendChild(s); } s.textContent = css; };
};
const shot = page => page.screenshot({ encoding: 'base64', omitBackground: true });
async function isoShot(page, sel, extra = '') {
  await page.evaluate((sel, extra) => window.__iso('html,body{background:transparent!important} body *{visibility:hidden!important} ' + sel + '{visibility:visible!important} ' + extra), sel, extra);
  const b = await shot(page); await page.evaluate(() => window.__iso('')); return b;
}
async function layout(name, vp, { control = false, dimCss = null } = {}) {
  const { page, pageErrors: errs } = await H.openGame(browser, { url: H.gameUrl(H.SEEDS.lastHit), vp }); await new Promise(r => setTimeout(r, 1400)); await page.evaluate(HELPERS);
  if (dimCss) await page.addStyleTag({ content: dimCss });
  // ---- scale + V45 (rest pose) ----
  await page.evaluate(() => document.getAnimations().forEach(a => a.cancel()));
  const s1 = await shot(page);
  await page.evaluate(() => window.__iso('#board .num{color:#ff00ff!important;-webkit-text-stroke-color:#ff00ff!important}'));
  const s2 = await shot(page); await page.evaluate(() => window.__iso(''));
  const v45 = await page.evaluate(async (s1, s2) => {
    const A = await window.__dec(s1), B = await window.__dec(s2), k = A.w / innerWidth, res = [], inks = [];
    const tfs = parseFloat(document.getElementById('board').style.getPropertyValue('--tfs'));
    document.querySelectorAll('#board .cell').forEach(c => {
      const r = c.querySelector('.num').getBoundingClientRect();
      const x0 = Math.max(0, Math.floor((r.left - 6) * k)), y0 = Math.max(0, Math.floor((r.top - 6) * k)), x1 = Math.min(A.w, Math.ceil((r.right + 6) * k)), y1 = Math.min(A.h, Math.ceil((r.bottom + 6) * k));
      const W = x1 - x0, H = y1 - y0, m = new Uint8Array(W * H); let top = 1e9, bot = -1;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = ((y0 + y) * A.w + x0 + x) * 4; if (B.d[i] > 180 && B.d[i + 1] < 90 && B.d[i + 2] > 180) { m[y * W + x] = 1; top = Math.min(top, y); bot = Math.max(bot, y); } }
      inks.push((bot - top + 1) / k);
      const dist = new Float32Array(W * H).fill(1e9);                     // chamfer distance to the fill mask (device px)
      for (let i = 0; i < W * H; i++) if (m[i]) dist[i] = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (x) dist[i] = Math.min(dist[i], dist[i - 1] + 1); if (y) dist[i] = Math.min(dist[i], dist[i - W] + 1); if (x && y) dist[i] = Math.min(dist[i], dist[i - W - 1] + 1.414); if (y && x < W - 1) dist[i] = Math.min(dist[i], dist[i - W + 1] + 1.414); }
      for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x; if (x < W - 1) dist[i] = Math.min(dist[i], dist[i + 1] + 1); if (y < H - 1) dist[i] = Math.min(dist[i], dist[i + W] + 1); if (x < W - 1 && y < H - 1) dist[i] = Math.min(dist[i], dist[i + W + 1] + 1.414); if (y < H - 1 && x) dist[i] = Math.min(dist[i], dist[i + W - 1] + 1.414); }
      const fill = [], ring = [];
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const j = y * W + x, i = ((y0 + y) * A.w + x0 + x) * 4;
        if (m[j] && m[j - 1] && m[j + 1] && m[j - W] && m[j + W]) fill.push(window.__Y(A.d, i));
        else if (!m[j] && dist[j] >= 1.5 * k && dist[j] <= 3.5 * k) ring.push(window.__Y(A.d, i)); }
      const med = a => { a.sort((p, q) => p - q); return a[a.length >> 1]; };
      if (fill.length && ring.length) { const f = med(fill), g = med(ring); res.push({ n: +c.dataset.n, cr: (Math.max(f, g) + 0.05) / (Math.min(f, g) + 0.05) }); }
    });
    res.sort((a, b) => a.cr - b.cr); const med = res[res.length >> 1].cr; inks.sort((a, b) => a - b);
    return { tfs, fontPx: +(176 * tfs).toFixed(2), inkH: +inks[inks.length >> 1].toFixed(2), n: res.length, worst: res[0], median: med };
  }, s1, s2);
  // ---- V54 ----
  const configs = ['boats rows 1,3,5', 'boats rows 2,4', 'boats everywhere', 'chests rows 1,3,5', 'chests rows 2,4', 'chests everywhere'];
  const v54 = [];
  for (const cfg of configs) {
    await page.reload({ waitUntil: 'load' }); await page.waitForFunction(() => document.documentElement.dataset.roundState === 'idle' && window.__kenoDev); await new Promise(r => setTimeout(r, 1800)); await page.evaluate(HELPERS);
    if (dimCss) await page.addStyleTag({ content: dimCss });
    await page.evaluate(cfg => {
      const cols = getComputedStyle(document.getElementById('board')).gridTemplateColumns.split(' ').length;
      document.querySelectorAll('#board .cell').forEach(c => { const row = Math.floor((+c.dataset.n - 1) / cols);
        const on = cfg.includes('everywhere') || (cfg.includes('1,3,5') ? row % 2 === 0 : row % 2 === 1);
        if (!on) return; window.__kenoDev.placeBoat(+c.dataset.index); if (cfg.startsWith('chests')) window.__kenoDev.showChest(+c.dataset.index, true); });
      document.documentElement.dataset.cols = cols;
    }, cfg);
    await new Promise(r => setTimeout(r, 1200));
    await page.evaluate(() => { window.__an = document.getAnimations(); window.__an.forEach(a => a.pause()); window.__base = window.__an.map(a => a.currentTime); });
    let worst = 0, where = null;
    const n = cfg.startsWith('chests') ? 1 : SAMPLES;
    for (let s = 0; s < n; s++) {
      await page.evaluate(dt => window.__an.forEach((a, i) => { a.currentTime = (window.__base[i] || 0) + dt; }), s * PERIOD / SAMPLES);
      const lab = await isoShot(page, '#board .cell .num, #board .cell .badge', '#board .num{text-shadow:none!important}');
      await page.evaluate(() => { const cols = +document.documentElement.dataset.cols; document.querySelectorAll('#board .cell').forEach(c => { const row = Math.floor((+c.dataset.n - 1) / cols); c.classList.toggle('row-even', row % 2 === 0); c.classList.toggle('row-odd', row % 2 === 1); }); });
      const ev = await isoShot(page, '#board .cell.row-even .bB, #board .cell.row-even .bB *, #board .cell.row-even .chB, #board .cell.row-even .chB *');
      const od = await isoShot(page, '#board .cell.row-odd .bB, #board .cell.row-odd .bB *, #board .cell.row-odd .chB, #board .cell.row-odd .chB *');
      const r = await page.evaluate(async (lab, ev, od, CONTROL) => {
        const L = await window.__dec(lab), E = await window.__dec(ev), O = await window.__dec(od), k = L.w / innerWidth, cols = +document.documentElement.dataset.cols;
        let worst = 0, where = null;
        document.querySelectorAll('#board .cell').forEach(c => {
          const row = Math.floor((+c.dataset.n - 1) / cols), obj = (row % 2 === 0) !== CONTROL ? O : E;   // objects of the OTHER row parity
          const boxes = [];
          const num = c.querySelector('.num'), nr = num.getBoundingClientRect();
          if (+getComputedStyle(num).opacity > 0.01) {                      // numeral ink box = the alpha bbox of the fill inside the numeral's rect
            let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
            for (let y = Math.max(0, Math.floor(nr.top * k)); y < Math.min(L.h, Math.ceil(nr.bottom * k)); y++) for (let x = Math.max(0, Math.floor(nr.left * k)); x < Math.min(L.w, Math.ceil(nr.right * k)); x++)
              if (L.d[(y * L.w + x) * 4 + 3] >= 26) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
            if (x1 >= 0) boxes.push({ what: 'numeral', b: [x0 / k, y0 / k, (x1 + 1) / k, (y1 + 1) / k] });
          }
          const bd = c.querySelector('.badge'); if (+getComputedStyle(bd).opacity > 0.01) { const b = bd.getBoundingClientRect(); boxes.push({ what: 'badge', b: [b.left, b.top, b.right, b.bottom] }); }
          boxes.forEach(bx => { let cnt = 0; const b = bx.b;
            for (let y = Math.max(0, Math.floor((b[1] - 2) * k)); y < Math.min(obj.h, Math.ceil((b[3] + 2) * k)); y++) for (let x = Math.max(0, Math.floor((b[0] - 2) * k)); x < Math.min(obj.w, Math.ceil((b[2] + 2) * k)); x++)
              if (obj.d[(y * obj.w + x) * 4 + 3] >= 26) cnt++;
            if (cnt > worst) { worst = cnt; where = bx.what + '#' + c.dataset.n; } });
        });
        return { worst, where };
      }, lab, ev, od, control);
      if (r.worst > worst) { worst = r.worst; where = r.where + ' @phase ' + s; }
    }
    v54.push({ cfg, worst, where });
  }
  await page.close();
  return { v45, v54, errs };
}
const R = H.reporter();
try {
  for (const [name, vp] of LAYOUTS) {
    const r = await layout(name, vp);
    const ok45 = r.v45.worst.cr >= 4.5, px54 = r.v54.reduce((a, c) => a + c.worst, 0);
    R.info(`${name.padEnd(17)} numeral --tfs ${r.v45.tfs.toFixed(5)} font ${r.v45.fontPx} px ink ${r.v45.inkH} px`);
    R.verdict(ok45 && !r.errs.length, `V45 ${name} numeral contrast`, `worst ${r.v45.worst.cr.toFixed(2)}:1 (#${r.v45.worst.n}) median ${r.v45.median.toFixed(2)} (${r.v45.n} tiles)${r.errs.length ? ' errs ' + r.errs : ''}`);
    R.verdict(px54 === 0, `V54 ${name} labels uncovered (6 worst-case boards, 8 bob phases)`, `${px54} px` + (px54 ? ' ' + JSON.stringify(r.v54.filter(c => c.worst)) : ''));
  }
  const c54 = await layout('phone 360 [control]', LAYOUTS[1][1], { control: true }), cpx = c54.v54.reduce((a, c) => a + c.worst, 0);
  R.verdict(cpx === 0, "V54 control phone 360: SAME row parity counted (a tile's own boat under its own badge) (must FAIL)", `${cpx} px`, true);
  const c45 = await layout('phone 360 [dim]', LAYOUTS[1][1], { dimCss: '#board .num{color:#8a5a34!important;-webkit-text-stroke-color:#8a5a34!important;text-shadow:none!important}' });
  R.verdict(c45.v45.worst.cr >= 4.5, 'V45 control phone 360: numeral fill + stroke repainted raft brown, no halo (must FAIL)', `worst ${c45.v45.worst.cr.toFixed(2)}:1`, true);
  // ---- S10 M3f (simulated phone test) · READABLE TEXT on phones: no visible element with its own text under 11 CSS px (idle with picks,
  // the drawer open, the win plate shown), and the plate's text never clipped (scroll size <= client size). Control: the M3e build.
  const SCAN = () => { const out = [];
    for (const e of document.querySelectorAll('body *')) {
      const own = [...e.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim()).map(n => n.textContent.trim()).join(' '); if (!own) continue;
      const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
      let p = e, hidden = false; while (p) { const c = getComputedStyle(p); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity === 0) { hidden = true; break; } p = p.parentElement; } if (hidden) continue;
      const fs = parseFloat(getComputedStyle(e).fontSize); if (fs < 11) out.push(`${e.id ? '#' + e.id : String(e.className || e.tagName).split(' ')[0]} "${own.slice(0, 18)}" ${Math.round(fs * 10) / 10}px`);
    } return out; };
  // S11 T4: `fresh` = the page before any pick, the only state that shows the pay-ladder hint chip (the old scan began after the picks,
  // so the 10 px chip was never seen); phone 360 added (the narrowest phone, where the chip wraps)
  const small = async url => { const out = [];
    for (const vp of ['pixel7', 'phone393', 'phone360']) { const { page } = await H.openGame(browser, { url, vp: H.VIEWS[vp] });
      const fresh = await page.evaluate(SCAN);
      for (const n of H.PICKS) { await page.tap(`#board .cell[data-index="${n}"]`); await H.sleep(120); }
      const idle = await page.evaluate(SCAN);
      await page.tap('#layoutDrawerToggle'); await H.sleep(700); const drawer = await page.evaluate(SCAN); await page.tap('#layoutDrawerToggle'); await H.sleep(700);
      await page.tap('#play'); await page.waitForFunction(() => document.querySelector('#plate.show'), { timeout: 60000 }); await H.sleep(700);
      const plate = await page.evaluate(SCAN), clip = await page.evaluate(() => [...document.querySelectorAll('#plate, #plate .big, #plate .sub')].filter(e => { const c = getComputedStyle(e); return (c.overflowX !== 'visible' && e.scrollWidth > e.clientWidth + 1) || (c.overflowY !== 'visible' && e.scrollHeight > e.clientHeight + 1) || (c.textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1); }).map(e => e.id || e.className));
      out.push({ vp, small: [...new Set([...fresh, ...idle, ...drawer, ...plate])], clip }); await page.close(); }
    return out; };
  { const a = await small(H.gameUrl(H.SEEDS.lastHit));
    R.verdict(a.every(x => !x.small.length && !x.clip.length), 'READABLE phones: no visible text under 11 CSS px (before any pick = hint chip shown, idle with picks, drawer open, win plate) and no clipped plate text',
      a.map(x => `${x.vp}: under 11 px ${x.small.length ? x.small.join(', ') : 'none'} · clipped ${x.clip.length ? x.clip.join(', ') : 'none'}`).join(' · '));
    await H.ensureSnapServer();
    const k = await small(H.snapUrl('s10-m3e-snapshot', `?serverSeeds=${H.SEEDS.lastHit}&clientSeed=int-c1`));
    R.verdict(k.every(x => !x.small.length && !x.clip.length), '[control] READABLE phones on the M3e build (8-10 px labels, clipped plate) (must FAIL)', k.map(x => `${x.vp}: ${x.small.length} small, clipped ${x.clip.length}`).join(' · '), true);
    // S11 T4 control: the M3g build of record, whose ONLY text under 11 px was the 10 px hint chip
    const g = await small(H.snapUrl('s10-m3g-snapshot', `?serverSeeds=${H.SEEDS.lastHit}&clientSeed=int-c1`));
    R.verdict(g.every(x => !x.small.length && !x.clip.length), '[control] READABLE phones on the M3g build (the 10 px hint chip, seen before any pick) (must FAIL)', g.map(x => `${x.vp}: under 11 px ${x.small.length ? x.small.join(', ') : 'none'}`).join(' · '), true);
    // S11 T4: the 11 px chip does not move the phone layout: before any pick, the board, the hint, the ladder cap and the action plaque
    // keep the M3g rects (within 1 px) on phones 360 / 393 / 412
    const RECTS = () => Object.fromEntries(['#board', '#ladderHint', '#ladderCap', '.action-plaque', '#play'].map(s => { const e = document.querySelector(s), r = e ? e.getBoundingClientRect() : null; return [s, r ? [r.left, r.top, r.width, r.height].map(v => Math.round(v * 10) / 10) : null]; }));
    const rows = [];
    for (const vp of ['phone360', 'phone393', 'pixel7']) {
      const rects = [];
      for (const url of [H.gameUrl(H.SEEDS.lastHit), H.snapUrl('s10-m3g-snapshot', `?serverSeeds=${H.SEEDS.lastHit}&clientSeed=int-c1`)]) { const { page } = await H.openGame(browser, { url, vp: H.VIEWS[vp] }); rects.push(await page.evaluate(RECTS)); await page.close(); }
      const diff = Object.keys(rects[0]).filter(s => !rects[0][s] || !rects[1][s] || rects[0][s].some((v, i) => Math.abs(v - rects[1][s][i]) > 1)).map(s => `${s} ${JSON.stringify(rects[1][s])} -> ${JSON.stringify(rects[0][s])}`);
      rows.push({ vp, diff });
    }
    R.verdict(rows.every(x => !x.diff.length), 'T4 phones: the 11 px hint chip keeps the M3g phone layout (board, hint, ladder cap, plaque, PLAY within 1 px, before any pick)', rows.map(x => `${x.vp}: ${x.diff.length ? x.diff.join(' · ') : 'same'}`).join(' · ')); }
} catch (err) { R.fault('crash', String(err && err.stack || err).split('\n').slice(0, 3).join(' | ')); }
finally { await close(); H.stopServer(); H.stopSnapServer(); }
R.skip('V45 / V54 desktop board 24 and scale 1.00', 'the game has one board (40) and one scale');
R.out.forEach(l => console.log(l));
console.log(`server: ${server} · static layout (no timing, no CPU gate)`);
console.log(R.notRun.length ? 'NOT RUN / NIET UITGEVOERD (never counted as PASS): ' + R.notRun.join(' · ') : 'NOT RUN / NIET UITGEVOERD: none');
console.log(R.fails ? `RESULT FAIL (${R.fails} bad lines${R.faults ? `, of which ${R.faults} INSTRUMENT FAULT(s)` : ''})` : 'RESULT PASS (every line passes, every must-fail control fails)');
process.exit(R.fails ? 1 : 0);
