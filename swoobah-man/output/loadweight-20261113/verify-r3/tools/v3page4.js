// v3page4.js: V3.finish -> the observation
(function () {
  var V = window.V3, kind = V.kind, ctl = V.ctl;
  V.finish = async function (spec, c, ev, info) {
    var im = c.im, d = Object.getOwnPropertyDescriptor, st = await ctl('state');
    var srv = st.log.filter(function (r) { return r.path.indexOf('/assets/pellets/') === 0; }).map(function (r) { return kind(r.path) + ':' + r.status + (r.closed !== null ? '/closed' : ''); });
    return { spec: spec, calls: ev, probes: c.probes, info: info, srv: srv,
      fin: { src: kind(im.getAttribute('src')), cur: kind(im.currentSrc), nw: im.naturalWidth, nh: im.naturalHeight, complete: im.complete },
      own: { onload: !!d(im, 'onload'), onerror: !!d(im, 'onerror') },
      rb: [im.onload === c.f1, im.onerror === c.g1, im.onload === c.f2, im.onerror === c.g2], px: V.pixels(im),
      urls: { create: window.__urls.create, revoke: window.__urls.revoke, live: Object.keys(window.__urls.live).length }, stats: window.SwoobahImgTier.stats() };
  };
})();
