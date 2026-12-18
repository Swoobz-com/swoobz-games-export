const H = require('./a4cases.cjs'); const { m2, ix, J, R2, RI, A, e404, garbage, Z1ONLY, FC, ANY2, renameId, z2 } = H;
function cases() {
  const c = [];
  c.push({ name: 'ctl-all-ok', routes: {}, expect: { z1: 'ready', z2: 'ready' }, pix: 'B' });
  c.push({ name: 'ctl-z2-404', routes: { [R2]: e404() }, expect: Z1ONLY, pix: 'N' });
  c.push({ name: 'idx-invalid-json', routes: { [RI]: J('{') }, expect: FC, pix: 'D' });
  c.push({ name: 'idx-empty-zones', routes: { [RI]: J({ zones: [] }) }, expect: FC });
  c.push({ name: 'idx-zones-object', routes: { [RI]: J({ zones: {} }) }, expect: FC });
  c.push({ name: 'idx-404', routes: { [RI]: e404() }, expect: FC });
  c.push({ name: 'idx-dup-id', routes: ix((x) => x.zones.push({ id: 'zone2', manifest: 'zone2/manifest.json' })), expect: FC });
  c.push({ name: 'idx-13-zones', routes: ix((x) => { for (let i = 0; i < 11; i++) x.zones.push({ id: 'zx' + i, manifest: 'zonex' + i + '/manifest.json' }); }), expect: FC });
  c.push({ name: 'idx-12-zones', routes: ix((x) => { for (let i = 0; i < 10; i++) x.zones.push({ id: 'zx' + i, manifest: 'zonex' + i + '/manifest.json' }); }), expect: { z1: 'ready', z2: 'ready' } });
  c.push({ name: 'idx-proto-id', routes: ix((x) => x.zones.push({ id: '__proto__', manifest: 'zone2/manifest.json' })), expect: FC });
  c.push({ name: 'idx-constructor-id', routes: ix((x) => x.zones.push({ id: 'constructor', manifest: 'zonex/manifest.json' })), expect: FC });
  c.push({ name: 'idx-manifest-number', routes: ix((x) => { x.zones[1].manifest = 5; }), expect: FC });
  c.push({ name: 'idx-traversal', routes: ix((x) => { x.zones[1].manifest = '../../serve.mjs'; }), expect: Z1ONLY, trav: 'serve.mjs', pix: 'N' });
  c.push({ name: 'idx-absolute-url', routes: ix((x) => { x.zones[1].manifest = 'https://example.invalid/m.json'; }), expect: Z1ONLY, trav: 'example.invalid', pix: 'N' });
  return c;
}
module.exports = { cases };
