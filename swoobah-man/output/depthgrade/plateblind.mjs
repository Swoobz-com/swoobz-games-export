/* plateblind.mjs — THE PLATE'S COLOUR-LAW ARITHMETIC, RE-PROVEN AT A NEW INK,
 * AND THE NAMED BLIND SPOT RE-MEASURED.
 *
 *   node output/depthgrade/plateblind.mjs [port]
 *
 * HANDOFF §4.4 records a NAMED blind spot: an art-side pure black underneath the
 * PLACE-A-BET plate is invisible to output/dots/measure.mjs's colour law, over
 * the ~7% of its ROI that the plate covers. That entry was measured against
 * PLATE_INK #0b0709. Tim's call moves the ink to #2d1c28, so the entry's
 * FIGURES have to be re-measured — a blind spot with a name is fine, a blind
 * spot with a stale number is not (HANDOFF learning ⑨).
 *
 * ── WHAT THIS FILE MEASURES, AND WHAT IT REFUSES TO ────────────────────────
 * It does NOT re-implement the colour law. `lumB` and `hsv` are IMPORTED from
 * output/tilemock2/lib2.mjs — the same module output/dots/measure.mjs imports —
 * so the arm applied here and the arm in the gate are the same function. The
 * gate itself is still run separately and quoted; nothing here replaces it.
 *
 * ── THE INJECTION, AND WHY IT IS DONE THIS WAY ─────────────────────────────
 * The question is "can the check SEE a defect the ART painted at position X".
 * The plate is filled at globalAlpha 0.9 OVER the board, and Chrome quantises
 * that to an 8-bit alpha of 230, so an art-side pixel `a` under the plate
 * reaches the frame as
 *
 *      composite(a) = round( ink * 230/255  +  a * 25/255 )
 *
 * — an arithmetic identity, not a model. The injection therefore writes
 * `composite(a)` into the frame inside the plate and `a` itself outside it, and
 * both are pushed through the identical arm. That is faithful without needing a
 * render hook that paints under an overlay, and the identity is CHECKED against
 * the real render: the darkest plate-fill pixel in the frame must equal
 * composite(0) to within a byte, or the identity is wrong and the run says so.
 *
 * Three inks are measured: the value shipping before this round (#0b0709), the
 * value shipping after it (#2d1c28), and #000000 — the value the plate must
 * never go back to, kept as the control that makes the arm go red.
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';
import { PIN_ARGS, CHROME } from '../pitch/grab.mjs';
import { lumB, hsv, isLavaPx } from '../tilemock2/lib2.mjs';
import { cc } from '../tilemock2/metric.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const REPO = join(ROOT, '..');
const PORT = Number(process.argv[2] || 5771);

/* the ink the file currently carries, read rather than assumed */
const GAME = await readFile(join(ROOT, 'js', 'game.js'), 'utf8');
const INK_RE = /^ {2}var PLATE_INK = '(#[0-9a-fA-F]{6})';$/m;
const m0 = GAME.match(INK_RE);
if (!m0) { console.error('PLATE_INK source line not matched'); process.exit(1); }
const SHIPPED_INK = m0[1];
/* MARKER is not a candidate ink. It exists only to LOCALISE the plate: the set
 * of pixels that change when the ink changes IS the plate's fill, by
 * definition, and a bounding box built that way cannot be out of date the way a
 * transcribed rect can. A first version of this file tried to find the rect by
 * matching composite(0) and found nothing — because the board under the plate
 * is not black everywhere, so most plate pixels are brighter than composite(0).
 * That miss is what produced this method. */
const MARKER = '#00ff00';
const INKS = ['#0b0709', '#2d1c28', '#000000'];

