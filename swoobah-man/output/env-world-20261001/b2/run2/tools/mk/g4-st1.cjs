/* B2 run 2, ST1 gate (plan 2.5 item 7) + laneAlpha choice + amount vs the baked plume.
 * Per viewport (desktop; phone with the player on lane cell (19,1), away from the plume, so the follow camera shows ST1):
 *  1. lane ink = the lane cells under the plume (centre x in the vent's reach 867..1067, y <= 277), filled quads in canvas px; inner = eroded 2 css px (lane2's method).
 *  2. one STEAM_LIFE loop (0..5600 step 100): steam on vs steam off at the same pin; dL* on lane ink and inner; summed dL* and px > 2 over the plume rect.
 *  3. heaviest puff = the T with the largest summed dL* on lane ink; laneAlpha variants (manifest served with another laneAlpha) re-measured at the 4 heaviest T.
 *  4. baked plume: steam off, patches on vs off over the ST1-wall patch rect (the plate's baked plume that the patch removes).
 *  5. pass log: draws per pass (back/mid/front) with steam on vs off (steam must be counted in back only: under pellets, path lights and the cast).
 * Output ../../g4-st1-<vp>.json */
const L = require('./vlib.cjs'); const fs = require('fs');
const vps = (process.env.VPS || 'desktop,phone').split(','); const ALPHAS = (process.env.ALPHAS || '0.06,0.1,0.15,0.2,0.3,0.45,0.7,1').split(',').map(Number);
const MAN = fs.readFileSync(L.WT + '/assets/env-world/zone2/manifest.json', 'utf8');
const withAlpha = (a) => { const m = JSON.parse(MAN); m.vents[0].laneAlpha = a; return { 'assets/env-world/zone2/manifest.json': { body: JSON.stringify(m), type: 'application/json' } }; };
const PLUME = [867, -51, 1067, 277], WALL = [905, 71, 1009, 266];
const INPAGE = () => {
  const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  window.__Lstar = (d, i) => { const Y = 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]); return Y > 0.008856 ? 116 * Math.cbrt(Y) - 16 : 903.3 * Y; };
  window.__grab = async () => { const u = document.getElementById('screen').toDataURL('image/png'); const im = new Image(); im.src = u; await im.decode(); const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; };
  window.__setup = (PLUME, WALL) => {
    const B = window.SwoobahBoardXL, v = B.view, c = document.getElementById('screen'), W = c.width, H = c.height, dpr = window.devicePixelRatio || 1;
    const m = document.createElement('canvas'); m.width = W; m.height = H; const g = m.getContext('2d'); const e = document.createElement('canvas'); e.width = W; e.height = H; const ge = e.getContext('2d');
    const cells = []; const quad = (gg, cc, r) => { const p = [B.moveToCanvas(cc, r), B.moveToCanvas(cc + 1, r), B.moveToCanvas(cc + 1, r + 1), B.moveToCanvas(cc, r + 1)]; gg.beginPath(); gg.moveTo(p[0][0], p[0][1]); for (let i = 1; i < 4; i++) gg.lineTo(p[i][0], p[i][1]); gg.closePath(); };
    for (let r = 0; r < 40; r++) for (let cc = 0; cc < 80; cc++) { let ok = false; try { ok = B.laneAt(cc, r); } catch (er) {} if (!ok) continue; const p = B.moveToCanvas(cc + 0.5, r + 0.5), px = (p[0] - v.x) / v.scale, py = (p[1] - v.y) / v.scale;
      if (px >= PLUME[0] && px <= PLUME[2] && py >= PLUME[1] && py <= PLUME[3]) { cells.push([cc, r]); quad(g, cc, r); g.fillStyle = '#fff'; g.fill(); } }
    ge.drawImage(m, 0, 0); ge.globalCompositeOperation = 'destination-out'; ge.lineWidth = 4 * dpr;
    for (let r = 0; r < 40; r++) for (let cc = 0; cc < 80; cc++) { let ok = false; try { ok = B.laneAt(cc, r); } catch (er) {} if (ok && cells.some(q => q[0] === cc && q[1] === r)) continue; quad(ge, cc, r); ge.stroke(); }
    const md = g.getImageData(0, 0, W, H).data, ed = ge.getImageData(0, 0, W, H).data; const lane = [], inner = [];
    for (let i = 0; i < W * H; i++) if (md[i * 4 + 3] > 200) { lane.push(i); if (ed[i * 4 + 3] > 200) inner.push(i); }
    const rc = (b) => { const x0 = Math.max(0, Math.floor(v.x + b[0] * v.scale)), y0 = Math.max(0, Math.floor(v.y + b[1] * v.scale)), x1 = Math.min(W, Math.ceil(v.x + b[2] * v.scale)), y1 = Math.min(H, Math.ceil(v.y + b[3] * v.scale)); return [x0, y0, Math.max(x0, x1), Math.max(y0, y1)]; };
    window.__S = { W, H, lane, inner, plume: rc(PLUME), wall: rc(WALL) };
    return { W, H, view: [v.x, v.y, v.scale], cells, lanePx: lane.length, innerPx: inner.length, plumeRect: window.__S.plume, wallRect: window.__S.wall };
  };
  window.__dl = (a, b) => { const S = window.__S, o = { laneMax: 0, laneOver3: 0, laneOver2: 0, laneSum: 0, innerMax: 0, innerOver3: 0, plumeSum: 0, plumeOver2: 0, plumeMax: 0, wallSum: 0, wallOver2: 0 };
    for (const i of S.lane) { const d = Math.abs(window.__Lstar(a, i * 4) - window.__Lstar(b, i * 4)); o.laneSum += d; if (d > o.laneMax) o.laneMax = d; if (d > 3) o.laneOver3++; if (d > 2) o.laneOver2++; }
    for (const i of S.inner) { const d = Math.abs(window.__Lstar(a, i * 4) - window.__Lstar(b, i * 4)); if (d > o.innerMax) o.innerMax = d; if (d > 3) o.innerOver3++; }
    const rect = (r, k1, k2) => { for (let y = r[1]; y < r[3]; y++) for (let x = r[0]; x < r[2]; x++) { const i = (y * S.W + x) * 4; const d = Math.abs(window.__Lstar(a, i) - window.__Lstar(b, i)); o[k1] += d; if (d > 2) o[k2]++; if (k1 === 'plumeSum' && d > o.plumeMax) o.plumeMax = d; } };
    rect(S.plume, 'plumeSum', 'plumeOver2'); rect(S.wall, 'wallSum', 'wallOver2');
    for (const k of Object.keys(o)) o[k] = Math.round(o[k] * 1000) / 1000; return o; };
};
async function prep(b, vp, routes) {
  const { page, errs } = await L.open(b, vp, '?env=new', process.env.ENGINE ? { engine: fs.readFileSync(process.env.ENGINE, 'utf8') } : 'v7', { routes: routes || {} }); await L.settle(page, vp);
  if (vp === 'phone') { await page.evaluate(() => { window.SwoobahXLPlay.__placeAt(19, 1); window.pinDrift(1234); }); await L.sleep(900); await page.evaluate(() => window.pinDrift(1234)); await L.sleep(300); }
  await page.evaluate(INPAGE); const setup = await page.evaluate((P, Wl) => window.__setup(P, Wl), PLUME, WALL); return { page, errs, setup };
}
async function pair(page, T, keyOff) {
  await page.evaluate((k) => window.SwoobahEnvWorld.setOpt(k, true), keyOff); await L.pinShot(page, T); await page.evaluate(() => window.__A = null);
  await page.evaluate(async () => { window.__A = await window.__grab(); });
  await page.evaluate((k) => window.SwoobahEnvWorld.setOpt(k, false), keyOff); await L.pinShot(page, T);
  const r = await page.evaluate(async () => { const B = await window.__grab(); return window.__dl(window.__A, B); });
  await page.evaluate((k) => window.SwoobahEnvWorld.setOpt(k, true), keyOff); return r;
}
(async () => { let b;
  try { await L.startServer(); b = await L.launch();
    for (const vp of vps) {
      const out = { vp, plumePlate: PLUME, wallPlate: WALL, loop: [], alphas: {} };
      const base = await prep(b, vp, null); out.setup = base.setup; out.errs = base.errs; const page = base.page;
      out.census = await page.evaluate(() => { const z = window.SwoobahEnvWorld.census().zones.find(q => q.id === 'zone2'); return { ready: z.ready, laneAlpha: z.laneAlpha }; });
      for (let T = 0; T < 5600; T += 100) { const r = await pair(page, T, 'steam'); out.loop.push(Object.assign({ T }, r)); }
      const byLane = out.loop.slice().sort((x, y) => y.laneSum - x.laneSum); out.heaviest = byLane.slice(0, 4).map(r => r.T);
      out.loopSummary = { laneMaxOverLoop: Math.max(...out.loop.map(r => r.laneMax)), laneOver3Total: out.loop.reduce((s, r) => s + r.laneOver3, 0), innerMaxOverLoop: Math.max(...out.loop.map(r => r.innerMax)),
        plumeSumMean: out.loop.reduce((s, r) => s + r.plumeSum, 0) / out.loop.length, plumeSumMax: Math.max(...out.loop.map(r => r.plumeSum)), plumeOver2Mean: out.loop.reduce((s, r) => s + r.plumeOver2, 0) / out.loop.length, plumeOver2Max: Math.max(...out.loop.map(r => r.plumeOver2)) };
      /* baked plume: steam off, patches on vs off over the ST1-wall rect */
      await page.evaluate(() => window.SwoobahEnvWorld.setOpt('steam', false)); out.baked = await pair(page, 0, 'patches'); await page.evaluate(() => window.SwoobahEnvWorld.setOpt('steam', true));
      /* pass log: draws per pass, steam on vs off */
      const passes = async (on) => { await page.evaluate((on) => window.SwoobahEnvWorld.setOpt('steam', on), on); await L.pinShot(page, out.heaviest[0]); await page.evaluate(() => window.SwoobahEnvWorld.resetLogs()); await L.pinShot(page, out.heaviest[0] + 1);
        return page.evaluate(() => { const d = window.SwoobahEnvWorld.census().drawMs; return { back: d.back && d.back.drawImageLast, mid: d.mid && d.mid.drawImageLast, front: d.front && d.front.drawImageLast }; }); };
      out.passLog = { steamOn: await passes(true), steamOff: await passes(false) }; await page.evaluate(() => window.SwoobahEnvWorld.setOpt('steam', true));
      await page.close();
      console.log(vp, 'setup', JSON.stringify({ cells: out.setup.cells, lanePx: out.setup.lanePx, innerPx: out.setup.innerPx }), 'census', JSON.stringify(out.census));
      console.log(vp, 'loop', JSON.stringify(out.loopSummary), 'heaviest', out.heaviest.join(','), 'baked', JSON.stringify(out.baked), 'passes', JSON.stringify(out.passLog.steamOn), JSON.stringify(out.passLog.steamOff));
      for (const a of ALPHAS) { const p = await prep(b, vp, withAlpha(a)); const rows = []; for (const T of out.heaviest) rows.push(Object.assign({ T }, await pair(p.page, T, 'steam'))); await p.page.close();
        out.alphas[a] = { rows, laneMax: Math.max(...rows.map(r => r.laneMax)), laneOver3: rows.reduce((s, r) => s + r.laneOver3, 0), innerMax: Math.max(...rows.map(r => r.innerMax)), plumeSumMax: Math.max(...rows.map(r => r.plumeSum)) };
        console.log(vp, 'laneAlpha', a, JSON.stringify({ laneMax: out.alphas[a].laneMax, laneOver3: out.alphas[a].laneOver3, innerMax: out.alphas[a].innerMax, plumeSumMax: out.alphas[a].plumeSumMax })); }
      out.engine = process.env.ENGINE || 'worktree'; L.writeJson('g4-st1-' + vp + (process.env.OUTTAG || '') + '.json', out);
    }
  } finally { if (b) await b.close(); L.stopServer(); } })().catch(e => { console.error(e); process.exit(1); });
