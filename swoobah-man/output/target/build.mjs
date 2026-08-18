/* build.mjs — THE ONE PLACE THE FIELDS ARE SPECIFIED.
 *
 * Exported as in-page source so `make-fields.mjs` (which draws the proofs you
 * look at) and `make-target.mjs` (which draws the board Tim decides on) build
 * BYTE-IDENTICAL fields.  An instrument that measures a different copy of the
 * material than the picture shows is the defect this repo's HANDOFF names by
 * name; two literal copies of a 90-line config is how you get one.
 */
export const BUILD_SRC = `
async function buildAll(H, IMGS, SPLITS, cfg) {
  var load = function (u) { return new Promise(function (ok, no) {
    var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = u; }); };
  var IM = {};
  for (var k of Object.keys(IMGS)) IM[k] = await load(IMGS[k]);

  var S = cfg.S, TILE = cfg.TILE, COLS = cfg.COLS, ROWS = cfg.ROWS;
  var SRC2W = cfg.SRC2W, WALL_TILES = cfg.WALL_TILES;
  var WW = COLS * TILE * S, WH = ROWS * TILE * S;          // 1600 x 3200 world px
  var report = { world: [WW, WH], S: S, SRC2W: SRC2W, harvest: {} };

  var gather = function (keys, opt) {
    var lib = [];
    for (var i = 0; i < keys.length; i++) {
      var h = H.harvest(IM[keys[i]], SPLITS[keys[i]], opt);
      report.harvest[keys[i] + ' ' + opt.region + ' ' + opt.w + 'x' + opt.h] = h.rej;
      for (var j = 0; j < h.keep.length; j++) lib.push({ key: keys[i], r: h.keep[j] });
    }
    return lib;
  };

  /* BRICK, crown.  001_4's crown carries three brick tops between grout lines
   * at x=189 and x=393 (probe-mortar.mjs), so one brick is ~200 x 85 source px
   * = 2.35 x 1.00 tiles.  The window sits inside that so it can slide without
   * eating a joint, and \`whole\` rejects any window a joint runs through.
   * lumMin/lumMax are the MEASURED face means with room either side: sand
   * crown 0.627, sand side 0.285, marble crown 0.692, marble side 0.292. */
  var sandCrownLib = gather(['s4', 's6', 's18', 's1', 's3', 's13', 's2', 's11'],
    { region: 'crown', w: 150, h: 66, step: 11, flatTol: 0.070, whole: true, groutK: 0.90,
      lumMin: 0.50, lumMax: 0.78, max: 5 });
  var sandSideLib = gather(['s4', 's1', 's3', 's6', 's18', 's13'],
    { region: 'side', w: 90, h: 56, step: 9, flatTol: 0.055, whole: true, groutK: 0.90,
      lumMin: 0.20, lumMax: 0.40, max: 5 });

  /* THE CARRARA ALBEDO COMES OFF THE SIDE FACES, AND THAT IS A MEASUREMENT,
   * NOT A LIBERTY.  In Tim's marble renders the TOP face is blown out by the
   * key light — its crown strips measure p95 L 0.821 with almost no structure
   * left in them, and a field quilted from those crops came back as white
   * putty (p05 #d5d9e2 -> p95 #e2e5ef: a 0.02 spread on a stone whose source
   * spread is 0.42).  The SIDE faces of the SAME pieces are the same marble at
   * a sane exposure and still carry the veining, so the veins are sampled
   * there and the library is then levelled onto the CROWN's own measured mean.
   * Both numbers are Tim's; only the exposure is normalised. */
  var marbVeinLib = gather(['mH', 'mC', 'mP', 'mTd', 'mT', 'm7'],
    { region: 'side', w: 150, h: 105, step: 11, flatTol: 0.130, whole: false,
      lumMin: 0.18, lumMax: 0.50, pickBy: 'spread', max: 5 });
  var marbCrownLib = marbVeinLib, marbSideLib = marbVeinLib;

  var rectList = function (l) { return l.map(function (o) {
    return o.key + ' ' + o.r.x + ',' + o.r.y + ' ' + o.r.w + 'x' + o.r.h +
           ' L' + o.r.L.toFixed(3) + ' rng' + o.r.rng.toFixed(3); }); };
  report.libRects = { sandCrown: rectList(sandCrownLib), sandSide: rectList(sandSideLib),
                      marbCrown: rectList(marbCrownLib), marbSide: rectList(marbSideLib) };
  var LIBS = { sandCrownLib: sandCrownLib, sandSideLib: sandSideLib,
               marbCrownLib: marbCrownLib, marbSideLib: marbSideLib };
  for (var lk of Object.keys(LIBS)) if (!LIBS[lk].length) throw new Error('empty material library: ' + lk);

  var flat = function (lib) { return lib.map(function (o) {
    return H.flatten(IM[o.key], o.r, Math.round(o.r.w * SRC2W), Math.round(o.r.h * SRC2W)); }); };
  var sandCrownT = flat(sandCrownLib), sandSideT = flat(sandSideLib);
  var marbCrownT = flat(marbCrownLib), marbSideT = flat(marbSideLib);
  var rgbOf = function (h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; };

  var regionCensus = function (k, y0, y1) {
    var im = IM[k], c = H.mk(im.naturalWidth, y1 - y0);
    c.x.drawImage(im, 0, y0, im.naturalWidth, y1 - y0, 0, 0, im.naturalWidth, y1 - y0);
    var q = H.census(c.c, [0.03, 0.5, 0.95]); c.c.width = 0; return q;
  };
  var sandCrownQ = regionCensus('s4', 0, SPLITS.s4);
  var sandSideQ = regionCensus('s4', SPLITS.s4 + 4, 216);
  var marbCrownQ = regionCensus('mH', 0, SPLITS.mH);
  var marbSideQ = regionCensus('mH', SPLITS.mH + 4, 216);
  var fc = H.mk(IM.floor.naturalWidth, IM.floor.naturalHeight);
  fc.x.drawImage(IM.floor, 0, 0);
  var floorQ = H.census(fc.c, [0.03, 0.5, 0.95]); fc.c.width = 0;
  report.source = {
    sandCrown: { mean: sandCrownQ.meanHex, L: sandCrownQ.meanL, joint: sandCrownQ.p[0.03], hi: sandCrownQ.p[0.95] },
    sandSide: { mean: sandSideQ.meanHex, L: sandSideQ.meanL, joint: sandSideQ.p[0.03], hi: sandSideQ.p[0.95] },
    marbCrown: { mean: marbCrownQ.meanHex, L: marbCrownQ.meanL, joint: marbCrownQ.p[0.03], hi: marbCrownQ.p[0.95] },
    marbSide: { mean: marbSideQ.meanHex, L: marbSideQ.meanL, joint: marbSideQ.p[0.03], hi: marbSideQ.p[0.95] },
    floor: { mean: floorQ.meanHex, L: floorQ.meanL, joint: floorQ.p[0.03], hi: floorQ.p[0.95] },
  };
  report.levelled = {
    sandCrown: H.levelLib(sandCrownT, rgbOf(sandCrownQ.meanHex)),
    sandSide: H.levelLib(sandSideT, rgbOf(sandSideQ.meanHex)),
    marbCrown: H.levelLib(marbCrownT, rgbOf(marbCrownQ.meanHex)),
    marbSide: H.levelLib(marbSideT, rgbOf(marbSideQ.meanHex)),
  };

  var courseH = Math.round(85 * SRC2W);              // one source course = 1 tile
  var bandH = Math.round(WALL_TILES * TILE * S);     // the wall's own height
  var F = {};
  F.sandTop = H.bondField(WW, WH, sandCrownT, courseH, 3, sandCrownQ.p[0.03].hex, 0x5A17D);
  F.sandSide = H.bondField(WW, bandH, sandSideT, bandH, 2, sandSideQ.p[0.03].hex, 0x91B3);
  F.marbTop = H.quiltField(WW, WH, marbCrownT, marbCrownQ.meanHex, 0x2C4E1, 1.6, [[1.0, 0.40], [0.66, 0.30]]);
  F.marbSide = H.quiltField(WW, bandH, marbSideT, marbSideQ.meanHex, 0x77A2, 0.9, [[1.0, 0.42]]);
  F.floor = H.floorField(IM.floor, WW, WH, 10 * TILE * S);   // one plate spans 10 tiles

  report.fields = {};
  for (var fk of Object.keys(F)) {
    var q2 = H.census(F[fk].c, [0.05, 0.5, 0.95]);
    report.fields[fk] = { w: F[fk].c.width, h: F[fk].c.height, meanHex: q2.meanHex,
      meanL: q2.meanL, p05: q2.p[0.05], p50: q2.p[0.5], p95: q2.p[0.95] };
  }
  report.courseH = courseH; report.bandH = bandH;
  return { F: F, report: report,
           tiles: { sandCrown: sandCrownT, sandSide: sandSideT, marbCrown: marbCrownT, marbSide: marbSideT } };
}
`;

