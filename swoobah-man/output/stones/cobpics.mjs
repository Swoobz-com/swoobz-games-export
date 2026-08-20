/* cobpics.mjs — THE COB_S ROUND'S PICTURE SET, AND IT IS NOT A BEFORE/AFTER.
 *
 * NOTHING SHIPPED THIS ROUND, so there is no "after" to photograph. What Tim
 * asked for instead is answerable and more useful: the density change is the
 * first art move in three rounds that should be VISIBLE AT PLAYER SIZE, and
 * C-S2's two absurd probes bracket a 4.2x change of true stone scale. So the
 * picture set photographs THOSE — 0.143 / 0.286 / 0.600 cells — at 377 CSS px,
 * at the three positions, and at the crop zoom.
 *
 * If a 4.2x change of stone scale is not visible at 377, that is the round's
 * verdict on whether stone scale was ever the thing, and it is a verdict a
 * reader can reach without trusting a number.
 *
 * ONE IO PATH. Every frame comes from output/pitch/grab.mjs `grabOurs`,
 * including the three positions: the re-pose is served through grabOurs' own
 * declared `before` seam, which runs in the page AFTER the pose and BEFORE the
 * clock is pinned and the frame is rendered. The follow-camera is settled by
 * ticking with the player PINNED, so the only thing that moves between the tick
 * and the shot is the camera. Forking grabOurs to add a pose would have made a
 * second IO path, which is the defect its own header exists to prevent.
 *
 * Serves the repo READ-ONLY. Writes only PNGs into output/stones/.
 */
import { serveRepo, launch, warmup, grabOurs, grabRef, savePng, fp256 }
  from '../pitch/grab.mjs';
