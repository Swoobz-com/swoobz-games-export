/* grab.mjs — the ONE way this round obtains its two real subjects.
 *
 * Shared by measure.mjs and calib.mjs deliberately: if the calibration ran
 * against a different frame from the one the measurement reads, the thresholds
 * it picks would be fitted to a picture nobody is measuring. This is the same
 * defect shape the repo already carries a note about at output/recess/lip.mjs
 * ("one function so the measurement harness and the acceptance gate cannot
 * drift apart"), so it is one function here from the start.
 *
 * Serves the repo READ-ONLY on its own port and modifies nothing.
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = join(HERE, '..', '..');
export const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
export const REF_PATH = 'C:\\Users\\Erstr\\OneDrive\\Bureaublad\\characterpacman\\map new.jpg';

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };

export function serveRepo(port) {
  const server = createServer(async (req, res) => {
    try {
      let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
      if (rel === '/') rel = '/index.html';
      const f = join(ROOT, normalize(rel).replace(/^([/\\])+/, ''));
      if (!f.startsWith(ROOT)) { res.writeHead(403).end(); return; }
      const b = await readFile(f);
      res.writeHead(200, { 'content-type': TYPES[extname(f).toLowerCase()] || 'application/octet-stream',
                           'cache-control': 'no-store' });
      res.end(b);
    } catch { res.writeHead(404).end('no'); }
  }).listen(port);
  return { server, ROOT };
}

/* ── THE PINNED INSTRUMENT — AMENDMENT 4 §A4-1(a) ───────────────────────────
 *
 * A4-1 named the cause of A3-2's void "Chrome's rasterizer was never pinned".
 * MEASURED, THAT IS ONLY THE SMALLER HALF, and the bigger half is not the
 * rasterizer at all. output/stones/PINPROBE.txt renders the SAME bytes 6 times
 * (2 fresh launches x 3 fresh pages) under four conditions and hashes the FULL
 * RGBA buffer. Before `S.frame` was pinned below, the flags alone could not fix
 * it: --disable-gpu gave FOUR distinct hashes over 6 renders and --disable-gpu
 * plus a warm-up page gave FIVE, two of which differed in 13.55% of the canvas
 * at maxdelta 61. That term is the ANIMATION CLOCK, and it is pinned at the
 * `S.frame = 0` line in grabOurs below, where it is explained.
 *
 * WITH THE CLOCK PINNED, the flags and the warm-up each close what is left, and
 * each was shown to do so ALONE — which is why both are kept and why nothing
 * else was added:
 *
 *   condition                        distinct raw-RGBA SHA-256 over 6 renders
 *   unpinned, no warm-up                       2   (13.49%, maxdelta 61, the
 *                                                   FIRST page of the FIRST
 *                                                   launch against all others)
 *   unpinned + warm-up                         1
 *   --disable-gpu, no warm-up                  1
 *   --disable-gpu + warm-up                    1   <- ADOPTED
 *
 * WHY EACH FLAG IS IN THE SET:
 *
 *   --disable-gpu             The residual after the clock is a FIRST-PAGE
 *                             effect: with GPU raster available Chrome can
 *                             raster the first page of a launch before the GPU
 *                             process is serving and later pages after it, so
 *                             one launch contains two rasterizers. Software-only
 *                             removes the choice AND removes the driver: a
 *                             verifier on different hardware re-renders the same
 *                             bytes. The warm-up alone also returns a constant
 *                             hash, but it returns a GPU hash, and a GPU hash is
 *                             a property of this machine. This flag is what
 *                             makes the fingerprint portable.
 *   --force-color-profile=srgb  pins colour management to sRGB, so a byte does
 *                             not depend on the display profile of the machine.
 *   --disable-lcd-text        subpixel antialiasing makes text raster depend on
 *                             an assumed subpixel order; greyscale AA does not.
 *   --hide-scrollbars         a scrollbar changes LAYOUT and therefore the
 *                             canvas' CSS size — a geometry pin, and it predates
 *                             this amendment.
 *   --no-sandbox              environment, unrelated to raster; predates this.
 *
 * WHAT IS DELIBERATELY NOT HERE: --disable-font-subpixel-positioning,
 * --disable-partial-raster, --disable-skia-runtime-opts, --deterministic-mode.
 * Each is a plausible determinism flag and NONE is needed — the set below is
 * already constant over 6 renders and 2 launches. A flag added "for safety"
 * that the measurement does not demand is an unmeasured change to the
 * instrument, which is the exact defect this amendment exists to close.
 *
 * NOTE FOR A VERIFIER: --disable-gpu is a DIFFERENT raster state, not a return
 * to a previous one. On the same build the warm-up-only condition hashes
 * 17ad37d9... and the pinned condition c596ad24.... Every number in this round
 * is re-baselined on the pinned one; a number quoted from before 20 Aug was
 * taken on an unpinned instrument and is not comparable at full precision.
 */
