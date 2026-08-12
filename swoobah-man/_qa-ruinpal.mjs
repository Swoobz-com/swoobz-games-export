/* _qa-ruinpal.mjs — the BRIGHT-SAND pitched-ruin palette, as an instrument.
 *
 *   node _qa-ruinpal.mjs          the law table: every law, its measured ratio,
 *                                 its requirement, PASS/FAIL. No browser.
 *   node _qa-ruinpal.mjs probe    re-measure characterpacman/map.jpg and print
 *                                 the REF constants this file is calibrated on.
 *   node _qa-ruinpal.mjs proof    render output/ruin/PAL-PROOF.jpg
 *
 * ── WHY THIS FILE EXISTS ─────────────────────────────────────────────────────
 * `_qa-sandstone.mjs` solved the same four laws by DARKENING THE FLOOR to
 * #312119 (relative luminance 0.018 — black-brown). That passes every check and
 * is still wrong: a near-black floor inverts the board, so the corridors read as
 * trenches and the light stone reads as the walkable surface. It is the
 * documented failure mode and this file must not reproduce it. The credibility
 * gate here is therefore explicit and checked: SAND LUMINANCE MUST EXCEED 0.35.
 *
 * The four laws, and what changes when the board is PITCHED rather than flat:
 *
 *   1 MONEY      a coin must out-read the surface it lies on, >= 3:1.
 *                Solved by COIN DESIGN, not by darkening the ground: a bright
 *                gold ring around a near-black core carries its own contrast.
 *                See "EFFECTIVE CONTRAST OF A TWO-TONE OBJECT" below — that
 *                method is the part that is easy to fudge, so it is written out.
 *   2 GATE       volt #00F0FF must stay >= 2.0x the lit wall top.
 *                Trivially satisfied once the stone is darker than the sand.
 *                The law's SPIRIT (volt beats the brightest thing on the board)
 *                is NOT satisfied by bright sand and that failure is reported.
 *   3 STRUCTURE  the flat-board law "wall face vs floor >= 3:1" is WRONG for a
 *                pitched board and the reference proves it: its wall face vs its
 *                sand is 1.13:1 and its walls read perfectly. The replacement
 *                law is derived and gated below (S1..S4).
 *   4 FIG/GROUND the sand is the walkable space; the walls are mass on it.
 *                Stated as an ORDERING law with a texture-sized margin.
 *
 * ── HOW THE PALETTE IS BUILT ─────────────────────────────────────────────────
 * Not by picking hexes. Two MATERIALS (an albedo each) crossed with five
 * ILLUMINANTS (a light factor each), multiplied in LINEAR light, which is the
 * only space in which "the same sand with less light on it" is a multiplication.
 * Chromaticity comes from that product; the VALUE is then pinned to the exact
 * physical target (albedo x factor) so the law table has integers to bite on.
 *
 * The one non-physical move is deliberate and named: the cast-shadow illuminant
 * is LIFTED from the reference's measured 0.28 to 0.45. Reason, from this repo's
 * own scar tissue (js/game.js:110-119): this maze runs ONE-TILE corridors, and a
 * shadow tuned on a reference with wide courtyards "pooled across the entire
 * width of every corridor and the whole board went uniformly black". A deep cast
 * shadow does not darken a corridor here, it DELETES it.
 */

/* TWO CANDIDATES now live in this file and BOTH stay selectable:
 *
 *   node _qa-ruinpal.mjs                 dark stone (the original), law table
 *   node _qa-ruinpal.mjs pale            PALE SANDSTONE, law table
 *   node _qa-ruinpal.mjs proof           output/ruin/PAL-PROOF.jpg
 *   node _qa-ruinpal.mjs proof pale      output/ruin/PAL-PROOF-PALE.jpg
 *   node _qa-ruinpal.mjs match pale      whole-panel distribution vs the reference
 *   node _qa-ruinpal.mjs proof pale tall the wall-height experiment (palette untouched)
 *
 * The candidate word may come before or after the mode word. Everything below
 * this line reads the ACTIVE candidate's spec — the law list, the thresholds and
 * the measurement method are IDENTICAL for both, which is the only way the two
 * tables can be compared. No law was added, removed, softened or re-paired to
 * let either candidate through; the pale one FAILS TWO GATES and says so. */
const ARGS = process.argv.slice(2);
const CAND = ARGS.find((a) => a === 'dark' || a === 'pale') || 'dark';
/* `tall` re-renders the proof with the wall heights raised, PALETTE UNTOUCHED.
 * It exists because the `match` mode's most important result — that the pale
 * candidate's remaining distance from the photograph is mostly GEOMETRY and not
 * colour — was originally produced by hand-editing H_IN/H_OUT and reverting,
 * which left a number in this file that nothing could reproduce. A claim that
 * cannot be re-derived is not evidence, so it is a flag now:
 *     node _qa-ruinpal.mjs proof pale tall   -> output/ruin/PALE-TALL-EXPERIMENT.jpg
 *     node _qa-ruinpal.mjs match pale tall   -> measures that file                  */
const TALL = ARGS.includes('tall');
const MODE = ARGS.find((a) => a !== 'dark' && a !== 'pale' && a !== 'tall') || 'laws';
const REFIMG = 'C:/Users/Erstr/OneDrive/Bureaublad/characterpacman/map.jpg';
const OUT = 'output/ruin';

