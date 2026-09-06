/* MOTION-QC S36 · the GLIDE, photographed in a REAL headed browser at true size.
 *
 *   node output/motion-qc/mqc-glide.mjs [port]
 *
 * Writes, per subject (thief / ghost / warden / startstop):
 *   output/motion-qc/glide-<subject>.png     a 2x contact strip of consecutive rAF frames
 *   output/motion-qc/_frames/<subject>/      the raw 1:1 crops, for the GIF step
 *   output/motion-qc/glide-live.json         per-frame ink centroid + bbox height + area
 * The startstop burst is the E1 check: with the sheet calmer, does the engine's own 12 % start
 * squash + lean read as a hop?
 */
import puppeteer from 'puppeteer-core';
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';

const ROOT = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const PORT = Number(process.argv[2] || 5188);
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

  await page.evaluate(() => {
    const P = window.SwoobahXLPlay, B = window.SwoobahBoardXL;
    const cv = document.getElementById('screen');
    window.__g = {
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
      rec(n, subject, side) {
        return new Promise((resolve) => {
          const meta = [], crops = [];
          let last = performance.now(), k = 0;
          const step = (now) => {
            const pl = P.__play();
            let sx = 0, sy = 0;
            if (subject === 'player') { const p = P.__pos(); sx = p[0]; sy = p[1]; }
            else if (subject.startsWith('ghost')) { const g = P.__ghostScreen(+subject.slice(5)); sx = g.x; sy = g.y; }
            else if (subject === 'warden') { const h = P.__hunter(); if (h) { sx = h.x; sy = h.y; } }
            meta.push({ dt: +(now - last).toFixed(3), pf: P.__playerPose().frame,
                        col: pl.col, row: pl.row, prog: +pl.prog.toFixed(4),
                        hstage: pl.hunter ? pl.hunter.stage : null });
            last = now;
            const c = document.createElement('canvas'); c.width = c.height = side;
            c.getContext('2d').drawImage(cv, Math.round(sx - side / 2), Math.round(sy - side / 2), side, side, 0, 0, side, side);
            crops.push(c);
            if (++k < n) requestAnimationFrame(step); else { window.__crops = crops; resolve(meta); }
          };
          requestAnimationFrame(step);
        });
      },
      /* per-frame ink geometry inside the crop: top-decile-luminance centroid, its bbox height and
       * its pixel count. The board behind is not flat, so this is an INK measure, not alpha. */
      analyse() {
        const cs = window.__crops || [], out = [];
        for (const c of cs) {
          const side = c.width, d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, side, side).data;
          const N = side * side, lum = new Float32Array(N);
          for (let p = 0; p < N; p++) lum[p] = 0.299 * d[p * 4] + 0.587 * d[p * 4 + 1] + 0.114 * d[p * 4 + 2];
          const thr = Float32Array.from(lum).sort()[Math.floor(N * 0.90)];
          let m = 0, my = 0, mx = 0, top = 1e9, bot = -1, a = 0;
          for (let p = 0; p < N; p++) if (lum[p] >= thr) {
            const w = lum[p] - thr, yy = Math.floor(p / side);
            m += w; my += w * yy; mx += w * (p % side); a++;
            if (yy < top) top = yy;
            if (yy > bot) bot = yy;
          }
          out.push({ cy: +(my / m).toFixed(3), cx: +(mx / m).toFixed(3), h: bot - top, a: a });
        }
        return out;
      },
      frames() { return (window.__crops || []).map(c => c.toDataURL('image/png')); },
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

  const dump = async (name, meta, stripFrom, stripCount) => {
    const ana = await page.evaluate(() => window.__g.analyse());
    report[name] = { meta: meta, ana: ana };
    const url = await page.evaluate((a, b) => window.__g.strip(a, b, 12, 2), stripFrom, stripCount);
    if (url) writeFileSync(`${OUT}/glide-${name}.png`, Buffer.from(url.split(',')[1], 'base64'));
    const fr = await page.evaluate(() => window.__g.frames());
    const dir = `${OUT}/_frames/${name}`;
    rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
    fr.forEach((u, i) => writeFileSync(`${dir}/f${String(i).padStart(3, '0')}.png`, Buffer.from(u.split(',')[1], 'base64')));
    console.log(name, 'frames', fr.length);
  };

  await page.keyboard.press('Space');
  await new Promise(r => setTimeout(r, 600));
  const run = await page.evaluate(() => window.__g.findRun(14));
  console.log('RUN', JSON.stringify(run));

  /* A · the thief walking, 3 s */
  await page.evaluate((r) => window.SwoobahXLPlay.__placeAt(r.col + 1, r.row), run);
  await page.keyboard.down('ArrowRight');
  const mA = await page.evaluate(() => window.__g.rec(180, 'player', 130));
  await page.keyboard.up('ArrowRight');
  await dump('thief', mA, 12, 48);

  /* B · a ghost patrolling, 3 s */
  const mB = await page.evaluate(() => window.__g.rec(180, 'ghost0', 130));
  await dump('ghost', mB, 12, 48);

  /* C · E1 — a START and a STOP at 1:1, driven from node so the keys are REAL: with the sheet
   * calmer, does the engine's own start-squash + lean read as a hop? */
  await page.evaluate((r) => window.SwoobahXLPlay.__placeAt(r.col + 1, r.row), run);
  await new Promise(r => setTimeout(r, 400));
  const pD = page.evaluate(() => window.__g.rec(96, 'player', 130));
  await new Promise(r => setTimeout(r, 150));
  await page.keyboard.down('ArrowRight');
  await new Promise(r => setTimeout(r, 700));
  await page.keyboard.up('ArrowRight');
  const mD = await pD;
  await dump('startstop', mD, 0, 48);

  /* D · the warden approaching (last: it ends the round) */
  const mC = await page.evaluate(() => {
    /* script B: he walks a first leg to a search cell, so there IS an approach long enough to
     * photograph the walk sheet -- the default script catches inside half a second. */
    window.SwoobahXLPlay.__forceBuster(false, 1, 'B');
    return window.__g.rec(200, 'warden', 150);
  });
  await dump('warden', mC, 0, 48);

  writeFileSync(`${OUT}/glide-live.json`, JSON.stringify(report));
} finally {
  await browser.close();
}
console.log('done');
