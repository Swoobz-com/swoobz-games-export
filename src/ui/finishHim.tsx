// FINISH HIM! / FINISH HER!: the Mortal-Kombat-style callout at the announcer's "Finish it." moment (Tim 2026-10-13: "zorg dat finish it
// FINISH HIM word, meer hyped zoals mortal kombat").
//
// MERGED INTO THE COMIC PANEL (Tim 2026-10-14: "er zou toch nog een panel komen wanneer iemand bijna geknocked out word op 1hp"): the headline is now the
// comic-con card of kind 'finish' (vsCard.tsx; the 1 HP fighter's strip, the attacker's strip and "FINISH HIM!" / "FINISH HER!" slammed over them), so the
// separate big text word is RETIRED, not stacked under the card. What stays here: the trigger (this file's spec drives the card), the speech-synced timing
// (FINISH_MS: the card's whole slam lands at SLAM, PANEL.FINISH mirrors it), B / D / E on the stage, the dark-red edge `FinishCallout` still draws for the
// card's length, and the screen-reader line (the card itself is aria-hidden). Everything below about "the word" now describes the card's headline.
//
// SAME TRIGGER AS THE VOICE. src/audio/gameAudio.ts plays the line on the phase edge resolve -> picking when a fighter stands at exactly 1 HP
// and the line has not been called yet this round (`callsFinishIt`). This file repeats those SAME pure helpers (`callsFinishIt`,
// `oneHpOf`, `ROUND_PLAY_PHASES`; gameAudio.ts is not edited, see the mirror below) from the same view state (the phase + both HP), and runs the same once-per-round
// memory, so the slam lands with the voice: the voice file (the slower, deeper "W1" take) starts speaking ~10 ms in (hypeManifest `finish` syncMs 10.27), so the slam is
// short and hard: FINISH_MS.SLAM = 50 ms (three frames at 60 Hz) to land, 40 ms after the first syllable.
//
// PRESENTATION ONLY. It fires on game STATE (a fighter at 1 HP), never on value: the same word, size and timing at $1 and $25, at x1.32 and
// x4.00, at any streak. Every timing is a FINISH_MS module const. Nothing here takes a stake, payout or multiplier.
// Reduced motion (the stage's `fr-reduced`): a fade only, no scale, no vignette pulse. Nothing flashes: the one vignette pulse is a single
// slow swell, far under 3 Hz. The layer is pointer-events: none and never takes focus; it is a polite live region, so a screen reader hears it
// once.
//
// ROUND "HIT HARDER" (Tim 2026-10-14, picks B D E): three more state-only effects live here, all fed by the same 1 HP fact as the voice:
//   B  a short screen shake of the SCENE as the letters land   (FINISH_FX.SHAKE_*)
//   D  a slow push-in toward the fighter at 1 HP, then back     (FINISH_FX.PUSH_*)
//   E  a dark-red heartbeat vignette for as long as a fighter stands at 1 HP (FINISH_FX.HEART_*, 1.2 Hz, far under 3 Hz)
// B and D transform the scene wrapper (`.fr-scene-fx`: the arena video, the fighters, the contact fx), never the HUD, the pick bar or the
// banners, and they use the individual `translate` / `scale` properties so they never fight a fighter's own mirror transform. Reduced motion:
// no shake, no push-in, the vignette is a static fade. All of it is module-const and identical every time (RG-C5): it reads HP and phase only.
import { useEffect, useRef, useState } from 'react';
/** The provider's phase names, as plain strings: importing the provider's `Phase` would make this file "reach src/audio" through the provider's imports (rule 9). */
type Phase = string;

