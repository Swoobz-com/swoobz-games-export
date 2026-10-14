// THE COMIC-CON VS CARD: constants and pure helpers (no React, no DOM). The card is an OVERLAY, never a
// takeover: a gold-framed card with a folder tab, two strips cut by a torn slash, a tight face over
// speed lines per strip (cold cyan = the p1 side, hot ember = the p2 side: the colour belongs to the
// SIDE, not to the character) and a bold italic headline. It flashes twice: at the match start and on
// the K.O. hit of every round.
//
// RG-C5 (structural): every timing below is a module const. The card, its copy and its length are
// identical for every K.O., whoever wins, whatever the stake, streak or multiplier. There is no money
// on it. Nothing in this file takes a value argument.

/** Timings in ms. `IN` slam-in, `HOLD`, `OUT` fast exit. The START card has to fit VS_INTRO_MS (1800) with a
 *  margin for the render after the phase flips: 240 + 1200 + 180 = 1620, so it is fully out 180 ms before the flip (fix1 MINOR-2: it was 1720, 22-37 ms of
 *  slack, and a cold decode would have cut the exit hard). KO_LEAD = last hit contact -> the card
 *  starts to slam (the slash is seen first). */
export const PANEL = {
  START: { IN: 240, HOLD: 1200, OUT: 180 },
  KO: { IN: 220, HOLD: 1100, OUT: 170 },
  VICTORY: { IN: 240, HOLD: 1100, OUT: 200 }, // the match-end card: an overlay on the receipt that clears by itself (1540 ms)
  // THE FINISH CARD (kind 'finish', the 1 HP moment; mirrors FINISH_MS in finishHim.tsx, pinned by finishHim.test.ts): the whole card lands in IN ms so the
  // headline lands on the first syllable of the announcer's "Finish it." (FINISH_VOICE_SYNC_MS), then it settles, holds and breaks up: 50 + 1150 + 240 = 1440 ms,
  // exactly the old text callout (strips and headline start at 0 ms), so the 5 s shot clock and the pick bar are as untouched as before. The card does not shake (the STAGE does, finishHim.tsx B).
  FINISH: { IN: 50, SETTLE: 130, HOLD: 1150, OUT: 240, STRIP_IN: 100, STRIP_B_LAG: 20, SLASH_AT: 20, SLASH_MS: 120, HEAD_IN: 68, SUB_LAG: 60, DIM: 0.18 },
  KO_LEAD: 110,
  STRIP_IN: 170, // each strip slides in from its own side
  STRIP_B_LAG: 40,
  STRIP_START: 20,
  SLASH_AT: 150, // white slash wipe along the gutter
  SLASH_MS: 150,
  HEAD_AT: 150, // headline wipe (START) / slam (K.O.)
  HEAD_IN: 190,
  SHAKE_MS: 150, // impact shake after the slam lands (none under reduced motion)
  PUSH_FROM: 1, // slow push-in on the faces during the hold
  PUSH_TO: 1.07,
  LINE_NEAR_MS: 380, // speed-line loop periods
  LINE_FAR_MS: 760,
  DIM: 0.28, // light dim behind the card, never a blackout
  VICTORY_DIM: 0.7, // the VICTORY card sits over the match-end screen (banner + receipt): a deeper, still not total, dim so nothing peeks out around a small card
  DIM_MS: 120,
  RM_FADE_MS: 160, // reduced motion: the card only fades (opacity change <= 0.12 per frame at 60 fps)
  READY_MAX_MS: 250, // never hold the card longer than this for a decode that has not finished
} as const;

/** The finish headline's slam lands at this share of its animation (the same 74 % as the old text callout: FINISH_SLAM_LAND_RATIO), so it lands at PANEL.FINISH.IN. */
export const FINISH_HEAD_LAND = 0.74;
/** THE FINISH PANEL LEAVES WHEN THE PLAYER PICKS (it appears while the player is choosing; it must not sit on the exchange that follows). A card cut short by the
 *  pick still shows this long from the moment it appeared, so the headline is read, and then runs its exit (PANEL.FINISH.OUT). It is never longer than its own
 *  total (FINISH_TOTAL_MS = IN + HOLD + OUT). Pure timing over module consts (RG-C5). */
