/* _qa-depth-audit.mjs — WHY does our board read flatter than 32-premium-2d.jpg?
 *
 * The extension of _qa-sample.mjs from COLOURS to BAND STRUCTURE. _qa-sample
 * answered "what teal is the reference"; this answers "how THICK is the
 * reference's block, how far does its shadow reach, and how does it decay" —
 * which is what elevation actually is.
 *
 * METHOD — one algorithm, run on both images, so the comparison is honest.
 *
 *  1. TILE PITCH is measured, never assumed: the coins sit on tile centres, so
 *     the autocorrelation of the gold-pixel row/column projection peaks at the
 *     pitch. Reported for both images with its runner-up lags, so a wrong pitch
 *     is visible rather than silent. (Ours is cross-checked against the engine's
 *     own dscale*TILE — if those two disagree the instrument is wrong, not the
 *     board.)
 *
 *  2. ALIGNED EDGE PROFILE. A single hand-placed column is what produced the
 *     untrustworthy numbers this round exists to replace. Instead: find EVERY
 *     column where a block face ends over open corridor, align all of them on
 *     that edge, and average. Hundreds of edges, so one coin or one sprite in
 *     one column cannot move the answer.
 *
 *     A window is REJECTED if it contains any gold (coins corrupt a floor
 *     reading) or any pixel outside the teal/floor gamut (that is a sprite —
 *     the hunters, the player and the volt gate all fail the gamut test, which
 *     is how sprites are kept out of a board measurement).
 *
 *  3. From the averaged profile, three numbers per image:
 *       thickness band  the run below the face that is still BLOCK MATERIAL —
 *                       chromatic teal, darker than the face. In tile fractions,
 *                       so a 112px reference tile and a 24px shipped tile compare.
 *       shadow extent   from the end of the thickness to where luminance
 *                       recovers to within 10% of the open floor.
 *       falloff         luminance at +0.25 / +0.50 / +0.75 / +1.00 tile past the
 *                       block edge, as a fraction of the drop — the decay shape.
 *
 *  4. Two safety metrics the tuning must not break:
 *       corridor floor  the darkest pixel inside every one-tile corridor run
 *                       bounded by facing walls. This is the "did the corridors
 *                       close up" gate.
 *       coin contrast   WCAG ratio of the coin face against the corridor floor
 *                       it sits on. Gold on near-black is how money reads.
 *
 * Usage: node _qa-depth-audit.mjs [port]
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

const ROOT = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.argv[2] || 5195);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
};
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    let rel = decodeURIComponent(url.pathname);
    if (rel === '/' || rel === '') rel = '/index.html';
    const file = join(ROOT, normalize(rel).replace(/^([/\\])+/, ''));
    if (!file.startsWith(ROOT)) { res.writeHead(403).end('forbidden'); return; }
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(body);
  } catch { res.writeHead(404).end('not found'); }
}).listen(PORT);

/* ── the analysis, as a string so it runs page-side on both images ──────────
 * Everything below is evaluated in the browser. `IMG` is {data,W,H}. */
