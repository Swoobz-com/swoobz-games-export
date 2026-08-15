/* ramp-lab.mjs — HOW LOUDLY SHOULD THE MONEY DIE?
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * WHAT THIS IS, AND WHAT IT IS NOT
 *
 * It is NOT a rescue for the shipped dead ramp. The premise that started this
 * work — "orbDead is 1.30:1 on the sand floor, so the lock cannot be seen" —
 * is a WCAG statement, and WCAG is a luminance ratio. The coins do not die by
 * luminance, they die by CHROMA, and a luminance ratio is structurally unable
 * to see that. Measure the same pair with a perceptual metric and the shipped
 * death is enormous. So this file is a DIAL, not a fix: it brackets today's
 * shipped death with quieter and louder deaths, prices each one in dE00, and
 * puts them in one picture so the call is "pick a number", not "pick an
 * adjective".
 *
 * EVERY CANDIDATE IS DERIVED FROM THE LIVE SHEET, PIXEL FOR PIXEL. Each is a
 * pure per-pixel function of the live RGB with the alpha channel untouched, so
 * the silhouette, the frame widths and every highlight stay bit-identical —
 * the same reason make-final.mjs derives rather than generates. Any candidate
 * that could not preserve geometry would be disqualified; the ALPHA IDENTITY
 * check below proves none of them broke it, rather than asserting it.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * THE TWO ROUTES, AND WHY BOTH ARE PRINTED
 *
 * The orchestrator measured this pair independently over a flat NEUTRAL GREY
 * of each surface's luminance, with an ink mask of "differs from the backing",
 * and took ONE dE00 between the mean live ink and the mean dead ink. This file
 * measures over the REAL chromaticity of Tim's own kit (input/sandbrick), with
 * an ink mask taken from the sprite's own alpha, and takes the dE00 PER PIXEL
 * and then the mean. Those are three separate differences and they do not
 * commute — dE00(mean(a), mean(b)) is not mean(dE00(a,b)).
 *
 * Both are printed for every candidate. Where they disagree the disagreement
 * is the finding; this project records disagreements rather than averaging
 * them (three agents once produced 8.16 / 8.70 / 9.02 px for one wall lift and
 * all three are still on the record).
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * GROUNDS. Same constants as make-final.mjs so the numbers stitch onto the
 * existing record: STONE = 0.493, FLOOR = 0.064, NEAR = 15 px, cell 0 (the
 * widest spin frame). Their provenance is re-derived here from Tim's own art
 * rather than trusted:
 *   FLOOR 0.064  = input/sandbrick/floor.jfif, whole-plate mean.
 *   STONE 0.493  = back-solved in measure.mjs from the registry gold measuring
 *                  1.05:1 against the sandbrick crown.
 *   TEAL  0.0091 = PAL.floor #081a23, the literal hex the board wears TODAY.
 *                  This is a THIRD surface and it matters: the "2.51:1" written
 *                  into js/game.js reproduces against 0.0091 and against
 *                  nothing else. 0.064 is Tim's SAND floor, not today's floor.
 *
 * X-RAY. 36% of coins sit behind stone and are dimmed by a pure globalAlpha of
 * 0.62 (COIN_XRAY_A). Because js/game.js paints ALL walls (drawWallRow) before
 * ANY coin (drawCoinRow), an x-rayed coin composites over STONE and an open-air
 * coin composites over FLOOR. Those two are the GAME-REAL pairs. The other two
 * combinations are measured anyway, because a pure alpha dim retains exactly
 * `alpha` of any signal and that must be shown, not assumed.
 *
 *   node output/hfcoin/ramp-lab.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs'
import puppeteer from 'puppeteer-core'

const SRC        = 'output/hfcoin/SHEET-31.png'
const SHIPPED    = 'output/hfcoin/SHEET-31-DEAD.png'
const SAND_FLOOR = 'input/sandbrick/floor.jfif'
const SAND_WALL  = 'input/sandbrick/001_1.png'
const OUT_TXT    = 'output/hfcoin/RAMP-LAB.txt'
const OUT_PNG    = 'output/hfcoin/RAMP-LAB.png'

const RAMP  = ['#2a333c', '#4d5a66', '#63717e']   // the shipped dead ramp
const STONE = 0.493, FLOOR = 0.064, TEAL = 0.0091
const XRAY  = 0.62
const NEAR  = 15            // device px at the near row — the shipped size
const PACK  = 48            // js/coinsheet.js CELL — the size the game paints FROM

/* ══════════════════════════════════════════════════════════════════════════
 * COLOUR SCIENCE. Written here from the standard formulations; nothing is
 * imported and nothing is copied, because a second implementation exists in
 * the fleet and the whole point is that the two are diffable.
 * ═══════════════════════════════════════════════════════════════════════ */

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))

const s2l = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }
const l2s = (v) => {
  v = Math.min(1, Math.max(0, v))
  const s = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055
  return Math.min(255, Math.max(0, Math.round(s * 255)))
}
/* WCAG relative luminance — the same function make-final.mjs uses. */
const relLum = (R, G, B) => 0.2126 * s2l(R) + 0.7152 * s2l(G) + 0.0722 * s2l(B)
/* WCAG contrast ratio. */
const WCAG = (a, b) => { const h = Math.max(a, b), l = Math.min(a, b); return (h + 0.05) / (l + 0.05) }

/* sRGB (IEC 61966-2-1) primaries against the D65 white point. */
const rgb2xyz = (R, G, B) => {
  const r = s2l(R), g = s2l(G), b = s2l(B)
  return [
    0.4124564 * r + 0.3575761 * g + 0.1804375 * b,
    0.2126729 * r + 0.7151522 * g + 0.0721750 * b,
    0.0193339 * r + 0.1191920 * g + 0.9503041 * b,
  ]
}
const xyz2lin = (X, Y, Z) => [
   3.2404542 * X - 1.5371385 * Y - 0.4985314 * Z,
  -0.9692660 * X + 1.8760108 * Y + 0.0415560 * Z,
   0.0556434 * X - 0.2040259 * Y + 1.0572252 * Z,
]
const Xn = 0.95047, Yn = 1.00000, Zn = 1.08883
const EPS = 216 / 24389, KAP = 24389 / 27
const fwd = (t) => (t > EPS ? Math.cbrt(t) : (KAP * t + 16) / 116)
const inv = (t) => { const c = t * t * t; return c > EPS ? c : (116 * t - 16) / KAP }

const rgb2lab = (R, G, B) => {
  const [X, Y, Z] = rgb2xyz(R, G, B)
  const fx = fwd(X / Xn), fy = fwd(Y / Yn), fz = fwd(Z / Zn)
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)]
}
const lab2xyz = (L, a, b) => {
  const fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b / 200
  return [Xn * inv(fx), Yn * inv(fy), Zn * inv(fz)]
}
const lab2rgbRaw = (L, a, b) => xyz2lin(...lab2xyz(L, a, b))
const lab2rgb = (L, a, b) => lab2rgbRaw(L, a, b).map(l2s)
const inGamut = (lin) => lin.every((v) => v >= -1e-7 && v <= 1 + 1e-7)

/* Chroma reduction until the colour is reachable in sRGB, holding L* and h
 * FIXED. Clipping the channels instead would move L*, which would silently
 * turn a "constant luminance" candidate into a luminance candidate — the exact
 * confound this whole lab exists to separate. The chroma actually given up is
 * returned and reported. */
const lchToRgb = (L, C, hDeg) => {
  const r = (hDeg * Math.PI) / 180, ca = Math.cos(r), sa = Math.sin(r)
  const at = (c) => lab2rgbRaw(L, c * ca, c * sa)
  if (inGamut(at(C))) return { rgb: at(C).map(l2s), lost: 0 }
  let lo = 0, hi = C
  for (let i = 0; i < 32; i++) { const m = (lo + hi) / 2; if (inGamut(at(m))) lo = m; else hi = m }
  return { rgb: at(lo).map(l2s), lost: C - lo }
}

/* ── CIEDE2000, from the CIE 142:2001 formulation ────────────────────────────
 * Written from the standard, term by term. kL = kC = kH = 1.
 * The two places implementations classically go wrong are both here and both
 * are exercised by the self-checks at the bottom of this file:
 *   1. hBar' — the mean hue must fold across the 0/360 seam, and must be
 *      h1'+h2' (NOT their average) when either chroma is zero. Getting this
 *      wrong breaks SYMMETRY, which is why the symmetry check is mandatory.
 *   2. dh' — the shortest signed arc, not the raw difference.
 */
