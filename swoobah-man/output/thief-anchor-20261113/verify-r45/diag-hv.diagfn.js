    diag: async function () {
      var out = {};
      var pl = P.__play();
      await window.__hv.ready(11);
      pl.dir = null; pl.want = null; pl.facing = 'D';
      if (!pl.ghosts) { P.update(DT); await pump(); }
      pl.tik = { ghost: 0, atMs: pl.clockMs, strikeAtMs: null };
      var guard = 0, landed = false;
      while (guard++ < 4000) { P.update(DT); await pump(); if (pl.tik && pl.tik.strikeAtMs !== null) { landed = true; break; } if (!pl.tik) break; }
      out.landed = landed;
      P.update(DT); await pump();
      var steps = 0;
      while (pl.clockMs - pl.hitAtMs < 240 && steps++ < 200) { P.update(DT); await pump(); }
      pl.facing = 'D';
      function energy() {
        var b = box(); repaintNoThief(); var off = grab(b); P.repaint(); var on = grab(b);
        var cnt = 0, en = 0, en40 = 0;
        for (var p = 0; p < b.w * b.h; p++) { var d = Math.abs(on.data[p*4]-off.data[p*4]) + Math.abs(on.data[p*4+1]-off.data[p*4+1]) + Math.abs(on.data[p*4+2]-off.data[p*4+2]); if (d > 6) { cnt++; en += d; } if (d > 60) en40++; }
        return { cnt: cnt, energy: en, strong: en40 };
      }
      function undisturbed() { var keep = pl.hitAtMs; pl.hitAtMs = -1e9; P.__ghostsVisible(false); try { return energy(); } finally { pl.hitAtMs = keep; P.__ghostsVisible(true); P.repaint(); } }
      var at = energy(), ref = undisturbed();
      out.at = at; out.ref = ref;
      out.ratioCount = +(at.cnt / ref.cnt).toFixed(3); out.ratioEnergy = +(at.energy / ref.energy).toFixed(3); out.ratioStrong = +(at.strong / Math.max(1, ref.strong)).toFixed(3);
      return out;
    },
