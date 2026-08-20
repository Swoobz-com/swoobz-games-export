/* timshots.mjs — TIM'S STANDING PICTURES, REGENERATED ON WHATEVER IS ON DISK.
 *
 *   node output/depthgrade/timshots.mjs [port]
 *
 * The three positions at 377 CSS px, the causeway close-up at the crop zoom, and
 * the plate at its shipped ink. Nothing is measured here and no verdict is
 * issued: this file exists because the previous round's copies of these images
 * were made ad hoc and have no generator, so "regenerate them on the final
 * build" was not a thing anyone could do. Now it is one command.
 *
 * ── THE TWO SIZES, AND WHY BOTH ────────────────────────────────────────────
 * ATSIZE377 is the size the verdict is taken at (HANDOFF §4.1: judge on
 * ATSIZE377 only) and it is a BOX-DOWN IN LINEAR LIGHT of the device buffer,
 * which is what the phone's compositor does. The 6x crop is INSPECTION and it is
 * NEAREST-NEIGHBOUR off the CSS frame, so a device pixel stays a device pixel and
 * nothing is invented between them.
 *
 * The board render is grab.mjs's — the pinned instrument, S.frame = 0, hunters
 * parked — so these pictures are the same pixels the numbers were taken on. The
 * PLATE shot is separate and is phase `idle`, because `play` draws no banner.
 */
import { serveRepo, launch, warmup, grabOurs, ROOT } from '../pitch/grab.mjs';
import { openPage, savePixels, boxDown, nnUp, crop, blank, blit, label } from '../tilemock2/lib2.mjs';
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, '..', '..', '..');
const PORT = Number(process.argv[2] || 5791);
/* TAG so a BEFORE set and an AFTER set can be produced by the same file off two
 * builds. The previous round's POS-BEFORE-*.png had no generator at all, which
 * is why "regenerate them on the final build" was not a thing anyone could do. */
const TAG = process.env.TIMSHOTS_TAG || 'AFTER';

const GAME = readFileSync(join(ROOT, 'js', 'game.js'), 'utf8');
const WF = (GAME.match(/^ {2}var GRADE_WF {6}= ([0-9.]+);$/m) || [])[1];
const INK = (GAME.match(/^ {2}var PLATE_INK = '(#[0-9a-fA-F]{6})';$/m) || [])[1];
const GH = execSync('git hash-object swoobah-man/js/game.js', { cwd: REPO }).toString().trim();
console.log(`js/game.js blob ${GH}   GRADE_WF ${WF}   PLATE_INK ${INK}`);

/* THE THREE POSITIONS: the SPAWN, grab.mjs's own mid point, and the GATE.
 *
 * MID is `null` — grabOurs's untouched default, so the middle panel is the exact
 * frame every number in this round was measured on. The two ends are served
 * through the SAME one-variable `before` seam, and they move the player to two
 * places the LAYOUT already names (M.PLAYER_SPAWN, M.GATE) rather than
 * re-walking the route: a second copy of grabOurs's BFS is a second thing that
 * can disagree with it, which is this project's recurring defect. */
const MOVE = (c, r) => `var M = window.SwoobahMaze;`
  + `S.player.col = ${c}; S.player.row = ${r};`
  + `S.player.x = ${c} * V.TILE + V.TILE / 2; S.player.y = ${r} * V.TILE + V.TILE / 2;`
  + `S.player.acc = 0; S.player.cornerPx = 0; G.tick(S); V.CAM.zoom(1.62); void M;`;
const WHERE = [
  ['1-SPAWN', 'S.__P = window.SwoobahMaze.PLAYER_SPAWN;' + MOVE('S.__P.col', 'S.__P.row')],
  ['2-MID', null],
  ['3-GATE', 'S.__P = window.SwoobahMaze.GATE;' + MOVE('S.__P.col', 'S.__P.row')],
];