export const PIN_ARGS = Object.freeze([
  '--no-sandbox',
  '--force-color-profile=srgb',
  '--disable-lcd-text',
  '--hide-scrollbars',
  '--disable-gpu',
]);

/** The pre-pin argument set, kept ONLY so the determinism experiment can
 *  re-render the state it replaced. Nothing measured may launch with it. */
export const UNPINNED_ARGS = Object.freeze([
  '--no-sandbox', '--force-color-profile=srgb', '--disable-lcd-text', '--hide-scrollbars',
]);

export function launch(args = PIN_ARGS) {
  return puppeteer.launch({
    executablePath: CHROME, headless: true,
    args: [...args],
    protocolTimeout: 600000,
  });
}

/** THE DISCARDED WARM-UP PAGE — AMENDMENT 4 §A4-1(a), second half.
 *
 *  A fresh renderer process has cold font, image-decode and canvas state, and
 *  the first page of a launch pays for all of it. The residual after
 *  --disable-gpu is a 487-px load-noise floor in a 32x37 HUD text box measured
 *  on identical builds; a page that has already loaded and rastered the same
 *  document does not have it. This page is opened, driven to the SAME ready
 *  condition, forced to raster and read back its own canvas, and then CLOSED —
 *  nothing it produces is ever measured.
 *
 *  It takes the port rather than a URL because every harness in this round
 *  serves the repo from grab.mjs's own serveRepo.
 */