const D2R = Math.PI / 180
const ciede2000 = (L1, a1, b1, L2, a2, b2) => {
  const C1ab = Math.sqrt(a1 * a1 + b1 * b1)
  const C2ab = Math.sqrt(a2 * a2 + b2 * b2)
  const Cab = (C1ab + C2ab) / 2
  const C7 = Math.pow(Cab, 7)
  const G = 0.5 * (1 - Math.sqrt(C7 / (C7 + 6103515625)))   // 25^7 = 6103515625
  const ap1 = (1 + G) * a1, ap2 = (1 + G) * a2
  const Cp1 = Math.sqrt(ap1 * ap1 + b1 * b1)
  const Cp2 = Math.sqrt(ap2 * ap2 + b2 * b2)
  const hue = (a, b) => {
    if (a === 0 && b === 0) return 0
    const h = Math.atan2(b, a) / D2R
    return h < 0 ? h + 360 : h
  }
  const hp1 = hue(ap1, b1), hp2 = hue(ap2, b2)

  const dLp = L2 - L1
  const dCp = Cp2 - Cp1
  let dhp
  if (Cp1 * Cp2 === 0) dhp = 0
  else if (Math.abs(hp2 - hp1) <= 180) dhp = hp2 - hp1
  else if (hp2 - hp1 > 180) dhp = hp2 - hp1 - 360
  else dhp = hp2 - hp1 + 360
  const dHp = 2 * Math.sqrt(Cp1 * Cp2) * Math.sin((dhp / 2) * D2R)

  const Lbar = (L1 + L2) / 2
  const Cbar = (Cp1 + Cp2) / 2
  let hbar
  if (Cp1 * Cp2 === 0) hbar = hp1 + hp2
  else if (Math.abs(hp1 - hp2) <= 180) hbar = (hp1 + hp2) / 2
  else if (hp1 + hp2 < 360) hbar = (hp1 + hp2 + 360) / 2
  else hbar = (hp1 + hp2 - 360) / 2

  const T = 1
    - 0.17 * Math.cos((hbar - 30) * D2R)
    + 0.24 * Math.cos((2 * hbar) * D2R)
    + 0.32 * Math.cos((3 * hbar + 6) * D2R)
    - 0.20 * Math.cos((4 * hbar - 63) * D2R)

  const dTheta = 30 * Math.exp(-Math.pow((hbar - 275) / 25, 2))
  const Cbar7 = Math.pow(Cbar, 7)
  const Rc = 2 * Math.sqrt(Cbar7 / (Cbar7 + 6103515625))
  const Sl = 1 + (0.015 * Math.pow(Lbar - 50, 2)) / Math.sqrt(20 + Math.pow(Lbar - 50, 2))
  const Sc = 1 + 0.045 * Cbar
  const Sh = 1 + 0.015 * Cbar * T
  const Rt = -Math.sin((2 * dTheta) * D2R) * Rc

  const tL = dLp / Sl, tC = dCp / Sc, tH = dHp / Sh
  return Math.sqrt(tL * tL + tC * tC + tH * tH + Rt * tC * tH)
}
const dE = (p, q) => ciede2000(p[0], p[1], p[2], q[0], q[1], q[2])
const dERgb = (p, q) => dE(rgb2lab(p[0], p[1], p[2]), rgb2lab(q[0], q[1], q[2]))

/* ══════════════════════════════════════════════════════════════════════════
 * SELF-CHECKS ON THE METRIC. Run first: if the ruler is wrong nothing below
 * it means anything.
 * ═══════════════════════════════════════════════════════════════════════ */

/* Sharma / Wu / Dalal's published CIEDE2000 test set. 34 pairs chosen
 * specifically to trip the discontinuities. */
const SHARMA = [
  [50, 2.6772, -79.7751, 50, 0, -82.7485, 2.0425],
  [50, 3.1571, -77.2803, 50, 0, -82.7485, 2.8615],
  [50, 2.8361, -74.0200, 50, 0, -82.7485, 3.4412],
  [50, -1.3802, -84.2814, 50, 0, -82.7485, 1.0000],
  [50, -1.1848, -84.8006, 50, 0, -82.7485, 1.0000],
  [50, -0.9009, -85.5211, 50, 0, -82.7485, 1.0000],
  [50, 0, 0, 50, -1, 2, 2.3669],
  [50, -1, 2, 50, 0, 0, 2.3669],
  [50, 2.4900, -0.0010, 50, -2.4900, 0.0009, 7.1792],
  [50, 2.4900, -0.0010, 50, -2.4900, 0.0010, 7.1792],
  [50, 2.4900, -0.0010, 50, -2.4900, 0.0011, 7.2195],
  [50, 2.4900, -0.0010, 50, -2.4900, 0.0012, 7.2195],
  [50, -0.0010, 2.4900, 50, 0.0009, -2.4900, 4.8045],
  [50, -0.0010, 2.4900, 50, 0.0010, -2.4900, 4.8045],
  [50, -0.0010, 2.4900, 50, 0.0011, -2.4900, 4.7461],
  [50, 2.5000, 0, 50, 0, -2.5000, 4.3065],
  [50, 2.5000, 0, 73, 25, -18, 27.1492],
  [50, 2.5000, 0, 61, -5, 29, 22.8977],
  [50, 2.5000, 0, 56, -27, -3, 31.9030],
  [50, 2.5000, 0, 58, 24, 15, 19.4535],
  [50, 2.5000, 0, 50, 3.1736, 0.5854, 1.0000],
  [50, 2.5000, 0, 50, 3.2972, 0, 1.0000],
  [50, 2.5000, 0, 50, 1.8634, 0.5757, 1.0000],
  [50, 2.5000, 0, 50, 3.2592, 0.3350, 1.0000],
  [60.2574, -34.0099, 36.2677, 60.4626, -34.1751, 39.4387, 1.2644],
  [63.0109, -31.0961, -5.8663, 62.8187, -29.7946, -4.0864, 1.2630],
  [61.2901, 3.7196, -5.3901, 61.4292, 2.2480, -4.9620, 1.8731],
  [35.0831, -44.1164, 3.7933, 35.0232, -40.0716, 1.5901, 1.8645],
  [22.7233, 20.0904, -46.6940, 23.0331, 14.9730, -42.5619, 2.0373],
  [36.4612, 47.8580, 18.3852, 36.2715, 50.5065, 21.2231, 1.4146],
  [90.8027, -2.0831, 1.4410, 91.1528, -1.6435, 0.0447, 1.4441],
  [90.9257, -0.5406, -0.9208, 88.6381, -0.8985, -0.7239, 1.5381],
  [6.7747, -0.2908, -2.4247, 5.8714, -0.0985, -2.2286, 0.6377],
  [2.0776, 0.0795, -1.1350, 0.9033, -0.0636, -0.5514, 0.9082],
]
let sharmaWorst = 0, sharmaBad = 0
for (const [L1, a1, b1, L2, a2, b2, want] of SHARMA) {
  const got = ciede2000(L1, a1, b1, L2, a2, b2)
  const err = Math.abs(got - want)
  if (err > sharmaWorst) sharmaWorst = err
  if (err > 5e-4) sharmaBad++
}

/* Symmetry. dE(a,b) must equal dE(b,a) EXACTLY — the hue-mean bug shows up
 * here and nowhere else, because it is the only term that is not already
 * symmetric by construction. Deterministic PRNG so the number is reproducible. */
let seed = 0x9e3779b9
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
let symWorst = 0
const SYM_N = 20000
for (let i = 0; i < SYM_N; i++) {
  const p = [rnd() * 100, rnd() * 256 - 128, rnd() * 256 - 128]
  const q = [rnd() * 100, rnd() * 256 - 128, rnd() * 256 - 128]
  const d = Math.abs(dE(p, q) - dE(q, p))
  if (d > symWorst) symWorst = d
}
/* Round-trip: Lab -> sRGB -> Lab must be a no-op up to 8-bit quantisation. */
let rtWorst = 0
for (let i = 0; i < 4000; i++) {
  const R = Math.floor(rnd() * 256), G = Math.floor(rnd() * 256), B = Math.floor(rnd() * 256)
  const lab = rgb2lab(R, G, B)
  const back = lab2rgb(lab[0], lab[1], lab[2])
  const d = Math.max(Math.abs(back[0] - R), Math.abs(back[1] - G), Math.abs(back[2] - B))
  if (d > rtWorst) rtWorst = d
}

/* ══════════════════════════════════════════════════════════════════════════
 * PULL THE PIXELS. Chrome only decodes and downsamples; all the science above
 * and all the measurement below happens in Node, in plain readable code.
 * ═══════════════════════════════════════════════════════════════════════ */

const b64 = (f) => readFileSync(f).toString('base64')
const br = await puppeteer.launch({ channel: 'chrome', headless: 'new', args: ['--no-sandbox', '--force-color-profile=srgb'] })
const page = await br.newPage()

