/* fields.mjs — THE WORLD-SPACE MATERIAL FIELDS.
 *
 * Exported as a STRING of in-page source, because it has to run inside the
 * browser next to the real renderer (there is no image library on this machine;
 * all pixel work is a canvas in headless Chrome — the house pattern, see
 * output/ruin/PALCHECK.mjs).
 *
 * ── WHY A FIELD AND NOT A STAMP ───────────────────────────────────────────
 * The previous pass cropped a tile-sized junction out of each kit piece and
 * stamped it per wall tile.  Every crop carried the piece's own rounded
 * shoulder and specular, so a 3x6 solid island came out as a stack of sugar
 * cubes (look at output/marble/PICTURE-2-detail.png, panel B).
 *
 * The fix is not a better crop.  It is that MATERIAL IS A PROPERTY OF THE
 * WORLD, NOT OF A TILE.  So:
 *
 *   1  Tim's pieces are mined for FLAT MATERIAL ONLY — rectangles of stone
 *      with coursing and grain in them and no baked bevel.  Every candidate is
 *      validated in code (fully opaque · above/below the measured crown/side
 *      split · no grout line running through it · low-frequency luminance
 *      range under tolerance) and the ones that fail are named in the report.
 *
 *   2  Each accepted crop is FLATTENED — divided by a heavy blur of itself and
 *      re-multiplied to the region's own mean — so whatever residual lighting
 *      the piece baked in is removed and only colour, grain, grout and vein
 *      survive.  This is what makes a crop safe to repeat.
 *
 *   3  Those crops are laid out ONCE across the whole 200 x 400 board-px world
 *      (running bond for the brick, feathered quilt for the marble), and the
 *      renderer samples that ONE field.  Two adjacent wall tiles therefore get
 *      two adjacent pieces of the SAME slab, by construction — there is no
 *      per-tile anything left to be inconsistent.
 *
 * The lighting is then the GAME's, not the kit's: the game already draws a lit
 * rim only on the north and west edges that face open air, a south face only
 * where the tile in front is floor, and a contact band under that face.  That
 * is exactly the silhouette-only bevel rule, already implemented and already
 * gated.  So the fields carry NO light of their own.
 */

