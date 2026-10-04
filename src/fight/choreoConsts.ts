// Choreography constants, moved VERBATIM out of src/ui/FightExperience.tsx (AUDIO-SPEC r3 WI-1, no behaviour
// change). PURE module: no React, no DOM, no provider import - the pure planner (exchangePlan.ts) and the
// presentation both read the same numbers from here, so a timing is defined exactly once.

// State clips play at 2x (a 4s clip -> a 2s beat; MK weight) — contract §5. This is GLOBAL
// rhythm and so lives ONLY as a module const; per-character numbers (cal, contactMs) live
// ONLY in the manifests. Idle keeps its natural rate (it is the 5s loop, not a state beat).
export const CLIP_RATE = 2.0;
// Fallback attack contact if a clip omits contactMs (40% of a 4s clip, in pre-CLIP_RATE time).
export const DEFAULT_CONTACT_MS = 1600;

// --- Choreography timings (module-const; RG-C5). All transform-based, single flashes. ---
export const CHO = {
  LUNGE_MS: 120,
  // Attacker travel raised ~2.3x (was 6 / 3). Fighters stand at 24%/76% stage width, so the
  // advance now eats a real slice of the 52%-wide gap and reads as a committed lunge, not a twitch.
  LUNGE_X: 14, // % stage width toward opponent
  STEP_X: 7,
  HITSTOP_MS: 100,
  KO_HITSTOP_MS: 120,
  // Defender reaction raised modestly (was 3 / 7): a deeper knock + tilt that then springs home on
  // SETTLE_EASE with a slight overshoot instead of a linear snap — recoil with follow-through.
  KNOCKBACK_X: 5,
  HURT_TILT: 9, // deg
  SPARK_MS: 130,
  // Screenshake lengthened (was 150) into a decaying ripple — big first oscillation, small second
  // (the fr-shake keyframe amplitude mirrors this) — so an impact reads as a ground-ripple, not a buzz.
  SHAKE_MS: 220,
  CLASH_FREEZE_MS: 200,
  CLASH_LUNGE_X: 9,
  // CLIP-DRIVEN CLASH hitstop (contract §1): when both fighters ship the shared attack clip a clash
  // freezes BOTH videos at the meeting point. It is the drama beat (both committed the same move and
  // CLANGED), so it holds LONGER than a hit's 100ms HITSTOP_MS and than the clip-less CSS clash's
  // 200ms CLASH_FREEZE_MS — 260ms so the shock ring + spark read before the rebound. Module-const (RG-C5).
  CLASH_CLIP_FREEZE_MS: 260,
  GRAB_JITTER_DEG: 2,
  GRAB_CYCLES: 3,
  GRAB_CYCLE_MS: 70,
  SLAM_DIP_Y: 2,
  BLOCK_REBOUND_X: 4,
  BLOCK_TINK_MS: 90,
  // Full on-screen lifetime of the block parry arc (CSS fr-shield-arc: ~180ms materialize + hold +
  // ~300ms dissipate). The parry now fires at LUNGE_MS and clears at LUNGE_MS + BLOCK_SHIELD_MS, so
  // it plays its whole dissipate instead of being cut at the counter beat (fits inside RESOLVE_HIT_MS).
  BLOCK_SHIELD_MS: 600,
  RETURN_MS: 220,
  // Motion curves (module-const; RG-C5). WINDUP eases INTO an advance (slow anticipation ->
  // snappy arrival); SETTLE springs a return home with ~10% overshoot instead of a linear snap-back.
  LUNGE_EASE: 'cubic-bezier(0.5, 0, 0.9, 0.3)',
  SETTLE_EASE: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
  // KO beat: 120ms hitstop -> ~800ms slow-mo zoom -> snap back.
  KO_ZOOM_IN_MS: 120,
  KO_ZOOM_HOLD_MS: 800,
  // Launched-knockback on a ROUND-ENDING hit (§7.5, MK juggle): the loser flies back with a
  // slight up + rotation, layered on the hit/KO treatment. Module-const; off under reduced motion.
  LAUNCH_X: 8, // % stage width, away from the winner
  LAUNCH_Y: 4, // % stage height, upward
  LAUNCH_ROT: 14, // deg
  LAUNCH_MS: 260,
  // Impact-burst placement (§7): nudge toward the attacker + chest height as a fraction of h.
  IMPACT_NUDGE_X: 4, // % stage width
  IMPACT_CHEST_FRAC: 0.62,
  IMPACT_SIZE: 22, // burst square, % of stage height
  // HITS COUNTER (combo-string, §9): the on-stage "N HITS" tally pops from the 2nd contact on,
  // holds after the last contact, then fades. Timings ONLY — the eased pop curve lives in
  // fight.css. RG-C5: the tally is the CONTACT COUNT, never a stake / win / streak value.
  HITS_HOLD_MS: 600, // linger after the LAST contact before the tally starts fading
  HITS_FADE_MS: 260, // fade-out duration (mirrors the .fr-hits-leaving keyframe in fight.css)
} as const;

// ---------------------------------------------------------------------------------------------
// NEW in WI-1 (additions, not moves). Everything above is byte-for-byte what FightExperience.tsx
// declared before; everything below is what the pure planner needs and FE never named.
// ---------------------------------------------------------------------------------------------

// Mirrors of the provider's resolve windows (fightProvider.ts RESOLVE_MS / RESOLVE_HIT_MS /
// RESOLVE_KO_MS). The provider is deliberately NOT imported from src/fight (the audio layer must
// never reach the money-bearing module), so the planner reads these copies. A test in
// src/ui/exchangePlanGolden.test.ts pins them EQUAL to the provider's exports, so drift fails there.
export const PLAN_RESOLVE_MS = 1800; // clash window
export const PLAN_RESOLVE_HIT_MS = 2000; // normal hit window
export const PLAN_RESOLVE_KO_MS = 2400; // round-ending hit window

// The tail every beat leaves before the window closes (deriveContactTimes's literal `- 40`).
export const CLAMP_TAIL_MS = 40;

// Lead times, real ms (after /CLIP_RATE), AUDIO-SPEC r3 A5. Module consts, never derived.
export const WHOOSH_LEAD_MS = 60;
export const EXERT_LEAD_MS = 250;
export const KO_CALL_DELAY_MS = 150;
