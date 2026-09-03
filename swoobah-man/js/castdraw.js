/* castdraw.js — a PROCEDURAL cast for the lava board. Nothing generated, nothing keyed:
 * every character is drawn by the engine from a handful of module constants, so it
 * animates deterministically (bob, squash, gaze, glow), reads at 8 CSS px on a phone
 * as a two-tone mark and at 40 px on desktop as a lit object, and never drifts.
 *
 * Tim, 2026-09-03: "de animaties gaan alle kanten op, hij heeft ook voeten. anders
 * maak je zelf een soort unique character dat makkelijk te maken is maar wel past
 * bij onze map stijl?" — this file is the answer. NOT WIRED: js/xlplay.js still
 * draws its discs. `_preview-cast-proc.mjs` injects this and photographs it.
 *
 * THE GRAMMAR (shared by every option, so the cast reads as one family):
 *   - no limbs. Walking = a 2-beat bob + squash/stretch on the body. Direction =
 *     where the face-feature sits and the way the body leans. Flying = a slow hover.
 *   - lit like the board: a soft cool key from the top-left, and an EMBER RIM on the
 *     underside (the lava is below everything). That rim is what says "this stands in
 *     the same room as the plate", and it is the only 3D cue that survived S29's ruler.
 *   - a contact shadow on the stone (rx 0.62 / ry 0.26 cell, the pellet grammar) that
 *     tightens as the body rises. Fliers cast a smaller, lighter shadow further down.
 *   - money is gold and stays gold: no character uses #ffd94a / #ffd166. Ember is
 *     ORANGE-RED, the lava's own colour, so a glowing character never reads as a pellet.
 *
 * API: SwoobahCastDraw.draw(ctx, who, x, y, cellPx, dir, t, opts)
 *   who  'P1' | 'P2' | 'P3' | 'H' | 'M1'..'M4'
 *   dir  'U' | 'D' | 'L' | 'R'
 *   t    seconds; walking phase = t * WALK_HZ
 *   opts { moving: bool, radiusCells: number }
 */