const LIB = `
const lum = (r,g,b) => 0.2126*r + 0.7152*g + 0.0722*b;
const lin = (v) => { v/=255; return v <= 0.04045 ? v/12.92 : Math.pow((v+0.055)/1.055, 2.4); };
const relLum = (r,g,b) => 0.2126*lin(r) + 0.7152*lin(g) + 0.0722*lin(b);
const ratio = (a,b) => { const A=relLum(...a), B=relLum(...b); return +(((Math.max(A,B)+0.05)/(Math.min(A,B)+0.05))).toFixed(2); };

/* GOLD. Loose on purpose: it also has to catch JPEG ringing around a coin,
 * because a window that clips a coin's fringe is not a floor reading. */
const isGold = (r,g,b) => (r - b) > 40 && r > 90;
/* THE TEAL/FLOOR GAMUT — the board's whole material ramp, pit -> floor -> mass
 * -> face -> lit rim, and nothing else. Every hunter, the player and the volt
 * gate fall outside it, which is how sprites stay out of a board measurement. */
const inGamut = (r,g,b) => b >= r && (b - r) >= 0.5*b && g <= 1.12*b + 8 && lum(r,g,b) <= 175;

function px(IMG, x, y) { const i = (y*IMG.W + x)*4; return [IMG.data[i], IMG.data[i+1], IMG.data[i+2]]; }

/* THE HORIZONTAL AXIS FOR FREE. The shadow is offset down AND right, so dx has
 * to be measured too — and the same edge-profile code measures it if the image
 * is transposed first: a block's RIGHT edge becomes its BOTTOM edge. One
 * algorithm, two axes, no second implementation to get subtly wrong. */
/* And the TOP edge by flipping vertically: a block's top edge becomes a bottom
 * edge, so the same profiler reads the LIT LIP — the third band of the
 * elevation ladder, and the one the eye reads first. */
function flipY(IMG) {
  const out = new Uint8ClampedArray(IMG.W*IMG.H*4);
  for (let y = 0; y < IMG.H; y++) {
    const s = y*IMG.W*4, d = (IMG.H-1-y)*IMG.W*4;
    for (let i = 0; i < IMG.W*4; i++) out[d+i] = IMG.data[s+i];
  }
  return { data: out, W: IMG.W, H: IMG.H };
}

function transpose(IMG) {
  const W = IMG.H, H = IMG.W, out = new Uint8ClampedArray(W*H*4);
  for (let y = 0; y < IMG.H; y++) for (let x = 0; x < IMG.W; x++) {
    const s = (y*IMG.W + x)*4, d = (x*W + y)*4;
    out[d]=IMG.data[s]; out[d+1]=IMG.data[s+1]; out[d+2]=IMG.data[s+2]; out[d+3]=255;
  }
  return { data: out, W, H };
}

/* ── 1. TILE PITCH, from the coin LATTICE ──────────────────────────────────
 *
 * The first version of this used autocorrelation of the gold row/column
 * projection and it was WRONG on both images, in opposite directions: the
 * reference's coins sit only in corridor rows, so the row projection's
 * strongest period is TWO tiles (it returned 227 for a 113px tile); ours
 * returned 94 because our maze's vertical corridors happen to repeat every
 * four tiles and that beat is stronger than the tile itself.
 *
 * Coin CENTROIDS cannot lie the same way: two coins in the same corridor are
 * exactly one tile apart. Label the gold blobs, take each blob's nearest
 * neighbour, and read the low quartile of those distances — orthogonal
 * neighbours dominate, and the quartile discards the diagonal (1.41 t) and
 * across-a-wall (2 t) cases. Cross-checked on ours against dscale*TILE, which
 * the engine knows exactly; if those two disagree the instrument is broken. */
function pitch(IMG, rect) {
  const W = rect.w, H = rect.h;
  const mask = new Uint8Array(W*H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const [r,g,b] = px(IMG, rect.x+x, rect.y+y);
    if (isGold(r,g,b)) mask[y*W+x] = 1;
  }
  const seen = new Uint8Array(W*H), cents = [];
  const qx = new Int32Array(W*H), qy = new Int32Array(W*H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!mask[y*W+x] || seen[y*W+x]) continue;
    let head = 0, tail = 0, sx = 0, sy = 0, n = 0;
    qx[tail]=x; qy[tail]=y; tail++; seen[y*W+x]=1;
    while (head < tail) {
      const cx = qx[head], cy = qy[head]; head++;
      sx += cx; sy += cy; n++;
      for (let dy=-1; dy<=1; dy++) for (let dx=-1; dx<=1; dx++) {
        const nx=cx+dx, ny=cy+dy;
        if (nx<0||ny<0||nx>=W||ny>=H) continue;
        if (!mask[ny*W+nx] || seen[ny*W+nx]) continue;
        seen[ny*W+nx]=1; qx[tail]=nx; qy[tail]=ny; tail++;
      }
    }
    if (n >= 12) cents.push([sx/n, sy/n, n]);
  }
  const nn = [];
  for (let i = 0; i < cents.length; i++) {
    let bestD = Infinity;
    for (let j = 0; j < cents.length; j++) {
      if (i===j) continue;
      const d = Math.hypot(cents[i][0]-cents[j][0], cents[i][1]-cents[j][1]);
      if (d < bestD) bestD = d;
    }
    if (isFinite(bestD)) nn.push(bestD);
  }
  nn.sort((a,b)=>a-b);
  const q = (p) => nn.length ? +nn[Math.min(nn.length-1, Math.floor(nn.length*p))].toFixed(2) : null;
  return { blobs: cents.length, nnP10: q(0.10), nnP25: q(0.25), nnMedian: q(0.50), nnP75: q(0.75), pitch: q(0.25), cents };
}

/* ── the playfield: the bounding box of the coin lattice, plus a tile ───────*/
function playfield(IMG, pad) {
  let x0=1e9,y0=1e9,x1=-1,y1=-1;
  for (let y = 0; y < IMG.H; y++) for (let x = 0; x < IMG.W; x++) {
    const [r,g,b] = px(IMG,x,y);
    if (isGold(r,g,b)) { if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; }
  }
  x0=Math.max(0,x0-pad); y0=Math.max(0,y0-pad);
  x1=Math.min(IMG.W-1,x1+pad); y1=Math.min(IMG.H-1,y1+pad);
  return { x:x0, y:y0, w:x1-x0+1, h:y1-y0+1 };
}

/* ── 2. the aligned edge profile ───────────────────────────────────────────*/
function edgeProfile(IMG, rect, P) {
  /* Otsu over the board interior gives the face/not-face split without me
   * choosing a threshold by eye. */
  const hist = new Uint32Array(256); let tot = 0;
  for (let y = 0; y < rect.h; y+=2) for (let x = 0; x < rect.w; x+=2) {
    const [r,g,b] = px(IMG, rect.x+x, rect.y+y);
    if (isGold(r,g,b)) continue;
    hist[Math.min(255, Math.round(lum(r,g,b)))]++; tot++;
  }
  let sum=0; for (let i=0;i<256;i++) sum += i*hist[i];
  let sumB=0, wB=0, best=-1, thr=0;
  for (let i=0;i<256;i++){ wB+=hist[i]; if(!wB) continue; const wF=tot-wB; if(!wF) break;
    sumB += i*hist[i]; const mB=sumB/wB, mF=(sum-sumB)/wF, v=wB*wF*(mB-mF)*(mB-mF);
    if (v>best){best=v; thr=i;} }
  /* the FACE is the bright cluster; nudge the threshold up so the anti-aliased
   * shoulder and the darker thickness band both land OUTSIDE the face mask. */
  const faceThr = thr + (255-thr)*0.10;

  /* THE WINDOW STOPS AT 0.92 OF A TILE. Version 1 ran to +1.40 and its "open
   * floor" was therefore read off the NEXT BLOCK'S LIT RIM — it reported our
   * floor at L=119 when the real corridor floor is L=29. Both mazes run
   * one-tile corridors, so anything past ~0.95 t below an edge is the next
   * block, not floor. */
  const F0 = -0.60, F1 = 0.92, STEP = 0.02;
  const nBins = Math.round((F1-F0)/STEP)+1;
  const acc = new Float64Array(nBins*3), cnt = new Float64Array(nBins);
  let edges = 0, rejGold = 0, rejGamut = 0;

  const isFace = (x,y) => { const [r,g,b]=px(IMG,x,y); return !isGold(r,g,b) && lum(r,g,b) >= faceThr; };

  for (let x = rect.x + 2; x < rect.x + rect.w - 2; x++) {
    let run = 0;
    for (let y = rect.y + 2; y < rect.y + rect.h - 2; y++) {
      if (isFace(x,y)) { run++; continue; }
      const y0 = y - 1;
      const ok = run >= P*0.45;
      run = 0;
      if (!ok) continue;
      /* a real corridor below: no face for 0.95 of a tile */
      let clear = true;
      for (let k = 1; k <= Math.round(P*0.95); k++) {
        if (y0+k >= rect.y+rect.h-2) { clear = false; break; }
        if (isFace(x, y0+k)) { clear = false; break; }
      }
      if (!clear) continue;
      /* the window must be clean: no gold, and everything on the board's own
       * material ramp. 3 stray pixels allowed for JPEG ringing. */
      const yA = Math.round(y0 + F0*P), yB = Math.round(y0 + F1*P);
      if (yA < rect.y || yB >= rect.y+rect.h) continue;
      let gold = false, off = 0;
      for (let yy = yA; yy <= yB; yy++) {
        const [r,g,b] = px(IMG, x, yy);
        if (isGold(r,g,b)) { gold = true; break; }
        if (!inGamut(r,g,b)) off++;
      }
      if (gold) { rejGold++; continue; }
      if (off > 3) { rejGamut++; continue; }
      for (let i = 0; i < nBins; i++) {
        const yy = Math.round(y0 + 0.5 + (F0 + i*STEP)*P);
        if (yy < 0 || yy >= IMG.H) continue;
        const [r,g,b] = px(IMG, x, yy);
        acc[i*3] += r; acc[i*3+1] += g; acc[i*3+2] += b; cnt[i]++;
      }
      edges++;
    }
  }
  const prof = [];
  for (let i = 0; i < nBins; i++) {
    if (!cnt[i]) { prof.push(null); continue; }
    const r = acc[i*3]/cnt[i], g = acc[i*3+1]/cnt[i], b = acc[i*3+2]/cnt[i];
    prof.push({ f: +(F0 + i*STEP).toFixed(2), r:+r.toFixed(1), g:+g.toFixed(1), b:+b.toFixed(1),
                L: +lum(r,g,b).toFixed(1), teal: +(((g+b)/2)-r).toFixed(1) });
  }
  return { faceThr:+faceThr.toFixed(1), otsu:thr, edges, rejGold, rejGamut, prof };
}

/* Derive the numbers from the averaged profile.
 *
 * 'open' is the UNSHADOWED corridor floor, measured independently by safety()
 * over the whole board (the 90th percentile of chromatically-floor corridor
 * pixels), NOT read off this profile — every pixel in this profile is under a
 * block and therefore in shadow by construction, so the profile cannot supply
 * its own baseline. */
function bands(prof, open) {
  const at = (f) => prof.find(p => p && Math.abs(p.f - f) < 0.011) || null;
  const face = prof.filter(p => p && p.f >= -0.45 && p.f <= -0.15);
  const Lface = face.reduce((a,c)=>a+c.L,0)/face.length;
  const Tface = face.reduce((a,c)=>a+c.teal,0)/face.length;
  const Lfloor = open.L, Tfloor = open.teal;
  /* face ends where luminance has fallen 15% of the way to the floor */
  const faceEndL = Lface - 0.15*(Lface - Lfloor);
  let fFaceEnd = 0;
  for (const p of prof) { if (p && p.f > -0.15 && p.L < faceEndL) { fFaceEnd = p.f; break; } }
  /* the thickness band is still BLOCK MATERIAL: chromatic teal well above the
   * floor's. Ends where teal falls to 35% of the way from floor to face. */
  const tealEnd = Tfloor + 0.35*(Tface - Tfloor);
  let fMassEnd = fFaceEnd;
  for (const p of prof) { if (p && p.f > fFaceEnd && p.teal < tealEnd) { fMassEnd = p.f; break; } }
  const Lmass = (() => { const seg = prof.filter(p=>p && p.f>fFaceEnd && p.f<fMassEnd); return seg.length ? seg.reduce((a,c)=>a+c.L,0)/seg.length : null; })();
  /* the shadow: minimum past the thickness, and where it recovers to 90% of
   * the open floor. 'null' extent means it never recovers inside the corridor —
   * a real finding, printed as such rather than silently clamped. */
  const past = prof.filter(p => p && p.f >= fMassEnd);
  const Lmin = Math.min(...past.map(p=>p.L));
  const fMin = (past.find(p=>p.L===Lmin)||{}).f;
  const recTo = Lfloor - 0.10*(Lfloor - Lmin);
  let fRec = null;
  for (const p of past) { if (p.f > fMin && p.L >= recTo) { fRec = p.f; break; } }
  /* DEPTH OF SHADOW at fixed offsets, as a fraction of the open floor: 1.00 is
   * unshadowed floor, 0.50 is a floor darkened by half. Absolute L printed too,
   * because a ratio against a moving baseline is how a report lies. */
  const dep = (f) => { const p = at(f); return p ? { L:p.L, ofFloor:+(p.L/Lfloor).toFixed(2) } : null; };
  return {
    Lface:+Lface.toFixed(1), Lmass: Lmass===null?null:+Lmass.toFixed(1),
    Lmin:+Lmin.toFixed(1), Lfloor:+Lfloor.toFixed(1),
    Tface:+Tface.toFixed(1), Tfloor:+Tfloor.toFixed(1),
    faceEndAt:+fFaceEnd.toFixed(2), massEndAt:+fMassEnd.toFixed(2),
    thicknessTiles: +(fMassEnd - fFaceEnd).toFixed(3),
    shadowMinAt: fMin, shadowRecoversAt: fRec,
    shadowExtentTiles: fRec===null ? null : +(fRec - fMassEnd).toFixed(3),
    shadowMinOfFloor: +(Lmin/Lfloor).toFixed(2),
    falloff: { '+0.20': dep(0.20), '+0.35': dep(0.34), '+0.50': dep(0.50), '+0.70': dep(0.70), '+0.90': dep(0.90) },
    ladder: { face:+Lface.toFixed(1), thickness: Lmass===null?null:+Lmass.toFixed(1), shadowMin:+Lmin.toFixed(1), floor:+Lfloor.toFixed(1),
              faceOverFloor: +(Lface/(Lfloor||1)).toFixed(2), faceOverThickness: Lmass?+(Lface/Lmass).toFixed(2):null,
              thicknessOverFloor: Lmass?+(Lmass/(Lfloor||1)).toFixed(2):null },
  };
}

/* ── 4. corridors + coin contrast ──────────────────────────────────────────*/
function safety(IMG, rect, P, faceThr, cents) {
  const isFace = (x,y) => { const [r,g,b]=px(IMG,x,y); return !isGold(r,g,b) && lum(r,g,b) >= faceThr; };
  const mins = [], ranges = [], dark = [], board = [], corridorPx = [];
  for (let y = rect.y+2; y < rect.y+rect.h-2; y++) {
    let x = rect.x+2;
    while (x < rect.x+rect.w-2) {
      if (!isFace(x,y)) { x++; continue; }
      let e = x+1; while (e < rect.x+rect.w-2 && !isFace(e,y)) e++;
      const len = e - (x+1);
      if (len >= P*0.5 && len <= P*1.35 && e < rect.x+rect.w-2) {
        let lo = 1e9, loBoard = 1e9, gold = false; const run = [];
        for (let xx = x+1; xx < e; xx++) {
          const [r,g,b] = px(IMG,xx,y);
          if (isGold(r,g,b)) { gold = true; break; }
          const L = lum(r,g,b); if (L < lo) lo = L;
          /* THE BOARD CANNOT DRAW ANYTHING DARKER THAN PAL.pit (L 6.0), so a
           * corridor pixel below that is not the board — it is a sprite or an
           * overlay lying on it. The first version of this reported a darkest
           * corridor pixel of L=0 on BOTH the before and after boards, and the
           * coordinates turned out to be the hunters' black visor bars in the
           * pen. A "corridors went black" gate that is really measuring a
           * hunter's face cannot answer the question it was built for. */
          if (L >= 5.5 && L < loBoard) loBoard = L;
          run.push([r,g,b]);
        }
        if (!gold && lo < 1e9) {
          let hi = -1; for (const c of run) { const L = lum(...c); if (L > hi) hi = L; }
          mins.push(+lo.toFixed(1)); ranges.push(+(hi-lo).toFixed(1));
          if (loBoard < 1e9) board.push(+loBoard.toFixed(1));
          /* WHERE the darkest pixels are, not just how dark. A board-wide min
           * of L=0 on a board whose darkest ink is PAL.pit (L=6) is not a
           * corridor going black, it is the instrument scanning across the
           * banner plate — and a report that quotes the number without the
           * coordinate cannot tell those two apart. */
          if (lo < 8) { let bx = x+1; for (let xx = x+1; xx < e; xx++) if (lum(...px(IMG,xx,y)) === lo) { bx = xx; break; }
                        dark.push({ L: +lo.toFixed(1), x: bx - rect.x, y: y - rect.y }); }
          for (const c of run) corridorPx.push(c);
        }
      }
      x = e;
    }
  }
  mins.sort((a,b)=>a-b); ranges.sort((a,b)=>a-b); board.sort((a,b)=>a-b);
  const q = (a,p) => a.length ? a[Math.min(a.length-1, Math.floor(a.length*p))] : null;
  const med = (arr, i) => { const v = arr.map(c=>c[i]).sort((a,b)=>a-b); return v[Math.floor(v.length/2)]; };
  const rgbOf = (arr) => arr.length ? [med(arr,0), med(arr,1), med(arr,2)] : [0,0,0];
  const floorRGB = rgbOf(corridorPx);
  /* THE OPEN FLOOR — the corridor as it looks where nothing is shadowing it.
   * Block material (the thickness band) can leak into a corridor row, and it is
   * far more chromatic than floor, so drop the top 40% by teal first, then take
   * the 90th percentile of luminance of what is left. */
  const byTeal = corridorPx.slice().sort((a,b) => (((a[1]+a[2])/2)-a[0]) - (((b[1]+b[2])/2)-b[0]));
  const floorOnly = byTeal.slice(0, Math.max(1, Math.floor(byTeal.length*0.60)));
  const byL = floorOnly.slice().sort((a,b) => lum(...a) - lum(...b));
  const openIdx = Math.min(byL.length-1, Math.floor(byL.length*0.90));
  const openRGB = byL[openIdx] || [0,0,0];
  /* the coin FACE, not its dark seat: gold and bright */
  const coin = [];
  for (let y = rect.y; y < rect.y+rect.h; y++) for (let x = rect.x; x < rect.x+rect.w; x++) {
    const [r,g,b] = px(IMG,x,y);
    if (isGold(r,g,b) && lum(r,g,b) > 110) coin.push([r,g,b]);
  }
  const coinRGB = rgbOf(coin);
  /* THE FLOOR A COIN ACTUALLY SITS ON: the annulus just outside each coin.
   * This is the pair a player's eye judges, not a board-wide median. */
  const ring = [];
  for (const [cx, cy, n] of cents) {
    const rad = Math.sqrt(n/Math.PI);
    for (let a = 0; a < 24; a++) {
      const th = a/24*Math.PI*2;
      for (const k of [1.55, 1.85]) {
        const x = Math.round(rect.x + cx + Math.cos(th)*rad*k), y = Math.round(rect.y + cy + Math.sin(th)*rad*k);
        if (x < 0 || y < 0 || x >= IMG.W || y >= IMG.H) continue;
        const [r,g,b] = px(IMG,x,y);
        if (isGold(r,g,b) || !inGamut(r,g,b)) continue;
        ring.push([r,g,b]);
      }
    }
  }
  const ringRGB = rgbOf(ring);
  return {
    corridorRuns: mins.length,
    corridorDarkest: mins[0] ?? null, corridorP05: q(mins,0.05), corridorMedian: q(mins,0.50),
    /* A corridor that has CLOSED UP is not just dark, it is FLAT — a uniform
     * pool with no gradient left in it. Range (max-min inside one corridor run)
     * is what separates "shadowed" from "mush", and it is the metric that would
     * have caught the blur-2.6 disaster instead of the eye. */
    corridorRangeP05: q(ranges,0.05), corridorRangeMedian: q(ranges,0.50),
    darkSpots: dark.sort((a,b)=>a.L-b.L).slice(0,4), darkSpotCount: dark.length,
    boardDarkest: board[0] ?? null, boardP05: q(board,0.05), boardMedian: q(board,0.50),
    corridorFloorRGB: floorRGB, openFloorRGB: openRGB, coinFaceRGB: coinRGB, coinRingRGB: ringRGB,
    openFloor: { L: +lum(...openRGB).toFixed(1), teal: +(((openRGB[1]+openRGB[2])/2)-openRGB[0]).toFixed(1) },
    coinVsFloorContrast: ratio(coinRGB, floorRGB),
    coinVsRingContrast: ratio(coinRGB, ringRGB),
    coinVsFloorL: { coin:+lum(...coinRGB).toFixed(1), floor:+lum(...floorRGB).toFixed(1), ring:+lum(...ringRGB).toFixed(1) },
  };
}

function analyse(IMG, label, knownPitch) {
  const rect = playfield(IMG, 0);
  const p = pitch(IMG, rect);
  const P = knownPitch || p.pitch;
  const e = edgeProfile(IMG, rect, P);
  const s = safety(IMG, rect, P, e.faceThr, p.cents || []);
  return { label, size:[IMG.W,IMG.H], rect, pitchMeasured:p, pitchUsed:P,
           faceThr:e.faceThr, edgesSampled:e.edges, rejected:{gold:e.rejGold, gamut:e.rejGamut},
           bands: bands(e.prof, s.openFloor), safety: s,
           profile: e.prof.filter(p2 => p2 && Math.round(p2.f*100) % 5 === 0),
           profileFull: e.prof.filter(p2 => p2) };
}
`;

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, args: ['--no-sandbox', '--force-color-profile=srgb', '--disable-lcd-text', '--hide-scrollbars'],
});
const page = await browser.newPage();
/* The board's depth is now scale-invariant BY CONSTRUCTION (withShadow scales
 * by dscale), so it has to be measured at more than one scale or that claim is
 * just a claim: `node _qa-depth-audit.mjs 5195 ours pixel7`. */
