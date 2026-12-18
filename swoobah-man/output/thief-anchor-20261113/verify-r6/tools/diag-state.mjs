/* THE TIK BEAT, PHOTOGRAPHED — the gate for the two composite defects S35 found (docs/MOTION-QC-S35.md §3).
 *
 *   node _qa-hit-visible.mjs            all assertions must be GREEN
 *   node _qa-hit-visible.mjs --control  the SAME assertions with the two SHIPPED defects painted back
 *                                       over the finished frame by this harness: both must go RED
 *
 * It is a separate file and not a new block inside _qa-xl-play.mjs on purpose: that gate takes ~12
 * minutes and owns a Chrome for all of it, and these two assertions need a forced tik and two
 * repaints of ONE instant. Nothing in _qa-xl-play.mjs is touched.
 *
 * WHAT IS ASSERTED
 *
 *   H1 · THE HIT FLASH LANDS ON THE CHARACTER, NOT ON A RECTANGLE (defect D1).
 *        The thief is parked and painted TWICE at the same clock — once with play.hitAtMs far in the
 *        past (no flash) and once with play.hitAtMs == play.clockMs (flash at full strength) — and
 *        the two crops of his drawn box are differenced. The changed pixels are the flash's
 *        FOOTPRINT. It must cover well under the whole box (the thief fills about three quarters of
 *        his box in width and less than half of it in area), and the box's four corners — which are
 *        transparent in every sheet — must not change at all. Under the shipped `source-atop` +
 *        fillRect the footprint is the whole box, corners included, because the board canvas is
 *        OPAQUE and source-atop therefore clips to nothing.
 *
 *   H2 · THE THIEF IS STILL ON SCREEN SHORTLY AFTER THE BLOW.
 *        A tik is forced and the chase is ticked until the ghost strikes. The thief's OWN ink is
 *        counted H2B_SAMPLE_AFTER_BLOW_MS (240 ms) after play.hitAtMs: every pixel inside his drawn
 *        box that differs (the H1 threshold, d > 6) between the real frame and a repaint of the
 *        SAME instant with his sprite left out (repaintNoThief). That count, as a fraction of the
 *        same count for the same instant UNDISTURBED (the blow undone and the ghosts hidden, same
 *        clock and box: undisturbedInk), had to be >= 0.50 up to r5 (r6: see below). The fraction is what
 *        makes it survive a change of resolution: both counts scale with the box.
 *        OWNER RULING (Tim, 2026-11-13, S46 r5): the game stays as it is; H2b measures the WHOLE
 *        thief SHORTLY AFTER the blow, not the visor AT the blow. At the blow instant itself (the
 *        frame after hitAtMs) his own visor shows 0-4 cyan px on this build: the hit flash washes
 *        it white and the strike ghost covers the rest. That is pre-existing (the build before the
 *        thief-anchor move reads 0/1) and the old visor check only passed because it counted the
 *        ghost's teal. It is printed as an INFO line in every run so it stays in sight; "the thief
 *        more visible at the blow itself" is on the wish list, not in this gate.
 *        S46 r6 (2026-11-13): what is gated is now his ink ENERGY, the sum of d over those own px,
 *        as a fraction of the same sum undisturbed (floor H2B_MIN_OWN_ENERGY_FRAC 0.50; the count
 *        fraction above is printed as INFO). A count is a footprint: a thief at 40 % alpha still
 *        moved 0.884 of his px. Every repaint is taken on a SETTLED page (repainted until two
 *        repaints in a row are identical over the whole canvas; ?env=new needs one extra repaint
 *        after a state flip), every measured repaint is done twice and the pair must be identical,
 *        and two repaints of the as-shipped instant right before and right after the yardstick
 *        must be identical too (A/A, 0 px and 0 summed d over the whole canvas).
 *        History: S46 r4 (2026-11-13) introduced the thief-not-drawn repaint (the teal ghost's
 *        ink is cyan too and sits in his box at the blow); H1a also requires the flash to change
 *        > 0 px.
 *
 * THE CONTROL. `--control` does not change js/xlplay.js. After the page has drawn its own finished
 * frame, this harness paints artefacts on top of it and re-measures: for H1 the shipped source-atop
 * fillRect over the thief's box; for H2b (S46 r5) an OPAQUE disc in the old TIK colour over his
 * drawn box (its inscribed circle) at the sample instant, on both repaints as an engine artefact
 * would be — the D2 failure class, a flat shape over the character, held to the moment H2b looks.
 * A control that does not turn every aimed assertion red would mean the instrument is measuring
 * nothing. S46 r6: a control is only VALID when H2a passes (the blow landed); a control run in which
 * no blow lands is reported as INVALID CONTROL and exits 1, because H2b is red there for want of a
 * strike, not because the instrument saw the disc.
 *
 * Every run prints the absolute path and md5 of the js/xlplay.js the page was SERVED, after load
 * and on the verdict line (S46 r6). The gate serves the folder it is run FROM (process.cwd()).
 *
 * Written to output/hit-visible/: the crops it judged (flash-off, flash-on, strike-frame = the H2b
 * sample instant, blow-instant = the INFO instant), and REPORT.json.
 *
 *   node _qa-hit-visible.mjs --env=new  the same, on boardxl.html?env=new (S46 r5)
 */

