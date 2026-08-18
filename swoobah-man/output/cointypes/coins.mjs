/* coins.mjs — THE SIX COIN TYPES, as in-page source.
 *
 * ONE file so the picture and the measurement can never draw different coins.
 *
 * ── THE CONTRACT ──────────────────────────────────────────────────────────
 * game.js's coinPaths(x, list, rx, ry, dead, xray) receives, per row:
 *      rx   the coin's screen half-WIDTH   = COIN_R * povS(row+0.5)
 *      ry   the coin's screen half-DEPTH   = rx * rowSquash(row)   (it lies flat)
 *      list [cx, cy, cx, cy, ...] in LOGICAL px
 *
 * VERTICAL WORLD -> SCREEN IS 1:1 IN THIS PROJECTION.  POV_WALL is
 * POV_WALL_TILES * TILE and is CONSTANT with depth (game.js: "the extrusion
 * does not shrink with depth"), so one board px of HEIGHT is one logical px of
 * screen, at every depth.  Therefore an object of world half-radius R has
 *      screen half-width  = R * povS       (shrinks with depth)
 *      screen half-height = R              (does not)
 * and R is recoverable inside the drawer as rx / sc.  That is `rV` below, and
 * it is why the standing coin (type 4) is 1.45 logical px tall at the far end
 * and at the near end alike, while a flat coin's ry is 0.58 far / 0.86 near.
 *
 * Each type exposes three functions.  The FIRST TWO are what drawCoinRow needs
 * and the drawer needs, so the geometry can never disagree between the
 * occlusion test and the paint:
 *      dy(rx, ry)         screen y offset of the coin BODY from its tile's
 *                         GROUND point (negative = lifted)
 *      halfBelow(rx, ry)  ground point -> the design's LOWEST visible pixel.
 *                         behindStone() is fed THIS, so "does stone cover it"
 *                         is asked of the shape actually drawn.
 *      draw(...)          the paint.  It is handed the body centre, so the
 *                         ground is at cy - dy.
 *
 * THE SEAT IS A CONSTANT, ON PURPOSE.  All six get the shipped ground contact
 * mark — an oversized ellipse in PAL.orbLo at 0.6 alpha, dropped COIN_SHADE —
 * drawn at the GROUND point, never at the body.  For types 1/2/5/6 it lands
 * under the coin as it does today; for 3 and 4 it detaches and becomes the
 * ground shadow the lift needs.  One construction, so the only thing that
 * moves between panels is the coin body.
 */