const VP = process.argv.includes('pixel7')
  ? { width: 412, height: 915, deviceScaleFactor: 3, isMobile: true, hasTouch: true }
  : process.argv.includes('iphone')
  ? { width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true }
  : { width: 1440, height: 900, deviceScaleFactor: 1 };
await page.setViewport(VP);
if (VP.isMobile) {
  const cdp = await page.createCDPSession();
  await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'hover', value: 'none' }, { name: 'pointer', value: 'coarse' }] });
}
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 800));

const out = await page.evaluate(`(async () => {
  ${LIB}
  const grab = (cv) => { const x = cv.getContext('2d'); const d = x.getImageData(0,0,cv.width,cv.height);
    return { data: d.data, W: cv.width, H: cv.height }; };
  /* OURS — read the live canvas directly. No screenshot round-trip, no
   * re-encode, no page chrome to locate. */
  const cv = document.querySelector('canvas');
  const ours = grab(cv);
  const ourPitch = SwoobahGame.VIEW.scale() * SwoobahGame.VIEW.TILE;
  /* THE REFERENCE — same code, same page. */
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload=()=>res(i); i.onerror=rej;
    i.src = '/output/concept-art/32-premium-2d.jpg'; });
  const rc = document.createElement('canvas'); rc.width = img.naturalWidth; rc.height = img.naturalHeight;
  rc.getContext('2d').drawImage(img, 0, 0);
  const ref = grab(rc);
  const O = analyse(ours, 'ours desktop live canvas', ourPitch);
  const OH = analyse(transpose(ours), 'ours RIGHT edges', ourPitch);
  const OT = analyse(flipY(ours), 'ours TOP edges (the lit lip)', ourPitch);
  /* OURS-ONLY MODE. The reference does not change between tuning iterations and
   * it is 3.9 Mpx; measuring it every round turns a 20 s loop into a 4 min one,
   * and a slow instrument is an instrument that stops being run. */
  if (${process.argv.includes('ours') ? 'true' : 'false'}) return { ours: O, oursH: OH, oursT: OT, ourEnginePitch: +ourPitch.toFixed(2) };
  const R = analyse(ref, 'reference 32-premium-2d.jpg', null);
  return {
    ref: R, ours: O,
    refH: analyse(transpose(ref), 'reference RIGHT edges', R.pitchUsed),
    refT: analyse(flipY(ref), 'reference TOP edges (the lit lip)', R.pitchUsed),
    oursH: OH, oursT: OT,
    ourEnginePitch: +ourPitch.toFixed(2),
  };
})()`);

