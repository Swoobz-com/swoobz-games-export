// v4acts2.js: more call patterns (loaded after v4acts.js)
(function () {
  var V = window.V3, A = V.A, B = V.B;
  V.ACT.srcThenSet = function (c) { c.im.src = B; c.start(A); };
  V.ACT.setThenSrc = function (c) { c.start(B); c.im.src = A; };
  V.ACT.srcSetSet = function (c) { c.im.src = B; c.start(A); c.start(B); };
  V.ACT.setRemoveSet = function (c) { c.start(B); c.im.removeAttribute('src'); c.start(A); c.im.removeAttribute('src'); c.start(B); };
  V.ACT.setNullSet = function (c) { c.im.onload = null; c.im.onerror = null; c.im.src = ''; c.start(B); };
  V.ACT.setHandlersSet = function (c) { c.im.onload = c.f2; c.im.onerror = c.g2; c.start(B); };
})();