import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = 'output/hit-visible/';
const PORT = 6120 + (process.pid % 60);
const CONTROL = process.argv.includes('--control');
/* S46 r5 · `--env=new` loads boardxl.html?env=new (the zone-1 living environment) instead of the
 * default page; nothing else changes. */
const ENV_NEW = process.argv.includes('--env=new');
/* S46 r5 (2026-11-13, owner ruling) · WHEN and HOW MUCH H2b looks. Both are fixed here, never
 * derived from a run. Measured on the current build (xlplay md5 3e06693e…), 10 runs per page,
 * 16 ms steps from the blow, own px as a fraction of the same instant undisturbed (830-946 px of
 * a 63x63 box), output/thief-anchor-20261113/r5/gate-logs/curve2-summary.txt:
 *   boardxl.html          0-176 ms (TIK_STRIKE_MS 180 holds the strike ghost over him) 0.021-0.145;
 *                         192-640 ms 0.882-1.075 in every run
 *   boardxl.html?env=new  0-176 ms 0.269-0.395; 192-640 ms 1.115-1.335 in every run
 * 192 ms, the first frame after the strike, is the earliest stable clearly non-zero moment. 240 ms
 * is three frames past it, so a one-frame shift of the strike's end cannot put the sample inside
 * the strike. At 240 ms: 0.882-0.927 (median 0.909) on boardxl.html, 1.119-1.128 on ?env=new.
 * The floor 0.50 sits 0.38 under the lowest of those and above the strike window's highest
 * reading on either page (0.395). */
const H2B_SAMPLE_AFTER_BLOW_MS = 240;
/* S46 r6 (2026-11-13) · H2b gates ink ENERGY (summed d over his own px), not the px count; the
 * count ratio is still printed, as INFO. Measured on xlplay md5 3e06693e…, energy at 240 ms as a
 * fraction of the same instant undisturbed (output/thief-anchor-20261113/r6/logs/):
 *   clean   boardxl.html 16 runs 0.795-0.802 · ?env=new 8 runs 0.800-0.802
 *   thief drawn at alpha a from the blow on (scratch mutants, 2 runs per page, default / env):
 *     80 % 0.636-0.640/0.640-0.641 · 64 % 0.508-0.511/0.511 · 62 % 0.493/0.496
 *     60 % 0.477-0.480/0.480 · 40 % 0.319-0.321/0.320 · 20 % 0.161/0.159-0.160
 *     10 % 0.082/0.081-0.082 · 5 % 0.040/0.039   (energy ≈ 0.80 × a)
 *   not drawn, vanished at the blow, opaque control disc: 0.000 on both pages
 * The floor 0.50 sits 0.295 under the clean minimum (0.795) and 0.18 over the 40 % mutant (0.321);
 * the gate flips between 62 % (red) and 64 % (green) alpha on both pages. The count ratio could
 * not do this: 0.886 at 40 %, 0.708 at 5 % alpha. */
const H2B_MIN_OWN_ENERGY_FRAC = 0.50;
/* S46 r6 · settle(): repaint until two consecutive repaints are identical, at most this many */
const SETTLE_MAX_REPAINTS = 8;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' };

/* S46 r6 · which js/xlplay.js the page was actually SERVED (absolute path + md5 of the bytes sent),
 * printed after load and on the verdict line, like _qa-ghost-trace's TESTED BUILD */
const served = [];
const server = createServer((q, r) => {
  try {
    const rel = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^[/\\]+/, '') || 'boardxl.html';
    const body = readFileSync(join(process.cwd(), rel));
    if (rel.replace(/\\/g, '/') === 'js/xlplay.js') served.push(resolve(process.cwd(), rel) + '  md5 ' + createHash('md5').update(body).digest('hex'));
    r.writeHead(200, { 'Content-Type': MIME[extname(rel)] || 'application/octet-stream', 'cache-control': 'no-store' });
    r.end(body);
  } catch { r.writeHead(404); r.end('not found'); }
});