export const FINISH_READ_MS = 600;
/** The extra time a finish card stays up after the pick asked it to leave. `sinceShownMs` = how long it has been on screen. Never negative. */
export const finishExitDelay = (sinceShownMs: number): number => Math.max(0, Math.floor(FINISH_READ_MS - sinceShownMs));
/** THE FINISH CARD CLEARS BEFORE THE EXCHANGE BANNER (fix1 MINOR-3). The pick opens the reveal (550 ms: REVEAL_MS in the provider), and the first banner of the exchange
 *  (CLASH!, a hit's slam) mounts when the resolve starts. A card cut short by an early pick used to keep its full FINISH_READ_MS and then run its 240 ms exit, so a pick
 *  under ~290 ms after the card appeared left the exit ~230-240 ms inside the CLASH! banner. The exit now always ENDS by this long after the pick, 100 ms before the
 *  resolve, whatever the pick time. Pure timing over module consts (RG-C5); a pick later than FINISH_READ_MS is not affected (its exit already ends 240 ms after it). */
export const FINISH_EXIT_BY_MS = 450;
/** finishExitDelay, capped so the exit (`exitMs` long: PANEL.FINISH.OUT, or the reduced-motion fade) ends by FINISH_EXIT_BY_MS after the pick (`sinceLeaveMs` ago). Never negative. */
export const finishExitDelayFit = (sinceShownMs: number, sinceLeaveMs: number, exitMs: number): number =>
  Math.max(0, Math.floor(Math.min(FINISH_READ_MS - sinceShownMs, FINISH_EXIT_BY_MS - exitMs - sinceLeaveMs)));
/** Finish card keys start here so they never collide with a K.O. (match history length) or a VICTORY card key. */
export const FINISH_KEY_BASE = 2_000_000;
/** The two lines of the finish headline ("FINISH" over "HIM!" / "HER!"): the word comes from the same map as the voice (finishWordFor). */
export const finishLines = (word: 'HIM' | 'HER'): { top: string; bottom: string } => ({ top: 'FINISH', bottom: `${word}!` });
/** The line under the finish headline: the fighter at 1 HP. State only, no money, no streak. */
export const finishSub = (victimName: string): string => `${victimName} HANGS BY A THREAD.`;

/** Slack kept between the end of a K.O. card and the end of the resolve window. */
export const KO_FIT_SLACK_MS = 60;
/** The K.O. card never shrinks below this hold, even when the final blow lands very late in the window. */
export const KO_HOLD_MIN_MS = 450;

/** The K.O. hold that still ends inside the resolve window: the approved hold (PANEL.KO.HOLD) when the blow lands
 *  early enough, shrinking toward KO_HOLD_MIN_MS when it lands late. Pure timing arithmetic over module consts and the
 *  clock: it never reads a stake, streak, multiplier or who won (RG-C5). A blow so late that even the minimum cannot
 *  fit overruns the round end by the remainder (the card is overlay-only; nothing it covers is lost). */
export function koHoldFit(startElapsedMs: number, windowMs: number): number {
  const room = windowMs - startElapsedMs - PANEL.KO.IN - PANEL.KO.OUT - KO_FIT_SLACK_MS;
  return Math.max(KO_HOLD_MIN_MS, Math.min(PANEL.KO.HOLD, Math.floor(room)));
}

// THE K.O. CARD NEVER COVERS THE ROUND-END BANNER (Tim 2026-10-14). A final blow can land so late in the resolve that the fitted card still
// runs into the round end (measured before this fix: 3 of 6 round ends, up to ~500 ms under "<NAME> WINS THE ROUND"). So:
//   1. when the phase leaves the resolve, a card that is still up cuts its hold and runs its exit (KO_READ_MS / KO_EXIT_BY_MS below);
//   2. the round-end banner is not mounted while a K.O. card is on screen; it slams in the moment the card's exit has finished;
//   3. the seal keeps its BLADE_MS.SEAL_AFTER_BANNER (900 ms into the round end), so the order stays K.O. hit, card, banner, seal.
// Pure timing over module consts and the clock; nothing here reads a stake, streak, multiplier or who won (RG-C5).

