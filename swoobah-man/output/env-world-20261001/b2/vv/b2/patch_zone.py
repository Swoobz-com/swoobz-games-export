"""B2 maker patch 2 (loadZone / zoneRelease / buildStatic / buildSprites): progress for the watchdog, late callbacks of a finished or dead zone are no-ops that close their bitmap, the watchdog's fail hook,
the global event cap (capEvents), late sprite bitmaps closed after an abort."""
p = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/js/envworld.js'
s = open(p, encoding='utf8').read()
R = [
("""  function loadZone(Z, plate, done) {
    var finished = false, t0z = nowMs();""",
"""  function loadZone(Z, plate, done, progress) {
    var finished = false, t0z = nowMs();
    progress = progress || function () {};"""),
("""    var guard = function (what, fn) { return function () { try { return fn.apply(null, arguments); } catch (e) { fail(what + ': ' + (e && e.message)); } }; };
    loadJSON(Z.url, guard('manifest', function (err, man) {""",
"""    /* B2: a callback that lands after the zone finished (failed, e.g. by the watchdog) is a no-op */
    var guard = function (what, fn) { return function () { if (finished) return; try { return fn.apply(null, arguments); } catch (e) { fail(what + ': ' + (e && e.message)); } }; };
    Z.wdFail = fail;      /* the load watchdog fails an unfinished zone through this (a finished zone ignores it) */
    loadJSON(Z.url, function (err, man) { progress(); onManifest(err, man); });
    var onManifest = guard('manifest', function (err, man) {"""),
("""          root.createImageBitmap(j.img).then(function (bm) { j.bm = bm; Z.bitmaps.push(bm); one(); }, function () { badUrl = badUrl || j.url; one(); });""",
"""          root.createImageBitmap(j.img).then(function (bm) { progress(); if (finished || Z.dead) { if (bm && bm.close) bm.close(); return; } j.bm = bm; Z.bitmaps.push(bm); one(); }, function () { progress(); badUrl = badUrl || j.url; one(); });      /* B2 (M1d i-4): a late bitmap of a finished zone is closed */"""),
("""        loadImage(j.url, function (e, im) {
          if (e) badUrl = badUrl || j.url; else j.img = im;""",
"""        loadImage(j.url, function (e, im) {
          progress(); if (finished) return;
          if (e) badUrl = badUrl || j.url; else j.img = im;"""),
("""      });
    }));
  }

  /* drop a zone whole: its bitmaps, its caches, its census surfaces; nothing half-registered */
  function zoneRelease(Z) {
    if (Z.cache) evictZone(Z, true);""",
"""      });
    });
  }

  /* drop a zone whole: its bitmaps, its caches, its census surfaces; nothing half-registered. A released zone is DEAD: a bitmap of it that lands later is closed (B2) */
  function zoneRelease(Z) {
    Z.dead = true; Z.wdFail = null;
    if (Z.cache) evictZone(Z, true);"""),
("""    root.createImageBitmap(uc).then(function (bm) { Z.staticUnder = { bm: bm, x: u[0], y: u[1], w: uc.width, h: uc.height }; Z.bitmaps.push(bm); then(); }, function (e) { console.error('EnvWorld: createImageBitmap failed', e); then(); });""",
"""    root.createImageBitmap(uc).then(function (bm) { if (progressOf) progressOf(); if (Z.dead) { if (bm && bm.close) bm.close(); return; } Z.staticUnder = { bm: bm, x: u[0], y: u[1], w: uc.width, h: uc.height }; Z.bitmaps.push(bm); then(); },
      function (e) { if (progressOf) progressOf(); console.error('EnvWorld: createImageBitmap failed', e); then(); });"""),
("""  function buildStatic(Z, then) {""",
"""  function buildStatic(Z, then, progressOf) {"""),
("""          try { buildStatic(Z, function () { if (finished) return; Z.ready = true; Z.loadMs = nowMs() - t0z; S.buildMs.push({ what: 'zone ' + Z.id + ' (load, pools, masks, native crops)', ms: Z.loadMs }); end(); }); }""",
"""          try { buildStatic(Z, function () { if (finished) return; Z.ready = true; Z.loadMs = nowMs() - t0z; S.buildMs.push({ what: 'zone ' + Z.id + ' (load, pools, masks, native crops)', ms: Z.loadMs }); end(); }, progress); }"""),
("""  function buildSprites(done, failed) {
    var todo = 0, fin = false, lost = null;
    var put = function (name, canvas) {
      todo++;
      if (!root.createImageBitmap) { lost = lost || 'no createImageBitmap'; return; }
      root.createImageBitmap(canvas).then(function (bm) {
        if (lost) { bm.close(); return; }""",
"""  function buildSprites(done, failed, progress) {
    var todo = 0, fin = false, lost = null;
    var put = function (name, canvas) {
      todo++;
      if (!root.createImageBitmap) { lost = lost || 'no createImageBitmap'; return; }
      root.createImageBitmap(canvas).then(function (bm) {
        if (progress) progress();
        if (lost || S.aborted) { if (bm && bm.close) bm.close(); return; }      /* B2 (M1d i-4 / second opinion INFO 6): after an abort (a sync throw in here, a timeout, another sprite) a late sprite is closed, never registered */"""),
("""  /* F7: the window after which a suppression interval can be forgotten""",
"""  /* B2 (M1d second opinion on m-1): the planner's input is bounded by the events of ALL zones. Zones are taken in index order; a zone whose events would take the total past MAX_TOTAL_EVENTS is dropped whole. */
  function capEvents(okZ) {
    var n = 0, keep = [];
    okZ.forEach(function (Z) { if (n + Z.events.length > MAX_TOTAL_EVENTS) dropReady(Z, 'its ' + Z.events.length + ' events would take the total to ' + (n + Z.events.length) + ' (max ' + MAX_TOTAL_EVENTS + ')'); else { n += Z.events.length; keep.push(Z); } });
    return keep;
  }

  /* F7: the window after which a suppression interval can be forgotten"""),
]
for a, b in R:
    assert s.count(a) == 1, (a[:80], s.count(a))
    s = s.replace(a, b)
open(p, 'w', encoding='utf8', newline='').write(s)
print('patched', len(R))
