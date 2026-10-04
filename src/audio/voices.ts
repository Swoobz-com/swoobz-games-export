// Voice admission and stealing (spec §B `voices.ts`). Pure.
//
// Limits: 16 sfx-bus voices in total, 2 per slot (any bus), 1 voice-bus line at a time.
// When a limit is hit the victim is the LOWEST-priority voice, the OLDEST among equals, within the
// constraint's pool. A candidate never steals a voice of HIGHER priority than itself; if the only
// possible victim outranks it, the candidate is refused and nothing is stolen.

import type { Bus } from './cues';

export interface VoiceLimits {
  readonly sfxMax: number;
  readonly perSlot: number;
  readonly voiceLines: number;
}

export const VOICE_LIMITS: VoiceLimits = Object.freeze({ sfxMax: 16, perSlot: 2, voiceLines: 1 });

export interface ActiveVoice {
  readonly id: string;
  readonly priority: number;
  readonly slot: string;
  readonly bus: Bus;
  /** Admission order; lower = older. */
  readonly seq: number;
}

export interface VoiceCandidate {
  readonly priority: number;
  readonly slot: string;
  readonly bus: Bus;
}

export type Admission = { readonly admit: true; readonly steal: readonly string[] } | { readonly admit: false; readonly steal: readonly [] };

function victimOf(pool: readonly ActiveVoice[]): ActiveVoice | null {
  let best: ActiveVoice | null = null;
  for (const v of pool) {
    if (!best || v.priority < best.priority || (v.priority === best.priority && v.seq < best.seq)) best = v;
  }
  return best;
}

export function admitVoice(active: readonly ActiveVoice[], cand: VoiceCandidate, limits: VoiceLimits = VOICE_LIMITS): Admission {
  const stolen = new Set<string>();
  const remaining = (pred: (v: ActiveVoice) => boolean): ActiveVoice[] => active.filter((v) => !stolen.has(v.id) && pred(v));

  const constraints: Array<{ pool: (v: ActiveVoice) => boolean; max: number; applies: boolean }> = [
    { pool: (v) => v.slot === cand.slot, max: limits.perSlot, applies: true },
    { pool: (v) => v.bus === 'sfx', max: limits.sfxMax, applies: cand.bus === 'sfx' },
    { pool: (v) => v.bus === 'voice', max: limits.voiceLines, applies: cand.bus === 'voice' },
  ];

  for (const c of constraints) {
    if (!c.applies) continue;
    // Make room for exactly one more voice in this pool.
    while (remaining(c.pool).length >= c.max) {
      const victim = victimOf(remaining(c.pool));
      if (!victim || victim.priority > cand.priority) return { admit: false, steal: [] };
      stolen.add(victim.id);
    }
  }
  return { admit: true, steal: [...stolen] };
}