import { renderTilePx } from '../ruler/ruler.mjs';
const ROI_PX = 700;                           // measure.mjs's own ROI
/* ── ✗ STRUCK 2026-08-22 — RETIRED, NOT DELETED ─────────────────────────────
 *      const PXT = 50;
 * PXT here is a RENDER TARGET, not a ruler: "render our board so a MID-BOARD
 * cell comes out 50 device px", devW = round(PXT / per * V.W), where `per` is
 * read out of the LIVE camera solve. That is a free choice of output resolution
 * and this round's published numbers are only reproducible at it, SO THE VALUE
 * DOES NOT MOVE — only its provenance does. It now comes from output/ruler/
 * ruler.mjs's board-keyed registry, so the compact ~28x31 map candidate THROWS
 * here instead of silently inheriting the 25x50 board's number.
 * RULER SWEEP, 2026-08-22 — output/ruler/SWEEP.txt. */
const PXT = renderTilePx('25x50', 'depthgrade/plateblind.mjs');   // = 50, DERIVED from the registry
const ALPHA8 = 230;                           // Chrome's quantisation of 0.9
const hx = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
const comp = (ink, a) => hx(ink).map((v, i) => Math.round((v * ALPHA8 + a[i] * (255 - ALPHA8)) / 255));
const wcag = (L1, L2) => (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);

const out = [];
const LAVA = {};
const say = (s = '') => { out.push(s); console.log(s); };

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };

