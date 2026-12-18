/* S46 r2 · before/after sheets: R0 (pre round 1) | R1 (round 1 = before this round) | R2 (this round).
 * Rows: thief + ghost on one VERTICAL lane, the warden walking a vertical lane, the ghost strike
 * (48 ms) and the warden catch (caught 0 ms). A small cyan cross marks each actor's LOGICAL point.
 *   node sheet-r2.mjs  -> shots/*.png, sheet-r2-def.png, sheet-r2-env.png */
import fs from 'fs';
import { launch, URLS, HERE, SRC, sleep } from './lib2.mjs';
const OUT = HERE + 'shots/'; fs.mkdirSync(OUT, { recursive: true });
const VERS = ['R0', 'R1', 'R2'];
const b = await launch();
const meta = {};
try {
  for (const uk of ['def', 'env']) for (const ver of VERS) {
    const p = await b.newPage();
    await p.setViewport({ width: 1600, height: 900, deviceScaleFactor: 2 });
    if (SRC[ver]) { await p.setRequestInterception(true); p.on('request', (q) => { if (q.url().includes('/js/xlplay.js')) q.respond({ status: 200, contentType: 'application/javascript', body: SRC[ver] }); else q.continue(); }); }
    await p.goto(URLS[uk], { waitUntil: 'load', timeout: 120000 });
    await p.waitForFunction(() => window.SwoobahXLPlay && SwoobahXLPlay.__artReady().all, { timeout: 120000 });
    if (uk === 'env') await p.waitForFunction(() => window.__envReady && __envReady(), { timeout: 120000 });
    await sleep(2000);
    await p.evaluate(async () => { await SwoobahXLPlay.startRound(); window.pinDrift(0); SwoobahXLPlay.__setManual(true); });
    const scenes = ['lane', 'warden', 'strike', 'caught'];
    for (const sc of scenes) {
      const r = await p.evaluate((sc) => {
        const P = SwoobahXLPlay, B = SwoobahBoardXL, pl = P.__play(), cv = document.getElementById('screen');
        const rc = cv.getBoundingClientRect(), k = rc.width / cv.width;
        const css = (x, y) => [rc.left + x * k, rc.top + y * k];
        for (let n = 0; n < 4000 && (pl.hunter || pl.tik); n++) P.update(8);
        pl.hunter = null; pl.tik = null; pl.hitAtMs = -1e9;
        /* a vertical lane: 7 walkable squares in one column */
        let lane = null;
        for (let c = 4; c < 53 && !lane; c++) for (let r = 4; r < 20 && !lane; r++) { let ok = true; for (let d = 0; d < 7; d++) if (!B.isWalkable(c, r + d)) ok = false; if (ok) lane = [c, r]; }
        const marks = [];
        let centre = null, s = null;
        if (sc === 'lane') {
          P.__ghostsVisible(true);
          P.__placeAt(lane[0], lane[1] + 2); P.update(8); pl.facing = 'D';
          for (let i = 1; i < 4; i++) { const gw = pl.ghosts[i]; gw.col = 2; gw.row = 27; gw.dir = null; }
          const gw = pl.ghosts[0]; gw.col = lane[0]; gw.row = lane[1] + 5; gw.dir = [0, -1]; gw.prog = 0;
          P.repaint();
          const pos = P.__pos(); s = P.__cellPx(pl.col, pl.row);
          const g = P.__ghostScreen(0);
          marks.push(css(pos[0], pos[1]), css(g.x, g.y));
          centre = [pos[0], pos[1] + 1.2 * s];
        } else if (sc === 'warden') {
          P.__ghostsVisible(false);
          let got = null;
          for (const dot of [137, 11, 233, 51, 77, 3]) {
            for (let n = 0; n < 4000 && pl.hunter; n++) P.update(8);
            pl.hunter = null; P.__placeAt(lane[0], lane[1] + 6); P.update(8);
            P.__forceBuster(false, dot, 'A');
            for (let i = 0; i < 1500; i++) { P.update(8); const h = P.__hunter(); if (!h) break; const f = P.__hunterFacing(); if ((f === 'U' || f === 'D') && h.stage === 'approach' && h.prog > 0.3 && h.prog < 0.6) { got = h; break; } }
            if (got) break;
          }
          if (!got) return { err: 'no vertical warden' };
          P.repaint();
          s = P.__cellPx(got.col, got.row);
          marks.push(css(got.x, got.y));
          centre = [got.x, got.y - 0.6 * s];
          const pos = P.__pos(); marks.push(css(pos[0], pos[1]));
          return { marks, centre: css(centre[0], centre[1]), s: s * k, facing: P.__hunterFacing(), cell: [got.col, got.row] };
        } else if (sc === 'strike') {
          P.__ghostsVisible(true);
          P.__placeAt(13, 13); P.update(8); for (let i = 0; i < 20; i++) P.update(8);
          pl.tik = { ghost: 0, atMs: pl.clockMs, strikeAtMs: null };
          let st = 0; while (pl.tik && pl.tik.strikeAtMs === null && st < 2500) { P.update(8); st++; }
          for (let e = 0; e < 48; e += 8) P.update(8);
          P.repaint();
          const pos = P.__pos(); s = P.__cellPx(pl.col, pl.row);
          marks.push(css(pos[0], pos[1]));
          centre = [pos[0], pos[1] - 0.6 * s];
        } else {
          P.__ghostsVisible(false);
          P.__placeAt(28, 23); P.update(8);
          P.__forceBuster(false, 137, 'A');
          for (let i = 0; i < 1500; i++) { P.update(8); const h = P.__hunter(); if (!h) break; if (h.stage === 'caught') break; }
          P.repaint();
          const pos = P.__pos(); s = P.__cellPx(pl.col, pl.row);
          marks.push(css(pos[0], pos[1]));
          centre = [pos[0], pos[1] - 0.6 * s];
        }
        return { marks, centre: css(centre[0], centre[1]), s: s * k, lane };
      }, sc);
      if (r.err) { console.log(uk, ver, sc, r.err); continue; }
      const w = Math.round(6 * r.s), h = Math.round(8 * r.s);
      const clip = { x: Math.round(r.centre[0] - w / 2), y: Math.round(r.centre[1] - h / 2), width: w, height: h };
      const f = `${uk}-${sc}-${ver}.png`;
      await p.screenshot({ path: OUT + f, clip });
      meta[f] = { ...r, clip };
      console.log(uk, ver, sc, JSON.stringify({ lane: r.lane, facing: r.facing, cell: r.cell }));
    }
    await p.close();
  }
  /* compose */
  for (const uk of ['def', 'env']) {
    const rows = ['lane', 'warden', 'strike', 'caught'].map((sc) => `<div class=t>${sc}</div>` + VERS.map((v) => {
      const f = `${uk}-${sc}-${v}.png`, m = meta[f];
      if (!m || !fs.existsSync(OUT + f)) return '<div><i>missing</i></div>';
      const scale = 260 / m.clip.width;
      const crosses = m.marks.map(([x, y]) => `<div class=x style="left:${((x - m.clip.x) * scale).toFixed(1)}px;top:${((y - m.clip.y) * scale).toFixed(1)}px"></div>`).join('');
      return `<div class=c><img src="data:image/png;base64,${fs.readFileSync(OUT + f).toString('base64')}" style="width:260px">${crosses}</div>`;
    }).join('')).join('');
    const html = `<html><body style="margin:0;background:#111;color:#ddd;font:13px sans-serif"><h3 style="margin:6px">${uk === 'env' ? 'boardxl.html?env=new' : 'boardxl.html'} · R0 pre-S46 (thief shadow 1.18 below) · R1 round 1 (thief shadow on the square, ghosts/warden unchanged) · R2 this round (all three: shadow on the square) · cyan cross = logical point</h3>
      <div style="display:grid;grid-template-columns:70px 264px 264px 264px;gap:4px;align-items:center"><div></div><div>R0</div><div>R1 (before)</div><div>R2 (after)</div>${rows}</div>
      <style>.c{position:relative}.c img{display:block}.x{position:absolute;width:9px;height:9px;margin:-5px 0 0 -5px;background:linear-gradient(#0ff,#0ff) center/9px 1px no-repeat,linear-gradient(#0ff,#0ff) center/1px 9px no-repeat}.t{padding:4px}</style></body></html>`;
    const p = await b.newPage(); await p.setViewport({ width: 880, height: 400 });
    await p.setContent(html, { waitUntil: 'load' });
    await p.screenshot({ path: HERE + 'sheet-r2-' + uk + '.png', fullPage: true });
    await p.close();
  }
} finally { await b.close(); fs.writeFileSync(HERE + 'sheet-r2.json', JSON.stringify(meta, null, 1)); }
