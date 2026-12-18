/* verify-r4c rec.js: per-paint recorder, injected AFTER pg.js. Read-only on the game.
 * W.__recInstall() wraps B.draw (records the drawn view and the default page's lantern factors) and counts
 * 3-argument 'lighter' draws (the lantern sprites on the env page). W.__steps collects one record per harness step. */
(() => {
  const W = window, D = CanvasRenderingContext2D.prototype, di = D.drawImage;
  W.__inBD = 0; W.__lanBD = []; W.__lt3 = [];
  D.drawImage = function () {
    if (this.globalCompositeOperation === 'lighter') {
      const a = Math.round(this.globalAlpha * 1e6) / 1e6;
      if (W.__inBD) W.__lanBD.push(a);
      if (arguments.length === 3) { W.__lt3.push(a); if (/envworld\.js:199\d/.test(new Error().stack)) W.__lenv.push(a); }
    }
    return di.apply(this, arguments);
  };
  W.__recInstall = () => {
    const B = W.SwoobahBoardXL, P = W.SwoobahXLPlay, bd = B.draw;
    W.__PD = [];   // one entry per B.draw call
    B.draw = function (ctx, cw, ch, opts) {
      W.__inBD = 1; W.__lanBD = [];
      try { return bd.apply(this, arguments); }
      finally {
        W.__inBD = 0;
        const v = B.view, h = P.__play().hunter, la = W.__lanBD.slice(), cu = P.cues();
        const fac = la.length === B.LANTERNS.length ? la.map((a, i) => a / B.lanternAlpha(opts && opts.t || 0, B.LANTERNS[i].p)) : [];
        W.__PD.push({ v: [v.x, v.y, v.scale, v.w, v.h], im: P.__imp(), ld: P.lanternDim(), cm: cu.commit, ph: P.roundState().phase.kind,
          hu: h ? 1 : 0, st: h ? h.stage : '', fmin: fac.length ? Math.min(...fac) : null, fmax: fac.length ? Math.max(...fac) : null, nl: la.length,
          ck: P.__play().clockMs, drift: B.camDriftZoom ? B.camDriftZoom() : 1, plate: [B.PLATE_W, B.PLATE_H], cw: cw, ch: ch });
      }
    };
  };
  W.__lenv = [];
  W.__take = () => { const r = { pd: W.__PD.splice(0), lt3: W.__lt3.slice(), lenv: W.__lenv.slice() }; W.__lt3 = []; W.__lenv = []; return r; };
})();
