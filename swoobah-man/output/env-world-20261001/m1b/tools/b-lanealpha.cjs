/* M1b minor 5: vent laneAlpha. The test zone's vent is moved so its plume rises over lane cells; per laneAlpha in {1, 0.3, 0} and 3 pins, the frame with steam ON vs OFF (setOpt) is compared inside the
 * steam canvas box, separately on LANE-interior pixels (inside a lane quad, all 8 neighbours too) and OFF-lane pixels (outside every lane quad, all 8 neighbours too; the anti-aliased quad edge is left out).
 * Expected: laneAlpha 1 puts steam on the lanes (control); 0.3 scales the on-lane change to <= 0.3 x that (+2 levels rounding); 0 leaves the lanes untouched (0 px); off-lane pixels are the same for every laneAlpha.
 * Zone 1 has no laneAlpha (default 1, the code path is skipped): its 0 px regression is in b-frames-*.json. Output b-lanealpha.json */
const L = require('./vlib.cjs'); const Z = require('./v-mz-lib.cjs'); const fs = require('fs'), crypto = require('crypto');
const PINS = [1500, 4300, 7000], LAS = [1, 0.3, 0];
const held = async (b, v) => { let rel; const g = new Promise(r => rel = r); const base = Z.router(v); const o = await L.open(b, 'desktop', '?env=new', 'v7', { router: async (u, r) => { if (u === 'assets/env-world/zones.json') await g; return base(u, r); }, noEnvWait: true }); await L.settle(o.page, 'desktop'); rel(); await L.sleep(6000); return o; };
(async () => { let b; const out = { engineMd5: crypto.createHash('md5').update(fs.readFileSync(L.WT + '/js/envworld.js')).digest('hex'), pins: PINS, arms: {} };
  try { await L.startServer(); b = await L.launch(); const C = await L.comparator(b);
    /* 1. a vent position whose plume crosses lane cells: the lane cell nearest the shifted ST2 site, vent 100 plate px below its centre */
    let o = await L.open(b, 'desktop', '?env=new', 'v7'); await L.settle(o.page, 'desktop');
    const site = await o.page.evaluate((tx, ty) => { const B = window.SwoobahBoardXL, v = B.view; let best = null;
      for (let r = 0; r < B.MOVE.rows; r++) for (let c = 0; c < B.MOVE.cols; c++) { if (!B.laneAt(c, r)) continue; const p = B.moveToCanvas(c + 0.5, r + 0.5), x = (p[0] - v.x) / v.scale, y = (p[1] - v.y) / v.scale, d = Math.hypot(x - tx, y - ty); if (!best || d < best.d) best = { c, r, x, y, d }; }
      return best; }, 2330 + Z.DX, 255 + Z.DY - 100);
    await o.page.close();
    const vx = Math.round(site.x), vy = Math.round(site.y + 100); out.site = { laneCell: [site.c, site.r], vent: [vx, vy] };
    for (const la of LAS) {
      const man = Z.shifted(m => { const v = m.vents[0]; v.x = vx; v.y = vy; v.clampX = [vx - 38, vx + 78]; if (la !== 1) v.laneAlpha = la; });
      o = await held(b, { index: Z.INDEX2, man });
      const cz = await o.page.evaluate(() => { const c = window.SwoobahEnvWorld.census(); return c.zones.map(z => ({ id: z.id, ready: z.ready, failed: z.failed, laneAlpha: z.laneAlpha })); });
      /* masks in canvas px inside the steam canvas box (plate [x-88, y-286, x+112, y+42]) */
      const mk = await o.page.evaluate((vx, vy) => { const B = window.SwoobahBoardXL, v = B.view, scr = document.getElementById('screen');
        const bx = [vx - 88, vy - 286, vx + 112, vy + 42].map((q, i) => i % 2 ? v.y + q * v.scale : v.x + q * v.scale);
        const R = { x: Math.max(0, Math.floor(bx[0])), y: Math.max(0, Math.floor(bx[1])) }; R.w = Math.min(scr.width, Math.ceil(bx[2])) - R.x; R.h = Math.min(scr.height, Math.ceil(bx[3])) - R.y;
        const c = document.createElement('canvas'); c.width = R.w; c.height = R.h; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.beginPath();
        for (let r = 0; r < B.MOVE.rows; r++) for (let cc = 0; cc < B.MOVE.cols; cc++) { if (!B.laneAt(cc, r)) continue; const q = [[cc, r], [cc + 1, r], [cc + 1, r + 1], [cc, r + 1]].map(p => B.moveToCanvas(p[0], p[1])); g.moveTo(q[0][0] - R.x, q[0][1] - R.y); for (let k = 1; k < 4; k++) g.lineTo(q[k][0] - R.x, q[k][1] - R.y); g.closePath(); }
        g.fill(); const d = g.getImageData(0, 0, R.w, R.h).data, on = [], off = [];
        const A = (x, y) => (x < 0 || y < 0 || x >= R.w || y >= R.h) ? -1 : d[(y * R.w + x) * 4 + 3];
        for (let y = 1; y < R.h - 1; y++) for (let x = 1; x < R.w - 1; x++) { let all255 = true, all0 = true; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const a = A(x + dx, y + dy); if (a !== 255) all255 = false; if (a !== 0) all0 = false; } if (all255) on.push(y * R.w + x); else if (all0) off.push(y * R.w + x); }
        return { R, on, off }; }, vx, vy);
      const shots = [];
      for (const T of PINS) { await o.page.evaluate(() => window.SwoobahEnvWorld.setOpt('steam', true)); const a = await L.pinShot(o.page, T); await o.page.evaluate(() => window.SwoobahEnvWorld.setOpt('steam', false)); const n = await L.pinShot(o.page, T); await o.page.evaluate(() => window.SwoobahEnvWorld.setOpt('steam', true)); shots.push({ T, on: a, off: n }); }
      out.arms['la' + la] = { census: cz, rect: mk.R, lanePx: mk.on.length, offLanePx: mk.off.length, shots };
      out.arms['la' + la].masks = mk; await o.page.close();
    }
    /* compare with the masks (same layout in every arm: same viewport, board pinned) */
    await C.page.evaluate(() => { window.cmpMask = async (u1, u2, R, idx) => { const a = await dec(u1), b = await dec(u2); let n = 0, n2 = 0, mx = 0; for (const k of idx) { const x = R.x + (k % R.w), y = R.y + Math.floor(k / R.w), i = (y * a.w + x) * 4; const dd = Math.max(Math.abs(a.d[i] - b.d[i]), Math.abs(a.d[i + 1] - b.d[i + 1]), Math.abs(a.d[i + 2] - b.d[i + 2])); if (dd) n++; if (dd > 2) n2++; if (dd > mx) mx = dd; } return { px: idx.length, diffPx: n, over2: n2, max: mx }; }; });
    const cm = (u1, u2, R, idx) => C.page.evaluate((u1, u2, R, idx) => window.cmpMask(u1, u2, R, idx), u1, u2, R, idx);
    const res = {}; const base = out.arms.la1;
    for (const la of LAS) { const A = out.arms['la' + la], r = res['la' + la] = { census: A.census, lanePx: A.lanePx, offLanePx: A.offLanePx, onLane: [], offLane: [], offLaneVsLa1SteamOn: [] };
      for (let i = 0; i < PINS.length; i++) { r.onLane.push(await cm(A.shots[i].on, A.shots[i].off, A.masks.R, A.masks.on)); r.offLane.push(await cm(A.shots[i].on, A.shots[i].off, A.masks.R, A.masks.off)); r.offLaneVsLa1SteamOn.push(await cm(A.shots[i].on, base.shots[i].on, A.masks.R, A.masks.off)); } }
    const mx = (k, f) => Math.max(...res[k][f].map(x => x.max)), sumd = (k, f) => res[k][f].reduce((s, x) => s + x.diffPx, 0);
    const ok = { maskNotEmpty: res.la1.lanePx > 200 && res.la1.offLanePx > 200, controlSteamOnLanes: sumd('la1', 'onLane') > 0, la0LanesUntouched: sumd('la0', 'onLane') === 0, la03Capped: mx('la0.3', 'onLane') <= 0.3 * mx('la1', 'onLane') + 2 && sumd('la0.3', 'onLane') > 0,
      offLaneSameForEveryLaneAlpha: sumd('la0.3', 'offLaneVsLa1SteamOn') === 0 && sumd('la0', 'offLaneVsLa1SteamOn') === 0, ztestReadyEveryArm: LAS.every(la => res['la' + la].census.find(z => z.id === 'ztest').ready) };
    out.result = res; out.ok = ok; out.PASS = Object.values(ok).every(Boolean);
    Object.keys(out.arms).forEach(k => { delete out.arms[k].shots; delete out.arms[k].masks; });
    L.writeJson('b-lanealpha.json', out); console.log(JSON.stringify({ site: out.site, ok, la1: [sumd('la1', 'onLane'), mx('la1', 'onLane')], la03: [sumd('la0.3', 'onLane'), mx('la0.3', 'onLane')], la0: [sumd('la0', 'onLane'), mx('la0', 'onLane')], PASS: out.PASS }));
  } finally { if (b) await b.close(); L.stopServer(); } })().catch(e => { console.error(e); process.exit(1); });