export const FIELD_SRC = `
/* ── tiny canvas helpers ─────────────────────────────────────────────────── */
function mk(w, h) {
  var c = document.createElement('canvas'); c.width = w; c.height = h;
  return { c: c, x: c.getContext('2d', { willReadFrequently: true }) };
}
function lin(v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
function lum(r, g, b) { return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b); }
function hex(a) { return '#' + a.map(function (u) { return Math.round(u).toString(16).padStart(2, '0'); }).join(''); }

/* ── 1. CANDIDATE HARVEST ────────────────────────────────────────────────── */
/* Slide a window over a piece and keep the rectangles that are MATERIAL.
 *   opaque   every pixel alpha 255 (no keyed edge, no rounded shoulder)
 *   region   entirely above (crown) or below (side) the piece's own split
 *   flat     low-frequency luminance range <= flatTol  (a bevel fails this)
 *   whole    for brick: no interior grout line  (a cut brick fails this)
 * Returns the accepted rects, and counts of every rejection reason. */
function harvest(img, split, opt) {
  var W = img.naturalWidth, H = img.naturalHeight;
  var s = mk(W, H); s.x.drawImage(img, 0, 0);
  var d = s.x.getImageData(0, 0, W, H).data;
  var L = new Float64Array(W * H), A = new Uint8Array(W * H);
  for (var i = 0, p = 0; i < W * H; i++, p += 4) {
    A[i] = d[p + 3] === 255 ? 1 : 0;
    L[i] = lum(d[p], d[p + 1], d[p + 2]);
  }
  /* integral images so every window test is O(1) */
  var IW = W + 1, IH = H + 1;
  var iL = new Float64Array(IW * IH), iA = new Float64Array(IW * IH);
  for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
    var k = (y + 1) * IW + (x + 1);
    iL[k] = L[y * W + x] + iL[k - 1] + iL[k - IW] - iL[k - IW - 1];
    iA[k] = A[y * W + x] + iA[k - 1] + iA[k - IW] - iA[k - IW - 1];
  }
  var sum = function (I, x0, y0, x1, y1) {
    return I[y1 * IW + x1] - I[y0 * IW + x1] - I[y1 * IW + x0] + I[y0 * IW + x0];
  };
  var out = [], rej = { opaque: 0, region: 0, level: 0, flat: 0, grout: 0, ok: 0 };
  var bw = opt.w, bh = opt.h, step = opt.step;
  var sp = split > 0 ? split : Math.round(H * 0.7);
  for (var y0 = 0; y0 + bh <= H; y0 += step) {
    for (var x0 = 0; x0 + bw <= W; x0 += step) {
      var x1 = x0 + bw, y1 = y0 + bh;
      if (opt.region === 'crown' ? (y1 > sp - 4) : (y0 < sp + 4)) { rej.region++; continue; }
      if (sum(iA, x0, y0, x1, y1) !== bw * bh) { rej.opaque++; continue; }
      /* THE LEVEL GATE, and it is not belt-and-braces.  The crown/side split is
       * a per-PIECE row number, and on an L or a T the boundary is not a single
       * row at all — probe-material reported 177 for corner-thick where the
       * real crown ends at ~76, so a window well inside the SIDE face passed
       * the region test and a "crown" library came back at L 0.44 instead of
       * 0.69.  The face a crop belongs to is decided by what it MEASURES, not
       * by where it sits. */
      var wl = sum(iL, x0, y0, x1, y1) / (bw * bh);
      if (wl < opt.lumMin || wl > opt.lumMax) { rej.level++; continue; }
      /* flatness: the window split into a 4x4 low-frequency grid */
      var lo = [], N = 4;
      for (var gy = 0; gy < N; gy++) for (var gx = 0; gx < N; gx++) {
        var ax = x0 + Math.round(gx * bw / N), bx2 = x0 + Math.round((gx + 1) * bw / N);
        var ay = y0 + Math.round(gy * bh / N), by2 = y0 + Math.round((gy + 1) * bh / N);
        lo.push(sum(iL, ax, ay, bx2, by2) / ((bx2 - ax) * (by2 - ay)));
      }
      var mn = Math.min.apply(null, lo), mx = Math.max.apply(null, lo);
      if (mx - mn > opt.flatTol) { rej.flat++; continue; }
      /* grout: a 1-px-wide column or row far darker than the window median */
      if (opt.whole) {
        var med = (mn + mx) / 2, bad = false;
        for (var xx = x0 + 6; xx < x1 - 6 && !bad; xx++)
          if (sum(iL, xx, y0, xx + 1, y1) / bh < med * opt.groutK) bad = true;
        for (var yy = y0 + 6; yy < y1 - 6 && !bad; yy++)
          if (sum(iL, x0, yy, x1, yy + 1) / bw < med * opt.groutK) bad = true;
        if (bad) { rej.grout++; continue; }
      }
      out.push({ x: x0, y: y0, w: bw, h: bh, L: (mn + mx) / 2, rng: mx - mn });
      rej.ok++;
    }
  }
  /* keep a spread-out subset: greedily take the flattest that does not overlap
   * an already-taken one by more than half, so the library is varied rather
   * than 40 windows of the same brick. */
  out.sort(function (a, b) { return a.rng - b.rng; });
  /* PICK ORDER MATTERS AND IT COST A FIELD.  Walking the flattest-first list
   * takes the LEAST varied windows, which for brick is right (a brick face
   * should be a brick face) and for marble is exactly wrong — it selects the
   * blank patches and leaves the veins behind, and the first Carrara field
   * came back as grey putty.  'spread' walks the same ranking at even
   * intervals so plain and veined both get in. */
  if (opt.pickBy === 'spread') {
    var st = [], stride = Math.max(1, out.length / Math.max(1, opt.max * 4));
    for (var q = 0; q < out.length; q += stride) st.push(out[Math.floor(q)]);
    out = st;
  }
  var keep = [];
  for (var j = 0; j < out.length && keep.length < opt.max; j++) {
    var o = out[j], clash = false;
    for (var m = 0; m < keep.length; m++) {
      var q = keep[m];
      var ox = Math.max(0, Math.min(o.x + o.w, q.x + q.w) - Math.max(o.x, q.x));
      var oy = Math.max(0, Math.min(o.y + o.h, q.y + q.h) - Math.max(o.y, q.y));
      if (ox * oy > 0.5 * bw * bh) { clash = true; break; }
    }
    if (!clash) keep.push(o);
  }
  s.c.width = 0;
  return { keep: keep, rej: rej };
}

/* ── 2. FLATTEN ──────────────────────────────────────────────────────────── */
/* Divide a crop by a heavy blur of itself and re-multiply to its own mean, so
 * whatever large-scale lighting the piece baked in disappears and the grain,
 * the grout and the veins stay.  The blur is done by a 6x6 downsample and a
 * smoothed upsample, which is a box blur of radius ~w/6 for two drawImages. */
function flatten(img, r, outW, outH) {
  var t = mk(r.w, r.h);
  t.x.drawImage(img, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
  var lowN = 6;
  var lo = mk(lowN, lowN);
  lo.x.imageSmoothingEnabled = true; lo.x.imageSmoothingQuality = 'high';
  lo.x.drawImage(t.c, 0, 0, r.w, r.h, 0, 0, lowN, lowN);
  var up = mk(r.w, r.h);
  up.x.imageSmoothingEnabled = true; up.x.imageSmoothingQuality = 'high';
  up.x.drawImage(lo.c, 0, 0, lowN, lowN, 0, 0, r.w, r.h);

  var a = t.x.getImageData(0, 0, r.w, r.h), b = up.x.getImageData(0, 0, r.w, r.h);
  var ad = a.data, bd = b.data;
  var mr = 0, mg = 0, mb = 0, n = r.w * r.h;
  for (var i = 0; i < n; i++) { mr += bd[i * 4]; mg += bd[i * 4 + 1]; mb += bd[i * 4 + 2]; }
  mr /= n; mg /= n; mb /= n;
  for (var j = 0; j < n; j++) {
    var p = j * 4;
    ad[p] = Math.max(0, Math.min(255, ad[p] * mr / Math.max(1, bd[p])));
    ad[p + 1] = Math.max(0, Math.min(255, ad[p + 1] * mg / Math.max(1, bd[p + 1])));
    ad[p + 2] = Math.max(0, Math.min(255, ad[p + 2] * mb / Math.max(1, bd[p + 2])));
    ad[p + 3] = 255;
  }
  t.x.putImageData(a, 0, 0);
  lo.c.width = 0; up.c.width = 0;
  if (!outW) return t;
  var o = mk(outW, outH);
  o.x.imageSmoothingEnabled = true; o.x.imageSmoothingQuality = 'high';
  o.x.drawImage(t.c, 0, 0, r.w, r.h, 0, 0, outW, outH);
  t.c.width = 0;
  return o;
}

/* ── 2b. LEVEL THE LIBRARY ───────────────────────────────────────────────── */
/* flatten() re-multiplies each crop to ITS OWN mean, which keeps a crop that
 * came off a darker part of a piece darker than its neighbours — and one dark
 * brick in a wall of light ones reads as a MISTAKE, not as variation.  So the
 * whole library is levelled onto its own median colour afterwards.  This is
 * the only place a crop's overall value is moved, and it is moved by a single
 * per-channel factor, so grain, grout and vein contrast are untouched. */
function levelLib(tiles, target) {
  var means = tiles.map(function (t) { return census(t.c, [0.5]).mean; });
  var med = target || [0, 1, 2].map(function (ch) {
    var v = means.map(function (m) { return m[ch]; }).sort(function (a, b) { return a - b; });
    return v[v.length >> 1];
  });
  tiles.forEach(function (t, i) {
    var w = t.c.width, h = t.c.height;
    var img = t.x.getImageData(0, 0, w, h), d = img.data;
    /* LUT per channel.  A plain multiply is right when the move is small, and
     * WRONG when it is large: lifting Carrara's side-face grey (mean 143) onto
     * its crown white (mean 213) is a x1.49, which clips every source value
     * over 171 to 255 and deletes exactly the light half of the veining.  So a
     * big lift uses a soft-shoulder curve, out = 1-(1-in)^g with g solved so
     * the mean still lands on target — monotonic, no clipping, and the
     * structure survives into the highlights. */
    var lut = [0, 1, 2].map(function (ch) {
      var m = Math.max(1, means[i][ch]), t2 = med[ch], a = new Uint8Array(256);
      var mult = t2 / m;
      var soft = mult > 1.15;
      var g = soft ? Math.log(1 - Math.min(0.995, t2 / 255)) / Math.log(1 - Math.min(0.995, m / 255)) : 1;
      for (var v = 0; v < 256; v++)
        a[v] = soft ? Math.round(255 * (1 - Math.pow(1 - v / 255, g)))
                    : Math.min(255, Math.round(v * mult));
      return a;
    });
    for (var p = 0; p < d.length; p += 4) {
      d[p] = lut[0][d[p]]; d[p + 1] = lut[1][d[p + 1]]; d[p + 2] = lut[2][d[p + 2]];
    }
    t.x.putImageData(img, 0, 0);
  });
  return hex(med);
}

/* deterministic PRNG — the fields must be identical between the panel render,
 * the detail render and the measurement pass, or nothing is comparable. */
function rng(seed) {
  var s = seed >>> 0;
  return function () {
    s = (s + 0x6d2b79f5) >>> 0; var t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ── 3a. RUNNING BOND — the brick field ──────────────────────────────────── */
/* One pass over the whole world, course by course.  A brick is a flattened
 * crop of Tim's own stone; the joint between two bricks is grout drawn at the
 * measured grout colour.  Nothing here knows what a game tile is, which is the
 * entire point: the coursing crosses tile boundaries because it was never
 * aligned to them. */
function bondField(W, H, lib, courseH, groutPx, groutHex, seed) {
  var f = mk(W, H);
  f.x.fillStyle = groutHex; f.x.fillRect(0, 0, W, H);
  var R = rng(seed);
  for (var cy = 0, ci = 0; cy < H + courseH; cy += courseH, ci++) {
    var x = -Math.floor(R() * courseH * 3);
    while (x < W) {
      var b = lib[Math.floor(R() * lib.length)];
      var bw = Math.max(8, Math.round(b.c.width * (courseH - groutPx) / b.c.height));
      f.x.save();
      if (R() < 0.5) { f.x.translate(x + bw, 0); f.x.scale(-1, 1); f.x.translate(-x, 0); }
      f.x.drawImage(b.c, x, cy, bw, courseH - groutPx);
      f.x.restore();
      x += bw + groutPx;
    }
  }
  return f;
}

/* ── 3b. FEATHERED QUILT — the marble field ──────────────────────────────── */
/* Marble is a stochastic vein texture, so it is synthesised the way stochastic
 * textures are: overlapping crops with soft edges.  Where two crops meet the
 * veins cross-dissolve, which is what a big marble slab actually looks like.
 * No mirror tiling — a mirrored vein reads instantly as wallpaper. */
function quiltField(W, H, lib, base, seed, scale, opt2) {
  var f = mk(W, H);
  f.x.fillStyle = base; f.x.fillRect(0, 0, W, H);
  var R = rng(seed);
  var stamp = function (b, px, py, sw, sh, flip) {
    var t = mk(sw, sh);
    t.x.save();
    if (flip) { t.x.translate(sw, 0); t.x.scale(-1, 1); }
    t.x.drawImage(b.c, 0, 0, b.c.width, b.c.height, 0, 0, sw, sh);
    t.x.restore();
    t.x.globalCompositeOperation = 'destination-in';
    var g = t.x.createRadialGradient(sw / 2, sh / 2, 0, sw / 2, sh / 2, Math.max(sw, sh) / 2);
    /* a WIDE opaque core and a short feather.  The first cut had a 0.45 core at
     * 8x coverage and every pixel was the average of ~8 crops, which turned
     * Carrara into flat grey putty (p05 #888d96 -> p95 #969aa3, a 0.02 spread
     * on a stone whose own spread is 0.42).  Veins only survive if most of the
     * field is ONE crop deep. */
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.62, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    t.x.fillStyle = g; t.x.fillRect(0, 0, sw, sh);
    f.x.drawImage(t.c, px, py);
    t.c.width = 0;
  };
  /* two passes: the big one sets the slab, the smaller one breaks the repeat.
   * Density is deliberately under 1 so total coverage lands near 2x rather
   * than 8x — see the core note above. */
  var passes = opt2 || [[1.0, 0.40], [0.70, 0.34]];
  for (var p = 0; p < passes.length; p++) {
    var sc = scale * passes[p][0], dens = passes[p][1];
    var b0 = lib[0];
    var stepX = b0.c.width * sc * 0.55, stepY = b0.c.height * sc * 0.55;
    for (var y = -stepY; y < H + stepY; y += stepY / dens) {
      for (var x = -stepX; x < W + stepX; x += stepX / dens) {
        var b = lib[Math.floor(R() * lib.length)];
        var sw = Math.round(b.c.width * sc), sh = Math.round(b.c.height * sc);
        stamp(b, Math.round(x + (R() - 0.5) * stepX), Math.round(y + (R() - 0.5) * stepY),
              sw, sh, R() < 0.5);
      }
    }
  }
  return f;
}

/* ── 3c. THE FLOOR ───────────────────────────────────────────────────────── */
/* MIRROR-tiled, deliberately: the floor is a photographic flagstone plate with
 * no wrap, and a mirrored joint on a dark, largely occluded surface is
 * invisible where a hard seam would not be.  (The walls do NOT get this
 * treatment — a mirrored brick course is exactly the wallpaper tell.) */
function floorField(img, W, H, plateW) {
  var f = mk(W, H);
  var pw = plateW, ph = Math.round(plateW * img.naturalHeight / img.naturalWidth);
  for (var y = 0, ry = 0; y < H; y += ph, ry++) {
    for (var x = 0, rx = 0; x < W; x += pw, rx++) {
      f.x.save();
      f.x.translate(x + (rx & 1 ? pw : 0), y + (ry & 1 ? ph : 0));
      f.x.scale(rx & 1 ? -1 : 1, ry & 1 ? -1 : 1);
      f.x.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight, 0, 0, pw, ph);
      f.x.restore();
    }
  }
  return f;
}

/* ── 4. THE INVERSE CAMERA ───────────────────────────────────────────────── */
/* povY is monotonic in depth but the renderer only exports it forwards, and a
 * world-space texture needs it BACKWARDS: for a screen scanline, which row of
 * the board is it looking at?  Inverted by bisection off the exported function
 * rather than by re-deriving the quadratic, because a second copy of the
 * camera is exactly the class of bug this file's HANDOFF documents twice. */
function makeInvY(V) {
  var lo0 = -3, hi0 = V.ROWS + 3;
  return function (y) {
    var lo = lo0, hi = hi0;
    for (var i = 0; i < 44; i++) { var m = (lo + hi) / 2; if (V.povY(m) < y) lo = m; else hi = m; }
    return (lo + hi) / 2;
  };
}

/* Warp a WORLD field onto the screen through the real camera, one device
 * scanline at a time.  'lift' is 0 for the ground plane and V.WALL for the
 * plane every wall's top face lives on.
 *
 * One scanline is exact: at a fixed depth the projection is affine in x
 * (povX(col,u) = POV_CX + (col - COLS/2)*TILE*povS(u)), so a single drawImage
 * with the right source strip IS the correct mapping — no trapezoid
 * approximation, no per-tile stamp, and nothing in here has ever heard of a
 * tile.  That is what makes two adjacent wall tiles two adjacent pieces of one
 * slab. */
function warpField(field, V, K, W, H, lift, S) {
  var out = mk(W, H), invY = makeInvY(V);
  var fw = field.c.width;
  for (var y = 0; y < H; y++) {
    var u0 = invY(y / K + lift), u1 = invY((y + 1) / K + lift);
    if (u1 <= 0 || u0 >= V.ROWS) continue;
    var um = (u0 + u1) / 2;
    var sy = u0 * V.TILE * S, sh = Math.max(0.35, (u1 - u0) * V.TILE * S);
    var x0 = V.povX(0, um) * K, x1 = V.povX(V.COLS, um) * K;
    out.x.drawImage(field.c, 0, sy, fw, sh, x0, y, x1 - x0, 1);
  }
  return out;
}

/* mean / percentile colour of a canvas, over opaque pixels */
function census(cv, qs) {
  var x = cv.getContext('2d', { willReadFrequently: true });
  var d = x.getImageData(0, 0, cv.width, cv.height).data;
  var n = cv.width * cv.height, R = 0, G = 0, B = 0, L = [];
  var stride = Math.max(1, Math.floor(n / 200000));
  var m = 0;
  for (var i = 0; i < n; i += stride) {
    var p = i * 4; if (d[p + 3] < 250) continue;
    R += d[p]; G += d[p + 1]; B += d[p + 2]; m++;
    L.push([d[p], d[p + 1], d[p + 2]]);
  }
  L.sort(function (a, b) { return lum(a[0], a[1], a[2]) - lum(b[0], b[1], b[2]); });
  var out = { mean: [R / m, G / m, B / m], meanHex: hex([R / m, G / m, B / m]),
              meanL: lum(R / m, G / m, B / m), n: m, p: {} };
  for (var q = 0; q < qs.length; q++) {
    var c = L[Math.min(L.length - 1, Math.floor(qs[q] * L.length))];
    out.p[qs[q]] = { rgb: c, hex: hex(c), L: lum(c[0], c[1], c[2]) };
  }
  return out;
}
`;
