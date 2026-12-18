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
const OUT = 'output/hit-visible/';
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
  function paintOldDisc(i) {
    var gs = P.__ghostScreen(i);
    var ra = 1.85 * gs.sq;
    g.save(); g.fillStyle = 'rgba(255,120,60,0.55)';
    g.beginPath(); g.arc(gs.x, gs.y - (gs.ground || 0) * gs.sq, ra * (0.6 + 0.5 * gs.squash), 0, Math.PI * 2); g.fill(); g.restore();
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

    /* H2 — force a tik, run the chase, photograph the frame AFTER the blow lands */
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
      P.update(DT); await pump();                 // THE FRAME AFTER hitAtMs
      pl.facing = 'D';
      P.repaint();
      if (control) paintOldDisc(0);
      var b = box();
      var im = grab(b), n = b.w * b.h, cyan = 0, ink = 0;
      for (var p = 0; p < n; p++) {
        var r = im.data[p*4], gg = im.data[p*4+1], bb = im.data[p*4+2];
        if (r < 150 && gg > 140 && bb > 140) cyan++;
        if (r > 150 && gg > 60 && gg < 190 && bb < 110) ink++;   // the warm cloak, for the record
      }
      var gs = P.__ghostScreen(0);
      return { landed: landed, box: b, cyan: cyan, ink: ink, n: n,
               afterHitMs: pl.clockMs - pl.hitAtMs, squash: gs.squash, strike: gs.strike, png: png(b) };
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
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html`, { waitUntil: 'load' });
  await page.waitForFunction('window.SwoobahXLPlay && window.SwoobahBoardXL && window.pinDrift', { timeout: 30000 });
  await page.evaluate(SETUP);
  await page.waitForFunction('window.__hv.art().all === true', { timeout: 60000, polling: 200 });
  console.log(`  _qa-hit-visible  ·  port ${PORT}${CONTROL ? '  ·  CONTROL (the two shipped defects painted back — both must go RED)' : ''}`);
  console.log('  art', JSON.stringify(await page.evaluate('window.__hv.art()')));

  await page.evaluate('window.__hv.ready(11)');
  const F = await page.evaluate(`window.__hv.flash(${CONTROL})`);
  writeFileSync(OUT + 'flash-off.png', Buffer.from(F.pngOff.split(',')[1], 'base64'));
  writeFileSync(OUT + 'flash-on.png', Buffer.from(F.pngOn.split(',')[1], 'base64'));

  ok('H1a', 'the hit flash covers the CHARACTER, not the whole drawn box (changed fraction of the box < 0.70)',
     F.frac < 0.70, `${F.changed} of ${F.n} box px changed = ${(100 * F.frac).toFixed(1)} % · box ${F.box.w}x${F.box.h}`);
  ok('H1b', "and the box's four corners — transparent in every sheet — do not change at all",
     F.cornerChanged === 0, `${F.cornerChanged} of ${F.cornerPx} corner px changed`);

  await page.evaluate('window.__hv.ready(11)');
  const S = await page.evaluate(`window.__hv.strike(${CONTROL})`);
  if (S.landed) writeFileSync(OUT + 'strike-frame.png', Buffer.from(S.png.split(',')[1], 'base64'));
  ok('H2a', 'a forced tik actually lands a blow (play.hitAtMs is set by the chase, not by the harness)',
     !!S.landed, S.landed ? `struck after ${S.landed.at} ticks · hitAtMs ${Math.round(S.landed.hitAtMs)} · clock ${Math.round(S.landed.clock)}` : 'the chase never reached the player');
  ok('H2b', "on the frame after hitAtMs the thief's OWN ink is still on screen: his cyan visor (r<150,g>140,b>140) inside his drawn box > 0",
     !!S.landed && S.cyan > 0, S.landed ? `${S.cyan} cyan px (and ${S.ink} warm-cloak px) of ${S.n} box px · ${Math.round(S.afterHitMs)} ms after the blow · ghost squash ${(S.squash || 0).toFixed(3)}` : 'no strike');

  const clean = errs.length === 0;
  if (clean) pass++; else fail++;
  results.push({ id: 'H3', what: 'no page errors', pass: clean, detail: errs.join(' | ') || 'clean' });
  console.log(`  ${clean ? 'PASS' : 'FAIL'}  H3  no page errors\n        ${errs.join(' | ') || 'clean'}`);

  const aimed = results.filter((r) => r.id.startsWith('H1') || r.id === 'H2b');
  const verdict = CONTROL
    ? (aimed.every((r) => !r.pass) ? 'GREEN (the control turns every aimed assertion RED)' : 'BROKEN CONTROL — an aimed assertion survived the shipped defect')
    : (fail === 0 ? 'GREEN' : 'RED');
  console.log(`\n  VERDICT  ${pass} of ${pass + fail} passed · ${verdict}`);
  writeFileSync(OUT + 'REPORT.json', JSON.stringify({ control: CONTROL, verdict, results }, null, 1));
  if (!CONTROL && fail > 0) process.exitCode = 1;
  if (CONTROL && aimed.some((r) => r.pass)) process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