/** A K.O. card cut short by the round end still shows this long before it leaves: its headline lands at HEAD_AT + HEAD_IN = 340 ms, so
 *  the K.O. word is read for at least 160 ms. Yields to KO_EXIT_BY_MS (the banner has the last word). */
export const KO_READ_MS = 500;
/** A K.O. card still up when the round end starts has finished its exit this long after the phase flip, at the latest. The banner waits
 *  for it, so the banner lands by KO_EXIT_BY_MS + its 150 ms slam = 550 ms, well before the seal at 900 ms. */
export const KO_EXIT_BY_MS = 400;
/** Failure net only: if a card never reports its exit (it cannot, but a stuck card must never hide the banner for the whole round end),
 *  it is removed this long after KO_EXIT_BY_MS. */
export const KO_EXIT_SAFETY_MS = 150;

/** The extra time a K.O. card stays up after the round end asked it to leave, before its exit starts. `sinceShownMs` = how long the card
 *  has been on screen, `sinceFlipMs` = how long ago the phase left the resolve. It finishes the KO_READ_MS read when that fits, but the
 *  exit (PANEL.KO.OUT) always ends by KO_EXIT_BY_MS after the flip. Never negative. */
export function koExitDelay(sinceShownMs: number, sinceFlipMs: number): number {
  const read = KO_READ_MS - sinceShownMs;
  const cap = KO_EXIT_BY_MS - PANEL.KO.OUT - sinceFlipMs;
  return Math.max(0, Math.floor(Math.min(read, cap)));
}

// THE VICTORY CARD (Tim 2026-10-14): at matchEnd the same comic card that flashes on a K.O. comes back once, with the MATCH WINNER on top and the loser
// slumped below. It is shown to whoever won (the player, the CPU, the other player in a friend match), so its copy names the winner and never says "you".
// RG-C5: one card, one copy shape, one length for every match; there is no money, no multiplier and no streak on it and nothing here takes a value.
// It is an OVERLAY on the receipt, never a gate: the receipt mounts at matchEnd as always, the card plays over it and clears.
export const VICTORY_WORD = 'VICTORY';
export const VICTORY_TAB = 'MATCH OVER';
/** The line under the word: names the winner. */
export const victorySub = (winnerName: string): string => `${winnerName} WINS THE MATCH`;
// DEFEAT (Tim 2026-10-14, "DEFEAT bij verlies"): when the PLAYER loses the match the same card shows DEFEAT, in a cooler steel treatment instead of gold (fight.css
// `.pcard[data-tone='defeat']`). The line under it is the same one: it names the winner. The local player is ALWAYS p1 (quick duel, campaign, and the friend client on
// both ends), so the tone is the viewer's own side: each friend client sees its own result. One timeline, one length, one motion for both tones (PANEL.VICTORY).
export const DEFEAT_WORD = 'DEFEAT';
export type MatchEndTone = 'victory' | 'defeat';
/** The tone of the match-end card for who won the match: the player (p1) won = victory, the player lost = defeat. */
export const matchEndToneOf = (winnerSide: 'p1' | 'p2'): MatchEndTone => (winnerSide === 'p1' ? 'victory' : 'defeat');
/** The headline word of the match-end card. */
export const matchEndWord = (tone: MatchEndTone): string => (tone === 'defeat' ? DEFEAT_WORD : VICTORY_WORD);
/** The tone for the current mode and result (victoryWinnerSide resolves the winner: the settled verdict in a campaign, the match winner elsewhere). null = no card yet. */
export function matchEndTone(mode: string | null, endWinner: 'p1' | 'p2' | null, campaignMet: boolean | null): MatchEndTone | null {
  const winner = victoryWinnerSide(mode, endWinner, campaignMet);
  return winner === null ? null : matchEndToneOf(winner);
}
/** Victory card keys start here so they never collide with a K.O. card key. */
export const VICTORY_KEY_BASE = 1_000_000;

/** Who the victory card shows on top. Campaign: the settled verdict (`met`, the same source the winner/loser poses use; the engine's matchOver can be a
 *  stale first-to-2 claim there). Every other mode: the match winner. null = nobody to show yet (no card). */