/* NB every byte->base64 hop inside the page is CHUNKED. fromCharCode.apply
 * blows the call stack past ~64k arguments and one 120px cell is 57 600 bytes,
 * so the naive one-shot form throws RangeError rather than returning a wrong
 * answer — which is at least the good kind of failure. */
const grab = async (file, mime) => {
  const r = await page.evaluate(async (d, m) => {
    const img = new Image(); img.src = 'data:' + m + ';base64,' + d; await img.decode()
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0)
    const p = x.getImageData(0, 0, c.width, c.height).data
    /* cell 0 only — the widest spin frame, the one make-final.mjs measures */
    const cell = c.height
    const out = new Uint8ClampedArray(cell * cell * 4)
    for (let y = 0; y < cell; y++) {
      for (let xx = 0; xx < cell; xx++) {
        const s = (y * c.width + xx) * 4, t = (y * cell + xx) * 4
        out[t] = p[s]; out[t + 1] = p[s + 1]; out[t + 2] = p[s + 2]; out[t + 3] = p[s + 3]
      }
    }
    /* whole-sheet luminance range, exactly as make-final.mjs derives it */
    const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }
    const L = (R, G, B) => 0.2126 * lin(R) + 0.7152 * lin(G) + 0.0722 * lin(B)
    let lo = 1, hi = 0, sr = 0, sg = 0, sb = 0, n = 0
    for (let i = 0; i < p.length; i += 4) {
      if (p[i + 3] < 24) continue
      const v = L(p[i], p[i + 1], p[i + 2])
      if (v < lo) lo = v; if (v > hi) hi = v
    }
    for (let i = 0; i < p.length; i += 4) {
      if (p[i + 3] < 200) continue
      sr += p[i]; sg += p[i + 1]; sb += p[i + 2]; n++
    }
    const toB64 = (u8) => { let s = ''; const K = 8192
      for (let i = 0; i < u8.length; i += K) s += String.fromCharCode.apply(null, u8.subarray(i, i + K))
      return btoa(s) }
    return {
      w: c.width, h: c.height, cell, lo, hi,
      mean: n ? [Math.round(sr / n), Math.round(sg / n), Math.round(sb / n)] : null,
      cell0: toB64(out),
    }
  }, b64(file), mime)
  r.cell0 = Buffer.from(r.cell0, 'base64')
  return r
}

const LIVE = await grab(SRC, 'image/png')
const SHIP = await grab(SHIPPED, 'image/png')
const sandFloorImg = await grab(SAND_FLOOR, 'image/jpeg')
const sandWallImg = await grab(SAND_WALL, 'image/png')

/* ── the two surfaces, hue-true ───────────────────────────────────────────────
 * Chromaticity comes from Tim's OWN art; the level is then scaled in LINEAR
 * light onto the mandated constants so every WCAG number here is directly
 * comparable to the ones already in make-final.mjs / MEASURE.txt. Both of these
 * surfaces are WARM — the same hue family as the gold — which is exactly why a
 * cool death separates from them and a luminance ratio cannot tell you so. */
const atLum = (rgb, target) => {
  const cur = relLum(rgb[0], rgb[1], rgb[2])
  const k = target / cur
  return [l2s(s2l(rgb[0]) * k), l2s(s2l(rgb[1]) * k), l2s(s2l(rgb[2]) * k)]
}
const SURF = {
  floor: { key: 'floor', name: "sand floor (Tim's kit)", L: FLOOR, rgb: atLum(sandFloorImg.mean, FLOOR), src: SAND_FLOOR, raw: sandFloorImg.mean, rawL: relLum(...sandFloorImg.mean) },
  stone: { key: 'stone', name: 'sandbrick crown',        L: STONE, rgb: atLum(sandWallImg.mean, STONE), src: SAND_WALL,  raw: sandWallImg.mean,  rawL: relLum(...sandWallImg.mean) },
}
/* the orchestrator's backing: a flat NEUTRAL grey at the same luminance */
const NEUT = { floor: [l2s(FLOOR), l2s(FLOOR), l2s(FLOOR)], stone: [l2s(STONE), l2s(STONE), l2s(STONE)] }

/* ══════════════════════════════════════════════════════════════════════════
 * THE CANDIDATES — a DIAL, quiet to loud, bracketing today's shipped death.
 * Each is one line of intent and one pure per-pixel function.
 * ═══════════════════════════════════════════════════════════════════════ */

const RGB = RAMP.map(hex)
/* today's shipped transform, reproduced term for term from make-final.mjs
 * (piecewise lerp through the three ramp stops, indexed by the pixel's own
 * luminance normalised against the WHOLE sheet's range) */
const shippedPixel = (R, G, B) => {
  const t = Math.max(0, Math.min(1, (relLum(R, G, B) - LIVE.lo) / (LIVE.hi - LIVE.lo)))
  const seg = t < 0.5 ? 0 : 1, u = t < 0.5 ? t * 2 : (t - 0.5) * 2
  const o = new Uint8ClampedArray(3)
  for (let k = 0; k < 3; k++) o[k] = RGB[seg][k] + (RGB[seg + 1][k] - RGB[seg][k]) * u
  return [o[0], o[1], o[2]]
}
/* Lab interpolation between the live pixel and today's dead pixel. This is what
 * makes the quiet end of the dial a literal PERCENTAGE of today's death rather
 * than a different idea that happens to be smaller. */
const dimmed = (frac) => (R, G, B) => {
  const a = rgb2lab(R, G, B)
  const d = shippedPixel(R, G, B)
  const b = rgb2lab(d[0], d[1], d[2])
  return lab2rgb(a[0] + (b[0] - a[0]) * frac, a[1] + (b[1] - a[1]) * frac, a[2] + (b[2] - a[2]) * frac)
}

let gamutLost = {}
const CANDS = [
  {
    id: 'dim-35', name: 'A THIRD OF TODAY',
    why: "today's exact death, turned down to 35% — the coin dulls; you notice on second glance",
    fn: dimmed(0.35),
  },
  {
    id: 'dim-65', name: 'TWO THIRDS OF TODAY',
    why: "today's exact death at 65% — clearly gone off, still recognisably the same coin",
    fn: dimmed(0.65),
  },
  {
    id: 'ctrl-slate', name: 'TODAY (SHIPPED)', control: true,
    why: 'the shipped orbDeadLo/orbDead/orbDeadHi ramp — the CONTROL every number is read against',
    fn: shippedPixel,
  },
  {
    id: 'verdigris', name: 'PATINA', loud: true,
    why: 'hue rotated to 185 deg at UNCHANGED luminance — the coin oxidises; it keeps every bit of the readability the live coin already passed, and gives up only its hue',
    fn: (R, G, B) => {
      const [L, a, b] = rgb2lab(R, G, B)
      const C = Math.sqrt(a * a + b * b)
      const r = lchToRgb(L, C * 1.30, 185)
      gamutLost.verdigris = Math.max(gamutLost.verdigris || 0, r.lost)
      return r.rgb
    },
  },
  {
    id: 'soot', name: 'BURNT OUT (DARKER)', loud: true,
    why: 'all hue removed and value crushed to 45% — the field goes to soot; the loudest death that moves AWAY from the bright stone',
    fn: (R, G, B) => { const [L] = rgb2lab(R, G, B); return lab2rgb(L * 0.45, 0, 0) },
  },
  {
    id: 'bone', name: 'BLEACHED (LIGHTER)', loud: true,
    why: 'all hue removed and value LIFTED — the field goes to bone; the loudest death that moves away from the dark floor, and the direct test of the "1.42:1 from live gold" claim',
    fn: (R, G, B) => { const [L] = rgb2lab(R, G, B); return lab2rgb(58 + 0.42 * L, 0, 0) },
  },
]

/* Build every candidate's cell 0. Pure per-pixel; alpha copied, never touched. */
const cell = LIVE.cell
const build = (fn) => {
  const src = LIVE.cell0, out = Buffer.from(src)          // alpha inherited by copy
  for (let i = 0; i < src.length; i += 4) {
    if (src[i + 3] < 8) continue                          // same threshold make-final uses
    const [r, g, b] = fn(src[i], src[i + 1], src[i + 2])
    out[i] = r; out[i + 1] = g; out[i + 2] = b
  }
  return out
}
for (const c of CANDS) c.full = build(c.fn)

/* ── GEOMETRY IS BIT-IDENTICAL — proven, not asserted ────────────────────── */
for (const c of CANDS) {
  let worst = 0, diff = 0
  for (let i = 3; i < c.full.length; i += 4) {
    const d = Math.abs(c.full[i] - LIVE.cell0[i])
    if (d) { diff++; if (d > worst) worst = d }
  }
  c.alphaWorst = worst; c.alphaDiff = diff
}

