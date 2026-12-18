/* diag/strip-lib.js -- extra page-side helper, injected AFTER page-lib.js. Replays one seeded round on the
 * virtual clock at a fixed dt and returns cropped canvas PNGs for chosen frame ranges. Read-only on the game. */
(function () {
  'use strict';
  var D = window.__D;
  D.runStrip = async function (seed, dt, specs) {
    var canvas = document.getElementById('screen');
    var out = specs.map(function () { return []; });
    var maxk = Math.max.apply(null, specs.map(function (s) { return s.k1; }));
    D.stripCb = function (f) {
      var idx = D.roundFrames - 1;
      for (var i = 0; i < specs.length; i++) {
        var s = specs[i];
        if (idx >= s.k0 && idx <= s.k1) {
          var c = document.createElement('canvas');
          c.width = Math.round(s.crop[2] * s.sc); c.height = Math.round(s.crop[3] * s.sc);
          c.getContext('2d').drawImage(canvas, s.crop[0], s.crop[1], s.crop[2], s.crop[3], 0, 0, c.width, c.height);
          var tag = { k: idx, url: c.toDataURL('image/png'), ph: f.ph, clk: f.clk };
          if (f.H) { tag.hs = f.H.stage; tag.hbox = f.H.dw && f.H.dw.box; }
          out[i].push(tag);
        }
      }
    };
    var r = await D.runSynthetic(seed, dt, 14000, 0, maxk + 1);
    D.stripCb = null;
    return { run: r, out: out };
  };
})();
