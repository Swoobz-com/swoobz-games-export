/* THE COHESION CAMERA — S37.
 *
 *   node _cam-cohesion-s37.mjs
 *
 * Photographs the REAL game (boardxl.html, headed Chrome, 1600x900 @ DPR 1) in the states an
 * art-cohesion judge needs: the whole board, the rope dead and live, the four ghosts, the warden
 * through his four stages, a cast line-up, and bare-plate reference crops.
 *
 * READ-ONLY on js/ and assets/. Everything below drives the page through the exported seam
 * (__placeAt / setWant / update / repaint / __forceBuster / __ghostScreen / __hunter), the same way
 * _qa-xl-play.mjs and _qa-player-art.mjs do. It asserts nothing; it only photographs and measures.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = Number(process.env.CAM_PORT || 5199);
/* S37b: the re-shoot after the engine fixes goes somewhere else, so the BEFORE sheets survive to be
 * compared against. `CAM_OUT=output/cohesion-s37b/ node _cam-cohesion-s37.mjs`. */
const OUT = process.env.CAM_OUT || 'output/cohesion-s37/';

/* S37d - THE VIEWPORT IS AN OPTION NOW, because both cohesion reviews rejected this build on the
 * same line: there was not one phone frame in evidence (taste-guardian REJECT-6, reviewer item 8),
 * and at 57 columns a square is ~7 CSS px on a Pixel 7. `CAM_W/CAM_H/CAM_DPR` drive the page and
 * the browser window together - DPR matters as much as the box, because the sprites are drawn
 * through `imageSmoothingQuality high` and a 2.625x device pixel ratio is a different downscale
 * of the same 128 tile, not a resize of the same picture.
 *   desktop  CAM_OUT=output/cohesion-s37d/        node _cam-cohesion-s37.mjs
 *   phone    CAM_W=412 CAM_H=915 CAM_DPR=2.625 CAM_OUT=output/cohesion-s37d-mobile/ node ...
 * Every crop the camera takes is in CSS px and is clamped to the canvas, so the same file list
 * comes out of both runs and the two sets are directly comparable name by name. */
const VW = Number(process.env.CAM_W || 1600);
const VH = Number(process.env.CAM_H || 900);
const VDPR = Number(process.env.CAM_DPR || 1);

