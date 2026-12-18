/* helpers: n-zone configs from the shipped zone-1 manifest (shifted copies, never shipped) and in-memory source patches */
const { MAN1 } = require('./vv-m1d-env.cjs');
function shifted(mut, dx, dy, id) {
  const m = JSON.parse(JSON.stringify(MAN1)); m.zone = id;
  m.box = [m.box[0] + dx, m.box[1] + dy, m.box[2] + dx, m.box[3] + dy];
  const xy = (o) => { o.x += dx; o.y += dy; };
  m.cleanPatches.forEach(xy); m.masks.forEach((k) => { xy(k); (k.flowExclude || []).forEach(xy); });
  m.layers.forEach((l) => { xy(l); if (l.pivot) { l.pivot[0] += dx; l.pivot[1] += dy; } if (l.ring) xy(l.ring); });
  m.vents.forEach((v) => { xy(v); if (v.clampX) v.clampX = [v.clampX[0] + dx, v.clampX[1] + dx]; });
  m.events.forEach((e) => { xy(e); if (e.flash) e.flash.spots.forEach((s) => { s[0] += dx; s[1] += dy; }); });
  m.pools.forEach((p) => (p.bubbles || []).forEach(xy));
  /* B2 run 2 (F-OWN): a pool id belongs to ONE zone; a test zone carries its own pool ids, as a real zone does (zone 2: P04/P02/P05) */
  m.masks.forEach((k) => { if (k.kind === 'lava') k.id = k.id + '_' + m.zone; }); m.pools.forEach((p) => { p.id = p.id + '_' + m.zone; });
  if (mut) mut(m); return m;
}
const SH = { zone1: [0, 0], ztest: [-1450, 450], ztest3: [-700, 0] };
function zonesN(n, mutById) { const ids = ['zone1', 'ztest', 'ztest3'].slice(0, n); return ids.map((id) => ({ id, man: id === 'zone1' ? (mutById && mutById.zone1 ? (() => { const m = JSON.parse(JSON.stringify(MAN1)); mutById.zone1(m); return m; })() : MAN1) : shifted(mutById && mutById[id], SH[id][0], SH[id][1], id) })); }
const P = (re, ins) => (s) => s.replace(re, (m) => m + ins);
const entry = (name) => P(new RegExp('function ' + name + '[(]([^)]*)[)] [{]'), ' root.__where=' + JSON.stringify(name) + '; ' + (/^(buildStatic|assembleZone|zoneTransientCheck|validateManifest)$/.test(name) ? 'root.__wz = (arguments[0] && arguments[0].id) || (typeof arguments[1] === "string" ? arguments[1] : root.__wz);' : '') + ' if (root.__fault && root.__fault(' + JSON.stringify(name) + ', arguments)) throw new Error("vv fault in ' + name + '");');
const goHook = P(new RegExp("var go = guard[(]'assembly', function [(][)] [{]"), ' if (root.__fault && root.__fault("go", [Z])) throw new Error("vv fault in the waiter go");');
const goHook7c = P(new RegExp('var go = function [(][)] [{]'), ' if (root.__fault && root.__fault("go", [Z])) throw new Error("vv fault in the waiter go");');
const compose = (...fs) => (s) => fs.reduce((a, f) => f(a), s);
const ALLHOOKS = compose(goHook, goHook7c, entry('buildStatic'), entry('buildSprites'), entry('assembleZone'), entry('planAudit'), entry('planZones'), entry('deriveTransientWindow'), entry('zoneTransientCheck'), entry('frameUrl'), entry('dirOf'), entry('validateManifest'), entry('buildPools'));
module.exports = { shifted, zonesN, P, entry, compose, ALLHOOKS };