const SETUP = `(function () {
  var P = window.SwoobahXLPlay, R = window.SwoobahXLRound, B = window.SwoobahBoardXL;
  var cv = document.getElementById('screen');
  var g = cv.getContext('2d', { willReadFrequently: true });
  P.__setManual(true); window.pinDrift(0);
  var DT = 16;

  var orig = crypto.getRandomValues.bind(crypto), next = null;
  crypto.getRandomValues = function (arr) {
    if (next !== null && arr.length === 32) { var s = new Uint8Array(32); s[31] = next & 255; s[30] = (next >> 8) & 255; arr.set(s); next = null; return arr; }
    if (arr.length === 8) { arr.fill(0); return arr; }
    return orig(arr);
  };

  /* the thief's DRAWN box, straight off the exported art contract — the same rectangle drawPlayer
   * blits its tile into (the engine bob is PLAYER_BOB_FRAC 0, so lift is the constant hover) */
  function box() {
    var pl = P.__play(), pos = P.__pos(), s = P.__cellPx(pl.col, pl.row);
    var r = P.PLAYER_ART_RADIUS_CELLS * s, lift = P.PLAYER_ART_LIFT_CELLS * s;
    return { x0: Math.round(pos[0] - r), y0: Math.round(pos[1] - lift - r), w: Math.round(2 * r), h: Math.round(2 * r), r: r, s: s, pos: pos };
  }
  function grab(b) { return g.getImageData(b.x0, b.y0, b.w, b.h); }
  /* S46 r6 · every px that differs at all (d > 0) between two grabs, and the summed d */
  function same(A, B2) {
    var px = 0, en = 0, n = A.data.length;
    for (var i = 0; i < n; i += 4) {
      var d = Math.abs(A.data[i] - B2.data[i]) + Math.abs(A.data[i+1] - B2.data[i+1]) + Math.abs(A.data[i+2] - B2.data[i+2]);
      if (d > 0) { px++; en += d; }
    }
    return { px: px, en: en };
  }
  function grabAll() { return g.getImageData(0, 0, cv.width, cv.height); }
  /* S46 r6 · SETTLE. On ?env=new the first repaint or two after a state flip (the chase stepped, the
   * blow undone, the ghosts hidden or shown) is not the picture that state settles on: two
   * back-to-back repaints differed by 922 588 canvas px (summed d 3.08 M, 2 474 of them in his
   * box) and the third equals the second (r6/logs/diag-aa-env.log; boardxl.html: 0 px). So before
   * anything is measured, the page is repainted until two consecutive repaints are identical over
   * the WHOLE canvas, at most SETTLE_MAX_REPAINTS times; a state that never settles is reported and
   * fails H2b. */
  function settle() {
    P.repaint(); var A = grabAll();
    for (var i = 2; i <= ${SETTLE_MAX_REPAINTS}; i++) {
      P.repaint(); var B2 = grabAll();
      if (same(A, B2).px === 0) return { ok: true, repaints: i };
      A = B2;
    }
    return { ok: false, repaints: ${SETTLE_MAX_REPAINTS} };
  }
  /* S46 r6 · A/A: two back-to-back repaints of the current state, the whole canvas and his box */
  function aa() {
    var b = box();
    P.repaint(); var A = grabAll(), a = grab(b);
    P.repaint(); var B2 = grabAll(), bb2 = grab(b);
    var f = same(A, B2), k = same(a, bb2);
    return { px: f.px, en: f.en, boxPx: k.px, boxEn: k.en };
  }
  function png(b) {
    var c = document.createElement('canvas'); c.width = b.w * 3; c.height = b.h * 3;
    var k = c.getContext('2d'); k.imageSmoothingEnabled = false;
    k.drawImage(cv, b.x0, b.y0, b.w, b.h, 0, 0, c.width, c.height);
    return c.toDataURL('image/png');
  }
  /* --control: the two SHIPPED defects, painted back over the finished frame */
  function paintOldFlash(b, alpha) {
    g.save(); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = alpha;
    g.fillStyle = 'rgba(255,240,220,0.55)';
    g.fillRect(b.x0, b.y0, b.w, b.h); g.restore();
  }
  /* S46 r5 (2026-11-13) · the H2b control: a flat disc in the old TIK colour, OPAQUE, filling the
   * inscribed circle of his drawn box, painted at the sample instant. (r4 painted the shipped
   * 0.55-alpha disc on the raised strike; H2b now looks 240 ms after the blow, when the strike is
   * over, and a translucent disc on BOTH repaints leaves his pixels different from the thief-off
   * frame, so it could not turn a whole-thief count red.) */
  function paintCover(b) {
    g.save(); g.fillStyle = 'rgb(255,120,60)';
    g.beginPath(); g.arc(b.x0 + b.w / 2, b.y0 + b.h / 2, b.w / 2, 0, Math.PI * 2); g.fill(); g.restore();
  }
  /* S46 r5 · the thief's OWN ink inside his drawn box at the current instant: the box is painted
   * once with his sprite left out (repaintNoThief) and once as shipped, and every px whose RGB
   * moved by more than 6 (the H1 threshold) is his. COVER paints the control's disc on both. */
  /* S46 r6 · ENERGY: the sum of d over those own px. A count measures his footprint, not how much
   * of him shows: at 40 % alpha nearly every px of his still moves by more than 6 and the count
   * read 0.884 (verify-r45/logs/hv-mut-hv_a40.log); the summed d falls with the alpha. Both
   * repaints are done TWICE after a settle(), and each pair must be identical (aaOff / aaOn), so
   * neither side of the difference is a not-yet-settled frame. */
  function ownInk(COVER) {
    var b = box(), st = settle();
    var nt = repaintNoThief();
    if (COVER) paintCover(b);
    var off = grab(b);
    var nt2 = repaintNoThief();
    if (COVER) paintCover(b);
    var aaOff = same(off, grab(b));
    P.repaint();
    if (COVER) paintCover(b);
    var im = grab(b);
    P.repaint();
    if (COVER) paintCover(b);
    var aaOn = same(im, grab(b));
    var n = b.w * b.h, own = 0, energy = 0, ownCyan = 0, cyan = 0, cyanOff = 0;
    for (var p = 0; p < n; p++) {
      var r = im.data[p*4], gg = im.data[p*4+1], bb = im.data[p*4+2];
      var isCyan = r < 150 && gg > 140 && bb > 140;
      var d = Math.abs(r - off.data[p*4]) + Math.abs(gg - off.data[p*4+1]) + Math.abs(bb - off.data[p*4+2]);
      if (d > 6) { own++; energy += d; if (isCyan) ownCyan++; }
      if (isCyan) cyan++;
      if (off.data[p*4] < 150 && off.data[p*4+1] > 140 && off.data[p*4+2] > 140) cyanOff++;
    }
    return { box: b, n: n, own: own, energy: energy, ownCyan: ownCyan, cyan: cyan, cyanOff: cyanOff,
             marks: nt.marks, skipped: nt.skipped, marks2: nt2.marks, skipped2: nt2.skipped,
             settled: st.ok, settleRepaints: st.repaints, aaOff: aaOff, aaOn: aaOn };
  }
  /* S46 r5 · H2b's yardstick: the thief UNDISTURBED at the same instant — the same clock, box,
   * lava-bounce phase and board, painted with the blow undone (play.hitAtMs far in the past: no
   * hit clip, no recoil, no flash) and the ghosts hidden, then put back and repainted. A count taken
   * at the start of the round was tried first and dropped: it moves with wall-clock time (1029 then
   * 881 px 500 ms apart on boardxl.html, 1205 then 911 on ?env=new; r5/gate-logs/noise-def-vs-envnew.log). */
  function undisturbedInk() {
    /* S46 r6 · the ghosts' visibility is put back to what it WAS (it used to be forced on), and the
     * restored state is settled before anything else reads the canvas */
    var pl = P.__play(), keep = pl.hitAtMs, keepHidden = !!pl.ghostsHidden;
    pl.hitAtMs = -1e9; P.__ghostsVisible(false);
    try { return ownInk(false); } finally { pl.hitAtMs = keep; P.__ghostsVisible(!keepHidden); settle(); }
  }
  /* S46 r4 · ONE repaint of the same instant with the THIEF'S SPRITE left out — the sheet or clip,
   * the lava bounce and the hit flash, i.e. every drawImage drawPlayer makes — while his spotlight,
   * his shadow, the ghosts and the board are drawn as usual. drawPlayer opens with ctx.save() and a
   * spotlight createRadialGradient centred on his own screen point with a NON-ZERO inner radius
   * (the ghosts' strike flashes start at 0, the rope's halo sits on the rope), and it closes with
   * the matching ctx.restore(); every drawImage on that context between the two is skipped. The
   * prototypes are restored in the finally block. It reports what it skipped so the caller can refuse a
   * comparison in which nothing was left out. */
  function repaintNoThief() {
    var pos = P.__pos(), pr = CanvasRenderingContext2D.prototype;
    var oS = pr.save, oR = pr.restore, oG = pr.createRadialGradient, oD = pr.drawImage;
    var depth = new WeakMap(), on = null, onAt = -1, marks = 0, skipped = 0;
    var near = function (a, b) { return Math.abs(a - b) < 0.01; };
    pr.save = function () { depth.set(this, (depth.get(this) || 0) + 1); return oS.apply(this, arguments); };
    pr.restore = function () {
      var d = (depth.get(this) || 0) - 1; depth.set(this, d);
      if (this === on && d < onAt) { on = null; onAt = -1; }
      return oR.apply(this, arguments);
    };
    pr.createRadialGradient = function (x0, y0, r0, x1, y1) {
      if (!marks && r0 > 0 && near(x0, pos[0]) && near(y0, pos[1]) && near(x1, pos[0]) && near(y1, pos[1])) {
        marks++; on = this; onAt = depth.get(this) || 0;
      }
      return oG.apply(this, arguments);
    };
    pr.drawImage = function () { if (this === on) { skipped++; return undefined; } return oD.apply(this, arguments); };
    try { P.repaint(); } finally { pr.save = oS; pr.restore = oR; pr.createRadialGradient = oG; pr.drawImage = oD; }
    return { marks: marks, skipped: skipped };
  }

  async function fresh(seed) {
    var st = P.roundState();
    if (st.phase.kind === 'runup' || st.phase.kind === 'game') R.forfeitRound(st);
    if (st.phase.kind !== 'bet-entry') R.newRound(st);
    st.balanceLamports = R.INITIAL_BALANCE;
    R.setFakeBusts(st, false);
    next = seed;
    var ok = await P.startRound();
    P.repaint();
    return ok === true;
  }
  async function pump() { if (P.__play().stalled) await R.pumpTapes(P.roundState()); }

  window.__hv = {
    art: function () { return P.__artReady(); },

    /* H1 — the flash footprint, at ONE instant, with and without the flash */
    flash: async function (control) {
      var pl = P.__play();
      pl.dir = null; pl.want = null; pl.facing = 'D';
      pl.hitAtMs = -1e9; P.repaint();
      var b = box();
      var A = grab(b), pngOff = png(b);
      pl.hitAtMs = pl.clockMs; P.repaint();
      if (control) paintOldFlash(b, 1.0);
      var B2 = grab(b), pngOn = png(b);
      var n = b.w * b.h, changed = 0, mask = new Uint8Array(n);
      for (var p = 0; p < n; p++) {
        var d = Math.abs(A.data[p*4] - B2.data[p*4]) + Math.abs(A.data[p*4+1] - B2.data[p*4+1]) + Math.abs(A.data[p*4+2] - B2.data[p*4+2]);
        if (d > 6) { changed++; mask[p] = 1; }
      }
      /* the four corners: 8 % of the box on a side, transparent in every sheet ever built */
      var k = Math.max(3, Math.round(0.08 * b.w)), corners = 0, cornerPx = 0;
      [[0,0],[b.w-k,0],[0,b.h-k],[b.w-k,b.h-k]].forEach(function (c) {
        for (var yy = 0; yy < k; yy++) for (var xx = 0; xx < k; xx++) { cornerPx++; if (mask[(c[1]+yy)*b.w + (c[0]+xx)]) corners++; }
      });
      pl.hitAtMs = -1e9; P.repaint();
      return { box: b, n: n, changed: changed, frac: changed / n, cornerPx: cornerPx, cornerChanged: corners, pngOff: pngOff, pngOn: pngOn };
    },

    /* H2 — force a tik, run the chase, count the thief's own ink H2B_SAMPLE_AFTER_BLOW_MS after
     * the blow lands (and, for the record only, at the frame after it) */
    strike: async function (control) {
      var pl = P.__play();
      pl.dir = null; pl.want = null; pl.facing = 'D';
      if (!pl.ghosts) { P.update(DT); await pump(); }
      /* the same record onTik() builds, on the ghost with the shortest lane distance is not needed:
       * any ghost sprints to the player at TIK_RUN_CELLS_PER_S and strikes on contact */
      pl.tik = { ghost: 0, atMs: pl.clockMs, strikeAtMs: null };
      var guard = 0, landed = null;
      while (guard++ < 4000) {
        P.update(DT); await pump();
        if (pl.tik && pl.tik.strikeAtMs !== null) { landed = { at: guard, strikeAtMs: pl.tik.strikeAtMs, hitAtMs: pl.hitAtMs, clock: pl.clockMs }; break; }
        if (!pl.tik) break;
      }
      if (!landed) return { landed: null };
      /* INFO, not gated (owner ruling 2026-11-13): the frame after hitAtMs, the instant the pre-r5
       * H2b looked at. His own visor px here are 0-4 on this build; printed every run. */
      P.update(DT); await pump();                 // THE FRAME AFTER hitAtMs
      pl.facing = 'D';
      var info = ownInk(false), infoAfterMs = pl.clockMs - pl.hitAtMs;
      var infoPng = png(info.box), infoRef = undisturbedInk();
      /* S46 r5 · step the SAME chase on, in the engine's own DT, to H2B_SAMPLE_AFTER_BLOW_MS after
       * the blow — a fixed moment, never chosen from what the frames show */
      var steps = 0;
      while (pl.clockMs - pl.hitAtMs < ${H2B_SAMPLE_AFTER_BLOW_MS} && steps++ < 200) { P.update(DT); await pump(); }
      pl.facing = 'D';
      var at = ownInk(control), atPng = png(at.box);
      /* S46 r6 · A/A around the yardstick: two repaints of the as-shipped instant must be identical
       * (0 px, 0 summed d, whole canvas) right before undisturbedInk() and right after it */
      var __snap = function () { var o = {}; var pl2 = P.__play(); Object.keys(pl2).forEach(function (kk) { var v = pl2[kk]; var t; try { t = (v !== null && typeof v === 'object') ? JSON.stringify(v, function (k2, v2) { return (typeof v2 === 'function') ? undefined : v2; }) : String(v); } catch (e) { t = 'UNSERIALISABLE'; } o[kk] = t; }); var st = P.roundState(); o.__phase = JSON.stringify(st.phase.kind); o.__balance = String(st.balanceLamports); return o; };
      var __hash = function () { var a2 = grabAll().data, h = 2166136261; for (var i = 0; i < a2.length; i++) { h ^= a2[i]; h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); };
      var aaBefore = aa();
      var h0 = __hash(), s0 = __snap(), k0 = Object.keys(P.__play()).sort().join(',');
      var ref = undisturbedInk();
      var h1 = __hash(), s1 = __snap(), k1 = Object.keys(P.__play()).sort().join(',');
      var aaAfter = aa();
      var h2 = __hash();
      var chg = Object.keys(s1).filter(function (k3) { return s0[k3] !== s1[k3]; });
      window.__stateDiag = { hashBefore: h0, hashAfterYardstick: h1, hashAfterAA: h2, sameKeys: k0 === k1, nKeys: Object.keys(s0).length, changedKeys: chg, hitAtMs: s1.hitAtMs, ghostsHidden: s1.ghostsHidden, clockMs: s1.clockMs, aaBefore: aaBefore, aaAfter: aaAfter };
      return { landed: landed, ref: ref, info: info, infoRef: infoRef, infoAfterMs: infoAfterMs, aaBefore: aaBefore, aaAfter: aaAfter,
               at: at, afterHitMs: pl.clockMs - pl.hitAtMs, tikOpen: !!pl.tik, png: atPng, infoPng: infoPng };
    },

    ready: async function (seed) { return await fresh(seed); },
  };
})();`;

