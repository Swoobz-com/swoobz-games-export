/* S45 round 3 — layer vs direct in ONE page (NEW scratch build on 5191), opaque board, per camera clock.
 * Diagnostic: differing px, max |delta|, crops of the worst window (layer | direct | delta x32). */
import puppeteer from 'puppeteer-core';
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { diffStats, sideBySide, worstWindow, heatmapPng } from './_pnglib.mjs';
const SCR = 'C:/Users/Erstr/AppData/Local/Temp/claude/C--Users-Erstr-OneDrive-Bureaublad-swoobz-games-export/c304590e-f361-44bb-a01c-820128fdbfe3/scratchpad';
const OUT = 'output/perf-s45/round3/probe-lightlayer/'; mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const srv = spawn(process.execPath, ['serve.mjs', '5191'], { cwd: SCR + '/new', stdio: 'ignore' });
await sleep(800);
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: false, args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text'], defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
const page = (await browser.pages())[0];
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await page.goto('http://127.0.0.1:5191/boardxl.html?cast=s38' + (process.env.LOADQ || ''), { waitUntil: 'load' });
await page.waitForFunction('window.BOARD_XL_READY === true && window.SwoobahBoardXL.pelletsReady() && window.SwoobahXLPlay.__artReady().all && window.SwoobahXLPlay.__warmReady().ghosts > 0', { timeout: 60000 });
await page.waitForFunction('window.SwoobahBoardXL.lanternsReady()', { timeout: 60000 });
await sleep(1000); await page.evaluate('window.pinDrift(0)'); await sleep(300);
/* READBACK WITHOUT DEMOTING THE GAME CANVAS. getImageData on the screen canvas makes Chrome drop it
 * to software raster after two reads (measured: the third paint differs from the first by 800k px,
 * max 100, on the scaled plate and lantern glows). The game never reads back, so the GPU raster is
 * the truth; the instrument copies the frame through an ImageBitmap into a throwaway canvas and
 * reads THAT. */
const paint = (mode, cam) => page.evaluate(async (mode, cam) => {
  var B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, cv = document.getElementById('screen'), g = cv.getContext('2d');
  B.__lightsMode(mode); P.__pinClock(8000); P.__ghostsVisible(false); B.camClock(cam);
  if (B.driftLive) B.driftLive(mode === 'layer');   /* round 4: the layer path only runs while the drift is declared live */
  if (window.SwoobahXLMobile) window.SwoobahXLMobile.beforeDraw();
  B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() }); P.draw(g); P.__ghostsVisible(true);
  var bm = await createImageBitmap(cv); var sc = document.createElement('canvas'); sc.width = cv.width; sc.height = cv.height;
  var sg = sc.getContext('2d', { willReadFrequently: true }); sg.drawImage(bm, 0, 0); bm.close();
  var d = sg.getImageData(0, 0, cv.width, cv.height), a = new Uint8Array(d.data.buffer), s = '';
  for (var i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000));
  var L = B.__lightsLayer();
  return { w: cv.width, h: cv.height, b64: btoa(s), info: { builds: L.builds, blits: L.blits, direct: L.direct, scaleB: L.scaleB, lag: L.lagPx, w: L.w, h: L.h }, view: { x: B.view.x, y: B.view.y, scale: B.view.scale } };
}, mode, cam);
const SEQ = (process.env.SEQ || 'L,L,D,D,L').split(',');
for (const cam of [0, 3750]) {
  const seq = SEQ.map((m, i) => [m === 'L' ? 'layer' : 'direct', m + (i + 1)]);
  const imgs = {};
  for (const [m, name] of seq) { await paint(m, cam); await sleep(120); const r = await paint(m, cam); imgs[name] = { buf: Buffer.from(r.b64, 'base64'), w: r.w, h: r.h, info: r.info, view: r.view }; console.log(`cam${cam} ${name} ${m} view ${JSON.stringify(r.view)} layer ${JSON.stringify(r.info)}`); }
  const W = imgs[seq[0][1]].w, H = imgs[seq[0][1]].h;
  const pairs = []; for (let i = 1; i < seq.length; i++) { pairs.push([seq[i - 1][1], seq[i][1]]); if (i > 1) pairs.push([seq[0][1], seq[i][1]]); }
  for (const [a, b] of pairs) {
    const st = diffStats(imgs[a].buf, imgs[b].buf, W, H);
    /* split: inside the thief box (spawn region, 744..840 x 500..572 at this viewport) vs outside */
    let inT = 0, outT = 0, maxIn = 0, maxOut = 0;
    for (let i = 0; i < imgs[a].buf.length; i += 4) { const d = Math.max(Math.abs(imgs[a].buf[i]-imgs[b].buf[i]), Math.abs(imgs[a].buf[i+1]-imgs[b].buf[i+1]), Math.abs(imgs[a].buf[i+2]-imgs[b].buf[i+2])); if (!d) continue; const p = i >> 2, x = p % W, y = (p / W) | 0; if (x >= 744 && x < 840 && y >= 500 && y < 572) { inT++; if (d > maxIn) maxIn = d; } else { outT++; if (d > maxOut) maxOut = d; } }
    console.log(`cam${cam} ${a} vs ${b}: ${st.differing} differing px, max |delta| ${st.maxAny} | thief box ${inT} px max ${maxIn} | elsewhere ${outT} px max ${maxOut}`);
    if (st.differing) {
      const ww = worstWindow(imgs[a].buf, imgs[b].buf, W, H, 96, 72);
      writeFileSync(`${OUT}cam${cam}-${a}-vs-${b}-worst4x.png`, sideBySide(imgs[a].buf, imgs[b].buf, W, H, ww[0], ww[1], 96, 72, 4));
      writeFileSync(`${OUT}cam${cam}-${a}-vs-${b}-heat.png`, heatmapPng(imgs[a].buf, imgs[b].buf, W, H));
      console.log(`   worst window ${JSON.stringify(ww)} -> ${OUT}cam${cam}-${a}-vs-${b}-worst4x.png`);
    }
  }
}
await browser.close(); srv.kill();
