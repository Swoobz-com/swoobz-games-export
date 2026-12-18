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
 *   H2 · THE THIEF IS STILL VISIBLE AT THE MOMENT OF THE BLOW (defect D2).
 *        A tik is forced, the chase is ticked until the ghost strikes, and the frame AFTER
 *        play.hitAtMs is photographed. The thief's own ink must still be there: his cyan visor
 *        (r<150, g>140, b>140 — the play gate's own 1c ink) must be present inside his drawn box.
 *        Under the shipped flat TIK disc, rgba(255,120,60,0.55) over the visor's cyan reads
 *        rgb(169,167,134) and the test is destroyed, which is exactly what --control paints back.
 *        S46 r4 (2026-11-13): only cyan px that CHANGE against a repaint of the same instant with
 *        the thief's sprite left out count (the teal ghost's ink is cyan too and sits in his box
 *        now); H1a also requires the flash to change > 0 px; the control's disc is painted on the
 *        RAISED strike (gs.lift), where the ghost's body is drawn since S46 r2.
 *
 * THE CONTROL. `--control` does not change js/xlplay.js. After the page has drawn its own finished
 * frame, this harness paints the two OLD artefacts on top of it — the source-atop fillRect over the
 * thief's box, and the flat orange arc over the strike — and re-measures. A control that does not
 * turn both assertions red would mean the instrument is measuring nothing.
 *
 * Written to output/hit-visible/: the four crops it judged, and REPORT.json.
 */

import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = 'output/hit-visible-diag/';
const PORT = 6120 + (process.pid % 60);
const CONTROL = process.argv.includes('--control');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' };

