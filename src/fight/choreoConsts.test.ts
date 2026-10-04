// Value-pinning for the choreography consts moved out of FightExperience.tsx (AUDIO-SPEC r3 WI-1).
// The literals below are the numbers FE declared at HEAD 5f5f302; a changed constant must fail here
// AND be a deliberate edit of this file, never a silent retune.
import { describe, expect, it } from 'vitest';
import {
  CHO,
  CLAMP_TAIL_MS,
  CLIP_RATE,
  DEFAULT_CONTACT_MS,
  EXERT_LEAD_MS,
  KO_CALL_DELAY_MS,
  PLAN_RESOLVE_HIT_MS,
  PLAN_RESOLVE_KO_MS,
  PLAN_RESOLVE_MS,
  WHOOSH_LEAD_MS,
} from './choreoConsts';

describe('choreoConsts (moved verbatim, values pinned)', () => {
  it('CLIP_RATE and DEFAULT_CONTACT_MS', () => {
    expect(CLIP_RATE).toBe(2.0);
    expect(DEFAULT_CONTACT_MS).toBe(1600);
  });

  it('CHO equals the frozen table, key for key', () => {
    expect(CHO).toEqual({
      LUNGE_MS: 120,
      LUNGE_X: 14,
      STEP_X: 7,
      HITSTOP_MS: 100,
      KO_HITSTOP_MS: 120,
      KNOCKBACK_X: 5,
      HURT_TILT: 9,
      SPARK_MS: 130,
      SHAKE_MS: 220,
      CLASH_FREEZE_MS: 200,
      CLASH_LUNGE_X: 9,
      CLASH_CLIP_FREEZE_MS: 260,
      GRAB_JITTER_DEG: 2,
      GRAB_CYCLES: 3,
      GRAB_CYCLE_MS: 70,
      SLAM_DIP_Y: 2,
      BLOCK_REBOUND_X: 4,
      BLOCK_TINK_MS: 90,
      BLOCK_SHIELD_MS: 600,
      RETURN_MS: 220,
      LUNGE_EASE: 'cubic-bezier(0.5, 0, 0.9, 0.3)',
      SETTLE_EASE: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
      KO_ZOOM_IN_MS: 120,
      KO_ZOOM_HOLD_MS: 800,
      LAUNCH_X: 8,
      LAUNCH_Y: 4,
      LAUNCH_ROT: 14,
      LAUNCH_MS: 260,
      IMPACT_NUDGE_X: 4,
      IMPACT_CHEST_FRAC: 0.62,
      IMPACT_SIZE: 22,
      HITS_HOLD_MS: 600,
      HITS_FADE_MS: 260,
    });
  });

  it('the planner additions: window mirrors, clamp tail and A5 leads', () => {
    expect(PLAN_RESOLVE_MS).toBe(1800);
    expect(PLAN_RESOLVE_HIT_MS).toBe(2000);
    expect(PLAN_RESOLVE_KO_MS).toBe(2400);
    expect(CLAMP_TAIL_MS).toBe(40);
    expect(WHOOSH_LEAD_MS).toBe(60);
    expect(EXERT_LEAD_MS).toBe(250);
    expect(KO_CALL_DELAY_MS).toBe(150);
  });
});
