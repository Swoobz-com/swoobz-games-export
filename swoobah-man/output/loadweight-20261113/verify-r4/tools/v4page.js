// v4page.js (verotty r4, 2026-11-14): own page-lib additions on top of v3page*.js (copied from verify-r3).
// 1) blobs named by CONTENT at creation (BMP size = W*H*4+124 -> dot 55x56 = 3080 px, power 134x134 = 17956 px)
// 2) MutationObserver counters (created / live / late deliveries), console.warn counter
(function () {
  var SIZES = { 3080: 'dot', 17956: 'power' }, oc = URL.createObjectURL.bind(URL); window.__blobName = {};
  URL.createObjectURL = function (b) { var u = oc(b); var px = b && b.size ? (b.size - 124) / 4 : 0; window.__blobName[u] = SIZES[px] || ('px' + px); return u; };
  var w = console.warn; window.__warns = 0; console.warn = function () { window.__warns++; return w.apply(console, arguments); };
  var MO0 = window.MutationObserver; window.__mo = { created: 0, live: 0, late: 0, calls: 0 };
  window.MutationObserver = class extends MO0 {
    constructor(cb) {
      var self = null;
      super(function (r, o) { window.__mo.calls++; if (self && !self.__on) window.__mo.late++; return cb.call(this, r, o); });
      self = this; this.__on = false; window.__mo.created++;
    }
    observe(t, o) { if (!this.__on) { this.__on = true; window.__mo.live++; } return super.observe(t, o); }
    disconnect() { if (this.__on) { this.__on = false; window.__mo.live--; } return super.disconnect(); }
  };
})();
