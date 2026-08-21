/* pose.mjs — one page, one ready condition, one pose. Shared by every
 * instrument in this round so a measurement and its control cannot be taken on
 * two differently-prepared pages.
 *
 * ⚠ THE READY CONDITION ASSERTS A PAINTED FRAME, BY THIS FILE, NOT BY INHERITANCE.
 * `output/pitch/grab.mjs`'s exported `warmup()` (grab.mjs:143-146) waits on
 * ASSETS — coin sheet decoded, cast module present, camera object built — and on
 * nothing that has PAINTED. That is harmless where it is used (a discarded
 * warm-up page) and it is NOT harmless here, so the clause is written out below
 * rather than imported: `state().frame >= 3` is the page's OWN rAF loop having
 * completed frames, and it is checked before anything is measured.
 *
 * It is deliberately NOT `VIEW.TEX.bakes() >= 1`, which is grabOurs' paint
 * signal: `drawBoardTex` bails when `CAM_ON` is false, i.e. at CAM_Z exactly 1
 * — one of the values this round has to measure — so that clause would hang on
 * the very case the round exists to test. `bakes()` is still READ and reported
 * at every shot, it just is not the gate.
 */
import puppeteer from 'puppeteer-core';

export const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

/* The pinned rasterizer, transcribed from output/pitch/grab.mjs's PIN_ARGS with
 * its reasoning intact: software raster (portable + one rasterizer per launch),
 * sRGB (no display profile), greyscale AA (no assumed subpixel order), no
 * scrollbars (a scrollbar changes LAYOUT and therefore the canvas' CSS size,
 * which is the quantity half this round measures). */
export const PIN_ARGS = Object.freeze([
  '--no-sandbox', '--force-color-profile=srgb', '--disable-lcd-text',
  '--hide-scrollbars', '--disable-gpu',
]);

export const DEVICES = {
  /* Pixel 7 — DPR 2.625, NOT 3. js/game.js:2140 records the measured device:
   * "Pixel 7 412x915 DPR 2.625 66.93 device px = 2.7888x the atlas". Several
   * older harnesses in this repo emulate the Pixel at dpr 3 (_qa-cast-live.mjs
   * PROFILES) and are measuring a device that does not exist. */
  pixel7:   { name: 'pixel7',   width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true },
  iphone14: { name: 'iphone14', width: 393, height: 852, deviceScaleFactor: 3,     isMobile: true, hasTouch: true },
};

export function launch() {
  return puppeteer.launch({ executablePath: CHROME, headless: true, args: [...PIN_ARGS], protocolTimeout: 600000 });
}

export async function openPage(browser, port, device, onError) {
  const p = await browser.newPage();
  p.on('pageerror', (e) => { if (onError) onError(e.message); else console.log('PAGEERROR:', e.message); });
  await p.setViewport(device);
  await p.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' });
  await p.evaluate(async () => {
    await Promise.all(['5px "Geist Mono"', '6px "Geist Mono"', '7px "Geist Mono"', '8px "Geist Mono"']
      .map((f) => document.fonts.load(f)));
    await document.fonts.ready;
  });
  await p.waitForFunction(() => {
    const g = window.SwoobahGame;
    if (!g || !g.COIN || !g.COIN.ready() || !window.SwoobahCast || !g.VIEW || !g.VIEW.CAM) return false;
    if (!g.CAST || !g.CAST.ready()) return false;
    let mono = false;
    document.fonts.forEach((f) => { if (f.family.indexOf('Geist Mono') >= 0 && f.status === 'loaded') mono = true; });
    if (!mono) return false;
    const s = g.state();
    return !!(s && s.frame >= 3);          // THE PAINT SIGNAL — see the header
  }, { timeout: 45000 });
  return p;
}

/** READ THE LIVE LAYOUT — every number measured off the real DOM and the real
 *  projection, none re-derived in node. */
