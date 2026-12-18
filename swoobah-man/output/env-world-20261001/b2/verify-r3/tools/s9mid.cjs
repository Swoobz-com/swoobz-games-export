/* throw AFTER the first sprite was queued (put glow): late bitmap must be closed, no sprite registered, fail closed once, 0 page errors, 0 timers. Also a non-Error throw (string). */
const L = require('./vlib.cjs'), fs = require('fs'), path = require('path');
const NEWSRC = fs.readFileSync(path.join(L.WT, 'js/envworld.js'), 'utf8');
const rep = (s, a, b) => { if (s.indexOf(a) < 0) throw new Error('missing ' + a); return s.replace(a, b); };
const base = rep(NEWSRC, 'var LOAD_STALL_MS = 410000;', 'var LOAD_STALL_MS = 4000;');
const mid = rep(base, "g.fillStyle = gr; g.fillRect(0, 0, 128, 128); put('glow', c);", "g.fillStyle = gr; g.fillRect(0, 0, 128, 128); put('glow', c); throw new Error('inject-mid');");
const str = rep(base, 'function buildSprites(done, failed, progress) {', 'function buildSprites(done, failed, progress) { throw "plain-string";');
const HOOK = () => { let v; window.__cb = []; Object.defineProperty(window, 'SwoobahEnvWorld', { configurable: true, get() { return v; }, set(x) { v = x; if (x && x.load) { const l = x.load; x.load = function (cb) { return l.call(this, function (ok) { window.__cb.push([Math.round(performance.now()), ok]); return cb && cb.apply(this, arguments); }); }; } } });
  window.__tm = { live: new Set() }; const st = window.setTimeout, ct = window.clearTimeout; window.setTimeout = function (fn, ms) { const a = Array.prototype.slice.call(arguments, 2); if (!/envworld\.js/.test(String(new Error().stack))) return st.apply(this, [fn, ms].concat(a)); const id = st.apply(this, [function () { window.__tm.live.delete(id); return fn.apply(this, arguments); }, ms].concat(a)); window.__tm.live.add(id); return id; };
  window.clearTimeout = function (id) { window.__tm.live.delete(id); return ct.call(this, id); }; };
(async () => { let b; const out = [];
  try { await L.startServer(); b = await L.launch();
    for (const [n, src] of [['mid-throw after put(glow)', mid], ['string throw at top', str]]) {
      const { page, errs } = await L.open(b, 'desktop', '?env=new', { engine: src }, { noEnvWait: true, onNewDoc: HOOK }); await L.sleep(6500);
      const r = await page.evaluate(() => { const E = window.SwoobahEnvWorld, c = E.census(); return { failed: c.failed, ready: c.ready, cbs: window.__cb, live: window.__tm.live.size, spriteSurfaces: c.surfaces.filter((s) => /^sprite:/.test(s.id)).length, totalBytes: c.totalBytes }; });
      r.n = n; r.errs = errs.filter((e) => !/Failed to load resource/.test(e)); out.push(r); await page.close(); console.log(JSON.stringify(r));
    }
    L.writeJson('s9mid.json', out);
  } finally { if (b) await b.close(); L.stopServer(); } })().catch((e) => { console.error(e); process.exit(1); });