export async function warmup(browser, port) {
  const p = await browser.newPage();
  try {
    await p.setViewport({ width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
    await p.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' });
    await p.waitForFunction(() => {
      const g = window.SwoobahGame;
      return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast && g.VIEW.CAM);
    }, { timeout: 30000 });
    /* force the raster AND the read-back path, which is what the measured page
     * will do; a page that only loaded has not exercised getImageData */
    await p.evaluate(() => {
      const cv = document.querySelector('canvas');
      const x = cv.getContext('2d', { willReadFrequently: true });
      x.getImageData(0, 0, cv.width, cv.height);
    });
  } finally { await p.close(); }
}

/** THE RENDER-STATE FINGERPRINT — AMENDMENT 4 §A4-1(b).
 *
 *  SHA-256 over the FULL raw RGBA buffer. Not a sample: round 1 called a frame
 *  "byte-identical" on a fingerprint that hashed one channel of every 997th
 *  pixel while 15 px actually differed. `box` is an OPTIONAL exclusion
 *  rectangle {x0,y0,x1,y1} inclusive — if it is ever used, the row that quotes
 *  the hash must say so, because a hash with a hole in it is a hash of a
 *  different picture.
 */
export function fp256(img, box = null) {
  const src = img.d || img;
  let buf = Buffer.from(src.buffer, src.byteOffset, src.length);
  if (box) {
    buf = Buffer.from(buf);                       // copy: never mutate the subject
    for (let y = box.y0; y <= box.y1; y++)
      buf.fill(0, (y * img.w + box.x0) * 4, (y * img.w + box.x1 + 1) * 4);
  }
  return createHash('sha256').update(buf).digest('hex');
}

/** The cheap proxy A4-1(b) permits: the count of pure #000000 opaque pixels. */
export function blackCount(img) {
  const d = img.d || img;
  let n = 0;
  for (let i = 0; i < d.length; i += 4)
    if (!d[i] && !d[i + 1] && !d[i + 2] && d[i + 3] === 255) n++;
  return n;
}

/** The CAMERA state alone, from the ladders grabOurs already hands back, so a
 *  pixel difference can be attributed to the rasterizer rather than to the
 *  follow-cam having eased a different number of frames. Same mix as
 *  basegrad.mjs's `cam`, computed in node off P instead of in the page. */
export function camHash(P) {
  let ch = 2166136261 >>> 0;
  const mix = (v) => { ch = (ch ^ (Math.round(v * 4096) | 0)) >>> 0; ch = Math.imul(ch, 16777619) >>> 0; };
  for (const v of P.rowsDev) mix(v);
  for (const v of P.cellWDev) mix(v);
  mix(P.camZ); mix(P.dpr); mix(P.devPerLogical);
  return ch >>> 0;
}

const decode = (o) => ({ w: o.w, h: o.h, d: new Uint8ClampedArray(Buffer.from(o.b64, 'base64')), P: o.P });

/** OUR RENDER — the shipped path, mid position on the real route, CAM_Z 1.62,
 *  hunters parked off-board so the dot lattice is not polluted by sprites.
 *  Also returns the projection's OWN row/column ladders in device px: for this
 *  subject the true answer is knowable, and handing it back is what makes C3
 *  a measurement instead of an argument.
 *
 *  ── `before`: THE ONE-VARIABLE SEAM, ADDED FOR JOB 2's W-1/W-2 ─────────────
 *
 *  A string of JS, run in the page with (G, V, S) in scope, AFTER the state is
 *  posed and BEFORE the clock is pinned and the frame is rendered. It exists so
 *  a must-fail control and a probe amplitude can be served the way the repo
 *  already serves them — `VIEW.RECESS.flat`, `VIEW.RECESS.baseAO`,
 *  `VIEW.GRADE.wf` — in the SAME browser process, off the SAME field, with ONE
 *  variable between the two frames.
 *
 *  IT IS AN EXTENSION OF THIS PATH AND NOT A SECOND COPY OF IT, deliberately.
 *  The alternative was a harness that re-implemented the pose, the parking, the
 *  zoom, the clock pin and the ladder read-back so it could slip one line into
 *  the middle — i.e. two IO paths that could drift apart, which is the exact
 *  defect the header of this file exists to prevent.
 *
 *  DEFAULT null CHANGES NOTHING. `new Function` is not constructed and not
 *  called when `before` is null, so every existing caller renders the bytes it
 *  rendered before this parameter existed. */
export async function grabOurs(page, port, before = null) {
  await page.setViewport({ width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' });
  /* ── THE READY CONDITION, AND THE THIRD SOURCE OF NON-DETERMINISM ──────────
   *
   * `V.TEX.bakes() >= 1` IS THE WHOLE OF THIS ROUND'S CHANGE TO THIS FILE, and
   * it closes a defect the other three clauses could not see: they wait for
   * ASSETS (the coin sheet decoded, the cast module present, the camera object
   * built) and NONE of them waits for the page to have PAINTED.
   *
   * WHY THAT MATTERS. Half this renderer's sprites are built LAZILY, once per
   * document, on the first frame that needs them — `dotBead()` at
   * js/game.js:5981 is the largest, guarded by a `beadTried` latch. On a page
   * whose own rAF loop has already run a frame they are already rasterised and
   * the measured shot merely blits them. On a page that has NOT yet painted,
   * every one of them is rasterised INSIDE the measured frame, and Chrome does
   * not always raster a radial gradient to the same bytes on a cold canvas as
   * on a warm one. The result is a SECOND board, differing by a ring at every
   * one of the 509 dots plus a left-edge wedge, with the baked stone
   * bit-identical — and it moves the crack-warmth statistic by 0.2596, which is
   * 1.42x the whole of that bar's tolerance.
   *
   * `bakes()` IS THE PAINT SIGNAL AND NOT A PROXY FOR ONE. `drawBoardTex()` is
   * called by `render()` before the sprite passes, and `texBakeBoard()` bumps
   * this counter the first time it builds the raster, so `bakes() >= 1` is true
   * exactly when the page's own loop has completed a frame that reached the
   * board. grabOurs then sets CAM_Z 1.62, which changes the bake's `k` and
   * forces a second bake for the measured shot — which is why a healthy row
   * reads `bakes 2` and the defective one reads `bakes 1`.
   *
   * MEASURED, NOT ASSERTED (output/cracks/):
   *   RACEX-BEFORE-ON.txt   120 fresh pages, shipped board, this file WITHOUT
   *                         the clause: 117 x 04461f84 + 3 x f7a5697a, and the
   *                         bakes histogram is 1->3, 2->117 — every one of the
   *                         three odd frames is a page that had never painted.
   *   FIRSTBAKE-BEFORE.txt  the same condition FORCED rather than waited for
   *                         (the page's first rAF deferred 3000 ms): 4 of 4
   *                         f7a5697a on the shipped board and 4 of 4 ed4ff7e2
   *                         with the crack term off. Deterministic.
   *   FIRSTBAKE-AFTER.txt   the identical perturbation WITH this clause: the
   *                         wait absorbs the delay and the canonical board comes
   *                         back every time.
   *
   * IT DOES NOT CHANGE WHAT IS MEASURED. The canonical fingerprints are the ones
   * this round already published — 04461f849... shipped, f624d3067... with the
   * term off — so this is a clause that removes an alternative, not one that
   * chooses a different subject.
   *
   * NOTE FOR A VERIFIER RE-RUNNING AN OLDER FILE: output/stones/pinprobe.mjs's
   * published counts were taken through the pre-clause condition. A rerun now
   * measures a strictly better-defined instrument and may not reproduce the
   * distinct-hash counts that file records; that is the clause working. */
  /* ── THE FONT, AWAITED EXPLICITLY — AND WHY THE OBVIOUS CHECK IS NOT USED ───
   *
   * The board paints text: paintWatermark() strikes SWOOBZ into the top face of
   * the centre monolith at 5px "Geist Mono" (js/game.js:6279), in perspective,
   * inside the measured region. Canvas fillText ignores font-display and draws
   * with whatever face is RESIDENT at the instant of the call, so a page measured
   * before the face lands renders that mark in a fallback.
   *
   * ⚠ `document.fonts.check('8px "Geist Mono"')` IS NOT A READY SIGNAL, AND THIS
   * WAS MEASURED RATHER THAN REASONED. It was this round's first draft of the
   * clause. On the shipped build with both font hosts aborted at the request
   * layer — no @font-face rules loaded at all, `document.fonts.size === 0` — it
   * still returned TRUE on 4 pages of 4 (output/font/PROBE-BEFORE.txt). That is
   * correct per spec: check() answers "can this text be rendered", and with no
   * matching face the fallback renders it. It returns true in EXACTLY the case it
   * would have been added to catch. A check that cannot see its subject does not
   * get to vote — house law, and it applies to a clause in the ready condition as
   * much as to a bar in a prereg.
   *
   * SO THE FACE IS LOADED AND THEN ASSERTED BY STATUS. `document.fonts.load()`
   * requests the face and resolves when it is usable; `.status === 'loaded'` on a
   * FontFace is a property of the FACE, not of the renderer's ability to draw
   * something. The two together are a real signal, and the load is DETERMINISTIC
   * now that the bytes are a data: URI in styles.css rather than a CDN fetch —
   * there is no network left for it to be a function of.
   *
   * THE FOUR SIZES ARE THE FOUR THE RENDERER ACTUALLY PAINTS (js/game.js:6279,
   * 7658, 7662, 7724). Loading the family at one size does not guarantee another
   * is resident, and listing them from the call sites rather than picking a round
   * number is the same rule the rest of this file follows: quote the constant
   * from the thing that produces it. */
  await page.evaluate(async () => {
    await Promise.all(['5px "Geist Mono"', '6px "Geist Mono"', '7px "Geist Mono"',
                       '8px "Geist Mono"'].map((f) => document.fonts.load(f)));
    await document.fonts.ready;
  });
  await page.waitForFunction(() => {
    const g = window.SwoobahGame;
    /* the FACE reports loaded — not "some font can draw this". See above. */
    let mono = false;
    document.fonts.forEach((f) => { if (f.family.indexOf('Geist Mono') >= 0 && f.status === 'loaded') mono = true; });
    return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast && g.VIEW.CAM
              && g.VIEW.TEX && g.VIEW.TEX.bakes() >= 1
              /* THE CAST ATLAS, NOT THE CAST MODULE. `window.SwoobahCast` above
               * is a plain object that decodes nothing; this is the decode.
               * See the note on CAST.ready() in js/game.js. */
              && g.CAST && g.CAST.ready()
              && mono);
  }, { timeout: 30000 });
  const o = await page.evaluate((beforeSrc) => {
    const G = window.SwoobahGame, V = G.VIEW, M = window.SwoobahMaze;
    const cv = document.querySelector('canvas');
    const S = G.state();
    S.paused = true;
    const D4 = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
    const key = (c, r) => r * V.COLS + c;
    const prev = new Map([[key(M.PLAYER_SPAWN.col, M.PLAYER_SPAWN.row), null]]);
    const q = [[M.PLAYER_SPAWN.col, M.PLAYER_SPAWN.row]];
    while (q.length) {
      const [c, r] = q.shift();
      if (c === M.GATE.col && r === M.GATE.row) break;
      for (const k of Object.keys(D4)) {
        const nc = M.wrapCol(c + D4[k][0], r), nr = r + D4[k][1];
        if (nr < 0 || nr >= V.ROWS || M.isWall(S.grid, nc, nr) || prev.has(key(nc, nr))) continue;
        prev.set(key(nc, nr), [c, r]); q.push([nc, nr]);
      }
    }
    const path = []; let cur = [M.GATE.col, M.GATE.row];
    while (cur) { path.push(cur); cur = prev.get(key(cur[0], cur[1])) || null; }
    path.reverse();
    const [c, r] = path[Math.floor(path.length * 0.55)];
    if (M.isWall(S.grid, c, r)) throw new Error('mid tile is a WALL');
    S.round.phase = { kind: 'active' };
    S.round.survived = 1e9; S.round.rung = 0; S.round.outcome = null;
    S.warden = null; S.idleFrames = 0; S.phase = 'play'; S.paused = false;
    S.player.x = c * V.TILE + V.TILE / 2; S.player.y = r * V.TILE + V.TILE / 2;
    S.player.col = c; S.player.row = r; S.player.dir = 'up'; S.player.wantDir = null;
    S.player.acc = 0; S.player.cornerPx = 0;
    S.stunFrames = 0; S.freezeFrames = 0; S.justAte = 0;
    S.hunters.forEach((h) => { h.x = -999; h.y = -999; h.col = -9; h.row = -9; h.eaten = true; });
    G.tick(S); V.CAM.zoom(1.62);
    /* ── THE ANIMATION CLOCK IS PINNED, AND THIS IS THE REAL CAUSE OF A3-2 ────
     * `s.frame` is a free-running counter incremented by the page's own rAF
     * loop from the moment the document loads, and this shot reads the LIVE
     * state, so its value here is a function of wall-clock latency and nothing
     * else. Four terms of the renderer are keyed on it:
     *
     *   js/game.js:4414  the COIN SPIN CELL, floor(frame/6) % 10 — ONE cell
     *                    shared by all 509 coins, so a different frame repaints
     *                    every coin on the board
     *   js/game.js:5836  the power orb's breathing radius, sin(frame/6)
     *   js/game.js:5958  the gate arch's 2-state hum, floor(frame/26) % 2
     *   js/game.js:6700  the avatar's mouth, |sin(frame/5)|
     *
     * Measured before this line existed: six renders of the SAME bytes returned
     * five distinct raw-RGBA SHA-256s, two of which differed in 13.55% of the
     * canvas at maxdelta 61 — the coin sheet — while the projection-ladder hash
     * was identical on all of them. AMENDMENT 4 attributed that to Chrome's
     * rasterizer; the rasterizer was never the biggest term.
     *
     * PINNED TO 0, and 0 is not a value chosen from a result: it is what
     * newGame() itself returns (js/game.js:915), so it is the frame
     * output/dots/measure.mjs — the gate — has always rendered, and pinning
     * here makes the measurement and the gate commensurable instead of two
     * different moments of the same animation. */
    /* THE ONE VARIABLE, placed HERE and not earlier: after the pose so it
     * cannot change where the player stands or which rows are on screen, and
     * before the render so whatever it invalidates gets rebuilt for this shot
     * rather than measured stale. */
    if (beforeSrc) new Function('G', 'V', 'S', beforeSrc)(G, V, S);
    S.frame = 0;
    G.render(S);
    /* ── THE FOURTH SOURCE OF NON-DETERMINISM, AND IT IS THIS LINE'S ABSENCE ──
     *
     * WITHOUT THIS LINE THIS EVALUATE RETURNS WITH THE GAME RUNNING. The pose
     * above ends `S.phase = 'play'`, `S.paused = false`, the round `active` and
     * the avatar standing on the route facing `up` — and the moment the evaluate
     * returns, the page's own rAF loop, which was suspended only for the
     * duration of this one call, RESUMES AND PLAYS THE GAME. Between grabOurs
     * returning and the next shot there is a 12-megabyte base64 transfer plus
     * whatever node does with it, so the loop runs an unpredictable number of
     * frames with the avatar live.
     *
     * THAT MATTERS BECAUSE THIS PAGE IS RE-SHOT. output/stones/shot.mjs exists
     * precisely so one page can be rendered under several art states with ONE
     * camera, and it re-poses the PLAYER — but not the two things a running game
     * changed underneath it: THE DOTS THE AVATAR ATE (`s.grid.remaining`) and
     * THE FOLLOW CAMERA. Both are board state, both are in the frame, neither is
     * restored, and both are functions of wall-clock latency alone.
     *
     * MEASURED (output/stones/RACE4/):
     *   WALK.txt    the page walking, page by page: grid.remaining 507 -> 503,
     *               camY 123.799 -> 109.630, `idleFrames` climbing — while the
     *               grabOurs fingerprint stayed 04461f84 on every one of them.
     *   LOAD.txt    two pages whose POSED STATE hashed identically (2195303615,
     *               frameAtPose 63) returned DIFFERENT shoot frames. The state
     *               grabOurs poses is not the variable; the frames played after
     *               it returns are.
     *   WALK.txt    forced: a fixed 1000 ms wait between grabOurs and the shot
     *               returns one single off-frame pair 6 OF 6 — deterministic.
     *   LADDER.txt  a page left PAUSED for 1000 ms is byte-identical to itself,
     *               so `paused` is a real freeze and this line is a real fix.
     *   VERIFY-*    the before/after, same file both sides.
     *
     * IT IS AFTER THE RENDER, DELIBERATELY. The shot above is already taken, so
     * this cannot change what grabOurs itself measures — asserted, not assumed:
     * the fingerprint is still 04461f84, the value RACEX counted 117 times in
     * 120. What it changes is every LATER shot on this page, which now reads the
     * board this function actually measured instead of a board that has been
     * played for an unknown number of frames.
     *
     * ⚠ IT ALSO MOVES THE "CANONICAL" BOARD, and that is the finding, not a side
     * effect. `71b1cf80…` / `df8ec8ba…` — the pair every run this session called
     * canonical — is the board WITH A DOT ALREADY EATEN, and `8fcbd302…`, logged
     * as an off-frame by SEEDFIX and SHELLBISECT, is the board this function
     * rendered. The gate was selecting a modal PLAY STATE while believing it was
     * selecting a modal raster. Any board-level number carried over from before
     * this line is a number taken on a board with a dot missing. */
    S.paused = true;
    const x = cv.getContext('2d', { willReadFrequently: true });
    const im = x.getImageData(0, 0, cv.width, cv.height);
    let s2 = ''; const CH = 32768;
    for (let i = 0; i < im.data.length; i += CH) s2 += String.fromCharCode.apply(null, im.data.subarray(i, i + CH));
    const k = cv.width / V.W;
    /* rowsDev is the row EDGE ladder; centresDev is where a DOT is actually
     * drawn. The distinction is not cosmetic: comparing detected bands against
     * the edges puts every band half a row out, which reads as "the detector
     * missed every row" when the detector was right and the target was wrong.
     * Pitch is the difference between consecutive entries and is identical for
     * both, which is why KY was already correct while coverage said 12/32. */
    const rowsDev = [], centresDev = [], colsDev = [], cellWDev = [];
    for (let rr = 0; rr <= V.ROWS; rr++) rowsDev.push(V.povY(rr) * k);
    for (let rr = 0; rr < V.ROWS; rr++) centresDev.push(V.povY(rr + 0.5) * k);
    for (let cc = 0; cc <= V.COLS; cc++) colsDev.push(V.povX(cc, V.ROWS / 2) * k);
    /* ONE CELL'S WIDTH AT EVERY DEPTH, from the projection itself. The bead
     * detector has to infer this from gaps between beads, and on a row whose
     * corridor is broken by lava every gap it can see spans more than one cell
     * — so its width is right where the lattice is dense and a multiple where
     * it is not. Here the true answer is free, so Q2's own row gets an exact
     * companion instead of a caveat. */
    for (let rr = 0; rr < V.ROWS; rr++)
      cellWDev.push((V.povX(1, rr + 0.5) - V.povX(0, rr + 0.5)) * k);
    return { w: cv.width, h: cv.height, b64: btoa(s2),
             P: { ROWS: V.ROWS, COLS: V.COLS, TILE: V.TILE, camZ: 1.62,
                  dpr: window.devicePixelRatio, cssW: cv.getBoundingClientRect().width,
                  devPerLogical: k, midCol: c, midRow: r, viewW: V.W, viewH: V.H,
                  rowsDev, centresDev, colsDev, cellWDev,
                  /* JOB 2's ramp, evaluated by THE SHADER'S OWN FUNCTION at every
                   * row's mid-depth, so a harness never re-derives the gradient it
                   * is supposed to be measuring. Same rule as cellWDev above: where
                   * the true answer is free, hand it back. */
                  gradeWF: V.GRADE ? V.GRADE.WF : null,
                  gradeWMAX: V.GRADE ? V.GRADE.WMAX : null,
                  gradeWarmRow: V.GRADE ? Array.from({ length: V.ROWS }, (_, i) => V.GRADE.warm(i + 0.5)) : null,
                  gradeDRow: V.GRADE ? Array.from({ length: V.ROWS }, (_, i) => V.GRADE.d(i + 0.5)) : null } };
  }, before);
  return decode(o);
}

/** THE REFERENCE — decoded by the same Chrome that rendered ours, so the two
 *  subjects never differ by their codec or colour handling. */
export async function grabRef(page) {
  const b64 = (await readFile(REF_PATH)).toString('base64');
  const o = await page.evaluate(async (uri) => {
    const img = await new Promise((res, rej) => {
      const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = uri;
    });
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let s = ''; const CH = 32768;
    for (let i = 0; i < d.length; i += CH) s += String.fromCharCode.apply(null, d.subarray(i, i + CH));
    return { w: c.width, h: c.height, b64: btoa(s), P: null };
  }, `data:image/jpeg;base64,${b64}`);
  return decode(o);
}

/** Write an RGBA buffer to PNG through the same page. */
export async function savePng(page, path, img) {
  const { writeFileSync } = await import('node:fs');
  const b64 = Buffer.from(img.d.buffer, img.d.byteOffset, img.d.length).toString('base64');
  const url = await page.evaluate((w, h, b) => {
    const bin = atob(b);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const g = cv.getContext('2d');
    const im = g.createImageData(w, h);
    for (let i = 0; i < im.data.length; i++) im.data[i] = bin.charCodeAt(i);
    g.putImageData(im, 0, 0);
    return cv.toDataURL('image/png');
  }, img.w, img.h, b64);
  writeFileSync(path, Buffer.from(url.split(',')[1], 'base64'));
}
