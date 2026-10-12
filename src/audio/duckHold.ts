// THE DUCK HOLD of a hype file (round b, Tim 2026-10-12 "de geluiden blenden niet goed in"). Pure data + one lookup: no DOM, no Web Audio.
//
// Measured before (live CPU match, recorded duck-stage gain): every hype call held the bed duck for its WHOLE file (2.2-3.3 s, because the 2.0 s
// hall is baked into the file) and the pick slam held its -12 dB sting for its full 2 s. Strung together, the music sat 6-12 dB down for 6.6 s
// straight, from the pick to 1.3 s into picking, so the bed never arrived at FIGHT!. hypeManifest.ts now carries a per-FILE `duckMs` (a call: its
// dry speech; an SFX: its body, scripts/audio/hype.mjs); the backend holds the duck that long instead of the file's length, never longer. The baked
// hall tail then rings into the returning bed.
//
// RG-C5: the hold is a constant of the FILE (measured offline, emitted as data). Nothing here takes, reads or derives anything from the match.
import { HYPE_SAMPLES } from './hypeManifest';
import { HYPE_MIX } from './hypeEnabled';

/** The url stem of one hype file: the same string sampleBank.ts `sampleUrl('hype', slot, n)` builds (pinned equal by duckHold.test.ts). */
export function hypeStem(slot: string, n: number): string {
  return `assets/audio/hype/${slot.replace(/\//g, '-')}-${n}`;
}

const HOLD_S: ReadonlyMap<string, number> = new Map(
  Object.entries(HYPE_SAMPLES).flatMap(([slot, list]) =>
    list.flatMap((h) => {
      const s = Math.max(0, h.duckMs) / 1000;
      return [
        [`${hypeStem(slot, h.n)}.opus`, s],
        [`${hypeStem(slot, h.n)}.m4a`, s],
      ] as const;
    }),
  ),
);

/** How long (s) a duck under this file holds: its own `duckMs` when it is a shipped hype file and HYPE_MIX.duckDryHold is on, else `lenS`. Never longer than `lenS`. */
export function duckHoldS(url: string, lenS: number): number {
  if (!HYPE_MIX.duckDryHold) return lenS;
  const h = HOLD_S.get(url);
  return h === undefined ? lenS : Math.min(lenS, h);
}