// MIRROR of the voice trigger. src/ui may not import src/audio (the G5 diff guard's rule 9 bans a new audio importer in src/ui), so the three pure
// pieces of gameAudio.ts are repeated here and finishHim.test.ts pins each to its original: FINISH_HP, ROUND_PLAY_PHASES, callsFinishIt / oneHpOf.
export const FINISH_HP = 1;
export const FINISH_ROUND_PHASES: readonly Phase[] = Object.freeze(['fightBanner', 'picking', 'reveal', 'resolve']);
/** A fighter at exactly FINISH_HP and neither at 0 (gameAudio.ts oneHpOf). */
export function oneHpOf(p1Hp: number, p2Hp: number): boolean {
  return (p1Hp === FINISH_HP || p2Hp === FINISH_HP) && p1Hp > 0 && p2Hp > 0;
}
/** The "Finish it." moment: back to picking right after an exchange (resolve -> picking), a fighter at 1 HP, not yet called this round (gameAudio.ts callsFinishIt). */
export function callsFinishIt(from: Phase | null, to: Phase, oneHp: boolean, calledThisRound: boolean): boolean {
  return from === 'resolve' && to === 'picking' && oneHp && !calledThisRound;
}

/** Speech onset of the announcer's "Finish it." line in ms, as the hype manifest records it (src/audio/hypeManifest `finish` syncMs). src/ui may not
 *  import src/audio (diff-guard rule 9), so the value is repeated here by hand; FINISH_MS.SLAM is the time the word LANDS and follows it. */
export const FINISH_VOICE_SYNC_MS = 10; // 10.27 in the manifest (the W1 take, 987 ms long); was 161.31 for the previous take

/** Timeline of the callout in ms. Total 1440 ms: the pick bar is never covered (the layer sits mid-stage) and the 5 s shot clock keeps running. */
export const FINISH_MS = {
  SLAM: 50, // the word slams in (scale 3.2 -> 1, a heavy overshoot) in three frames: it lands on the voice's first syllable (FINISH_VOICE_SYNC_MS = 10) a hair after it
  HOLD: 1150, // it holds, drifting 4 % larger (1440 ms in all, as before: the shot clock and the pick bar are untouched)
  OUT: 240, // it breaks up and fades
} as const;
export const FINISH_TOTAL_MS = FINISH_MS.SLAM + FINISH_MS.HOLD + FINISH_MS.OUT;

/** The slam keyframes land (the .93 undershoot) at this share of the slam animation, so the slam animation lasts SLAM / SLAM_LAND_RATIO ms and the
 *  word LANDS at SLAM ms whatever SLAM is. (Was 11.1 % / 15 % of one 1440 ms keyframe set; now SLAM is a plain const to re-time.) */
export const FINISH_SLAM_LAND_RATIO = 0.74;
/** The most the letters may land AFTER the voice's first syllable (3 frames at 60 Hz); they may never land before it. */
export const FINISH_LAND_LAG_MAX_MS = 50;
export const FINISH_SLAM_ANIM_MS = Math.round(FINISH_MS.SLAM / FINISH_SLAM_LAND_RATIO);
/** Hold animation = from the end of the slam animation to the end of the hold. */
export const FINISH_HOLD_ANIM_MS = FINISH_MS.SLAM + FINISH_MS.HOLD - FINISH_SLAM_ANIM_MS;

/** B, D and E: presentation constants (see the header). Nothing here is read from a value. */
export const FINISH_FX = {
  SHAKE_MS: 280, // B: the scene shake, decaying, starts as the letters land
  SHAKE_PCT: 0.85, // B: peak offset in % of the stage width (the vertical offset is 0.7 of it, in stage heights)
  PUSH_SCALE: 1.06, // D: peak push-in toward the fighter at 1 HP
  PUSH_BACK_MS: 420, // D: the ease back to 1 after the callout has ended
  PUSH_ORIGIN_Y: 50, // D: where on the stage height the push aims (% of the stage height: chest/head of a 58 % tall fighter)
  HEART_MS: 830, // E: one beat = 830 ms = 1.2 Hz, far under 3 Hz
  HEART_FADE_MS: 360, // E: fade in / out of the whole vignette
  HEART_LOW: 0.6, // E: the beat swings the vignette between this and 1 of its opacity (a gentle change)
} as const;
/** How long the B / D class stays on the stage: the callout plus the ease back. */
export const FINISH_FX_TOTAL_MS = FINISH_TOTAL_MS + FINISH_FX.PUSH_BACK_MS;