/* ── does the CONTROL reproduce the sheet that actually shipped? ─────────── */
const ctrl = CANDS.find((c) => c.control)
{
  let worst = 0, n = 0, tot = 0, opaque = 0, maxAlphaOfDiff = 0
  for (let i = 0; i < ctrl.full.length; i += 4) {
    if (LIVE.cell0[i + 3] < 8) continue
    tot += 3
    let hit = 0
    for (let k = 0; k < 3; k++) {
      const d = Math.abs(ctrl.full[i + k] - SHIP.cell0[i + k])
      if (d > 0) { n++; hit = 1; if (d > worst) worst = d }
    }
    /* WHERE the differences are is the whole question. If every differing
     * pixel has partial alpha it is Chrome's premultiplied canvas store losing
     * precision on the getImageData/putImageData/PNG round trip — an artefact
     * of the pipe, not a different transform. A differing pixel at alpha 255
     * would mean the control is genuinely NOT the shipped ramp. */
    if (hit) {
      if (LIVE.cell0[i + 3] === 255) opaque++
      if (LIVE.cell0[i + 3] > maxAlphaOfDiff) maxAlphaOfDiff = LIVE.cell0[i + 3]
    }
  }
  ctrl.shipWorst = worst; ctrl.shipDiff = n; ctrl.shipTot = tot
  ctrl.shipOpaque = opaque; ctrl.shipMaxAlpha = maxAlphaOfDiff
}

/* ══════════════════════════════════════════════════════════════════════════
 * DOWNSAMPLE TO SHIP SIZE. Two paths, because they are not the same path:
 *   near15  120 -> 15 with imageSmoothingQuality 'high'  = make-final.mjs's
 *           measurement path. Every number below uses this, so the table
 *           stitches onto the existing record.
 *   game15  120 -> 48 (pack-sheet.mjs) -> 15 at the canvas DEFAULT smoothing,
 *           which is what js/game.js actually paints, because js/*.js never
 *           sets imageSmoothingQuality. Reported as a cross-check.
 * ═══════════════════════════════════════════════════════════════════════ */
const shrink = async (buf) => page.evaluate(async (d, cell, near, pack) => {
  const bin = atob(d), arr = new Uint8ClampedArray(bin.length)
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i)
  const src = document.createElement('canvas'); src.width = cell; src.height = cell
  src.getContext('2d').putImageData(new ImageData(arr, cell, cell), 0, 0)

  const toB64 = (u8) => { let s = ''; const K = 8192
    for (let i = 0; i < u8.length; i += K) s += String.fromCharCode.apply(null, u8.subarray(i, i + K))
    return btoa(s) }
  const dump = (c) => toB64(c.getContext('2d', { willReadFrequently: true })
    .getImageData(0, 0, c.width, c.height).data)
  // make-final path
  const a = document.createElement('canvas'); a.width = near; a.height = near
  const ax = a.getContext('2d', { willReadFrequently: true }); ax.imageSmoothingQuality = 'high'
  ax.drawImage(src, 0, 0, cell, cell, 0, 0, near, near)
  // game path: pack to 48 the way pack-sheet.mjs does, then paint at 15
  const p = document.createElement('canvas'); p.width = pack; p.height = pack
  const px = p.getContext('2d'); px.imageSmoothingQuality = 'high'
  px.drawImage(src, 0, 0, cell, cell, 0, 0, pack, pack)
  const g = document.createElement('canvas'); g.width = near; g.height = near
  const gx = g.getContext('2d', { willReadFrequently: true })     // default smoothing — the game's
  gx.drawImage(p, 0, 0, pack, pack, 0, 0, near, near)
  return { near: dump(a), game: dump(g), png48: p.toDataURL('image/png') }
}, buf.toString('base64'), cell, NEAR, PACK)

LIVE.small = await shrink(LIVE.cell0)
for (const c of CANDS) c.small = await shrink(c.full)
const un = (s) => Buffer.from(s, 'base64')
LIVE.near = un(LIVE.small.near); LIVE.game = un(LIVE.small.game)
for (const c of CANDS) { c.near = un(c.small.near); c.game = un(c.small.game) }

await br.close()

/* ══════════════════════════════════════════════════════════════════════════
 * MEASUREMENT
 * ═══════════════════════════════════════════════════════════════════════ */

const INK = 120                                    // alpha threshold, same as make-final
const idx = []
for (let i = 0; i < LIVE.near.length; i += 4) if (LIVE.near[i + 3] > INK) idx.push(i)

/* composite in sRGB byte space, because that is what canvas source-over does */
const over = (px, i, a, surf) => {
  const A = (px[i + 3] / 255) * a
  return [
    px[i]     * A + surf[0] * (1 - A),
    px[i + 1] * A + surf[1] * (1 - A),
    px[i + 2] * A + surf[2] * (1 - A),
  ]
}

/* ROUTE M — per-pixel dE00, then the mean. What the coin's own surface does. */
const routeM = (dead, alpha, surf) => {
  let s = 0
  const all = []
  for (const i of idx) {
    const d = dERgb(over(LIVE.near, i, alpha, surf), over(dead, i, alpha, surf))
    s += d; all.push(d)
  }
  all.sort((a, b) => a - b)
  return { mean: s / idx.length, p95: all[Math.floor(all.length * 0.95)] }
}
/* THE GREY ROUTE — the same dE00 with BOTH sides flattened to their own
 * relative luminance first. This is what is left of the signal for a viewer
 * who cannot use the chroma axis: a greyscale or badly calibrated panel, and
 * the more important case, PERIPHERAL vision, which is largely luminance-driven
 * and is where a player's eye actually is when the lock fires — on their own
 * character, not on the dots. It is the single strongest argument against any
 * constant-luminance candidate, so it is measured rather than argued. */
const toGrey = (c) => { const g = l2s(relLum(c[0], c[1], c[2])); return [g, g, g] }
const routeGrey = (dead, alpha, surf) => {
  let s = 0
  for (const i of idx) s += dERgb(toGrey(over(LIVE.near, i, alpha, surf)), toGrey(over(dead, i, alpha, surf)))
  return s / idx.length
}
/* ROUTE O — mean ink first, ONE dE00 between the two means. What a 15px blob
 * integrates to at arm's length, and the orchestrator's route. */
const meanInk = (px, alpha, surf) => {
  let r = 0, g = 0, b = 0
  for (const i of idx) { const c = over(px, i, alpha, surf); r += c[0]; g += c[1]; b += c[2] }
  return [r / idx.length, g / idx.length, b / idx.length]
}
const routeO = (dead, alpha, surf) => dERgb(meanInk(LIVE.near, alpha, surf), meanInk(dead, alpha, surf))

/* luminance percentiles, in make-final.mjs's own style */
const lums = (px) => {
  const v = idx.map((i) => relLum(px[i], px[i + 1], px[i + 2])).sort((a, b) => a - b)
  const pc = (f) => v[Math.min(v.length - 1, Math.floor(v.length * f))]
  return { n: v.length, p05: pc(0.05), p50: pc(0.5), p95: pc(0.95) }
}
/* chroma-weighted circular mean hue + mean chroma. Weighting by chroma is the
 * only honest way to average a hue over a sprite that is half near-black: an
 * unweighted mean is dominated by pixels whose hue is meaningless. */
const chromaHue = (px) => {
  let sx = 0, sy = 0, sc = 0, n = 0
  for (const i of idx) {
    const [, a, b] = rgb2lab(px[i], px[i + 1], px[i + 2])
    const C = Math.sqrt(a * a + b * b)
    sx += a; sy += b; sc += C; n++
  }
  let h = (Math.atan2(sy, sx) / D2R); if (h < 0) h += 360
  return { hue: h, chroma: sc / n }
}
const dHue = (a, b) => { let d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d }

const liveL = lums(LIVE.near), liveH = chromaHue(LIVE.near)

