// v4fin.js: finish override (extra observations)
(function () {
  var V = window.V3, fin0 = V.finish;
  V.finish = async function (spec, c, ev, info) {
    var o = await fin0(spec, c, ev, info), im = c.im;
    o.own.removeAttribute = !!Object.getOwnPropertyDescriptor(im, 'removeAttribute');
    o.warns = window.__warns; o.mo = { created: window.__mo.created, live: window.__mo.live, late: window.__mo.late, calls: window.__mo.calls };
    im.setAttribute('alt', 'x'); im.removeAttribute('alt'); o.altGone = !im.hasAttribute('alt');
    o.rmIsProto = im.removeAttribute === Element.prototype.removeAttribute;
    if (o.px && o.px.sums && im.naturalWidth) { var n = im.naturalWidth * im.naturalHeight; o.px.mean = o.px.sums.map(function (s) { return s / n; }); }
    o.blobNames = Object.keys(window.__urls.live).map(function (u) { return window.__blobName[u]; });
    return o;
  };
})();
