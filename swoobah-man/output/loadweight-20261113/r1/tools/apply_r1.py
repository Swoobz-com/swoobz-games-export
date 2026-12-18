# apply_r1.py - applies the r1 image-tier loader hunks (files are LF). Each replacement must match exactly once.
import sys
W = sys.argv[1]

HELPER = r'''
/* LOAD WEIGHT r1 (2026-11-13) . THE IMAGE TIER SWITCH. Opt-in only: `?img=webp90|webp80|webp70|sd90|sd80`.
 * Without the parameter, or with any value that is not a key of TIERS, `active` is false and every loader keeps its
 * own `img.src = <png>` line: the default page makes the same requests and draws the same pixels as before.
 * With a tier on, a loader hands its PNG path to setSrc(): the request goes to `<dir>/_img/<tier>/<name>.webp`, in the
 * PNG's OWN folder (so the env loader's assets/env-world/ rule still holds), and a WebP that is missing or does not
 * decode falls back to that file's PNG, never to a blank. Nothing from the URL reaches a path: the parameter is only
 * looked up in TIERS, the folder name is TIERS' own constant, and only plain relative paths ending in .png are mapped.
 * sd tiers are half resolution. The half-size image is redrawn at the PNG's own size (assets/_img/sd-dims.json,
 * written by the encoder) and handed back in the SAME Image element, so naturalWidth/Height and every source rect
 * the game uses stay as they were: layout untouched, and decoded memory equal to the PNG's. */
(function (root) {
  'use strict';
  var TIERS = {
    webp90: { dir: 'webp90', sd: false }, webp80: { dir: 'webp80', sd: false }, webp70: { dir: 'webp70', sd: false },
    sd90: { dir: 'sd90', sd: true }, sd80: { dir: 'sd80', sd: true }
  };
  var DIMS_URL = 'assets/_img/sd-dims.json';
  var SEG = /^[A-Za-z0-9_\-][A-Za-z0-9_.\-]*$/;
  var search = (root.location && typeof root.location.search === 'string') ? root.location.search : '';
  var m = /[?&]img=([^&#]*)/.exec(search);
  var name = m && Object.prototype.hasOwnProperty.call(TIERS, m[1]) ? m[1] : null;
  var tier = name ? TIERS[name] : null;
  var stats = { tier: name, mapped: 0, webp: 0, sdScaled: 0, fallback: [] };

  /* the tier copy of one PNG path, or null (tier off, or not a plain relative .png path: then the PNG is loaded) */
  function tierUrl(src) {
    if (!tier || typeof src !== 'string' || !/\.png$/.test(src)) return null;
    var seg = src.split('/');
    for (var i = 0; i < seg.length; i++) if (!SEG.test(seg[i])) return null;
    var file = seg.pop();
    return seg.concat('_img', tier.dir, file.slice(0, -4) + '.webp').join('/');
  }

  var dims = null, dimsState = 0, dimsWait = [];      /* 0 not asked, 1 in flight, 2 in, 3 failed */
  function withDims(cb) {
    if (dimsState >= 2) { cb(dims); return; }
    dimsWait.push(cb);
    if (dimsState === 1) return;
    dimsState = 1;
    var done = function (d) {
      dims = d; dimsState = d ? 2 : 3;
      var w = dimsWait; dimsWait = [];
      for (var i = 0; i < w.length; i++) w[i](dims);
    };
    try {
      var x = new XMLHttpRequest();
      x.open('GET', DIMS_URL, true);
      x.onload = function () {
        var d = null;
        if (x.status >= 200 && x.status < 300) { try { d = JSON.parse(x.responseText); } catch (e) { d = null; } }
        done(d && typeof d === 'object' ? d : null);
      };
      x.onerror = function () { done(null); };
      x.send();
    } catch (e) { done(null); }
  }

  /* in place of `im.src = src`: the loader's own onload/onerror are set first and fire exactly as for the PNG */
  function setSrc(im, src) {
    var t = tierUrl(src);
    if (!t) { im.src = src; return; }
    stats.mapped += 1;
    var userLoad = im.onload, userErr = im.onerror;
    var restore = function () { im.onload = userLoad; im.onerror = userErr; };
    var fallback = function (why) {
      stats.fallback.push(src + ' (' + why + ')');
      console.warn('SwoobahImgTier: ' + t + ' ' + why + '; loading ' + src);
      restore();
      im.src = src;
    };
    var onWebp = function () {
      if (!tier.sd) { stats.webp += 1; restore(); if (userLoad) userLoad.call(im); return; }
      withDims(function (d) {
        if (im.onload !== onWebp) return;               /* the loader cancelled or replaced this request meanwhile */
        var wh = d && Object.prototype.hasOwnProperty.call(d, src) ? d[src] : null;
        if (!wh || !(wh[0] > 0) || !(wh[1] > 0)) { fallback('has no size in ' + DIMS_URL); return; }
        try {
          var c = root.document.createElement('canvas');
          c.width = wh[0]; c.height = wh[1];
          var g = c.getContext('2d');
          g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
          g.drawImage(im, 0, 0, wh[0], wh[1]);
          c.toBlob(function (blob) {
            if (im.onload !== onWebp) return;
            if (!blob) { fallback('could not be scaled up'); return; }
            var u = root.URL.createObjectURL(blob);
            im.onload = function () { root.URL.revokeObjectURL(u); stats.webp += 1; stats.sdScaled += 1; restore(); if (userLoad) userLoad.call(im); };
            im.onerror = function () { root.URL.revokeObjectURL(u); fallback('scaled copy did not decode'); };
            im.src = u;
          }, 'image/png');
        } catch (e) { fallback('could not be scaled up (' + (e && e.message) + ')'); }
      });
    };
    im.onload = onWebp;
    im.onerror = function () { fallback('did not load'); };
    im.src = t;
  }

  if (tier && tier.sd) withDims(function () {});        /* ask for the size table at once, beside the first images */
  root.SwoobahImgTier = {
    active: !!tier, tier: name, tierUrl: tierUrl, setSrc: setSrc,
    stats: function () { return { tier: stats.tier, mapped: stats.mapped, webp: stats.webp, sdScaled: stats.sdScaled, fallback: stats.fallback.slice() }; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
'''