/* ── colour maths ─────────────────────────────────────────────────────────── */
const cl = (v) => Math.max(0, Math.min(255, v));
const parse = (h) => { h = h.replace('#', ''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
const hex = (r, g, b) => '#' + [r, g, b].map((v) => Math.round(cl(v)).toString(16).padStart(2, '0')).join('');
const s2l = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const l2s = (v) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
const linOf = (h) => parse(h).map(s2l);
const lumLin = (t) => 0.2126 * t[0] + 0.7152 * t[1] + 0.0722 * t[2];
const hexOfLin = (t) => hex(l2s(t[0]), l2s(t[1]), l2s(t[2]));
/* L accepts a hex OR a bare relative luminance, so a law can be written against
 * a number that no hex has to exist for yet. */
const L = (c) => (typeof c === 'number' ? c : lumLin(linOf(c)));
/* WCAG 2.2 contrast ratio. The 0.05 is the flare term; it is what makes the
 * ratio saturate at 21:1 and it is why "9:1 against bright sand" has a ceiling. */
const R = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
/* Pure luminance ratio — the GATE law is stated in these, not in WCAG. */
const X = (a, b) => L(a) / L(b);

/* CIELAB, D65. Only used for the two questions value cannot answer: how far is
 * the oasis from volt in HUE, and how far is the coin core from the sand. */
function lab(c) {
  const [r, g, b] = typeof c === 'string' ? linOf(c) : c;
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  const y = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 1.0;
  const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  const [fx, fy, fz] = [f(x), f(y), f(z)];
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}
const hueDeg = (c) => { const [, a, b] = lab(c); let d = Math.atan2(b, a) * 180 / Math.PI; return d < 0 ? d + 360 : d; };
const hueGap = (a, b) => { const d = Math.abs(hueDeg(a) - hueDeg(b)) % 360; return d > 180 ? 360 - d : d; };
const dE76 = (a, b) => { const p = lab(a), q = lab(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };

/* ── THE REFERENCE, MEASURED ──────────────────────────────────────────────────
 * `node _qa-ruinpal.mjs probe` reproduces every number below off
 * characterpacman/map.jpg. They are baked in so the law table runs in 40ms with
 * no browser; re-run the probe if the reference is ever re-rendered.
 *
 * The sun in the reference is high and from the upper right; cast shadows run
 * down-left. `faceSun` is a right-facing wall face, `faceShade` a left-facing
 * one, and `foot` is the darkest row of the profile scans across a wall base —
 * measured with a profile rather than a hand-placed box, because the contact
 * band is 3-6 px tall and a guessed box lands on the wrong side of it.
 */
const REF = {
  wallTop:    '#e3b68c',   // p50, top wall.  L 0.517  (the bottom wall reads 0.489)
  faceSun:    '#e0a069',   // p50, E-facing perimeter face — toward the sun
  faceShade:  '#a76042',   // p50, S-facing (camera-facing) face.  W-facing reads 0.187/0.143
  foot:       '#814c34',   // profile A darkest row, y=0.199 — the contact band at a wall base
  sand:       '#e4ac72',   // p50, courtyard
  sandShadow: '#97533c',   // p50, cast shadow A (shadow B reads 0.168)
  coinRing:   '#dfac4a',   // p50 inside a coin box — the gold face
  coinCore:   '#35743c',   // p10 inside the same box — the dark jade inlay
  water:      '#59ab97',   // p50, the oasis.  L 0.335, LAB hue 175.1 deg
  waterDeep:  '#3b776d',   // p05, the same box. L 0.152, hue 181.3
  waterBrite: '#5bb1a5',   // p90, the same box. L 0.364, hue 183.7 — and THIS is
                           // the tone laws 2e/2f actually bite on, because 2e is
                           // stated against the oasis at its BRIGHTEST. Note the
                           // correlation: the reference's pool gets MORE cyan as
                           // it gets brighter, i.e. its worst tone for both laws
                           // is the same tone. That is why "just use the
                           // reference's turquoise" is not one decision but two.
};
/* THE REFERENCE ALREADY USES THE TWO-TONE COIN and it is still not enough. Its
 * gold face is 1.06:1 on its own sand — invisible — and its dark jade inlay
 * reaches only 2.75:1, under the 3:1 UI floor. That is the single most useful
 * thing the probe found: the coin DESIGN is the right route, and the reference
 * proves the core has to go considerably darker than the reference takes it. */

/* Registry tokens that are NOT ours to move. */
const GOLD = '#f0b542';    // money — shared across assay / vending / swoobah
const VOLT = '#00F0FF';    // the player AND the GATE, and nothing else
const COAL = '#0D0F15';    // the cast's outline colour, CAST_PAL *.dark

/* ── THE MODEL ────────────────────────────────────────────────────────────────
 * ALBEDO (linear reflectance). Pale desert sand really is 0.35-0.45; weathered
 * desert-varnished sandstone / mud brick really is 0.10-0.20. The whole board
 * hangs on choosing a DARKER STONE rather than a darker sun: the sand and the
 * wall tops are the same orientation under the same sky, so the only physical
 * way for a wall top to be darker than the sand is for the stone to be darker
 * than the sand. That is also why the reference cannot be copied — its stone and
 * its sand have almost the same albedo, which is what puts its wall tops at
 * L 0.517 and kills the gate.
 *
 * A_SAND is set to the REFERENCE'S OWN measured sand luminance (0.472). That is
 * deliberate and it is the strongest form of the credibility claim: this is not
 * "bright enough to pass a gate", it is the same brightness as the sunlit sand
 * in the picture we are copying. Every other value in the palette then has to
 * work around it rather than the other way round.
 */
/* ── THE TWO CANDIDATES, AND THE ONE VARIABLE BETWEEN THEM ────────────────────
 * DARK  A_STONE 0.140. Written to satisfy law 2a — "volt must be >= 2.0x the lit
 *       wall top" — which caps the wall top at L 0.348 and therefore caps the
 *       stone albedo at 0.348. It passes every gate. It also inverts the single
 *       most identifying property of the photograph it is copying: the reference
 *       reads as PALE CREAM-PINK STONE IN BRIGHT SUN at L 0.517, and the dark
 *       candidate renders it at L 0.140 — dark chocolate.
 *
 * PALE  A_STONE 0.505 — the mean of the reference's OWN two measured wall tops
 *       (0.517 top wall, 0.489 bottom wall). Not "bright enough to look right":
 *       the same value as the stone in the picture. The stone anchor becomes the
 *       reference's own measured wall-top hex, because at this albedo it no
 *       longer has to be pushed redder to survive being dark — the dark
 *       candidate's #c4794a at albedo 0.505 would render as salmon, not stone.
 *
 * NOTHING ELSE MOVES between them except the oasis, which is a separate
 * decision and is documented at PAL.water. Sand, all five illuminants, the coin
 * construction, the occlusion factor, every threshold and the whole law list are
 * shared, so any difference in the table is caused by the stone and only by the
 * stone.
 *
 * WHAT THE PALE CANDIDATE COSTS, up front, both of them measured below:
 *   2a  volt / lit wall top      1.38x  — FAILS the 2.00x floor.
 *   F1  darkest walkable > brightest wall — INVERTED, FAILS.
 * Those are the only two, they are the same claim in two costumes ("the stone
 * must be darker than everything walkable"), and THE REFERENCE FAILS BOTH OF
 * THEM TOO, by 1.35x and 2.03x respectively. Whether that makes them wrong or
 * makes the reference unshippable is a judgement, not a measurement, and this
 * file does not make it: it prints FAIL and shows the reference's own number
 * beside it. */
const CANDIDATES = {
  dark: {
    label: 'bright sand, dark stone, pitched',
    A_SAND: 0.470, A_STONE: 0.140, STONE_ANCHOR: '#c4794a',
    /* THE OASIS as deep shaded green — see PAL.water. */
    WATER_ANCHOR: '#1c6b4a', WATER_L: 0.070,
    WATERLIT_ANCHOR: '#2c8a63', WATERLIT_L: 0.130,
    stoneNote: '0.30 x the sand. Dark red-brown ruin stone. Capped by law 2a.',
    /* the ORIGINAL, HAND-PICKED illuminant chromaticities. Kept exactly, so this
     * candidate's twelve hexes are unchanged to the byte. See TINTS below. */
    TINTS: { SUN_H: '#fff4e0', SUN_V: '#fff0d8', SKY_V: '#cfe0ff', SKY_H: '#f2eeff', OCC: '#ffd9b8' },
    tintNote: 'hand-picked (blue sky on vertical faces)',
    proof: 'PAL-PROOF.jpg',
  },
  pale: {
    label: 'PALE SANDSTONE — the reference\'s own stone value',
    A_SAND: 0.470, A_STONE: 0.505, STONE_ANCHOR: '#e3b68c',
    /* THE OASIS restored toward the reference's turquoise. Both tones are the
     * reference's own hue (LAB 175.1 deg); only the VALUES are ours, and only
     * because 2e forces them:
     *   deep  0.152 — the reference's own p05, taken unchanged.
     *   rim   0.316 — NOT the reference's p90 (0.364). 2e permits at most
     *         L(volt)/2.00 = 0.3477 for the oasis's brightest tone, and the
     *         board's own texture budget is +/-10% linear, so a flat value of
     *         0.3477 would break 2e on its own highlights. 0.3477 / 1.10 =
     *         0.3161. That is the whole derivation; it is the reference's
     *         turquoise held 13% below its sunlit shallows. */
    WATER_ANCHOR: '#59ab97', WATER_L: 0.152,
    WATERLIT_ANCHOR: '#59ab97', WATERLIT_L: 0.316,
    stoneNote: '1.07 x the sand — the reference\'s own measured wall top (0.517/0.489).',
    /* ── THE ILLUMINANT CHROMATICITIES, MEASURED INSTEAD OF PICKED ─────────────
     * The five tints in the dark candidate were hand-picked, and the vertical
     * ones are physically wrong for a desert: SKY_V was #cfe0ff, a BLUE SKY.
     * A shaded vertical face standing in bright sand is lit overwhelmingly by
     * warm BOUNCE off that sand, not by the sky, and the reference proves it
     * outright — its shade face #a76042 is hue 48.6 with chroma 39.2, WARMER
     * AND MORE SATURATED than its own sunlit wall top (68.8 / 29.5). No blue
     * illuminant can produce that; blue can only cool and desaturate.
     *
     * At albedo 0.140 nobody could see the error (the shade face sat at L 0.045,
     * where hue is invisible). At albedo 0.505 it is the second most visible
     * surface on the board, and it rendered grey-mauve — dE76 28.5 from the
     * reference's own shade face. That is the difference between "sandstone in
     * shadow" and "concrete".
     *
     * So for this candidate every tint is MEASURED off the reference as the
     * per-channel linear ratio of a surface to its full-sun-horizontal sibling,
     * luminance-normalised:
     *   SUN_H #ffffff  identity. The material anchors ARE the reference's own
     *                  sunlit surfaces, so any extra tint here double-counts the
     *                  sun. The old #fff4e0 was exactly that double-count.
     *   SUN_V #b09d87  = faceSun / wallTop.      (its factor measured 0.783)
     *   SKY_V #c99387  = faceShade / wallTop.    (its factor measured 0.301)
     *   SKY_H #b996a7  = geometric mean of sandShadowA/sand and sandShadowB/sand.
     *   OCC   #bb96a1  = foot / sand.            (its factor measured 0.200)
     *
     * ONLY THE CHROMATICITIES ARE TAKEN. Every FACTOR stays exactly as the dark
     * candidate set it, because the factors are separately reasoned and gated
     * (SUN_V deliberately below the reference's 0.783, SKY_H deliberately above
     * its 0.254-0.344, OCC deliberately far below its 0.200 — all documented at
     * LIT). And because tone() pins each surface's luminance to albedo x factor,
     * a tint change moves no INTENDED luminance. Verified empirically by running
     * the pale candidate with both tint sets and diffing the law rows: every row
     * keeps its verdict and no ratio moves by more than 0.5%. That residual is
     * NOT the model — it is 8-bit quantisation of the output hex (the warm sand
     * hex #e4ac72 lands at L 0.4721 against an intended 0.4700, +0.46%, and that
     * 0.46% is the whole of the drift in laws 1a/1b/F3-F7). It is honest to call
     * this ratio-neutral to within quantisation; it is NOT honest to call it
     * identical, and the earlier draft of this comment did. One side effect of
     * that rounding: F6's "worst hunter" tie-breaks to `ambusher` instead of
     * `flanker`, both at 1.46:1 — the same failure, a different name on it.
     * The LOOK is bought for free.
     *
     * Result, chromatic error vs the reference measured at matched luminance:
     *   surface     picked tints   measured tints
     *   sandLit        dE 7.1          dE 0.0
     *   sandShade      dE 15.9         dE 4.8
     *   wallTop        dE 7.8          dE 0.0
     *   wallSun        dE 5.5          dE 0.0
     *   wallShade      dE 28.5         dE 0.0
     *   wallFoot       dE 7.0          dE 0.6                                  */
    TINTS: { SUN_H: '#ffffff', SUN_V: '#b09d87', SKY_V: '#c99387', SKY_H: '#b996a7', OCC: '#bb96a1' },
    tintNote: 'MEASURED off the reference (warm sand-bounce on vertical faces)',
    proof: 'PAL-PROOF-PALE.jpg',
  },
};
const C = CANDIDATES[CAND];
/* one name, used by BOTH `proof` (which writes it) and `match` (which reads it),
 * so the two modes can never end up looking at different files. */
const PROOF_NAME = TALL
  ? (CAND === 'pale' ? 'PALE-TALL-EXPERIMENT.jpg' : CAND.toUpperCase() + '-TALL-EXPERIMENT.jpg')
  : C.proof;
const A_SAND  = C.A_SAND;   // -> sand in full sun lands here. MUST stay > 0.35.
const A_STONE = C.A_STONE;  // see stoneNote

/* ILLUMINANTS: {tint, factor}. factor is relative to full horizontal sun+sky.
 * Every factor below is checked against what the probe measured on the
 * reference, expressed as a fraction of ITS lit wall top (L 0.517) or ITS lit
 * sand (L 0.472), because those two are the horizontal-full-sun surfaces.
 *
 * SUN_H  1.00  horizontal, full sun + full sky      (sand, wall tops)
 * SUN_V  0.62  vertical facing the sun. Physical for a ~60deg sun: the direct
 *              term goes cos(60)/sin(60) = 0.58, plus a vertical face sees half
 *              the sky. REFERENCE: its E-facing face 0.420 / top 0.517 = 0.81 —
 *              flattered, illustrated. We deliberately do NOT copy that: a
 *              bigger top/face step is the cue that has to make up for our
 *              lifted cast shadows.
 * SKY_V  0.32  vertical facing away: sky + sand bounce, no sun.
 *              REFERENCE: S-facing 0.170/0.517 = 0.33, W-facing 0.187/0.517 =
 *              0.36 and 0.143/0.517 = 0.28. 0.32 sits in the middle. MEASURED,
 *              not chosen.
 * SKY_H  0.45  horizontal in cast shadow. REFERENCE: 0.131/0.472 = 0.28 and
 *              0.168/0.472 = 0.36. LIFTED above both — see the header: one-tile
 *              corridors, where a deep cast shadow does not darken a corridor,
 *              it deletes it.
 * OCC    0.055 the crevice where a wall meets the ground. Sky almost fully
 *              occluded, grazing bounce only. REFERENCE: its contact band
 *              0.101/0.472 = 0.21, which is FAR too light to carry a silhouette
 *              (it gives the reference C1 = 1.20:1 — see S1). This is the one
 *              number where we must beat the reference outright, and it is
 *              chosen as the largest value that still clears 3:1 against
 *              SHADOWED sand: 3:1 on sand-in-shadow forces OCC <= 0.079.
 */
/* THE FACTORS ARE SHARED BY BOTH CANDIDATES AND ARE NOT NEGOTIABLE HERE — they
 * are what every ratio in the law table is built out of. Only the TINT (the
 * chromaticity) is candidate-specific, and a tint moves no luminance at all
 * because tone() re-pins each surface to albedo x factor. See C.TINTS. */
const LIT = {
  SUN_H: { tint: C.TINTS.SUN_H, f: 1.000 },
  SUN_V: { tint: C.TINTS.SUN_V, f: 0.620 },
  SKY_V: { tint: C.TINTS.SKY_V, f: 0.320 },
  SKY_H: { tint: C.TINTS.SKY_H, f: 0.450 },
  OCC:   { tint: C.TINTS.OCC,   f: 0.055 },
};

/* material x illuminant -> hex. Chromaticity from the product, VALUE pinned to
 * albedo x factor so the law table measures the number the model intended
 * rather than the number the tints happened to produce. */
function tone(anchorHex, albedo, ill) {
  const m = linOf(anchorHex), i = linOf(ill.tint);
  const p = [m[0] * i[0], m[1] * i[1], m[2] * i[2]];
  const k = (albedo * ill.f) / lumLin(p);
  return hexOfLin([p[0] * k, p[1] * k, p[2] * k]);
}
/* A single material at an explicit luminance, chromaticity preserved. */
function at(anchorHex, targetL) {
  const m = linOf(anchorHex), k = targetL / lumLin(m);
  return hexOfLin([m[0] * k, m[1] * k, m[2] * k]);
}

const SAND_ANCHOR  = REF.sand;       // the reference's own sand hue
const STONE_ANCHOR = C.STONE_ANCHOR; // dark: the reference's stone hue pushed one
                                     // step redder so a DARK stone still reads as
                                     // sandstone rather than as mud.
                                     // pale: the reference's measured wall top,
                                     // taken unchanged — at this albedo no push
                                     // is needed and the push would make salmon.

/* ── THE CANDIDATE PALETTE ────────────────────────────────────────────────── */
const PAL = {
  sandLit:    tone(SAND_ANCHOR,  A_SAND,  LIT.SUN_H),
  sandShade:  tone(SAND_ANCHOR,  A_SAND,  LIT.SKY_H),
  wallTop:    tone(STONE_ANCHOR, A_STONE, LIT.SUN_H),
  wallSun:    tone(STONE_ANCHOR, A_STONE, LIT.SUN_V),
  wallShade:  tone(STONE_ANCHOR, A_STONE, LIT.SKY_V),
  wallFoot:   tone(SAND_ANCHOR,  A_SAND,  LIT.OCC),
  coinRing:   GOLD,
  /* THE CORE. Solved, not picked, and there are TWO constraints on it:
   *   the FLOOR   3:1 against sand IN SHADOW (L 0.212) permits up to L 0.0372
   *   the TARGET  9:1 against sand IN SUN    (L 0.470) demands      L 0.0078
   * The target is the tighter of the two, so the target sets the value, and it
   * is written as the arithmetic rather than as a hex so it cannot drift out of
   * step with the sand. What it costs is stated in the MONEY section: the coin
   * then contains the darkest value on the board, darker than full ground
   * occlusion — legitimate for a recess inside the disc's own thickness, and
   * checked rather than assumed. */
  coinCore:   at(GOLD, (A_SAND + 0.05) / 9 - 0.05),
  /* THE SEAT — the coin's OWN contact shadow, the same move the wall makes at
   * S1: the object's silhouette against the ground is carried by its shadow,
   * never by its body. At full ground occlusion, same as wallFoot. */
  coinSeat:   at(GOLD, 0.024),
  water:      null,   // filled below
  gate:       VOLT,
  /* THE GATE JAMB — the surface volt is actually seen against, and it is NOT
   * `wallShade`. An aperture is a hole cut THROUGH a wall, so its reveal (the
   * jamb) is the stone inside the opening, occluded by the wall's own thickness
   * on both sides and by its head above. It sees almost no sky and no sun at
   * all: that is the OCC illuminant, the same one the wall foot uses, not the
   * SKY_V one an exposed south face uses.
   *
   * This is a DRAWING correction, not a threshold move, and it is worth being
   * explicit about the direction it pushes: a darker jamb makes 2c/2d EASIER.
   * So 2c/2d are deliberately LEFT GATED ON `wallShade` — the brighter, harder
   * surface — and the jamb-as-drawn is reported beside them as 2c'/2d'. Nothing
   * in the table gets easier because of this token; the render just stops
   * claiming a "dark aperture" it did not draw.
   *
   * It matters far more to the pale candidate than to the dark one. On dark
   * stone `wallShade` is already L 0.045 and volt beats it 15.4x, so the jamb
   * is a rounding error. On pale stone `wallShade` is L 0.162 and volt beats it
   * only 4.30x / 3.52:1 — passing, but with 17% of margin on a 3.00 floor, and
   * that thin margin is the single strongest argument AGAINST dropping 2a.
   * Drawn as a real reveal the same gate measures 25.0x / 9.58:1, which is
   * better than the dark candidate's, and the argument goes away. */
  gateJamb:   null,   // filled below, after tone() has the stone anchor
};
PAL.gateJamb = tone(C.STONE_ANCHOR, A_STONE, LIT.OCC);
/* THE OASIS. The reference's pool is a bright turquoise at L 0.334 and volt is
 * only 2.08x above it — a large cyan lake competing with the two objects that
 * are allowed to be cyan (the player, the GATE). So the oasis is re-specified as
 * DEEP SHADED WATER: dark, and pushed off volt's hue toward green. Both moves
 * are checked as law 2d, not asserted. */
PAL.water = at(C.WATER_ANCHOR, C.WATER_L);
/* The shallow rim of the pool, so the oasis reads as WATER and not as a lawn.
 * It is the brightest thing the oasis is allowed to contain, so it is the value
 * law 2e is actually measured against: volt / waterLit must still clear 2.0x. */
PAL.waterLit = at(C.WATERLIT_ANCHOR, C.WATERLIT_L);

/* THE COIN, as geometry — because the area fractions are what the effective
 * contrast method below is allowed to use, so they have to be derived, not
 * asserted. COIN_R is 1.45 logical px (js/game.js:825) -> a 2.9 px disc. The
 * gold ring must stay >= 0.5 logical px wide or it stops rendering at all, which
 * caps the core at r = 0.90 -> (0.90/1.45)^2 = 38.5% of the disc. The seat is
 * the existing oversized offset disc (game.js:1176-1180): rx 1.16r, ry 1.02r,
 * pushed down 0.34r, of which about 0.263 pi r^2 is not hidden by the coin.
 * FOOTPRINT = 1.263 pi r^2, so:  ring .487   core .305   seat .208 */
const COIN = { ringArea: 0.487, coreArea: 0.305, seatArea: 0.208, outerR: 1.45, coreR: 0.90 };

/* ── EFFECTIVE CONTRAST OF A TWO-TONE OBJECT ──────────────────────────────────
 * This is the number that is easy to fudge, so here is exactly what is computed.
 *
 *   C_edge      the strongest WCAG ratio between any tone of the object that
 *               covers >= 25% of its footprint and the background it lies on.
 *               DETECTION is driven by the strongest luminance edge on or inside
 *               the object's boundary, not by its average: a black disc with a
 *               white rim is far easier to find on grey than a uniform grey disc
 *               of identical mean. The 25% area floor is what stops a one-pixel
 *               sliver from carrying the claim — at ship size the coin is ~5 CSS
 *               px across, so a tone under a quarter of the disc is under 1.3
 *               CSS px wide and the display averages it away.
 *   C_internal  ring vs core. This is what lets the object carry its own
 *               contrast instead of borrowing the background's. Gated at 3:1.
 *   C_blob      the AREA-WEIGHTED MEAN of the tones, weighted in LINEAR
 *               luminance and then converted back to a ratio, vs the background.
 *               The worst case: what survives when the object is blurred below
 *               resolution. Reported WITHOUT a gate, because the coin IS
 *               resolvable at ship size — but it is the number that says how
 *               much of the design is a bet on resolution. A two-tone object
 *               TRADES C_blob for C_edge and the trade reverses if the coin ever
 *               drops below ~4 CSS px.
 *
 * The number quoted as "the coin's contrast on sand" is C_edge. Quoting
 * C_internal as if it were contrast against the background is the specific fudge
 * this method exists to prevent: internal contrast proves the object has
 * structure, it does not prove the object separates from what it lies on.
 */
function twoTone(tones, bg) {
  const eligible = tones.filter((t) => t.area >= 0.25);
  const edge = Math.max(...eligible.map((t) => R(t.hex, bg)));
  const meanL = tones.reduce((s, t) => s + t.area * L(t.hex), 0);
  return {
    edge,
    blob: R(meanL, bg),
    carrier: eligible.reduce((a, t) => (R(t.hex, bg) > R(a.hex, bg) ? t : a)).name,
  };
}
const COIN_TONES = [
  { name: 'ring', hex: PAL.coinRing, area: COIN.ringArea },
  { name: 'core', hex: PAL.coinCore, area: COIN.coreArea },
  { name: 'seat', hex: PAL.coinSeat, area: COIN.seatArea },
];

/* ── THE ACTORS, by the same method ───────────────────────────────────────────
 * Module scope, because the proof render quotes these numbers too and a number
 * computed twice is a number that will disagree with itself eventually.
 *
 * PLAYER_BODY_ART (js/game.js:1545) is 132 occupied cells of a 12x12: light '+'
 * 15 (11.4%), body '#' 96 (72.7%), shade '-' 21 (15.9%). ONLY THE BODY clears
 * the 25% area floor, so the player's C_edge on lit sand simply IS his volt —
 * and volt on bright sand is 1.58:1. There is no dark tone with enough area to
 * rescue him: the sprite was authored against a near-black floor, where it never
 * needed one.
 *
 * The fix is one line of sprite grammar and it is the SAME move the coin and the
 * wall already make — the object supplies its own dark edge. A 1px coal ring
 * round the 12x12 body is 44 cells of 176 = 25.0%, exactly at the area floor,
 * and the ground-contact ellipse takes it to ~33%. */
const PLAYER_SHIPPED = [
  { name: 'light rim', hex: '#7CFBFF', area: 0.114 },
  { name: 'volt body', hex: VOLT, area: 0.727 },
  { name: 'shade', hex: '#00848C', area: 0.159 },
];
const PLAYER_FIXED = [
  { name: 'light rim', hex: '#7CFBFF', area: 0.086 },
  { name: 'volt body', hex: VOLT, area: 0.545 },
  { name: 'shade', hex: '#00848C', area: 0.039 },
  { name: 'coal outline + contact', hex: COAL, area: 0.330 },
];
/* The cast is a BONE VALUE RAMP (game.js:1502-1526) — five LIGHT bodies chosen
 * against a near-black floor. Bright sand is a light ground. Their only dark
 * tone is the coal visor, a handful of cells, far under the 25% area floor. */
const CAST = {
  chaser: ['#F2EEE4', '#C2B8A6'], ambusher: ['#d7dce3', '#a7b0bc'],
  flanker: ['#C9C2B0', '#8f97a3'], erratic: ['#a7b0bc', '#8f97a3'],
  stalker: ['#8f97a3', COAL],
};
const shipLit = twoTone(PLAYER_SHIPPED, PAL.sandLit), shipSh = twoTone(PLAYER_SHIPPED, PAL.sandShade);
const fixLit = twoTone(PLAYER_FIXED, PAL.sandLit), fixSh = twoTone(PLAYER_FIXED, PAL.sandShade);
let castShip = 99, castFix = 99, castWorstName = '';
for (const k in CAST) {
  const ship = twoTone([{ name: 'body', hex: CAST[k][0], area: 0.70 },
                        { name: 'shade', hex: CAST[k][1], area: 0.30 }], PAL.sandLit).edge;
  if (ship < castShip) { castShip = ship; castWorstName = k; }
  castFix = Math.min(castFix, twoTone([{ name: 'body', hex: CAST[k][0], area: 0.47 },
    { name: 'shade', hex: CAST[k][1], area: 0.20 },
    { name: 'coal outline + contact', hex: COAL, area: 0.33 }], PAL.sandLit).edge);
}

/* ── THE PITCHED-SCENE STRUCTURE LAW ──────────────────────────────────────────
 * The flat-board law is "wall FACE vs floor >= 3:1", and on a flat board that is
 * correct because value is the ONLY channel that says a wall is a wall. The
 * reference falsifies it for a pitched board: its face-vs-sand is 1.13:1 and its
 * walls are unmistakable. So the 3:1 is not wrong — it is measured on the wrong
 * pair. A pitched wall offers three independent cues:
 *
 *   C1  SILHOUETTE   the darkest band at the wall's foot vs the ground it abuts.
 *   C2  SELF-MODEL   the wall's top face vs its own darkest visible side face.
 *   C3  CAST SHADOW  lit ground vs the ground inside the wall's shadow.
 *
 * They are NOT interchangeable, and that asymmetry is the whole law:
 *
 *   C1 exists at EVERY wall boundary regardless of sun azimuth, camera yaw or
 *      which side of the wall the player is on. It is the only cue that is
 *      always present, so it INHERITS THE FLAT BOARD'S 3:1 UNCHANGED. The number
 *      does not move; only the pair it is measured on moves, from face-vs-floor
 *      to foot-vs-floor. And it must hold in BOTH lighting states, because a
 *      corridor on the shade side is entirely inside a cast shadow.
 *   C2 needs the top face to be visible — false for a wall seen edge-on.
 *   C3 needs the shadow to fall on visible ground — false on the sun side, where
 *      the shadow is hidden behind the wall.
 *   C2 and C3 are therefore BONUSES. They are gated at "at least as strong as
 *      the reference's own", so the board cannot claim a pitch it did not draw,
 *      and they may not be traded against C1.
 *
 *   S4 composite: the three cues summed in STOPS (log2 of each ratio) must beat
 *      the reference's own composite. This is what stops the palette from
 *      passing S1..S3 individually while being flatter overall than the thing it
 *      is copying.
 *
 * The two thresholds that are neither inherited nor measured off the reference
 * are S3's 1.50 and F1's 1.25, and both come from ONE assumed constant: the
 * board's own surface texture is budgeted at +/-10% linear (peak-to-peak
 * 1.22:1). js/game.js:120-135 records the last time that was got wrong — an
 * 0.028-alpha white checker lifted the floor from L 24.9 to L 31.4, a 26% move.
 *   F1 (an ORDERING must survive texture)  -> 1.22 rounded up to 1.25
 *   S3 (a shadow EDGE must be unambiguous, i.e. twice the texture in stops)
 *                                          -> 2 x log2(1.22) = 0.573 st = 1.49
 * If the ruin renderer's texture is ever measured, re-derive both from it.
 */
const TEXTURE_PP = 1.22;
const GATE_S3 = 1.50, GATE_F1 = 1.25;
const cue = {
  C1: Math.min(R(PAL.wallFoot, PAL.sandLit), R(PAL.wallFoot, PAL.sandShade)),
  C2: Math.min(R(PAL.wallTop, PAL.wallSun), R(PAL.wallTop, PAL.wallShade)),
  C3: R(PAL.sandLit, PAL.sandShade),
};
const refCue = {
  C1: Math.min(R(REF.foot, REF.sand), R(REF.foot, REF.sandShadow)),
  C2: Math.min(R(REF.wallTop, REF.faceSun), R(REF.wallTop, REF.faceShade)),
  C3: R(REF.sand, REF.sandShadow),
};
const stops = (c) => Math.log2(c.C1) + Math.log2(c.C2) + Math.log2(c.C3);

/* ── reporting ────────────────────────────────────────────────────────────── */
/* Two KINDS of check, and keeping them apart is the difference between an
 * honest table and a flattering one:
 *   'pal'  — a gate on THIS palette. Every one must pass or the palette is not
 *            shippable, and none of them may be lowered.
 *   'find' — a measured FAILURE that the palette cannot fix, because the thing
 *            that fails is not the palette. Reported with the change that would
 *            fix it, and the fixed version is measured beside it.
 * A 'find' failure never counts toward the palette verdict, and a 'pal' failure
 * always does. */
const rows = [];
let fails = 0, finds = 0, palChecks = 0;
function law(id, name, got, req, ok, unit = ':1', kind = 'pal') {
  if (kind === 'pal') { palChecks++; if (!ok) fails++; } else if (!ok) finds++;
  rows.push({ id, name, got: got.toFixed(2) + unit, req, ok, kind });
}
function section(t) { rows.push({ sec: t }); }
function note(t) { rows.push({ note: t }); }

function table() {
  const w = 46;
  console.log('\n  ' + 'LAW'.padEnd(6) + 'check'.padEnd(w) + 'measured'.padStart(10) + '   requirement'.padEnd(34) + '');
  console.log('  ' + '-'.repeat(6 + w + 10 + 34));
  for (const r of rows) {
    if (r.sec) { console.log('\n  ' + r.sec); continue; }
    if (r.note) { console.log('  ' + ' '.repeat(6) + r.note); continue; }
    console.log('  ' + r.id.padEnd(6) + r.name.padEnd(w) + r.got.padStart(10) +
      '   ' + r.req.padEnd(30) + (r.ok ? 'PASS' : (r.kind === 'pal' ? 'FAIL' : 'FAIL*')));
  }
}

/* ═══════════════════════════════════════════════════════════════════════════ */
if (MODE === 'laws') {
  console.log('\n  ── CANDIDATE "' + CAND.toUpperCase() + '" — ' + C.label + ' ──');
  console.log('    stone albedo ' + A_STONE.toFixed(3) + '  ·  sand albedo ' + A_SAND.toFixed(3) +
    '  ·  ' + C.stoneNote);
  console.log('    illuminant tints: ' + C.tintNote + '  (factors are shared and unchanged)');
  console.log('    chromatic error vs the reference, at MATCHED luminance (dE76 — value excluded):');
  {
    const atL = (c, t) => { const m = linOf(c), k = t / lumLin(m); return hexOfLin([m[0] * k, m[1] * k, m[2] * k]); };
    const chrom = [['sandLit', PAL.sandLit, REF.sand], ['sandShade', PAL.sandShade, REF.sandShadow],
      ['wallTop', PAL.wallTop, REF.wallTop], ['wallSun', PAL.wallSun, REF.faceSun],
      ['wallShade', PAL.wallShade, REF.faceShade], ['wallFoot', PAL.wallFoot, REF.foot]];
    console.log('      ' + chrom.map(([n, a, b]) => n + ' ' + dE76(atL(a, L(b)), b).toFixed(1)).join('  ·  '));
  }
  console.log('\n  ── CANDIDATE PALETTE vs THE REFERENCE ──');
  console.log('    surface                ours        L        reference   L      delta');
  const pairs = [
    ['sand floor (lit)',        PAL.sandLit,   REF.sand],
    ['sand floor (in shadow)',  PAL.sandShade, REF.sandShadow],
    ['wall top (lit)',          PAL.wallTop,   REF.wallTop],
    ['wall face (sun side)',    PAL.wallSun,   REF.faceSun],
    ['wall face (shade side)',  PAL.wallShade, REF.faceShade],
    ['wall foot / contact',     PAL.wallFoot,  REF.foot],
    ['coin ring',               PAL.coinRing,  REF.coinRing],
    ['coin centre',             PAL.coinCore,  REF.coinCore],
    ['oasis water',             PAL.water,     REF.water],
  ];
  for (const [n, a, b] of pairs) {
    const d = L(a) / L(b);
    console.log('    ' + n.padEnd(24) + a + '  ' + L(a).toFixed(3).padStart(6) +
      '     ' + b + '  ' + L(b).toFixed(3).padStart(6) +
      '   ' + (d >= 1 ? d.toFixed(2) + 'x' : '/' + (1 / d).toFixed(2)).padStart(7));
  }
  console.log('    ' + 'volt (gate + player)'.padEnd(24) + VOLT + '  ' + L(VOLT).toFixed(3).padStart(6));

  /* ── LAW 1 · MONEY ──────────────────────────────────────────────────────── */
  section('LAW 1 · MONEY — a coin must out-read what it lies on');
  const onLit = twoTone(COIN_TONES, PAL.sandLit);
  const onShade = twoTone(COIN_TONES, PAL.sandShade);
  law('1a', 'coin C_edge on LIT sand  (carried by ' + onLit.carrier + ')', onLit.edge, '>= 3.00  (target ~9)', onLit.edge >= 3);
  law('1b', 'coin C_edge on SHADOWED sand', onShade.edge, '>= 3.00', onShade.edge >= 3);
  law('1c', 'coin C_internal  ring vs core', R(PAL.coinRing, PAL.coinCore), '>= 3.00', R(PAL.coinRing, PAL.coinCore) >= 3);
  note('diagnostic  flat gold ring alone on lit sand   ' + R(PAL.coinRing, PAL.sandLit).toFixed(2) +
    ':1   <- the one-tone coin, and why it fails');
  note('diagnostic  the seat (the coin\'s own contact shadow) on lit sand ' + R(PAL.coinSeat, PAL.sandLit).toFixed(2) +
    ':1, shadowed ' + R(PAL.coinSeat, PAL.sandShade).toFixed(2) + ':1');
  note('            — the coin\'s OUTER silhouette edge. Its area is ' + (COIN.seatArea * 100).toFixed(1) +
    '% of the footprint,');
  note('            BELOW the 25% floor, so it is deliberately NOT counted in C_edge above.');
  note('diagnostic  C_blob (coin blurred below resolution) on lit sand   ' + onLit.blob.toFixed(2) + ':1');
  note('diagnostic  C_blob on shadowed sand                             ' + onShade.blob.toFixed(2) + ':1');
  const cap = R(0, PAL.sandLit);
  note('ceiling     max attainable contrast on this sand (pure black)   ' + cap.toFixed(2) + ':1');
  /* The ~9 target, and what taking it costs — stated, not buried. */
  note('TARGET ~9   MET BY CONSTRUCTION: the core is placed at L ' + L(PAL.coinCore).toFixed(4) +
    ', the exact value that');
  note('            makes the coin 9.00:1 on lit sand. The 3:1 FLOOR would have permitted up to');
  note('            L ' + ((L(PAL.sandShade) + 0.05) / 3 - 0.05).toFixed(4) +
    '; the target is the tighter constraint, so the target sets the value.');
  note('COST        the core is then the DARKEST value on the board — ' +
    (L(PAL.wallFoot) / L(PAL.coinCore)).toFixed(1) + 'x darker than full ground');
  note('            occlusion (wallFoot L ' + L(PAL.wallFoot).toFixed(3) +
    '). Legitimate for a recess inside the disc\'s own');
  note('            thickness, and it is still gold by hue (' + PAL.coinCore +
    ', ' + hueDeg(PAL.coinCore).toFixed(0) + ' deg vs gold\'s ' + hueDeg(GOLD).toFixed(0) + ' deg),');
  note('            so PROTECT #4 — one hue, value only — survives. Not black.');
  note('            ' + cap.toFixed(2) + ':1 is the CEILING on sand this bright, and gold itself can never');
  note('            contribute to it (' + R(PAL.coinRing, PAL.sandLit).toFixed(2) +
    ':1). The whole law is carried by the core.');

  /* ── LAW 2 · GATE ───────────────────────────────────────────────────────── */
  section('LAW 2 · GATE — volt must never stop reading as the exit');
  law('2a', 'volt / lit wall top', X(VOLT, PAL.wallTop), '>= 2.00x  (PROTECT #2)', X(VOLT, PAL.wallTop) >= 2, 'x');
  law('2b', 'volt / the BRIGHTEST board surface (lit sand)', X(VOLT, PAL.sandLit), '>= 2.00x  (the law\'s spirit)', X(VOLT, PAL.sandLit) >= 2, 'x', 'find');
  law('2c', 'volt / its own aperture surround (wallShade)', X(VOLT, PAL.wallShade), '>= 2.00x  (the fix for 2b)', X(VOLT, PAL.wallShade) >= 2, 'x');
  law('2d', 'volt vs aperture surround, WCAG', R(VOLT, PAL.wallShade), '>= 3.00', R(VOLT, PAL.wallShade) >= 3);
  note('2c\'/2d\'    the jamb AS DRAWN — the reveal inside the opening, stone at full');
  note('            occlusion ' + PAL.gateJamb + ' L ' + L(PAL.gateJamb).toFixed(3) + ' -> ' +
    X(VOLT, PAL.gateJamb).toFixed(2) + 'x / ' + R(VOLT, PAL.gateJamb).toFixed(2) + ':1.');
  note('            2c/2d above stay gated on the BRIGHTER wallShade on purpose: a darker jamb');
  note('            makes them easier, so it is reported, never scored. See PAL.gateJamb.');
  law('2e', 'volt / the oasis at its BRIGHTEST (shallow rim)', X(VOLT, PAL.waterLit), '>= 2.00x', X(VOLT, PAL.waterLit) >= 2, 'x');
  law('2f', 'oasis hue distance from volt (CIELAB)', hueGap(VOLT, PAL.waterLit), '>= 30 deg', hueGap(VOLT, PAL.waterLit) >= 30, ' deg');
  note('            deep water ' + PAL.water + ' L ' + L(PAL.water).toFixed(3) + ' -> ' +
    X(VOLT, PAL.water).toFixed(2) + 'x, ' + hueGap(VOLT, PAL.water).toFixed(1) + ' deg off hue');
  note('reference   volt / the reference\'s own sunlit wall top          ' + X(VOLT, REF.wallTop).toFixed(2) + 'x   <- 2a on the photograph itself');
  /* THE OASIS DECISION, measured on the reference's own three percentiles rather
   * than argued. 2e and 2f are both stated against the oasis at its BRIGHTEST,
   * and on the reference that tone is also its most cyan — so "use the
   * reference's turquoise" fails BOTH laws at once, and neither failure can be
   * fixed by fixing the other. */
  for (const [n, h] of [['p05 (deep)', REF.waterDeep], ['p50 (body)', REF.water], ['p90 (sunlit rim)', REF.waterBrite]]) {
    const okv = X(VOLT, h) >= 2, okh = hueGap(VOLT, h) >= 30;
    note('reference   the reference\'s OWN oasis, ' + n.padEnd(17) + h + ' L ' + L(h).toFixed(3) +
      ' -> 2e ' + X(VOLT, h).toFixed(2) + 'x ' + (okv ? 'ok ' : 'FAIL') +
      ' · 2f ' + hueGap(VOLT, h).toFixed(1) + ' deg ' + (okh ? 'ok' : 'FAIL'));
  }
  note('            i.e. taking the reference\'s turquoise UNCHANGED costs 2e by ' +
    ((2 - X(VOLT, REF.waterBrite)) / 2 * 100).toFixed(1) + '% and 2f by ' +
    (30 - hueGap(VOLT, REF.waterBrite)).toFixed(1) + ' deg,');
  note('            and its median tone clears both by 3.9% and 1.4 deg — margins under render noise.');
  note('            THE CHEAPEST HONEST FIX is to keep the reference\'s HUE and cap only its VALUE:');
  note('            2e permits L ' + (L(VOLT) / 2).toFixed(4) + ' at most, / 1.10 for the +/-10% texture budget = ' +
    (L(VOLT) / 2 / 1.10).toFixed(4) + '.');
  note('            That is what the pale candidate does. It does NOT fix 2f, which stays at ' +
    hueGap(VOLT, REF.water).toFixed(1) + ' deg —');
  note('            1.4 deg of margin. The only moves that buy real 2f margin are (i) rotate the');
  {
    const g = at('#3f9a72', L(REF.water));
    note('            pool greener — ' + g + ' is ' + (hueDeg(REF.water) - hueDeg(g)).toFixed(1) +
      ' deg greener at the same value, ' + hueGap(VOLT, g).toFixed(1) + ' deg off volt, and dE76 ' +
      dE76(REF.water, g).toFixed(1) + ' from');
    note('            the reference\'s own pool — or (ii) take the GATE off volt, which frees the');
    note('            oasis completely and is a product decision, not a palette one.');
  }
  note('PROOF       2b and F0 are ARITHMETICALLY INCOMPATIBLE, for every palette:');
  note('            volt L ' + L(VOLT).toFixed(3) + ' / 2.00 = ' + (L(VOLT) / 2).toFixed(3) +
    ' is the brightest surface 2b permits, and F0');
  note('            defines bright sand as ABOVE 0.350. No bright-sand board can pass 2b.');
  note('            So the gate stops winning globally and must win LOCALLY: it is a PLACE,');
  note('            so it is built as an aperture whose jambs are the darkest stone (2c/2d).');

  /* ── LAW 3 · STRUCTURE ──────────────────────────────────────────────────── */
  section('LAW 3 · STRUCTURE — the PITCHED replacement (see the derivation above)');
  note('SUPERSEDED  flat-board law: wall face vs floor              ours ' +
    R(PAL.wallSun, PAL.sandLit).toFixed(2) + ':1   reference ' + R(REF.faceSun, REF.sand).toFixed(2) + ':1');
  note('            The reference FAILS it at ' + R(REF.faceSun, REF.sand).toFixed(2) +
    ':1 and its walls read perfectly, which is the');
  note('            evidence that the pair is wrong for a pitched board. Ours happens to pass');
  note('            it anyway (dark stone on bright sand), but it is no longer the BINDING');
  note('            constraint and must not be the gate: on the shade side the same pair is ' +
    R(PAL.wallShade, PAL.sandShade).toFixed(2) + ':1.');
  law('S1', 'C1 silhouette: wall foot vs the ground it abuts', cue.C1, '>= 3.00  (inherited)', cue.C1 >= 3);
  note('            .. vs LIT sand ' + R(PAL.wallFoot, PAL.sandLit).toFixed(2) +
    ':1   .. vs SHADOWED sand ' + R(PAL.wallFoot, PAL.sandShade).toFixed(2) + ':1  (both must hold)');
  /* C1 IS INDEPENDENT OF THE STONE — and that is worth stating, because it is
   * the one place a reader's intuition ("pale stone must make the foot band
   * harder") disagrees with the arithmetic. wallFoot is SAND at full occlusion:
   * it is the ground in the crevice, not the stone, so nothing in C1's pair
   * moves when the stone albedo moves. Both candidates get the same number.
   *
   * The physical caveat, stated rather than buried: a real crevice beside PALE
   * stone is lifted by interreflection off that stone, so a photographed pale
   * ruin cannot have a foot band this dark. The reference proves it — its three
   * profile scans bottom out at L 0.059 / 0.101 / 0.154, i.e. 8.6x / 5.0x / 3.3x
   * below its own wall top. Ours sits 19x below a pale wall top. That is not a
   * lighting claim, it is a DRAWING claim: game.js paints this band, so the
   * value is free. What it costs is a risk the palette cannot measure — a band
   * that far below the surface it rings can start reading as an ink outline
   * rather than as contact shadow. It is the one thing in the pale candidate
   * that has to be judged by eye on the render. */
  note('            C1 is INDEPENDENT of the stone: wallFoot is SAND at full occlusion, so both');
  note('            candidates measure identically here. The reference\'s own contact bands are');
  note('            L 0.059 / 0.101 / 0.154 (profiles C/A/B) = ' +
    (L(REF.wallTop) / 0.059).toFixed(1) + 'x / ' + (L(REF.wallTop) / 0.101).toFixed(1) + 'x / ' +
    (L(REF.wallTop) / 0.154).toFixed(1) + 'x below its wall top;');
  note('            ours is ' + (L(PAL.wallTop) / L(PAL.wallFoot)).toFixed(1) +
    'x below ours. Judge that ratio ON THE RENDER — past ~10x it stops reading as');
  note('            shadow and starts reading as an ink outline, and no ratio in this table sees it.');
  /* HOW MUCH ROOM IS THERE, and is it enough? Both ends of the question are
   * arithmetic, so neither has to be left to taste:
   *   the CEILING  the foot band may rise only until C1 hits its 3.00 floor
   *                against SHADOWED sand. That is the whole of the headroom.
   *   the TARGET   the shallowest contact band in the reference sits 3.4x below
   *                its wall top. Ask the pale board for that and C1 collapses.
   * The two do not meet, and they miss by a long way — so on a PALE board "C1 at
   * 3:1" and "a contact band as shallow as the photograph's" are INCOMPATIBLE,
   * not merely in tension. That is the real cost of pale stone, it is the one
   * the ratio table hides (S1 is identical for both candidates), and it is
   * visible on the render as a black ring round every block.
   *
   * The dark candidate has no such problem: at 5.5x its band sits inside the
   * reference's own measured range (3.4-8.8x) for free. This is the strongest
   * thing that can honestly be said FOR the dark candidate, and it is worth
   * more than the two gates the pale one fails. */
  {
    const maxFoot = (L(PAL.sandShade) + 0.05) / 3 - 0.05;
    const refShallow = L(PAL.wallTop) / 3.4;
    note('            HEADROOM   the band may rise to L ' + maxFoot.toFixed(4) +
      ' before C1 hits 3.00 — that lifts it to');
    note('                       ' + (L(PAL.wallTop) / maxFoot).toFixed(1) +
      'x below the wall top, still past ~10x, and spends ALL of S1\'s margin');
    note('                       (' + cue.C1.toFixed(2) + ':1 -> 3.00:1). Buys ' +
      ((L(PAL.wallTop) / L(PAL.wallFoot)) - (L(PAL.wallTop) / maxFoot)).toFixed(1) +
      'x of the ' + ((L(PAL.wallTop) / L(PAL.wallFoot)) - 3.4).toFixed(1) + 'x that would be needed.');
    note('            TARGET     matching the reference\'s SHALLOWEST band (3.4x) needs L ' +
      refShallow.toFixed(4) + ', which');
    note('                       measures C1 ' + R(refShallow, PAL.sandShade).toFixed(2) +
      ':1 — the silhouette cue stops existing.');
    const depth = L(PAL.wallTop) / L(PAL.wallFoot);
    if (depth > 10) {
      note('            => on THIS stone, C1>=3:1 and a photo-credible contact band are INCOMPATIBLE.');
      note('               Not a tension — the headroom and the target do not overlap at all.');
    } else {
      note('            => on THIS stone the band sits at ' + depth.toFixed(1) +
        'x, INSIDE the reference\'s own 3.4-8.8x range, for free.');
      note('               The incompatibility above is a PALE-stone problem only.');
    }
  }
  law('S2', 'C2 self-model: wall top vs its darkest visible face', cue.C2, '>= ' + refCue.C2.toFixed(2) + '  (the reference)', cue.C2 >= refCue.C2);
  /* S2 IS THE ONE ROW THAT MOVES BETWEEN THE CANDIDATES, AND IT DOES NOT MEAN
   * WHAT IT LOOKS LIKE. Pale reads 1.53 against dark's 1.40, which invites
   * "the pale board models its walls better". It does not. Both candidates
   * apply the SAME illuminant factors to the stone, so the wall top stands in
   * exactly the same PURE-LUMINANCE ratio to its own faces in both — printed
   * below, and they agree to within 8-bit quantisation of the output hex. The
   * whole of S2's movement is WCAG's 0.05 flare term, which is a fixed additive
   * offset and therefore matters less the brighter both surfaces are. It is an
   * artifact of the metric, not a property of the drawing.
   *
   * S4 inherits the same caveat: C1 and C3 are stone-independent by
   * construction, so every stop of the composite's movement is S2's flare. The
   * honest statement is that the PITCHED STRUCTURE LAW IS INDIFFERENT TO THE
   * STONE VALUE — which is itself the useful result, because it means the pale
   * candidate buys the look without spending any structural read. */
  note('            S2 IN PURE LUMINANCE (flare term removed): top/sun ' +
    X(PAL.wallTop, PAL.wallSun).toFixed(3) + '  top/shade ' + X(PAL.wallTop, PAL.wallShade).toFixed(3) +
    ' — identical');
  note('            for both candidates (1/0.620 and 1/0.320 by construction). S2\'s and S4\'s');
  note('            movement between candidates is WCAG\'s 0.05 flare term, NOT a better wall.');
  law('S3', 'C3 cast shadow: lit ground vs shadowed ground', cue.C3, '>= ' + GATE_S3.toFixed(2) + '  (2x texture)', cue.C3 >= GATE_S3);
  law('S4', 'composite read, C1+C2+C3 in stops', stops(cue), '>= ' + stops(refCue).toFixed(2) + ' st (the reference)', stops(cue) >= stops(refCue), ' st');
  note('reference   C1 ' + refCue.C1.toFixed(2) + ':1   C2 ' + refCue.C2.toFixed(2) +
    ':1   C3 ' + refCue.C3.toFixed(2) + ':1   composite ' + stops(refCue).toFixed(2) + ' st');
  note('ours        C1 ' + cue.C1.toFixed(2) + ':1   C2 ' + cue.C2.toFixed(2) +
    ':1   C3 ' + cue.C3.toFixed(2) + ':1   composite ' + stops(cue).toFixed(2) + ' st');

  /* ── LAW 4 · FIGURE / GROUND ────────────────────────────────────────────── */
  section('LAW 4 · FIGURE/GROUND — the sand is the walkable space');
  law('F0', 'SAND IS GENUINELY BRIGHT  (the credibility gate)', L(PAL.sandLit), '> 0.35 rel. luminance', L(PAL.sandLit) > 0.35, '');
  const order = R(PAL.sandShade, PAL.wallTop);
  law('F1', 'darkest walkable > brightest wall  (ordering)', order, '>= ' + GATE_F1.toFixed(2) + ' AND correctly ordered', order >= GATE_F1 && L(PAL.sandShade) > L(PAL.wallTop));
  note('            darkest walkable = sand in shadow L ' + L(PAL.sandShade).toFixed(3) +
    ' · brightest wall = wall top L ' + L(PAL.wallTop).toFixed(3) +
    (L(PAL.sandShade) > L(PAL.wallTop) ? '  (correctly ordered)' : '  << INVERTED'));
  note('reference   the SAME pair on the reference: ' + R(REF.sandShadow, REF.wallTop).toFixed(2) +
    ':1 INVERTED (its wall top is ' + X(REF.wallTop, REF.sandShadow).toFixed(2) + 'x its shadowed sand)');
  note('            and its LIT sand vs its wall top is ' + R(REF.sand, REF.wallTop).toFixed(2) +
    ':1 — the reference carries figure/ground with NO value');
  note('            separation at all. What separates its walls is that a wall is a 4-tone object');
  note('            (top / sun face / shade face / contact band) and the sand is a 2-tone field.');

  /* ACTORS — the same two-tone method, applied to the things that move, and it
   * is here that the bright-sand board costs something real. The derivation of
   * the area fractions is at module scope, next to the sprite it came from. */
  law('F2', 'PLAYER C_edge on lit sand, SPRITE AS SHIPPED', shipLit.edge, '>= 3.00', shipLit.edge >= 3, ':1', 'find');
  law('F3', 'PLAYER C_edge on shadowed sand, AS SHIPPED', shipSh.edge, '>= 3.00', shipSh.edge >= 3, ':1', 'find');
  law('F4', 'PLAYER C_edge on lit sand, + coal outline & contact', fixLit.edge, '>= 3.00', fixLit.edge >= 3);
  law('F5', 'PLAYER C_edge on shadowed sand, + coal outline', fixSh.edge, '>= 3.00', fixSh.edge >= 3);
  note('diagnostic  volt body alone: lit sand ' + R(VOLT, PAL.sandLit).toFixed(2) +
    ':1  ·  shadowed sand ' + R(VOLT, PAL.sandShade).toFixed(2) + ':1');

  law('F6', 'CAST worst C_edge on lit sand, AS SHIPPED (' + castWorstName + ')', castShip, '>= 3.00', castShip >= 3, ':1', 'find');
  law('F7', 'CAST worst C_edge on lit sand, + coal outline', castFix, '>= 3.00', castFix >= 3);
  note('            the bone ramp still separates the hunters FROM EACH OTHER; what it');
  note('            stopped doing is separating any of them from the ground.');

  table();
  console.log('\n  ' + (fails === 0
    ? 'PALETTE: ' + palChecks + '/' + palChecks + ' gates hold. The palette is shippable.'
    : '!! PALETTE: ' + fails + ' of ' + palChecks + ' gates FAIL — read them, do not lower them.'));
  if (finds) {
    console.log('  FAIL* x' + finds + ' — measured failures the PALETTE cannot fix. Each has its');
    console.log('         cause and its fix measured beside it:');
    console.log('           2b  volt vs bright sand. PROVED impossible for any bright-sand');
    console.log('               palette (see the proof above). Fix: the GATE is a PLACE — build it');
    console.log('               as an aperture in dark stone, where it measures ' + X(VOLT, PAL.wallShade).toFixed(2) + 'x / ' +
      R(VOLT, PAL.wallShade).toFixed(2) + ':1 (2c/2d).');
    console.log('        F2/F3  the PLAYER sprite as authored — 132 cells with no dark tone above the');
    console.log('               25% area floor. Fix: 1px coal outline + ground contact -> ' +
      fixLit.edge.toFixed(2) + ':1 lit,');
    console.log('               ' + fixSh.edge.toFixed(2) + ':1 shadowed (F4/F5). SPRITE work, not palette work.');
    console.log('           F6  the CAST bone ramp as authored. Same fix -> ' + castFix.toFixed(2) + ':1 (F7).');
  }

  if (fails) {
    console.log('\n  THE FAILING GATES, and the reference\'s own number on each identical check:');
    if (X(VOLT, PAL.wallTop) < 2) {
      console.log('    2a  volt / lit wall top   ours ' + X(VOLT, PAL.wallTop).toFixed(2) +
        'x   the reference ' + X(VOLT, REF.wallTop).toFixed(2) + 'x   (floor 2.00x)');
      console.log('        2a is a GLOBAL claim — volt must beat the wall EVERYWHERE. It is the only');
      console.log('        thing that caps the stone albedo at ' + ((L(VOLT) / 2)).toFixed(3) +
        '. 2c/2d solve the same job LOCALLY');
      console.log('        (' + X(VOLT, PAL.wallShade).toFixed(2) + 'x / ' + R(VOLT, PAL.wallShade).toFixed(2) +
        ':1 in a dark aperture) and do not care what the wall top is worth.');
    }
    if (!(L(PAL.sandShade) > L(PAL.wallTop))) {
      console.log('    F1  darkest walkable vs brightest wall   ours ' +
        X(PAL.wallTop, PAL.sandShade).toFixed(2) + 'x INVERTED   the reference ' +
        X(REF.wallTop, REF.sandShadow).toFixed(2) + 'x INVERTED');
      console.log('        F1 is 2a wearing different clothes: both say the stone must be darker than');
      console.log('        the walkable space. Unlike 2a there is no second mechanism already carrying');
      console.log('        the job — what carries it on the reference is that a wall is a 4-tone object');
      console.log('        with a contact band (S1 ' + cue.C1.toFixed(2) + ':1) and the sand is a 2-tone field.');
      console.log('        That is an ARGUMENT, not a measurement. It is not scored as a pass here.');
    }
  }

  console.log('\n  ── PASTE-READY PAL FRAGMENT for js/game.js ──\n');
  console.log(`    /* RUIN BOARD — ${C.label}. Derived by _qa-ruinpal.mjs from
     * two albedos (sand ${A_SAND}, stone ${A_STONE}) crossed with five illuminants;
     * every value is gated there, do not hand-tune one without re-running it. */
    sandLit:   '${PAL.sandLit}',   sandShade: '${PAL.sandShade}',
    wallTop:   '${PAL.wallTop}',   wallSun:   '${PAL.wallSun}',   wallShade: '${PAL.wallShade}',
    wallFoot:  '${PAL.wallFoot}',
    orb:       '${PAL.coinRing}',   orbCore:   '${PAL.coinCore}',   orbSeat:   '${PAL.coinSeat}',
    water:     '${PAL.water}',   waterLit:  '${PAL.waterLit}',
    player:    '${VOLT}',   gate: '${VOLT}',
    /* the jamb is the reveal INSIDE the opening — stone at full occlusion, not
     * the exposed shaded face (which is '${PAL.wallShade}', L ${L(PAL.wallShade).toFixed(3)}).
     * volt measures ${X(VOLT, PAL.gateJamb).toFixed(1)}x / ${R(VOLT, PAL.gateJamb).toFixed(2)}:1 against it. Draw the gate as a HOLE. */
    gateJamb:  '${PAL.gateJamb}',
    /* NEW, and load-bearing: on bright sand nothing reads on its own value.
     * Every actor gets a 1px COAL silhouette outline + this ground contact. */
    actorEdge: '${COAL}',   actorFoot: '${PAL.wallFoot}',`);
  console.log('');
}

/* ═══════════════════════════════════════════════════════════════════════════ */
/* MODE `match` — THE "IS IT THE SAME BUILDING?" CHECK, and the reason it exists.
 *
 * Every law in the table above is a RATIO BETWEEN TWO NAMED SURFACES. A palette
 * can hold all of them and still not look like the photograph, because no ratio
 * asks the question a person actually asks, which is about the WHOLE IMAGE: is
 * the light the same, is the material the same, is the picture in the same place
 * on the tone scale. The dark candidate is the proof — 17/17 gates and it reads
 * as chocolate.
 *
 * So this mode stops measuring pairs and measures DISTRIBUTIONS. It reads the
 * proof JPG that the `proof` mode already wrote, crops the two panels that are
 * already sitting side by side in it — the rendered board and the reference crop
 * — and compares them as populations: luminance deciles, mean hue, mean chroma,
 * and the share of pixels in each of three tonal bands.
 *
 * It is deliberately CRUDE about content. The candidate panel contains coins,
 * actors and a gate; the reference crop contains coins, a pool and palms. Both
 * are counted. A distribution match that survives that is worth more than one
 * measured on hand-picked boxes, which is how a table gets fitted.
 *
 * WHAT IT CANNOT SEE, and this matters more than what it can: it is blind to
 * TEXTURE and to LAYOUT. Two images with identical histograms can be a masonry
 * photograph and a flat-shaded diagram. Read this mode as "the palette is or is
 * not in the right place", never as "the board looks like the photo".
 *
 * ── WHAT IT FOUND, 2026-08-12 ────────────────────────────────────────────────
 *                        mean    p50    <L.10  .10-.35  >L.35   |decile shift|
 *   THE REFERENCE        0.282  0.216    10%     56%     34%         —
 *   candidate DARK       0.191  0.140    27%     54%     19%       0.100
 *   candidate PALE       0.358  0.469     7%     35%     57%       0.089
 *   PALE, walls raised   0.332  0.317     7%     45%     48%       0.049
 *
 * Every row above is reproducible — `node _qa-ruinpal.mjs match [pale] [tall]`,
 * after the matching `proof` run. The fourth row used to be the one number in
 * this file that was not: it came from hand-editing H_IN/H_OUT and reverting.
 * It is the `tall` flag now (see the top of the file).
 *
 * Read the first three rows and the palette looks like a wash: dark is 0.68x the
 * reference's mean, pale is 1.27x it, and their whole-image errors are within
 * 12% of each other. That result nearly cost the pale candidate its case.
 *
 * The fourth row is what the numbers actually meant. HALF the reference is below
 * L 0.216, because more than half of what its camera sees is VERTICAL — tall
 * wall faces at L 0.14-0.31 and the shadows they throw. This proof draws
 * interior walls at H_IN 16 against a tile of 44, so each block shows a face
 * only 0.33 as tall as its top is deep, and the bright horizontal surfaces run
 * away with the frame. Raising H_IN 16 -> 38 and H_OUT 30 -> 58, WITH THE
 * PALETTE UNTOUCHED, halves the distribution error (0.089 -> 0.049), pulls the
 * mean from 1.27x to 1.18x and drops the mean hue error to 0.4 degrees.
 *
 * So the pale candidate's remaining gap to the photograph is mostly NOT ITS
 * COLOUR — it is face area, i.e. wall height, i.e. geometry, which belongs to
 * the ruin rebuild and not to this file. Rendered at output/ruin/
 * PALE-TALL-EXPERIMENT.jpg. The two proof JPGs remain at the shipped height so
 * they stay comparable with each other. */
if (MODE === 'match') {
  const { createServer } = await import('node:http');
  const { readFileSync } = await import('node:fs');
  const puppeteer = (await import('puppeteer-core')).default;
  const PORT = 5211;
  const shot = `${OUT}/${PROOF_NAME}`;
  const server = createServer((q, r) => {
    if (q.url === '/img') { r.writeHead(200, { 'Content-Type': 'image/jpeg' }); return r.end(readFileSync(shot)); }
    r.writeHead(200, { 'Content-Type': 'text/html' });
    r.end('<canvas id=c></canvas><script>window.R=(async()=>{const i=new Image();i.src="/img";await i.decode();' +
      'const c=document.getElementById("c");c.width=i.width;c.height=i.height;const x=c.getContext("2d");' +
      'x.drawImage(i,0,0);window.D=x.getImageData(0,0,i.width,i.height);return [i.width,i.height];})()</script>');
  }).listen(PORT);
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox'] });
  const p = await b.newPage();
  await p.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'networkidle0' });
  await p.evaluate(() => window.R);

  /* the two panels, in the proof's own coordinates (see the render above:
   * the board is clipped to rect(0,56,PANW,PANH); the reference is drawn at
   * RX=700, y=66, RW = 1400-700-20 = 680, RH = 384). */
  const grab = (x0, y0, w, h) => p.evaluate((a, b2, c2, d) => {
    const D = window.D.data, W = window.D.width, out = [];
    for (let y = b2; y < b2 + d; y++) for (let x = a; x < a + c2; x++) {
      const i = (y * W + x) * 4; out.push([D[i], D[i + 1], D[i + 2]]);
    }
    return out;
  }, x0, y0, w, h);

  const stats = (px) => {
    const ls = px.map((c) => L('#' + c.map((v) => v.toString(16).padStart(2, '0')).join('')));
    const sorted = [...ls].sort((a, b2) => a - b2);
    const q = (t) => sorted[Math.min(sorted.length - 1, Math.round(t * (sorted.length - 1)))];
    /* mean hue/chroma in LAB, vector-averaged so 359 and 1 do not average to 180 */
    let sa = 0, sb = 0, n = 0;
    for (const c of px) {
      const [, A, B] = lab('#' + c.map((v) => v.toString(16).padStart(2, '0')).join(''));
      sa += A; sb += B; n++;
    }
    const mA = sa / n, mB = sb / n;
    let hd = Math.atan2(mB, mA) * 180 / Math.PI; if (hd < 0) hd += 360;
    return {
      mean: ls.reduce((s, v) => s + v, 0) / ls.length,
      d: [0.1, 0.25, 0.5, 0.75, 0.9].map(q),
      hue: hd, chroma: Math.hypot(mA, mB),
      dark: ls.filter((v) => v < 0.10).length / ls.length,
      mid: ls.filter((v) => v >= 0.10 && v < 0.35).length / ls.length,
      lite: ls.filter((v) => v >= 0.35).length / ls.length,
    };
  };
  const A = stats(await grab(0, 56, 612, 520));
  const B = stats(await grab(700, 66, 680, 384));
  await b.close(); server.close();

  const row = (n, s) => '  ' + n.padEnd(22) + s.mean.toFixed(3).padStart(6) +
    '   ' + s.d.map((v) => v.toFixed(3)).join(' ') +
    '   ' + s.hue.toFixed(1).padStart(5) + ' ' + s.chroma.toFixed(1).padStart(5) +
    '   ' + (s.dark * 100).toFixed(0).padStart(3) + '% ' + (s.mid * 100).toFixed(0).padStart(3) +
    '% ' + (s.lite * 100).toFixed(0).padStart(3) + '%';
  console.log('\n  ── WHOLE-PANEL DISTRIBUTION MATCH — candidate "' + CAND.toUpperCase() + '" vs the reference');
  console.log('     source ' + shot + '\n');
  console.log('  panel                   mean   p10   p25   p50   p75   p90     hue     C   <.10 .10-.35 >.35');
  console.log('  ' + '-'.repeat(96));
  console.log(row('THE CANDIDATE', A));
  console.log(row('THE REFERENCE', B));
  console.log(row('   difference', {
    mean: A.mean - B.mean, d: A.d.map((v, i) => v - B.d[i]),
    hue: A.hue - B.hue, chroma: A.chroma - B.chroma,
    dark: A.dark - B.dark, mid: A.mid - B.mid, lite: A.lite - B.lite,
  }));
  const shift = A.d.reduce((s, v, i) => s + Math.abs(v - B.d[i]), 0) / 5;
  console.log('\n  mean |decile shift|  ' + shift.toFixed(3) + '   mean-luminance ratio  ' +
    (A.mean / B.mean).toFixed(2) + 'x   hue error ' + (A.hue - B.hue).toFixed(1) + ' deg');
  console.log('  BLIND TO TEXTURE AND LAYOUT. A flat-shaded diagram and a masonry photograph');
  console.log('  can share a histogram exactly. This says where the palette sits, nothing more.\n');
}

/* ═══════════════════════════════════════════════════════════════════════════ */
if (MODE === 'probe') {
  const { createServer } = await import('node:http');
  const { readFileSync } = await import('node:fs');
  const puppeteer = (await import('puppeteer-core')).default;
  const PORT = 5209;
  const server = createServer((q, r) => {
    if (q.url === '/img') { r.writeHead(200, { 'Content-Type': 'image/jpeg' }); return r.end(readFileSync(REFIMG)); }
    r.writeHead(200, { 'Content-Type': 'text/html' });
    r.end('<canvas id=c></canvas><script>window.R=(async()=>{const i=new Image();i.src="/img";await i.decode();' +
      'const c=document.getElementById("c");c.width=i.width;c.height=i.height;const x=c.getContext("2d");' +
      'x.drawImage(i,0,0);window.D=x.getImageData(0,0,i.width,i.height);return [i.width,i.height];})()</script>');
  }).listen(PORT);
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox'] });
  const p = await b.newPage();
  await p.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'networkidle0' });
  const [W, H] = await p.evaluate(() => window.R);
  console.log(`\n  reference ${W}x${H}`);

  /* percentiles, not just a median: a coin box needs its p90 (the gold ring) and
   * its p10 (the dark inlay) separately, and a wall-base box needs its p05. */
  const box = (n, x0, y0, x1, y1) => p.evaluate((nm, a, b2, c, d, w, h) => {
    const D = window.D.data, px = [];
    for (let y = Math.round(b2 * h); y < Math.round(d * h); y++)
      for (let x = Math.round(a * w); x < Math.round(c * w); x++) {
        const i = (y * w + x) * 4; px.push([D[i], D[i + 1], D[i + 2]]);
      }
    const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    px.sort((u, v) => (0.2126 * f(u[0]) + 0.7152 * f(u[1]) + 0.0722 * f(u[2])) -
                      (0.2126 * f(v[0]) + 0.7152 * f(v[1]) + 0.0722 * f(v[2])));
    const q = (t) => px[Math.min(px.length - 1, Math.round(t * (px.length - 1)))];
    return { name: nm, p05: q(0.05), p10: q(0.10), p50: q(0.50), p90: q(0.90), n: px.length };
  }, n, x0, y0, x1, y1, W, H);

  const BOXES = [
    ['wall top (top wall)',      0.300, 0.055, 0.440, 0.085],
    ['wall top (bottom wall)',   0.300, 0.585, 0.420, 0.610],
    ['face E-facing (L perim)',  0.130, 0.300, 0.190, 0.440],
    ['face S-facing (top wall)', 0.250, 0.100, 0.330, 0.165],
    ['face W-facing (R perim)',  0.795, 0.340, 0.828, 0.470],
    ['face W-facing (interior)', 0.345, 0.245, 0.368, 0.340],
    ['face S-facing (oasis W)',  0.600, 0.440, 0.640, 0.520],
    ['SAND lit (courtyard)',     0.340, 0.600, 0.460, 0.680],
    ['SAND lit (mid right)',     0.470, 0.600, 0.545, 0.660],
    ['SAND lit (exterior)',      0.020, 0.400, 0.080, 0.500],
    ['SAND in cast shadow A',    0.200, 0.200, 0.270, 0.250],
    ['SAND in cast shadow B',    0.440, 0.220, 0.520, 0.280],
    ['COIN box (bottom left)',   0.340, 0.700, 0.400, 0.765],
    ['COIN box (mid gold)',      0.430, 0.510, 0.490, 0.565],
    ['COIN box (bottom right)',  0.635, 0.700, 0.700, 0.765],
    ['OASIS water',              0.630, 0.600, 0.700, 0.650],
  ];
  const hx = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
  console.log('\n  box                          p05                p50                p90');
  for (const s of BOXES) {
    const r = await box(...s);
    console.log('  ' + r.name.padEnd(28) +
      (hx(r.p05) + ' ' + L(hx(r.p05)).toFixed(3)).padEnd(19) +
      (hx(r.p50) + ' ' + L(hx(r.p50)).toFixed(3)).padEnd(19) +
      (hx(r.p90) + ' ' + L(hx(r.p90)).toFixed(3)));
  }

  /* PROFILES across a wall base. The contact band is 3-6 px tall in this
   * reference; a hand-placed box lands on the wrong side of it, so scan. */
  const profile = (n, x, y0, y1, halfw) => p.evaluate((nm, xc, a, b2, hw, w, h) => {
    const D = window.D.data, out = [];
    const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    for (let y = Math.round(a * h); y < Math.round(b2 * h); y++) {
      const row = [];
      for (let x = Math.round((xc - hw) * w); x < Math.round((xc + hw) * w); x++) {
        const i = (y * w + x) * 4; row.push([D[i], D[i + 1], D[i + 2]]);
      }
      row.sort((u, v) => (0.2126 * f(u[0]) + 0.7152 * f(u[1]) + 0.0722 * f(u[2])) -
                         (0.2126 * f(v[0]) + 0.7152 * f(v[1]) + 0.0722 * f(v[2])));
      const m = row[row.length >> 1];
      out.push({ y: +(y / h).toFixed(4), c: m });
    }
    return { name: nm, rows: out };
  }, n, x, y0, y1, halfw, W, H);

  for (const spec of [
    ['A  x=0.28  top wall face -> base -> shadow -> sand', 0.280, 0.120, 0.320, 0.012],
    ['B  x=0.66  interior wall -> base -> shadow -> sand', 0.660, 0.150, 0.330, 0.012],
    ['C  x=0.20  L perimeter face -> base -> sand',        0.200, 0.430, 0.620, 0.010],
  ]) {
    const r = await profile(...spec);
    let min = null;
    for (const q of r.rows) { const l = L(hx(q.c)); if (!min || l < min.l) min = { l, y: q.y, c: q.c }; }
    console.log('\n  profile ' + r.name);
    console.log('    darkest row  y=' + min.y + '  ' + hx(min.c) + '  L ' + min.l.toFixed(3));
    const step = Math.max(1, Math.floor(r.rows.length / 22));
    console.log('    ' + r.rows.filter((_, i) => i % step === 0)
      .map((q) => L(hx(q.c)).toFixed(2)).join(' '));
  }

  await b.close(); server.close();
  console.log('\n  Copy the chosen values into the REF block at the top of this file.\n');
}

