/* top-lane + portrait follow-cam check: node edge.mjs <label> [override.js] */
import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json');
const puppeteer = require('puppeteer-core');
const HERE = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/thief-anchor-20261113/';
const label = process.argv[2], override = process.argv[3] ? fs.readFileSync(process.argv[3], 'utf8') : null;
const OUT = HERE + label + '/'; fs.mkdirSync(OUT, { recursive: true });
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--use-gl=angle', '--use-angle=gl'] });
const res = {};
try {
  for (const [vk, vp] of [['desk', { width: 1600, height: 900, deviceScaleFactor: 1 }], ['phone', { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true }]]) {
    for (const [uk, url] of [['env', 'http://localhost:5470/boardxl.html?env=new'], ['def', 'http://localhost:5470/boardxl.html']]) {
      const p = await b.newPage(); await p.setViewport(vp);
      if (override) { await p.setRequestInterception(true); p.on('request', (q) => { if (/\/js\/xlplay\.js(\?|$)/.test(q.url())) q.respond({ status: 200, contentType: 'application/javascript', body: override }); else q.continue(); }); }
      await p.goto(url, { waitUntil: 'load', timeout: 120000 });
      await p.waitForFunction(() => window.SwoobahXLPlay && SwoobahXLPlay.__artReady().all, { timeout: 120000 });
      await new Promise((r) => setTimeout(r, 2000));
      await p.evaluate(async () => { await SwoobahXLPlay.startRound(); window.pinDrift(0); SwoobahXLPlay.__setManual(true); SwoobahXLPlay.__ghostsVisible(false); });
      for (const [sk, cell, cheer] of [['top', [13, 1], false], ['top-celebrate', [13, 1], true], ['bottom', [13, 27], false]]) {
        const r = await p.evaluate((cell, cheer) => {
          const P = SwoobahXLPlay, pl = P.__play(); P.__placeAt(cell[0], cell[1]); P.update(8);
          pl.hitAtMs = -1e9; pl.celebrateAtMs = cheer ? pl.clockMs - 500 : -1e9; pl.moveEdgeMs = pl.clockMs;
          for (let i = 0; i < 60; i++) P.update(8);   // let a follow cam settle on its own step
          pl.celebrateAtMs = cheer ? pl.clockMs - 500 : -1e9;
          P.repaint();
          const c = document.querySelector('canvas'), rc = c.getBoundingClientRect(), pos = P.__pos(), s = P.__cellPx(cell[0], cell[1]);
          const k = rc.height / c.height;
          const headY = (pos[1] - (P.PLAYER_ART_LIFT_CELLS + P.PLAYER_ART_RADIUS_CELLS * 111 / 128) * s) * k;   // union box top (fit top)
          return { portrait: document.body.classList.contains('is-portrait'), canvasTopCss: rc.top, cellYcss: +(rc.top + pos[1] * k).toFixed(1), fitTopCss: +(rc.top + headY).toFixed(1), cellCss: +(s * k).toFixed(2), clip: P.__playerClip() };
        }, cell, cheer);
        await new Promise((r) => setTimeout(r, 400));
        await p.screenshot({ path: OUT + `edge-${vk}-${uk}-${sk}.png` });
        res[`${vk}-${uk}-${sk}`] = r; console.log(vk, uk, sk, JSON.stringify(r));
      }
      await p.close();
    }
  }
} finally { await b.close(); }
fs.writeFileSync(OUT + 'EDGE.json', JSON.stringify(res, null, 1));
