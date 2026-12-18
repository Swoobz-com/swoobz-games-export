// v3page.js (verotty r3; r4 copy names a blob by the picture it holds): in-page scenario library. window.V3.run(spec) -> observation. No backslashes (tooling collapses them).
(function () {
  var BASE = 'assets/pellets/', A = BASE + 'dot.png', B = BASE + 'power.png', C = BASE + 'nope.png';
  function kind(u) {
    if (u === null || u === undefined) return 'null';
    u = String(u);
    if (u === '') return 'empty';
    if (u.indexOf('blob:') === 0) return 'blob' + (window.__blobName && window.__blobName[u] ? ':' + window.__blobName[u] : '');   /* r4 copy: which picture the blob holds */
    var f = u.split('/').pop(), tier = u.indexOf('/_img/') >= 0 || u.indexOf('_img/') >= 0;
    var n = f.replace('.webp', '').replace('.png', '');
    return (tier ? 't' : 'p') + ':' + n;
  }
  function ctl(q) { return fetch('/__' + q, { cache: 'no-store' }).then(function (r) { return r.json(); }); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function waitFor(fn, ms) { var t = Date.now(); while (Date.now() - t < ms) { var v = await fn(); if (v) return v; await sleep(10); } return null; }
  function pixels(im) {
    try {
      if (!im.naturalWidth) return null;
      var c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
      var g = c.getContext('2d'); g.drawImage(im, 0, 0); var d = g.getImageData(0, 0, c.width, c.height).data;
      var h = 2166136261; for (var i = 0; i < d.length; i++) { h ^= d[i]; h = Math.imul(h, 16777619) >>> 0; }
      var sums = [0, 0, 0, 0]; for (var j = 0; j < d.length; j++) sums[j & 3] += d[j];
      return { hash: h, sums: sums };
    } catch (e) { return { err: String(e && e.message) }; }
  }
  window.V3 = { A: A, B: B, C: C, kind: kind, ctl: ctl, sleep: sleep, waitFor: waitFor, pixels: pixels };
})();
