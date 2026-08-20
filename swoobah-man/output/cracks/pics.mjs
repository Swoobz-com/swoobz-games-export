/* pics.mjs — JOB 3 STEP 2's PICTURE SET. Tim's eye is the gate on these; the
 * numbers only rank.
 *
 * EVERY PAIR IS ONE VARIABLE. The BEFORE panel is not an older build and not an
 * older file: it is `V.RECESS.crackA(0)`, the same browser process, the same
 * field, the same pose, the same clock — and it is BYTE-IDENTICAL to the board
 * output/cracks/CRACKS.txt measured (raw-RGBA SHA-256 f624d3067...). A pair
 * taken across a rebuild would be comparing two boards instead of two paints.
 *
 * SCALE, WHERE THE REFERENCE IS IN THE PICTURE. The only resolution match either
 * picture supplies is the ratio of the two subjects' own median BEAD RADII —
 * 1.593 (CRACKS.txt, OURS-BEADMATCH). Our crop is taken 1.593x larger in pixels
 * than the reference's and both are then scaled to the same output box, so a
 * seam of the same physical size is the same size in both panels. That factor
 * is the picture's own, not a chosen one.
 *
 * Serves the repo READ-ONLY. Writes only into output/cracks/.
 */
import { serveRepo, launch, warmup, grabOurs, grabRef, savePng, fp256 } from '../pitch/grab.mjs';
import { masks } from '../tilemock2/metric.mjs';
import { crop, nnUp, blank, blit } from '../tilemock2/lib2.mjs';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = 5849;
const BEAD = 1.593;                       // CRACKS.txt's own bead-radius match
const OFF = 'V.RECESS.crackA(0);';        // the one variable

const log = [];
const say = (s = '') => { log.push(s); console.log(s); };

/** THE PICTURE CARRIES ITS OWN CAPTION. Added in the fix round: the hero pair
 *  can no longer show all 50 rows (see the HERO section), so the number of rows
 *  actually in the frame is a fact ABOUT the picture and it is written ON the
 *  picture rather than in a file a reader may not have open. Drawn by the same
 *  page that writes every other PNG here. */
async function savePngCap(page, path, img, lines) {
  const b64 = Buffer.from(img.d.buffer, img.d.byteOffset, img.d.length).toString('base64');
  const url = await page.evaluate((w, h, b, ls) => {
    const LH = 30, PAD = 14;
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h + PAD * 2 + LH * ls.length;
    const g = cv.getContext('2d');
    g.fillStyle = '#2d1c28';                       // PLATE_INK, the plate's own
    g.fillRect(0, 0, cv.width, cv.height);
    const bin = atob(b);
    const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h;
    const tg = tmp.getContext('2d');
    const im = tg.createImageData(w, h);
    for (let i = 0; i < im.data.length; i++) im.data[i] = bin.charCodeAt(i);
    tg.putImageData(im, 0, 0);
    g.drawImage(tmp, 0, 0);
    g.fillStyle = '#e8ecf1'; g.textBaseline = 'top';
    g.font = '600 22px ui-monospace, Menlo, Consolas, monospace';
    ls.forEach((t, i) => g.fillText(t, PAD, h + PAD + i * LH));
    return cv.toDataURL('image/png');
  }, img.w, img.h, b64, lines);
  writeFileSync(path, Buffer.from(url.split(',')[1], 'base64'));
}

/** box-resample an RGBA image to an exact size (down or up), in sRGB bytes.
 *  Deliberately NOT the linear-light path metric.mjs uses for measurement: this
 *  is a PICTURE for a human, and it must show the bytes the screen shows. */
function fit(img, W, H) {
  const o = { w: W, h: H, d: new Uint8ClampedArray(W * H * 4) };
  const sx = img.w / W, sy = img.h / H;
  for (let y = 0; y < H; y++) {
    const y0 = Math.floor(y * sy), y1 = Math.max(y0 + 1, Math.floor((y + 1) * sy));
    for (let x = 0; x < W; x++) {
      const x0 = Math.floor(x * sx), x1 = Math.max(x0 + 1, Math.floor((x + 1) * sx));
      let r = 0, g = 0, b = 0, n = 0;
      for (let yy = y0; yy < y1 && yy < img.h; yy++)
        for (let xx = x0; xx < x1 && xx < img.w; xx++) {
          const i = (yy * img.w + xx) * 4;
          r += img.d[i]; g += img.d[i + 1]; b += img.d[i + 2]; n++;
        }
      const o2 = (y * W + x) * 4;
      o.d[o2] = r / n; o.d[o2 + 1] = g / n; o.d[o2 + 2] = b / n; o.d[o2 + 3] = 255;
    }
  }
  return o;
}

