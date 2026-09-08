/* _preview-camdrift.mjs -- S38c item 5. THE CAMERA IDLE DRIFT, PHOTOGRAPHED AND MEASURED.
 *
 *   CAM_PORT=5188 node _preview-camdrift.mjs                 # the envelope + the phone check
 *   CAM_PORT=5188 node _preview-camdrift.mjs --pinshot=FILE  # ONE canonical pinDrift(0) capture
 *
 * --pinshot writes a single 1600x900 PNG of a fully determined board: manual walker, ghosts
 * hidden, player parked on [28,23], play clock pinned, window.pinDrift(0). Every input to the
 * picture is fixed, so the same command run against HEAD and against this branch produces two
 * files that must be byte-identical -- that is the item-5 "the pin gives you exactly today's
 * board" proof, and it is a diff of two real captures rather than an argument.
 *
 * The default run reports view.w at four camera clocks across one 15 s period (mean / max /
 * mean / min) and then, on a 390x844 phone with the follow-camera parked on a plate CORNER at
 * the drift MINIMUM, counts bezel pixels on the four edges of the board window: the cover floor
 * must hold through the drift, so the answer has to be zero.
 */
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = Number(process.env.CAM_PORT || 5188);
const OUT = 'output/camdrift-s38/';
const PIN = (process.argv.find((a) => a.startsWith('--pinshot=')) || '').split('=')[1] || null;

let browser;
try {
  if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true });
  browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
  const page = (await browser.pages())[0];
  await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
  await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html', { waitUntil: 'networkidle0' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 40000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all === true', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 40000 });

  /* every input to the picture, fixed */
  await page.evaluate(() => {
    const P = window.SwoobahXLPlay;
    P.__setManual(true);
    P.__ghostsVisible(false);
    P.__resetWalker();
    P.__placeAt(28, 23);
    /* THE PLAY CLOCK IS PINNED DIRECTLY, not through __pinClock, because this capture is run
     * against BOTH trees and __pinClock only exists on the newer one -- reaching for it here left
     * the HEAD capture's clock free-running and its thief drew at a different breath phase, which
     * is 1032 differing pixels in one 33x42 box and has nothing to do with the camera. */
    P.__play().clockMs = 1866;
    window.pinDrift(0);
    P.repaint();
  });

  if (PIN) {
    const url = await page.evaluate('document.querySelector("canvas").toDataURL("image/png")');
    writeFileSync(PIN, Buffer.from(url.split(',')[1], 'base64'));
    console.log('  pinshot -> ' + PIN);
  } else {
    /* ---- the envelope ---- */
    const CLOCKS = [0, 3750, 7500, 11250];
    const rows = await page.evaluate((cl) => {
      const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay;
      const cv = document.querySelector('canvas');
      const out = [];
      for (const t of cl) {
        B.camClock(t); P.repaint();
        out.push({ t: t, mul: B.camDriftZoom(), w: B.view.w, h: B.view.h,
                   baseW: B.view.baseW, x: B.view.x, y: B.view.y,
                   png: cv.toDataURL('image/png') });
      }
      B.camClock(0); P.repaint();
      return out;
    }, CLOCKS);
    const w0 = rows[0].w;
    console.log('  DESKTOP 1600x900 - the drift envelope over one ' +
                (await page.evaluate('window.SwoobahBoardXL.CAM_DRIFT_PERIOD_MS')) + ' ms period');
    console.log('   clock     mul       view.w        vs mean      view.baseW   view.x');
    for (const r of rows) {
      console.log('  ' + String(r.t).padStart(6) + '  ' + r.mul.toFixed(6) + '  ' +
                  r.w.toFixed(3).padStart(10) + '  ' + ((r.w - w0) >= 0 ? '+' : '') +
                  (r.w - w0).toFixed(3).padStart(8) + ' px  ' + r.baseW.toFixed(3).padStart(10) +
                  '  ' + String(r.x).padStart(5));
      writeFileSync(OUT + 'drift-t' + r.t + '.png', Buffer.from(r.png.split(',')[1], 'base64'));
    }
    console.log('  depth ' + (await page.evaluate('window.SwoobahBoardXL.CAM_DRIFT_DEPTH')) +
                ' -> predicted swing +-' + (w0 * 0.005).toFixed(2) + ' px on a ' + w0.toFixed(0) + ' px plate');

    /* ---- the phone: cover floor at the drift MINIMUM, camera on a plate corner ---- */
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
    await new Promise((r) => setTimeout(r, 900));
    const phone = await page.evaluate(() => {
      const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, M = window.SwoobahXLMobile;
      const cv = document.querySelector('canvas');
      const g = cv.getContext('2d', { willReadFrequently: true });
      const corners = [[0, 0], [B.PLATE_W, 0], [B.PLATE_W, B.PLATE_H], [0, B.PLATE_H]];
      const bez = [0x0b, 0x0a, 0x0e];
      const out = [];
      for (const c of corners) {
        if (M && M.__pinCamera) M.__pinCamera(c[0], c[1]); else B.camera({ fx: c[0], fy: c[1] });
        B.camClock(11250);                 /* the drift MINIMUM */
        P.repaint();
        const d = g.getImageData(0, 0, cv.width, cv.height).data;
        let bad = 0;
        const isBez = (i) => Math.abs(d[i] - bez[0]) <= 2 && Math.abs(d[i + 1] - bez[1]) <= 2 && Math.abs(d[i + 2] - bez[2]) <= 2;
        for (let x = 0; x < cv.width; x++) {
          if (isBez((0 * cv.width + x) * 4)) bad++;
          if (isBez(((cv.height - 1) * cv.width + x) * 4)) bad++;
        }
        for (let y = 0; y < cv.height; y++) {
          if (isBez((y * cv.width + 0) * 4)) bad++;
          if (isBez((y * cv.width + cv.width - 1) * 4)) bad++;
        }
        out.push({ corner: c, on: B.camera().on, zoom: B.camera().zoom, mul: B.camDriftZoom(),
                   w: B.view.w, h: B.view.h, cw: cv.width, ch: cv.height, bezelEdgePx: bad });
      }
      if (M && M.__pinCamera) M.__pinCamera(null);
      B.camClock(0); P.repaint();
      return out;
    });
    console.log('');
    console.log('  PHONE 390x844 DPR2 - the cover floor at the drift MINIMUM (mul ' +
                phone[0].mul.toFixed(6) + '), camera parked on each plate corner');
    for (const p of phone) {
      console.log('   corner [' + p.corner + '] cam.on ' + p.on + ' zoom ' + p.zoom.toFixed(4) +
                  ' · plate ' + p.w.toFixed(1) + 'x' + p.h.toFixed(1) + ' vs window ' + p.cw + 'x' + p.ch +
                  ' · BEZEL PIXELS ON THE EDGES: ' + p.bezelEdgePx);
    }
    console.log('  -> ' + OUT + 'drift-t{0,3750,7500,11250}.png');
  }
} catch (e) {
  console.error('  ' + (e && e.stack || e));
  process.exitCode = 1;
} finally { if (browser) await browser.close(); }