import { masks } from '../tilemock2/metric.mjs';
import { crop, nnUp } from '../tilemock2/lib2.mjs';
import { writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = 5911;
const VALUES = [
  ['0.143', 'V.RECESS.cobS(0.143);'],
  ['0.286', 'V.RECESS.cobS(0.286);'],
  ['0.600', 'V.RECESS.cobS(0.600);'],
];

const log = [];
const say = (s = '') => { log.push(s); console.log(s); };

/* ── display helpers, copied from output/cracks/pics.mjs. They are PICTURE
 * code, not instrument code: they never feed a number. ───────────────────── */
function fit(img, W, H) {
  const o = { w: W, h: H, d: new Uint8ClampedArray(W * H * 4) };
  const sx = img.w / W, sy = img.h / H;
  for (let y = 0; y < H; y++) {
    const y0 = Math.floor(y * sy), y1 = Math.max(y0 + 1, Math.floor((y + 1) * sy));
    for (let x = 0; x < W; x++) {
      const x0 = Math.floor(x * sx), x1 = Math.max(x0 + 1, Math.floor((x + 1) * sx));
      let r = 0, g = 0, b = 0, n = 0;
      for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) {
        const i = (yy * img.w + xx) * 4;
        r += img.d[i]; g += img.d[i + 1]; b += img.d[i + 2]; n++;
      }
      const o2 = (y * W + x) * 4;
      o.d[o2] = r / n; o.d[o2 + 1] = g / n; o.d[o2 + 2] = b / n; o.d[o2 + 3] = 255;
    }
  }
  return o;
}
function row(imgs, gap = 12, bg = [45, 28, 40]) {
  const H = Math.max(...imgs.map((i) => i.h));
  const W = imgs.reduce((s, i) => s + i.w, 0) + gap * (imgs.length - 1);
  const o = { w: W, h: H, d: new Uint8ClampedArray(W * H * 4) };
  for (let i = 0; i < W * H; i++) {
    o.d[i * 4] = bg[0]; o.d[i * 4 + 1] = bg[1]; o.d[i * 4 + 2] = bg[2]; o.d[i * 4 + 3] = 255;
  }
  let x0 = 0;
  for (const im of imgs) {
    for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) {
      const s = (y * im.w + x) * 4, d = (y * W + x0 + x) * 4;
      o.d[d] = im.d[s]; o.d[d + 1] = im.d[s + 1]; o.d[d + 2] = im.d[s + 2]; o.d[d + 3] = 255;
    }
    x0 += im.w + gap;
  }
  return o;
}
async function savePngCap(page, path, img, lines) {
  const b64 = Buffer.from(img.d.buffer, img.d.byteOffset, img.d.length).toString('base64');
  const url = await page.evaluate((w, h, b, ls) => {
    const LH = 30, PAD = 14;
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h + PAD * 2 + LH * ls.length;
    const g = cv.getContext('2d');
    g.fillStyle = '#2d1c28';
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

/** THE RE-POSE, AS A `before` STRING. It runs with (G, V, S) in scope after
 *  grabOurs' own pose and before the render. `which` is 0 spawn, 1 mid, 2 gate
 *  along the SAME breadth-first route grab.mjs itself walks, so the three
 *  positions are the three this repo has always used.
 *
 *  THE CAMERA IS SETTLED, NOT ASSUMED. camFollow eases toward its target and
 *  snaps inside CAM_SNAP_PX, so the player is PINNED and the loop ticked until
 *  VIEW.CAM.at() stops moving — the only thing that travels between ticks is
 *  the camera. A single tick would photograph the camera mid-ease, which is the
 *  same defect output/stones/stones.mjs records as "the game loop eases the
 *  camera between the two calls". */
const poseJS = (which, extra) => `
  var M = window.SwoobahMaze, D4 = { up: [0,-1], down: [0,1], left: [-1,0], right: [1,0] };
  var key = function (c, r) { return r * V.COLS + c; };
  var prev = new Map([[key(M.PLAYER_SPAWN.col, M.PLAYER_SPAWN.row), null]]);
  var q = [[M.PLAYER_SPAWN.col, M.PLAYER_SPAWN.row]];
  while (q.length) {
    var cr = q.shift(), c = cr[0], r = cr[1];
    if (c === M.GATE.col && r === M.GATE.row) break;
    for (var k in D4) {
      var nc = M.wrapCol(c + D4[k][0], r), nr = r + D4[k][1];
      if (nr < 0 || nr >= V.ROWS || M.isWall(S.grid, nc, nr) || prev.has(key(nc, nr))) continue;
      prev.set(key(nc, nr), [c, r]); q.push([nc, nr]);
    }
  }
  var path = [], cur = [M.GATE.col, M.GATE.row];
  while (cur) { path.push(cur); cur = prev.get(key(cur[0], cur[1])) || null; }
  path.reverse();
  var SPOT = [path[0], path[Math.floor(path.length * 0.55)], path[path.length - 2]][${which}];
  var pc = SPOT[0], pr = SPOT[1];
  if (M.isWall(S.grid, pc, pr)) throw new Error('posed on a WALL');
  var lastX = -1, lastY = -1, still = 0;
  for (var t = 0; t < 600; t++) {
    S.player.x = pc * V.TILE + V.TILE / 2; S.player.y = pr * V.TILE + V.TILE / 2;
    S.player.col = pc; S.player.row = pr; S.player.dir = 'up'; S.player.wantDir = null;
    S.player.acc = 0; S.player.cornerPx = 0;
    S.hunters.forEach(function (h) { h.x = -999; h.y = -999; h.col = -9; h.row = -9; h.eaten = true; });
    G.tick(S);
    var a = V.CAM.at();
    if (a.x === lastX && a.y === lastY) { if (++still >= 3) break; } else still = 0;
    lastX = a.x; lastY = a.y;
  }
  V.CAM.zoom(1.62);
  ${extra || ''}
`;

const { server } = serveRepo(PORT);
let browser = null;
try {
  browser = await launch();
  await warmup(browser, PORT);
  const pen = await browser.newPage();
  const R3 = join(HERE, '..', '..', '..');
  say(`COBPICS — repo HEAD ${execSync('git rev-parse HEAD', { cwd: R3 }).toString().trim()}`);
  say(`          js/game.js blob            ${execSync('git hash-object swoobah-man/js/game.js', { cwd: R3 }).toString().trim()}`);
  say(`          output/pitch/grab.mjs blob ${execSync('git hash-object swoobah-man/output/pitch/grab.mjs', { cwd: R3 }).toString().trim()}`);
  say('  NOTHING SHIPPED. Every panel is a PROBE served through VIEW.RECESS.cobS,');
  say('  one variable, one process. 0.286 IS the file as it stands.');
  say('');

  const fresh = async (js) => {
    const p = await browser.newPage();
    try { return await grabOurs(p, PORT, js); } finally { await p.close(); }
  };

  /* ── 1. THE MID FRAME AT EACH VALUE ────────────────────────────────────── */
  const mid = [];
  for (const [nm, js] of VALUES) {
    const g = await fresh(js);
    mid.push({ nm, g, fp: fp256(g) });
    say(`  COB_S ${nm}   raw-RGBA SHA-256  ${fp256(g)}`);
  }
  const SHIP = mid[1].g;

  /* WHICH WINDOW — picked by the instrument, exactly as output/cracks/pics.mjs
   * picks it, so the crop is re-derivable and not aimed. */
  const CW = 191, CH2 = 143;
  const MA = masks(SHIP);
  let best = null, cw = null;
  for (let y = Math.round(SHIP.h * 0.30); y < Math.round(SHIP.h * 0.80) - CH2; y += 24)
    for (let x = Math.round(SHIP.w * 0.05); x < SHIP.w - CW - Math.round(SHIP.w * 0.05); x += 24) {
      let stone = 0, dots = 0;
      for (let yy = y; yy < y + CH2; yy += 2)
        for (let xx = x; xx < x + CW; xx += 2) {
          const i = yy * SHIP.w + xx;
          if (!MA.warm[i] && !MA.dot[i]) stone++;
          if (MA.dot[i]) dots++;
        }
      if (!best || stone > best.s) best = { x, y, s: stone };
      if (!cw || dots > cw.s) cw = { x, y, s: dots };
    }
  say(`  stoniest ${CW}x${CH2} window (${best.x}, ${best.y})   most-dotted causeway window (${cw.x}, ${cw.y})`);

  await savePngCap(pen, join(HERE, 'COBPIC-CLOSEUP-4x.png'),
    row(mid.map((m) => nnUp(crop(m.g, best.x, best.y, CW, CH2), 4))),
    ['THE CLOSE-UP CROP, 4x  —  COB_S 0.143  |  0.286 (the file)  |  0.600',
     'a 4.20x change of TRUE stone scale: COB_S is the cobble lattice spacing in cells,',
     'so the true stone diameter is exactly proportional to it (js/game.js recessCobbles).']);
  await savePngCap(pen, join(HERE, 'COBPIC-CAUSEWAY-4x.png'),
    row(mid.map((m) => nnUp(crop(m.g, cw.x, cw.y, CW, CH2), 4))),
    ['THE CAUSEWAY CROP, 4x  —  COB_S 0.143  |  0.286 (the file)  |  0.600']);
  say('  wrote COBPIC-CLOSEUP-4x.png, COBPIC-CAUSEWAY-4x.png');

  /* ── 2. THE THREE POSITIONS AT 377 — THE DECISION FRAME ────────────────── */
  const POSN = ['1-SPAWN', '2-MID', '3-GATE'];
  const at377 = (g) => fit(g, Math.round(g.w / 3), Math.round(g.h / 3));
  /** IS IT VISIBLE? — measured, not judged. Two panels at 377 CSS px, and the
   *  count of 1x pixels whose sRGB bytes differ by at least `t`. STONE ONLY is
   *  the honest arm: half this frame is lava and COB_S does not touch it, so a
   *  whole-frame percentage understates the change on the surface it is about.
   *  `t = 2` is one byte above the quantiser; `t = 8` is roughly where a byte
   *  difference stops needing a flicker test to see. */
  const vis = (a, b, mask) => {
    const o = { n2: 0, n8: 0, tot: 0, sum: 0 };
    for (let i = 0, p = 0; i < a.d.length; i += 4, p++) {
      if (mask && !mask[p]) continue;
      o.tot++;
      const d = Math.max(Math.abs(a.d[i] - b.d[i]), Math.abs(a.d[i + 1] - b.d[i + 1]),
                         Math.abs(a.d[i + 2] - b.d[i + 2]));
      o.sum += d;
      if (d >= 2) o.n2++;
      if (d >= 8) o.n8++;
    }
    return o;
  };
  /** THE GRAIN, AT 1x, AND IT IS NOT A PIXEL DIFF. A per-pixel difference
   *  between two stochastic textures moves nearly every pixel whether or not
   *  the GRAIN changed — re-rolling the lattice at the same scale would score
   *  the same. So the visibility question is answered twice: once by the diff
   *  (with a re-roll CONTROL below), and once by a statistic that is a function
   *  of the grain and not of the realisation — the horizontal autocorrelation
   *  of stone luminance at 377 CSS px, reported as the lag where it first
   *  crosses 0.5. That lag IS the perceived grain radius, in the pixels the
   *  player's screen actually has. */
  const grain = (panel, mask) => {
    const w = panel.w, h = panel.h;
    const Y = new Float64Array(w * h);
    for (let i = 0, p = 0; i < panel.d.length; i += 4, p++)
      Y[p] = 0.2126 * panel.d[i] + 0.7152 * panel.d[i + 1] + 0.0722 * panel.d[i + 2];
    let mu = 0, nn = 0;
    for (let p = 0; p < w * h; p++) if (mask[p]) { mu += Y[p]; nn++; }
    mu /= Math.max(1, nn);
    let v0 = 0;
    for (let p = 0; p < w * h; p++) if (mask[p]) v0 += (Y[p] - mu) * (Y[p] - mu);
    v0 /= Math.max(1, nn);
    const acf = [];
    for (let lag = 1; lag <= 14; lag++) {
      let s = 0, m = 0;
      for (let y = 0; y < h; y++) for (let x = 0; x + lag < w; x++) {
        const a = y * w + x, b = a + lag;
        if (!mask[a] || !mask[b]) continue;
        s += (Y[a] - mu) * (Y[b] - mu); m++;
      }
      acf.push(m ? s / m / Math.max(1e-9, v0) : NaN);
    }
    let half = NaN;
    for (let i = 0; i < acf.length; i++)
      if (acf[i] < 0.5) { half = i === 0 ? 1 : i + (acf[i - 1] - 0.5) / Math.max(1e-9, acf[i - 1] - acf[i]); break; }
    return { acf, half };
  };
  const vlog = [];
  for (let p = 0; p < 3; p++) {
    const panels = [], fps = [], raws = [];
    for (const [nm, js] of VALUES) {
      const g = await fresh(poseJS(p, js));
      panels.push(at377(g));
      raws.push(g);
      fps.push(`${nm} ${fp256(g).slice(0, 8)}`);
    }
    /* the stone mask at 377, off the SHIPPED panel: not lava, not a dot */
    const ms = masks(raws[1]);
    const sm = new Uint8Array(panels[1].w * panels[1].h);
    for (let y = 0; y < panels[1].h; y++) for (let x = 0; x < panels[1].w; x++)
      sm[y * panels[1].w + x] = (!ms.warm[(y * 3) * raws[1].w + x * 3] && !ms.dot[(y * 3) * raws[1].w + x * 3]) ? 1 : 0;
    for (const [ia, ib] of [[1, 2], [1, 0], [0, 2]]) {
      const wA = vis(panels[ia], panels[ib], null), sA = vis(panels[ia], panels[ib], sm);
      const line = `  VISIBLE-AT-377  ${POSN[p]}  COB_S ${VALUES[ia][0]} vs ${VALUES[ib][0]}` +
        `   whole frame ${(100 * wA.n2 / wA.tot).toFixed(1)}% >=2  ${(100 * wA.n8 / wA.tot).toFixed(1)}% >=8  mean|d| ${(wA.sum / wA.tot).toFixed(2)}` +
        `   STONE ONLY ${(100 * sA.n2 / sA.tot).toFixed(1)}% >=2  ${(100 * sA.n8 / sA.tot).toFixed(1)}% >=8  mean|d| ${(sA.sum / sA.tot).toFixed(2)}`;
      say(line); vlog.push(line);
    }
    /* THE GRAIN, one number per panel */
    const gl = VALUES.map((v, i) => `${v[0]} ${grain(panels[i], sm).half.toFixed(2)}`).join('  ');
    say(`  GRAIN-AT-377    ${POSN[p]}  autocorrelation half-lag over STONE, CSS px:  ${gl}`);
    vlog.push(`  GRAIN-AT-377    ${POSN[p]}  ${gl}`);
    /* THE RE-ROLL CONTROL — only at the mid position, which is the frame every
     * other harness in this repo measures. COB_S 0.2870 is 0.35% larger than
     * the shipped value: the same scale to any eye, an entirely different set
     * of lattice sites. If it moves as many pixels as 0.600 does, the pixel
     * diff is measuring the re-roll and cannot answer "is it visible". */
    if (p === 1) {
      const ctl = await fresh(poseJS(p, 'V.RECESS.cobS(0.2870);'));
      const cp = at377(ctl);
      const wC = vis(panels[1], cp, null), sC = vis(panels[1], cp, sm);
      const line = `  RE-ROLL CONTROL 2-MID   COB_S 0.286 vs 0.2870 (0.35% — the SAME scale, a different lattice)` +
        `   whole frame ${(100 * wC.n2 / wC.tot).toFixed(1)}% >=2  ${(100 * wC.n8 / wC.tot).toFixed(1)}% >=8  mean|d| ${(wC.sum / wC.tot).toFixed(2)}` +
        `   STONE ONLY ${(100 * sC.n2 / sC.tot).toFixed(1)}% >=2  ${(100 * sC.n8 / sC.tot).toFixed(1)}% >=8  mean|d| ${(sC.sum / sC.tot).toFixed(2)}`;
      say(line); vlog.push(line);
      say(`  RE-ROLL CONTROL grain half-lag  ${grain(cp, sm).half.toFixed(2)} CSS px   (against 0.286's ${grain(panels[1], sm).half.toFixed(2)})`);
      vlog.push(`  RE-ROLL CONTROL grain ${grain(cp, sm).half.toFixed(2)}`);
      await savePngCap(pen, join(HERE, 'COBPIC-REROLL-CONTROL-377.png'), row([panels[1], cp, panels[2]], 10),
        ['COB_S 0.286 (the file)  |  0.2870 — THE RE-ROLL CONTROL, same scale  |  0.600',
         'the control is the answer to "a pixel diff of two random textures always moves',
         'every pixel". Compare panel 1 vs 2 (scale unchanged) against 1 vs 3 (2.10x).']);
    }
    await savePngCap(pen, join(HERE, `COBPIC-${POSN[p]}-ATSIZE377.png`), row(panels, 10),
      [`${POSN[p]} at 377 CSS px — the size Tim's phone gets. COB_S 0.143 | 0.286 | 0.600`,
       `raw-RGBA SHA-256 prefixes  ${fps.join('   ')}`,
       'THE DECISION FRAME: if a 4.20x change of stone scale is not visible here,',
       'stone scale was never the thing.']);
    say(`  wrote COBPIC-${POSN[p]}-ATSIZE377.png   ${fps.join('  ')}`);
  }

  /* ── 2b. THE GRAIN AGAINST THE REFERENCE'S — EXPLORATORY, NOT A BAR ──────
   *
   * WHY IT IS HERE. Both pre-registered size instruments are saturated on this
   * board (RECON.txt / RECON-ROWS-ABSURD.txt: over a 4.20x TRUE change of stone
   * scale the segmenter's diameter/band moves 0.2508 -> 0.3068 -> 0.2622,
   * non-monotone). The grain half-lag above is not: it is monotone in COB_S
   * over the same range and it does not move when the lattice is re-rolled at
   * the same scale. So it is worth knowing what the REFERENCE reads on it.
   *
   * IT NEEDS AN ANCHOR AND THE ANCHOR IS STATED. The reference's px-per-tile is
   * NOT recoverable from the picture (output/stones/STONES.txt C0/C0b/S1: three
   * candidates spanning ~2x). The only scale match either picture supplies is
   * the ratio of the two subjects' own median BEAD radii, 1.593
   * (output/cracks/CRACKS.txt, OURS-BEADMATCH) — the same anchor the picture
   * set already uses. Under it, our 377 panel is our device frame / 3 and the
   * commensurable reference is the reference / (3 / 1.593) = / 1.883.
   *
   * THIS IS REPORTED, NOT GATED. It is a new statistic; it has had one control
   * (the re-roll) and no ground truth, and a bar written on it this round would
   * be a bar written by the party tuning against it. */
  const ref0 = await grabRef(pen);
  {
    const RS = 3 / 1.593;
    const rSmall = fit(ref0, Math.round(ref0.w / RS), Math.round(ref0.h / RS));
    const mr = masks(ref0);
    const rm = new Uint8Array(rSmall.w * rSmall.h);
    for (let y = 0; y < rSmall.h; y++) for (let x = 0; x < rSmall.w; x++) {
      const sy = Math.min(ref0.h - 1, Math.round(y * RS)), sx = Math.min(ref0.w - 1, Math.round(x * RS));
      const i = sy * ref0.w + sx;
      /* the reference's board quad, and stone only */
      const t = (sy - 92) / (630 - 92);
      const xl = 252 + (112 - 252) * t + 16, xr = 1032 + (1170 - 1032) * t - 16;
      rm[y * rSmall.w + x] = (sy > 108 && sy < 614 && sx > xl && sx < xr && !mr.warm[i] && !mr.dot[i]) ? 1 : 0;
    }
    const gr = grain(rSmall, rm);
    say(`  GRAIN-AT-377    REFERENCE at the bead-radius anchor (/${RS.toFixed(3)}):  ${gr.half.toFixed(2)} CSS px`);
    say(`                  acf ${gr.acf.slice(0, 6).map((v) => v.toFixed(3)).join(' ')}`);
    vlog.push(`  GRAIN-AT-377 REFERENCE ${gr.half.toFixed(2)}`);
  }

  /* ── 3. THE HERO PAIR, at CAM_Z 1.01, with the limitation ON the plate ─── */
  const ref = ref0;
  const hero = await fresh('V.CAM.zoom(1.01);');
  const HP = hero.P;
  /* how many rows are actually in frame, from the projection's own ladder */
  const k = hero.w / HP.viewW;
  void k;
  let full = 0, part = 0;
  for (let r = 0; r < HP.ROWS; r++) {
    const y0 = HP.rowsDev[r], y1 = HP.rowsDev[r + 1];
    if (y0 >= 0 && y1 <= hero.h) full++;
    else if (y1 > 0 && y0 < hero.h) part++;
  }
  const OUTH = 1200;
  const oursFit = fit(hero, Math.round(hero.w * OUTH / hero.h), OUTH);
  const refFit = fit(ref, Math.round(ref.w * OUTH / ref.h), OUTH);
  await savePngCap(pen, join(HERE, 'COBPIC-HERO-PAIR.png'), row([oursFit, refFit], 18), [
    `OURS  CAM_Z 1.01  —  ${full} of ${HP.ROWS} ROWS FULLY IN FRAME (${part} touching)   |   THE REFERENCE`,
    `NO ZOOM SHOWS ALL ${HP.ROWS} ROWS. The baked board is drawn only at CAM_Z >= 1.01`,
    '(js/game.js:4755 rejects CAM_Z < 1; :886 sets CAM_ON = CAM_Z !== 1), and 1.01 is',
    'already the widest legal rung — recorded in output/cracks/pics.mjs, unchanged here.',
    `ours raw-RGBA SHA-256 ${fp256(hero)}`,
  ]);
  say(`  wrote COBPIC-HERO-PAIR.png — ${full} of ${HP.ROWS} rows full, ${part} touching`);
  say(`  hero raw-RGBA SHA-256  ${fp256(hero)}`);

  /* ── 4. AND THE ONE PANEL THAT MATTERS MOST: the shipped board beside the
   *      reference at the crop zoom, scale-matched by the two subjects' own
   *      bead radii (1.593, output/cracks/CRACKS.txt OURS-BEADMATCH). ────── */
  const RX = 600, RY = 400, RW2 = 120, RH2 = 90;
  const OUT_W = 4 * CW, OUT_H = Math.round(OUT_W * RH2 / RW2);
  await savePngCap(pen, join(HERE, 'COBPIC-VS-REFERENCE.png'),
    row([fit(crop(mid[1].g, best.x, best.y, CW, CH2), OUT_W, OUT_H),
         fit(crop(mid[2].g, best.x, best.y, CW, CH2), OUT_W, OUT_H),
         fit(crop(ref, RX, RY, RW2, RH2), OUT_W, OUT_H)]),
    ['OURS COB_S 0.286 (the file)  |  OURS COB_S 0.600  |  THE REFERENCE',
     'scale-matched at 1.593x, the ratio of the two subjects OWN median bead radii']);
  say('  wrote COBPIC-VS-REFERENCE.png');

  writeFileSync(join(HERE, 'COBPICS.txt'), log.join('\n') + '\n');
} finally {
  if (browser) await browser.close();
  server.close();
}