let SERVE_INK = SHIPPED_INK;
const server = createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
    if (rel === '/') rel = '/index.html';
    const f = join(ROOT, normalize(rel).replace(/^([/\\])+/, ''));
    if (!f.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    if (f === join(ROOT, 'js', 'game.js')) {
      res.writeHead(200, { 'content-type': TYPES['.js'], 'cache-control': 'no-store' });
      res.end(SERVE_INK === SHIPPED_INK ? GAME : GAME.replace(INK_RE, `  var PLATE_INK = '${SERVE_INK}';`));
      return;
    }
    const b = await readFile(f);
    res.writeHead(200, { 'content-type': TYPES[extname(f).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(b);
  } catch { res.writeHead(404).end('no'); }
}).listen(PORT);

/* ── THE ARM, IMPORTED NOT TRANSCRIBED ─────────────────────────────────────
 * The three counts output/dots/measure.mjs's colour-law block computes, over an
 * arbitrary RGBA buffer. Same lumB, same hsv, same thresholds, same source. */
function laws(d, n) {
  let bi = -1, bY = -1, cyan = 0, pureK = 0, pureW = 0;
  for (let i = 0; i < n; i++) {
    const o = i * 4, r = d[o], g = d[o + 1], b = d[o + 2];
    const yy = lumB(r, g, b);
    if (yy > bY) { bY = yy; bi = i; }
    const t = hsv(r, g, b);
    if (t.h >= 160 && t.h <= 200 && t.s > 0.25 && t.v > 0.20) cyan++;
    if (r === 0 && g === 0 && b === 0) pureK++;
    if (r === 255 && g === 255 && b === 255) pureW++;
  }
  const hex = '#' + [0, 1, 2].map((k) => d[bi * 4 + k].toString(16).padStart(2, '0')).join('');
  return { hex, bY, cyan, pureK, pureW };
}

const HEAD = execSync('git rev-parse HEAD', { cwd: REPO }).toString().trim();
const GH = execSync('git hash-object swoobah-man/js/game.js', { cwd: REPO }).toString().trim();
const MH = execSync('git hash-object swoobah-man/output/dots/measure.mjs', { cwd: REPO }).toString().trim();

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: [...PIN_ARGS], protocolTimeout: 600000 });
try {
  /* the discarded warm-up */
  { const w = await browser.newPage();
    await w.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
    await w.waitForFunction(() => { const g = window.SwoobahGame; return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast); }, { timeout: 30000 });
    await w.evaluate(() => { const cv = document.querySelector('canvas'); cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, cv.width, cv.height); });
    await w.close(); }

  say('THE PLATE — colour-law arithmetic re-proven, and the named blind spot re-measured');
  say('='.repeat(86));
  say(`repo HEAD          ${HEAD}`);
  say(`js/game.js blob    ${GH}   (PLATE_INK on disk: ${SHIPPED_INK})`);
  say(`measure.mjs blob   ${MH}   NOT RUN HERE and NOT EDITED — its arm is imported`);
  say(`geometry           measure.mjs's own: ROI ${ROI_PX}x${ROI_PX}, a mid-board cell at ${PXT} device px`);
  say(`alpha              globalAlpha 0.9 -> 8-bit ${ALPHA8};  composite(a) = round(ink*${ALPHA8}/255 + a*${255 - ALPHA8}/255)`);
  say('');

  const grab = async (ink, play = false) => {
    SERVE_INK = ink;
    const page = await browser.newPage();
    try {
      await page.evaluateOnNewDocument((p) => { window.__PLAY = p; }, play);
      await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
      await page.waitForFunction(() => { const g = window.SwoobahGame; return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast); }, { timeout: 30000 });
      const r = await page.evaluate(async (ROI_PX, PXT) => {
        const G = window.SwoobahGame, V = G.VIEW;
        const z = V.CAM.zoom();
        const per = (V.povX(1, V.ROWS / 2 + 0.5) - V.povX(0, V.ROWS / 2 + 0.5));
        const devW = Math.round(PXT / per * V.W);
        const cv = document.createElement('canvas');
        cv.width = devW; cv.height = Math.round(devW * V.H / V.W);
        const x = cv.getContext('2d', { willReadFrequently: true });
        G.__setContextsForTest(x, cv);
        V.CAM.zoom(z);
        const s = G.newGame();                     // newGame() is phase `idle` — the plate frame
        s.player.x = 12 * V.TILE + V.TILE / 2;
        s.player.y = 25 * V.TILE + V.TILE / 2;
        if (window.__PLAY) { s.phase = 'play'; s.round.phase = { kind: 'active' }; }
        x.clearRect(0, 0, cv.width, cv.height);
        G.render(s);
        const cx = (cv.width - ROI_PX) >> 1, cy = Math.round(cv.height * 0.20);
        const d = x.getImageData(cx, cy, ROI_PX, ROI_PX);
        let bin = ''; const CH = 32768;
        for (let i = 0; i < d.data.length; i += CH) bin += String.fromCharCode.apply(null, d.data.subarray(i, i + CH));
        /* THE PLATE'S RECT, from the renderer's own numbers, in DEVICE px and
         * then in ROI coordinates. `banner()` draws roundRect(VIEW_W/2 - 46,
         * y - 9, 92, lines*10+6, 2.2) with two lines in the idle phase. */
        const k = cv.width / V.W;
        return { b64: btoa(bin), devW: cv.width, devH: cv.height, cx, cy, k, VIEW_W: V.W };
      }, ROI_PX, PXT);
      return { r, D: new Uint8ClampedArray(Buffer.from(r.b64, 'base64')) };
    } finally { await page.close().catch(() => {}); }
  };

  const N = ROI_PX * ROI_PX;
  /* ── LOCALISE THE PLATE ONCE, BY DIFFERENCE ──────────────────────────────
   * Two renders that differ in the ink alone; the pixels that move ARE the
   * plate's fill. The bounding box of that set is the rect. Nothing is
   * transcribed and nothing can go stale. */
  const A0 = await grab('#0b0709');
  const A1 = await grab(MARKER);
  const mask = new Uint8Array(N);
  let mx0 = 1e9, mx1 = -1, my0 = 1e9, my1 = -1, maskN = 0;
  for (let i = 0; i < N; i++) {
    const o = i * 4;
    if (A0.D[o] !== A1.D[o] || A0.D[o + 1] !== A1.D[o + 1] || A0.D[o + 2] !== A1.D[o + 2]) {
      mask[i] = 1; maskN++;
      const x = i % ROI_PX, y = (i / ROI_PX) | 0;
      if (x < mx0) mx0 = x; if (x > mx1) mx1 = x;
      if (y < my0) my0 = y; if (y > my1) my1 = y;
    }
  }
  const found = maskN > 0;
  const boxN = found ? (mx1 - mx0 + 1) * (my1 - my0 + 1) : 0;
  say(`── THE PLATE, LOCALISED BY DIFFERENCE (#0b0709 vs the marker ${MARKER})`);
  say(`   pixels the ink controls   ${maskN}`);
  say(`   bounding box in the ROI   x ${mx0}..${mx1}  y ${my0}..${my1}   = ${boxN} px = ${(100 * boxN / N).toFixed(2)}% of the ${ROI_PX}x${ROI_PX} ROI`);
  say(`   ROI origin in the frame   ${A0.r.cx},${A0.r.cy}  of a ${A0.r.devW}x${A0.r.devH} canvas`);
  say(`   THE BLIND SPOT IS THE BOX, not the fill: an art-side defect anywhere`);
  say(`   under the plate is composited, including under the text and the rim.`);
  /* THE BOARD UNDER THE PLATE, from the PLAY frame — `play` draws no banner, so
   * the same rect of the same board is readable with nothing over it. This is
   * what makes "the brightest surface the type sits on" an exact quantity
   * instead of the brightest ink-controlled pixel, which is the TEXT'S OWN
   * antialiasing (it moves with the ink, so the difference mask contains it). */
  const PLAY = await grab('#0b0709', true);
  let bBoard = [0, 0, 0], bBoardY = -1;
  for (let y = my0; y <= my1; y++) for (let x = mx0; x <= mx1; x++) {
    const o = (y * ROI_PX + x) * 4;
    const Y = lumB(PLAY.D[o], PLAY.D[o + 1], PLAY.D[o + 2]);
    if (Y > bBoardY) { bBoardY = Y; bBoard = [PLAY.D[o], PLAY.D[o + 1], PLAY.D[o + 2]]; }
  }
  say(`   brightest BOARD px under the box, read off the PLAY frame (no banner): (${bBoard.join(', ')})  Ylin ${bBoardY.toFixed(4)}`);
  say('');

  for (const ink of INKS) {
    const { D } = await grab(ink);
    const c0 = comp(ink, [0, 0, 0]);
    const plateN = boxN;
    const [x0, x1, y0, y1] = [mx0, mx1, my0, my1];

    /* the darkest and brightest INK-CONTROLLED pixel actually in the frame */
    let dk = [255, 255, 255], br = [0, 0, 0], dkY = 1e9, brY = -1;
    if (found) {
      for (let i = 0; i < N; i++) {
        if (!mask[i]) continue;
        const o = i * 4;
        const Y = lumB(D[o], D[o + 1], D[o + 2]);
        if (Y < dkY) { dkY = Y; dk = [D[o], D[o + 1], D[o + 2]]; }
        if (Y > brY) { brY = Y; br = [D[o], D[o + 1], D[o + 2]]; }
      }
    }

    const base = laws(D, N);
    say(`── PLATE_INK ${ink}${ink === SHIPPED_INK ? '   <- the value on disk' : ''}`);
    say(`   ink bytes                 (${hx(ink).join(', ')})`);
    say(`   MINIMUM-SAFE ARITHMETIC   composite over a board value of 0 = (${c0.join(', ')})`);
    say(`                             margin over byte 0, per channel     ${c0.join(' / ')}   (2 per channel is what the check needs)`);
    say(`                             tightest channel ${['R', 'G', 'B'][c0.indexOf(Math.min(...c0))]} at ${Math.min(...c0)}`);
    if (found) {
      say(`   plate rect in the ROI     x ${x0}..${x1}  y ${y0}..${y1}   ${plateN} px = ${(100 * plateN / N).toFixed(2)}% of the ROI`);
      say(`   darkest plate-fill px     (${dk.join(', ')})   vs composite(0) (${c0.join(', ')})  -> `
        + (Math.max(...dk.map((v, i) => Math.abs(v - c0[i]))) <= 1 ? 'IDENTITY HOLDS' : `off by ${Math.max(...dk.map((v, i) => Math.abs(v - c0[i])))} — the board is not at 0 there`));
      say(`   brightest plate-fill px   (${br.join(', ')})   Ylin ${brY.toFixed(5)}`);
    } else say(`   plate rect                NOT FOUND in the ROI — the ROI and the plate do not overlap at this ink`);

    /* ── TEXT CONTRAST, against both ends of the surface the type sits on ─── */
    const Ltext = lumB(0xe8, 0xec, 0xf1), Ldim = lumB(0x9a, 0xa3, 0xb2);
    const cWorst = comp(ink, bBoard);            // the plate over the brightest board px under it
    say(`   TEXT contrast — the surface is the plate FILL, so its two ends are`);
    say(`     composite(0) (${c0.join(', ')}) and composite(brightest board) (${cWorst.join(', ')})`);
    say(`     #e8ecf1 PAL.text     ${wcag(Ltext, lumB(...c0)).toFixed(2)}:1 best   ${wcag(Ltext, lumB(...cWorst)).toFixed(2)}:1 WORST  -> ${wcag(Ltext, lumB(...cWorst)) >= 4.5 ? 'PASS' : 'FAIL'}`);
    say(`     #9aa3b2 PAL.textDim  ${wcag(Ldim, lumB(...c0)).toFixed(2)}:1 best   ${wcag(Ldim, lumB(...cWorst)).toFixed(2)}:1 WORST  -> ${wcag(Ldim, lumB(...cWorst)) >= 4.5 ? 'PASS' : 'FAIL'}`);
    say(`     project bar: 4.5:1 body / 3:1 UI  (docs/PALETTE.md §4, WCAG 2.2)`);

    /* ── IS THE PLATE A NEW SUBJECT FOR isLavaPx / THE POOL PROMOTION? ────── */
    const inkLava = isLavaPx(...hx(ink)), c0Lava = isLavaPx(...c0);
    const t0 = hsv(...c0);
    say(`   isLavaPx(ink)             ${inkLava}   ·  isLavaPx(composite over 0) ${c0Lava}`);
    say(`                             composite hsv h ${t0.h.toFixed(1)}deg s ${t0.s.toFixed(3)} v ${t0.v.toFixed(3)}  ·  Ylin ${lumB(...c0).toFixed(4)}`);
    say(`                             classifier wants Y > 0.09 AND hue 0..60 AND sat > 0.35`);
    {
      /* and the SAME test over every plate pixel of the real frame, plus the
       * pool promotion the ember rim was refused for: a warm component > 400 px */
      const warm = new Uint8Array(N);
      let roiWarm = 0, maskWarm = 0, boxWarm = 0;
      for (let i = 0; i < N; i++) {
        const o = i * 4;
        warm[i] = isLavaPx(D[o], D[o + 1], D[o + 2]) ? 1 : 0;
        if (warm[i]) { roiWarm++; if (mask[i]) maskWarm++; }
      }
      if (found) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (warm[y * ROI_PX + x]) boxWarm++;
      const { lab, sizes } = cc(warm, ROI_PX, ROI_PX);
      let poolInMask = 0, roiPool = 0, nPools = 0;
      const seen = new Set();
      for (let i = 0; i < N; i++) {
        if (!warm[i] || sizes[lab[i]] <= 400) continue;
        roiPool++; if (mask[i]) poolInMask++;
        if (!seen.has(lab[i])) { seen.add(lab[i]); nPools++; }
      }
      say(`   isLavaPx over the frame   whole ROI ${roiWarm} warm px in ${nPools} POOLs (${roiPool} px)`);
      say(`                             inside the plate BOX ${boxWarm}  ·  on INK-CONTROLLED px ${maskWarm}  ·  those promoted to a POOL ${poolInMask}`);
      LAVA[ink] = { roiWarm, boxWarm, maskWarm, poolInMask, nPools, roiPool };
    }

    /* ── THE INJECTIONS ────────────────────────────────────────────────────
     * 40x40 = 1600 px of art-side defect, placed once OUTSIDE the plate and
     * once UNDER it, through the identical arm. */
    const PATCH = 40;
    const inject = (colour, under) => {
      const copy = new Uint8ClampedArray(D);
      const val = under ? comp(ink, colour) : colour;
      /* UNDER: centred in the plate's own bounding box, and clipped to it, so
       * every injected pixel is genuinely under the plate. OUTSIDE: the top-left
       * of the ROI, which the box is asserted to be clear of. */
      let w = PATCH, h = PATCH, px = 20, py = 20;
      if (under) {
        if (!found) return null;
        w = Math.min(PATCH, x1 - x0 - 1); h = Math.min(PATCH, y1 - y0 - 1);
        px = ((x0 + x1) >> 1) - (w >> 1); py = ((y0 + y1) >> 1) - (h >> 1);
      } else if (!(20 + PATCH <= x0 || 20 >= x1 || 20 + PATCH <= y0 || 20 >= y1)) {
        return { overlap: true };
      }
      let n = 0;
      for (let y = py; y < py + h; y++) for (let x = px; x < px + w; x++) {
        const o = (y * ROI_PX + x) * 4;
        copy[o] = val[0]; copy[o + 1] = val[1]; copy[o + 2] = val[2]; n++;
      }
      return { L: laws(copy, N), n, val, at: [px, py, w, h] };
    };
    const CASES = [['pure #000000', [0, 0, 0]], ['pure #FFFFFF', [255, 255, 255]], ['cyan #00F0FF', [0, 240, 255]]];
    say(`   INJECTION — ${PATCH}x${PATCH} px of art-side defect, same arm, both placements`);
    say(`     what                 where     what the frame gets   cyan / black / white   arm`);
    say(`     baseline, no injection                               `
      + `${String(base.cyan).padStart(4)} /${String(base.pureK).padStart(6)} /${String(base.pureW).padStart(6)}   `
      + `${base.cyan === 0 && base.pureK === 0 && base.pureW === 0 ? 'GREEN' : 'RED'}`);
    for (const [nm, colour] of CASES) {
      for (const under of [false, true]) {
        const R2 = inject(colour, under);
        if (!R2) { say(`     ${nm.padEnd(20)} ${(under ? 'UNDER' : 'OUTSIDE').padEnd(9)} (no plate in the ROI)`); continue; }
        if (R2.overlap) { say(`     ${nm.padEnd(20)} OUTSIDE   ABORTED — the OUTSIDE patch overlaps the plate box`); continue; }
        const red = !(R2.L.cyan === 0 && R2.L.pureK === 0 && R2.L.pureW === 0);
        const t = hsv(...R2.val);
        say(`     ${nm.padEnd(20)} ${(under ? 'UNDER' : 'OUTSIDE').padEnd(9)} (${R2.val.join(',').padEnd(11)}) ${String(R2.n).padStart(5)}px  `
          + `${String(R2.L.cyan).padStart(4)} /${String(R2.L.pureK).padStart(6)} /${String(R2.L.pureW).padStart(6)}   `
          + `${red ? 'RED  ' : 'GREEN'}  ${under ? (red ? '<- SEEN' : '<- HIDDEN, this is the blind spot') : (red ? '<- seen, the control fires' : '<- CONTROL BROKEN')}`);
        if (under) say(`       ${' '.repeat(18)} the composite's own hsv: h ${t.h.toFixed(1)}deg  s ${t.s.toFixed(3)}  v ${t.v.toFixed(3)}`
          + `   [cyan arm wants h 160..200 AND s>0.25 AND v>0.20]`);
      }
    }
    say(`   brightest pixel arm       ${base.hex} at Ylin ${base.bY.toFixed(4)}  [ceiling 0.7769]  -> ${base.bY <= 0.7769 + 1e-4 ? 'PASS' : 'FAIL'}`);
    say('');
  }
} finally {
  await browser.close().catch(() => {});
  server.close();
}
writeFileSync(join(HERE, 'PLATEBLIND.txt'), out.join('\n') + '\n');
console.log('\n-> output/depthgrade/PLATEBLIND.txt');
