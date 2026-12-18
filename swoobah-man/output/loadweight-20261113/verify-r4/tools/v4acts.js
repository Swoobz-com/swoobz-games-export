// v4acts.js: extra actions (loaded after v3page*.js and v4page.js)
(function () {
  var V = window.V3, A = V.A, B = V.B;
  var A2 = {
    tripleBA: function (c) { c.start(B); c.start(A); },
    tripleBB: function (c) { c.start(B); c.start(B); },
    tripleAA: function (c) { c.start(A); c.start(A); },
    tripleSplit: function (c) { c.start(B); setTimeout(function () { c.start(A); }, 20); },
    tripleMicro: function (c) { c.start(B); Promise.resolve().then(function () { c.start(A); }); },
    tripleRemove: function (c) { c.start(B); c.im.removeAttribute('src'); c.start(A); },
    removeProto: function (c) { Element.prototype.removeAttribute.call(c.im, 'src'); },
    removeNS: function (c) { c.im.removeAttributeNS(null, 'src'); },
    removeNode: function (c) { var a = c.im.getAttributeNode('src'); if (a) c.im.removeAttributeNode(a); },
    removeUpper: function (c) { c.im.removeAttribute('SRC'); },
    removeOther: function (c) { c.im.setAttribute('alt', 'x'); c.im.removeAttribute('alt'); c.probes.push('alt:' + c.im.hasAttribute('alt')); },
    setAttrB: function (c) { c.im.setAttribute('src', B); },
    setAttrSameA: function (c) { c.im.setAttribute('src', A); },
    srcSameA: function (c) { c.im.src = A; },
    srcSetB: function (c) { c.im.srcset = B; },
    removeAfterSrcB: function (c) { c.im.src = B; c.im.removeAttribute('src'); },
    removeThenSetA: function (c) { c.im.removeAttribute('src'); c.start(A); },
    removeThenSetB: function (c) { c.im.removeAttribute('src'); c.start(B); },
    cloneProbe: function (c) { var k = c.im.cloneNode(); c.probes.push('clone:' + (Object.getOwnPropertyDescriptor(k, 'removeAttribute') ? 'own' : 'plain') + ',' + (Object.getOwnPropertyDescriptor(k, 'onload') ? 'ownl' : 'plainl')); },
    protoDescr: function (c) { c.probes.push('rmIsProto:' + (c.im.removeAttribute === Element.prototype.removeAttribute)); }
  };
  for (var k in A2) V.ACT[k] = A2[k];
})();