export const LAYOUT_PROBE = `(() => {
  const G = window.SwoobahGame, V = G.VIEW;
  const wrap = document.getElementById('stage');
  const cv = document.querySelector('canvas');
  const cs = getComputedStyle(wrap);
  const padL = parseFloat(cs.paddingLeft), padR = parseFloat(cs.paddingRight);
  const availW = wrap.clientWidth - (padL + padR);
  const cssW = parseFloat(cv.style.width);
  const dpr = window.devicePixelRatio;
  const dscale = cv.width / V.W;                    // device px per LOGICAL px
  const cssPerLogical = cssW / V.W;
  return {
    innerW: window.innerWidth, innerH: window.innerHeight, dpr,
    stageClientW: wrap.clientWidth, padL, padR, availW,
    availH: Math.min(window.innerHeight * 0.82, 900),
    canvasDevW: cv.width, canvasDevH: cv.height, cssW, cssH: parseFloat(cv.style.height),
    VIEW_W: V.W, VIEW_H: V.H, COLS: V.COLS, ROWS: V.ROWS, TILE: V.TILE,
    BOARD_W: V.BOARD_W, BOARD_H: V.BOARD_H, PAD: V.PAD,
    dscale, cssPerLogical,
    tileCSS: V.TILE * cssPerLogical,
    tileDev: V.TILE * dscale,
    CAM_Z: V.CAM.zoom(), CAM_HALF: { x: V.CAM.HALF.x, y: V.CAM.HALF.y },
    camAt: V.CAM.at(),
    CAST_DRAW_H: G.CAST.DRAW_H, CAST_SNAP: G.CAST.snap(), SNAP_MIN_X: G.CAST.SNAP_MIN_X,
    CAST_CELL: window.SwoobahCast ? window.SwoobahCast.CELL : null,
    texBakes: V.TEX.bakes(),
  };
})()`;

/** POSE THE BOARD FOR A STILL. Freezes the loop, parks everyone, pins the
 *  animation clock, sets the zoom, optionally hides the money layer, renders.
 *  `player` is {col,row} or null (player parked off-board too).
 *  `only` is a cast id to leave ON the board at `player`, or 'player'.
 *
 *  ⚠ S.paused is set BEFORE the return, deliberately — see grab.mjs's fourth
 *  source of non-determinism: without it the page's rAF loop resumes and plays
 *  the game between this call and the screenshot. */
export const POSE_FN = `(function(opts){
  const G = window.SwoobahGame, V = G.VIEW, M = window.SwoobahMaze;
  const S = G.state();
  S.paused = true;
  S.round.phase = { kind: 'active' };
  S.round.survived = 1e9; S.round.rung = 0; S.round.outcome = null;
  S.warden = null; S.idleFrames = 0; S.phase = 'play';
  S.stunFrames = 0; S.freezeFrames = 0; S.justAte = 0;
  const park = (e) => { e.x = -9999; e.y = -9999; e.col = -99; e.row = -99; };
  S.hunters.forEach((h) => { park(h); h.eaten = true; });
  if (opts.player) {
    S.player.col = opts.player.col; S.player.row = opts.player.row;
    S.player.x = opts.player.col * V.TILE + V.TILE / 2;
    S.player.y = opts.player.row * V.TILE + V.TILE / 2;
    S.player.dir = opts.dir || 'up'; S.player.wantDir = null;
    S.player.acc = 0; S.player.cornerPx = 0;
  } else { park(S.player); }
  if (opts.hunter) {
    const h = S.hunters.find((q) => q.id === opts.hunter);
    if (!h) throw new Error('no hunter ' + opts.hunter);
    h.eaten = false; h.mode = 'patrol';
    h.col = opts.at.col; h.row = opts.at.row;
    h.x = opts.at.col * V.TILE + V.TILE / 2;
    h.y = opts.at.row * V.TILE + V.TILE / 2;
  }
  if (opts.dots !== undefined) G.COIN.draw(!!opts.dots);
  if (opts.zoom !== undefined) V.CAM.zoom(opts.zoom);
  /* the camera is CUT, not eased: render() cuts on the first frame, and after
   * that camFollow would ease. Force a cut by clearing readiness through the
   * only public route — a zoom write, which calls setZoom -> camClamp. */
  if (opts.camXY) { /* handled by the caller through repeated ticks */ }
  S.paused = false; G.tick(S); S.paused = true;
  S.frame = 0;
  G.render(S);
  const cv = document.querySelector('canvas');
  return { w: cv.width, h: cv.height, camAt: V.CAM.at(), bakes: V.TEX.bakes() };
})`;

/** Read the canvas back as raw RGBA (base64) — same transfer shape grab.mjs uses. */
export const READBACK_FN = `(function(){
  const cv = document.querySelector('canvas');
  const x = cv.getContext('2d', { willReadFrequently: true });
  const im = x.getImageData(0, 0, cv.width, cv.height);
  let s = ''; const CH = 32768;
  for (let i = 0; i < im.data.length; i += CH) s += String.fromCharCode.apply(null, im.data.subarray(i, i + CH));
  return { w: cv.width, h: cv.height, b64: btoa(s) };
})`;

export function decode(o) {
  return { w: o.w, h: o.h, d: new Uint8ClampedArray(Buffer.from(o.b64, 'base64')) };
}