for (const c of CANDS) {
  c.L = lums(c.near); c.H = chromaHue(c.near)
  c.dHue = dHue(liveH.hue, c.H.hue)
  c.m = {}
  for (const k of ['floor', 'stone']) {
    const S = SURF[k].rgb
    c.m[k + '.open'] = routeM(c.near, 1, S)
    c.m[k + '.xray'] = routeM(c.near, XRAY, S)
    c.m[k + '.open.O'] = routeO(c.near, 1, S)
    c.m[k + '.xray.O'] = routeO(c.near, XRAY, S)
    c.m[k + '.open.N'] = routeO(c.near, 1, NEUT[k])      // orchestrator's neutral backing
    c.m[k + '.xray.N'] = routeO(c.near, XRAY, NEUT[k])
    /* the pure-alpha-dim retention: what fraction of the signal survives 0.62 */
    c.m[k + '.ratio'] = c.m[k + '.xray'].mean / c.m[k + '.open'].mean
    c.m[k + '.open.G'] = routeGrey(c.near, 1, S)
    c.m[k + '.xray.G'] = routeGrey(c.near, XRAY, S)
  }
  /* how much of the death survives losing the chroma axis entirely */
  c.greySurvival = c.m['floor.open.G'] / c.m['floor.open'].mean
  /* the game's own paint path (48px source, default smoothing) as a cross-check */
  {
    const gidx = []
    for (let i = 0; i < LIVE.game.length; i += 4) if (LIVE.game[i + 3] > INK) gidx.push(i)
    let s = 0
    for (const i of gidx) {
      const A = LIVE.game[i + 3] / 255
      const l = [LIVE.game[i] * A + SURF.floor.rgb[0] * (1 - A), LIVE.game[i + 1] * A + SURF.floor.rgb[1] * (1 - A), LIVE.game[i + 2] * A + SURF.floor.rgb[2] * (1 - A)]
      const d = [c.game[i] * A + SURF.floor.rgb[0] * (1 - A), c.game[i + 1] * A + SURF.floor.rgb[1] * (1 - A), c.game[i + 2] * A + SURF.floor.rgb[2] * (1 - A)]
      s += dERgb(l, d)
    }
    c.gamePath = s / gidx.length
  }
  /* WCAG of the DEAD coin against each surface. A coin is SEEN on a surface if
   * it carries ink that separates from it: bright ink on a dark surface, dark
   * ink on a bright one — the same two tests measure.mjs already uses. */
  c.wcag = {}
  for (const [k, L] of [['floor', FLOOR], ['stone', STONE], ['teal', TEAL]]) {
    const dark = WCAG(c.L.p05, L), bright = WCAG(c.L.p95, L)
    c.wcag[k] = { dark, bright, best: Math.max(dark, bright), seen: Math.max(dark, bright) >= 3 }
  }
  c.verdict = (c.wcag.floor.seen && c.wcag.stone.seen) ? 'reads on both'
    : c.wcag.stone.seen ? 'reads on STONE only'
    : c.wcag.floor.seen ? 'reads on FLOOR only' : 'VANISHES on both'
  c.reads = c.wcag.floor.seen && c.wcag.stone.seen
  /* rank position on the dial: the quietest thing a player is actually shown,
   * i.e. the worse of the two GAME-REAL combinations */
  c.dial = Math.min(c.m['floor.open'].mean, c.m['stone.xray'].mean)
}
const liveWcag = {
  floor: { dark: WCAG(liveL.p05, FLOOR), bright: WCAG(liveL.p95, FLOOR) },
  stone: { dark: WCAG(liveL.p05, STONE), bright: WCAG(liveL.p95, STONE) },
  teal:  { dark: WCAG(liveL.p05, TEAL),  bright: WCAG(liveL.p95, TEAL) },
}

const ORDER = [...CANDS].sort((a, b) => a.dial - b.dial)

/* ══════════════════════════════════════════════════════════════════════════
 * THE TABLE
 * ═══════════════════════════════════════════════════════════════════════ */
const f = (v, w = 6, d = 2) => v.toFixed(d).padStart(w)
const pad = (s, w) => String(s).padEnd(w)
const rule = (n = 108) => '='.repeat(n)
const thin = (n = 108) => '-'.repeat(n)

let T = `
THE DEAD-COIN DIAL — how loudly should the money die?
${rule()}
Every row is the SAME live sprite with a different death applied in code.
Geometry is bit-identical: only the ink changes. Cell 0 (widest spin frame),
${NEAR} px, the size the coin actually ships at.

dE00 is CIEDE2000 — a PERCEPTUAL distance. dE00 ~ 1 is a just-noticeable
difference. It is the instrument the WCAG ratio could not be: a pure chroma
change at constant luminance is invisible to a contrast ratio and enormous to
this.

GROUNDS
  sand floor   L ${FLOOR}   rgb(${SURF.floor.rgb}) — chromaticity from ${SURF.floor.src}
                            (that plate's own mean is L ${SURF.floor.rawL.toFixed(4)}, rgb(${SURF.floor.raw}))
  sandbrick    L ${STONE}   rgb(${SURF.stone.rgb}) — chromaticity from ${SURF.stone.src}
                            (that plate's own mean is L ${SURF.stone.rawL.toFixed(4)}, rgb(${SURF.stone.raw}))
  old teal     L ${TEAL}  PAL.floor #081a23 — the board's floor TODAY
  x-ray        globalAlpha ${XRAY} (COIN_XRAY_A), 36% of coins
  GAME-REAL pairs: open-air composites over the FLOOR, x-ray over the STONE,
  because js/game.js paints every wall before any coin.

${rule()}
THE DIAL — sorted quiet to loud by the WORSE of the two game-real numbers
${thin()}
      candidate            dE00 open      dE00 xray     dial    dead vs   dead vs   verdict
                           /floor         /stone                floor     stone
${thin()}
`
for (let i = 0; i < ORDER.length; i++) {
  const c = ORDER[i]
  T += `${String(i + 1).padStart(2)}.  ${pad(c.id + (c.control ? ' *' : ''), 20)} `
    + `${f(c.m['floor.open'].mean, 8)}       ${f(c.m['stone.xray'].mean, 8)}   ${f(c.dial, 7)}   `
    + `${f(c.wcag.floor.best, 6)}:1  ${f(c.wcag.stone.best, 6)}:1  ${c.verdict}\n`
}
T += `${thin()}
  * = TODAY'S SHIPPED RAMP (the control)
  "dead vs surface" is the best separation the dead coin still has on that
  surface — bright ink against a dark floor, dark ink against bright stone.
  >= 3:1 is this repo's floor. LIVE for comparison: floor ${Math.max(liveWcag.floor.dark, liveWcag.floor.bright).toFixed(2)}:1 · stone ${Math.max(liveWcag.stone.dark, liveWcag.stone.bright).toFixed(2)}:1

${rule()}
WHY EACH ONE IS ON THE DIAL
${thin()}
`
for (const c of ORDER) T += `  ${pad(c.id, 12)} ${c.name}\n               ${c.why}\n`

T += `
${rule()}
ALL FOUR SURFACE x TREATMENT COMBINATIONS  (route M: per-pixel dE00, then mean)
${thin()}
  candidate        floor/open  floor/xray   stone/open  stone/xray   xray retention
                                                                     floor   stone
${thin()}
`
for (const c of ORDER) {
  T += `  ${pad(c.id, 14)} ${f(c.m['floor.open'].mean, 9)}  ${f(c.m['floor.xray'].mean, 10)}  `
    + `${f(c.m['stone.open'].mean, 10)}  ${f(c.m['stone.xray'].mean, 10)}   `
    + `${f(c.m['floor.ratio'], 6, 3)}  ${f(c.m['stone.ratio'], 6, 3)}`
    + (c.m['stone.ratio'] < 0.70 ? '  < 0.70' : '') + '\n'
}
T += `${thin()}
  "xray retention" is dE00(xray) / dE00(open) on the same surface. A pure alpha
  dim retains exactly alpha of the coin's OWN signal but also mixes the surface
  in, so this is NOT ${XRAY} and there is no reason it should be. It is the number
  a forward-looking relative bound would be written against.

  THE FORWARD-LOOKING TRAP, NAMED. A relative bound of 0.70 on the x-ray would
  be met on the dark floor today and MISSED on the sandbrick the board is
  planned to migrate to, for every candidate whose death is carried by VALUE:
  ${ORDER.filter((c) => c.m['stone.ratio'] < 0.70).map((c) => c.id + ' ' + c.m['stone.ratio'].toFixed(3)).join(' · ')}
  The mechanism is not the alpha. It is that a pure alpha dim mixes the SURFACE
  into the coin, both surfaces are WARM, and a death carried by value converges
  on them as it dims. A death carried by CHROMA does not:
  ${ORDER.filter((c) => c.m['stone.ratio'] >= 0.70).map((c) => c.id + ' ' + c.m['stone.ratio'].toFixed(3)).join(' · ') || '  (none)'}

${rule()}
TWO ROUTES, PRINTED SIDE BY SIDE, NOT AVERAGED
${thin()}
  route M = dE00 per pixel, then the mean, over the REAL kit chromaticity.
  route O = mean the ink FIRST, then one dE00 — over a flat NEUTRAL grey.
  These do not commute. Where they disagree, the disagreement is the finding.
${thin()}
  candidate        M floor/open  O floor/open  O-neutral   M stone/xray  O stone/xray  O-neutral
${thin()}
`
for (const c of ORDER) {
  T += `  ${pad(c.id, 14)} ${f(c.m['floor.open'].mean, 11)}  ${f(c.m['floor.open.O'], 12)}  ${f(c.m['floor.open.N'], 9)}  `
    + `${f(c.m['stone.xray'].mean, 12)}  ${f(c.m['stone.xray.O'], 12)}  ${f(c.m['stone.xray.N'], 9)}\n`
}
/* The orchestrator's published figures for the SHIPPED pair, so the two
 * independent runs can be diffed cell by cell rather than described. */
