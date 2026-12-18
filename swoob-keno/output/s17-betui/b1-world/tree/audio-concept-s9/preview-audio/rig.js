/* SWOOB KENO S8 preview: the game's Spine cannon + impact rigs, driven from a classic script (file:// safe).
 * Ported from js/cannon-rig.js (drawing math, WIRING scheduler order, clip names, 60 ms lead, pooled impact canvases) and
 * js/cannon.js (GUN_GEOMETRY, cover transform, nearest-gun rule, bastion clearance rule). Runtime + data are read-only
 * copies in vendor/ (see vendor/COPIED.txt). Nothing here reads picks, hits or outcomes: fire/impact only QUEUE clips. */
(function () {
  'use strict';
  var LEAD_MS = 60;                                   // rig.fire is called 60 ms before FIRE (WIRING)
  var MUZZLE = ['muzzle_a', 'muzzle_b'];
  var GUN_CLIPS = ['idle', 'fire', 'fire_turbo', 'fire_reduced', 'muzzle_a', 'muzzle_b'];
  var IMPACT_CLIPS = ['hit', 'splash'];
  var IMPACT_POOL = 3, IMPACT_UNITS = 100, BOUNDS_STEP_S = 1 / 240, BOUNDS_PAD = 2;
  var BLEND = ['source-over', 'lighter', 'multiply', 'screen'];
  var GEO = {                                         // js/cannon.js GUN_GEOMETRY (backdrop px of desktop-d14.png)
    backdrop: { w: 2752, h: 1536 },
    desktop: { bl: [349.4, 1121.8], br: [2402.8, 1123.1] },
    bastion: { w: 540, h: 506, mouth: [305.838, 80.315], scale: 0.30, small: 0.24, left: -0.04, offscreen: [0, 0.88] }
  };
  var DESKTOP_Q = '(min-width: 1024px) and (orientation: landscape)';
  var mqRM = matchMedia('(prefers-reduced-motion: reduce)');
  function reduced() { return window.S8 ? !!window.S8.reduced : mqRM.matches; }   // r9: live (media query OR the RUSTIG toggle)
  // r9 S8.43: P1 the phone gun shows only when its box clears the board AND the bar by >= 6 px; P2 otherwise every shot
  // starts from ONE fixed point on the left viewport edge (x = 0), y fixed per layout: below the bottom row's centre and
  // above the bar with the whole shell sprite clear of it (0.88 H when that qualifies). Geometry only, never the outcome.
  // r10: ORIGIN_X 5 px inward (orchestrator ruling), so frame 1 shows (17 + 5) / 34 = 64.7 % of the 34 px shell sprite, not the 50 % of x = 0
  var PHONE = Object.freeze({ MARGIN: 6, SHELL_HALF: 17, ORIGIN_Y: 0.88, ORIGIN_X: 5 });
  var S = null, st = null, queue = [], frame = 0, last = null, stats = {};
  function count(clip) { stats[clip] = (stats[clip] || 0) + 1; }

  function drawSkeleton(ctx, skeleton) {
    var order = skeleton.drawOrder.appliedPose;
    for (var i = 0; i < order.length; i++) {
      var slot = order[i];
      if (!slot.bone.active) continue;
      var pose = slot.appliedPose, att = pose.attachment;
      if (!(att instanceof S.RegionAttachment)) continue;
      var alpha = skeleton.color.a * pose.color.a * att.color.a;
      if (alpha <= 0) continue;
      var region = att.sequence.regions[att.sequence.resolveIndex(pose)], image = region.texture.getImage();
      var bone = slot.bone.appliedPose, off = att.getOffsets(pose);
      ctx.save();
      ctx.globalCompositeOperation = BLEND[slot.data.blendMode] || 'source-over';
      ctx.transform(bone.a, bone.c, bone.b, bone.d, bone.worldX, bone.worldY);
      ctx.translate(off[0], off[1]);
      ctx.rotate(att.rotation * Math.PI / 180);
      var k = att.width / region.originalWidth;
      ctx.scale(k * att.scaleX, k * att.scaleY);
      var w = region.width, h = region.height;
      ctx.translate(w / 2, h / 2);
      if (region.degrees === 90) { var t = w; w = h; h = t; ctx.rotate(-Math.PI / 2); }
      ctx.scale(1, -1);
      ctx.translate(-w / 2, -h / 2);
      ctx.globalAlpha = alpha;
      ctx.drawImage(image, image.width * region.u, image.height * region.v, w, h, 0, 0, w, h);
      ctx.restore();
    }
  }
  var quad = new Float32Array(8);
  function visibleBounds(sk, box) {
    sk.drawOrder.appliedPose.forEach(function (slot) {
      var pose = slot.appliedPose, att = pose.attachment;
      if (!(att instanceof S.RegionAttachment) || sk.color.a * pose.color.a * att.color.a <= 0) return;
      att.computeWorldVertices(slot, att.getOffsets(pose), quad, 0, 2);
      for (var i = 0; i < 8; i += 2) {
        box.minX = Math.min(box.minX, quad[i]); box.maxX = Math.max(box.maxX, quad[i]);
        box.minY = Math.min(box.minY, quad[i + 1]); box.maxY = Math.max(box.maxY, quad[i + 1]);
      }
    });
    return box;
  }
  function make(data) {
    var sk = new S.Skeleton(data), sd = new S.AnimationStateData(data);
    sd.defaultMix = 0;
    var state = new S.AnimationState(sd);
    sk.setupPose(); sk.updateWorldTransform(S.Physics.update);
    return { skeleton: sk, state: state, n: 0 };
  }
  function clipBounds(data, clips) {
    var r = make(data), box = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
    visibleBounds(r.skeleton, box);
    clips.forEach(function (clip) {
      var anim = data.findAnimation(clip);
      if (!anim) return;
      for (var t = 0; t <= anim.duration + BOUNDS_STEP_S; t += BOUNDS_STEP_S * 4) {
        r.state.clearTracks(); r.skeleton.setupPose();
        r.state.setAnimation(0, anim, false).trackTime = Math.min(t, anim.duration);
        r.state.apply(r.skeleton); r.skeleton.updateWorldTransform(S.Physics.update);
        visibleBounds(r.skeleton, box);
      }
    });
    return { minX: box.minX - BOUNDS_PAD, minY: box.minY - BOUNDS_PAD, maxX: box.maxX + BOUNDS_PAD, maxY: box.maxY + BOUNDS_PAD };
  }
  function surface(cls) { var c = document.createElement('canvas'); c.className = cls; c.setAttribute('aria-hidden', 'true'); return { canvas: c, ctx: c.getContext('2d') }; }
  function fit(sf, left, top, width, height) {
    var dpr = devicePixelRatio || 1, bw = Math.max(1, Math.ceil(width * dpr)), bh = Math.max(1, Math.ceil(height * dpr));
    if (sf.canvas.width !== bw) sf.canvas.width = bw;
    if (sf.canvas.height !== bh) sf.canvas.height = bh;
    sf.canvas.style.left = left + 'px'; sf.canvas.style.top = top + 'px';
    sf.canvas.style.width = bw / dpr + 'px'; sf.canvas.style.height = bh / dpr + 'px';
    sf.base = [dpr, 0, 0, dpr, -left * dpr, -top * dpr];
  }

  // ---- layout: desktop = both d14 guns under the live cover transform; phone = the bastion, clear of board + bar ----
  function layout() {
    var W = document.documentElement.clientWidth, H = document.documentElement.clientHeight;
    if (matchMedia(DESKTOP_Q).matches) {
      var s = Math.max(W / GEO.backdrop.w, H / GEO.backdrop.h), bx = (W - GEO.backdrop.w * s) / 2, by = (H - GEO.backdrop.h * s) / 2;
      var guns = {};
      ['bl', 'br'].forEach(function (g) { var m = GEO.desktop[g]; guns[g] = { x: bx + s * m[0], y: by + s * m[1] }; });
      var on = Object.keys(guns).filter(function (g) { var p = guns[g]; return p.x >= 0 && p.x <= W && p.y >= 0 && p.y <= H; });
      if (on.length) return { mode: 'desktop', W: W, H: H, s: s, bx: bx, by: by, guns: guns, avail: on };
    }
    var b = GEO.bastion, bar = document.querySelector('.bar'), board = document.querySelector('.board'), M = PHONE.MARGIN;
    var barTop = bar ? bar.getBoundingClientRect().top : H, bottom = barTop - M, left = b.left * W;   // P1: the gun box sits >= 6 px above the bar
    var br = board ? board.getBoundingClientRect() : null;
    var box = function (k) { return { l: left, t: bottom - b.h * k, r: left + b.w * k, b: bottom }; };
    var clear = function (k) { var x = box(k); return !br || x.r + M <= br.left || x.t >= br.bottom + M || x.b + M <= br.top; };
    var k = clear(b.scale) ? b.scale : b.small, hidden = !clear(b.small);
    var top = box(k).t, origin = null;
    if (hidden) origin = leftOrigin(W, H, barTop, board);
    var mouth = hidden ? { x: origin.x, y: origin.y } : { x: left + k * b.mouth[0], y: top + k * b.mouth[1] };
    return { mode: 'phone', W: W, H: H, k: k, left: left, top: top, hidden: hidden, origin: origin, guns: { phone: mouth }, avail: ['phone'] };
  }
  function leftOrigin(W, H, barTop, board) {
    var cs = board ? board.children : [], lastCell = cs.length ? cs[cs.length - 1].getBoundingClientRect() : null;
    var rowCentre = lastCell ? lastCell.top + lastCell.height / 2 : H * 0.8, yMax = barTop - PHONE.SHELL_HALF, y0 = PHONE.ORIGIN_Y * H, y, rule;
    if (y0 > rowCentre && y0 <= yMax) { y = y0; rule = '0.88H'; }
    else { y = rowCentre < yMax ? (rowCentre + yMax) / 2 : yMax; rule = 'between bottom-row centre and bar'; }
    var x = window.__s8ProbeOriginX != null ? window.__s8ProbeOriginX : PHONE.ORIGIN_X;   // PROBE-ONLY: strip before integration. __s8ProbeOriginX (V63 must-fail control)
    return { x: x, y: Math.round(y * 10) / 10, rule: rule, rowCentre: rowCentre, barTop: barTop, ok: rowCentre < y && y <= yMax };
  }
  function place() {
    var L = st.layout = layout(), sf = st.gun, box = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
    st.live = [];
    if (L.mode === 'desktop') {
      ['bl', 'br'].forEach(function (g) {
        var r = st.guns[g], b = st.bounds[g];
        r.skeleton.x = L.bx; r.skeleton.y = L.by; r.skeleton.scaleX = L.s; r.skeleton.scaleY = -L.s;
        box.minX = Math.min(box.minX, L.bx + L.s * b.minX); box.maxX = Math.max(box.maxX, L.bx + L.s * b.maxX);
        box.minY = Math.min(box.minY, L.by - L.s * b.maxY); box.maxY = Math.max(box.maxY, L.by - L.s * b.minY);
        st.live.push(r);
      });
    } else {
      var r = st.guns.phone, b = st.bounds.phone;
      r.skeleton.x = L.left; r.skeleton.y = L.top; r.skeleton.scaleX = L.k; r.skeleton.scaleY = -L.k;
      box = { minX: L.left + L.k * b.minX, maxX: L.left + L.k * b.maxX, minY: L.top - L.k * b.maxY, maxY: L.top - L.k * b.minY };
      if (!L.hidden) st.live.push(r);
    }
    var l = Math.max(0, Math.floor(box.minX)), t = Math.max(0, Math.floor(box.minY));
    fit(sf, l, t, Math.max(1, Math.min(L.W, Math.ceil(box.maxX)) - l), Math.max(1, Math.min(L.H, Math.ceil(box.maxY)) - t));
    sf.canvas.hidden = !st.live.length;
    st.live.forEach(function (x) { x.state.apply(x.skeleton); x.skeleton.updateWorldTransform(S.Physics.update); });
    drawGuns();
  }
  function drawGuns() {
    var sf = st.gun, ctx = sf.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, sf.canvas.width, sf.canvas.height);
    ctx.setTransform.apply(ctx, sf.base);
    st.live.forEach(function (r) { drawSkeleton(ctx, r.skeleton); });
  }

  // ---- impacts: pooled canvases lent to the struck tile (z 4: above the occupant, under numeral + badge) ----
  function takeImpact(cell) {
    var slot = st.impacts.filter(function (x) { return !x.busy; })[0] || st.impacts.reduce(function (a, b) { return a.since <= b.since ? a : b; });
    release(slot);
    var scale = cell.offsetWidth / IMPACT_UNITS, b = st.bounds.impact;
    var left = Math.floor(scale * b.minX), top = Math.floor(-scale * b.maxY);
    fit(slot.sf, left, top, Math.ceil(scale * b.maxX) - left, Math.ceil(-scale * b.minY) - top);
    slot.sf.canvas.style.left = 'calc(50% + ' + left + 'px)';
    slot.sf.canvas.style.top = 'calc(50% + ' + top + 'px)';
    var r = slot.r; r.skeleton.x = 0; r.skeleton.y = 0; r.skeleton.scaleX = scale; r.skeleton.scaleY = -scale;
    cell.appendChild(slot.sf.canvas);
    slot.busy = true; slot.since = performance.now();
    return slot;
  }
  function release(slot) {
    var sf = slot.sf; sf.ctx.setTransform(1, 0, 0, 1, 0, 0); sf.ctx.clearRect(0, 0, sf.canvas.width, sf.canvas.height);
    sf.canvas.remove(); slot.r.state.clearTracks(); slot.r.skeleton.setupPose(); slot.busy = false;
    for (var i = queue.length - 1; i >= 0; i--) if (queue[i].r === slot.r) queue.splice(i, 1);
  }

  // ---- the tick (WIRING order: update(dt) -> start due clips at trackTime = now - S -> apply -> draw) ----
  function busy(r) { return r.state.tracks.some(function (e) { return e && !e.isComplete(); }); }
  function ensure() { if (!frame) frame = requestAnimationFrame(tick); }
  function tick(now) {
    frame = 0;
    var rate = window.S8 ? window.S8.rate() : 1;
    var dt = last === null ? 0 : Math.max(0, (now - last) / 1000) * rate;
    last = now;
    var live = st.live.slice();
    st.impacts.forEach(function (x) { if (x.busy) live.push(x.r); });
    live.forEach(function (r) { r.state.update(dt); });
    for (var i = queue.length - 1; i >= 0; i--) {
      var q = queue[i];
      if (q.S <= now) {
        var e = q.r.state.setAnimation(q.track, q.clip, false);
        e.trackTime = Math.max(0, (now - q.S) / 1000) * rate;
        queue.splice(i, 1);
      }
    }
    live.forEach(function (r) { r.state.apply(r.skeleton); r.skeleton.updateWorldTransform(S.Physics.update); });
    drawGuns();
    st.impacts.forEach(function (x) {
      if (!x.busy) return;
      var c = x.sf.ctx; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, x.sf.canvas.width, x.sf.canvas.height);
      c.setTransform.apply(c, x.sf.base); drawSkeleton(c, x.r.skeleton);
      if (!busy(x.r) && !queue.some(function (q) { return q.r === x.r; })) release(x);
    });
    if (queue.length || live.some(busy)) ensure(); else last = null;
  }

  // ---- public ----
  var api = {
    ready: false,
    leadMs: LEAD_MS,
    gunFor: function (cell) {                            // nearest available gun mouth to the cell's layout centre
      var L = st ? st.layout : layout(), r = cell.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      return L.avail.slice().sort(function (a, b) { return Math.hypot(cx - L.guns[a].x, cy - L.guns[a].y) - Math.hypot(cx - L.guns[b].x, cy - L.guns[b].y) || a.localeCompare(b); })[0];
    },
    fire: function (gun, fireAt) {
      if (!st) return;
      var r = st.guns[gun]; if (st.live.indexOf(r) < 0) return;
      if (reduced()) return;                           // r9 S8.42: the cannon is fully static under reduced motion (no fire, no muzzle)
      queue.push({ r: r, track: 0, clip: 'fire', S: fireAt - LEAD_MS / (window.S8 ? window.S8.rate() : 1) }); count('fire');
      var k = r.n++ % 2;
      queue.push({ r: r, track: 1 + k, clip: MUZZLE[k], S: fireAt }); count(MUZZLE[k]);
      ensure();
    },
    mouth: function (gun) {                             // live mouth bone (viewport px), else the rest mouth
      var L = st ? st.layout : layout();
      if (st) { var r = st.guns[gun]; if (st.live.indexOf(r) >= 0) { var b = r.skeleton.findBone('mouth').appliedPose; return { x: b.worldX, y: b.worldY }; } }
      return L.guns[gun];
    },
    impact: function (cell, variant) {
      if (!st || reduced()) return;                     // r9 S8.42: no impact rig (HIT / SPLASH) under reduced motion
      count(variant === 'HIT' ? 'hit' : 'splash');
      var slot = takeImpact(cell);
      queue.push({ r: slot.r, track: 0, clip: variant === 'HIT' ? 'hit' : 'splash', S: performance.now() });
      ensure();
    },
    relayout: function () { if (st) place(); },
    origin: function () { var L = st ? st.layout : layout(); return L.mode === 'phone' ? { mode: 'phone', hidden: L.hidden, origin: L.origin, mouth: L.guns.phone } : { mode: 'desktop' }; },
    stats: function () { var o = {}; for (var k in stats) o[k] = stats[k]; return o; }, resetStats: function () { stats = {}; },
    busy: function () { return !!st && (queue.length > 0 || st.live.some(busy) || st.impacts.some(function (x) { return x.busy; })); }
  };
  window.S8rig = api;

  function load() {
    S = window.spine;
    var data = window.SWOOB_KENO_RIG_DATA;
    if (!S || !S.Skeleton || !data) { console.warn('S8 preview: spine runtime or rig data missing, shells fly without guns'); return; }
    var img = new Image();
    img.src = '../' + data.texture;
    // decode the atlas ONCE, off the main thread, and keep the bitmap: on phone the gun is hidden, so the first impact
    // would otherwise pay a synchronous 2048 x 1024 decode (traced: 67 ms at 4x CPU)
    img.decode().then(function () { return window.createImageBitmap ? createImageBitmap(img) : img; }).then(function (bmp) {
      var atlas = new S.TextureAtlas(data.atlas);
      atlas.pages.forEach(function (p) { p.setTexture(new S.CanvasTexture(bmp)); });
      var json = new S.SkeletonJson(new S.AtlasAttachmentLoader(atlas)), sd = {};
      ['cannon_bl', 'cannon_br', 'cannon_phone', 'impact'].forEach(function (n) { sd[n] = json.readSkeletonData(data.skeletons[n]); });
      var gd = { bl: sd.cannon_bl, br: sd.cannon_br, phone: sd.cannon_phone }, bounds = { impact: clipBounds(sd.impact, IMPACT_CLIPS) }, guns = {};
      Object.keys(gd).forEach(function (g) { bounds[g] = clipBounds(gd[g], GUN_CLIPS); guns[g] = make(gd[g]); });
      var impacts = [];
      for (var i = 0; i < IMPACT_POOL; i++) impacts.push({ r: make(sd.impact), sf: surface('rig-impact'), busy: false, since: 0 });
      st = { guns: guns, bounds: bounds, impacts: impacts, gun: surface('rig-gun'), live: [], layout: null };
      document.body.insertBefore(st.gun.canvas, document.querySelector('.stage'));
      place();
      var rf = 0;
      addEventListener('resize', function () { cancelAnimationFrame(rf); rf = requestAnimationFrame(place); });
      api.ready = true;
    }).catch(function (e) { console.warn('S8 preview: rig load failed', e); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', load); else load();
})();