EDITS = {
    'js/boardxl.js': [
        ("      a.img.src = a.src;\n",
         "      var IT = typeof window !== 'undefined' ? window.SwoobahImgTier : null;   /* load weight r1: opt-in ?img= tier, PNG when off */\n"
         "      if (IT && IT.active) IT.setSrc(a.img, a.src); else a.img.src = a.src;\n"),
        ("    plate.src = PLATE_SRC;\n",
         "    var IT = typeof window !== 'undefined' ? window.SwoobahImgTier : null;     /* load weight r1: opt-in ?img= tier, PNG when off */\n"
         "    if (IT && IT.active) IT.setSrc(plate, PLATE_SRC); else plate.src = PLATE_SRC;\n"),
        ("})(typeof window !== 'undefined' ? window : globalThis);\n",
         "})(typeof window !== 'undefined' ? window : globalThis);\n" + HELPER.lstrip('\n')),
    ],
    'js/xlplay.js': [
        ("        ') — the board falls back to its placeholder for that layer');\n    };\n    img.src = src;\n    return img;\n",
         "        ') — the board falls back to its placeholder for that layer');\n    };\n"
         "    var IT = root.SwoobahImgTier;          /* load weight r1: opt-in ?img= tier (js/boardxl.js), PNG when off */\n"
         "    if (IT && IT.active) IT.setSrc(img, src); else img.src = src;\n    return img;\n"),
    ],
    'js/envworld.js': [
        ("    if (list) list.push(h);\n    im.src = url;\n    return h;\n",
         "    if (list) list.push(h);\n"
         "    /* load weight r1: opt-in ?img= tier (js/boardxl.js). An env path keeps the tier copy only if that copy passes safeEnvUrl too; else the PNG */\n"
         "    var IT = root.SwoobahImgTier;\n"
         "    if (IT && IT.active && (!safeEnvUrl(url) || safeEnvUrl(IT.tierUrl(url)))) IT.setSrc(im, url); else im.src = url;\n"
         "    return h;\n"),
    ],
}

for rel, reps in EDITS.items():
    p = W + '/' + rel
    s = open(p, 'rb').read().decode('utf-8')
    for old, new in reps:
        n = s.count(old)
        if n != 1:
            raise SystemExit(f'{rel}: expected 1 match, found {n}: {old[:60]!r}')
        if rel == 'js/boardxl.js' and old.startswith('})('):
            assert s.endswith(old), 'helper must go after the last line'
        s = s.replace(old, new)
    open(p, 'wb').write(s.encode('utf-8'))
    print('patched', rel)