export function victoryWinnerSide(mode: string | null, endWinner: 'p1' | 'p2' | null, campaignMet: boolean | null): 'p1' | 'p2' | null {
  if (mode === 'campaign') return campaignMet === null ? null : campaignMet ? 'p1' : 'p2';
  return endWinner;
}

export const SHAKE_PX = 0.55; // stage-width % of the impact shake (direction/size only)
/** The hidden warm card paints once by nudging its strips 1 px for this long (vsCard.tsx WarmCard); never visible. */
export const WARM_NUDGE_MS = 40;

export const cardTotalMs = (k: 'START' | 'KO' | 'VICTORY'): number => PANEL[k].IN + PANEL[k].HOLD + PANEL[k].OUT;

export const NUM_WORD = ['ZERO', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE'] as const;

/** "ROUND ONE" / "FINAL ROUND": the same naming rule as the round banner (the last possible round of the format). */
export function roundTitle(round: number, toWin: number): string {
  if (round >= 2 * toWin - 1) return 'FINAL ROUND';
  return `ROUND ${NUM_WORD[Math.min(Math.max(round, 0), NUM_WORD.length - 1)]}`;
}

// ---- art ----------------------------------------------------------------------------------------
const BASE = import.meta.env.BASE_URL;

/** The strip crop for a fighter (scripts/ui/gen-vs-card-crops.py). One per fighter in src/characters/index.ts. */
export const cropUrl = (id: string): string => `${BASE}assets/ui/vs-card/${id}.webp`;
/** The keyed cutout: the fallback when a crop is missing, so the card still renders (never a throw). */
export const fallbackUrl = (id: string): string => `${BASE}assets/enemies/${id}.webp`;

/** Where the eyes sit in a crop, as a fraction of the crop height. The card puts this line on the strip's
 *  centre line. Keep in step with the crops (scripts/ui/gen-vs-card-crops.py). Unknown id: EYE_DEFAULT. */
export const EYE_LINE: Readonly<Record<string, number>> = {
  'gargoyle-spear': 0.36,
  'sora-yari': 0.45,
  'ir56-lion-serpent': 0.36,
  'oni-tetsubo': 0.37,
  'eclipse-ofuda': 0.46,
  'hollow-pale': 0.45,
  'ir37-pink-tessen': 0.52,
  'ir48-hex-paper-lord': 0.42,
  'lady-kurotachi': 0.45,
  'lich-scythe': 0.38,
  'satoshi-odachi': 0.39,
  'thorn-warden': 0.43,
};
export const EYE_DEFAULT = 0.4;

/** Face size per fighter (1 = the standard 52 % of the window width). A tall crest or a pair of horns is scaled down so
 *  more of it clears the top of the top strip (the gargoyle's horns were clipped flat in the round-5 preview). */
export const FACE_FIT: Readonly<Record<string, number>> = {
  'gargoyle-spear': 0.8,
};

/** Side colours: the speed-line palettes (light -> dark). */
const PAL = {
  p1: ['#ffffff', '#e6fcff', '#9ff0ff', '#29e6ff', '#1fb8ff', '#2f7cff'],
  p2: ['#fff6cf', '#ffe27a', '#ffb02e', '#ff6a1a', '#ff4135', '#d3200f'],
} as const;

const mulberry = (seed: number) => {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** Code-drawn speed lines: one svg tile that repeats seamlessly on x (a data uri, so there is nothing to fetch). */
export function raysUri(side: 'p1' | 'p2', layer: 'near' | 'far'): string {
  const W = 1840;
  const H = 320;
  const near = layer === 'near';
  const rnd = mulberry(side === 'p1' ? 7 : 19);
  if (near) for (let i = 0; i < 40; i++) rnd();
  let defs = '';
  let body = '';
  PAL[side].forEach((c, i) => {
    defs += `<linearGradient id="g${i}" x1="0" x2="1"><stop offset="0" stop-color="${c}" stop-opacity="0"/><stop offset=".22" stop-color="${c}"/><stop offset=".85" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity=".2"/></linearGradient>`;
  });
  const n = near ? 34 : 64;
  for (let i = 0; i < n; i++) {
    const h = near ? 10 + rnd() * 36 : 1.4 + rnd() * 5.5;
    const len = near ? 420 + rnd() * 760 : 180 + rnd() * 560;
    const x = rnd() * (W - len);
    const y = rnd() * (H - h);
    const c = Math.floor(rnd() * 6);
    const o = near ? 0.6 + rnd() * 0.4 : 0.35 + rnd() * 0.5;
    body += `<path d="M${x.toFixed(1)},${(y + h / 2).toFixed(1)} L${(x + len * 0.2).toFixed(1)},${y.toFixed(1)} L${(x + len).toFixed(1)},${(y + h * 0.3).toFixed(1)} L${(x + len).toFixed(1)},${(y + h * 0.7).toFixed(1)} L${(x + len * 0.2).toFixed(1)},${(y + h).toFixed(1)} Z" fill="url(#g${c})" opacity="${o.toFixed(2)}"/>`;
  }
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${defs}${body}</svg>`);
}

// ---- geometry: the slash gutter and the clip polygons ------------------------------------------
/** The slash: the top strip's lower edge rises to the right; the bottom strip's upper edge follows one gap lower; both torn. */
export const SLASH = { yL: 0.6, yR: 0.38, gap: 0.075 } as const;
export const WIN_W = 912;
export const WIN_H = 362;

const zig = (yL: number, yR: number, seed: number): Array<[number, number]> => {
  const r = mulberry(seed);
  const p: Array<[number, number]> = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const j = i === 0 || i === 20 ? 0 : (r() - 0.5) * 0.05;
    p.push([t * 100, (yL + (yR - yL) * t + j) * 100]);
  }
  return p;
};
const pts = (a: Array<[number, number]>): string => a.map(([x, y]) => `${x.toFixed(2)}% ${y.toFixed(2)}%`).join(', ');
export const CLIP_TOP = `polygon(0% 0%, 100% 0%, ${pts(zig(SLASH.yL, SLASH.yR, 11).reverse())})`;
export const CLIP_BOT = `polygon(${pts(zig(SLASH.yL + SLASH.gap, SLASH.yR + SLASH.gap, 29))}, 100% 100%, 0% 100%)`;
export const SLASH_Y = ((SLASH.yL + SLASH.yR) / 2 + SLASH.gap / 2) * 100;
export const SLASH_DEG = (Math.atan(((SLASH.yR - SLASH.yL) * WIN_H) / WIN_W) * 180) / Math.PI;

/** Face box = 52 % of the window width, square. */
export const FACE_W = 0.52;
export const FACE_K = (FACE_W * WIN_W) / WIN_H;
export const FACE_AT = { top: { cx: 0.63, eyeY: 0.235 }, bot: { cx: 0.36, eyeY: 0.79 } } as const;

export const OUTER = 'M22,6 L330,6 L368,40 L978,40 Q994,40 994,56 L994,584 Q994,594 984,594 L16,594 Q6,594 6,584 L6,22 Q6,6 22,6 Z';
export const INNER = 'M30,19 L322,19 L360,53 L966,53 Q981,53 981,68 L981,574 Q981,581 974,581 L26,581 Q19,581 19,574 L19,30 Q19,19 30,19 Z';

/** Placement of one face inside its strip window, in % of the window: where its box sits so the eyes land on `eyeY`. */
export function facePlacement(pos: 'top' | 'bot', id: string): { left: number; top: number; width: number; originY: number } {
  const ey = EYE_LINE[id] ?? EYE_DEFAULT;
  const fit = FACE_FIT[id] ?? 1;
  const F = FACE_AT[pos];
  return { left: (F.cx - (FACE_W * fit) / 2) * 100, top: (F.eyeY - ey * FACE_K * fit) * 100, width: FACE_W * fit * 100, originY: ey * 100 };
}

/** Headline font factor so "NAME VS NAME" always fits the card width, however long the names. */
export function headlineScale(nameA: string, nameB: string): number {
  const chars = nameA.length + nameB.length;
  return Math.min(0.075, 0.9 / (chars * 0.47 + 4.2));
}
