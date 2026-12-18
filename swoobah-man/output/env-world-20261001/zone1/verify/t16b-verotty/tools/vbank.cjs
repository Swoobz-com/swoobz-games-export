/* t16 verotty: bank cobble bodies (flow on vs off, innerAlpha), must-fail control, and lane pixels across env times. */
const L = require('./vlib.cjs'); const path = require('path');
const TIMES = [3000, 6000, 9000, 12000, 15000, 18000];
(async () => {
  const browser = await L.launch(); const out = {};
  try {
    for (const vp of ['desktop', 'phone']) {
      const o = await L.openPage(browser, vp, '?env=new'); const page = o.page; await L.install(page); await L.freezePlay(page, vp);
      const r = await page.evaluate(async (TIMES) => {
        const E = window.SwoobahEnvWorld, B = window.SwoobahBoardXL, V = window.__vt, c = document.getElementById('screen'), W = c.width, H = c.height, v = B.view;
        const man = await (await fetch('assets/env-world/zone1/manifest.json')).json(); let fx = []; (man.masks || []).forEach((m) => { if (m.flowExclude) fx = fx.concat(m.flowExclude); });
        const body = new Set(), bodyPlate = [];
        for (const f of fx) { const bm = await createImageBitmap(await (await fetch('assets/env-world/zone1/' + f.file)).blob()); const cv = document.createElement('canvas'); cv.width = bm.width; cv.height = bm.height; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(bm, 0, 0); const d = g.getImageData(0, 0, bm.width, bm.height).data;
          for (let y = 0; y < bm.height; y++) for (let x = 0; x < bm.width; x++) if (d[(y * bm.width + x) * 4 + 3] >= 250) { const px = f.x + x, py = f.y + y; bodyPlate.push([px, py]); const cx = Math.floor(v.x + (px + 0.5) * v.scale), cy = Math.floor(v.y + (py + 0.5) * v.scale); if (cx >= 0 && cy >= 0 && cx < W && cy < H) body.add(cy * W + cx); } }
        const pools = E.census().pools; let ia = { checked: 0, nonzero: 0, inside: 0 };
        for (let i = 0; i < bodyPlate.length; i += 3) for (const id of pools) { const a = E.innerAlpha(id, bodyPlate[i][0], bodyPlate[i][1]); if (a >= 0) { ia.inside++; if (a > 0) ia.nonzero++; } ia.checked++; }
        const lanes = new Set(); const cs = B.cellSize ? B.cellSize() : null;
        for (let r0 = 0; r0 < 29; r0++) for (let c0 = 0; c0 < 57; c0++) if (B.laneAt(c0, r0)) { const p = B.cellToScreen(c0, r0); for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const x = Math.round(p[0] !== undefined ? p[0] : p.x) + dx, y = Math.round(p[1] !== undefined ? p[1] : p.y) + dy; if (x >= 0 && y >= 0 && x < W && y < H) lanes.add(y * W + x); } }
        const raf = () => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
        const grab = async (t, flow) => { E.setOpt('flow', flow); window.__envPin(t); await raf(); await raf(); return V.full().slice(); };
        const d3 = (a, b, i) => Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]));
        const bodyRes = [], ctl = [], frames = [];
        for (const t of TIMES) { const on = await grab(t, true), off = await grab(t, false); frames.push(on); let n = 0, mx = 0; for (const p of body) { const d = d3(on, off, p * 4); if (d > 3) n++; mx = Math.max(mx, d); } bodyRes.push({ t, bodyPx: body.size, over3: n, max: mx }); }
        E.setOpt('flow', true);
        const bank = V.rect(V.ROIS.bank); let nb = 0, nbAll = 0; for (let y = bank.y; y < bank.y + bank.h; y++) for (let x = bank.x; x < bank.x + bank.w; x++) { const p = y * W + x; if (body.has(p)) continue; nbAll++; if (d3(frames[0], frames[2], p * 4) > 3) nb++; }
        let bodyAcross = 0; for (const p of body) { let mx = 0; for (let k = 1; k < frames.length; k++) mx = Math.max(mx, d3(frames[0], frames[k], p * 4)); if (mx > 3) bodyAcross++; }
        let ln = 0, lmax = 0, lover2 = 0; const lpts = []; for (const p of lanes) { let mx = 0; for (let k = 1; k < frames.length; k++) mx = Math.max(mx, d3(frames[0], frames[k], p * 4)); ln++; lmax = Math.max(lmax, mx); if (mx > 2) { lover2++; if (lpts.length < 15) lpts.push([Math.round(((p % W) - v.x) / v.scale), Math.round((Math.floor(p / W) - v.y) / v.scale), mx]); } }
        window.__envPin(null);
        return { flowExcludeIds: fx.map((f) => f.id), bodyRes, innerAlpha: ia, mustFailControl_bankNonBody_t3000vs9000: { px: nbAll, over3: nb }, bodyPxChangingAcrossTimes: bodyAcross, lanes: { px: ln, over2: lover2, max: lmax, examplesPlate: lpts } };
      }, TIMES);
      out[vp] = r; out[vp].errs = o.errs; console.log(vp, JSON.stringify(r).slice(0, 900)); await page.close();
    }
  } finally { await browser.close(); }
  L.fs.writeFileSync(path.join(__dirname, '..', 'cap', 'bank-lanes.json'), JSON.stringify(out, null, 1));
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
