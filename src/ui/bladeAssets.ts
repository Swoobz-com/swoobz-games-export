// THE BLADE HUD: assets, CSS variables and the module-const timings.
//
// RG-C5 (structural): every timing here is a top-level `as const`. None of them is ever computed from
// a stake, streak, multiplier, payout or the result of a round. The HUD looks and animates the same at
// $1 and $25, at x1.32 and x4.00. Nothing in this file takes a value argument.
import type { CSSProperties } from 'react';

const BASE = import.meta.env.BASE_URL;

/** One folder, served from public/. Textures and masks are the ones the approved round-5 preview used. */
export const BLADE_DIR = `${BASE}assets/ui/blade/`;

// ---- timings (ms) -------------------------------------------------------------------------------
export const BLADE_MS = {
  SLASH: 110, // slash flash on the broken segment
  CRACK: 140, // crack line draws, then the segment is released
  FALL: 760, // the broken segment falls through the arena
  BLOOD: 1100, // ink-red splash
  FLINCH: 420, // portrait flinch
  SEAL_SLAM: 170, // round-win seal stamps into the tally (and the big seal slams in at the centre, sealFlight.tsx)
  SEAL_AFTER_BANNER: 900, // ...the big seal appears this long after the round-end phase starts (the banner holds for ROUND_END_MS = 2000): K.O. card, banner, THEN the seal
  SEAL_HOLD: 160, // the big seal rests at the centre after the slam
  SEAL_FLY: 440, // ...then it flies into the winner's tally and the small seal lands where it arrives
  SEAL_LAND: 130, // the landing thump on the small seal
  SEAL_SPLASH: 600, // the ink splash behind the slammed seal
  SEAL_RM_HOLD: 400, // reduced motion: the big seal only fades in, rests this long and fades out as the small seal fades in
  SNAP: 900, // K.O.: the blade snaps
  TIDE: 950, // K.O.: the ink tide washes in
  BURN: 1200, // K.O.: the portrait burns to ash
  KO_AFTER_HIT: 900, // the K.O. wash starts when the last segment has fallen
  ABSORB_RING: 820, // a ward ring falls
  ABSORB_RIPPLE: 700,
  WARDED_CAP: 1100, // how long the cap line reads WARDED before it goes back to the ward count
  REPAINT: 520, // the blade is painted back in at a round start
  RM_FADE: 160, // reduced motion: opacity only, <= 0.12 per frame at 60 fps
} as const;

/** Shot clock length the incense stick is drawn against. Mirrors SHOT_CLOCK_MS in fightProvider.ts (5 s). */
export const CLOCK_SECONDS = 5;
/** The pick clock goes red at this many seconds left (matches the old timer plate: <= 2 s). */
export const CLOCK_DANGER_SECONDS = 2;

/** One blade unit (the blade svg is a 1000-unit viewBox drawn 37.5 stage-widths wide). */
export const BLADE_WIDTH_SW = 37.5;

// ---- assets -------------------------------------------------------------------------------------
export const BLADE_URL = {
  wash: `${BLADE_DIR}tex-washi-cream.webp`,
  ash: `${BLADE_DIR}tex-ash.webp`,
  steel: `${BLADE_DIR}tex-steel.webp`,
  smoke: `${BLADE_DIR}sprite-smoke.webp`,
  splash: `${BLADE_DIR}sprite-ink-splash.webp`,
  tide: `${BLADE_DIR}mask-ink-tide.webp`,
  grain: `${BLADE_DIR}mask-grain.webp`,
  font: `${BLADE_DIR}yujisyuku-400.woff2`,
} as const;

/** Ragged ink-painting edge for the portrait, procedural (a tiny svg data uri). */
const BLOB_SVG =
  "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><filter id='f'><feTurbulence type='fractalNoise' baseFrequency='.06' numOctaves='3' seed='3'/><feDisplacementMap in='SourceGraphic' scale='9'/></filter><rect x='9' y='9' width='82' height='82' rx='6' filter='url(%23f)'/></svg>";

/** CSS custom properties the BLADE and its textures read. Set once on the HUD root. */
export const BLADE_VARS = {
  '--b-blob': `url("data:image/svg+xml;utf8,${BLOB_SVG}")`,
  '--b-grain': `url("${BLADE_URL.grain}")`,
  '--b-wash': `url("${BLADE_URL.wash}")`,
  '--b-ash': `url("${BLADE_URL.ash}")`,
  '--b-smoke': `url("${BLADE_URL.smoke}")`,
  '--b-tide': `url("${BLADE_URL.tide}")`,
} as CSSProperties;

let fontOnce: Promise<void> | null = null;
/** Yuji Syuku (the name plates and the 勝 seal). Anton, Space Grotesk and JetBrains Mono come from index.html. */
export function ensureBladeFont(): Promise<void> {
  if (fontOnce) return fontOnce;
  fontOnce = (async () => {
    if (typeof document === 'undefined' || typeof FontFace === 'undefined') return;
    try {
      const face = new FontFace('Yuji Syuku', `url(${BLADE_URL.font}) format('woff2')`, { weight: '400', display: 'block' });
      await face.load();
      document.fonts.add(face);
    } catch {
      /* a missing font falls back to the serif stack; never a throw */
    }
  })();
  return fontOnce;
}