/** Phases in which the heartbeat vignette may START: the player is choosing, or the moves are shown. */
export const HEART_START_PHASES: readonly Phase[] = Object.freeze(['picking', 'reveal']);

/** The next on/off of the heartbeat vignette. It turns ON only while the player is choosing (picking / reveal) with a fighter at exactly 1 HP; it STAYS on
 *  through the resolve while a fighter is still at 1 HP (a block, a clash); it is off in every other phase and the moment nobody is at 1 HP (the killing
 *  blow takes the HP to 0, so the heartbeat stops). Pure: a function of the phase and HP only, never of a stake, streak or multiplier. */
export function heartbeatNext(prevOn: boolean, phase: Phase, oneHp: boolean): boolean {
  if (HEART_START_PHASES.includes(phase)) return oneHp;
  if (phase === 'resolve') return prevOn && oneHp;
  return false;
}

export type FinishWord = 'HIM' | 'HER';

/** HIM or HER per fighter, decided by the character art and the manifest's own pronoun (and equal to the voice map's female set, pinned in
 *  finishHim.test.ts). Every roster id is listed; an unknown id falls back to HIM (the callout must never throw). */
export const FINISH_WORD: Readonly<Record<string, FinishWord>> = Object.freeze({
  'eclipse-ofuda': 'HER', // manifest "she"; a woman in a straw hat with talismans
  'gargoyle-spear': 'HIM',
  'hollow-pale': 'HIM',
  'ir37-pink-tessen': 'HER', // manifest "she"; slim pink-trimmed fighter with a war fan
  'ir48-hex-paper-lord': 'HIM',
  'ir56-lion-serpent': 'HIM',
  'lady-kurotachi': 'HER', // "Lady", the black-armoured warlord
  'lich-scythe': 'HIM',
  'oni-tetsubo': 'HIM',
  'satoshi-odachi': 'HIM',
  'sora-yari': 'HIM', // masked and androgynous; the manifest says "he" (the voice map agrees)
  'thorn-warden': 'HIM',
});

export function finishWordFor(fighterId: string): FinishWord {
  return Object.prototype.hasOwnProperty.call(FINISH_WORD, fighterId) ? FINISH_WORD[fighterId] : 'HIM';
}

/** The fighter the callout names: the one standing at 1 HP (p2 first when both are, so a 1 v 1 finish names the opponent). */
export function finishTargetSide(p1Hp: number, p2Hp: number): 'p1' | 'p2' {
  if (p2Hp === 1) return 'p2';
  return p1Hp === 1 ? 'p1' : 'p2';
}

/** HIS or HER (the possessive that goes with the callout word), for copy that names the same fighter ("HIS SHIELD", "HER HEALTH BAR"). Unknown id: HIS. */
export function finishPossessive(fighterId: string): 'HIS' | 'HER' {
  return finishWordFor(fighterId) === 'HER' ? 'HER' : 'HIS';
}

export interface FinishSpec {
  word: FinishWord;
  /** The side standing at 1 HP (the one the push-in aims at). */
  side: 'p1' | 'p2';
  /** A fresh key per callout, so the animation restarts. */
  key: number;
}