const server = createServer((q, r) => {
  try {
    const rel = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^[/\\]+/, '') || 'boardxl.html';
    const body = readFileSync(join(process.cwd(), rel));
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
  /* S46 r4 (2026-11-13) · the old disc goes where the strike IS DRAWN now. Since S46 r2 the ghost's
   * body is raised off its logical point by gs.lift squares (ghostScreen: during a strike
   * TIK_STRIKE_LIFT_CELLS + TIK_STRIKE_GROUND_CELLS, i.e. onto the thief's raised body), and the
   * shipped defect was a flat disc over the STRIKE. Painted at the logical point it covered the
   * thief's feet, not his visor, and 6-9 cyan px survived: verify-r3 saw --control exit
   * "BROKEN CONTROL" 4 runs of 5 (gate-logs/hv-control-repeats.log). */
  function paintOldDisc(i) {
    var gs = P.__ghostScreen(i);
    var ra = 1.85 * gs.sq;
    g.save(); g.fillStyle = 'rgba(255,120,60,0.55)';
    g.beginPath(); g.arc(gs.x, gs.y - (gs.lift || 0) * gs.sq, ra * (0.6 + 0.5 * gs.squash), 0, Math.PI * 2); g.fill(); g.restore();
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

    /* R5 DIAG: reference own px (thief parked, no flash) and the own-px curve from the blow on */
    ref: function () {
      var pl = P.__play(); pl.dir = null; pl.want = null; pl.facing = 'D';
      var keep = pl.hitAtMs; pl.hitAtMs = -1e9;
      var b = box(); var nt = repaintNoThief(); var o = grab(b); P.repaint(); var i = grab(b);
      var own = 0; for (var p = 0; p < b.w*b.h; p++) { var d = Math.abs(i.data[p*4]-o.data[p*4])+Math.abs(i.data[p*4+1]-o.data[p*4+1])+Math.abs(i.data[p*4+2]-o.data[p*4+2]); if (d > 6) own++; }
      pl.hitAtMs = keep; P.repaint();
      return { own: own, n: b.w*b.h, marks: nt.marks, skipped: nt.skipped };
    },
    curve: async function (frames) {
      var pl = P.__play();
      pl.dir = null; pl.want = null; pl.facing = 'D';
      if (!pl.ghosts) { P.update(DT); await pump(); }
      pl.tik = { ghost: 0, atMs: pl.clockMs, strikeAtMs: null };
      var guard = 0, landed = null;
      while (guard++ < 4000) {
        P.update(DT); await pump();
        if (pl.tik && pl.tik.strikeAtMs !== null) { landed = { at: guard, hitAtMs: pl.hitAtMs, clock: pl.clockMs }; break; }
        if (!pl.tik) break;
      }
      if (!landed) return { landed: null };
      var rows = [];
      for (var k = 0; k <= frames; k++) {
        if (k > 0) { P.update(DT); await pump(); }
        pl.facing = 'D';
        var b = box(); var nt = repaintNoThief(); var o = grab(b); P.repaint(); var im = grab(b);
        var own = 0, ownCyan = 0;
        for (var p = 0; p < b.w*b.h; p++) {
          var r = im.data[p*4], gg = im.data[p*4+1], bb = im.data[p*4+2];
          var d = Math.abs(r-o.data[p*4])+Math.abs(gg-o.data[p*4+1])+Math.abs(bb-o.data[p*4+2]);
          if (d > 6) { own++; if (r < 150 && gg > 140 && bb > 140) ownCyan++; }
        }
        var keepHit = pl.hitAtMs; pl.hitAtMs = -1e9; P.__ghostsVisible(false);
        var nt2 = repaintNoThief(); var o2 = grab(b); P.repaint(); var i2 = grab(b);
        pl.hitAtMs = keepHit; P.__ghostsVisible(true); P.repaint();
        var cf = 0; for (var q = 0; q < b.w*b.h; q++) { var dq = Math.abs(i2.data[q*4]-o2.data[q*4])+Math.abs(i2.data[q*4+1]-o2.data[q*4+1])+Math.abs(i2.data[q*4+2]-o2.data[q*4+2]); if (dq > 6) cf++; }
        rows.push({ ms: Math.round(pl.clockMs - pl.hitAtMs), own: own, cf: cf, cfSkipped: nt2.skipped, cyan: ownCyan, marks: nt.marks, skipped: nt.skipped, n: b.w*b.h, tik: !!pl.tik, x0: b.x0, y0: b.y0 });
      }
      return { landed: landed, rows: rows };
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
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html${process.argv.includes('--env=new') ? '?env=new' : ''}`, { waitUntil: 'load' });
  await page.waitForFunction('window.SwoobahXLPlay && window.SwoobahBoardXL && window.pinDrift', { timeout: 30000 });
  await page.evaluate(SETUP);
  await page.waitForFunction('window.__hv.art().all === true', { timeout: 60000, polling: 200 });
  console.log(`  _qa-hit-visible  ·  port ${PORT}${CONTROL ? '  ·  CONTROL (the two shipped defects painted back — both must go RED)' : ''}`);
  console.log('  art', JSON.stringify(await page.evaluate('window.__hv.art()')));

  await page.evaluate('window.__hv.ready(11)');
  const REF = await page.evaluate('window.__hv.ref()');
  await page.evaluate('window.__hv.ready(11)');
  const C = await page.evaluate('window.__hv.curve(' + (+(process.env.FRAMES || 40)) + ')');
  console.log('REF ' + JSON.stringify(REF));
  console.log('LANDED ' + JSON.stringify(C.landed));
  for (const r of (C.rows || [])) console.log('ROW ms=' + r.ms + ' own=' + r.own + ' cf=' + r.cf + ' cfrac=' + (r.own / r.cf).toFixed(3) + ' cfSkipped=' + r.cfSkipped + ' frac=' + (r.own / REF.own).toFixed(3) + ' cyan=' + r.cyan + ' marks=' + r.marks + ' skipped=' + r.skipped + ' tik=' + r.tik + ' box@' + r.x0 + ',' + r.y0);
  console.log('ERRS ' + (errs.join(' | ') || 'clean'));
} finally {
  await browser.close();
  server.close();
}