/* ═══════════════════════════════════════════════════════════════════════════ */
if (MODE === 'proof') {
  const { createServer } = await import('node:http');
  const { readFileSync, writeFileSync, mkdirSync } = await import('node:fs');
  const puppeteer = (await import('puppeteer-core')).default;
  mkdirSync(OUT, { recursive: true });
  const PORT = 5210;
  const server = createServer((q, r) => {
    if (q.url === '/img') { r.writeHead(200, { 'Content-Type': 'image/jpeg' }); return r.end(readFileSync(REFIMG)); }
    r.writeHead(200, { 'Content-Type': 'text/html' });
    r.end('<body style="margin:0;background:#000"><canvas id=c width=1400 height=980></canvas>' +
      '<script>window.READY=(async()=>{const i=new Image();i.src="/img";await i.decode();window.REF=i;return 1;})()</script></body>');
  }).listen(PORT);
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox'] });
  const p = await b.newPage();
  await p.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'networkidle0' });
  await p.evaluate(() => window.READY);

  const dataUrl = await p.evaluate((P, V, coal, meta, tall) => {
    const c = document.getElementById('c'), x = c.getContext('2d');
    x.fillStyle = '#07080C'; x.fillRect(0, 0, c.width, c.height);
    const label = (s, X, Y, col, size) => {
      x.font = (size || 13) + 'px ui-monospace, Menlo, Consolas, monospace';
      x.fillStyle = col || '#9AA3B2'; x.textBaseline = 'top'; x.fillText(s, X, Y);
    };

    /* ── THE PITCH ────────────────────────────────────────────────────────────
     * Oblique: a point h above the ground at (X,Y) draws at (X + h*KX, Y - h*KY).
     * KX > 0 pushes tops to the RIGHT, which exposes each block's WEST face.
     * The sun is high and up-and-to-the-LEFT, so: the WEST face is the sun side,
     * the camera-facing SOUTH face is the shade side, and every cast shadow runs
     * down-right. One sun, one direction, no exceptions — which is the whole
     * reason the reference's walls read at 1.11:1. */
    const OX = 26, OY = 66, T = 44, KX = 0.34, KY = 0.92;
    /* interior wall vs the tall perimeter. The SHIPPED pair is 16/30; `tall`
     * raises it to 38/58, which is the experiment the `match` header reports —
     * more than half of what the reference's camera sees is VERTICAL, and at
     * 16/44 a block shows a face only 0.33 as tall as its top is deep. */
    const H_IN = tall ? 38 : 16, H_OUT = tall ? 58 : 30;
    const SD = 0.026;                     // shadow length per px of height, in tiles
    const px = (cx) => OX + cx * T, py = (cy) => OY + cy * T;

    const G = [
      '1111111111111',
      '1000000000001',
      '1011110111101',
      '1010000000101',
      '1010110000001',
      '1000110000001',
      '1110110000001',
      '1000000000101',
      '1011111010101',
      '1000000000101',
      '1111111111111',
    ].map((r) => r.split('').map(Number));
    const COLS = G[0].length, ROWS = G.length;
    const isW = (cx, cy) => (G[cy] && G[cy][cx]) === 1;
    /* The perimeter is TALLER, exactly as it is in the reference, and that is
     * what buys a genuinely shadowed corridor to test the money law in. */
    const hOf = (cx, cy) => (cx === 0 || cy === 0 || cx === COLS - 1 || cy === ROWS - 1) ? H_OUT : H_IN;

    const PANW = px(COLS) + 14, PANH = py(ROWS) + 26 - 56;
    x.save(); x.beginPath(); x.rect(0, 56, PANW, PANH); x.clip();

    /* 1. bright sand, in full sun */
    x.fillStyle = P.sandLit; x.fillRect(0, 56, PANW, PANH);

    /* 2. cast shadows. SHORT on purpose: js/game.js:110-119 already records what
     *    a long shadow does to a one-tile corridor — it does not darken it, it
     *    deletes it, and the whole board goes uniformly dark. */
    x.fillStyle = P.sandShade;
    for (let cy = 0; cy < ROWS; cy++) for (let cx = 0; cx < COLS; cx++) {
      if (!isW(cx, cy)) continue;
      const d = hOf(cx, cy) * SD;
      x.fillRect(px(cx + d * 0.88), py(cy + d), T, T);
    }

    /* 3. THE WALL FOOT — C1, the cue the pitched structure law is gated on. A
     *    dark contact band on the ground all the way round every block, present
     *    on every side regardless of where the sun is. */
    x.fillStyle = P.wallFoot;
    for (let cy = 0; cy < ROWS; cy++) for (let cx = 0; cx < COLS; cx++) {
      if (!isW(cx, cy)) continue;
      const g = T * 0.105;
      x.fillRect(px(cx) - g, py(cy) - g, T + 2 * g, T + 2 * g);
    }

    /* 4. the blocks */
    const block = (cx, cy) => {
      const h = hOf(cx, cy), up = (X, Y) => [X + h * KX, Y - h * KY];
      const X0 = px(cx), Y0 = py(cy), X1 = X0 + T, Y1 = Y0 + T;
      const A = up(X0, Y0), B = up(X1, Y0), C = up(X1, Y1), D = up(X0, Y1);
      if (!isW(cx, cy + 1) || hOf(cx, cy + 1) < h) {   // south face -> shade
        x.fillStyle = P.wallShade;
        x.beginPath(); x.moveTo(X0, Y1); x.lineTo(X1, Y1); x.lineTo(C[0], C[1]); x.lineTo(D[0], D[1]); x.closePath(); x.fill();
      }
      if (!isW(cx - 1, cy) || hOf(cx - 1, cy) < h) {   // west face -> sun
        x.fillStyle = P.wallSun;
        x.beginPath(); x.moveTo(X0, Y0); x.lineTo(X0, Y1); x.lineTo(D[0], D[1]); x.lineTo(A[0], A[1]); x.closePath(); x.fill();
      }
      x.fillStyle = P.wallTop;                          // top -> lit
      x.beginPath(); x.moveTo(A[0], A[1]); x.lineTo(B[0], B[1]); x.lineTo(C[0], C[1]); x.lineTo(D[0], D[1]); x.closePath(); x.fill();
    };
    /* painter's order: back rows first, so a tall block occludes the one behind */
    for (let cy = 0; cy < ROWS; cy++) for (let cx = 0; cx < COLS; cx++) if (isW(cx, cy)) block(cx, cy);

    /* 5. THE OASIS, in the courtyard. Deep, shaded and pushed off volt's hue:
     *    the reference's bright turquoise pool is a large cyan object competing
     *    with the only two things allowed to be cyan. */
    const ocx = px(8.5), ocy = py(5.5);
    x.fillStyle = P.wallFoot;
    x.beginPath(); x.ellipse(ocx, ocy, T * 2.35, T * 1.15, 0, 0, 6.2832); x.fill();
    x.fillStyle = P.waterLit;
    x.beginPath(); x.ellipse(ocx, ocy, T * 2.22, T * 1.04, 0, 0, 6.2832); x.fill();
    x.fillStyle = P.water;
    x.beginPath(); x.ellipse(ocx + T * 0.10, ocy + T * 0.06, T * 1.86, T * 0.80, 0, 0, 6.2832); x.fill();

    /* 6. COINS — ring + core + seat, on BOTH sand states, which is the pair the
     *    money law is measured against. */
    const coin = (X, Y, r) => {
      x.fillStyle = P.orbSeat;
      x.beginPath(); x.ellipse(X, Y + r * 0.34, r * 1.16, r * 1.02, 0, 0, 6.2832); x.fill();
      x.fillStyle = P.orbRing;
      x.beginPath(); x.arc(X, Y, r, 0, 6.2832); x.fill();
      x.fillStyle = P.orbCore;
      x.beginPath(); x.arc(X, Y, r * 0.62, 0, 6.2832); x.fill();
      x.strokeStyle = '#ffdc91'; x.lineWidth = r * 0.15; x.lineCap = 'round';
      x.beginPath(); x.arc(X, Y, r * 0.81, Math.PI * 1.06, Math.PI * 1.48); x.stroke();
    };
    /* in the perimeter's long shadow (row 1) */
    for (const cx of [2.6, 3.6, 4.6, 5.6, 6.6]) coin(px(cx), py(1.42), 10);
    /* on fully lit sand */
    for (const cx of [2.5, 3.5, 4.5, 5.5, 6.5]) coin(px(cx), py(9.55), 10);
    for (const cy of [3.55, 4.55, 5.55, 6.55]) coin(px(1.5), py(cy), 10);
    for (const cx of [7.5, 8.5]) coin(px(cx), py(7.55), 10);

    /* 7. THE GATE. It is a PLACE, not a button — so it is an aperture cut in a
     *    wall, its jambs in the darkest stone. That is the fix for law 2b: volt
     *    cannot beat bright sand globally, so it wins on its LOCAL surround. */
    const gcx = 6, gcy = ROWS - 1, gh = H_OUT;
    const gX = px(gcx), gY = py(gcy);
    /* the JAMB is the reveal INSIDE the opening — stone at full occlusion, not
     * an exposed shaded face. See PAL.gateJamb: it is what makes "dark jambs"
     * true of the drawing rather than only of the caption. */
    x.fillStyle = P.gateJamb; x.fillRect(gX + 2, gY - gh * KY - 4, T - 4, gh * KY + T + 8);
    x.save(); x.shadowColor = 'rgba(0,240,255,0.9)'; x.shadowBlur = 30;
    x.fillStyle = V; x.fillRect(gX + 11, gY - gh * KY + 4, T - 22, gh * KY + T - 6);
    x.restore();

    /* 8. THE ACTORS. Volt is 1.58:1 on bright sand and porcelain is 1.94:1 — so
     *    neither reads on its own value any more. Both are drawn with the coal
     *    outline + ground contact the palette adds, which is the fix measured at
     *    F4 / F7. */
    const actor = (X, Y, body, pac) => {
      x.fillStyle = P.actorFoot;
      x.beginPath(); x.ellipse(X, Y + 13, 15, 5.5, 0, 0, 6.2832); x.fill();
      x.fillStyle = coal; x.beginPath(); x.arc(X, Y, 15.5, 0, 6.2832); x.fill();
      x.fillStyle = body;
      if (pac) { x.beginPath(); x.arc(X, Y, 12.5, 0.5, 5.78); x.lineTo(X, Y); x.closePath(); x.fill(); }
      else {
        x.beginPath(); x.arc(X, Y, 12.5, Math.PI, 0); x.lineTo(X + 12.5, Y + 10); x.lineTo(X - 12.5, Y + 10); x.closePath(); x.fill();
        x.fillStyle = coal; x.fillRect(X + 2, Y - 4, 4, 5);
      }
    };
    actor(px(9.5), py(9.5), V, true);
    actor(px(3.5), py(7.5), '#F2EEE4', false);
    actor(px(11.5), py(3.5), '#8f97a3', false);
    x.restore();

    /* ── labelled DETAIL: one block, 3.2x, every surface named ─────────────── */
    const dX = 60, dY = py(ROWS) + 72, dT = 88, dH = 36;
    label('ONE BLOCK, 2x — the pitched recipe, surface by surface', 26, dY - 30, '#E8ECF1', 13);
    x.fillStyle = P.sandLit; x.fillRect(26, dY - 8, 560, 186);
    x.fillStyle = P.sandShade; x.fillRect(dX + 46, dY + 62, dT, dT);
    x.fillStyle = P.wallFoot; x.fillRect(dX - 12, dY + 12, dT + 24, dT + 24);
    (() => {
      const up = (X, Y) => [X + dH * KX, Y - dH * KY];
      const X0 = dX, Y0 = dY + 24, X1 = X0 + dT, Y1 = Y0 + dT;
      const A = up(X0, Y0), B = up(X1, Y0), C = up(X1, Y1), D = up(X0, Y1);
      x.fillStyle = P.wallShade;
      x.beginPath(); x.moveTo(X0, Y1); x.lineTo(X1, Y1); x.lineTo(C[0], C[1]); x.lineTo(D[0], D[1]); x.closePath(); x.fill();
      x.fillStyle = P.wallSun;
      x.beginPath(); x.moveTo(X0, Y0); x.lineTo(X0, Y1); x.lineTo(D[0], D[1]); x.lineTo(A[0], A[1]); x.closePath(); x.fill();
      x.fillStyle = P.wallTop;
      x.beginPath(); x.moveTo(A[0], A[1]); x.lineTo(B[0], B[1]); x.lineTo(C[0], C[1]); x.lineTo(D[0], D[1]); x.closePath(); x.fill();
    })();
    let lx = dX + 170, ly2 = dY + 8;
    for (const [t, col] of [
      ['wall top (lit)', P.wallTop], ['wall face, sun side', P.wallSun],
      ['wall face, shade side', P.wallShade], ['wall foot — the C1 band', P.wallFoot],
      ['sand in cast shadow', P.sandShade], ['sand, lit — the walkable space', P.sandLit],
    ]) { x.fillStyle = col; x.fillRect(lx, ly2 + 2, 16, 12);
         x.strokeStyle = '#07080C'; x.lineWidth = 1; x.strokeRect(lx + 0.5, ly2 + 2.5, 15, 11);
         label(t, lx + 24, ly2, '#07080C', 12); ly2 += 22; }

    /* ── the reference, beside it ─────────────────────────────────────────── */
    const i = window.REF, RX = 700, RW = c.width - RX - 20, RH = 384;
    x.drawImage(i, i.width * 0.20, i.height * 0.16, i.width * 0.62, i.height * 0.62, RX, 66, RW, RH);
    x.strokeStyle = '#3a4250'; x.lineWidth = 1; x.strokeRect(RX + 0.5, 66.5, RW - 1, RH - 1);
    label('THE REFERENCE   characterpacman/map.jpg (crop)   MEASURED, not described', RX, 44, '#E8ECF1', 14);
    label('THE CANDIDATE   ' + meta.title, 26, 44, '#E8ECF1', 14);
    let ry = 66 + RH + 12;
    for (const s of meta.ref) { label(s[0], RX, ry, s[1], 11.5); ry += 16; }

    /* ── swatches ─────────────────────────────────────────────────────────── */
    /* the swatch column has to END above the law strip at y=852. It is sized
     * from meta.sw.length rather than by a hand-picked step, because adding one
     * row used to silently push the last swatch under the law text. */
    let sy = ry + 12;
    label('THE PALETTE — every value derived, every ratio gated', RX, sy, '#E8ECF1', 13); sy += 20;
    const swStep = Math.min(26, Math.floor((844 - sy) / meta.sw.length));
    for (const [n, h, l] of meta.sw) {
      x.fillStyle = h; x.fillRect(RX, sy, 44, swStep - 4);
      x.strokeStyle = '#3a4250'; x.strokeRect(RX + 0.5, sy + 0.5, 43, swStep - 5);
      label(h + '  L ' + l + '   ' + n, RX + 54, sy + (swStep - 4) / 2 - 7, '#E8ECF1', 12);
      sy += swStep;
    }

    /* ── the law strip, full width along the bottom ───────────────────────── */
    let ly = 852;
    label('MEASURED — node _qa-ruinpal.mjs prints all 20 rows with their requirements', 26, ly, '#E8ECF1', 13); ly += 21;
    for (const s of meta.laws) { label(s[0], 26, ly, s[1] ? '#3ddc97' : '#FF5D5D', 12); ly += 18; }

    return c.toDataURL('image/jpeg', 0.94);
  }, {
    sandLit: PAL.sandLit, sandShade: PAL.sandShade, wallTop: PAL.wallTop,
    wallSun: PAL.wallSun, wallShade: PAL.wallShade, wallFoot: PAL.wallFoot,
    orbRing: PAL.coinRing, orbCore: PAL.coinCore, orbSeat: PAL.coinSeat,
    water: PAL.water, waterLit: PAL.waterLit, actorFoot: PAL.wallFoot,
    gateJamb: PAL.gateJamb,
  }, VOLT, COAL, {
    title: C.label,
    sw: [
      ['sand floor (lit)', PAL.sandLit, L(PAL.sandLit).toFixed(3)],
      ['sand floor (cast shadow)', PAL.sandShade, L(PAL.sandShade).toFixed(3)],
      ['wall top (lit)', PAL.wallTop, L(PAL.wallTop).toFixed(3)],
      ['wall face (sun side)', PAL.wallSun, L(PAL.wallSun).toFixed(3)],
      ['wall face (shade side)', PAL.wallShade, L(PAL.wallShade).toFixed(3)],
      ['wall foot / contact', PAL.wallFoot, L(PAL.wallFoot).toFixed(3)],
      ['GATE jamb (the reveal)', PAL.gateJamb, L(PAL.gateJamb).toFixed(3)],
      ['coin ring (registry gold)', PAL.coinRing, L(PAL.coinRing).toFixed(3)],
      ['coin centre', PAL.coinCore, L(PAL.coinCore).toFixed(3)],
      ['coin seat (own contact)', PAL.coinSeat, L(PAL.coinSeat).toFixed(3)],
      ['oasis water (deep)', PAL.water, L(PAL.water).toFixed(3)],
      ['oasis water (shallow rim)', PAL.waterLit, L(PAL.waterLit).toFixed(3)],
      ['volt — player + GATE', VOLT, L(VOLT).toFixed(3)],
    ],
    ref: [
      ['wall top L ' + L(REF.wallTop).toFixed(3) + ' > sand L ' + L(REF.sand).toFixed(3) +
        ' -> volt only ' + X(VOLT, REF.wallTop).toFixed(2) + 'x above the walls. The gate dies.', '#FF5D5D'],
      ['its gold coin on its own sand ' + R(REF.coinRing, REF.sand).toFixed(2) + ':1, its jade core ' +
        R(REF.coinCore, REF.sand).toFixed(2) + ':1 — two-tone already, still under 3:1.', '#FF5D5D'],
      ['wall face vs sand ' + R(REF.faceSun, REF.sand).toFixed(2) +
        ':1 — fails the flat-board law, walls read anyway. Law 3 had to explain that.', '#9AA3B2'],
      ['its cues: C1 ' + refCue.C1.toFixed(2) + ':1  C2 ' + refCue.C2.toFixed(2) +
        ':1  C3 ' + refCue.C3.toFixed(2) + ':1  = ' + stops(refCue).toFixed(2) + ' stops of read.', '#9AA3B2'],
    ],
    laws: [
      ['MONEY   coin C_edge  lit sand ' + twoTone(COIN_TONES, PAL.sandLit).edge.toFixed(2) +
        ':1 · shadowed sand ' + twoTone(COIN_TONES, PAL.sandShade).edge.toFixed(2) +
        ':1 · internal ' + R(PAL.coinRing, PAL.coinCore).toFixed(2) +
        ':1   (flat gold alone: ' + R(PAL.coinRing, PAL.sandLit).toFixed(2) + ':1)',
        twoTone(COIN_TONES, PAL.sandShade).edge >= 3],
      ['GATE 2a volt / lit wall top ' + X(VOLT, PAL.wallTop).toFixed(2) + 'x (need 2.00x)' +
        (X(VOLT, PAL.wallTop) >= 2 ? '' : ' — FAILS. The reference fails it too, at ' +
          X(VOLT, REF.wallTop).toFixed(2) + 'x. 2a is the ONLY law capping the stone.'),
        X(VOLT, PAL.wallTop) >= 2],
      ['GATE 2c volt in its dark APERTURE ' + X(VOLT, PAL.wallShade).toFixed(2) + 'x / ' +
        R(VOLT, PAL.wallShade).toFixed(2) + ':1 (need 2.00x / 3.00:1)  [as DRAWN, on the reveal: ' +
        X(VOLT, PAL.gateJamb).toFixed(1) + 'x / ' + R(VOLT, PAL.gateJamb).toFixed(2) + ':1] · oasis ' +
        X(VOLT, PAL.waterLit).toFixed(2) + 'x, ' + hueGap(VOLT, PAL.waterLit).toFixed(1) +
        ' deg off hue (need 2.00x / 30 deg)',
        X(VOLT, PAL.wallShade) >= 2 && R(VOLT, PAL.wallShade) >= 3 &&
        X(VOLT, PAL.waterLit) >= 2 && hueGap(VOLT, PAL.waterLit) >= 30],
      ['GATE*   volt / lit SAND ' + X(VOLT, PAL.sandLit).toFixed(2) +
        'x — FAILS, and is PROVED impossible for any palette with sand above L 0.348. Hence the aperture.', false],
      ['STRUCT  C1 foot/ground ' + cue.C1.toFixed(2) + ':1 (inherits the 3.00) · C2 top/face ' +
        cue.C2.toFixed(2) + ':1 · C3 shadow ' + cue.C3.toFixed(2) + ':1 · composite ' +
        stops(cue).toFixed(2) + ' st vs the reference ' + stops(refCue).toFixed(2) + ' st',
        cue.C1 >= 3 && stops(cue) >= stops(refCue)],
      ['FIG/GND sand L ' + L(PAL.sandLit).toFixed(3) + ' — genuinely bright, must exceed 0.350 · darkest walkable over brightest wall ' +
        R(PAL.sandShade, PAL.wallTop).toFixed(2) + ':1' +
        (L(PAL.sandShade) > L(PAL.wallTop) ? '' : ' INVERTED — F1 FAILS (the reference inverts it too, ' +
          X(REF.wallTop, REF.sandShadow).toFixed(2) + 'x)'),
        L(PAL.sandLit) > 0.35 && L(PAL.sandShade) > L(PAL.wallTop) && R(PAL.sandShade, PAL.wallTop) >= GATE_F1],
      ['ACTORS* volt body ' + R(VOLT, PAL.sandLit).toFixed(2) + ':1 and the bone cast ' +
        castShip.toFixed(2) + ':1 on lit sand — both FAIL. With a 1px coal outline + contact: ' +
        castFix.toFixed(2) + ':1. Sprite work, not palette work.', false],
    ],
  }, TALL);

  /* the tall render is an EXPERIMENT, so it is written under its own name and
   * never overwrites a proof — the two proofs must stay at the shipped wall
   * height or they stop being comparable with each other. */
  writeFileSync(`${OUT}/${PROOF_NAME}`, Buffer.from(dataUrl.split(',')[1], 'base64'));
  console.log(`\n  wrote ${OUT}/${PROOF_NAME}${TALL ? '   (WALLS RAISED — experiment, palette untouched)' : ''}\n`);
  await b.close(); server.close();
}