/* ── PAGE SIDE ───────────────────────────────────────────────────────────── */
const SETUP = `(function () {
  var B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, R = window.SwoobahXLRound;
  var cv = document.getElementById('screen');
  var g = cv.getContext('2d', { willReadFrequently: true });
  var DPR = cv.width / cv.getBoundingClientRect().width;
  var DT = 16;
  var COLS = B.MOVE.cols, ROWS = B.MOVE.rows;

  window.__shots = {};      // name -> dataURL
  window.__meta  = {};      // name -> measurement record

  /* ---- the deterministic seed door the play gate uses (crypto patched, commit() public) ---- */
  var _origGRV = crypto.getRandomValues.bind(crypto);
  var _nextSeed = null;
  function seedBytes(n) { var s = new Uint8Array(32); s[31] = n & 255; s[30] = (n >> 8) & 255; return s; }
  crypto.getRandomValues = function (arr) {
    if (_nextSeed !== null && arr.length === 32) { arr.set(seedBytes(_nextSeed)); _nextSeed = null; return arr; }
    if (arr.length === 8) { arr.fill(0); return arr; }
    return _origGRV(arr);
  };
  function commitSeeded(st, n) { _nextSeed = n; return R.commit(st); }

  /* ---- the walker (verbatim shape of _qa-xl-play's deterministic walk) ---- */
  var DIRS = [['left', -1, 0], ['right', 1, 0], ['up', 0, -1], ['down', 0, 1]];
  function legal(c, r, d) {
    var nc = c + d[1], nr = r + d[2];
    if (nr < 0 || nr >= ROWS) return null;
    if (nc < 0 || nc >= COLS) { if (!P.TUNNEL_ROWS[nr]) return null; nc = nc < 0 ? COLS - 1 : 0; }
    return B.isWalkable(nc, nr) ? [nc, nr] : null;
  }
  function hasPellet(i, j) {
    var d = B.pelletAt(i, j);
    return (d === 'o' || d === 'O') && !P.eatenMask()[j * COLS + i];
  }
  function chooseDir(c, r, cur) {
    var opts = [], i, n;
    for (i = 0; i < DIRS.length; i++) if (legal(c, r, DIRS[i])) opts.push(DIRS[i]);
    if (!opts.length) return null;
    var fwd = [];
    for (i = 0; i < opts.length; i++) {
      if (cur && opts[i][1] === -cur[1] && opts[i][2] === -cur[2]) continue;
      fwd.push(opts[i]);
    }
    var pool = fwd.length ? fwd : opts, hungry = [];
    for (i = 0; i < pool.length; i++) { n = legal(c, r, pool[i]); if (n && hasPellet(n[0], n[1])) hungry.push(pool[i]); }
    var pick = hungry.length ? hungry : pool;
    var h = ((c * 73856093) ^ (r * 19349663)) >>> 0;
    return pick[h % pick.length];
  }
  var walkCur = null, walkCell = null;
  function walkTick() {
    var pl = P.__play(), pc = P.playerCell(), target = pc, cur = null;
    if (pl.dir) { cur = ['x', pl.dir[0], pl.dir[1]]; var n = legal(pc[0], pc[1], cur); if (n) target = n; }
    if (!walkCell || target[0] !== walkCell[0] || target[1] !== walkCell[1] || !pl.dir) {
      walkCell = target;
      var d = chooseDir(target[0], target[1], cur || walkCur);
      if (d && !(cur && d[1] === -cur[1] && d[2] === -cur[2])) { walkCur = d; P.setWant(d[0]); }
    }
  }
  function walkReset() { walkCur = null; walkCell = null; }
  async function pump() { await R.pumpTapes(P.roundState()); }

  async function fresh(n) {
    var st = P.roundState();
    if (st.phase.kind === 'runup' || st.phase.kind === 'game') R.forfeitRound(st);
    if (st.phase.kind !== 'bet-entry') R.newRound(st);
    st.balanceLamports = R.INITIAL_BALANCE;
    R.setFakeBusts(st, false);
    walkReset();
    var ok = await commitSeeded(st, n);
    if (ok !== true) throw new Error('commit refused on seed ' + n);
    P.__ghostsVisible(true);            // the ambient cast is exactly what this camera is for
    return ok;
  }
  async function reachesWhole(n) {
    await fresh(n);
    var st = P.roundState(), guard = 0;
    while (st.phase.kind === 'runup' && guard++ < 4000) {
      var v = R.eatDot(st);
      if (v === 'stall') { await R.pumpTapes(st); continue; }
      if (v === 'ignored') break;
    }
    var whole = st.phase.kind === 'game';
    await fresh(n);
    return whole;
  }

  /* ---- the camera ---- */
  function crop(cx, cy, w, h, zoom) {
    /* S37d - EVERY COORDINATE IN THIS CAMERA IS A CANVAS PIXEL, NOT A CSS PIXEL.
     *
     * js/boardxl.js lays the board out in the canvas's OWN pixel space: view is computed from
     * cv.width/cv.height and cellToScreen returns canvas px. On the desktop shoot DPR is 1 and
     * the two spaces are numerically identical, which is why this was invisible for six sessions.
     * At a Pixel 7 (412x915 CSS, DPR 2.625 -> a 998x1423 canvas) they differ by 2.626x: the first
     * phone run multiplied engine coordinates by DPR a second time, sent the read window off the
     * canvas, and produced 33 of 41 crops flagged SUBJECT OUTSIDE with 8 fully black. That was the
     * camera, not the game. Crop windows, probes and the lava/stone searches below all now work in
     * canvas px, so the same call sites are correct at any device pixel ratio.
     *
     * THE WINDOW ALSO CANNOT BE BIGGER THAN THE CANVAS. Every crop size here is a fixed number
     * of CSS px chosen for a 1568x746 desktop board; on a Pixel 7 the board canvas is 380x542 CSS
     * px, so a 500-wide window does not fit. The old clamp computed (canvasCSSw - w) as a NEGATIVE
     * number, Math.max pinned x0 to 0, and the window then ran off the right edge into nothing:
     * the first phone run produced 33 of 41 crops flagged SUBJECT OUTSIDE, 8 of them fully black,
     * and every one of those was the camera missing the subject rather than the game hiding it.
     * The window is now clamped to the canvas FIRST, so a phone crop shows less of the board at
     * the same zoom instead of sliding off it, and the subject stays centred. */
    var CW = cv.width, CH = cv.height;
    w = Math.min(w, CW); h = Math.min(h, CH);
    var x0 = Math.round(cx - w / 2), y0 = Math.round(cy - h / 2);
    x0 = Math.max(0, Math.min(CW - w, x0));
    y0 = Math.max(0, Math.min(CH - h, y0));
    var c = document.createElement('canvas');
    c.width = w * zoom; c.height = h * zoom;
    var k = c.getContext('2d');
    k.imageSmoothingEnabled = false;
    k.drawImage(cv, x0, y0, w, h, 0, 0, w * zoom, h * zoom);
    return { canvas: c, x0: x0, y0: y0, w: w, h: h, zoom: zoom };
  }
  /* lit fraction + centre-vs-edge ink, so a black or subject-less crop is caught */
  function measure(c) {
    var k = c.getContext('2d'), d = k.getImageData(0, 0, c.width, c.height).data;
    var lit = 0, n = 0, W = c.width, H = c.height;
    var cx = W / 2, cy = H / 2, rr = Math.min(W, H) / 2;
    var ci = [0, 0, 0, 0], eo = [0, 0, 0, 0];
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var o = (y * W + x) * 4, s = d[o] + d[o + 1] + d[o + 2];
      n++; if (s > 40) lit++;
      var dx = x - cx, dy = y - cy, dd = Math.sqrt(dx * dx + dy * dy) / rr;
      if (dd < 0.30) { ci[0] += d[o]; ci[1] += d[o + 1]; ci[2] += d[o + 2]; ci[3]++; }
      else if (dd > 0.86 && dd <= 1.0) { eo[0] += d[o]; eo[1] += d[o + 1]; eo[2] += d[o + 2]; eo[3]++; }
    }
    var C = ci[3] ? [ci[0] / ci[3], ci[1] / ci[3], ci[2] / ci[3]] : [0, 0, 0];
    var E = eo[3] ? [eo[0] / eo[3], eo[1] / eo[3], eo[2] / eo[3]] : [0, 0, 0];
    return {
      litFrac: lit / n,
      centreInk: C.map(function (v) { return Math.round(v); }),
      edgeInk: E.map(function (v) { return Math.round(v); }),
      centreVsEdge: Math.round(Math.sqrt(Math.pow(C[0] - E[0], 2) + Math.pow(C[1] - E[1], 2) + Math.pow(C[2] - E[2], 2)) * 10) / 10,
    };
  }
  function engineState() {
    var pl = P.__play(), h = pl.hunter;
    return {
      clockMs: Math.round(pl.clockMs),
      playerCell: [pl.col, pl.row], playerPose: P.__playerPose(),
      ghosts: (pl.ghosts || []).map(function (q, i) {
        var sc = P.__ghostScreen(i), cl = P.__ghostClip(i);
        return { i: i, cell: [q.col, q.row], screen: [Math.round(sc.x), Math.round(sc.y)], clip: cl ? cl.clip + '#' + cl.frame : 'walk' };
      }),
      ghostsHidden: !!pl.ghostsHidden,
      rope: { dropped: P.ropeDropped(), cell: P.ropeCell(), live: P.hud().ropeLive, dropAtMs: Math.round(pl.ropeDropAtMs) },
      hunter: h ? { stage: h.stage, t: Math.round(h.t), cell: [h.col, h.row], script: h.script } : null,
      meter: window.SwoobahXL.formatMultiplier(P.hud().multiplierBps),
      phase: P.roundState().phase.kind,
      tik: pl.tik ? { ghost: pl.tik.ghost, striking: pl.tik.strikeAtMs !== null } : null,
    };
  }
  /* S38 - THE PHONE HAS A FOLLOW-CAMERA NOW, so a subject is not necessarily on the
   * canvas at all.
   *
   * js/xlmobile.js zooms the board about 4x on a portrait phone and scrolls it with the
   * thief, so at any instant roughly 18 of the 57 columns are on screen. Every locator in
   * this file (cellToScreen, __pos, __ghostScreen) already goes THROUGH that projection and
   * is therefore correct -- but for a subject that is off-window it returns a coordinate
   * outside the canvas, crop() clamps the window to the canvas, and the result is a
   * perfectly sharp picture of whatever happens to be at the edge (the ghost house, in the
   * S38 first run: 19 of 39 crops flagged).
   *
   * The fix is to FRAME the subject rather than to clamp to it. Both the crop centre and the
   * subject are converted out of canvas space into PLATE space (which no camera can move),
   * the phone camera is pinned there, the page is repainted -- synchronously, because the
   * pin makes the mobile layer report animating() === false and the harness has already
   * pinned the drift -- and the two points are converted back through the NEW projection.
   * The crop is then taken in canvas px at the delivered scale, exactly as before.
   *
   * THE DESKTOP BRANCH IS UNTOUCHED: 'mobile' is false whenever body.is-portrait is not on,
   * and the function then runs the same three lines it always ran. */
  function toPlate(x, y) { var v = B.view; return [(x - v.x) / v.scale, (y - v.y) / v.scale]; }
  function toCanvas(px, py) { var v = B.view; return [v.x + px * v.scale, v.y + py * v.scale]; }

  function shoot(name, cx, cy, w, h, zoom, note, subject) {
    var M = window.SwoobahXLMobile;
    var mobile = !!(M && M.active && M.active() && M.__pinCamera);
    var framed = null, savedFocus = null;
    if (mobile) {
      /* THE CALLER'S COORDINATES ARE CANVAS PX IN THE VIEW THAT IS ON THE SCREEN RIGHT NOW,
       * and a locator is often called once for four shots (the rope's four are all taken off
       * one cellToScreen). So the view this function LEAVES BEHIND has to be the view it
       * found, or every shot after the first converts a stale coordinate through a moved
       * camera -- which is exactly how the first S38 fix still flagged all seven rope crops
       * while the thief's and the ghosts' came out right. Hence: remember the focus, frame,
       * shoot, put the focus back and repaint, and only then hand the camera to the thief. */
      savedFocus = M.__pinned() || M.__state().camPlate;
      var centrePlate = toPlate(cx, cy);
      var subjPlate = subject ? toPlate(subject[0], subject[1]) : null;
      M.__pinCamera(centrePlate[0], centrePlate[1]);
      P.repaint();
      framed = toCanvas(centrePlate[0], centrePlate[1]);
      cx = framed[0]; cy = framed[1];
      if (subjPlate) subject = toCanvas(subjPlate[0], subjPlate[1]);
    }
    P.repaint();
    var c = crop(cx, cy, w, h, zoom);
    window.__shots[name] = c.canvas.toDataURL('image/png');
    var m = measure(c.canvas);
    var inside = null;
    if (subject) {
      inside = subject[0] >= c.x0 + 8 && subject[0] <= c.x0 + c.w - 8 &&
               subject[1] >= c.y0 + 8 && subject[1] <= c.y0 + c.h - 8;
      m.subjectScreen = [Math.round(subject[0]), Math.round(subject[1])];
      m.subjectOffsetInCrop = [Math.round(subject[0] - c.x0), Math.round(subject[1] - c.y0)];
      m.subjectInsideCrop = inside;
    }
    m.rect = [c.x0, c.y0, c.w, c.h];
    m.zoom = zoom;
    m.pixels = [c.canvas.width, c.canvas.height];
    m.note = note;
    m.state = engineState();
    if (mobile) {
      m.mobileFramed = [Math.round(cx), Math.round(cy)];
      m.mobileCamera = M.__pinned();
      M.__pinCamera(savedFocus[0], savedFocus[1]);
      P.repaint();              /* the view is now byte-for-byte the one this call found */
    }
    window.__meta[name] = m;
    return m;
  }

  /* compose a labelled strip out of already-taken shots */
  async function compose(name, entries, note) {
    var imgs = await Promise.all(entries.map(function (e) {
      return new Promise(function (res, rej) {
        var im = new Image();
        im.onload = function () { res(im); }; im.onerror = rej;
        im.src = window.__shots[e.shot];
      });
    }));
    var GAP = 14, LAB = 30, PAD = 14;
    var W = PAD * 2 + imgs.reduce(function (a, im) { return a + im.width; }, 0) + GAP * (imgs.length - 1);
    var H = PAD * 2 + LAB + Math.max.apply(null, imgs.map(function (im) { return im.height; }));
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var k = c.getContext('2d');
    k.imageSmoothingEnabled = false;
    k.fillStyle = '#121016'; k.fillRect(0, 0, W, H);
    var x = PAD;
    for (var i = 0; i < imgs.length; i++) {
      k.drawImage(imgs[i], x, PAD);
      k.fillStyle = '#e8e2ea';
      k.font = '600 17px ui-sans-serif, system-ui, sans-serif';
      k.textAlign = 'center'; k.textBaseline = 'middle';
      k.fillText(entries[i].label, x + imgs[i].width / 2, PAD + imgs[i].height + LAB / 2 + 2);
      x += imgs[i].width + GAP;
    }
    window.__shots[name] = c.toDataURL('image/png');
    window.__meta[name] = { composedFrom: entries.map(function (e) { return e.shot; }), pixels: [W, H], note: note };
  }

  /* find the reddest w*h window on the plate: the lava */
  function findLava(w, h) {
    var W = cv.width, H = cv.height;                 // S37d: canvas px, see crop()
    var d = g.getImageData(0, 0, cv.width, cv.height).data;
    var best = null;
    for (var y = h / 2; y < H - h / 2; y += 20) {
      for (var x = w / 2; x < W - w / 2; x += 20) {
        var sc = 0, n = 0;
        for (var j = -h / 2; j < h / 2; j += 8) for (var i = -w / 2; i < w / 2; i += 8) {
          var px = Math.round(x + i), py = Math.round(y + j);
          var o = (py * cv.width + px) * 4;
          sc += (d[o] - d[o + 2]); n++;
        }
        sc /= n;
        if (!best || sc > best.score) best = { x: x, y: y, score: sc };
      }
    }
    return best;
  }

  /* the w*h window with the most BASALT in it: dark purple stone, neither lava (r-b large) nor the
   * pale ghost-house slab (bright and desaturated). Excludes the middle of the board where the slab is. */
  function findStone(w, h) {
    var W = cv.width, H = cv.height;                 // S37d: canvas px, see crop()
    var d = g.getImageData(0, 0, cv.width, cv.height).data;
    var house = B.cellToScreen(Math.floor(COLS / 2), Math.floor(ROWS / 2));
    var best = null;
    for (var y = h / 2; y < H - h / 2; y += 16) {
      for (var x = w / 2; x < W - w / 2; x += 16) {
        if (Math.abs(x - house[0]) < 260 && Math.abs(y - house[1]) < 200) continue;
        var hit = 0, n = 0;
        for (var j = -h / 2; j < h / 2; j += 4) for (var i = -w / 2; i < w / 2; i += 4) {
          var o = (Math.round(y + j) * cv.width + Math.round(x + i)) * 4;
          var r = d[o], gg = d[o + 1], b = d[o + 2];
          n++;
          if (r - b < 45 && r > 45 && r < 175 && gg < 105) hit++;      // basalt
        }
        var sc = hit / n;
        if (!best || sc > best.score) best = { x: x, y: y, score: sc };
      }
    }
    return best;
  }

  /* S38 - ON A PHONE THE PROJECTION IS PINNED FOR THE WHOLE RUN.
   *
   * The desktop board never moves, which is the reason a coordinate taken once (the rope's
   * cellToScreen, say) is still valid four shots and two awaits later. The phone's follow-camera
   * breaks that: a paint during any await slides the world and every stored coordinate goes stale
   * -- the four LIVE rope crops stayed flagged for exactly that reason. So the phone run parks the
   * camera on the board's centre square and leaves it there; shoot() moves it to frame each subject
   * and puts it back. The projection is then as stable as the desktop's and every locator in this
   * file keeps meaning what it says. */
  var MOBILE = !!(window.SwoobahXLMobile && window.SwoobahXLMobile.active && window.SwoobahXLMobile.active()
                  && window.SwoobahXLMobile.__pinCamera);
  if (MOBILE) {
    var midXY = B.cellToScreen((COLS / 2) | 0, (ROWS / 2) | 0);
    var midP = toPlate(midXY[0], midXY[1]);
    window.SwoobahXLMobile.__pinCamera(midP[0], midP[1]);
    P.repaint();
  }

  window.__cam = {
    DT: DT, DPR: DPR, mobile: MOBILE,
    fresh: fresh, reachesWhole: reachesWhole, walkTick: walkTick, pump: pump, walkReset: walkReset,
    shoot: shoot, compose: compose, engineState: engineState, findLava: findLava, findStone: findStone,
    toPlate: toPlate, toCanvas: toCanvas,
    canvasSize: [cv.width, cv.height, DPR],
    cellToScreen: function (c, r) { return B.cellToScreen(c, r); },
    isWalkable: function (c, r) { return B.isWalkable(c, r); },
    cols: COLS, rows: ROWS,
    cssSize: [Math.round(cv.width / DPR), Math.round(cv.height / DPR)],
    canvasSizePx: [cv.width, cv.height],
    /* mean ink + red-minus-blue over a square patch, in CSS px */
    probe: function (x, y, half) {
      var x0 = Math.max(0, Math.round(x - half)), y0 = Math.max(0, Math.round(y - half));   // S37d: canvas px
      var n = Math.round(2 * half);
      n = Math.min(n, cv.width - x0, cv.height - y0);
      if (n < 2) return { r: 0, g: 0, b: 0, rb: 0 };
      var d = g.getImageData(x0, y0, n, n).data, R = 0, G = 0, Bb = 0, k = 0;
      for (var i = 0; i < d.length; i += 4) { R += d[i]; G += d[i + 1]; Bb += d[i + 2]; k++; }
      return { r: R / k, g: G / k, b: Bb / k, rb: (R - Bb) / k };
    },
    step: function (n) { for (var i = 0; i < n; i++) P.update(DT); },
    /* drive the walker, watching for a condition every tick */
    drive: async function (maxTicks, watchName) {
      var P2 = P, hits = {};
      for (var i = 0; i < maxTicks; i++) {
        walkTick(); P2.update(DT);
        if (P2.__play().stalled) await pump();
        if (!P2.roundRunning()) return { stoppedAt: i, reason: 'round over', hits: hits };
      }
      return { stoppedAt: maxTicks, reason: 'ticks', hits: hits };
    },
  };
  return { canvas: [cv.width, cv.height], dpr: DPR, cols: COLS, rows: ROWS };
})()`;

