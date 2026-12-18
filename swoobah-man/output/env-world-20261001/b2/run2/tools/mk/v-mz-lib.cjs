/* test zone (never shipped): zone-1 manifest shifted by DX, DY, served by interception under assets/env-world/ztest/ (files read from zone1/) */
const fs = require('fs'), path = require('path'); const L = require('./vlib.cjs');
const DX = -1400, DY = 400;
const Z1 = L.WT + '/assets/env-world/zone1/';
function shifted(extra) {
  const m = JSON.parse(fs.readFileSync(Z1 + 'manifest.json', 'utf8'));
  (function w(o) { if (Array.isArray(o)) return o.forEach(w); if (!o || typeof o !== 'object') return;
    for (const k of Object.keys(o)) { const v = o[k];
      if ((k === 'x') && typeof v === 'number') o[k] = v + DX; else if (k === 'y' && typeof v === 'number') o[k] = v + DY;
      else if (k === 'pivot' && Array.isArray(v)) o[k] = [v[0] + DX, v[1] + DY]; else if (k === 'box' && Array.isArray(v)) o[k] = [v[0] + DX, v[1] + DY, v[2] + DX, v[3] + DY];
      else if (k === 'clampX') o[k] = [v[0] + DX, v[1] + DX]; else if (k === 'spots') o[k] = v.map(s => [s[0] + DX, s[1] + DY, s[2], s[3]]);
      else w(v); } })(m);
  m.zone = 'ztest'; m.events.forEach(e => { e.id = 'EZ'; e.firstMs = 4100; }); m.vents.forEach(v => { v.id = 'VZ'; });
  /* B2 run 2 (F-OWN): a pool id belongs to ONE zone; a test zone carries its own pool ids, as a real zone does (zone 2: P04/P02/P05) */
  m.masks.forEach((k) => { if (k.kind === 'lava') k.id = k.id + '_' + m.zone; }); m.pools.forEach((p) => { p.id = p.id + '_' + m.zone; });
  if (extra) extra(m);
  return m;
}
const INDEX2 = JSON.stringify({ version: 1, zones: [{ id: 'zone1', manifest: 'zone1/manifest.json' }, { id: 'ztest', manifest: 'ztest/manifest.json' }] });
/* router factory: variant = { man (object|string|null for 404), missingFile: 'layers/S15.png' } */
function router(variant) {
  return async (u) => {
    if (u === 'assets/env-world/zones.json' && variant.index !== undefined) return variant.index === null ? { status: 404, contentType: 'text/plain', body: 'nf' } : { status: 200, contentType: 'application/json', body: variant.index };
    if (u === 'assets/env-world/zone1/manifest.json' && variant.z1man !== undefined) return variant.z1man === null ? { status: 404, contentType: 'text/plain', body: 'nf' } : { status: 200, contentType: 'application/json', body: variant.z1man };
    if (u.startsWith('assets/env-world/ztest/')) {
      const rel = u.slice('assets/env-world/ztest/'.length);
      if (rel === 'manifest.json') { if (variant.man === null) return { status: 404, contentType: 'text/plain', body: 'nf' }; return { status: 200, contentType: 'application/json', body: typeof variant.man === 'string' ? variant.man : JSON.stringify(variant.man) }; }
      if (variant.missingFile && rel === variant.missingFile) return { status: 404, contentType: 'text/plain', body: 'nf' };
      const f = Z1 + rel; if (!fs.existsSync(f)) return { status: 404, contentType: 'text/plain', body: 'nf' };
      return { status: 200, contentType: rel.endsWith('.png') ? 'image/png' : 'application/octet-stream', body: fs.readFileSync(f) };
    }
    return null;
  };
}
module.exports = { shifted, router, INDEX2, DX, DY };