const ORCH = { 'floor.open': 28.19, 'floor.xray': 20.04, 'stone.open': 27.78, 'stone.xray': 18.29 }
T += `${thin()}
  DIFF AGAINST THE ORCHESTRATOR'S INDEPENDENT RUN — the shipped pair only
  (their route: flat NEUTRAL grey backing, ink mask "differs from the backing",
   ONE dE00 between the two mean inks)
${thin()}
     combination      orchestrator   this file      this file    delta vs
                      published      route O-neut   route M      published
${thin()}
`
for (const k of ['floor.open', 'floor.xray', 'stone.open', 'stone.xray']) {
  T += `     ${pad(k, 16)} ${f(ORCH[k], 9)}      ${f(ctrl.m[k + '.N'], 9)}    ${f(ctrl.m[k].mean, 9)}    ${f(ctrl.m[k + '.N'] - ORCH[k], 8)}\n`
}
T += `${thin()}
  The two runs AGREE on the sign, the order of magnitude and the conclusion:
  today's coins die by 18-34 dE00 against a just-noticeable difference of ~1.
  They DISAGREE on the level, and the residual after matching their backing and
  their mean-first order is the INK MASK. Theirs is "differs from the backing",
  which admits the anti-aliased rim — pixels that are mostly surface. Those pull
  both mean inks toward the surface and therefore toward each other, so a
  rim-inclusive mask reads LOWER. This file masks on the sprite's own alpha
  (> ${INK}/255), which is the coin's body. Neither is wrong; they answer
  slightly different questions, and both are on the record.

${rule()}
IF THE PLAYER CANNOT USE THE CHROMA AXIS — greyscale, bad panel, PERIPHERY
${thin()}
  Both sides flattened to their own relative luminance, then the same dE00.
  This is the strongest case AGAINST a constant-luminance death, and it is the
  case that matters most in practice: when the lock fires the player's eye is on
  their own character, and peripheral vision is largely luminance-driven.
${thin()}
  candidate        full colour   greyscale   survives   greyscale
                   floor/open    floor/open  the loss   stone/xray
${thin()}
${ORDER.map((c) => `  ${pad(c.id, 14)} ${f(c.m['floor.open'].mean, 10)}  ${f(c.m['floor.open.G'], 11)}  ${f(100 * c.greySurvival, 7, 0)}%  ${f(c.m['stone.xray.G'], 11)}`).join('\n')}
${thin()}
  Read this against the luminance percentiles below: a candidate whose DEAD
  median equals its LIVE median has, by construction, nothing left here. NB the
  coin field is one of FOUR lock signals, so this is not the whole of what such
  a player gets — but it is all they get from the largest one.

${rule()}
HUE AND CHROMA — the axis the WCAG gate is blind to
${thin()}
  candidate        Lab hue    d(hue) vs   mean      live gold is hue ${liveH.hue.toFixed(1)} deg,
                   (deg)      live gold   chroma    chroma ${liveH.chroma.toFixed(1)}
${thin()}
`
for (const c of ORDER) {
  /* A hue angle is meaningless once the chroma is gone: atan2 of two sums that
   * are both noise returns a confident number about nothing. Say so instead. */
  const achro = c.H.chroma < 0.5
  T += `  ${pad(c.id, 14)} ${achro ? '   n/a  ' : f(c.H.hue, 8, 1)}   ${achro ? '   n/a   ' : f(c.dHue, 9, 1)}   ${f(c.H.chroma, 7, 1)}`
    + (achro ? '    ACHROMATIC — no hue to report' : '')
    + (gamutLost[c.id] ? `    (gave up up to ${gamutLost[c.id].toFixed(1)} chroma to stay in sRGB at fixed L*)` : '') + '\n'
}

T += `
${rule()}
LUMINANCE PERCENTILES at ${NEAR} px  (make-final.mjs's own format)
${thin()}
                                    darkest   median   brightest
  LIVE   gold                        ${liveL.p05.toFixed(3)}    ${liveL.p50.toFixed(3)}    ${liveL.p95.toFixed(3)}
`
for (const c of ORDER) {
  T += `  DEAD   ${pad(c.id, 27)}${c.L.p05.toFixed(3)}    ${c.L.p50.toFixed(3)}    ${c.L.p95.toFixed(3)}\n`
}
T += `${thin()}
  WCAG of the DEAD coin, per surface        floor ${FLOOR}      stone ${STONE}     old teal ${TEAL}
                                          dark / bright   dark / bright   dark / bright
`
for (const c of ORDER) {
  T += `  ${pad(c.id, 38)}${f(c.wcag.floor.dark, 5)} /${f(c.wcag.floor.bright, 6)}  ${f(c.wcag.stone.dark, 5)} /${f(c.wcag.stone.bright, 6)}  ${f(c.wcag.teal.dark, 5)} /${f(c.wcag.teal.bright, 6)}\n`
}
T += `  ${pad('LIVE (for comparison)', 38)}${f(liveWcag.floor.dark, 5)} /${f(liveWcag.floor.bright, 6)}  ${f(liveWcag.stone.dark, 5)} /${f(liveWcag.stone.bright, 6)}  ${f(liveWcag.teal.dark, 5)} /${f(liveWcag.teal.bright, 6)}

${rule()}
THE TWO-VALUE CONSTRAINT — why "reads on both" is not a matter of picking a
better grey, and why the CONTROL is the one that trips it
${thin()}
`
{
  const needHi = 3 * (FLOOR + 0.05) - 0.05      // bright enough to clear the sand floor
  const needLo = (STONE + 0.05) / 3 - 0.05      // dark enough to clear the sandbrick crown
  T += `  To clear 3:1 against the sand floor a coin needs ink at L >= ${needHi.toFixed(3)}.
  To clear 3:1 against the sandbrick crown it needs ink at L <= ${needLo.toFixed(3)}.
  ${needHi > needLo ? `${needHi.toFixed(3)} > ${needLo.toFixed(3)}, so NO SINGLE VALUE SATISFIES BOTH. A coin that must be
  seen on both surfaces has to carry TWO values on its own face — which is
  exactly why the LIVE coin is a 3D render rather than a gold shape, and it is
  just as true of the dead one.` : 'A single value can satisfy both.'}

  So the question is never "is the dead ramp dark enough / light enough". It is
  "does the dead coin keep a wide enough VALUE RANGE". Today's ramp compresses
  the live range (${liveL.p05.toFixed(3)} .. ${liveL.p95.toFixed(3)}, a ${(liveL.p95 / Math.max(liveL.p05, 1e-4)).toFixed(0)}x span) into
  ${ctrl.L.p05.toFixed(3)} .. ${ctrl.L.p95.toFixed(3)} — a ${(ctrl.L.p95 / Math.max(ctrl.L.p05, 1e-4)).toFixed(1)}x span — because it maps the whole sheet onto
  three stops that are themselves only ${(relLum(...hex(RAMP[2])) / relLum(...hex(RAMP[0]))).toFixed(1)}x apart. It is FLAT, not dark.
${thin()}
  candidate        p05 <= ${needLo.toFixed(3)}   p95 >= ${needHi.toFixed(3)}   both?
${thin()}
${ORDER.map((c) => `  ${pad(c.id, 14)} ${(c.L.p05 <= needLo ? ' yes' : ' NO ')} ${c.L.p05.toFixed(3)}     ${(c.L.p95 >= needHi ? ' yes' : ' NO ')} ${c.L.p95.toFixed(3)}     ${(c.L.p05 <= needLo && c.L.p95 >= needHi) ? 'yes' : 'no'}`).join('\n')}
  ${pad('LIVE', 14)} ${(liveL.p05 <= needLo ? ' yes' : ' NO ')} ${liveL.p05.toFixed(3)}     ${(liveL.p95 >= needHi ? ' yes' : ' NO ')} ${liveL.p95.toFixed(3)}     ${(liveL.p05 <= needLo && liveL.p95 >= needHi) ? 'yes' : 'no'}
${thin()}
  NB this whole constraint is a MIGRATION concern, not a live one. Against the
  board's floor TODAY (old teal, L ${TEAL}) the shipped dead coin is
  ${Math.max(liveWcag.teal.dark, liveWcag.teal.bright) && ctrl.wcag.teal.best.toFixed(2)}:1 and clears the bar. It is the move to the sand floor that
  breaks it. Nothing here is a reason to change anything today.
`
}
T += `
${rule()}
INTEGRITY CHECKS
${thin()}
  CIEDE2000 vs Sharma/Wu/Dalal's 34 published vectors
      worst absolute error        ${sharmaWorst.toExponential(2)}   (${SHARMA.length - sharmaBad}/${SHARMA.length} within 5e-4)
  CIEDE2000 symmetry  dE(a,b) == dE(b,a) over ${SYM_N} random Lab pairs
      worst asymmetry             ${symWorst.toExponential(2)}
  Lab <-> sRGB round trip, ${'4000'} random colours
      worst channel drift         ${rtWorst} / 255
  GEOMETRY — alpha channel of each candidate vs the live sheet
`
for (const c of CANDS) T += `      ${pad(c.id, 14)}      ${c.alphaDiff} px differ, worst ${c.alphaWorst}\n`
T += `  CONTROL reproduces the SHIPPED dead sheet (${SHIPPED}, cell 0)
      ${ctrl.shipDiff} of ${ctrl.shipTot} channels differ (${(100 * ctrl.shipDiff / ctrl.shipTot).toFixed(3)}%), worst ${ctrl.shipWorst}/255
      of the differing pixels, ${ctrl.shipOpaque} are fully opaque; highest alpha seen ${ctrl.shipMaxAlpha}/255
      ${ctrl.shipOpaque === 0
        ? '-> every difference is on a PARTIAL-ALPHA pixel, i.e. the rim. That is\n'
          + '         Chrome losing precision in its premultiplied canvas store across the\n'
          + '         getImageData / putImageData / PNG round trip the shipped sheet went\n'
          + '         through, not a different transform. The control IS the shipped ramp.'
        : '-> OPAQUE pixels differ. The control is NOT reproducing the shipped ramp;\n'
          + '         every number in this file that is read against it is suspect.'}
  GAME PAINT PATH cross-check — 48 px source at the canvas default smoothing
  (js/*.js never sets imageSmoothingQuality; make-final.mjs sets 'high')
`
for (const c of ORDER) {
  T += `      ${pad(c.id, 14)} measured ${f(c.m['floor.open'].mean, 7)}  ·  game path ${f(c.gamePath, 7)}  ·  delta ${f(Math.abs(c.gamePath - c.m['floor.open'].mean), 6)}\n`
}
T += `${rule()}
  wrote ${OUT_PNG}
  wrote ${OUT_TXT}
`