/* ── NODE SIDE ───────────────────────────────────────────────────────────── */
mkdirSync(OUT, { recursive: true });
const log = (s) => console.log(s);
let browser = null;
const written = [];

try {
  if (!existsSync(CHROME)) throw new Error('Chrome is not at ' + CHROME);
  browser = await puppeteer.launch({
    executablePath: CHROME, headless: false,
    args: ['--no-sandbox', `--window-size=${VW + 20},${VH + 100}`,
           `--force-device-scale-factor=${VDPR}`],
    defaultViewport: null,
  });
  const page = (await browser.pages())[0] || await browser.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
  page.on('response', (r) => { if (r.status() >= 400 && !/favicon/.test(r.url())) errs.push(r.status() + ' ' + r.url().slice(-70)); });
  await page.setViewport({ width: VW, height: VH, deviceScaleFactor: VDPR,
                           isMobile: VDPR > 1, hasTouch: VDPR > 1 });
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html`, { waitUntil: 'networkidle0', timeout: 60000 });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 40000 });
  await page.waitForFunction('!!window.SwoobahXLPlay', { timeout: 40000 });
  await page.evaluate('window.SwoobahXLPlay.__setManual(true); window.pinDrift(0);');
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all === true', { timeout: 60000 });
  const geo = await page.evaluate(SETUP);
  log(`  canvas ${geo.canvas.join('x')} @ DPR ${geo.dpr} · board ${geo.cols}x${geo.rows}`);
  log(`  artReady ${JSON.stringify(await page.evaluate('window.SwoobahXLPlay.__artReady()'))}`);

  /* ═══ 1 · THE SEED, THEN THE WHOLE BOARD, ghosts patrolling, thief parked, no Buster ═══ */
  const seed = await page.evaluate(async () => {
    for (let s = 70; s < 95; s++) if (await window.__cam.reachesWhole(s)) return s;
    return null;
  });
  if (seed === null) throw new Error('no seed in 70..95 reaches 1.000x');
  log(`  seed ${seed} (reaches 1.000x)`);

  /* ═══ 2 · THE ROPE (FIRST: the rope falls on dot 10, and 'dead' only exists before 1.000x), DEAD THEN LIVE ═══ */
  const rope = await page.evaluate(async () => {
    const P = window.SwoobahXLPlay, R = window.SwoobahXLRound, C = window.__cam;
    const PARK = [0, 13];
    const st = P.roundState();
    P.__placeAt(28, 23);
    /* to the rope drop — dot 10, long before 1.000x */
    for (let i = 0; i < 4000 && !P.ropeDropped(); i++) {
      C.walkTick(); P.update(C.DT);
      if (P.__play().stalled) await C.pump();
      if (!P.roundRunning()) break;
    }
    if (!P.ropeDropped()) return { err: 'the rope never dropped' };
    const cell = P.ropeCell();
    const xy = C.cellToScreen(cell[0], cell[1]);
    /* the thief walks away so he is not in the rope crop; the drop plays out (30 f @ 24 fps) */
    P.__placeAt(PARK[0], PARK[1]);
    for (let i = 0; i < Math.ceil(1400 / C.DT); i++) P.update(C.DT);
    const deadWhole = R.isWhole(st), deadHud = P.hud().ropeLive;
    C.shoot('rope-dead-1x', xy[0], xy[1], 220, 220, 1, 'the landed rope BEFORE 1.000x — dead', xy);
    C.shoot('rope-dead-2x', xy[0], xy[1], 220, 220, 2, 'the same pixels at 2x', xy);
    C.shoot('detail-rope-dead-4x', xy[0], xy[1], 110, 110, 4, 'THE ROPE, dead, at 4x', xy);
    C.shoot('rope-context-1x', xy[0], xy[1], 500, 400, 1, 'the dead rope with its lane, its pellets and the CASHOUT sign', xy);
    const deadState = C.engineState();
    /* on to 1.000x */
    P.__placeAt(28, 23);
    for (let i = 0; i < 6000 && !R.isWhole(st); i++) {
      C.walkTick(); P.update(C.DT);
      if (P.__play().stalled) await C.pump();
      if (!P.roundRunning()) break;
    }
    const whole = R.isWhole(st);
    P.__placeAt(PARK[0], PARK[1]);
    for (let i = 0; i < 40; i++) P.update(C.DT);     // let the sign's blink land somewhere lit
    C.shoot('rope-live-1x', xy[0], xy[1], 220, 220, 1, 'the SAME pixels after 1.000x — live', xy);
    C.shoot('rope-live-2x', xy[0], xy[1], 220, 220, 2, 'the same pixels at 2x', xy);
    C.shoot('detail-rope-live-4x', xy[0], xy[1], 110, 110, 4, 'THE ROPE, live, at 4x', xy);
    C.shoot('rope-context-live-1x', xy[0], xy[1], 500, 400, 1, 'the live rope with lane, pellets and the CASHOUT sign lit', xy);
    return { cell, xy: [Math.round(xy[0]), Math.round(xy[1])], deadWhole, deadHud, whole, liveHud: P.hud().ropeLive,
             deadState, liveState: C.engineState() };
  });
  if (rope.err) log('  ⚠ rope: ' + rope.err);
  else {
    written.push('rope-dead-1x.png', 'rope-dead-2x.png', 'rope-context-1x.png', 'rope-live-1x.png', 'rope-live-2x.png', 'rope-context-live-1x.png');
    log(`  rope cell ${JSON.stringify(rope.cell)} at ${JSON.stringify(rope.xy)} · dead(whole=${rope.deadWhole}, hud=${rope.deadHud}) -> live(whole=${rope.whole}, hud=${rope.liveHud}) · meter ${rope.liveState.meter}`);
  }


  /* let the ghosts spread out and the thief eat a while */
  await page.evaluate(async () => { await window.__cam.drive(420); });

  /* park the thief on a wide lane square, ghosts keep their pose */
  const parked = await page.evaluate(() => {
    const P = window.SwoobahXLPlay, C = window.__cam;
    const pc = P.playerCell();
    P.__placeAt(pc[0], pc[1]);
    P.repaint();
    return C.engineState();
  });
  await page.screenshot({ path: OUT + 'board-full.png' });
  written.push('board-full.png');
  log(`  board-full · thief ${JSON.stringify(parked.playerCell)} · ghosts ${parked.ghosts.map(g => g.cell.join(',')).join(' | ')} · meter ${parked.meter}`);

  /* the thief's own 2x crop, on his real background */
  await page.evaluate(() => {
    const P = window.SwoobahXLPlay, C = window.__cam;
    const p = P.__pos();
    const lift = P.PLAYER_ART_LIFT_CELLS * P.__cellPx(P.__play().col, P.__play().row);
    C.shoot('thief-2x', p[0], p[1] - lift * 0.6, 220, 220, 2, 'the thief parked, mid-glide pose, on his lane', [p[0], p[1] - lift * 0.6]);
    C.shoot('thief-1x', p[0], p[1] - lift * 0.6, 220, 220, 1, 'the same crop at true on-screen size', [p[0], p[1] - lift * 0.6]);
    C.shoot('detail-thief-4x', p[0], p[1] - lift * 0.6, 110, 110, 4, 'THE THIEF at 4x — material, key, rim and gloss', [p[0], p[1] - lift * 0.6]);
  });

  /* ═══ 3 · THE GHOSTS ═══ */
  /* per colour, one 2x crop each, taken now */
  const ghostShots = await page.evaluate(() => {
    const P = window.SwoobahXLPlay, C = window.__cam;
    const COLOURS = ['cyan', 'violet', 'pink', 'white'];
    const out = [];
    for (let i = 0; i < 4; i++) {
      const s = P.__ghostScreen(i);
      const m = C.shoot('ghost-' + COLOURS[i] + '-2x', s.x, s.y, 220, 220, 2,
                        'ghost ' + i + ' (' + COLOURS[i] + ') walking its lane', [s.x, s.y]);
      C.shoot('detail-ghost-' + COLOURS[i] + '-4x', s.x, s.y, 110, 110, 4,
              'ghost ' + COLOURS[i] + ' at 4x — material, key, rim and gloss', [s.x, s.y]);
      out.push({ colour: COLOURS[i], m });
    }
    return out;
  });
  for (const g of ghostShots) {
    written.push(`ghost-${g.colour}-2x.png`);
    log(`  ghost-${g.colour}-2x · lit ${(100 * g.m.litFrac).toFixed(1)}% · centre ${g.m.centreInk} vs edge ${g.m.edgeInk} (Δ${g.m.centreVsEdge}) · inside ${g.m.subjectInsideCrop}`);
  }

  /* two ghosts beside the thief: drive until the tightest pair-plus-thief frame, and hunt a taunt */
  const pairAndTaunt = await page.evaluate(async () => {
    const P = window.SwoobahXLPlay, C = window.__cam;
    const COLOURS = ['cyan', 'violet', 'pink', 'white'];
    let pairDone = false, tauntDone = null;
    let best = null;
    for (let t = 0; t < 3750 && !(pairDone && tauntDone); t++) {      // 60 s of scripted walk at 16 ms
      C.walkTick(); P.update(C.DT);
      if (P.__play().stalled) await C.pump();
      if (!P.roundRunning()) break;
      const p = P.__pos();
      const gs = [0, 1, 2, 3].map((i) => P.__ghostScreen(i));
      const d = gs.map((s, i) => ({ i, d: Math.hypot(s.x - p[0], s.y - p[1]), s })).sort((a, b) => a.d - b.d);
      /* the two nearest ghosts and the thief, all inside a 460x360 box */
      if (!pairDone && d[1].d < 190) {
        const xs = [p[0], d[0].s.x, d[1].s.x], ys = [p[1], d[0].s.y, d[1].s.y];
        const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
        if (Math.max(...xs) - Math.min(...xs) < 380 && Math.max(...ys) - Math.min(...ys) < 280) {
          C.shoot('ghosts-1x', cx, cy, 460, 360, 1, 'two ghosts on the lanes beside the thief, true size', [p[0], p[1]]);
          C.shoot('ghosts-2x', cx, cy, 460, 360, 2, 'the same frame at 2x', [p[0], p[1]]);
          best = { thief: P.playerCell(), near: d.slice(0, 2).map((q) => ({ i: q.i, colour: COLOURS[q.i], px: Math.round(q.d) })) };
          pairDone = true;
        }
      }
      if (!tauntDone) {
        for (let i = 0; i < 4; i++) {
          const cl = P.__ghostClip(i);
          if (cl && cl.clip === 'taunt' && cl.frame > 4 && cl.frame < 24) {
            const s = P.__ghostScreen(i);
            C.shoot('ghost-taunt-2x', s.x, s.y, 220, 220, 2,
                    'ghost ' + i + ' (' + COLOURS[i] + ') mid-TAUNT, clip frame ' + cl.frame, [s.x, s.y]);
            tauntDone = { i, colour: COLOURS[i], frame: cl.frame };
            break;
          }
        }
      }
    }
    return { pair: best, taunt: tauntDone, running: P.roundRunning(), state: C.engineState() };
  });
  if (pairAndTaunt.pair) { written.push('ghosts-1x.png', 'ghosts-2x.png'); log(`  ghosts-{1x,2x} · thief ${JSON.stringify(pairAndTaunt.pair.thief)} · nearest ${JSON.stringify(pairAndTaunt.pair.near)}`); }
  else log('  ⚠ no frame in 60 s put two ghosts within 190 px of the thief');
  if (pairAndTaunt.taunt) { written.push('ghost-taunt-2x.png'); log(`  ghost-taunt-2x · ${JSON.stringify(pairAndTaunt.taunt)}`); }
  else log('  ⚠ no taunt fired in the 60 s scripted walk');

  /* the STRIKE — the tik's own pose. Induced on the presentation state (play.tik + the ghost's
   * strikeAtMs), which is exactly the two fields a real tik event writes; nothing in js/ is edited
   * and no money moves. Labelled as induced in INDEX.md. */
  const strike = await page.evaluate(() => {
    const P = window.SwoobahXLPlay, C = window.__cam;
    const COLOURS = ['cyan', 'violet', 'pink', 'white'];
    const pl = P.__play();
    if (!pl.ghosts) return null;
    /* pick the ghost nearest the thief so the strike lands in a believable place */
    const p = P.__pos();
    let i = 0, bd = Infinity;
    for (let k = 0; k < 4; k++) { const s = P.__ghostScreen(k); const d = Math.hypot(s.x - p[0], s.y - p[1]); if (d < bd) { bd = d; i = k; } }
    pl.tik = { ghost: i, atMs: pl.clockMs, strikeAtMs: pl.clockMs };
    pl.ghosts[i].strikeAtMs = pl.clockMs;
    P.update(C.DT * 3);                       // a few frames into the 180 ms blow
    const s = P.__ghostScreen(i), cl = P.__ghostClip(i);
    const m = C.shoot('ghost-strike-2x', s.x, s.y, 220, 220, 2,
                      'ghost ' + i + ' (' + COLOURS[i] + ') mid-STRIKE on the thief — INDUCED tik (play.tik + strikeAtMs set on the page, the same two fields a real tik writes)',
                      [s.x, s.y]);
    /* and let it clear so nothing downstream is photographed mid-blow */
    for (let k = 0; k < 30; k++) P.update(C.DT);
    return { i, colour: COLOURS[i], clip: cl ? cl.clip + '#' + cl.frame : null, m };
  });
  if (strike) { written.push('ghost-strike-2x.png'); log(`  ghost-strike-2x · ${strike.colour} · clip ${strike.clip} · lit ${(100 * strike.m.litFrac).toFixed(1)}%`); }
  else log('  ⚠ strike not reachable (no ghosts)');

  /* ═══ 4 · BARE-PLATE REFERENCE CROPS (taken before the Buster, cast moved away) ═══ */
  const refs = await page.evaluate(() => {
    const P = window.SwoobahXLPlay, C = window.__cam;
    P.__ghostsVisible(false);
    P.__placeAt(0, 13);
    P.repaint();
    /* a lane square, far from the rope and the thief */
    /* a LANE square: three walkable in a row, as low on the plate as possible (the biggest squares,
     * where the material reads best). A RUIN WALL: the 220x220 window with the most basalt in it —
     * the maze walls are only one or two squares thick, so no cell-based pick can avoid the lava
     * beside them; the densest-stone window is the honest answer. */
    let lane = null;
    const laneCands = [];
    for (let r = 4; r < C.rows - 3; r++) for (let c = 6; c < C.cols - 6; c++) {
      const xy = C.cellToScreen(c, r);
      /* S38: the margin test keeps the crop off the plate's edge on the DESKTOP, where the whole
       * board is on the canvas. On the phone the camera shows ~18 of 57 columns and shoot() frames
       * whatever it is given, so the test would reject every candidate and the lane reference crop
       * would silently go missing (it did: 39 PNGs instead of 41). */
      if (!C.mobile && (xy[0] < 240 || xy[0] > C.cssSize[0] - 240 || xy[1] < 130 || xy[1] > C.cssSize[1] - 130)) continue;
      if (C.isWalkable(c, r) && C.isWalkable(c + 1, r) && C.isWalkable(c - 1, r)) laneCands.push({ c, r, xy });
    }
    laneCands.sort((a, b) => b.xy[1] - a.xy[1]);
    lane = laneCands[0] || null;
    const wall = C.findStone(220, 220);
    const lava = C.findLava(220, 220);
    const out = {};
    if (lane) out.lane = C.shoot('ref-lane-2x', lane.xy[0], lane.xy[1], 220, 220, 2, 'BARE PLATE: a lane square with its pellets, cell ' + lane.c + ',' + lane.r);
    if (wall) out.wall = C.shoot('ref-ruin-2x', wall.x, wall.y, 220, 220, 2, 'BARE PLATE: the densest RUIN/BASALT window on the plate (' + (100 * wall.score).toFixed(0) + '% stone pixels), off the ghost house');
    if (lava) out.lava = C.shoot('ref-lava-2x', lava.x, lava.y, 220, 220, 2, 'BARE PLATE: the lava edge (reddest 220x220 window on the plate, r-b ' + lava.score.toFixed(1) + ')');
    if (lane) C.shoot('detail-plate-lane-4x', lane.xy[0], lane.xy[1], 110, 110, 4, 'BARE PLATE lane at 4x — the material the cast has to sit in');
    if (wall) C.shoot('detail-plate-ruin-4x', wall.x, wall.y, 110, 110, 4, 'BARE PLATE ruin/basalt wall at 4x');
    if (lava) C.shoot('detail-plate-lava-4x', lava.x, lava.y, 110, 110, 4, 'BARE PLATE lava edge at 4x');
    P.__ghostsVisible(true);
    return { lane, wall, lava, out };
  });
  log(`  reference crops · lane cell ${JSON.stringify(refs.lane && [refs.lane.c, refs.lane.r])} · ruin px ${JSON.stringify(refs.wall && [Math.round(refs.wall.x), Math.round(refs.wall.y), Math.round(100 * refs.wall.score) + '% stone'])} · lava px ${JSON.stringify(refs.lava && [Math.round(refs.lava.x), Math.round(refs.lava.y)])}`);

  /* ═══ 5 · THE WARDEN, FOUR STAGES ═══ */
  const warden = await page.evaluate(async () => {
    const P = window.SwoobahXLPlay, C = window.__cam;
    P.__placeAt(28, 23); P.repaint();
    const notes = {};
    /* a REAL Buster on script B: approach -> search -> approach2 -> lunge -> caught */
    P.__forceBuster(false, 137, 'B');
    if (!P.__hunter()) return { err: 'no Buster spawned' };
    const shootHunter = (name, note, zoom, w, h) => {
      const h0 = P.__hunter();
      return C.shoot(name, h0.x, h0.y, w || 220, h || 220, zoom, note, [h0.x, h0.y]);
    };
    /* APPROACH: half way down leg 1 */
    const half = Math.round(P.HUNTER_APPROACH_MS / 2 / C.DT);
    for (let i = 0; i < half; i++) P.update(C.DT);
    notes.approach = { stage: P.__hunter().stage };
    shootHunter('warden-approach-1x', 'the warden walking leg 1 toward the thief (stage approach)', 1);
    shootHunter('warden-approach-2x', 'the same frame at 2x', 2);
    shootHunter('detail-warden-approach-4x', 'THE WARDEN mid-approach (walk sheet, not a clip) at 4x', 4, 110, 110);
    /* THE CONTEXT FRAME: the warden closing, still a few squares clear of the thief, so a judge sees
     * both bodies whole and separated. Taken opportunistically INSIDE the stage advances below —
     * a loop of its own would run the Buster past the stages this camera still has to photograph. */
    let ctx = false;
    const tryCtx = () => {
      if (ctx) return;
      const h0 = P.__hunter(); if (!h0) return;
      const p = P.__pos(), d = Math.hypot(h0.x - p[0], h0.y - p[1]);
      if (d <= 60 || d >= 200) return;
      C.shoot('warden-context-1x', (h0.x + p[0]) / 2, (h0.y + p[1]) / 2, 500, 400, 1,
              'the warden closing on the thief, both bodies whole and separated (' + Math.round(d) + ' px apart), true on-screen size',
              [h0.x, h0.y]);
      notes.context = { stage: h0.stage, apartPx: Math.round(d) };
      ctx = true;
    };
    tryCtx();
    /* SEARCH */
    for (let i = 0; i < 4000 && P.__hunter() && P.__hunter().stage !== 'search'; i++) { P.update(C.DT); tryCtx(); }
    if (P.__hunter() && P.__hunter().stage === 'search') {
      for (let i = 0; i < Math.round(P.HUNTER_SEARCH_MS / 2 / C.DT); i++) P.update(C.DT);
      notes.search = { stage: P.__hunter().stage, t: Math.round(P.__hunter().t), clip: P.__hunterClip() };
      shootHunter('warden-search-2x', 'the warden mid-SEARCH ("NOBODY HERE" hold, script B)', 2);
    } else notes.search = { reached: false };
    /* LUNGE */
    for (let i = 0; i < 8000 && P.__hunter() && P.__hunter().stage !== 'lunge'; i++) { P.update(C.DT); tryCtx(); }
    if (P.__hunter() && P.__hunter().stage === 'lunge') {
      P.update(C.DT * 2);
      notes.lunge = { stage: P.__hunter().stage, t: Math.round(P.__hunter().t), clip: P.__hunterClip() };
      shootHunter('warden-lunge-2x', 'the warden mid-LUNGE, on the square next to the thief', 2);
      /* the context frame: warden and thief together, at true size */
      const h0 = P.__hunter(), p = P.__pos();
      C.shoot('warden-context-lunge-1x', (h0.x + p[0]) / 2, (h0.y + p[1]) / 2, 500, 400, 1,
              'the warden at the moment of contact, on top of the thief, true on-screen size', [h0.x, h0.y]);
    } else notes.lunge = { reached: false };
    /* CAUGHT */
    for (let i = 0; i < 4000 && P.__hunter() && P.__hunter().stage !== 'caught'; i++) P.update(C.DT);
    if (P.__hunter() && P.__hunter().stage === 'caught') {
      P.update(C.DT * 6);
      notes.caught = { stage: P.__hunter().stage, t: Math.round(P.__hunter().t), clip: P.__hunterClip(), banner: P.banner ? P.banner() : null };
      shootHunter('warden-caught-2x', 'the warden at CAUGHT — contact, the round is over', 2);
      const h0 = P.__hunter();
      C.shoot('warden-2x', h0.x, h0.y, 220, 220, 2, 'the warden, line-up tile (caught pose)', [h0.x, h0.y]);
      C.shoot('detail-warden-4x', h0.x, h0.y, 110, 110, 4, 'THE WARDEN at 4x — material, key, rim and gloss (caught pose)', [h0.x, h0.y]);
    } else notes.caught = { reached: false };
    if (!ctx) notes.context = { reached: false };
    notes.loom = P.__hunterLoom();
    notes.state = C.engineState();
    return notes;
  });
  if (warden.err) log('  ⚠ warden: ' + warden.err);
  else {
    for (const [k, f] of [['approach', ['warden-approach-1x.png', 'warden-approach-2x.png']], ['search', ['warden-search-2x.png']],
                          ['lunge', ['warden-lunge-2x.png', 'warden-context-lunge-1x.png']], ['context', ['warden-context-1x.png']], ['caught', ['warden-caught-2x.png', 'warden-2x.png']]]) {
      if (warden[k] && warden[k].reached !== false) { written.push(...f); log(`  warden ${k} ✓ ${JSON.stringify(warden[k])}`); }
      else log(`  ⚠ warden ${k} NOT reached`);
    }
  }

  /* ═══ 6 · THE LINE-UP + THE REFERENCE SHEET ═══ */
  const haveShots = await page.evaluate(() => Object.keys(window.__shots));
  const lineup = [
    ['thief-2x', 'THIEF'], ['warden-2x', 'WARDEN'],
    ['ghost-cyan-2x', 'GHOST cyan'], ['ghost-violet-2x', 'GHOST violet'],
    ['ghost-pink-2x', 'GHOST pink'], ['ghost-white-2x', 'GHOST white'],
    ['rope-live-2x', 'ROPE (live)'], ['rope-dead-2x', 'ROPE (dead)'],
  ].filter(([n]) => haveShots.includes(n));
  await page.evaluate(async (entries) => {
    await window.__cam.compose('cast-lineup-2x', entries.map(([shot, label]) => ({ shot, label })),
      'every cast member as its 2x crop, each on the board background it was photographed on — no black backing');
  }, lineup);
  written.push('cast-lineup-2x.png');
  log(`  cast-lineup-2x · ${lineup.map(([n]) => n).join(' · ')}`);

  const detail = [
    ['detail-thief-4x', 'THIEF'], ['detail-warden-approach-4x', 'WARDEN (walking)'], ['detail-warden-4x', 'WARDEN (caught)'],
    ['detail-ghost-cyan-4x', 'GHOST cyan'], ['detail-ghost-violet-4x', 'GHOST violet'],
    ['detail-ghost-pink-4x', 'GHOST pink'], ['detail-ghost-white-4x', 'GHOST white'],
    ['detail-rope-live-4x', 'ROPE live'], ['detail-rope-dead-4x', 'ROPE dead'],
    ['detail-plate-lane-4x', 'PLATE lane'], ['detail-plate-ruin-4x', 'PLATE ruin'], ['detail-plate-lava-4x', 'PLATE lava'],
  ].filter(([n]) => haveShots.includes(n));
  await page.evaluate(async (entries) => {
    await window.__cam.compose('cast-vs-plate-detail-4x', entries.map(([shot, label]) => ({ shot, label })),
      'every cast member AND the three bare-plate materials at the SAME 4x magnification, each on its real board background — the sheet for judging material, key, rim and gloss against the map');
  }, detail);
  written.push('cast-vs-plate-detail-4x.png');
  log(`  cast-vs-plate-detail-4x · ${detail.length} tiles`);

  const refEntries = [['ref-lane-2x', 'LANE'], ['ref-ruin-2x', 'RUIN WALL'], ['ref-lava-2x', 'LAVA EDGE']].filter(([n]) => haveShots.includes(n));
  await page.evaluate(async (entries) => {
    await window.__cam.compose('reference-map-crops', entries.map(([shot, label]) => ({ shot, label })),
      'three 220x220 crops of BARE PLATE at 2x, for material / light comparison against the cast');
  }, refEntries);
  written.push('reference-map-crops.png');

  /* ═══ WRITE EVERYTHING ═══ */
  const shots = await page.evaluate(() => window.__shots);
  const meta = await page.evaluate(() => window.__meta);
  for (const [name, url] of Object.entries(shots)) {
    writeFileSync(OUT + name + '.png', Buffer.from(url.split(',')[1], 'base64'));
  }
  writeFileSync(OUT + '_meta.json', JSON.stringify({ seed, geo, parked, rope, warden, refs,
    pair: pairAndTaunt.pair, taunt: pairAndTaunt.taunt, strike: strike && { i: strike.i, colour: strike.colour, clip: strike.clip },
    errs, meta }, null, 2));

  log('');
  log('  MEASUREMENTS (litFrac must be > 0.20; subjectInsideCrop must be true where a subject is named)');
  let bad = 0;
  for (const [name, m] of Object.entries(meta)) {
    if (m.composedFrom) { log(`    ${name.padEnd(24)} composed ${m.pixels.join('x')} from ${m.composedFrom.length} tiles`); continue; }
    const flag = (m.litFrac <= 0.20 ? ' ← DARK' : '') + (m.subjectInsideCrop === false ? ' ← SUBJECT OUTSIDE' : '');
    if (flag) bad++;
    log(`    ${name.padEnd(24)} lit ${(100 * m.litFrac).toFixed(1).padStart(5)}%  centre ${String(m.centreInk)} edge ${String(m.edgeInk)} Δ${String(m.centreVsEdge).padStart(6)}  ${m.subjectInsideCrop === undefined ? '' : 'inside ' + m.subjectInsideCrop}${flag}`);
  }
  if (errs.length) log('  page errors: ' + JSON.stringify(errs.slice(0, 6)));
  log(`  ${Object.keys(shots).length + 1} PNGs written to ${OUT}${bad ? '  ·  ' + bad + ' FLAGGED' : ''}`);
} finally {
  if (browser) await browser.close();
}
