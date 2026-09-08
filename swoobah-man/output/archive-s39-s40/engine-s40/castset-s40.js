/* SWOOBAH MAN · SESSION 40 · THE SPINE CAST AS A SECOND SPRITE SET. window.SwoobahCastS40
 *
 * docs/ENGINE-S40-CASTSET.md is the contract; docs/RIG-S40-BRIEF.md is Tim's law behind it.
 *
 * THE ENGINE HAS NO SPINE RUNTIME AND IS NOT GETTING ONE (brief §5). The rigs are delivered as
 * render sheets at BOARD SCALE — 1 sheet px = 1 board px, figure 50 px tall, tile 27.5 board px —
 * and this module is the generic table that turns `assets/cast-s40/manifest.json` into
 * per-figure / per-clip / per-skin sheet records the paint can blit. It owns NO game state, reads
 * NO clock, draws NOTHING, and knows nothing about ghosts, thieves or wardens: adding the sixth
 * figure, or a seventh, is data.
 *
 * ── WHY A MANIFEST AND NOT THE SIX sheets.json FILES ────────────────────────────────────────
 * The six rig folders disagree about shape in four ways (top-level-keyed by filename vs nested
 * under "sheets"; keys with and without ".png"; root_in_cell as {x,y} vs [x,y]; cell per sheet vs
 * per figure), and one of them carries non-sheet side-cars in the same object. That is normalised
 * ONCE, at build time, by tools/cast-s40-install.py. The draw path must never know it.
 *
 * ── THE ANCHOR ──────────────────────────────────────────────────────────────────────────────
 * `root` is the ground line, mid-feet, in cell pixels. It is the ONLY anchor: the engine puts the
 * root on the lane midpoint and scales by cellPx / 27.5. There is no box radius, no lift, no
 * shared bbox and no foot-line table on this path — the rig guarantees nothing below the ground
 * line, so the foot line IS the root and the contact shadow's top edge sits on it.
 *
 * ── THE LIGHT ───────────────────────────────────────────────────────────────────────────────
 * No colour keys come out of a rig (brief §4). The sheets are drawn RAW; the ember copy used by
 * the lava bounce and the white-hot copy used by the hit flash are baked here through the
 * caller's own `lit` function, which is js/xlplay.js's litSprite — decode, light, PROVE the sheet
 * was drawn, retry (S34's lilac square) — and handed back as Images, never canvases (S28's 13k).
 * Only `idle` and `walk` get a warm copy: a clip is a one-shot and four times the texture, which
 * is the S37 law this follows rather than re-litigates.
 */