await browser.close();
server.close();

const fmt = (a) => {
  const b = a.bands, s = a.safety;
  console.log(`\n== ${a.label}   ${a.size.join('x')}   playfield ${a.rect.w}x${a.rect.h} @ ${a.rect.x},${a.rect.y}`);
  const pm = a.pitchMeasured;
  console.log(`   tile pitch  used ${Number(a.pitchUsed).toFixed(2)}px   from ${pm.blobs} coin blobs   nn p10/p25/med/p75 ${pm.nnP10}/${pm.nnP25}/${pm.nnMedian}/${pm.nnP75}`);
  console.log(`   edges       ${a.edgesSampled} sampled   rejected gold ${a.rejected.gold} gamut ${a.rejected.gamut}   faceThr L=${a.faceThr}`);
  console.log(`   THICKNESS   ${b.thicknessTiles} tiles  (face ends ${b.faceEndAt}t, material ends ${b.massEndAt}t)`);
  console.log(`   SHADOW      min L ${b.Lmin} (${b.shadowMinOfFloor} of open floor) at ${b.shadowMinAt}t   recovers at ${b.shadowRecoversAt}t   extent ${b.shadowExtentTiles} tiles`);
  console.log(`   FALLOFF     ` + Object.entries(b.falloff).map(([k,v])=>v?`${k}t L${v.L}(${v.ofFloor})`:`${k}t -`).join('  ') + `   (x of open floor; 1.00 = unshadowed)`);
  console.log(`   LADDER      face ${b.ladder.face}  thickness ${b.ladder.thickness}  shadowMin ${b.ladder.shadowMin}  openFloor ${b.ladder.floor}`);
  console.log(`               face/floor ${b.ladder.faceOverFloor}x   face/thickness ${b.ladder.faceOverThickness}x   thickness/floor ${b.ladder.thicknessOverFloor}x`);
  console.log(`   CORRIDORS   ${s.corridorRuns} runs   darkest L ${s.corridorDarkest}  p05 ${s.corridorP05}  median ${s.corridorMedian}   range p05 ${s.corridorRangeP05} median ${s.corridorRangeMedian}`);
  console.log(`   BOARD ONLY  darkest L ${s.boardDarkest}  p05 ${s.boardP05}  median ${s.boardMedian}   (pixels >= PAL.pit's L 6.0)`);
  console.log(`   sub-pit     ${s.darkSpotCount} px, e.g. ${JSON.stringify(s.darkSpots)} — sprites/overlays, not board ink`);
  console.log(`   COINS       face rgb(${s.coinFaceRGB}) L ${s.coinVsFloorL.coin}`);
  console.log(`               vs corridor median rgb(${s.corridorFloorRGB}) L ${s.coinVsFloorL.floor} -> ${s.coinVsFloorContrast}:1`);
  console.log(`               vs its own ring   rgb(${s.coinRingRGB}) L ${s.coinVsFloorL.ring} -> ${s.coinVsRingContrast}:1`);
  console.log(`   PROFILE     ` + a.profile.filter(p=>p.f>=-0.3 && p.f<=0.9).map(p=>`${p.f}:${p.L}`).join(' '));
};
if (out.ref) fmt(out.ref);
fmt(out.ours);
const fmtH = (a) => {
  const b = a.bands;
  console.log(`\n== ${a.label}   ${a.edgesSampled} edges`);
  console.log(`   THICKNESS   ${b.thicknessTiles} tiles   SHADOW min L ${b.Lmin} (${b.shadowMinOfFloor} of floor) at ${b.shadowMinAt}t   recovers ${b.shadowRecoversAt}t`);
  console.log(`   PROFILE     ` + a.profile.filter(p=>p.f>=-0.3 && p.f<=0.9).map(p=>`${p.f}:${p.L}`).join(' '));
};
if (out.refH) fmtH(out.refH);
fmtH(out.oursH);
/* THE LIT LIP. Flipping maps a block's TOP edge onto the profiler's bottom-edge
 * case, so the axis reverses: f > 0 is the open air ABOVE the block and f < 0
 * walks DOWN INTO the face. The lip is therefore the bright run just BELOW 0,
 * and the body is the plateau further in. */
