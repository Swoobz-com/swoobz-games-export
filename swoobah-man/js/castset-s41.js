/* SWOOBAH MAN · SESSION 41 · THE CYAN SPINE RIG AS A SECOND SPRITE SET. window.SwoobahCastS41
 *
 * A PORT of js/castset-s40.js (output/archive-s39-s40/engine-s40/castset-s40.js, never committed)
 * against the S41 contract: output/spine-s41/cyan/README.md §2 and docs/RIG-S41-BRIEF.md.
 * The S40 design is not reinvented here; only the four things S41 actually changed are:
 *
 *   1. the walk clip is called `move`, not `walk` (so the warm-copy list follows);
 *   2. `blink` is authored on TRACK 1 — an overlay over idle/move, not a substitute for it — and
 *      the sheet is nevertheless a whole figure, so the manifest carries a `blink_clip` rect and
 *      the caller blits the blink cell clipped to it (tools/s41/cast-s41-install.py explains why);
 *   3. ONE figure ships today (cyan) and it draws beside five S38 ghosts, so `ready()` is asked
 *      per figure, not for the whole cast;
 *   4. VARIANTS: `figureFor('cyan', 'gloss')` resolves to `cyan-gloss` when that figure is in the
 *      manifest and falls back to `cyan` when it is not, so a gloss re-render is selectable with
 *      `?cast=s41&variant=gloss` and costs the base path nothing.
 *
 * ── WHAT THIS MODULE IS NOT ─────────────────────────────────────────────────────────────────
 * THE ENGINE HAS NO SPINE RUNTIME AND IS NOT GETTING ONE (brief §5). The rig is delivered as
 * render sheets at BOARD SCALE — 1 sheet px = 1 board px, tile = 27.5 board px — and this module
 * is the generic table that turns `assets/cast-s41/manifest.json` into per-figure / per-clip /
 * per-skin sheet records the paint can blit. It owns NO game state, reads NO clock, draws
 * NOTHING, and knows nothing about ghosts: a second figure is data, not code.
 *
 * ── THE ANCHOR ──────────────────────────────────────────────────────────────────────────────
 * `root` is the lane ground line, mid-figure, in cell pixels — the ONLY anchor. The engine puts
 * it on the lane midpoint and scales by cellPx / 27.5. No box radius, no lift, no shared bbox and
 * no foot-line table: the rig guarantees nothing below the ground line (README §2, 0 rows on all
 * 14 sheets), so the foot line IS the root and the contact shadow's top edge sits on it.
 *
 * ── THE LIGHT ───────────────────────────────────────────────────────────────────────────────
 * No colour keys come out of the rig (brief §4). The sheets are drawn RAW; the ember copy the
 * lava bounce needs is baked here through the caller's own `lit` function, which is
 * js/xlplay.js's litSprite — decode, light, PROVE the sheet was drawn, retry (S34's lilac square)
 * — and handed back as Images, never canvases (S28's 13k).
 */
