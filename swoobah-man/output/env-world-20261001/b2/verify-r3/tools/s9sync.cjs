/* done-callback throw cases. SY1 = done forced synchronous + throw in pump (hypothetical path); ASY = real async path + throw in pump. */
const L = require('./vlib.cjs'), fs = require('fs'), path = require('path');
const NEWSRC = fs.readFileSync(path.join(L.WT, 'js/envworld.js'), 'utf8'), OLDSRC = fs.readFileSync(path.join(L.ENV, 'b2/run4/source-snapshot/envworld.2ae2f520.js'), 'utf8');
const rep = (s, a, b) => { if (s.indexOf(a) < 0) throw new Error('missing ' + a); return s.replace(a, b); };
const base = (s) => rep(s, 'var LOAD_STALL_MS = 410000;', 'var LOAD_STALL_MS = 4000;');
const thr = (s) => rep(s, 'function pump() {\n      if (S.aborted || joining) return;', 'function pump() {\n      if (S.aborted || joining) return; if (S.spritesReady) { window.__thr = performance.now(); throw new Error("inject-pump"); }');
const sync = (s) => rep(s, '\n    if (todo === 0) done();\n  }', '\n    done();\n  }');
const HOOK = () => { let v; window.__cb = []; window.__con = []; const o = console.error; console.error = function () { window.__con.push([Math.round(performance.now()), Array.prototype.join.call(arguments, ' ').slice(0, 160)]); return o.apply(console, arguments); };
  Object.defineProperty(window, 'SwoobahEnvWorld', { configurable: true, get() { return v; }, set(x) { v = x; if (x && x.load) { const l = x.load; x.load = function (cb) { return l.call(this, function (ok) { window.__cb.push([Math.round(performance.now()), ok]); return cb && cb.apply(this, arguments); }); }; } } }); };
const CASES = [['SY1-sync-done-throw-in-pump b4f4499a', thr(sync(base(NEWSRC)))], ['ASY-async-throw-in-pump b4f4499a', thr(base(NEWSRC))], ['ASY-async-throw-in-pump 2ae2f520', thr(base(OLDSRC))]];
(async () => { let b; const out = [];
  try { await L.startServer(); b = await L.launch();
    for (const [n, src] of CASES) {
      const { page, errs } = await L.open(b, 'desktop', '?env=new', { engine: src }, { noEnvWait: true, onNewDoc: HOOK }); await L.sleep(1200);
      const snap = () => page.evaluate(() => { const c = window.SwoobahEnvWorld.census(); return { ready: c.ready, failed: c.failed && String(c.failed).slice(0, 120), settled: c.settled, cbs: window.__cb, thr: window.__thr && Math.round(window.__thr), con: window.__con }; });
      const r = { n, at1_2s: await snap() }; await L.sleep(6500); r.at7_7s = await snap(); r.errs = errs.slice(0, 5); out.push(r); await page.close(); console.log(JSON.stringify(r).slice(0, 1400)); fs.writeFileSync(path.join(L.VV, 's9sync.json'), JSON.stringify(out, null, 1));
    }
  } finally { if (b) await b.close(); L.stopServer(); } })().catch((e) => { console.error(e); process.exit(1); });