const lip = (a) => {
  const inside = a.profileFull.filter(p => p.f >= -0.50 && p.f <= -0.02);
  const peak = inside.reduce((m,p) => p.L > m.L ? p : m, inside[0]);
  const body = a.profileFull.filter(p => p.f >= -0.58 && p.f <= -0.50);
  const Lbody = body.reduce((s,p)=>s+p.L,0)/body.length;
  const half = (peak.L + Lbody)/2;
  /* width = how far the lip stays above half its own height. A CHAMFER is
   * narrow and hard; a GLOW is wide and soft, and reads as vector clip-art. */
  let end = peak.f;
  for (const p of inside) { if (p.f < peak.f && p.L < half) { end = p.f; break; } }
  console.log(`\n== ${a.label}   ${a.edgesSampled} edges`);
  console.log(`   LIP         peak L ${peak.L} at ${peak.f}t   body L ${Lbody.toFixed(1)}   lip/body ${(peak.L/Lbody).toFixed(2)}x   half-height width ${Math.abs(end-peak.f).toFixed(2)}t`);
  console.log(`   PROFILE     ` + a.profileFull.filter(p=>p.f>=-0.40 && p.f<=0.10).map(p=>`${p.f}:${p.L}`).join(' '));
  return { peak: peak.L, at: peak.f, body:+Lbody.toFixed(1), ratio:+(peak.L/Lbody).toFixed(2), width:+Math.abs(end-peak.f).toFixed(2) };
};
const lipRef = out.refT ? lip(out.refT) : null;
const lipOurs = lip(out.oursT);
console.log(`\n   engine dscale*TILE = ${out.ourEnginePitch}px (cross-check on ours)`);

