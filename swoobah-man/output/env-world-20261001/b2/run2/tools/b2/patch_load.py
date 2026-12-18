"""B2 maker patch 1 (load path): loader double callback, guarded index callback, abort (needPaint, zone ready, host cb), MAX_ZONES, watchdog."""
p = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/js/envworld.js'
s = open(p, encoding='utf8').read()
R = [
("""      if (x.status !== 200) { cb({ status: x.status }); return; }
      try { cb(null, JSON.parse(x.responseText)); } catch (e) { cb(e); }""",
"""      if (x.status !== 200) { cb({ status: x.status }); return; }
      var v; try { v = JSON.parse(x.responseText); } catch (e) { cb(e); return; }
      cb(null, v);      /* B2 (M1d i-2): parse first, call once; a throw in cb is the caller's (both callers guard their own body) */"""),
("""  function load(cb) {
    S.loadStartMs = nowMs();
    var plate = { img: null, err: null, done: false, waiters: [] };
    var abort = function (what) {
      if (S.aborted || S.ready) return;
      S.aborted = true; S.failed = what; console.error('EnvWorld: could not load ' + what + '; staying on the old board');
      S.zones.forEach(function (Z) { try { zoneRelease(Z); } catch (e) { /* a half-built zone: what could be freed is freed */ } }); if (cb) cb(false);
    };
    lanternGuard();""",
"""  function load(cb) {
    S.loadStartMs = nowMs();
    var plate = { img: null, err: null, done: false, waiters: [] }, stage = 'zones.json', settling = false;
    var tell = function (ok) { if (!cb) return; try { cb(ok); } catch (e) { console.error('EnvWorld: the host load callback threw', e); } };      /* B2 (M1d i-3): a host callback that throws is said, never left uncaught */
    var abort = function (what) {
      if (S.aborted || S.ready) return;
      S.aborted = true; S.failed = what; console.error('EnvWorld: could not load ' + what + '; staying on the old board');
      S.zones.forEach(function (Z) { Z.ready = false; try { zoneRelease(Z); } catch (e) { console.error('EnvWorld: releasing zone ' + Z.id + ' after the abort threw', e); } });      /* B2 (M1d i-1, i-3): no zone stays 'ready' in the census */
      wdStop(); needPaint();      /* B2 (M1d i-6): the host repaints once now, so the old board on screen is a fresh paint and not the one from before the abort */
      tell(false);
    };
    /* B2 (M1d m-2): THE LOAD WATCHDOG. One timer; progress() is called by every load callback that settles (JSON, image, bitmap, plate, sprite). When nothing has progressed for LOAD_STALL_MS:
     * before the index is in, or while the global steps run, the load fails closed (abort); otherwise every zone that has not finished fails (its own fail(): the zone is dropped, the others go on)
     * and the load settles with the zones that did finish. Anything that lands after that is a no-op: a finished zone ignores its callbacks, and settle / the sprite callback return on S.aborted. */
    var wdLast = nowMs(), wdTimer = null, hasTimer = typeof root.setTimeout === 'function';
    var progress = function () { wdLast = nowMs(); };
    function wdStop() { if (wdTimer !== null && typeof root.clearTimeout === 'function') root.clearTimeout(wdTimer); wdTimer = null; }
    function wdArm(ms) { if (hasTimer && !S.ready && !S.aborted) wdTimer = root.setTimeout(wdTick, Math.max(1, ms)); }
    function wdTick() {
      wdTimer = null;
      if (S.ready || S.aborted) return;
      var idle = nowMs() - wdLast;
      if (idle < LOAD_STALL_MS) { wdArm(LOAD_STALL_MS - idle); return; }
      var what = 'load timed out (nothing settled for ' + Math.round(idle) + ' ms, stage: ' + stage + ')';
      if (stage === 'zones.json' || settling) { abort(what); return; }
      progress();
      S.zones.forEach(function (Z) { if (Z.wdFail) { try { Z.wdFail(what); } catch (e) { console.error('EnvWorld: zone ' + Z.id + ' could not be failed by the watchdog', e); } } });
      wdArm(LOAD_STALL_MS);      /* the zones' done() may start the global steps; they get their own full window */
    }
    wdArm(LOAD_STALL_MS);
    lanternGuard();"""),
("""    loadImage(B.PLATE_SRC, function (e, im) {
      plate.done = true; if (e) plate.err = e; else plate.img = im;""",
"""    loadImage(B.PLATE_SRC, function (e, im) {
      progress();
      plate.done = true; if (e) plate.err = e; else plate.img = im;"""),
("""    loadJSON(INDEX_URL, function (err, idx) {
      if (err) { abort('zones.json (' + httpWhat(err) + ')'); return; }
      if (!idx || !Array.isArray(idx.zones) || !idx.zones.length) { abort('zones.json (no zones)'); return; }""",
"""    loadJSON(INDEX_URL, function (err, idx) {
      progress();
      try { indexed(err, idx); } catch (e) { abort('zones.json (' + (e && e.message) + ')'); }      /* B2 (M1d second opinion INFO 1): a throw in the index callback ends in ONE abort, never uncaught */
    });
    function indexed(err, idx) {
      if (S.aborted) return;
      if (err) { abort('zones.json (' + httpWhat(err) + ')'); return; }
      if (!idx || !Array.isArray(idx.zones) || !idx.zones.length) { abort('zones.json (no zones)'); return; }
      if (idx.zones.length > MAX_ZONES) { abort('zones.json (' + idx.zones.length + ' zones, max ' + MAX_ZONES + ')'); return; }      /* B2 (M1d m-1) */"""),
("""      var left = S.zones.length;
      S.zones.forEach(function (Z) { loadZone(Z, plate, function () { if (--left === 0) settle(); }); });
    });""",
"""      var left = S.zones.length;
      stage = 'zones';
      S.zones.forEach(function (Z) { loadZone(Z, plate, function () { if (--left === 0) settle(); }, progress); });
    }"""),
("""    function settle() {
      if (S.aborted) return;
      try { settleSteps(); } catch (e) { abort('the global load steps (' + (e && e.message) + ')'); }
    }""",
"""    function settle() {
      if (S.aborted || settling) return;
      settling = true; stage = 'global steps'; progress();
      try { settleSteps(); } catch (e) { abort('the global load steps (' + (e && e.message) + ')'); }
    }"""),
("""      okZ = deriveTransientWindow(okZ);
      okZ = planZones(okZ);""",
"""      okZ = deriveTransientWindow(okZ);
      okZ = capEvents(okZ);
      okZ = planZones(okZ);"""),
("""      buildSprites(function () {
        if (S.aborted) return;
        S.spritesReady = true; S.ready = true; S.loadMs = nowMs() - S.loadStartMs;
        if (S.zones.length > okZ.length) S.notes.push('zones not loaded: ' + S.zones.filter(function (Z) { return !Z.ready; }).map(function (Z) { return Z.id; }).join(', '));
        if (cb) cb(true);
      }, function (what) { abort('sprites (' + what + ')'); });""",
"""      buildSprites(function () {
        if (S.aborted) return;
        S.spritesReady = true; S.ready = true; S.loadMs = nowMs() - S.loadStartMs; wdStop();
        if (S.zones.length > okZ.length) S.notes.push('zones not loaded: ' + S.zones.filter(function (Z) { return !Z.ready; }).map(function (Z) { return Z.id; }).join(', '));
        tell(true);
      }, function (what) { abort('sprites (' + what + ')'); }, progress);"""),
]
for a, b in R:
    assert s.count(a) == 1, (a[:70], s.count(a))
    s = s.replace(a, b)
open(p, 'w', encoding='utf8', newline='').write(s)
print('patched', len(R))
