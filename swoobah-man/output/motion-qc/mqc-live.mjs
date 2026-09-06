/* MOTION-QC S35 · live measurement in the REAL headed browser.
 *   H1 frame-rate quantisation  — the hold-run histogram of the sheet frame index per rAF
 *   H2 cycle-vs-speed           — cells travelled per animation cycle, player vs ghost
 *   H4 resolution               — on-screen drawn px per subject vs the sheet box
 *   H5 draw-time transforms     — per-frame ink-centroid displacement inside a subject-tracking crop
 *   H6 frame pacing             — rAF deltas with the full S34 cast loaded
 * Writes output/motion-qc/live.json + strip-<subject>.png
 *
 *   node output/motion-qc/mqc-live.mjs [port]
 */
import puppeteer from 'puppeteer-core';
import { writeFileSync, mkdirSync } from 'node:fs';

const ROOT = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const PORT = Number(process.argv[2] || 5197);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = `${ROOT}/output/motion-qc`;
mkdirSync(OUT, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: false,
  args: ['--no-sandbox', '--window-size=1620,1000', '--autoplay-policy=no-user-gesture-required'],
  defaultViewport: { width: 1600, height: 900 },
});
const report = {};
try {
  const page = await browser.newPage();
  page.on('pageerror', e => console.log('PAGEERR', e.message));
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html`, { waitUntil: 'load' });
  await page.waitForFunction('window.SwoobahXLPlay && window.SwoobahXLPlay.__artReady && window.SwoobahXLPlay.__artReady().all === true', { timeout: 60000 });

  /* ── page-side harness ─────────────────────────────────────────────────── */
  await page.evaluate(() => {
    const P = window.SwoobahXLPlay, B = window.SwoobahBoardXL;
    const cv = document.getElementById('screen');
    window.__mqc = {
      geom() {
        const pl = P.__play(), s = P.__cellPx(pl.col, pl.row);
        return {
          cell: [pl.col, pl.row], cellPx: s,
          canvas: [cv.width, cv.height],
          cssW: cv.getBoundingClientRect().width,
          dpr: cv.width / cv.getBoundingClientRect().width,
          devicePixelRatio: window.devicePixelRatio,
          player_drawn_px: 2 * P.PLAYER_ART_RADIUS_CELLS * s,
          player_box: 256,
          fps: P.PLAYER_ART_FPS, frames: P.PLAYER_ART_FRAMES,
          speed: P.PLAYER_SPEED_CELLS_PER_S,
        };
      },
      /* find a long horizontal walkable run near the spawn */
      findRun(minRun) {
        let best = null;
        for (let j = 0; j < B.MOVE.rows; j++) {
          let run = 0;
          for (let i = 0; i < B.MOVE.cols; i++) {
            if (B.isWalkable(i, j)) { run++; if (run >= minRun && (!best || run > best.run)) best = { col: i - run + 1, row: j, run }; }
            else run = 0;
          }
        }
        return best;
      },
      /* record N consecutive rAF frames. mode: 'meta' (cheap) or 'pix' (crop capture) */
      rec(n, mode, subject, side) {
        return new Promise((resolve) => {
          const meta = [], crops = [];
          let last = performance.now(), k = 0;
          const gctx = cv.getContext('2d');
          const step = (now) => {
            const pl = P.__play();
            let sx = 0, sy = 0;
            if (subject === 'player') { const p = P.__pos(); sx = p[0]; sy = p[1]; }
            else if (subject && subject.startsWith('ghost')) { const g = P.__ghostScreen(+subject.slice(5)); sx = g.x; sy = g.y; }
            const pc = P.__playerClip(), gc = P.__ghostClip(0), hc = P.__hunterClip();
            meta.push({
              dt: +(now - last).toFixed(3), clockMs: +pl.clockMs.toFixed(3),
              pf: P.__playerPose().frame, moving: P.__playerPose().moving,
              col: pl.col, row: pl.row, prog: +pl.prog.toFixed(4),
              x: +sx.toFixed(3), y: +sy.toFixed(3),
              pclip: pc ? pc.clip + '#' + pc.frame : null,
              g0: gc ? gc.clip + '#' + gc.frame : 'walk#' + P.__playerPose().frame,
              hclip: hc ? hc.clip + '#' + hc.frame : null,
              hstage: pl.hunter ? pl.hunter.stage : null,
            });
            last = now;
            if (mode === 'pix') {
              const c = document.createElement('canvas'); c.width = c.height = side;
              c.getContext('2d').drawImage(cv, Math.round(sx - side / 2), Math.round(sy - side / 2), side, side, 0, 0, side, side);
              crops.push(c);
            }
            if (++k < n) requestAnimationFrame(step); else { window.__crops = crops; resolve(meta); }
          };
          requestAnimationFrame(step);
        });
      },
      /* analyse the captured crops: ink centroid (top-decile luminance) + adjacent MAD */
      analyse() {
        const cs = window.__crops || [], out = [];
        let prev = null;
        for (const c of cs) {
          const side = c.width, d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, side, side).data;
          const N = side * side, lum = new Float32Array(N);
          for (let p = 0; p < N; p++) lum[p] = 0.299 * d[p * 4] + 0.587 * d[p * 4 + 1] + 0.114 * d[p * 4 + 2];
          const srt = Float32Array.from(lum).sort();
          const thr = srt[Math.floor(N * 0.90)];
          let m = 0, mx = 0, my = 0;
          for (let p = 0; p < N; p++) if (lum[p] >= thr) { const w = lum[p] - thr; m += w; mx += w * (p % side); my += w * Math.floor(p / side); }
          let mad = null;
          if (prev) { let s = 0; for (let p = 0; p < N * 4; p += 4) s += Math.abs(d[p] - prev[p]) + Math.abs(d[p + 1] - prev[p + 1]) + Math.abs(d[p + 2] - prev[p + 2]); mad = +(s / (3 * N)).toFixed(3); }
          prev = d;
          out.push({ cx: +(mx / m).toFixed(3), cy: +(my / m).toFixed(3), ink: +(m / 1000).toFixed(1), mad });
        }
        return out;
      },
      /* a contact strip: `count` consecutive crops, `perRow` across, scaled by z */
      strip(from, count, perRow, z) {
        const cs = (window.__crops || []).slice(from, from + count);
        if (!cs.length) return null;
        const side = cs[0].width, rows = Math.ceil(cs.length / perRow), pad = 2, lab = 12;
        const c = document.createElement('canvas');
        c.width = perRow * (side * z + pad) + pad; c.height = rows * (side * z + pad + lab) + pad;
        const x = c.getContext('2d'); x.fillStyle = '#101014'; x.fillRect(0, 0, c.width, c.height);
        x.imageSmoothingEnabled = false;
        cs.forEach((cc, i) => {
          const px = pad + (i % perRow) * (side * z + pad), py = pad + Math.floor(i / perRow) * (side * z + pad + lab);
          x.drawImage(cc, 0, 0, side, side, px, py, side * z, side * z);
          x.fillStyle = '#ffd166'; x.font = '10px monospace';
          x.fillText(String(from + i), px + 2, py + side * z + 10);
        });
        return c.toDataURL('image/png');
      },
    };
    return true;
  });

  const geom = await page.evaluate(() => window.__mqc.geom());
  report.geom = geom;
  console.log('GEOM', JSON.stringify(geom));

  /* start a round */
  await page.keyboard.press('Space');
  await new Promise(r => setTimeout(r, 500));

  const run = await page.evaluate(() => window.__mqc.findRun(14));
  console.log('RUN', JSON.stringify(run));

  /* ── PASS A · cheap per-rAF metadata while walking a long straight lane ── */
  await page.evaluate((r) => window.SwoobahXLPlay.__placeAt(r.col + 1, r.row), run);
  await page.keyboard.down('ArrowRight');
  const metaA = await page.evaluate(() => window.__mqc.rec(420, 'meta', 'player', 0));
  await page.keyboard.up('ArrowRight');
  report.walkMeta = metaA;

  /* ── PASS B · pixel burst around the walking player ────────────────────── */
  await page.evaluate((r) => window.SwoobahXLPlay.__placeAt(r.col + 1, r.row), run);
  await page.keyboard.down('ArrowRight');
  const metaB = await page.evaluate(() => window.__mqc.rec(190, 'pix', 'player', 160));
  await page.keyboard.up('ArrowRight');
  report.playerPix = { meta: metaB, ana: await page.evaluate(() => window.__mqc.analyse()) };
  const stripPlayer = await page.evaluate(() => window.__mqc.strip(20, 48, 12, 2));

  /* ── PASS C · a ghost (walk + whatever clip it fires) ──────────────────── */
  const metaC = await page.evaluate(() => window.__mqc.rec(190, 'pix', 'ghost0', 120));
  report.ghostPix = { meta: metaC, ana: await page.evaluate(() => window.__mqc.analyse()) };
  const stripGhost = await page.evaluate(() => window.__mqc.strip(20, 48, 12, 2));

  /* ── PASS D · a ghost TAUNT, forced onto the clock, and a STRIKE ───────── */
  const metaD = await page.evaluate(() => {
    const P = window.SwoobahXLPlay, pl = P.__play();
    pl.ghosts[0].tauntAtMs = pl.clockMs;      // presentation state only
    return window.__mqc.rec(120, 'pix', 'ghost0', 120);
  });
  report.tauntPix = { meta: metaD, ana: await page.evaluate(() => window.__mqc.analyse()) };
  const stripTaunt = await page.evaluate(() => window.__mqc.strip(0, 40, 10, 3));

  /* ── PASS E · the warden, real Buster ──────────────────────────────────── */
  const metaE = await page.evaluate(() => {
    window.SwoobahXLPlay.__forceBuster(false, 1);
    return window.__mqc.rec(220, 'pix', 'player', 260);
  });
  report.wardenPix = { meta: metaE, ana: await page.evaluate(() => window.__mqc.analyse()) };
  const stripWarden = await page.evaluate(() => window.__mqc.strip(0, 40, 10, 2));

  /* ── PASS F · idle: parked player, nothing but breath + idle_break ─────── */
  await page.evaluate(() => { const P = window.SwoobahXLPlay, pl = P.__play(); P.__resetWalker && 0; });
  await page.keyboard.press('Space');
  await new Promise(r => setTimeout(r, 300));

  for (const [name, url] of [['player', stripPlayer], ['ghost', stripGhost], ['ghost-taunt', stripTaunt], ['warden', stripWarden]]) {
    if (!url) continue;
    writeFileSync(`${OUT}/strip-${name}.png`, Buffer.from(url.split(',')[1], 'base64'));
  }
  writeFileSync(`${OUT}/live.json`, JSON.stringify(report));

  /* ── node-side reduction ───────────────────────────────────────────────── */
  const runs = (seq) => { const r = []; let c = 1; for (let i = 1; i < seq.length; i++) { if (seq[i] === seq[i - 1]) c++; else { r.push(c); c = 1; } } r.push(c); return r; };
  const hist = (a) => a.reduce((m, v) => (m[v] = (m[v] || 0) + 1, m), {});
  const stats = (a) => { const s = [...a].sort((x, y) => x - y); return { n: a.length, avg: +(a.reduce((t, v) => t + v, 0) / a.length).toFixed(2), p50: +s[Math.floor(s.length * .5)].toFixed(2), p95: +s[Math.floor(s.length * .95)].toFixed(2), max: +s[s.length - 1].toFixed(2) }; };

  const dts = metaA.slice(3).map(m => m.dt);
  console.log('\nH6 rAF dt (walking, full cast):', JSON.stringify(stats(dts)), 'over20:', dts.filter(d => d > 20).length);

  const walkFrames = metaA.filter(m => m.moving).map(m => m.pf);
  const hr = runs(walkFrames);
  console.log('H1 player walk sheet-frame hold runs (rAF frames per sheet frame):', JSON.stringify(hist(hr)), 'mean', +(hr.reduce((a, b) => a + b, 0) / hr.length).toFixed(2));
  console.log('H1 first 40 holds:', hr.slice(0, 40).join(''));

  const g0 = metaD.map(m => m.g0);
  const gr = runs(g0);
  console.log('H1 ghost TAUNT clip hold runs:', JSON.stringify(hist(gr)), 'seq', gr.slice(0, 32).join(''));

  const hcl = metaE.filter(m => m.hclip).map(m => m.hclip);
  console.log('H1 warden clip frames seen:', hcl.length, 'unique', new Set(hcl).size, 'holds', JSON.stringify(hist(runs(hcl))));

  /* H2: cells travelled per animation cycle */
  const moving = metaA.filter(m => m.moving);
  if (moving.length > 20) {
    const a = moving[0], b = moving[moving.length - 1];
    const cells = Math.abs((b.col + b.prog) - (a.col + a.prog));
    const ms = b.clockMs - a.clockMs;
    console.log('H2 player: cells/s measured', +(cells / (ms / 1000)).toFixed(3), '| cycle 1250ms =>', +(cells / (ms / 1000) * 1.25).toFixed(2), 'cells per sheet cycle');
  }

  /* H5 centroid jitter */
  for (const [k, o] of [['player', report.playerPix], ['ghost', report.ghostPix], ['taunt', report.tauntPix], ['warden', report.wardenPix]]) {
    const a = o.ana.slice(2);
    const d = [];
    for (let i = 1; i < a.length; i++) d.push(Math.hypot(a[i].cx - a[i - 1].cx, a[i].cy - a[i - 1].cy));
    const mad = a.map(x => x.mad).filter(x => x != null);
    console.log(`H5 ${k}: centroid step px`, JSON.stringify(stats(d)), '| crop MAD', JSON.stringify(stats(mad)));
  }
  console.log('\nOK — strips + live.json in output/motion-qc/');
} catch (e) {
  console.log('FAILED', e.stack);
} finally {
  await browser.close();
}