const { server } = serveRepo(PORT);
let browser = null;
try {
  browser = await launch();
  await warmup(browser, PORT);
  const { browser: pb, page: pp } = await openPage();
  try {
    const panels = [];
    for (const [tag, before] of WHERE) {
      const page = await browser.newPage();
      let img;
      try { img = await grabOurs(page, PORT, before); }
      finally { await page.close().catch(() => {}); }
      const at377 = boxDown(img, 3);
      await savePixels(pp, join(HERE, `POS-${TAG}-${tag}.png`), at377);
      panels.push({ tag, at377, img });
      console.log(`POS-${TAG}-${tag}.png  ${at377.w}x${at377.h}`);
    }
    /* the three, side by side, at the size the verdict is taken at */
    {
      const gap = 10, top = 22;
      const W = panels.reduce((a, p) => a + p.at377.w, 0) + gap * (panels.length + 1);
      const H = Math.max(...panels.map((p) => p.at377.h)) + top + gap;
      const c = blank(W, H, [10, 8, 11]);
      let x = gap;
      for (const p of panels) { blit(c, p.at377, x, top); label(c, `${p.tag}  WF ${WF}`, x, 6); x += p.at377.w + gap; }
      await savePixels(pp, join(HERE, TAG === 'AFTER' ? 'TIM-THREE-POSITIONS.png' : `TIM-THREE-POSITIONS-${TAG}.png`), c);
      console.log(`TIM-THREE-POSITIONS.png  ${c.w}x${c.h}`);
    }
    /* THE CAUSEWAY CLOSE-UP. A 60x60 CSS-px window centred on the frame's own
     * middle — which is where the player stands and therefore always a causeway
     * — magnified 6x with nothing invented between the pixels. */
    {
      const mid = panels[1].at377;
      const w = 60, h = 60;
      const cx = (mid.w >> 1) - (w >> 1), cy = (mid.h >> 1) - (h >> 1);
      const six = nnUp(crop(mid, cx, cy, w, h), 6);
      const c = blank(six.w + 20, six.h + 32, [10, 8, 11]);
      blit(c, six, 10, 22);
      label(c, `CAUSEWAY 6X  at 377  WF ${WF}`, 10, 6);
      await savePixels(pp, join(HERE, TAG === 'AFTER' ? 'TIM-CAUSEWAY-6X.png' : `TIM-CAUSEWAY-6X-${TAG}.png`), c);
      console.log(`TIM-CAUSEWAY-6X.png  ${c.w}x${c.h}`);
    }
    /* THE PLATE, at its shipped ink, in the phase that draws it */
    {
      const page = await browser.newPage();
      try {
        await page.setViewport({ width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
        await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
        await page.waitForFunction(() => { const g = window.SwoobahGame; return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast && g.VIEW.CAM); }, { timeout: 30000 });
        const o = await page.evaluate(() => {
          const G = window.SwoobahGame, V = G.VIEW, cv = document.querySelector('canvas');
          const x = cv.getContext('2d', { willReadFrequently: true });
          const shot = (phase) => {
            const S = G.state();
            S.phase = phase; S.paused = false; S.frame = 0;
            if (phase === 'play') S.round.phase = { kind: 'active' };
            V.CAM.zoom(1.62);
            x.clearRect(0, 0, cv.width, cv.height);
            G.render(S);
            return x.getImageData(0, 0, cv.width, cv.height).data;
          };
          const idle = shot('idle'), play = shot('play');
          /* THE PLATE'S RECT, DERIVED: `play` draws no banner and `idle` does, so
           * the pixels that differ between them contain the banner. Nothing is
           * transcribed — a first crop used a guessed fraction of the frame
           * height and cut the plate in half.
           *
           * BUT THE DIFF IS NOT ONLY THE BANNER, and a first pass at this took
           * its bounding box and got a crop 1200 px tall: MEASURED, 297 rows of
           * 1989 differ, and they fall in two clusters — the SWOOBZ wordmark and
           * the HUD at rows 0..~60, and the plate at the bottom. So the rect is
           * the LOWEST CONTIGUOUS BAND of differing rows, which is the banner and
           * cannot be the wordmark. */
          const dirty = new Uint8Array(cv.height);
          const loOf = new Int32Array(cv.height).fill(1e9), hiOf = new Int32Array(cv.height).fill(-1);
          for (let py = 0; py < cv.height; py++) {
            for (let px = 0; px < cv.width; px++) {
              const i = (py * cv.width + px) * 4;
              if (idle[i] === play[i] && idle[i + 1] === play[i + 1] && idle[i + 2] === play[i + 2]) continue;
              dirty[py] = 1;
              if (px < loOf[py]) loOf[py] = px;
              if (px > hiOf[py]) hiOf[py] = px;
            }
          }
          let y1 = -1;
          for (let py = cv.height - 1; py >= 0; py--) if (dirty[py]) { y1 = py; break; }
          let y0 = y1;
          while (y0 > 0 && dirty[y0 - 1]) y0--;
          let x0 = 1e9, x1 = -1;
          for (let py = y0; py <= y1; py++) { if (loOf[py] < x0) x0 = loOf[py]; if (hiOf[py] > x1) x1 = hiOf[py]; }
          /* re-render idle so the buffer handed back is the plate frame */
          const im = shot('idle');
          let s = ''; const CH = 32768;
          for (let i = 0; i < im.length; i += CH) s += String.fromCharCode.apply(null, im.subarray(i, i + CH));
          return { w: cv.width, h: cv.height, b64: btoa(s), rect: [x0, y0, x1, y1] };
        });
        const img = { w: o.w, h: o.h, d: new Uint8ClampedArray(Buffer.from(o.b64, 'base64')) };
        const at377 = boxDown(img, 3);
        await savePixels(pp, join(HERE, `PLATE-AT377-${INK.slice(1)}.png`), at377);
        /* and the plate itself at 4x, off the CSS frame */
        /* the derived rect, in device px, brought down to the 377 frame with a
         * 6 px margin so the rim is inside the crop */
        const s3 = at377.w / o.w, MG = 6;
        const px = Math.max(0, Math.round(o.rect[0] * s3) - MG);
        const py = Math.max(0, Math.round(o.rect[1] * s3) - MG);
        const pw = Math.min(at377.w - px, Math.round((o.rect[2] - o.rect[0]) * s3) + 2 * MG);
        const ph = Math.min(at377.h - py, Math.round((o.rect[3] - o.rect[1]) * s3) + 2 * MG);
        const four = nnUp(crop(at377, px, py, pw, ph), 4);
        const c = blank(four.w + 20, four.h + 32, [10, 8, 11]);
        blit(c, four, 10, 22);
        label(c, `PLATE ${INK}  4X at 377`, 10, 6);
        await savePixels(pp, join(HERE, `PLATE-4X-${INK.slice(1)}.png`), c);
        console.log(`PLATE-AT377-${INK.slice(1)}.png / PLATE-4X-${INK.slice(1)}.png`);
      } finally { await page.close().catch(() => {}); }
    }
  } finally { await pb.close().catch(() => {}); }
} finally {
  if (browser) await browser.close().catch(() => {});
  server.close();
}