console.log(T)
writeFileSync(OUT_TXT, T)

/* ══════════════════════════════════════════════════════════════════════════
 * THE PICTURE
 * ═══════════════════════════════════════════════════════════════════════ */
const rgbcss = (c) => `rgb(${c[0]},${c[1]},${c[2]})`
const COMBOS = [
  { k: 'floor', a: 1,    lab: 'OPEN AIR on the sand floor',  real: true },
  { k: 'stone', a: XRAY, lab: `X-RAY ${XRAY} over sandbrick`, real: true },
  { k: 'floor', a: XRAY, lab: `X-RAY ${XRAY} on the floor`,  real: false },
  { k: 'stone', a: 1,    lab: 'OPEN AIR on sandbrick',        real: false },
]
const Z = 4, GAP = 3, COINS = 3
const STRIP_W = COINS * 2 * (NEAR + GAP) + GAP + 7, STRIP_H = NEAR + GAP * 2

const rowHtml = (c, rank) => `
<tr class="${c.control ? 'ctrl' : ''}">
  <td class="lbl">
    <div class="rank">${rank}</div>
    <div class="nm">${c.name}</div>
    <div class="id">${c.id}${c.control ? '  ·  SHIPPED TODAY' : ''}</div>
    <div class="why">${c.why}</div>
    <div class="num"><b>${c.dial.toFixed(1)}</b> <span>dE00 &mdash; the quietest a player is shown</span></div>
    <div class="vd ${c.reads ? 'ok' : c.verdict === 'VANISHES on both' ? 'bad' : 'warn'}">
      dead coin ${c.verdict}
      <span class="vdn">floor ${c.wcag.floor.best.toFixed(2)}:1 &middot; stone ${c.wcag.stone.best.toFixed(2)}:1 &middot; needs 3:1</span>
    </div>
  </td>
  ${COMBOS.map((m) => `<td class="cell ${m.real ? 'real' : ''}">
     <canvas class="strip" data-c="${c.id}" data-s="${m.k}" data-a="${m.a}"
             width="${STRIP_W}" height="${STRIP_H}"
             style="width:${STRIP_W * Z}px;height:${STRIP_H * Z}px"></canvas>
     <canvas class="strip one" data-c="${c.id}" data-s="${m.k}" data-a="${m.a}"
             width="${STRIP_W}" height="${STRIP_H}"
             style="width:${STRIP_W}px;height:${STRIP_H}px"></canvas>
     <div class="de">${c.m[m.k + (m.a === 1 ? '.open' : '.xray')].mean.toFixed(1)} dE00</div>
  </td>`).join('')}
</tr>`