(function (root) {
  'use strict';

  var MANIFEST_SRC = 'assets/cast-s40/manifest.json';
  var BASE = 'assets/cast-s40/';
  /** The board scale the sheets were rendered at. Every sheets.json states it on every sheet. */
  var TILE_BOARD_PX = 27.5;
  /** Which clips get the pre-baked ember copy for the lava bounce (S37: walk sheets only). */
  var WARM_CLIPS = ['idle', 'walk'];

  /** front / side / back, and whether the blit is mirrored. `side` is the RIGHT-facing art and the
   *  engine flips X for left — the rig's own rule (brief §2, recipe §7.4). */
  var SKIN_OF_FACING = { D: ['front', false], U: ['back', false], R: ['side', false], L: ['side', true] };

  var man = null;                       // the manifest, once fetched
  var sheets = {};                      // sheets[fig][clip][skin] = record
  var eyes = {};                        // eyes[fig] = the rig's setup-pose eye boxes
  var want = 0, got = 0, failed = 0;    // how many sheet Images were asked for / are in / gave up
  var manifestState = 'idle';           // idle | loading | ok | failed
  var startedFor = null;                // the base we started a load for, so load() is idempotent

  function each(obj, fn) { for (var k in obj) if (Object.prototype.hasOwnProperty.call(obj, k)) fn(k, obj[k]); }

  /** Start the load. Idempotent: calling it twice does nothing the second time.
   *  opts = { lit, warmColour, hotColour, hotSheets, onProgress }
   *    lit(img, colour, alpha, mode, label, assign)  — xlplay's litSprite, the ONE decode+prove pipe
   *    hotSheets = [[figure, clip], ...]             — which sheets also get a white-hot copy
   *    onProgress()                                  — rung on every arrival, for the repaint hook
   */
  function load(opts) {
    opts = opts || {};
    if (startedFor === BASE) return false;
    startedFor = BASE;
    if (!root.document || typeof root.Image !== 'function' || typeof root.fetch !== 'function') {
      manifestState = 'failed';
      return false;
    }
    manifestState = 'loading';
    root.fetch(MANIFEST_SRC, { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (m) {
        if (!m || !m.figures) throw new Error('empty manifest');
        man = m;
        buildAll(opts);
        manifestState = 'ok';
        if (opts.onProgress) opts.onProgress();
      }, function (e) {
        manifestState = 'failed';
        console.error('swoobah-cast-s40: could not load ' + MANIFEST_SRC +
                      ' (' + (e && e.message) + ') — the s40 set cannot draw; the board stays on s38');
      });
    return true;
  }

  function buildAll(opts) {
    var hotWanted = {};
    (opts.hotSheets || []).forEach(function (p) { hotWanted[p[0] + '/' + p[1]] = true; });
    each(man.figures, function (fig, F) {
      sheets[fig] = {};
      if (F.eyes) loadEyes(fig, F.eyes, opts);
      each(F.clips, function (clip, byskin) {
        sheets[fig][clip] = {};
        each(byskin, function (skin, s) {
          var rec = {
            figure: fig, clip: clip, skin: skin,
            img: null, warm: null, hot: null,
            cell: s.cell, root: s.root, frames: s.frames,
            loop: !!s.loop, seconds: s.loop_seconds, fps: s.fps,
          };
          sheets[fig][clip][skin] = rec;
          want += 1;
          var im = new root.Image();
          im.onload = function () {
            rec.img = im; got += 1;
            /* the ember copy for the lava bounce — idle and walk only (S37) */
            if (WARM_CLIPS.indexOf(clip) >= 0 && opts.lit && opts.warmColour) {
              opts.lit(im, opts.warmColour, 1, 'source-atop',
                       's40 warm ' + fig + ' ' + clip + ' ' + skin,
                       function (v) { rec.warm = v; if (opts.onProgress) opts.onProgress(); });
            }
            /* the white-hot copy for the hit flash — only the sheets that can be on screen while
             * the flash rings, named by the caller */
            if (hotWanted[fig + '/' + clip] && opts.lit && opts.hotColour) {
              opts.lit(im, opts.hotColour, 1, 'source-atop',
                       's40 hot ' + fig + ' ' + clip + ' ' + skin,
                       function (v) { rec.hot = v; if (opts.onProgress) opts.onProgress(); });
            }
            if (opts.onProgress) opts.onProgress();
          };
          im.onerror = function () {
            failed += 1;
            console.error('swoobah-cast-s40: could not load ' + BASE + s.file +
                          ' — ' + fig + ' ' + clip + '/' + skin + ' falls back');
            if (opts.onProgress) opts.onProgress();
          };
          im.src = BASE + s.file;
        });
      });
    });
  }

  function loadEyes(fig, rel, opts) {
    root.fetch(BASE + rel, { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (j) { eyes[fig] = j; if (opts.onProgress) opts.onProgress(); } },
            function () { /* the gates' data, not the paint's: a miss costs nothing on screen */ });
  }

  /** EVERY sheet of every figure is in. The paint falls back to the s38 set until it is: a cast
   *  half in one set and half in the other is not a cast (the S32 precedent — the walk sheet holds
   *  until the whole clip set is in). */
  function ready() { return manifestState === 'ok' && want > 0 && got >= want; }
  function progress() {
    return { manifest: manifestState, want: want, got: got, failed: failed, ready: ready(),
             figures: man ? Object.keys(man.figures) : [] };
  }

  /** The record for (figure, clip, skin), with the DECLARED fallbacks and nothing implicit:
   *    a missing skin falls back to `front` (a rig with no back face has none to draw);
   *    a missing clip falls back to `idle`, which every figure has.
   *  Returns null only if the figure itself is unknown or nothing is loaded. */
  function pick(fig, clip, skin) {
    var F = sheets[fig];
    if (!F) return null;
    var byclip = F[clip] || F.idle;
    if (!byclip) return null;
    var rec = byclip[skin] || byclip.front || byclip.side || byclip.back;
    if (!rec || !rec.img) {
      /* the requested clip has not landed: idle is the one clip every figure ships */
      if (clip !== 'idle' && F.idle) return pick(fig, 'idle', skin);
      return null;
    }
    return rec;
  }
  /** Does this figure ship this clip at all? (The mapping table's fallbacks are declared, so the
   *  caller asks rather than discovering it by drawing the wrong thing.) */
  function has(fig, clip, skin) {
    var F = sheets[fig];
    if (!F || !F[clip]) return false;
    if (skin === undefined) return true;
    return !!F[clip][skin];
  }

  function skinFor(facing) { return SKIN_OF_FACING[facing] || SKIN_OF_FACING.D; }

  /* ── THE THREE FRAME PICKERS. All pure; none reads a clock of its own. ──────────────────── */

  /** A LOOP the engine paces: track time = clock × frequency + phase (brief §2). `seconds` is
   *  clockMs/1000, `hz` the figure's rate, `phaseRad` its offset. t = 0 is the rig's mean pose. */
  function loopFrame(rec, seconds, hz, phaseRad) {
    if (!rec) return 0;
    var t = seconds * hz + (phaseRad || 0) / (Math.PI * 2);
    var f = Math.floor(t * rec.frames);
    return ((f % rec.frames) + rec.frames) % rec.frames;
  }
  /** A WALK, distance-driven: exactly `tilesPerCycle` tiles per cycle, so the feet cannot slide at
   *  any lane speed. `tiles` is the actor's own odometer, never a clock. */
  function walkFrame(rec, tiles, tilesPerCycle) {
    if (!rec) return 0;
    var f = Math.floor(tiles / (tilesPerCycle || 2) * rec.frames);
    return ((f % rec.frames) + rec.frames) % rec.frames;
  }
  /** A ONE-SHOT over `span` ms. The last frame is HELD — it is the pose the clip hands over in. */
  function onceFrame(rec, t, span) {
    if (!rec) return 0;
    return Math.max(0, Math.min(rec.frames - 1, Math.floor(t / span * rec.frames)));
  }

  /** The source rect of frame `n` in `rec`'s sheet. Every sheet is ONE row of `frames` cells. */
  function cellRect(rec, n) {
    var i = ((n % rec.frames) + rec.frames) % rec.frames;
    return [i * rec.cell[0], 0, rec.cell[0], rec.cell[1]];
  }

  root.SwoobahCastS40 = {
    MANIFEST_SRC: MANIFEST_SRC, BASE: BASE, TILE_BOARD_PX: TILE_BOARD_PX,
    WARM_CLIPS: WARM_CLIPS,
    load: load, ready: ready, progress: progress,
    pick: pick, has: has, skinFor: skinFor,
    loopFrame: loopFrame, walkFrame: walkFrame, onceFrame: onceFrame, cellRect: cellRect,
    manifest: function () { return man; },
    eyes: function (fig) { return fig === undefined ? eyes : (eyes[fig] || null); },
    /** the figure table, for an instrument — never for the paint */
    __sheets: function () { return sheets; },
  };
})(typeof window !== 'undefined' ? window : globalThis);
