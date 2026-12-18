/* verotty M1c (copy of M1b): own simulated window for the event planner. Zones/events are built with the module's own parseEvent + planZones (validated manifests only);
 * the verdict comes from MY scan of every planned start over 72 h, not from planAudit. */
const fs = require('fs'); const { make, WT, MD5 } = require('./vv-vm.cjs');
const BASE = JSON.parse(fs.readFileSync(WT + '/assets/env-world/zone1/manifest.json', 'utf8'));
const E1 = BASE.events[0];
const mulberry = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function zoneOf(V, idx, id, evs) { const Z = { id, idx, ready: true, failed: null, cache: null, bitmaps: [], staticUnder: null, patches: [], layers: [], layerById: {}, pools: {}, vents: [], groups: {}, flowExclude: {}, evs: [], events: [] };
  evs.forEach((e) => { e.id = e.id || 'E'; const man = { version: 1, zone: id, box: BASE.box, layers: BASE.layers.filter((l) => l.id === 'S15'), events: [e], masks: [], pools: [] }; V.validateManifest(man, id); Z.events.push(V.parseEvent(Z, e)); }); return Z; }
function scan(V, zones, hours) {
  const H = hours * 3600e3, all = []; let skipped = 0, total = 0, restBad = 0, shiftBad = 0;
  zones.forEach((Z) => Z.events.forEach((c) => { let prev = null; const n = Math.ceil((H - c.firstMs) / c.periodMs) + 2;
    for (let i = 0; i < n; i++) { total++; const s = V.plannedStart(c, i); if (s === null) { skipped++; continue; } if (s > H) break;
      const pop = V.popOf(c, i, s), run = c.maxTotal; if (Math.abs(s - V.nominalStart(c, i)) > c.shiftMax + 1e-6) shiftBad++;
      if (prev !== null && s - prev < run) restBad++; prev = s; all.push({ t: s, pop, end: s + c.sigs[i % c.sigs.length].swell + 150 + 0, c }); } }));
  all.sort((a, b) => a.t - b.t); let mSS = Infinity, mPP = Infinity, mSP = Infinity, viol = 0;
  for (let k = 0; k < all.length; k++) for (let l = k + 1; l < all.length && all[l].t - all[k].t < 14000; l++) { if (all[l].c === all[k].c) continue;
    const ss = all[l].t - all[k].t, pp = Math.abs(all[l].pop - all[k].pop), sp = Math.min(Math.abs(all[l].t - all[k].pop), Math.abs(all[k].t - all[l].pop));
    if (ss < mSS) mSS = ss; if (pp < mPP) mPP = pp; if (sp < mSP) mSP = sp; if (ss < 1000 || pp < 1000) viol++; }
  return { starts: all.length, planned: total, skipped, restBad, shiftBad, minStartGap: Math.round(mSS), minPopGap: Math.round(mPP), minStartToPop: Math.round(mSP), violations: viol };
}
module.exports = { make, BASE, E1, mulberry, zoneOf, scan, MD5, WT };