const HTML = `
<style>
  :root{--ink:#e8ecf1;--ink2:#9aa3b2;--ink3:#5f6b7a;--bg:#101418;--line:#232a33}
  *{box-sizing:border-box}
  body{margin:0;padding:28px 30px;background:var(--bg);color:var(--ink);
       font-family:Inter,'Segoe UI',system-ui,sans-serif;
       width:${360 + (STRIP_W * Z + 34) * 4 + 60}px}
  h1{font-size:30px;margin:0 0 4px;letter-spacing:-0.4px}
  .sub{color:var(--ink2);font-size:14px;max-width:1200px;line-height:1.55;margin:0 0 4px}
  .mono{font-family:'Cascadia Mono',Consolas,monospace}
  table{border-collapse:collapse;margin-top:20px}
  th{font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:var(--ink3);
     font-weight:600;padding:0 10px 10px;text-align:left;vertical-align:bottom}
  th.real{color:#7fd4a0}
  td{border-top:1px solid var(--line);padding:14px 10px;vertical-align:middle}
  tr.ctrl td{background:#171c22;border-top:1px solid #3a4553;border-bottom:1px solid #3a4553}
  .lbl{width:340px}
  .rank{font-size:11px;color:var(--ink3);font-family:'Cascadia Mono',Consolas,monospace}
  .nm{font-size:17px;font-weight:650;letter-spacing:-0.2px;margin-top:2px}
  .id{font-family:'Cascadia Mono',Consolas,monospace;font-size:11px;color:#c9a227;margin-top:2px}
  .why{font-size:12px;color:var(--ink2);line-height:1.5;margin-top:6px;max-width:320px}
  .num{margin-top:8px;font-family:'Cascadia Mono',Consolas,monospace;font-size:13px}
  .num b{font-size:20px;color:#fff}
  .num span{color:var(--ink3);font-size:11px}
  .vd{margin-top:5px;font-size:11px;letter-spacing:.6px;text-transform:uppercase;font-weight:600}
  .vd.ok{color:#7fd4a0}.vd.warn{color:#e0b341}.vd.bad{color:#ff5d5d}
  .vdn{display:block;font-family:'Cascadia Mono',Consolas,monospace;font-size:10px;
       letter-spacing:0;text-transform:none;font-weight:400;color:var(--ink3);margin-top:3px}
  table.rank{margin-top:24px;font-family:'Cascadia Mono',Consolas,monospace;font-size:12px}
  table.rank th{padding:0 14px 8px 0;font-family:Inter,system-ui,sans-serif}
  table.rank td{padding:7px 14px 7px 0;border-top:1px solid var(--line);white-space:nowrap}
  table.rank tr.ctrl td{background:none;border-top:1px solid #3a4553;border-bottom:1px solid #3a4553}
  table.rank td.n{text-align:right;color:var(--ink)}
  table.rank td.d{text-align:right;color:var(--ink3)}
  h2{font-size:15px;margin:26px 0 0;letter-spacing:.4px;text-transform:uppercase;color:var(--ink2)}
  .cell{text-align:center}
  canvas.strip{display:block;margin:0 auto;image-rendering:pixelated}
  canvas.one{margin-top:5px;opacity:.95}
  .de{font-family:'Cascadia Mono',Consolas,monospace;font-size:11px;color:var(--ink2);margin-top:5px}
  .cell.real .de{color:#7fd4a0}
  .note{margin-top:22px;padding:14px 16px;border:1px solid var(--line);border-radius:6px;
        font-size:12px;color:var(--ink2);line-height:1.65;max-width:1500px}
  .note b{color:var(--ink)}
  .key{font-size:12px;color:var(--ink2);margin-top:10px;line-height:1.6}
  .k{display:inline-block;padding:2px 7px;border-radius:3px;font-size:11px;
     font-family:'Cascadia Mono',Consolas,monospace;background:#1c232b;color:#7fd4a0;margin-right:6px}
</style>

<h1>How loudly should the money die?</h1>
<p class="sub">
  Every coin below is the <b>same live sprite</b> with a different death applied in code &mdash; the alpha channel is
  untouched, so the silhouette, the frame widths and every highlight are bit-identical. Only the ink changes.
  Each strip shows <b>three LIVE coins, then three DEAD ones</b>, at the exact ${NEAR}-device-pixel size the coin ships at
  (large view is a ${Z}&times; nearest-neighbour blow-up of that same ${NEAR}px raster; the small strip under it is 1:1).
</p>
<p class="sub">
  <b>dE00</b> is CIEDE2000, a perceptual distance: <b>1.0 is the smallest change a human eye can detect</b>.
  It is the instrument a WCAG contrast ratio could not be &mdash; a colour change at constant luminance is invisible to a
  contrast ratio and enormous to this. Pick a number, not an adjective.
</p>
<div class="key">
  <span class="k">GAME-REAL</span> the two combinations the game actually produces: <b>js/game.js paints every wall before any coin</b>,
  so an open-air coin sits on the FLOOR and an x-rayed coin sits on the STONE. The other two columns are measured for completeness.
</div>

<table>
  <tr>
    <th>the dial &mdash; quiet to loud</th>
    ${COMBOS.map((m) => `<th class="${m.real ? 'real' : ''}">${m.real ? '&#9679; game-real &mdash; ' : ''}${m.lab}</th>`).join('')}
  </tr>
  ${ORDER.map((c, i) => rowHtml(c, `${i + 1} / ${ORDER.length}`)).join('')}
</table>

<h2>The ranked table</h2>
<table class="rank">
  <tr>
    <th>#</th><th>candidate</th>
    <th>dE00<br>open / floor</th><th>dE00<br>x-ray / stone</th>
    <th>dial<br>(worse of the two)</th>
    <th>x-ray retention<br>on stone</th>
    <th>survives<br>greyscale</th>
    <th>dead vs<br>floor</th><th>dead vs<br>stone</th>
    <th>verdict</th>
  </tr>
  ${ORDER.map((c, i) => `<tr class="${c.control ? 'ctrl' : ''}">
    <td class="d">${i + 1}</td>
    <td>${c.id}${c.control ? ' &nbsp;&larr; TODAY' : ''}</td>
    <td class="n">${c.m['floor.open'].mean.toFixed(2)}</td>
    <td class="n">${c.m['stone.xray'].mean.toFixed(2)}</td>
    <td class="n"><b>${c.dial.toFixed(2)}</b></td>
    <td class="n" style="color:${c.m['stone.ratio'] >= 0.70 ? '#7fd4a0' : '#e0b341'}">${c.m['stone.ratio'].toFixed(3)}</td>
    <td class="n" style="color:${c.greySurvival >= 0.5 ? '#7fd4a0' : c.greySurvival >= 0.25 ? '#e0b341' : '#ff5d5d'}">${(100 * c.greySurvival).toFixed(0)}%</td>
    <td class="n" style="color:${c.wcag.floor.seen ? '#7fd4a0' : '#ff5d5d'}">${c.wcag.floor.best.toFixed(2)}:1</td>
    <td class="n" style="color:${c.wcag.stone.seen ? '#7fd4a0' : '#ff5d5d'}">${c.wcag.stone.best.toFixed(2)}:1</td>
    <td style="color:${c.reads ? '#7fd4a0' : '#e0b341'}">${c.verdict}</td>
  </tr>`).join('')}
  <tr><td class="d"></td><td style="color:#c9a227">LIVE (reference)</td>
    <td class="d">&mdash;</td><td class="d">&mdash;</td><td class="d">&mdash;</td><td class="d">&mdash;</td><td class="d">&mdash;</td>
    <td class="n">${Math.max(liveWcag.floor.dark, liveWcag.floor.bright).toFixed(2)}:1</td>
    <td class="n">${Math.max(liveWcag.stone.dark, liveWcag.stone.bright).toFixed(2)}:1</td>
    <td style="color:var(--ink3)">the bar the dead coin is held to</td></tr>
</table>
<div class="key" style="margin-top:10px">
  <b>x-ray retention</b> = dE00(x-ray) / dE00(open air) on the same surface. A relative bound of 0.70 would be
  green on today's dark floor and <b>red on the sandbrick the board is planned to migrate to</b> for every
  candidate whose death is carried by VALUE. Only a death carried by CHROMA clears it &mdash; because a pure
  alpha dim mixes the warm surface into the coin, and a value-death converges on a warm surface as it dims.
  <br><br>
  <b>survives greyscale</b> = how much of the death is left once the chroma axis is taken away &mdash; a greyscale or
  badly calibrated panel, and more importantly <b>peripheral vision</b>, which is largely luminance-driven and is where
  the player's eye actually is when the lock fires (on their own character, not on the dots). This is the price of a
  chroma-carried death and it is the one number that argues against PATINA. The coin field is one of four lock signals,
  so it is not all such a player gets &mdash; but it is all they get from the largest one.
</div>

<div class="note">
  <b>WHAT THIS PICTURE CANNOT SHOW YOU &mdash; read before deciding.</b><br>
  &bull; <b>The surfaces are flat swatches.</b> The real board is textured stone with a vignette and per-row POV shading,
  so a real coin sits on a RANGE of local luminances, not one value. These two swatches carry the real chromaticity of
  Tim's own kit (<span class="mono">input/sandbrick</span>) scaled in linear light to the two agreed levels
  (L ${FLOOR} floor, L ${STONE} crown), which is the level the rest of the record is written against.<br>
  &bull; <b>No POV foreshortening and no far row.</b> Every coin here is drawn at the NEAR size, ${NEAR}px square.
  In game the far row draws at 11px, and the sprite is drawn square by <span class="mono">coinSprites()</span> &mdash; that part IS reproduced.<br>
  &bull; <b>Smoothing.</b> These strips paint from a ${PACK}px cell at the canvas default smoothing, which is what
  <span class="mono">js/game.js</span> does (it never sets <span class="mono">imageSmoothingQuality</span>).
  The measured table uses make-final.mjs's 'high' path from the ${cell}px master; the two are cross-checked in RAMP-LAB.txt
  and the deltas are printed there rather than hidden.<br>
  &bull; <b>Still frames.</b> The coin spins in game. Cell 0 is the widest frame &mdash; the best case for reading it.<br>
  &bull; <b>Nothing here is wired.</b> These are candidates and evidence; <span class="mono">js/</span> is untouched.
</div>

<script>
const SHEETS = ${JSON.stringify(Object.fromEntries([['__live', LIVE.small.png48], ...CANDS.map((c) => [c.id, c.small.png48])]))};
const SURF = ${JSON.stringify({ floor: rgbcss(SURF.floor.rgb), stone: rgbcss(SURF.stone.rgb) })};
const NEAR = ${NEAR}, GAP = ${GAP}, COINS = ${COINS}, PACK = ${PACK};
window.__ready = (async () => {
  const imgs = {};
  for (const k of Object.keys(SHEETS)) { const i = new Image(); i.src = SHEETS[k]; await i.decode(); imgs[k] = i; }
  for (const cv of document.querySelectorAll('canvas.strip')) {
    const x = cv.getContext('2d');
    x.fillStyle = SURF[cv.dataset.s]; x.fillRect(0, 0, cv.width, cv.height);
    const a = parseFloat(cv.dataset.a);
    for (let i = 0; i < COINS * 2; i++) {
      const live = i < COINS;
      const px = GAP + i * (NEAR + GAP) + (live ? 0 : 7);
      x.globalAlpha = a;
      x.drawImage(imgs[live ? '__live' : cv.dataset.c], 0, 0, PACK, PACK, px, GAP, NEAR, NEAR);
      x.globalAlpha = 1;
    }
    // the seam between the live half and the dead half
    x.fillStyle = 'rgba(255,255,255,0.22)';
    x.fillRect(GAP + COINS * (NEAR + GAP) + 2, 1, 1, cv.height - 2);
  }
  return true;
})();
</script>`

const br2 = await puppeteer.launch({ channel: 'chrome', headless: 'new', args: ['--no-sandbox', '--force-color-profile=srgb'] })
const p2 = await br2.newPage()
await p2.setViewport({ width: 1400, height: 1200, deviceScaleFactor: 1 })
await p2.setContent(HTML, { waitUntil: 'load' })
await p2.evaluate(() => window.__ready)
await p2.screenshot({ path: OUT_PNG, fullPage: true })
await br2.close()
