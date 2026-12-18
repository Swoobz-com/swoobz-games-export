/* verify-r3 - feet-to-shadow gap of every actor, per build, measured on the real draw calls.
 *   node gap.mjs <port> <label> [query]
 * Method: the recorder in lib.mjs logs the filled shadow ellipse and the full-box sprite draw of each
 * actor on the real #screen canvas. The lowest ink of the drawn sheet frame is read off the sprite
 * itself and carried through the dest rect and the live transform to a screen y.
 * All gaps are in cells of the square the actor stands on; positive = ink BELOW the reference line.
 *   footTop  eroded alpha>0.75 foot row (the foot-lines.py cut) minus the ellipse TOP edge. Rule: 0.
 *   inkTop   lowest alpha>0.35 ink minus the ellipse TOP edge
 *   inkCen   lowest alpha>0.35 ink minus the ellipse CENTRE */
import { open } from './lib.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
const port = Number(process.argv[2]), label = process.argv[3], query = process.argv[4] || '';
const { browser, page, errs } = await open(port, query);
const out = { label, port, query };
try {
  await page.evaluate(() => {
    const C = CanvasRenderingContext2D.prototype;
    /* an unwrapped drawImage out of a fresh iframe, for reading sprites without logging */
    const f = document.createElement('iframe'); f.style.display = 'none'; document.body.appendChild(f);
    C.__rawDraw = f.contentWindow.CanvasRenderingContext2D.prototype.drawImage;
  });
  await page.evaluate(() => {
    const v = window.__v, P = window.SwoobahXLPlay;
    const cache = new Map();
    const alphaOf = (r) => {
      const key = r.img + ':' + r.sx + ':' + r.sy + ':' + r.sw + ':' + r.sh;
      if (!cache.has(key)) {
        const img = v.imgs.get(r.img);
        const c = document.createElement('canvas'); c.width = r.sw; c.height = r.sh;
        const g = c.getContext('2d', { willReadFrequently: true });
        CanvasRenderingContext2D.prototype.__rawDraw.call(g, img, r.sx, r.sy, r.sw, r.sh, 0, 0, r.sw, r.sh);
        const A = g.getImageData(0, 0, r.sw, r.sh).data, a = new Uint8Array(r.sw * r.sh);
        for (let i = 0; i < a.length; i++) a[i] = A[i * 4 + 3];
        let foot = -1;
        const at = (x, y) => a[y * r.sw + x];
        for (let y = r.sh - 1; y >= 0 && foot < 0; y--) for (let x = 0; x < r.sw; x++) {
          if (at(x, y) <= 191) continue;
          let solid = true;
          for (let dy = -2; dy <= 2 && solid; dy++) for (let dx = -2; dx <= 2; dx++) {
            const xx = x + dx, yy = y + dy;
            if (xx < 0 || yy < 0 || xx >= r.sw || yy >= r.sh || at(xx, yy) <= 191) { solid = false; break; }
          }
          if (solid) { foot = y + 1; break; }
        }
        let lo = -1;
        for (let y = 0; y < r.sh; y++) for (let x = 0; x < r.sw; x++) if (at(x, y) > 89) lo = y + 1;
        cache.set(key, { a, foot: foot / r.sh, lo35: lo / r.sh });
      }
      return cache.get(key);
    };
    /* screen y of the lowest ink, through the dest rect and the transform that was live at the draw */
    v.inkScreen = function (r) {
      const c = alphaOf(r), m = r.m;
      let y35 = -1e9;
      for (let y = 0; y < r.sh; y++) for (let x = 0; x < r.sw; x++) {
        if (c.a[y * r.sw + x] <= 89) continue;
        const X = r.dx + (x + 0.5) / r.sw * r.dw, Y = r.dy + (y + 1) / r.sh * r.dh;
        const sy = m[1] * X + m[3] * Y + m[5];
        if (sy > y35) y35 = sy;
      }
      const Xc = r.dx + r.dw / 2, Yf = r.dy + c.foot * r.dh;
      return { y35, yFoot: m[1] * Xc + m[3] * Yf + m[5], footFrac: c.foot, lo35Frac: c.lo35 };
    };
    const isShadow = (e) => e.kind === 'ellipse' && e.fs.indexOf('rgba(0, 0, 0') === 0;
    /* the shadow ellipse nearest (x, y) and the full-box sprite draw that follows it */
    v.pair = function (x, y, s, last) {   /* last: the actor painted LAST at this point (warden over thief, striking ghost over thief) */
      let ei = -1, best = 1e9;
      for (let i = 0; i < v.log.length; i++) {
        const e = v.log[i];
        if (!isShadow(e)) continue;
        const d = Math.abs(e.x - x) + Math.abs(e.y - y);
        if (Math.abs(e.x - x) < 0.6 * s && Math.abs(e.y - y) < 2.2 * s && (last || d < best)) { best = d; ei = i; }
      }
      if (ei < 0) return null;
      const e = v.log[ei];
      for (let i = ei + 1; i < v.log.length; i++) {
        const r = v.log[i];
        if (r.kind === 'ellipse') { if (isShadow(r)) break; else continue; }
        if (r.sw === r.sh && (r.sw === 128 || r.sw === 256) && Math.abs(r.dx + r.dw / 2 - x) < 1.5 * s) {
          const k = v.inkScreen(r);
          const top = e.y - e.ry;
          return { eDy: (e.y - y) / s, ry: e.ry / s, boxDy: (r.dy + r.dh / 2 - y) / s, rot: Math.atan2(r.m[1], r.m[0]),
                   scy: Math.hypot(r.m[2], r.m[3]), footFrac: k.footFrac, lo35Frac: k.lo35Frac,
                   footTop: (k.yFoot - top) / s, inkTop: (k.y35 - top) / s, inkCen: (k.y35 - e.y) / s };
        }
      }
      return { noBody: true, eDy: (e.y - y) / s };
    };
    v.paintRec = function () { v.log = []; v.rec = true; P.repaint(); v.rec = false; };
  });

  /* ── the warden: every tick of whole script-B and script-A lifecycles, fake and real ───────── */
  const hunterRun = (fake, dots, scripts, onlyStages) => page.evaluate((fake, dots, scripts, onlyStages) => {
    const P = window.SwoobahXLPlay, v = window.__v, rows = [];
    P.__ghostsVisible(false);
    try {
      for (const dot of dots) for (const script of scripts) {
        P.__resetWalker(); P.__placeAt(28, 23); P.repaint();
        P.__forceBuster(fake, dot, script);
        for (let i = 0; i < 420; i++) {
          P.update(16);
          const h = P.__hunter();
          if (!h) break;
          if (onlyStages && onlyStages.indexOf(h.stage) < 0) continue;
          const s = P.__cellPx(h.col, h.row), cl = P.__hunterClip();
          v.paintRec();
          const p = v.pair(h.x, h.y, s, true);
          if (!p || p.noBody) { rows.push({ fake, dot, script, i, stage: h.stage, miss: true }); continue; }
          rows.push({ fake, dot, script, i, stage: h.stage, t: h.t, face: P.__hunterFacing(), clip: cl ? cl.clip : 'walk', frame: cl ? cl.frame : -1,
                      eDy: p.eDy, boxDy: p.boxDy, rot: p.rot, scy: p.scy, footFrac: p.footFrac, lo35Frac: p.lo35Frac,
                      footTop: p.footTop, inkTop: p.inkTop, inkCen: p.inkCen });
          if (h.stage === 'caught' && h.t > 2200) break;
        }
      }
    } catch (e) { rows.push({ error: String(e) }); }
    P.__resetWalker(); P.__placeAt(28, 23); P.repaint();
    return rows;
  }, fake, dots, scripts, onlyStages);
  out.hunter = await hunterRun(true, [137, 233, 5, 61, 89, 311, 402, 17], ['B', 'A'], null);
  out.hunterReal = await hunterRun(false, [233, 137], ['B'], ['lunge', 'caught']);

  /* ── the four ghosts and the thief: walk and every clip, every facing, clip time swept ─────── */
  out.cast = await page.evaluate(() => {
    const P = window.SwoobahXLPlay, v = window.__v, rows = [], play = P.__play();
    const DIRS = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] };
    P.__resetWalker(); P.__placeAt(28, 23); P.__ghostsVisible(true); P.repaint();
    const T0 = 50000, NEVER = -1e9;
    P.__pinClock(T0);
    const g0 = play.ghosts.map((g) => ({ dir: g.dir, prog: g.prog, t: g.tauntAtMs, s: g.spookAtMs, k: g.strikeAtMs }));
    for (let i = 0; i < play.ghosts.length; i++) {
      const g = play.ghosts[i];
      for (const k of ['U', 'D', 'L', 'R']) {
        g.dir = DIRS[k]; g.prog = 0;
        const cases = [['walk', 0, 1], ['taunt', 1250, 12], ['spook', 1000, 12], ['sprint', 600, 12], ['strike', 500, 12]];
        for (const [clip, span, n] of cases) for (let j = 0; j < n; j++) {
          const t = n === 1 ? 0 : (j + 0.5) / n * span;
          g.tauntAtMs = NEVER; g.spookAtMs = NEVER; g.strikeAtMs = NEVER; play.tik = null;
          if (clip === 'taunt') g.tauntAtMs = T0 - t;
          if (clip === 'spook') g.spookAtMs = T0 - t;
          if (clip === 'sprint') { play.tik = { ghost: i, atMs: T0 - 300, strikeAtMs: null }; P.__pinClock(T0 + t); }
          if (clip === 'strike') { g.strikeAtMs = T0 - t; play.tik = { ghost: i, atMs: T0 - 600, strikeAtMs: T0 - t }; }
          const gs = P.__ghostScreen(i), cl = P.__ghostClip(i);
          v.paintRec();
          const p = v.pair(gs.x, gs.y, gs.sq, !!gs.strike);
          P.__pinClock(T0);
          if (!p || p.noBody) { rows.push({ who: 'ghost' + i, face: k, want: clip, miss: true }); continue; }
          rows.push({ who: 'ghost' + i, face: gs.dir, want: clip, clip: cl ? cl.clip : 'walk', frame: cl ? cl.frame : -1, t,
                      striking: !!gs.strike, eDy: p.eDy, boxDy: p.boxDy, scy: p.scy, footFrac: p.footFrac, lo35Frac: p.lo35Frac,
                      footTop: p.footTop, inkTop: p.inkTop, inkCen: p.inkCen });
        }
      }
      g.dir = g0[i].dir; g.prog = g0[i].prog; g.tauntAtMs = g0[i].t; g.spookAtMs = g0[i].s; g.strikeAtMs = g0[i].k; play.tik = null;
    }
    /* the thief */
    P.__ghostsVisible(false);
    const p0 = { dir: play.dir, facing: play.facing, hit: play.hitAtMs, cel: play.celebrateAtMs, edge: play.moveEdgeMs };
    for (const k of ['U', 'D', 'L', 'R']) {
      play.dir = null; play.facing = k;
      for (const [clip, n] of [['walk', 1], ['hit', 12], ['celebrate', 12], ['idle_break', 12]]) for (let j = 0; j < n; j++) {
        const t = n === 1 ? 0 : (j + 0.5) / n * 1250;
        play.hitAtMs = NEVER; play.celebrateAtMs = NEVER; play.moveEdgeMs = T0;
        if (clip === 'hit') play.hitAtMs = T0 - t;
        if (clip === 'celebrate') play.celebrateAtMs = T0 - t;
        if (clip === 'idle_break') play.moveEdgeMs = T0 - 2600 - t;
        const pp = P.__pos(), s = P.__cellPx(play.col, play.row), cl = P.__playerClip();
        v.paintRec();
        const p = v.pair(pp[0], pp[1], s);
        if (!p || p.noBody) { rows.push({ who: 'thief', face: k, want: clip, miss: true }); continue; }
        rows.push({ who: 'thief', face: k, want: clip, clip: cl ? cl.clip : 'walk', frame: cl ? cl.frame : -1, t,
                    eDy: p.eDy, boxDy: p.boxDy, scy: p.scy, footFrac: p.footFrac, lo35Frac: p.lo35Frac,
                    footTop: p.footTop, inkTop: p.inkTop, inkCen: p.inkCen });
      }
    }
    play.dir = p0.dir; play.facing = p0.facing; play.hitAtMs = p0.hit; play.celebrateAtMs = p0.cel; play.moveEdgeMs = p0.edge;
    P.repaint();
    return rows;
  });
  out.errs = errs;
} catch (e) { out.threw = String(e && e.stack || e); }
finally { await browser.close(); }
mkdirSync('gap', { recursive: true });
writeFileSync('gap/' + label + '.json', JSON.stringify(out));
const med = (a) => { const b = a.slice().sort((x, y) => x - y); return b.length ? (b.length % 2 ? b[(b.length - 1) / 2] : (b[b.length / 2 - 1] + b[b.length / 2]) / 2) : NaN; };
const f = (x) => (x >= 0 ? "+" : "") + x.toFixed(3);
const col = (a, k) => a.map((r) => r[k]);
const span = (a, k) => f(med(col(a, k))) + " [" + f(Math.min(...col(a, k))) + " " + f(Math.max(...col(a, k))) + "]";
const table = (rows, keyOf) => {
  const G = new Map();
  for (const r of rows) { if (r.miss || r.error) continue; const k = keyOf(r); if (!G.has(k)) G.set(k, []); G.get(k).push(r); }
  return [...G.entries()].sort().map(([k, a]) => k.padEnd(30) + " n " + String(a.length).padStart(4) +
    "  shadowDy " + f(med(col(a, "eDy"))) + "  boxDy " + f(med(col(a, "boxDy"))) +
    "  footTop " + span(a, "footTop") + "  inkTop " + span(a, "inkTop") + "  inkCen " + f(med(col(a, "inkCen")))).join("\n");
};
console.log("== " + label + " port " + port + " " + query + (out.threw ? "  THREW " + out.threw : ""));
if (out.hunter) {
  console.log("-- warden (fake, scripts A+B, 8 dots), by clip|facing");
  console.log(table(out.hunter, (r) => "warden " + r.clip + "|" + r.face));
  console.log("   misses " + out.hunter.filter((r) => r.miss).length + " of " + out.hunter.length);
  console.log("-- warden real (lunge + caught)");
  const er = out.hunterReal.find((r) => r.error);
  console.log(table(out.hunterReal, (r) => "warden " + r.stage + "/" + r.clip + "|" + r.face) + (er ? "  ERR " + er.error : ""));
}
if (out.cast) {
  console.log("-- ghosts + thief, by clip|facing (ghosts pooled over the four colours; star = strike pose)");
  console.log(table(out.cast, (r) => (r.who === "thief" ? "thief " : "ghost ") + r.clip + (r.striking ? "*" : "") + "|" + r.face));
  console.log("   misses " + out.cast.filter((r) => r.miss).length + " of " + out.cast.length + " ; page errors " + JSON.stringify(out.errs));
}