(function (root) {
  'use strict';

  var MANIFEST_SRC = 'assets/cast-s41/manifest.json';
  var BASE = 'assets/cast-s41/';
  /** The board scale the sheets were rendered at. sheets.json states it on every sheet. */
  var TILE_BOARD_PX = 27.5;
  /** Which clips get the pre-baked ember-RIM copy for the lava bounce. The S37 law: the LOOPS
   *  only — a one-shot is four times the texture for a beat that is over in 120 ms.
   *  S43: this is a RIM, not a fill (js/xlplay.js, s41RimSprite) — the caller bakes it. */
  var WARM_CLIPS = ['idle', 'move'];
  /* S44: the two one-shot transition clips. They are DATA - the loader needs no knowledge of them
   * beyond the fact that they exist per skin like every other clip; the mapping is in xlplay. */

  /** front / side / back, and whether the blit is mirrored. `side` is the RIGHT-facing art and the
   *  engine flips X for left — the rig's own rule (README §4). */
  var SKIN_OF_FACING = { D: ['front', false], U: ['back', false], R: ['side', false], L: ['side', true] };

  var man = null;                       // the manifest, once fetched
  var sheets = {};                      // sheets[fig][clip][skin] = record
  var eyes = {};                        // eyes[fig] = the rig's setup-pose eye boxes
  var blinkClip = {};                   // blinkClip[fig][skin] = [x,y,w,h] in CELL px
  var built = {};                       // built[fig] = true once its sheets are in the load queue
  var want = 0, got = 0, failed = 0;    // how many sheet Images were asked for / are in / gave up
  var manifestState = 'idle';           // idle | loading | ok | failed
  var startedFor = null;                // the base we started a load for, so load() is idempotent
  var lastOpts = null;                  // the caller's lit/warm pipe, so ensure() can be called later

  function each(obj, fn) { for (var k in obj) if (Object.prototype.hasOwnProperty.call(obj, k)) fn(k, obj[k]); }

  /** Start the load. Idempotent: calling it twice does nothing the second time.
   *  opts = { figures, variant, rim, onProgress }
   *    figures    the BASE figure names the paint will ask for, e.g. ['cyan']
   *    variant    null | 'gloss' — each base figure resolves through it, falling back when absent
   *    rim(img, cellW, cellH, label, assign)         — xlplay's s41RimSprite: the decode+prove+
   *                                                    exportSprite pipe, baking the lava rim
   *    onProgress()                                  — rung on every arrival, for the repaint hook
   *
   *  S42 finding D: ONLY the resolved figures are built. A variant that is installed but not
   *  selected is never fetched and never lit; `ensure()` builds it later if the variant is switched
   *  at runtime. */
  function load(opts) {
    opts = opts || {};
    if (startedFor === BASE) return false;
    startedFor = BASE;
    if (!root.document || typeof root.Image !== 'function' || typeof root.fetch !== 'function') {
      manifestState = 'failed';
      return false;
    }
    manifestState = 'loading';
    lastOpts = opts;
    root.fetch(MANIFEST_SRC, { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (m) {
        if (!m || !m.figures) throw new Error('empty manifest');
        man = m;
        manifestState = 'ok';
        (opts.figures || Object.keys(m.figures)).forEach(function (base) {
          ensure(figureFor(base, opts.variant), opts);
        });
        if (opts.onProgress) opts.onProgress();
      }, function (e) {
        manifestState = 'failed';
        console.error('swoobah-cast-s41: could not load ' + MANIFEST_SRC +
                      ' (' + (e && e.message) + ') — the s41 set cannot draw; cyan stays on s38');
      });
    return true;
  }

  /** Build ONE figure's sheets, once. Safe to call at any time after the manifest is in - that is
   *  what makes a runtime `__castVariant('gloss')` possible without loading gloss on every page. */
  function ensure(fig, opts) {
    opts = opts || lastOpts || {};
    if (!man || !man.figures[fig] || built[fig]) return false;
    built[fig] = true;
    (function (F) {
      sheets[fig] = {};
      blinkClip[fig] = F.blink_clip || {};
      if (F.eyes) loadEyes(fig, F.eyes, opts);
      each(F.clips, function (clip, byskin) {
        sheets[fig][clip] = {};
        each(byskin, function (skin, s) {
          var rec = {
            figure: fig, clip: clip, skin: skin,
            img: null, rim: null,
            /* `cell` / `root` are the SOURCE sheet's pixels (2x when the rig baked at 2x);
             * `cellBoard` / `rootBoard` are the same thing in 1x BOARD px, which is what the draw
             * path scales by and what the display cache is keyed on. The installer writes both.
             * `disp` is filled in by xlplay's s41Display - the loader only reserves the slot. */
            cell: s.cell, root: s.root,
            cellBoard: s.cell_board || s.cell, rootBoard: s.root_board || s.root,
            scale: s.scale || 1, disp: null,
            frames: s.frames,
            loop: !!s.loop, seconds: s.loop_seconds, fps: s.fps,
          };
          sheets[fig][clip][skin] = rec;
          want += 1;
          var im = new root.Image();
          im.onload = function () {
            rec.img = im; got += 1;
            if (WARM_CLIPS.indexOf(clip) >= 0 && opts.rim) {
              opts.rim(im, rec.cell[0], rec.cell[1],
                       's41 rim ' + fig + ' ' + clip + ' ' + skin,
                       function (v) { rec.rim = v; if (opts.onProgress) opts.onProgress(); });
            }
            if (opts.onProgress) opts.onProgress();
          };
          im.onerror = function () {
            failed += 1;
            console.error('swoobah-cast-s41: could not load ' + BASE + s.file +
                          ' — ' + fig + ' ' + clip + '/' + skin + ' falls back');
            if (opts.onProgress) opts.onProgress();
          };
          im.src = BASE + s.file;
        });
      });
    })(man.figures[fig]);
    return true;
  }

  function loadEyes(fig, rel, opts) {
    root.fetch(BASE + rel, { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (j) { eyes[fig] = j; if (opts.onProgress) opts.onProgress(); } },
            function () { /* the gates' data, not the paint's: a miss costs nothing on screen */ });
  }

  /** EVERY sheet of every figure in the manifest is in. The paint falls back to the S38 sprite
   *  until it is: a figure half in one set and half in the other is not a figure (S32). */
  function ready() { return manifestState === 'ok' && want > 0 && got >= want; }
  /** Per figure, because S41 ships ONE figure into a cast of five and the other four stay on S38.
   *  A figure is ready when every sheet it declared has an Image. */
  function figureReady(fig) {
    if (manifestState !== 'ok') return false;
    var F = sheets[fig];
    if (!F) return false;
    var ok = true;
    each(F, function (clip, byskin) { each(byskin, function (skin, rec) { if (!rec.img) ok = false; }); });
    return ok;
  }
  function progress() {
    return { manifest: manifestState, want: want, got: got, failed: failed, ready: ready(),
             figures: man ? Object.keys(man.figures) : [] };
  }

  /** `cyan` + variant `gloss` -> `cyan-gloss` IF the MANIFEST has it, else `cyan`. The fallback is
   *  the whole point: a variant that has not been rendered yet must not blank the figure.
   *  S42 finding D: this reads `man.figures`, not the LOADED sheets - asking it must not depend on
   *  having downloaded the variant, or selecting a variant could never be the thing that loads it. */
  function figureFor(fig, variant) {
    if (!variant || variant === 'base') return fig;
    var name = fig + '-' + variant;
    return (man && man.figures && man.figures[name]) ? name : fig;
  }
  function hasFigure(fig) { return !!sheets[fig]; }

  /** The record for (figure, clip, skin), with the DECLARED fallbacks and nothing implicit:
   *    a missing skin falls back to `front` (the back skin has no face to draw);
   *    a missing clip falls back to `idle`, which every figure has.
   *  Returns null only if the figure itself is unknown or nothing is loaded. */
  function pick(fig, clip, skin) {
    var F = sheets[fig];
    if (!F) return null;
    var byclip = F[clip] || F.idle;
    if (!byclip) return null;
    var rec = byclip[skin] || byclip.front || byclip.side || byclip.back;
    if (!rec || !rec.img) {
      if (clip !== 'idle' && F.idle) return pick(fig, 'idle', skin);
      return null;
    }
    return rec;
  }
  /** Does this figure ship this clip at all? The fallbacks above are declared, so a caller asks
   *  rather than discovering it by drawing the wrong thing. */
  function has(fig, clip, skin) {
    var F = sheets[fig];
    if (!F || !F[clip]) return false;
    if (skin === undefined) return true;
    return !!F[clip][skin];
  }

  function skinFor(facing) { return SKIN_OF_FACING[facing] || SKIN_OF_FACING.D; }

  /** The eyelid rect of (figure, skin) in CELL px — the region `blink` (track 1) actually keys.
   *  Computed once at install time from the rig's eyes-setup.json. Null when the skin has no lids
   *  (the back skin has no face), which is also the signal not to draw a blink at all. */
  function blinkRect(fig, skin) {
    var b = blinkClip[fig];
    return (b && b[skin]) ? b[skin] : null;
  }

  /* ── THE THREE FRAME PICKERS. All pure; none reads a clock of its own. ──────────────────── */

  /** THE SHEET'S OWN LENGTH, in ms - `loop_seconds` when the rig stated one, else frames / fps.
   *  S42 finding A4: every TIME-driven clip is paced by THIS, never by an engine constant that
   *  happens to match today's cell count. A 5-cell turn at 25 fps is 200 ms and must not be
   *  squeezed into a 120 ms constant. */
  function clipMs(rec) {
    if (!rec) return 0;
    if (rec.seconds) return rec.seconds * 1000;
    if (rec.fps) return rec.frames / rec.fps * 1000;
    return 0;
  }
  /** `cycles` (any real) -> the cell inside one loop. The one wrap in this file. */
  function cycleFrame(rec, cycles) {
    if (!rec) return 0;
    var f = Math.floor(cycles * rec.frames);
    return ((f % rec.frames) + rec.frames) % rec.frames;
  }
  /** A LOOP the engine paces: track time = clock × frequency + phase (brief §2). `seconds` is
   *  clockMs/1000, `hz` the figure's rate, `phaseRad` its offset. t = 0 is the rig's mean pose.
   *  This is the ONE place the engine deliberately overrides the sheet's own rate - the idle's
   *  cadence is an engine decision (0.9 Hz ghosts / 0.55 warden), stated in the brief. */
  function loopFrame(rec, seconds, hz, phaseRad) {
    if (!rec) return 0;
    return cycleFrame(rec, seconds * hz + (phaseRad || 0) / (Math.PI * 2));
  }
  /** A LOOP AT THE SHEET'S OWN FPS, phase measured from the state's own start clock. `tMs` is ms
   *  since that start. This is what `power` wants: the manifest declares it loop @ 30 fps over
   *  0.4 s, so a 500 ms strike shows cells 0..11 and then 0..2 again. */
  function loopFrameAt(rec, tMs) {
    var len = clipMs(rec);
    if (!rec || !len) return 0;
    return cycleFrame(rec, tMs / len);
  }
  /** A MOVE, distance-driven: exactly `tilesPerCycle` tiles per cycle, so nothing slides at any
   *  lane speed. `tiles` is the actor's own odometer, never a clock. */
  function walkFrame(rec, tiles, tilesPerCycle) {
    if (!rec) return 0;
    return cycleFrame(rec, tiles / (tilesPerCycle || 2));
  }
  /** A ONE-SHOT over `span` ms. The last frame is HELD — it is the pose the clip hands over in. */
  function onceFrame(rec, t, span) {
    if (!rec) return 0;
    return Math.max(0, Math.min(rec.frames - 1, Math.floor(t / span * rec.frames)));
  }
  /** A ONE-SHOT AT THE SHEET'S OWN RATE, last frame held. `tMs` is ms since the beat started; the
   *  span is the sheet's own `clipMs`, so the cell count and the fps both come out of the manifest. */
  function onceFrameAt(rec, tMs) {
    var len = clipMs(rec);
    if (!rec || !len) return 0;
    return onceFrame(rec, tMs, len);
  }

  /** The source rect of frame `n` in `rec`'s sheet. Every sheet is ONE row of `frames` cells. */
  function cellRect(rec, n) {
    var i = ((n % rec.frames) + rec.frames) % rec.frames;
    return [i * rec.cell[0], 0, rec.cell[0], rec.cell[1]];
  }

  root.SwoobahCastS41 = {
    MANIFEST_SRC: MANIFEST_SRC, BASE: BASE, TILE_BOARD_PX: TILE_BOARD_PX,
    WARM_CLIPS: WARM_CLIPS,
    load: load, ensure: ensure, ready: ready, figureReady: figureReady, progress: progress,
    pick: pick, has: has, skinFor: skinFor, blinkRect: blinkRect,
    figureFor: figureFor, hasFigure: hasFigure,
    clipMs: clipMs, cycleFrame: cycleFrame,
    loopFrame: loopFrame, loopFrameAt: loopFrameAt, walkFrame: walkFrame,
    onceFrame: onceFrame, onceFrameAt: onceFrameAt, cellRect: cellRect,
    manifest: function () { return man; },
    eyes: function (fig) { return fig === undefined ? eyes : (eyes[fig] || null); },
    /** the figure table, for an instrument — never for the paint */
    __sheets: function () { return sheets; },
    __built: function () { return built; },
  };
})(typeof window !== 'undefined' ? window : globalThis);