/* the crown/side split of each piece, measured by probe-material.mjs */
export const SPLIT = {
  s4: 89, s6: 89, s18: 301, s1: 300, s3: 300, s13: 150, s2: 160, s11: 341,
  mH: 76, mV: 580, mT: 177, m7: 179, mC: 210, mP: 320, mTd: 163,
};

export const FILES = {
  s4: 'input/sandbrick/001_4.png', s6: 'input/sandbrick/001_6.png',
  s18: 'input/sandbrick/001_18.png', s1: 'input/sandbrick/001_1.png',
  s3: 'input/sandbrick/001_3.png', s13: 'input/sandbrick/001_13.png',
  s2: 'input/sandbrick/001_2.png', s11: 'input/sandbrick/001_11.png',
  mH: 'input/carrara-marble/straight-long-horizontal.png',
  mV: 'input/carrara-marble/straight-long-vertical.png',
  mT: 'input/carrara-marble/corner-thick-open-bottom-left.png',
  m7: 'input/carrara-marble/corner-7-open-bottom-right.png',
  mC: 'input/carrara-marble/c-channel-open-right.png',
  mP: 'input/carrara-marble/plus.png',
  mTd: 'input/carrara-marble/tee-stem-down.png',
  floor: 'input/sandbrick/floor.jfif',
};

/* S        world px per BOARD px.  8 -> one game tile is 64 world px.  The near
 *          tile is 41 device px on a Pixel 7, so the material is 1.5x
 *          oversampled at the widest point on screen and never magnified.
 * TILE_SRC 85 — the kit's own bar cross-section, MEASURED (probe-material.mjs:
 *          001_5 is 87 px wide including its key edge, 001_17 is 86).  A bar in
 *          Tim's lattice is one wall and a wall in this game is one tile, so 85
 *          source px IS one game tile.  Every material scale descends from
 *          that and from nothing else. */
export const CFG = { S: 8, TILE: 8, COLS: 25, ROWS: 50, TILE_SRC: 85, WALL_TILES: 1.15,
                     SRC2W: (8 * 8) / 85 };

export const HELPERS = 'return{mk:mk,lum:lum,hex:hex,harvest:harvest,flatten:flatten,' +
  'levelLib:levelLib,bondField:bondField,quiltField:quiltField,floorField:floorField,' +
  'census:census,makeInvY:makeInvY,warpField:warpField};';
