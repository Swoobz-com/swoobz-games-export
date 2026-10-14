// THE ROUND-WON SEAL FLIGHT: constants and pure helpers (no React, no DOM). The big red 勝 seal appears at the stage centre once the round win has
// been announced, slams, rests a beat and flies into the winner's tally, where the small seal lands exactly where the flight ends (Tim 2026-10-14:
// "de rode stamp die eerst in het midden van het scherm spawned en dan naar de win hub gaat"; the approved BLADE preview's `roundWon`).
//
// ORDER (Tim's ruling stays): K.O. hit, K.O. card, round-end banner, THEN the seal. The seal starts BLADE_MS.SEAL_AFTER_BANNER into the round
// end, when the banner has been on screen long enough to read, and it is done well inside ROUND_END_MS. That holds for the match-winning round of
// a campaign node too: the VICTORY card only comes with the matchEnd phase, after the round end.
//
// RG-C5 (structural): every timing is a BLADE_MS module const. The flight is identical for every win: it reads nothing but which side won and where
// its next empty tally slot is. No stake, streak, multiplier or payout enters this file.
import { BLADE_MS } from './bladeAssets';

/** How dark the shade behind the big seal gets (opacity of the ink layer; never a blackout). */
export const SEAL_SHADE = 0.3;
/** The big seal's size and the ink splash behind it, in stage heights (the preview's 34 v / 70 v, a little smaller so the banner stays in view around it). */
export const SEAL_BIG_SH = 30;
export const SEAL_SPLASH_SH = 58;
/** Where the big seal rests, as % of the stage height (centre of the seal). */
export const SEAL_REST_Y_PCT = 46;
/** The seal slams in from this scale and tilt, and rests at this tilt (the preview: scale 2.3 / -6 deg -> 1 / -3 deg). */
export const SEAL_SLAM_FROM = { scale: 2.3, rotate: -6 } as const;
export const SEAL_REST_ROTATE = -3;

/** ms from the start of the round-end phase to each beat of the flight (the timer starts when the wins are released from the resolve). */
export const SEAL_SLAMMED_AT_MS = BLADE_MS.SEAL_AFTER_BANNER + BLADE_MS.SEAL_SLAM;
export const SEAL_FLIES_AT_MS = SEAL_SLAMMED_AT_MS + BLADE_MS.SEAL_HOLD;
export const SEAL_LANDS_AT_MS = SEAL_FLIES_AT_MS + BLADE_MS.SEAL_FLY;
/** The landing thump has finished. */
export const SEAL_DONE_AT_MS = SEAL_LANDS_AT_MS + BLADE_MS.SEAL_LAND;
/** Reduced motion: fade in, rest, fade out. The small seal fades in during the fade-out. */
export const SEAL_RM_LANDS_AT_MS = BLADE_MS.SEAL_AFTER_BANNER + BLADE_MS.RM_FADE + BLADE_MS.SEAL_RM_HOLD + BLADE_MS.RM_FADE;

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** The transform that takes a box (the big seal at rest, scale 1, unrotated) onto the centre of another (the empty tally slot): a translate in the
 *  seal's own CSS pixels plus the scale that makes it the slot's size. `k` = the on-screen scale of the layer both boxes live in (rect width /
 *  offsetWidth; 1 when no ancestor scales), so the translate is right even while the stage is zoomed. Pure. */
export function sealFlightDelta(from: Box, to: Box, k = 1): { dx: number; dy: number; scale: number } {
  const kk = k > 0 && Number.isFinite(k) ? k : 1;
  const dx = (to.left + to.width / 2 - (from.left + from.width / 2)) / kk;
  const dy = (to.top + to.height / 2 - (from.top + from.height / 2)) / kk;
  const scale = from.width > 0 ? to.width / from.width : 1;
  return { dx, dy, scale };
}

/** The centre-to-centre distance between two boxes in px (the measured landing error). */
export function centreDistance(a: Box, b: Box): number {
  return Math.hypot(a.left + a.width / 2 - (b.left + b.width / 2), a.top + a.height / 2 - (b.top + b.height / 2));
}

/** Whether a won seal may fly: the HUD is live (not the warm-up mount), it is the round end, a host layer exists and a win is waiting to be shown. */
export function sealMayFly(visible: boolean, roundEnd: boolean, hasHost: boolean, winPending: boolean): boolean {
  return visible && roundEnd && hasHost && winPending;
}
