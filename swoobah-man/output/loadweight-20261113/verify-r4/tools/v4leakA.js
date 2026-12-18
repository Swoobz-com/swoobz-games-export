// v4leakA.js (verotty r4): leak kinds, part 1. Each kind gets x = { im, st(src), wait(), arm2(), RM(), BY(), held() }.
(function () {
  var V = window.V3, A = V.A, B = V.B, ctl = V.ctl;
  window.LK = {
    ok: async function (x) { x.st(A); await x.wait(); },
    cancelFlight: async function (x) { await ctl('cfg?hold=1'); x.st(A); await x.held(); x.im.onload = null; x.im.onerror = null; x.im.src = ''; await ctl('release'); await V.sleep(5); },
    retarget: async function (x) { x.st(A); x.im.src = B; await x.wait(); },
    swap: async function (x) { x.st(A); x.arm2(); await x.wait(); },
    double: async function (x) { x.st(A); x.st(B); await x.wait(); },
    doubleSame: async function (x) { x.st(A); x.st(A); await x.wait(); },
    triple: async function (x) { x.st(A); x.st(B); x.st(A); await x.wait(); },
    doubleFlight: async function (x) { await ctl('cfg?hold=1'); x.st(A); await x.held(); x.st(B); await ctl('release'); await x.wait(); },
    doubleAfter: async function (x) { x.st(A); await x.wait(); x.arm2(); x.st(B); await x.wait(); }
  };
})();