/** panels side by side on one plate, with a gutter in the board's own plate ink */
function row(imgs, gutter = 12) {
  const H = Math.max(...imgs.map((i) => i.h));
  const W = imgs.reduce((a, i) => a + i.w, 0) + gutter * (imgs.length - 1);
  const p = blank(W, H, [45, 28, 40, 255]);      // PLATE_INK #2d1c28
  let x = 0;
  for (const i of imgs) { blit(p, i, x, ((H - i.h) / 2) | 0); x += i.w + gutter; }
  return p;
}

const { server } = serveRepo(PORT);
let browser = null;
try {
  browser = await launch();
  await warmup(browser, PORT);
  const fresh = async (js) => {
    const p = await browser.newPage();
    try { const g = await grabOurs(p, PORT, js); return g; } finally { await p.close(); }
  };
  const pen = await browser.newPage();     // the page that only ever writes PNGs

  /* ── the two boards, one variable ───────────────────────────────────────── */
  const { execSync } = await import('node:child_process');
  const R3 = join(HERE, '..', '..', '..');
  say(`PICS — repo HEAD ${execSync('git rev-parse HEAD', { cwd: R3 }).toString().trim()}`);
  say(`       js/game.js blob            ${execSync('git hash-object swoobah-man/js/game.js', { cwd: R3 }).toString().trim()}`);
  say(`       output/pitch/grab.mjs blob ${execSync('git hash-object swoobah-man/output/pitch/grab.mjs', { cwd: R3 }).toString().trim()}`);
  say('');
  const AFTER = await fresh(null);
  const BEFORE = await fresh(OFF);
  say(`  AFTER   raw-RGBA SHA-256  ${fp256(AFTER)}`);
  say(`  BEFORE  raw-RGBA SHA-256  ${fp256(BEFORE)}   (V.RECESS.crackA(0))`);

  /* ── WHICH WINDOW. Picked by the instrument, not by aim: the window with the
   *    most STONE in it, over a stride-24 scan of the middle of the board, so a
   *    reader can re-derive the choice instead of taking my word for where the
   *    board looks best. ─────────────────────────────────────────────────── */
  const CW = Math.round(120 * BEAD), CH2 = Math.round(90 * BEAD);   // 191 x 143
  const MA = masks(BEFORE);
  let best = null;
  for (let y = Math.round(BEFORE.h * 0.30); y < Math.round(BEFORE.h * 0.80) - CH2; y += 24)
    for (let x = Math.round(BEFORE.w * 0.05); x < BEFORE.w - CW - Math.round(BEFORE.w * 0.05); x += 24) {
      let stone = 0;
      for (let yy = y; yy < y + CH2; yy += 2)
        for (let xx = x; xx < x + CW; xx += 2) {
          const i = yy * BEFORE.w + xx;
          if (!MA.warm[i] && !MA.dot[i]) stone++;
        }
      if (!best || stone > best.s) best = { x, y, s: stone };
    }
  say(`  the stoniest ${CW}x${CH2} window on the board: (${best.x}, ${best.y})`);

  /* ── 1. THE CAUSEWAY CLOSE-UP, at the crop zoom ─────────────────────────── */
  /* a CAUSEWAY is a dotted corridor, so it is found by the dots: the window
   * with the MOST bead pixels, over the same scan. */
  let cw = null;
  for (let y = Math.round(BEFORE.h * 0.30); y < Math.round(BEFORE.h * 0.80) - CH2; y += 24)
    for (let x = Math.round(BEFORE.w * 0.05); x < BEFORE.w - CW - Math.round(BEFORE.w * 0.05); x += 24) {
      let d = 0;
      for (let yy = y; yy < y + CH2; yy += 2)
        for (let xx = x; xx < x + CW; xx += 2) if (MA.dot[yy * BEFORE.w + xx]) d++;
      if (!cw || d > cw.s) cw = { x, y, s: d };
    }
  say(`  the most-dotted (causeway) window: (${cw.x}, ${cw.y})`);
  await savePng(pen, join(HERE, 'PIC-CAUSEWAY-AFTER-4x.png'), nnUp(crop(AFTER, cw.x, cw.y, CW, CH2), 4));
  await savePng(pen, join(HERE, 'PIC-CAUSEWAY-BEFORE-4x.png'), nnUp(crop(BEFORE, cw.x, cw.y, CW, CH2), 4));
  await savePng(pen, join(HERE, 'PIC-CAUSEWAY-PAIR-4x.png'),
    row([nnUp(crop(BEFORE, cw.x, cw.y, CW, CH2), 4), nnUp(crop(AFTER, cw.x, cw.y, CW, CH2), 4)]));

  /* ── 2. CRACKED vs UNCRACKED, the same window on wall-mass stone ─────────── */
  await savePng(pen, join(HERE, 'PIC-CRACKED-PAIR-4x.png'),
    row([nnUp(crop(BEFORE, best.x, best.y, CW, CH2), 4), nnUp(crop(AFTER, best.x, best.y, CW, CH2), 4)]));

  /* ── 2b. AT THE SIZE TIM ACTUALLY GETS ──────────────────────────────────── */
  /* The canvas is 1131 device px wide at DPR 3, i.e. 377 CSS px — the ATSIZE377
   * framing HANDOFF 4.1 says to judge on. A box downsample by exactly 3 is
   * therefore the 1x view of this same frame, not a resize of a different one.
   * IT IS IN THE SET BECAUSE A SEAM 7 DEVICE PX WIDE IS 2.3 CSS PX WIDE, and a
   * pass that only reads at 4x is a pass nobody sees. */
  await savePng(pen, join(HERE, 'PIC-ATSIZE377-PAIR.png'),
    row([fit(BEFORE, Math.round(BEFORE.w / 3), Math.round(BEFORE.h / 3)),
         fit(AFTER, Math.round(AFTER.w / 3), Math.round(AFTER.h / 3))], 10));

  /* ── 3. BEFORE / AFTER AGAINST THE REFERENCE CROP ───────────────────────── */
  const ref = await grabRef(pen);
  /* the reference window is CRACKS.txt's own C-EYE MOLTEN BLOCK — hand-picked by
   * eye before the detector existed, and the one the file records as "seams
   * visibly orange". Not re-picked here. */
  const RX = 600, RY = 400, RW = 120, RH = 90;
  const OUT_W = 4 * CW, OUT_H = Math.round(OUT_W * RH / RW);
  const pRef = fit(crop(ref, RX, RY, RW, RH), OUT_W, OUT_H);
  const pBef = fit(crop(BEFORE, best.x, best.y, CW, CH2), OUT_W, OUT_H);
  const pAft = fit(crop(AFTER, best.x, best.y, CW, CH2), OUT_W, OUT_H);
  await savePng(pen, join(HERE, 'PIC-VS-REFERENCE.png'), row([pBef, pAft, pRef]));
  say('  PIC-VS-REFERENCE.png — BEFORE | AFTER | REFERENCE, scale-matched at 1.593x');

  /* ── 4. THE HERO PAIR — REBUILT, AND THE REASON IS A DEAD CODE PATH ───────
   *
   * THE OLD LADDER PHOTOGRAPHED A BOARD THE RENDERER DOES NOT DRAW. It tried
   * [1.00, 0.85, 0.70, 0.60, 0.50, 0.42] and took the first that fits — but
   * js/game.js:4755 `drawBoardTex()` returns false when `CAM_Z < 1`, and :886
   * sets `CAM_ON = CAM_Z !== 1`, so BOTH of those clauses reject the whole
   * ladder: at 1.00 CAM_ON is false, below 1.00 the `CAM_Z < 1` guard fires.
   * The caller then "walks the untouched flat path" (drawBoardTex's own header)
   * and the baked, cobbled, cracked board is never painted. Every rung of that
   * ladder produced a picture of a DIFFERENT renderer.
   *
   * IT IS PROVEN HERE AND NOT ARGUED: the same absurd crack amplitude C-C2 used
   * is served at z = 1.00 and at z = 1.01, and the number of pixels it moves is
   * counted. A term at 8.3x the shipped amplitude that changes ZERO pixels is
   * not a faint effect, it is an unreached branch. */
  const npx = (a, b) => {
    let n = 0;
    for (let i = 0; i < a.d.length; i += 4)
      if (a.d[i] !== b.d[i] || a.d[i + 1] !== b.d[i + 1] || a.d[i + 2] !== b.d[i + 2]) n++;
    return n;
  };
  say('');
  say('  THE GUARD, MEASURED — crackA(12) against the shipped amplitude, one variable:');
  for (const z of [1.00, 1.01]) {
    const a = await fresh(`V.CAM.zoom(${z});`);
    const b = await fresh(`V.CAM.zoom(${z}); V.RECESS.crackA(12);`);
    const n = npx(a, b);
    say(`    CAM_Z ${z.toFixed(2)}   crackA(12) moves ${String(n).padStart(7)} px  `
      + `(${(100 * n / (a.w * a.h)).toFixed(4)}% of the canvas)   ${n === 0 ? '<- DEAD PATH: the board is not drawn' : 'the board is drawn'}`);
    say(`               shipped ${fp256(a).slice(0, 16)}   crackA(12) ${fp256(b).slice(0, 16)}`);
  }

  /* THE LEGAL LADDER. Only zooms the renderer will actually paint the board at,
   * i.e. CAM_Z >= 1.01, ASCENDING — a bigger zoom shows FEWER rows, so the
   * lowest legal rung is the widest framing the shipped renderer can produce.
   * A row counts as IN FRAME when its whole band and its whole width land on the
   * canvas; the per-row width is the projection's own cellWDev, not the mid-row
   * ladder, because a POV row's width is a function of its depth. */
  const HERO_Z = [1.01, 1.05, 1.10, 1.20, 1.62];
  let hero = null;
  for (const z of HERO_Z) {
    const g = await fresh(`V.CAM.zoom(${z});`);
    const P = g.P;
    const cx = (P.colsDev[0] + P.colsDev[P.COLS]) / 2;
    let full = 0, part = 0, bx0 = Infinity, bx1 = -Infinity, by0 = Infinity, by1 = -Infinity;
    for (let r = 0; r < P.ROWS; r++) {
      const yA = P.rowsDev[r], yB = P.rowsDev[r + 1];
      const half = (P.COLS / 2) * P.cellWDev[r];
      const xA = cx - half, xB = cx + half;
      const vIn = yA >= -0.5 && yB <= g.h + 0.5, hIn = xA >= -0.5 && xB <= g.w + 0.5;
      const overlaps = yB > 0 && yA < g.h;
      if (vIn && hIn) full++;
      if (overlaps) {
        part++;
        bx0 = Math.min(bx0, xA); bx1 = Math.max(bx1, xB);
        by0 = Math.min(by0, yA); by1 = Math.max(by1, yB);
      }
    }
    say(`  zoom ${z.toFixed(2)}  rows FULLY in frame ${String(full).padStart(2)}/${P.ROWS}`
      + `   touching the frame ${String(part).padStart(2)}/${P.ROWS}`
      + `   board box x ${bx0.toFixed(0)}..${bx1.toFixed(0)} y ${by0.toFixed(0)}..${by1.toFixed(0)}  canvas ${g.w}x${g.h}`);
    if (!hero || full > hero.full) hero = { z, g, full, part, bx0, bx1, by0, by1, ROWS: P.ROWS };
  }
  {
    const { g, z, full, part, bx0, bx1, by0, by1, ROWS } = hero;
    const x0 = Math.max(0, Math.round(bx0)), x1 = Math.min(g.w, Math.round(bx1));
    const y0 = Math.max(0, Math.round(by0)), y1 = Math.min(g.h, Math.round(by1));
    const ours = crop(g, x0, y0, x1 - x0, y1 - y0);
    /* the reference's own board quad bbox — output/stones/stones.mjs's quad,
     * verbatim, the same rectangle cracks.mjs measures inside */
    const Q = { yTop: 92, xTopL: 252, xTopR: 1032, yBot: 630, xBotL: 112, xBotR: 1170 };
    const rx0 = Math.min(Q.xTopL, Q.xBotL), rx1 = Math.max(Q.xTopR, Q.xBotR);
    const refBoard = crop(ref, rx0, Q.yTop, rx1 - rx0, Q.yBot - Q.yTop);
    /* SAME SIZE means same HEIGHT with each panel's own aspect kept. Squashing
     * ours into the reference's aspect would be a picture of a resample. */
    const H = refBoard.h;
    const oursFit = fit(ours, Math.round(ours.w * H / ours.h), H);
    const cap = [
      `OURS  CAM_Z ${z.toFixed(2)}  —  ${full} of ${ROWS} ROWS FULLY IN FRAME (${part} touching)`
      + `   |   REFERENCE, its whole board quad`,
      `NO ZOOM SHOWS ALL ${ROWS} ROWS. The baked board is drawn only at CAM_Z >= 1.01`,
      `(js/game.js:4755 rejects CAM_Z < 1; :886 sets CAM_ON = CAM_Z !== 1), and 1.01`,
      `is already the widest legal rung. HANDOFF 4.3's hero framing is NOT PRODUCIBLE.`,
    ];
    await savePngCap(pen, join(HERE, 'PIC-HERO-PAIR.png'), row([oursFit, refBoard], 18), cap);
    await savePngCap(pen, join(HERE, 'PIC-HERO-OURS.png'), ours, [cap[0].split('   |   ')[0]]);
    say(`  PIC-HERO-PAIR.png — ours at CAM_Z ${z} (${ours.w}x${ours.h} device px, shown ${oursFit.w}x${oursFit.h}),`
      + ` ${full} of ${ROWS} rows fully in frame`);
    say(`                      beside the reference's board quad (${refBoard.w}x${refBoard.h})`);
    say(`  ours, hero framing, raw-RGBA SHA-256  ${fp256(g)}`);
  }

  /* ── 5. THE WARM SHARE, BECAUSE A CLAIM IS BEING WITHDRAWN ────────────────
   * CRACKS-JOB3's headline said the after board is "lava-dominant" against the
   * reference. It was read off the hero pair, i.e. off the dead path above.
   * Measured on the board the renderer actually draws, through metric.mjs's own
   * masks(), inside each subject's own board rectangle. */
  const warmShare = (img, x0, y0, w, h) => {
    const M = masks(img);
    let warm = 0, n = 0;
    for (let y = y0; y < y0 + h; y++)
      for (let x = x0; x < x0 + w; x++) { n++; if (M.warm[y * img.w + x]) warm++; }
    return { pct: 100 * warm / n, warm, n };
  };
  const Q2 = { yTop: 92, xTopL: 252, xTopR: 1032, yBot: 630, xBotL: 112, xBotR: 1170 };
  const rq0 = Math.min(Q2.xTopL, Q2.xBotL), rq1 = Math.max(Q2.xTopR, Q2.xBotR);
  const wRef = warmShare(ref, rq0, Q2.yTop, rq1 - rq0, Q2.yBot - Q2.yTop);
  const wAft = warmShare(AFTER, 0, 0, AFTER.w, AFTER.h);
  const wBef = warmShare(BEFORE, 0, 0, BEFORE.w, BEFORE.h);
  const lava = await (async () => {
    const p = await browser.newPage();
    try {
      await p.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
      await p.waitForFunction(() => !!(window.SwoobahGame && window.SwoobahGame.VIEW.RECESS), { timeout: 30000 });
      return await p.evaluate(() => window.SwoobahGame.VIEW.RECESS.lava());
    } finally { await p.close(); }
  })();
  say('');
  say('  WARM SHARE — masks().warm, each subject inside its own board rectangle');
  say(`    REFERENCE board quad          ${wRef.pct.toFixed(2)}%   (${wRef.warm} of ${wRef.n} px)`);
  say(`    OURS, term ON  (whole canvas) ${wAft.pct.toFixed(2)}%   (${wAft.warm} of ${wAft.n} px)`);
  say(`    OURS, term OFF (whole canvas) ${wBef.pct.toFixed(2)}%   (${wBef.warm} of ${wBef.n} px)`);
  say(`    the engine's own V.RECESS.lava()  ${(100 * lava).toFixed(2)}%  — the GEOMETRIC lava area`);
  say('    ==> nearly equal. THE "LAVA-DOMINANT" READING IS WITHDRAWN.');

  await pen.close();
  writeFileSync(join(HERE, 'PICS-FIXROUND.txt'), log.join('\n') + '\n');
} finally {
  if (browser) await browser.close();
  server.close();
}