(function () {
  'use strict';

  var TAU = Math.PI * 2;
  var WALK_HZ = 2.6;          // two steps per bob — the Pac-Man chomp cadence
  var HOVER_HZ = 0.9;
  var BOB_FRAC = 0.09;        // of the radius
  var SQUASH = 0.07;
  var LEAN = 0.10;            // of the radius, toward the walking side

  var PAL = {
    basalt: '#2a2230', basaltLit: '#6a5a74', basaltHi: '#8d7d98', basaltLo: '#170f1c',
    ember: '#ff6a1f', emberHot: '#ffb070', emberDim: 'rgba(255,106,31,0.45)',
    purple: '#a83ae6', purpleHi: '#d08cff', lens: '#1a0f26',
    brown: '#8a5a33', brownHi: '#b5824f', pink: '#e8698f', pinkHi: '#ffa6c1', cream: '#f2e6cf',
    green: '#3f7a35', greenHi: '#7fc46a', greenLo: '#1e3f1a', white: '#f4f1ea',
    m1: '#67e2dc', m2: '#8a5cf0', m3: '#ff5fa2', m4: '#efe9dd',
    shadow: 'rgba(0,0,0,0.42)'
  };

  function dirVec(d) {
    return d === 'L' ? [-1, 0] : d === 'R' ? [1, 0] : d === 'U' ? [0, -1] : [0, 1];
  }

  /* the shared lighting: cool key top-left, ember rim underneath. Called after the
   * body silhouette has been filled, with the same path re-traced by `pathFn`. */
  function lightBody(ctx, x, y, r, pathFn) {
    ctx.save();
    pathFn(); ctx.clip();
    var hi = ctx.createRadialGradient(x - 0.45 * r, y - 0.5 * r, 0.1 * r, x - 0.2 * r, y - 0.2 * r, 1.3 * r);
    hi.addColorStop(0, 'rgba(255,255,255,0.30)');
    hi.addColorStop(0.45, 'rgba(255,255,255,0.06)');
    hi.addColorStop(1, 'rgba(0,0,0,0.38)');
    ctx.fillStyle = hi; ctx.fillRect(x - 2 * r, y - 2 * r, 4 * r, 4 * r);
    var rim = ctx.createRadialGradient(x, y + 1.05 * r, 0.55 * r, x, y + 1.05 * r, 1.45 * r);
    rim.addColorStop(0, 'rgba(255,120,40,0.75)');
    rim.addColorStop(0.55, 'rgba(255,120,40,0.22)');
    rim.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = rim; ctx.fillRect(x - 2 * r, y - 2 * r, 4 * r, 4 * r);
    ctx.restore();
  }

  function contactShadow(ctx, x, y, cell, rise, flier) {
    var k = flier ? 0.55 : 1 - 0.35 * rise;
    ctx.save();
    ctx.fillStyle = flier ? 'rgba(0,0,0,0.26)' : PAL.shadow;
    ctx.beginPath();
    ctx.ellipse(x, y + (flier ? 0.55 * cell : 0.30 * cell), 0.62 * cell * k, 0.26 * cell * k, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  /* walking transform: bob (rise 0..1), squash, lean; returns the body centre */
  function walkPose(x, y, r, dir, t, moving) {
    var ph = moving ? t * WALK_HZ * TAU : 0;
    var rise = moving ? 0.5 - 0.5 * Math.cos(ph) : 0;       // 0 on the ground, 1 at the top
    var sq = moving ? Math.sin(ph) * SQUASH : 0;              // + = stretched tall, - = squashed
    var v = dirVec(dir);
    var lean = moving ? LEAN * r * (0.5 + 0.5 * Math.cos(ph)) : 0;
    return { cx: x + v[0] * lean, cy: y - rise * BOB_FRAC * r - 0.22 * r /* the S29 lift */,
             sx: 1 - sq, sy: 1 + sq, rise: rise };
  }

  function glasses(ctx, cx, cy, r, dir, col, colHi, lens) {
    /* the purple sunglasses: the brand's one identity item, and the best direction cue
     * S29 measured (the swing to the walking side). Two rounded lenses on a bar. */
    var v = dirVec(dir);
    var w = 0.46 * r, h = 0.30 * r, gap = 0.10 * r;
    var y = cy - 0.28 * r;
    ctx.save();
    ctx.lineJoin = 'round';
    if (dir === 'U') {
      /* walking away: only the arms and the top of the bar show over the crown */
      ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, 0.09 * r);
      ctx.beginPath(); ctx.moveTo(cx - 0.72 * r, y + 0.12 * r); ctx.lineTo(cx - 0.72 * r, y - 0.05 * r);
      ctx.moveTo(cx + 0.72 * r, y + 0.12 * r); ctx.lineTo(cx + 0.72 * r, y - 0.05 * r); ctx.stroke();
      ctx.restore(); return;
    }
    var shift = v[0] * 0.30 * r;          // L/R: the pair slides to the walking side
    var lx = cx + shift - (dir === 'L' ? w * 0.55 : dir === 'R' ? w * 0.05 : w + gap / 2);
    var rx = cx + shift + (dir === 'R' ? w * 0.55 : dir === 'L' ? w * 0.05 : gap / 2);
    var scaleFar = (dir === 'L' || dir === 'R') ? 0.55 : 1;
    function lensRect(x0, w0) {
      ctx.beginPath();
      var rr = 0.10 * r;
      ctx.moveTo(x0 + rr, y); ctx.lineTo(x0 + w0 - rr, y); ctx.quadraticCurveTo(x0 + w0, y, x0 + w0, y + rr);
      ctx.lineTo(x0 + w0, y + h - rr); ctx.quadraticCurveTo(x0 + w0, y + h, x0 + w0 - rr, y + h);
      ctx.lineTo(x0 + rr, y + h); ctx.quadraticCurveTo(x0, y + h, x0, y + h - rr);
      ctx.lineTo(x0, y + rr); ctx.quadraticCurveTo(x0, y, x0 + rr, y); ctx.closePath();
    }
    ctx.fillStyle = col;
    if (dir === 'L') { lensRect(lx - w * 0.5, w); ctx.fill(); lensRect(rx, w * scaleFar); ctx.fill(); }
    else if (dir === 'R') { lensRect(rx, w); ctx.fill(); lensRect(lx - w * scaleFar, w * scaleFar); ctx.fill(); }
    else { lensRect(lx, w); ctx.fill(); lensRect(rx, w); ctx.fill(); }
    /* bridge */
    ctx.fillRect(cx + shift - gap, y + 0.35 * h, 2 * gap, 0.3 * h);
    /* lens fills */
    ctx.fillStyle = lens;
    var inset = 0.06 * r;
    if (dir === 'L') { ctx.fillRect(lx - w * 0.5 + inset, y + inset, w - 2 * inset, h - 2 * inset); }
    else if (dir === 'R') { ctx.fillRect(rx + inset, y + inset, w - 2 * inset, h - 2 * inset); }
    else { ctx.fillRect(lx + inset, y + inset, w - 2 * inset, h - 2 * inset); ctx.fillRect(rx + inset, y + inset, w - 2 * inset, h - 2 * inset); }
    /* one highlight tick */
    ctx.fillStyle = colHi;
    ctx.fillRect(cx + shift - 0.05 * r, y - 0.02 * r, 0.10 * r, 0.05 * r);
    ctx.restore();
  }

  /* ── P1 · EMBER PEBBLE — the board's own material wearing the brand's glasses ── */
  function drawP1(ctx, x, y, r, dir, t, moving) {
    var p = walkPose(x, y, r, dir, t, moving);
    ctx.save();
    ctx.translate(p.cx, p.cy); ctx.scale(p.sx, p.sy); ctx.translate(-p.cx, -p.cy);
    var body = function () { ctx.beginPath(); ctx.ellipse(p.cx, p.cy, r, 0.92 * r, 0, 0, TAU); };
    body(); ctx.fillStyle = PAL.basaltLit; ctx.fill();
    lightBody(ctx, p.cx, p.cy, r, body);
    /* the cracks: three ember seams that breathe, brighter on the walking side */
    var pulse = 0.65 + 0.35 * Math.sin(t * TAU * 1.3);
    ctx.save(); body(); ctx.clip();
    ctx.strokeStyle = PAL.ember; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(1.5, 0.11 * r);
    ctx.shadowColor = PAL.ember; ctx.shadowBlur = 0.45 * r * pulse;
    ctx.globalAlpha = 0.55 + 0.45 * pulse;
    var v = dirVec(dir);
    ctx.beginPath();
    ctx.moveTo(p.cx - 0.55 * r, p.cy + 0.10 * r); ctx.lineTo(p.cx - 0.15 * r, p.cy + 0.35 * r); ctx.lineTo(p.cx + 0.05 * r, p.cy + 0.20 * r);
    ctx.moveTo(p.cx + 0.20 * r, p.cy + 0.55 * r); ctx.lineTo(p.cx + 0.50 * r, p.cy + 0.25 * r);
    ctx.moveTo(p.cx - 0.30 * r + v[0] * 0.2 * r, p.cy - 0.05 * r); ctx.lineTo(p.cx - 0.05 * r + v[0] * 0.2 * r, p.cy + 0.05 * r);
    ctx.stroke();
    ctx.restore();
    glasses(ctx, p.cx, p.cy, r, dir, PAL.purple, PAL.purpleHi, PAL.lens);
    ctx.restore();
    return p;
  }

  /* ── P2 · THE SWOOB MARK — the plush reduced to its four colours ── */
  function drawP2(ctx, x, y, r, dir, t, moving) {
    var p = walkPose(x, y, r, dir, t, moving);
    ctx.save();
    ctx.translate(p.cx, p.cy); ctx.scale(p.sx, p.sy); ctx.translate(-p.cx, -p.cy);
    var body = function () { ctx.beginPath(); ctx.arc(p.cx, p.cy, r, 0, TAU); };
    body(); ctx.fillStyle = PAL.brown; ctx.fill();
    /* the pink beanie band on the lower half, with the cream label (front/side only) */
    ctx.save(); body(); ctx.clip();
    ctx.fillStyle = PAL.pink;
    ctx.fillRect(p.cx - r, p.cy + 0.05 * r, 2 * r, r);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(p.cx - r, p.cy + 0.05 * r, 2 * r, 0.08 * r);
    if (dir !== 'U') {
      var v = dirVec(dir);
      ctx.fillStyle = PAL.cream;
      var lw = (dir === 'D') ? 0.30 * r : 0.16 * r;
      ctx.fillRect(p.cx + v[0] * 0.35 * r - lw / 2, p.cy + 0.28 * r, lw, 0.22 * r);
    }
    ctx.restore();
    lightBody(ctx, p.cx, p.cy, r, body);
    /* pompom */
    ctx.fillStyle = PAL.pinkHi;
    ctx.beginPath(); ctx.arc(p.cx, p.cy - 0.98 * r, 0.20 * r, 0, TAU); ctx.fill();
    glasses(ctx, p.cx, p.cy, r, dir, PAL.purple, PAL.purpleHi, PAL.lens);
    ctx.restore();
    return p;
  }

  /* ── P3 · MAGMA DROP — a molten drop whose tail IS the direction ── */
  function drawP3(ctx, x, y, r, dir, t, moving) {
    var p = walkPose(x, y, r, dir, t, moving);
    var v = dirVec(dir);
    var wob = moving ? Math.sin(t * WALK_HZ * TAU) * 0.12 : 0;
    ctx.save();
    ctx.translate(p.cx, p.cy);
    ctx.rotate(Math.atan2(v[1], v[0]) + wob);
    /* body in local space: head at +x (front), tail at -x */
    var body = function () {
      ctx.beginPath();
      ctx.moveTo(-1.35 * r, 0);
      ctx.quadraticCurveTo(-0.4 * r, -0.95 * r, 0.55 * r, -0.85 * r);
      ctx.quadraticCurveTo(1.05 * r, -0.55 * r, 1.05 * r, 0);
      ctx.quadraticCurveTo(1.05 * r, 0.55 * r, 0.55 * r, 0.85 * r);
      ctx.quadraticCurveTo(-0.4 * r, 0.95 * r, -1.35 * r, 0);
      ctx.closePath();
    };
    body(); ctx.fillStyle = PAL.basaltLo; ctx.fill();
    ctx.save(); body(); ctx.clip();
    var core = ctx.createRadialGradient(0.25 * r, 0, 0.05 * r, 0.1 * r, 0, 1.1 * r);
    var pulse = 0.7 + 0.3 * Math.sin(t * TAU * 1.6);
    core.addColorStop(0, PAL.emberHot);
    core.addColorStop(0.35 * pulse + 0.15, PAL.ember);
    core.addColorStop(1, 'rgba(255,106,31,0)');
    ctx.fillStyle = core; ctx.fillRect(-2 * r, -2 * r, 4 * r, 4 * r);
    /* crust plates */
    ctx.fillStyle = PAL.basalt;
    ctx.beginPath(); ctx.ellipse(-0.35 * r, -0.35 * r, 0.42 * r, 0.26 * r, -0.3, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-0.2 * r, 0.42 * r, 0.36 * r, 0.22 * r, 0.4, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0.5 * r, 0.3 * r, 0.30 * r, 0.20 * r, 0.2, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.restore();
    /* the eye: one white dot with a dark pupil looking forward */
    ctx.save();
    ctx.fillStyle = PAL.white;
    ctx.beginPath(); ctx.arc(p.cx + v[0] * 0.45 * r, p.cy + v[1] * 0.45 * r - (v[1] === 0 ? 0.25 * r : 0), 0.20 * r, 0, TAU); ctx.fill();
    ctx.fillStyle = PAL.lens;
    ctx.beginPath(); ctx.arc(p.cx + v[0] * 0.53 * r, p.cy + v[1] * 0.53 * r - (v[1] === 0 ? 0.25 * r : 0), 0.09 * r, 0, TAU); ctx.fill();
    ctx.restore();
    return p;
  }

  /* ── H · THE BUSTER — a green basalt block that stomps ── */
  function drawH(ctx, x, y, r, dir, t, moving) {
    var ph = moving ? t * (WALK_HZ * 0.7) * TAU : 0;
    var stomp = moving ? Math.max(0, Math.sin(ph)) : 0;        // rises, then slams
    var sq = moving ? (stomp > 0.02 ? 0.06 * stomp : -0.10 * Math.max(0, -Math.sin(ph))) : 0;
    var v = dirVec(dir);
    var cx = x + v[0] * (moving ? 0.06 * r * Math.cos(ph) : 0), cy = y - 0.22 * r - stomp * 0.14 * r;
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(1 - sq, 1 + sq); ctx.translate(-cx, -cy);
    var w = 1.05 * r, h = 0.95 * r, rr = 0.22 * r;
    var body = function () {
      ctx.beginPath();
      ctx.moveTo(cx - w + rr, cy - h); ctx.lineTo(cx + w - rr, cy - h); ctx.quadraticCurveTo(cx + w, cy - h, cx + w, cy - h + rr);
      ctx.lineTo(cx + w, cy + h - rr); ctx.quadraticCurveTo(cx + w, cy + h, cx + w - rr, cy + h);
      ctx.lineTo(cx - w + rr, cy + h); ctx.quadraticCurveTo(cx - w, cy + h, cx - w, cy + h - rr);
      ctx.lineTo(cx - w, cy - h + rr); ctx.quadraticCurveTo(cx - w, cy - h, cx - w + rr, cy - h); ctx.closePath();
    };
    body(); ctx.fillStyle = PAL.green; ctx.fill();
    /* top face lighter — a block, not a ball */
    ctx.save(); body(); ctx.clip();
    ctx.fillStyle = PAL.greenHi; ctx.globalAlpha = 0.55;
    ctx.fillRect(cx - w, cy - h, 2 * w, 0.42 * h);
    ctx.globalAlpha = 1;
    /* ember cracks in the block */
    ctx.strokeStyle = PAL.ember; ctx.lineWidth = Math.max(1, 0.06 * r); ctx.lineCap = 'round';
    ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * TAU * 1.1) * 0.5;
    ctx.beginPath(); ctx.moveTo(cx - 0.7 * w, cy + 0.55 * h); ctx.lineTo(cx - 0.35 * w, cy + 0.25 * h);
    ctx.moveTo(cx + 0.3 * w, cy + 0.65 * h); ctx.lineTo(cx + 0.6 * w, cy + 0.35 * h); ctx.stroke();
    ctx.restore();
    lightBody(ctx, cx, cy, r, body);
    /* the pushed-up frames: a lighter green bar along the top edge */
    ctx.fillStyle = PAL.greenHi;
    ctx.fillRect(cx - 0.8 * w, cy - h - 0.06 * r, 1.6 * w, 0.14 * r);
    /* the angry white slits, looking the walking way; hidden when walking away */
    if (dir !== 'U') {
      ctx.save();
      ctx.fillStyle = PAL.white;
      var ex = cx + v[0] * 0.28 * r, ey = cy - 0.18 * r;
      var sw = (dir === 'D') ? 0.40 * r : 0.30 * r, sh = 0.16 * r;
      ctx.translate(ex - 0.32 * r, ey); ctx.rotate(0.35); ctx.fillRect(-sw / 2, -sh / 2, sw, sh); ctx.rotate(-0.35); ctx.translate(-(ex - 0.32 * r), -ey);
      ctx.translate(ex + 0.32 * r, ey); ctx.rotate(-0.35); ctx.fillRect(-sw / 2, -sh / 2, sw, sh);
      ctx.restore();
    }
    ctx.restore();
    return { rise: stomp };
  }

  /* ── M · THE MONSTERS — knitted-ghost silhouette, hovering, hem waves ── */
  function drawM(ctx, x, y, r, dir, t, col) {
    var hov = Math.sin(t * HOVER_HZ * TAU);
    var cy = y - 0.55 * r - hov * 0.12 * r, cx = x;
    var v = dirVec(dir);
    var body = function () {
      ctx.beginPath();
      ctx.moveTo(cx - 0.95 * r, cy + 0.15 * r);
      ctx.lineTo(cx - 0.95 * r, cy - 0.1 * r);
      ctx.arc(cx, cy - 0.1 * r, 0.95 * r, Math.PI, 0);
      ctx.lineTo(cx + 0.95 * r, cy + 0.15 * r);
      /* the hem: five scallops travelling with the hover phase */
      var n = 5, wdt = 1.9 * r / n;
      for (var i = 0; i < n; i++) {
        var x0 = cx + 0.95 * r - i * wdt, x1 = x0 - wdt;
        var dip = 0.22 * r + 0.10 * r * Math.sin(t * TAU * 1.4 + i * 1.3);
        ctx.quadraticCurveTo((x0 + x1) / 2, cy + 0.15 * r + dip, x1, cy + 0.15 * r);
      }
      ctx.closePath();
    };
    body(); ctx.fillStyle = col; ctx.fill();
    lightBody(ctx, cx, cy - 0.1 * r, r, body);
    /* the eyes: two white discs with pupils looking the way it flies */
    ctx.save();
    var ey = cy - 0.25 * r + v[1] * 0.08 * r, ex = cx + v[0] * 0.14 * r;
    ctx.fillStyle = PAL.white;
    ctx.beginPath(); ctx.arc(ex - 0.32 * r, ey, 0.22 * r, 0, TAU); ctx.arc(ex + 0.32 * r, ey, 0.22 * r, 0, TAU); ctx.fill();
    ctx.fillStyle = PAL.lens;
    ctx.beginPath(); ctx.arc(ex - 0.32 * r + v[0] * 0.09 * r, ey + v[1] * 0.09 * r, 0.10 * r, 0, TAU);
    ctx.arc(ex + 0.32 * r + v[0] * 0.09 * r, ey + v[1] * 0.09 * r, 0.10 * r, 0, TAU); ctx.fill();
    ctx.restore();
    return { rise: 0.5 + 0.5 * hov };
  }

  function draw(ctx, who, x, y, cellPx, dir, t, opts) {
    opts = opts || {};
    var moving = opts.moving !== false;
    var rc = opts.radiusCells || 0.91;
    var r = rc * cellPx;
    var flier = who.charAt(0) === 'M';
    if (!flier) contactShadow(ctx, x, y, cellPx, moving ? 0.5 - 0.5 * Math.cos(t * WALK_HZ * TAU) : 0, false);
    else contactShadow(ctx, x, y, cellPx, 0, true);
    if (who === 'P1') return drawP1(ctx, x, y, r, dir, t, moving);
    if (who === 'P2') return drawP2(ctx, x, y, r, dir, t, moving);
    if (who === 'P3') return drawP3(ctx, x, y, r, dir, t, moving);
    if (who === 'H') return drawH(ctx, x, y, r * 1.0, dir, t, moving);
    return drawM(ctx, x, y, r * 0.95, dir, t, PAL['m' + who.charAt(1)] || PAL.m1);
  }

  window.SwoobahCastDraw = Object.freeze({ draw: draw, PAL: PAL, WALK_HZ: WALK_HZ });
})();