/* THE TARGETS. Frozen from the full reference pass so an ours-only run still
 * prints what it is aiming at. Reproduce with `node _qa-depth-audit.mjs` (no
 * `ours` argument), which re-measures the jpg from scratch. */
const REF = { thicknessTiles: 0.30, shadowMinOfFloor: 0.65, shadowRecoversAt: 0.64,
              faceOverFloor: 3.93, thicknessOverFloor: 2.43, faceOverThickness: 1.62,
              openFloor: 23.0, face: 90.4, coinRing: 10.08,
              corridorMedian: 14.5, corridorRangeMedian: 56.9, hShadowMinOfFloor: 0.80 };
const rb = out.ref ? out.ref.bands : null, ob = out.ours.bands;
const row = (name, refV, ourV, unit) =>
  console.log(`   ${name.padEnd(14)} ref ${String(refV).padEnd(7)} ours ${String(ourV).padEnd(7)} ${unit || ''}`);
console.log('\n== REFERENCE vs OURS');
row('thickness', rb ? rb.thicknessTiles : REF.thicknessTiles, ob.thicknessTiles, 'tiles');
row('shadow min', rb ? rb.shadowMinOfFloor : REF.shadowMinOfFloor, ob.shadowMinOfFloor, 'x open floor');
row('shadow ends', rb ? rb.shadowRecoversAt : REF.shadowRecoversAt, ob.shadowRecoversAt, 'tiles below edge');
row('face/floor', rb ? rb.ladder.faceOverFloor : REF.faceOverFloor, ob.ladder.faceOverFloor, 'x');
row('thick/floor', rb ? rb.ladder.thicknessOverFloor : REF.thicknessOverFloor, ob.ladder.thicknessOverFloor, 'x');
row('face/thick', rb ? rb.ladder.faceOverThickness : REF.faceOverThickness, ob.ladder.faceOverThickness, 'x');
row('open floor L', rb ? rb.ladder.floor : REF.openFloor, ob.ladder.floor, '');
row('face L', rb ? rb.ladder.face : REF.face, ob.ladder.face, '');
row('coin/ring', out.ref ? out.ref.safety.coinVsRingContrast : REF.coinRing, out.ours.safety.coinVsRingContrast, ':1');
row('corridor med', out.ref ? out.ref.safety.corridorMedian : REF.corridorMedian, out.ours.safety.corridorMedian, 'L');
row('corridor range', out.ref ? out.ref.safety.corridorRangeMedian : REF.corridorRangeMedian, out.ours.safety.corridorRangeMedian, 'L (flat = closed up)');
row('right shadow', out.refH ? out.refH.bands.shadowMinOfFloor : REF.hShadowMinOfFloor, out.oursH.bands.shadowMinOfFloor, 'x open floor');
row('lip width', lipRef ? lipRef.width : REF.lipWidth, lipOurs.width, 'tiles');
row('lip/body', lipRef ? lipRef.ratio : REF.lipRatio, lipOurs.ratio, 'x');
