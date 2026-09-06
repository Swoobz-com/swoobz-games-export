/* MOTION-QC S35 · high-zoom contact strips so a human can SEE the judder.
 * Tight crops (the sprite's own drawn box) at 5x nearest-neighbour, consecutive rAF frames.
 *   node output/motion-qc/mqc-zoom.mjs [port]
 */
import puppeteer from 'puppeteer-core';
import { writeFileSync, mkdirSync } from 'node:fs';
const ROOT = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const PORT = Number(process.argv[2] || 5197);
const OUT = `${ROOT}/output/motion-qc`; mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: false,
  args: ['--no-sandbox', '--window-size=1620,1000'], defaultViewport: { width: 1600, height: 900 },
});
const log = {};
try {
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html`, { waitUntil: 'load' });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all === true', { timeout: 60000 });
  await page.evaluate(() => {
    const P = window.SwoobahXLPlay, B = window.SwoobahBoardXL, cv = document.getElementById('screen');
    window.__z = {
      /* capture n consecutive rAF frames, crop `side` px around the subject, no rounding of the
       * subject position is undone: the crop origin is rounded so the RESIDUAL sub-pixel position
       * of the sprite is exactly what the eye sees. */
      cap(n, subject, side) {
        return new Promise((res) => {
          const out = []; let k = 0, last = null;
          const step = (now) => {
            let sx, sy, tag;
            if (subject === 'player') { const p = P.__pos(); sx = p[0]; sy = p[1]; const c = P.__playerClip(); tag = c ? c.clip + '#' + c.frame : 'walk#' + P.__playerPose().frame; }
            else { const i = +subject.slice(5), g = P.__ghostScreen(i), c = P.__ghostClip(i); sx = g.x; sy = g.y - g.lift * g.sq * 0.5; tag = c ? c.clip + '#' + c.frame : 'walk#' + P.__playerPose().frame; }
            const c = document.createElement('canvas'); c.width = c.height = side;
            c.getContext('2d').drawImage(cv, Math.round(sx - side / 2), Math.round(sy - side / 2), side, side, 0, 0, side, side);
            out.push({ c, tag, dt: last === null ? 0 : +(now - last).toFixed(2), x: +sx.toFixed(2) }); last = now;
            if (++k < n) requestAnimationFrame(step); else { window.__zc = out; res(out.map(o => ({ tag: o.tag, dt: o.dt, x: o.x }))); }
          };
          requestAnimationFrame(step);
        });
      },
      strip(from, count, perRow, z) {
        const cs = (window.__zc || []).slice(from, from + count); if (!cs.length) return null;
        const side = cs[0].c.width, rows = Math.ceil(cs.length / perRow), lab = 14, pad = 3;
        const c = document.createElement('canvas');
        c.width = perRow * (side * z + pad) + pad; c.height = rows * (side * z + pad + lab) + pad;
        const x = c.getContext('2d'); x.fillStyle = '#0d0d11'; x.fillRect(0, 0, c.width, c.height);
        x.imageSmoothingEnabled = false;
        cs.forEach((o, i) => {
          const px = pad + (i % perRow) * (side * z + pad), py = pad + Math.floor(i / perRow) * (side * z + pad + lab);
          x.drawImage(o.c, 0, 0, side, side, px, py, side * z, side * z);
          x.fillStyle = '#ffd166'; x.font = '11px monospace';
          x.fillText(`${from + i} ${o.tag} ${o.dt}`, px + 2, py + side * z + 11);
        });
        return c.toDataURL('image/png');
      },
      ghostFrames() { return [0, 1, 2, 3].map(i => { const c = P.__ghostClip(i); return c ? c.clip + '#' + c.frame : 'walk#' + P.__playerPose().frame; }); },
      findRun(minRun) { let best = null; for (let j = 0; j < B.MOVE.rows; j++) { let run = 0; for (let i = 0; i < B.MOVE.cols; i++) { if (B.isWalkable(i, j)) { run++; if (run >= minRun && (!best || run > best.run)) best = { col: i - run + 1, row: j, run }; } else run = 0; } } return best; },
    };
  });
  await page.keyboard.press('Space');
  await new Promise(r => setTimeout(r, 400));
  const run = await page.evaluate(() => window.__z.findRun(14));

  log.ghostPhase = await page.evaluate(() => window.__z.ghostFrames());

  /* 1 · the thief walking, tight */
  await page.evaluate(r => window.SwoobahXLPlay.__placeAt(r.col + 1, r.row), run);
  await page.keyboard.down('ArrowRight');
  log.walk = await page.evaluate(() => window.__z.cap(70, 'player', 76));
  await page.keyboard.up('ArrowRight');
  writeFileSync(`${OUT}/zoom-thief-walk.png`, Buffer.from((await page.evaluate(() => window.__z.strip(10, 30, 10, 5))).split(',')[1], 'base64'));

  /* 2 · the thief PARKED — the idle (breath only) */
  await new Promise(r => setTimeout(r, 400));
  log.idle = await page.evaluate(() => window.__z.cap(70, 'player', 76));
  writeFileSync(`${OUT}/zoom-thief-idle.png`, Buffer.from((await page.evaluate(() => window.__z.strip(10, 30, 10, 5))).split(',')[1], 'base64'));

  /* 3 · the thief's idle_break clip, forced onto the clock */
  log.idleBreak = await page.evaluate(() => { const p = window.SwoobahXLPlay.__play(); p.moveEdgeMs = p.clockMs - 2601; return window.__z.cap(90, 'player', 76); });
  writeFileSync(`${OUT}/zoom-thief-idlebreak.png`, Buffer.from((await page.evaluate(() => window.__z.strip(0, 40, 10, 5))).split(',')[1], 'base64'));

  /* 4 · a ghost walking */
  log.ghostWalk = await page.evaluate(() => window.__z.cap(70, 'ghost0', 88));
  writeFileSync(`${OUT}/zoom-ghost-walk.png`, Buffer.from((await page.evaluate(() => window.__z.strip(10, 30, 10, 5))).split(',')[1], 'base64'));

  /* 5 · a ghost STRIKE (the worst sheet: 12 frames, 54% area change per frame) */
  log.ghostStrike = await page.evaluate(() => { const p = window.SwoobahXLPlay.__play(); p.ghosts[0].strikeAtMs = p.clockMs; return window.__z.cap(70, 'ghost0', 88); });
  writeFileSync(`${OUT}/zoom-ghost-strike.png`, Buffer.from((await page.evaluate(() => window.__z.strip(0, 40, 10, 5))).split(',')[1], 'base64'));

  /* 6 · a ghost SPOOK */
  log.ghostSpook = await page.evaluate(() => { const p = window.SwoobahXLPlay.__play(); p.ghosts[0].spookAtMs = p.clockMs; return window.__z.cap(80, 'ghost0', 88); });
  writeFileSync(`${OUT}/zoom-ghost-spook.png`, Buffer.from((await page.evaluate(() => window.__z.strip(0, 40, 10, 5))).split(',')[1], 'base64'));

  writeFileSync(`${OUT}/zoom.json`, JSON.stringify(log, null, 1));
  const runs = s => { const r = []; let c = 1; for (let i = 1; i < s.length; i++) { if (s[i] === s[i - 1]) c++; else { r.push(c); c = 1; } } r.push(c); return r; };
  for (const [k, v] of Object.entries(log)) {
    if (!Array.isArray(v) || !v[0] || !v[0].tag) { console.log(k, JSON.stringify(v)); continue; }
    const dts = v.slice(1).map(o => o.dt);
    console.log(k.padEnd(12), 'holds', runs(v.map(o => o.tag)).join(''), '| dt avg', +(dts.reduce((a, b) => a + b, 0) / dts.length).toFixed(2));
  }
} catch (e) { console.log('FAILED', e.stack); } finally { await browser.close(); }
