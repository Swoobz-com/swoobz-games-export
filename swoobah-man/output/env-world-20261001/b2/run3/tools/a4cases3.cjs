const H = require('./a4cases.cjs'); const { m2, ix, J, R2, RI, A, e404, garbage, Z1ONLY, FC, ANY2, renameId, z2 } = H;
function cases3() {
  const c = [], fx = (m) => m.masks[1].flowExclude[0];
  c.push({ name: 'man-invalid-json', routes: { [R2]: J('{"box":') }, expect: Z1ONLY, pix: 'N' });
  c.push({ name: 'man-array', routes: { [R2]: J('[]') }, expect: Z1ONLY });
  c.push({ name: 'man-null', routes: { [R2]: J('null') }, expect: Z1ONLY });
  c.push({ name: 'man-no-box', routes: m2((m) => { delete m.box; }), expect: Z1ONLY });
  c.push({ name: 'man-box-inverted', routes: m2((m) => { m.box = [900, 400, 800, 10]; }), expect: Z1ONLY });
  c.push({ name: 'man-box-string', routes: m2((m) => { m.box = ['a', 0, 5, 5]; }), expect: Z1ONLY });
  c.push({ name: 'man-zone-mismatch', routes: m2((m) => { m.zone = 'zone9'; }), expect: Z1ONLY });
  c.push({ name: 'man-version-2', routes: m2((m) => { m.version = 2; }), expect: Z1ONLY });
  c.push({ name: 'man-poly-2pts', routes: m2((m) => { fx(m).poly = [[1, 1], [2, 2]]; }), expect: Z1ONLY });
  c.push({ name: 'man-poly-and-file', routes: m2((m) => { fx(m).file = 'layers/S01.png'; }), expect: Z1ONLY });
  c.push({ name: 'man-poly-33pts', routes: m2((m) => { const p = []; for (let i = 0; i < 33; i++) p.push([1346 + i, 294 + (i % 2)]); fx(m).poly = p; }), expect: Z1ONLY });
  c.push({ name: 'man-poly-pt-string', routes: m2((m) => { fx(m).poly[0] = ['x', 1]; }), expect: Z1ONLY });
  c.push({ name: 'man-poly-pt-huge', routes: m2((m) => { fx(m).poly[0] = [1e12, 1]; }), expect: Z1ONLY });
  c.push({ name: 'man-poly-dilate-huge', routes: m2((m) => { fx(m).dilate = 1e9; }), expect: Z1ONLY });
  c.push({ name: 'man-ringbox-big', routes: m2((m) => { m.layers[0].ringBox = [0, 0, 99, 99]; }), expect: Z1ONLY });
  c.push({ name: 'man-ringbox-neg', routes: m2((m) => { m.layers[0].ringBox = [-1, 0, 20, 20]; }), expect: Z1ONLY });
  c.push({ name: 'man-ringbox-on-stem', routes: m2((m) => { m.layers[0].kind = 'stem'; }), expect: Z1ONLY });
  c.push({ name: 'man-layers-121', routes: m2((m) => { for (let i = 0; i < 120; i++) m.layers.push(Object.assign({}, m.layers[0], { id: 'X' + i })); }), expect: Z1ONLY });
  c.push({ name: 'man-pool-owned-P03', routes: m2((m) => renameId(m, 'P05', 'P03')), expect: Z1ONLY, pix: 'N' });
  c.push({ name: 'man-pool-owned-P10', routes: m2((m) => renameId(m, 'P02', 'P10')), expect: Z1ONLY });
  c.push({ name: 'man-traversal-layer', routes: m2((m) => { m.layers[0].file = '../../../serve.mjs'; }), expect: Z1ONLY, trav: 'serve.mjs', pix: 'N' });
  c.push({ name: 'man-traversal-mask', routes: m2((m) => { m.masks[0].file = '../../../js/lavatiles.js'; }), expect: Z1ONLY, trav: 'lavatiles.js', pix: 'N' });
  return c;
}
module.exports = { cases3 };
