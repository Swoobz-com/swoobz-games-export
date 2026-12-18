// r4page.js (load weight r4, 2026-11-14): on top of verify-r3's v3page*.js. Counts console.warn calls (item 3: a fallback
// is logged only when it happens) and adds to every observation: own removeAttribute left, warn count, blob URL counters.
(function () {
  /* the sd BMP blob holds W*H*4 + 124 bytes: name it by the PNG of that size (dot 55x56, power 134x134), so a blob of B
   * is not counted as A (the r3 comparator mapped every blob to dot) */
  var SIZES = { 3080: 'dot', 17956: 'power' }, oc = URL.createObjectURL.bind(URL); window.__blobName = {};
  URL.createObjectURL = function (b) { var u = oc(b); var px = b && b.size ? (b.size - 124) / 4 : 0; window.__blobName[u] = SIZES[px] || ('px' + px); return u; };
  var w = console.warn; window.__warns = 0;
  console.warn = function () { window.__warns++; return w.apply(console, arguments); };
  var V = window.V3, fin = V.finish;
  V.finish = async function (spec, c, ev, info) {
    var o = await fin(spec, c, ev, info);
    o.own.removeAttribute = !!Object.getOwnPropertyDescriptor(c.im, 'removeAttribute');
    o.warns = window.__warns;
    return o;
  };
})();