export const COIN_SRC = `
return function makeCoin(kind, LIFT) {
  var TAU = Math.PI * 2;
  var CORE = '#1e1403';          /* the near-black core of the ring coin */

  var hx = function (h) { return [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)]; };
  var hs = function (a) { return '#' + a.map(function (u) {
    return Math.max(0, Math.min(255, Math.round(u))).toString(16).padStart(2,'0'); }).join(''); };
  var mix = function (a, b, t) { var p = hx(a), q = hx(b);
    return hs([p[0]+(q[0]-p[0])*t, p[1]+(q[1]-p[1])*t, p[2]+(q[2]-p[2])*t]); };
  /* NORTH-WEST, in screen coords: x to the left, y up.  Same light the wall
   * spec uses (drawWallRow strokes its lit rim on the north and west edges). */
  var LX = -0.7071, LY = -0.7071;
  /* value ramp along the light: 0 = full shade (SE), 1 = full key (NW).  One
   * hue, value moves — PROTECT #4. */
  var ramp = function (t, LO, GOLD, HI) {
    return t < 0.5 ? mix(LO, GOLD, t * 2) : mix(GOLD, HI, (t - 0.5) * 2); };

  var self = {
    kind: kind, LIFT: LIFT, sc: 1,
    /* the world half-radius, in logical px of SCREEN HEIGHT.  See the header. */
    rV: function (rx) { return rx / (self.sc || 1); },

    /* set from outside, per RENDER pass:
     *   noSeat  suppress the ground contact mark.  The MEASUREMENT renders set
     *           it, so every type's ink is its BODY and nothing else — without
     *           it a standing or floating coin is scored with a detached
     *           shadow half outside the sample box while a flat one is scored
     *           with its shadow neatly underneath, and that is an artefact of
     *           the instrument, not a property of the design.  The PICTURES
     *           always keep it.
     *   noXray  ignore the x-ray branch (type 1b's whole point). */
    noSeat: false, noXray: false,

    dy: function (rx, ry) {
      if (kind === 'sphere') return -LIFT;
      if (kind === 'edge' || kind === 'edgecore') return -self.rV(rx);
      if (kind === 'gem')    return ry - 1.30 * self.rV(rx);
      if (kind === 'chip')   return -0.275 * self.rV(rx);
      return 0;                                   /* flat: ring/core */
    },
    halfBelow: function (rx, ry) {
      if (kind === 'sphere') return self.rV(rx) - LIFT;
      if (kind === 'edge' || kind === 'edgecore') return 0;   /* it stands ON the ground */
      return ry;                                  /* flat / gem / chip */
    },

    draw: function (x, list, rx, ry, dead, xray, PAL) {
      var i, cx, cy, gy;
      var GOLD = dead ? PAL.orbDead   : PAL.orb;
      var HI   = dead ? PAL.orbDeadHi : PAL.orbHi;
      var LO   = dead ? PAL.orbDeadLo : PAL.orbLo;
      var DY = self.dy(rx, ry), rV = self.rV(rx);
      var sxs = rx * 1.14, sys = ry * 1.14, drop = 0.45 * (ry / rx);

      /* ── 1. FLAT DISC — THE SHIPPED coinPaths, TRANSCRIBED ───────────────
       * Verbatim, both branches, so the control can prove BYTE-IDENTITY
       * against the unpatched HEAD renderer.  Without that proof "panel 1 is
       * the game as it ships" is a claim about my transcription, and the whole
       * pack is measured against a baseline nobody checked.
       *
       * 1b is this same function with noXray set: the shipped coin drawn at
       * FULL strength over stone too.  It is the diagnostic that separates
       * "a flat gold disc cannot be seen on bright stone" from "the x-ray
       * treatment dims it to 62% and drops its seat and its slash" — those are
       * two different problems with two different fixes and the shipped 1.40:1
       * does not distinguish them. */
      if (kind === 'disc') {
        if (xray && !self.noXray) {
          x.beginPath();
          for (i = 0; i < list.length; i += 2) {
            x.moveTo(list[i] + rx, list[i+1]);
            x.ellipse(list[i], list[i+1], rx, ry, 0, 0, TAU);
          }
          x.globalAlpha = 0.62;
          x.fillStyle = GOLD;
          x.fill();
          x.strokeStyle = HI;
          x.lineWidth = Math.max(0.5, rx * 0.22);
          x.stroke();
          x.globalAlpha = 1;
          return;
        }
        if (!self.noSeat) {
          x.beginPath();
          for (i = 0; i < list.length; i += 2) x.ellipse(list[i], list[i+1] + drop, sxs, sys, 0, 0, TAU);
          x.fillStyle = LO; x.globalAlpha = 0.6; x.fill(); x.globalAlpha = 1;
        }
        x.beginPath();
        for (i = 0; i < list.length; i += 2) x.ellipse(list[i], list[i+1], rx, ry, 0, 0, TAU);
        x.fillStyle = GOLD; x.fill();
        x.beginPath();
        for (i = 0; i < list.length; i += 2) {
          cx = list[i]; cy = list[i+1];
          x.moveTo(cx - rx * 0.5, cy + ry * 0.45);
          x.lineTo(cx + rx * 0.45, cy - ry * 0.5);
        }
        x.strokeStyle = HI; x.lineCap = 'round'; x.lineWidth = ry * 0.76; x.stroke();
        return;
      }

      /* ── THE SEAT (identical in all six) ────────────────────────────────
       * The shipped construction, at the GROUND point.  Oversized 1.14x and
       * pushed down COIN_SHADE * (ry/rx), foreshortened with the ground it is
       * pushed along, exactly as game.js does it. */
      if (!self.noSeat) {
        x.beginPath();
        for (i = 0; i < list.length; i += 2) {
          x.ellipse(list[i], list[i+1] - DY + drop, sxs, sys, 0, 0, TAU);
        }
        x.fillStyle = LO; x.globalAlpha = 0.6; x.fill(); x.globalAlpha = 1;
      }

      /* every stroked batch needs its own moveTo per subpath — ellipse()
       * extends the current subpath and a stroked connector is a real defect
       * this repo has already shipped once (the beads-on-a-cable wire). */
      var arcs = function (ax, ay, a, b, s, e, col, lw) {
        x.beginPath();
        for (i = 0; i < list.length; i += 2) {
          cx = list[i] + ax; cy = list[i+1] + ay;
          x.moveTo(cx + a * Math.cos(s), cy + b * Math.sin(s));
          x.ellipse(cx, cy, a, b, 0, s, e);
        }
        x.strokeStyle = col; x.lineWidth = Math.max(0.35, lw); x.lineCap = 'round'; x.stroke();
      };
      var disc = function (ax, ay, a, b, col) {
        x.beginPath();
        for (i = 0; i < list.length; i += 2) x.ellipse(list[i] + ax, list[i+1] + ay, a, b, 0, 0, TAU);
        x.fillStyle = col; x.fill();
      };

      /* ── 2. FLAT RING + DARK CORE ────────────────────────────────────────
       * A TRUE annulus: bright gold ring, near-black centre, still lying flat
       * on the ground.  NOT the same construction as output/target panel D,
       * which got its ring by swapping three palette hexes through the shipped
       * seat/face/slash and so is really a dark coin with a gold halo. */
      if (kind === 'ring') {
        disc(0, 0, rx, ry, GOLD);
        arcs(0, 0, rx * 0.82, ry * 0.82, Math.PI * 0.98, Math.PI * 1.78, HI, ry * 0.30);
        disc(0, 0, rx * 0.44, ry * 0.44, CORE);
        return;
      }

      /* ── 3. FLOATING SPHERE ──────────────────────────────────────────────
       * A ball, lifted clear of the stone.  Half-width rx, half-height rV —
       * an ellipse, not a circle, because the projection does not squash
       * height.  Key on the NW, terminator on the SE underside. */
      if (kind === 'sphere') {
        for (i = 0; i < list.length; i += 2) {
          cx = list[i]; cy = list[i+1];
          var g = x.createRadialGradient(cx - rx * 0.36, cy - rV * 0.38, Math.max(0.04, rx * 0.05),
                                         cx, cy, Math.max(rx, rV) * 1.02);
          g.addColorStop(0.00, HI); g.addColorStop(0.36, GOLD); g.addColorStop(1.00, LO);
          x.beginPath(); x.ellipse(cx, cy, rx, rV, 0, 0, TAU);
          x.fillStyle = g; x.fill();
        }
        disc(-rx * 0.40, -rV * 0.42, rx * 0.23, rV * 0.23, HI);
        return;
      }

      /* ── 4. COIN ON EDGE (the Sonic ring) ────────────────────────────────
       * A vertical disc standing on its rim.  Its bottom touches the ground,
       * so it reaches 2 * rV up the screen WITHOUT being lifted — which is the
       * whole geometric argument for it, and halfBelow() is 0 because of it. */
      if (kind === 'edge' || kind === 'edgecore') {
        disc(0, 0, rx, rV, GOLD);
        arcs(0, 0, rx * 0.93, rV * 0.93, Math.PI * 0.06, Math.PI * 0.62, LO, rV * 0.26);
        arcs(0, 0, rx * 0.93, rV * 0.93, Math.PI * 1.04, Math.PI * 1.66, HI, rV * 0.28);
        /* THE ONE VARIABLE THAT IS BEING TESTED, and nothing else moves with it.
         * kind 'edge' marks the struck face with PAL.orbLo, which is what every
         * other design in this pack uses for its dark element.  kind 'edgecore'
         * marks it with the ring coin's #1e1403 and opens it into a real hole.
         * orbLo is 2.80:1 against Tim's sandbrick crown; #1e1403 is 9.39:1
         * against the same crown.  If the two panels separate by roughly that
         * ratio then what wins this bake-off is the DARK VALUE, not the shape,
         * and Tim is free to pick whichever silhouette he likes. */
        if (kind === 'edgecore') disc(0, 0, rx * 0.42, rV * 0.42, CORE);
        else arcs(0, 0, rx * 0.50, rV * 0.50, 0, TAU, LO, rV * 0.15);
        return;
      }

      /* ── 5. FACETED GEM ──────────────────────────────────────────────────
       * An angular cut stone: a hard octagonal silhouette split into eight
       * facets, each flat-shaded by its own normal against the NW key.  Its
       * base sits at ground + ry, so it is occluded by exactly what a flat
       * coin is occluded by. */
      if (kind === 'gem') {
        var EV = 1.30 * rV, EH = rx;
        var N = 8, ang = [], k;
        for (k = 0; k < N; k++) ang.push(-Math.PI / 2 + (k + 0.5) * TAU / N);
        var apx = -EH * 0.16, apy = -EV * 0.20;         /* the culet, off-centre */
        for (k = 0; k < N; k++) {
          var a0 = ang[k], a1 = ang[(k + 1) % N];
          var mx = Math.cos((a0 + a1) / 2), my = Math.sin((a0 + a1) / 2);
          /* t = 1 when the facet's normal faces the NW key, 0 when it faces SE */
          var t = (mx * LX + my * LY + 1) / 2;
          x.beginPath();
          for (i = 0; i < list.length; i += 2) {
            cx = list[i]; cy = list[i+1];
            x.moveTo(cx + apx, cy + apy);
            x.lineTo(cx + EH * Math.cos(a0), cy + EV * Math.sin(a0));
            x.lineTo(cx + EH * Math.cos(a1), cy + EV * Math.sin(a1));
            x.closePath();
          }
          x.fillStyle = ramp(t, LO, GOLD, HI); x.fill();
        }
        /* the TABLE — the flat top of the cut, the brightest plane there is */
        x.beginPath();
        for (i = 0; i < list.length; i += 2) {
          cx = list[i]; cy = list[i+1];
          x.moveTo(cx - EH * 0.34, cy - EV * 0.52);
          x.lineTo(cx + EH * 0.30, cy - EV * 0.60);
          x.lineTo(cx + EH * 0.16, cy - EV * 0.18);
          x.lineTo(cx - EH * 0.40, cy - EV * 0.10);
          x.closePath();
        }
        x.fillStyle = HI; x.fill();
        return;
      }

      /* ── 6. THICK TOKEN / CHIP ───────────────────────────────────────────
       * A short cylinder lying flat: bottom rim on the ground, top face lifted
       * by its own thickness.  The visible side band faces SOUTH — away from
       * the NW key — so it takes the shade value and the top takes the key. */
      if (kind === 'chip') {
        var th = 0.55 * rV;
        gy = -DY;                                    /* ground, relative to body */
        disc(0, gy, rx, ry, LO);                     /* bottom rim */
        x.beginPath();
        for (i = 0; i < list.length; i += 2) x.rect(list[i] - rx, list[i+1] + gy - th, rx * 2, th);
        x.fillStyle = LO; x.fill();                  /* the side wall */
        disc(0, gy - th, rx, ry, GOLD);              /* the lit top face */
        arcs(0, gy - th, rx * 0.74, ry * 0.74, Math.PI * 1.00, Math.PI * 1.80, HI, ry * 0.38);
        arcs(0, gy - th, rx * 0.98, ry * 0.98, Math.PI * 1.02, Math.PI * 1.74, HI, Math.max(0.3, ry * 0.16));
        return;
      }

      throw new Error('unknown coin kind: ' + kind);
    },
  };
  return self;
};
`;
