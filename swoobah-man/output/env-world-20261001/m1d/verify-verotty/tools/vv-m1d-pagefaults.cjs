/* verotty M1d line 1 in REAL pages (port 5482, own server child): the load steps fault-injected through an in-memory patched copy of the shipped engine
 * (md5 asserted) served by interception, plus createImageBitmap / getContext wrappers installed before any script. 1 / 2 / 3 zones.
 * Per case: ready/failed/zones, callback count (load() wrapped), mode, pageerrors, non-finite canvas args, ROI pixels vs the healthy baseline.
 * ENV VVENGINE (path) + VVTAG: serve another engine (the v7c must-fail control); VVMD5 is its md5. */
const H = require('./vv-page.cjs'); const fs = require('fs'); const crypto = require('crypto');
const SRCP = process.env.VVENGINE || (H.WT + '/js/envworld.js'); const SRC = fs.readFileSync(SRCP, 'utf8'); const MD5 = crypto.createHash('md5').update(SRC).digest('hex');
if (MD5 !== (process.env.VVMD5 || 'bec92b17259922372bfab3151071be05')) throw new Error('md5 ' + MD5);
const TAG = process.env.VVTAG || 'v7d';
const ROI = { zone1: [1790, 56, 650, 894], ztest: [1790 + H.DX, 56 + H.DY, 650, 894], ztest3: [1790 - 700, 56, 650, 894] };
const INDEX3 = JSON.stringify({ version: 1, zones: [{ id: 'zone1', manifest: 'zone1/manifest.json' }, { id: 'ztest', manifest: 'ztest/manifest.json' }, { id: 'ztest3', manifest: 'ztest3/manifest.json' }] });
const m3 = (() => { const m = H.shifted(null, -700, 0); m.zone = 'ztest3'; return JSON.stringify(m); })();
const router3 = async (u) => { if (u.indexOf('assets/env-world/ztest3/') !== 0) return null; const rel = u.slice('assets/env-world/ztest3/'.length);
  if (rel === 'manifest.json') return { status: 200, contentType: 'application/json', body: m3 }; if (!fs.existsSync(H.ZDIR + rel)) return { status: 404, body: 'no' }; return { status: 200, contentType: 'image/png', body: fs.readFileSync(H.ZDIR + rel) }; };
const P = (re, ins) => (s) => s.replace(re, (m) => m + ins);
const entry = (name) => P(new RegExp('function ' + name + '[(]([^)]*)[)] [{]'), ' window.__where=' + JSON.stringify(name) + '; ' + (/^(buildStatic|assembleZone|zoneTransientCheck|validateManifest)$/.test(name) ? 'window.__wz = (arguments[0] && arguments[0].id) || (typeof arguments[1] === "string" ? arguments[1] : window.__wz);' : '') + ' if (window.__fault && window.__fault(' + JSON.stringify(name) + ', arguments)) throw new Error("vv fault in ' + name + '");');
const goHook = P(new RegExp("var go = guard[(]'assembly', function [(][)] [{]"), ' if (window.__fault && window.__fault("go", [Z])) throw new Error("vv fault in the waiter go");');
const goHook7c = P(new RegExp('var go = function [(][)] [{]'), ' if (window.__fault && window.__fault("go", [Z])) throw new Error("vv fault in the waiter go");');
const plateDelay = P(new RegExp('function loadImage[(]url, cb[)] [{]'), ' if (url === B.PLATE_SRC && window.__plateDelay) { var d__ = window.__plateDelay, c0__ = cb; cb = function (e, im) { setTimeout(function () { c0__(e, im); }, d__); }; }');
const waitQ = (s) => s.replace('plate.waiters.push(', '(window.__waitersQueued = (window.__waitersQueued || 0) + 1, plate.waiters).push(');
const ENGINE0 = [goHook, goHook7c, plateDelay, waitQ].concat(['buildStatic', 'buildSprites', 'assembleZone', 'planAudit', 'planZones', 'lanternGuard'].map(entry)).reduce((a, f) => f(a), SRC);
const ENGINE = ENGINE0;
if (ENGINE === SRC) throw new Error('hooks did not apply');
/* in-page setup: window.__fault from a source string; wrap createImageBitmap / getContext by case; count load() callbacks; keep the lantern hook */
const setup = (faultSrc, extra) => '(' + function (faultSrc, extra) {
  window.__cbs = []; window.__where = ''; window.__wz = '';
  window.__fault = new Function('name', 'a', faultSrc);
  const cib = window.createImageBitmap;
  if (extra && extra.cib) { const mode = new Function('n', 's', 'W', extra.cib); let n = 0; window.createImageBitmap = function (s) { n++; const m = mode(n, s, window); if (m === 'throw') throw new Error('vv cib throw'); if (m === 'reject') return Promise.reject(new Error('vv cib reject')); if (m === 'never') return new Promise(function () {}); if (m === 'missing') throw new TypeError('createImageBitmap is not a function'); return cib.call(window, s); }; }
  if (extra && extra.noCib) window.createImageBitmap = undefined;
  if (extra && extra.ctxNull) { const f = new Function('c', 'W', extra.ctxNull); [window.OffscreenCanvas, window.HTMLCanvasElement].forEach(function (K) { if (!K) return; const g = K.prototype.getContext; K.prototype.getContext = function () { if (f(this, window)) return null; return g.apply(this, arguments); }; }); }
  let E = null; Object.defineProperty(window, 'SwoobahEnvWorld', { configurable: true, get: function () { return E; }, set: function (v) { E = v; if (v && v.load) { const l = v.load; v.load = function (cb) { return l.call(v, function (ok) { window.__cbs.push(ok); if (cb) return cb(ok); }); }; } } });
} + ')(' + JSON.stringify(faultSrc) + ',' + JSON.stringify(extra || null) + ')';
module.exports = { H, fs, MD5, TAG, ROI, INDEX3, router3, ENGINE, setup, SRC };