/* ── RUN ─────────────────────────────────────────────────────────────────── */
mkdirSync(OUT, { recursive: true });
await new Promise((res) => server.listen(PORT, '127.0.0.1', res));
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', '--window-size=1600,900'], defaultViewport: { width: 1600, height: 900 } });
const results = [];
let pass = 0, fail = 0;
const ok = (id, what, cond, detail) => {
  const green = CONTROL ? !cond : cond;
  if (cond) pass++; else fail++;
  results.push({ id, what, pass: cond, detail });
  console.log(`  ${cond ? 'PASS' : 'FAIL'}  ${id}  ${what}\n        ${detail}`);
  return green;
};

try {
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html${ENV_NEW ? '?env=new' : ''}`, { waitUntil: 'load' });
  await page.waitForFunction('window.SwoobahXLPlay && window.SwoobahBoardXL && window.pinDrift', { timeout: 30000 });
  await page.evaluate(SETUP);
  await page.waitForFunction('window.__hv.art().all === true', { timeout: 60000, polling: 200 });
  console.log(`  _qa-hit-visible  ·  page boardxl.html${ENV_NEW ? '?env=new' : ''}  ·  port ${PORT}${CONTROL ? '  ·  CONTROL (the shipped flash rectangle and an opaque disc over the thief painted back — every aimed assertion must go RED)' : ''}`);
  console.log('  art', JSON.stringify(await page.evaluate('window.__hv.art()')));
  console.log('  SERVED js/xlplay.js: ' + (served.length ? [...new Set(served)].join(' | ') : 'NONE RECORDED'));

  await page.evaluate('window.__hv.ready(11)');
  const F = await page.evaluate(`window.__hv.flash(${CONTROL})`);
  writeFileSync(OUT + 'flash-off.png', Buffer.from(F.pngOff.split(',')[1], 'base64'));
  writeFileSync(OUT + 'flash-on.png', Buffer.from(F.pngOn.split(',')[1], 'base64'));

  /* S46 r4 · and the flash has to EXIST: with the thief never drawn there is no flash either, and
   * "0 of 3969 px changed" passed "< 0.70" (verify-r3/controls/hv-cur-nothief.log). */
  ok('H1a', 'the hit flash covers the CHARACTER, not the whole drawn box (changed fraction of the box < 0.70, and > 0: the flash is drawn at all)',
     F.frac < 0.70 && F.changed > 0, `${F.changed} of ${F.n} box px changed = ${(100 * F.frac).toFixed(1)} % · box ${F.box.w}x${F.box.h}`);
  ok('H1b', "and the box's four corners — transparent in every sheet — do not change at all",
     F.cornerChanged === 0, `${F.cornerChanged} of ${F.cornerPx} corner px changed`);

  await page.evaluate('window.__hv.ready(11)');
  const S = await page.evaluate(`window.__hv.strike(${CONTROL})`);
  console.log('STATEDIAG ' + JSON.stringify(await page.evaluate('window.__stateDiag')));
  if (S.landed) {
    writeFileSync(OUT + 'strike-frame.png', Buffer.from(S.png.split(',')[1], 'base64'));
    writeFileSync(OUT + 'blow-instant.png', Buffer.from(S.infoPng.split(',')[1], 'base64'));
  }
  ok('H2a', 'a forced tik actually lands a blow (play.hitAtMs is set by the chase, not by the harness)',
     !!S.landed, S.landed ? `struck after ${S.landed.at} ticks · hitAtMs ${Math.round(S.landed.hitAtMs)} · clock ${Math.round(S.landed.clock)}` : 'the chase never reached the player');
  /* S46 r5 · INFO, never gated (owner ruling 2026-11-13): the instant of the blow itself */
  if (S.landed) {
    const I = S.info;
    const line = `INFO  H2-blow  at the blow instant (${Math.round(S.infoAfterMs)} ms after hitAtMs) the thief shows ${I.ownCyan} own visor px ` +
                 `(cyan r<150,g>140,b>140 that change vs the thief-not-drawn repaint; ${I.cyan} cyan in the box, ${I.cyanOff} with him not drawn) and ` +
                 `${I.own} own px in all = ${(I.own / Math.max(1, S.infoRef.own)).toFixed(3)} of his ${S.infoRef.own} undisturbed at that instant ` +
                 `(ink energy ${(I.energy / Math.max(1, S.infoRef.energy)).toFixed(3)}) — not gated, on the wish list`;
    console.log('  ' + line);
    results.push({ id: 'H2-blow', what: 'INFO (not gated): own ink at the blow instant', pass: null, detail: line });
  }
  const A = S.at, R0 = S.ref;
  /* S46 r6 · gated: ENERGY ratio. Printed beside it as INFO: the r5 count ratio. */
  const eFrac = S.landed && R0.energy > 0 ? A.energy / R0.energy : 0;
  const cFrac = S.landed && R0.own > 0 ? A.own / R0.own : 0;
  /* the A/A guards: each measured pair identical, both sides settled, and the as-shipped instant
   * identical on two repaints right before and right after the yardstick (whole canvas, d > 0) */
  const aaZero = (x) => !!x && x.px === 0 && x.en === 0;
  const aaOk = !!S.landed && A.settled && R0.settled && aaZero(A.aaOff) && aaZero(A.aaOn) && aaZero(R0.aaOff) && aaZero(R0.aaOn) &&
               aaZero(S.aaBefore) && aaZero(S.aaAfter);
  ok('H2b', `${H2B_SAMPLE_AFTER_BLOW_MS} ms after hitAtMs the WHOLE thief is on screen: the INK ENERGY of his own px in his drawn box (summed d over the px that differ, d > 6, from a repaint of the same instant with his sprite left out) is >= ${H2B_MIN_OWN_ENERGY_FRAC.toFixed(2)} of the same energy at that same instant undisturbed (blow undone, ghosts hidden); every repaint pair settled and A/A-identical`,
     !!S.landed && R0.own > 0 && R0.energy > 0 && R0.marks === 1 && R0.skipped > 0 && A.marks === 1 && A.skipped > 0 &&
       R0.marks2 === 1 && R0.skipped2 > 0 && A.marks2 === 1 && A.skipped2 > 0 && aaOk &&
       S.afterHitMs >= H2B_SAMPLE_AFTER_BLOW_MS && S.afterHitMs < H2B_SAMPLE_AFTER_BLOW_MS + 16 && eFrac >= H2B_MIN_OWN_ENERGY_FRAC,
     S.landed ? `energy ${A.energy} of ${R0.energy} undisturbed at ${Math.round(S.afterHitMs)} ms after the blow = ${eFrac.toFixed(3)} (floor ${H2B_MIN_OWN_ENERGY_FRAC.toFixed(2)}) · ` +
                `INFO count ${A.own} of ${R0.own} own px = ${cFrac.toFixed(3)} (box ${A.n} px) · ` +
                `${A.ownCyan} of them visor cyan · tik ${S.tikOpen ? 'still open' : 'closed'} · ` +
                `thief-off repaints left out ${A.skipped},${A.skipped2} / ${R0.skipped},${R0.skipped2} sprite draw(s), marker found ${A.marks},${A.marks2}× / ${R0.marks},${R0.marks2}× (as shipped / undisturbed, each must be 1) · ` +
                `settled ${A.settled ? 'yes' : 'NO'} in ${A.settleRepaints} / ${R0.settled ? 'yes' : 'NO'} in ${R0.settleRepaints} repaints · ` +
                `A/A box pairs off ${A.aaOff.px}px/${A.aaOff.en} on ${A.aaOn.px}px/${A.aaOn.en} / off ${R0.aaOff.px}px/${R0.aaOff.en} on ${R0.aaOn.px}px/${R0.aaOn.en} · ` +
                `A/A whole canvas before the yardstick ${S.aaBefore.px}px/${S.aaBefore.en} (box ${S.aaBefore.boxPx}px/${S.aaBefore.boxEn}), after ${S.aaAfter.px}px/${S.aaAfter.en} (box ${S.aaAfter.boxPx}px/${S.aaAfter.boxEn}) · ` +
                `all must be 0` +
                `${CONTROL ? ' · control: opaque disc over his drawn box on both repaints' : ''}`
              : 'no strike');

  const clean = errs.length === 0;
  if (clean) pass++; else fail++;
  results.push({ id: 'H3', what: 'no page errors', pass: clean, detail: errs.join(' | ') || 'clean' });
  console.log(`  ${clean ? 'PASS' : 'FAIL'}  H3  no page errors\n        ${errs.join(' | ') || 'clean'}`);

  const aimed = results.filter((r) => r.id.startsWith('H1') || r.id === 'H2b');
  /* S46 r6 · a control only counts if the blow it is about actually landed: without H2a, H2b is red
   * for want of a strike and the control would pass vacuously. A no-blow control is INVALID (exit 1). */
  const h2a = results.find((r) => r.id === 'H2a');
  const controlValid = !!(h2a && h2a.pass);
  const servedLine = 'SERVED js/xlplay.js: ' + (served.length ? [...new Set(served)].join(' | ') : 'NONE RECORDED');
  const verdict = CONTROL
    ? (!controlValid ? 'INVALID CONTROL — no blow landed (H2a red), so H2b red proves nothing'
       : aimed.every((r) => !r.pass) ? 'GREEN (the control turns every aimed assertion RED; H2a: the blow landed)' : 'BROKEN CONTROL — an aimed assertion survived the shipped defect')
    : (fail === 0 ? 'GREEN' : 'RED');
  console.log(`\n  VERDICT  ${pass} of ${pass + fail} passed · ${verdict}  ·  ${servedLine}`);
  writeFileSync(OUT + 'REPORT.json', JSON.stringify({ control: CONTROL, verdict, served, results }, null, 1));
  if (!CONTROL && fail > 0) process.exitCode = 1;
  if (CONTROL && (!controlValid || aimed.some((r) => r.pass))) process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