/** The callout state: set on the same phase edge the voice fires on, cleared FINISH_TOTAL_MS later. */
export function useFinishCallout(phase: Phase, p1Hp: number, p2Hp: number, p1Id: string, p2Id: string): FinishSpec | null {
  const [spec, setSpec] = useState<FinishSpec | null>(null);
  const lastPhase = useRef<Phase | null>(null);
  const called = useRef(false);
  const seq = useRef(0);
  useEffect(() => {
    const from = lastPhase.current;
    lastPhase.current = phase;
    if (!FINISH_ROUND_PHASES.includes(phase)) called.current = false;
    if (callsFinishIt(from, phase, oneHpOf(p1Hp, p2Hp), called.current)) {
      called.current = true;
      seq.current += 1;
      const side = finishTargetSide(p1Hp, p2Hp);
      setSpec({ word: finishWordFor(side === 'p2' ? p2Id : p1Id), side, key: seq.current });
    }
    // the phase edge is the trigger; HP and ids are read as they stand at that edge (the voice does the same)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);
  useEffect(() => {
    if (!spec) return undefined;
    const t = setTimeout(() => setSpec(null), FINISH_TOTAL_MS);
    return () => clearTimeout(t);
  }, [spec]);
  return spec;
}

/** B + D: the spec stays on for FINISH_FX_TOTAL_MS (the callout plus the push-in's ease back). Its own timer is cleared only on a new callout and on
 *  unmount: an effect cleanup keyed on the spec would cancel it the moment the callout itself ends (the stale-timer bug of the last round). */
export function useFinishFx(spec: FinishSpec | null): FinishSpec | null {
  const [fx, setFx] = useState<FinishSpec | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!spec) return;
    if (timer.current) clearTimeout(timer.current);
    setFx(spec);
    timer.current = setTimeout(() => {
      timer.current = null;
      setFx(null);
    }, FINISH_FX_TOTAL_MS);
  }, [spec]);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  return fx;
}

/** The CSS custom properties of B and D for the stage element: the push's aim point (the fighter at 1 HP, `cxPct` = its centre in % of the stage width) and
 *  every duration / amplitude as a module const. Static for a given side, so the effect is identical every time. */
export function finishFxVars(cxPct: number): Record<string, string> {
  return {
    '--fx-x': `${cxPct}%`,
    '--fx-y': `${FINISH_FX.PUSH_ORIGIN_Y}%`,
    '--fx-shake-delay': `${FINISH_MS.SLAM}ms`,
    '--fx-shake-ms': `${FINISH_FX.SHAKE_MS}ms`,
    '--fx-shake-k': `${FINISH_FX.SHAKE_PCT}`,
    '--fx-push-scale': `${FINISH_FX.PUSH_SCALE}`,
    '--fx-push-in-ms': `${FINISH_MS.SLAM + FINISH_MS.HOLD}ms`,
    '--fx-push-out-ms': `${FINISH_MS.OUT + FINISH_FX.PUSH_BACK_MS}ms`,
  };
}

/** E: the heartbeat state for the current phase and HP (see heartbeatNext). The state only changes on a phase or HP change. */
export function useHeartbeat(phase: Phase, p1Hp: number, p2Hp: number): boolean {
  const [on, setOn] = useState(false);
  const oneHp = oneHpOf(p1Hp, p2Hp);
  useEffect(() => {
    setOn((prev) => heartbeatNext(prev, phase, oneHp));
  }, [phase, oneHp]);
  return on;
}

/** E: the dark-red edge. Always mounted (so the fade out is smooth); decorative, pointer-events none, aria-hidden. Sits under the HUD and the pick bar. */
export function HeartbeatVignette({ on }: { on: boolean }): JSX.Element {
  return (
    <div className={`fr-hp1-vig${on ? ' on' : ''}`} aria-hidden="true" style={{ ['--hv-ms' as string]: `${FINISH_FX.HEART_MS}ms`, ['--hv-fade' as string]: `${FINISH_FX.HEART_FADE_MS}ms`, ['--hv-low' as string]: `${FINISH_FX.HEART_LOW}` }}>
      <div className="hv-beat" />
    </div>
  );
}

/** The callout layer: the dark-red edge (not a blackout) for the card's length, and the one line a screen reader hears (the comic card is aria-hidden and carries
 *  the visible headline). Mount it as a sibling of the banners; it never blocks input and shows no text of its own. */
export function FinishCallout({ spec }: { spec: FinishSpec | null }): JSX.Element | null {
  if (!spec) return null;
  return (
    <div className="fr-finish-call" key={spec.key} style={{ ['--fc-total' as string]: `${FINISH_TOTAL_MS}ms` }}>
      <div className="fc-vignette" aria-hidden="true" />
      <div className="fc-sr" role="status" aria-live="polite">
        FINISH {spec.word}!
      </div>
    </div>
  );
}
