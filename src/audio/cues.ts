// Cue kinds, the frozen EVENT_PROFILE and `cuesForPlan` (spec §B, `cues.ts`). WI-2 landed the kind set and the
// profile table because the scheduler needs them; WI-5 adds `cuesForPlan` (plan -> Cue[]), the A5 cue table.
//
// RG-C5: a cue's gain, bus, priority and duck profile are a function of its KIND only. There is no
// gain or intensity argument anywhere on the scheduling path (`scheduleCue` has none), so no
// caller can make a sound louder because of any game value: the kind alone decides.
// (Wording note: comments here stay neutral so the WI-5 rgc5 (c) vocabulary scan has no hits.)

import type { ExchangePlan, Side } from '../fight/exchangePlan';
import type { FighterSlot, GlobalSlot } from './soundsets';

/** The mixer buses (spec §B bus graph). */
export type Bus = 'music' | 'ambience' | 'sfx' | 'ui' | 'voice';

/**
 * Every schedulable cue kind.
 * - impact family (synced at onset, 120 ms late-play): contact, counter, clash, parry, shieldAbsorb, koSweet
 * - swing: whoosh / grab, synced at its PEAK
 * - exert, charge, release: the special/exert family
 * - voice: the five announcer lines (voice bus)
 * - ui / fanfare: the provider's phase-anchored sounds (ticks, banners, lock-in, the commit chime,
 *   the rising note, victory, flawless). Both use the E-L1 "UI (provider)" disposition row.
 */
export type CueKind =
  | 'contact'
  | 'counter'
  | 'clash'
  | 'parry'
  | 'shieldAbsorb'
  | 'koSweet'
  | 'swing'
  | 'exert'
  | 'charge'
  | 'release'
  | 'voice'
  | 'ui'
  | 'fanfare';

export const CUE_KINDS: readonly CueKind[] = Object.freeze([
  'contact',
  'counter',
  'clash',
  'parry',
  'shieldAbsorb',
  'koSweet',
  'swing',
  'exert',
  'charge',
  'release',
  'voice',
  'ui',
  'fanfare',
] as const);

/** Duck profile names (applied by `duck.ts` in WI-7; listed here so the profile is complete). */
export type DuckProfile = 'clash' | 'ko' | 'banner' | 'line' | 'sting';

export interface EventProfile {
  /** Higher survives voice stealing. A candidate never steals a higher priority. */
  readonly priority: number;
  readonly bus: Bus;
  /** Fixed per kind. Never derived from any game value. */
  readonly gainDb: number;
  readonly duck: DuckProfile | null;
}

function profile(priority: number, bus: Bus, gainDb: number, duck: DuckProfile | null): EventProfile {
  return Object.freeze({ priority, bus, gainDb, duck });
}

export const EVENT_PROFILE: Readonly<Record<CueKind, EventProfile>> = Object.freeze({
  koSweet: profile(90, 'sfx', 0, 'ko'),
  clash: profile(85, 'sfx', 0, 'clash'),
  contact: profile(80, 'sfx', 0, null),
  counter: profile(80, 'sfx', 0, null),
  voice: profile(75, 'voice', 0, 'line'),
  fanfare: profile(70, 'sfx', 0, 'sting'),
  parry: profile(70, 'sfx', 0, null),
  shieldAbsorb: profile(70, 'sfx', 0, null),
  release: profile(60, 'sfx', 0, null),
  charge: profile(50, 'sfx', 0, null),
  swing: profile(50, 'sfx', 0, null),
  exert: profile(40, 'sfx', 0, null),
  ui: profile(30, 'ui', 0, null),
});

// =================================================================================================
// cuesForPlan (WI-5): the A5 cue table as a pure function of ONE ExchangePlan.
//
// A cue names a BEAT (whose time the conductor owns), a KIND (EVENT_PROFILE: level, bus, priority, the E-L1
// disposition row) and an OWNER SIDE + SLOT. It never names a fighter: identity is bound in the glue by
// bindSoundset (soundsets.ts). The plan carries no amount of any kind (exchangeFacts.ts), so neither can a cue.
//
// The table (all slots per A5; the kind in brackets):
//   clipHit strike / throw   exert: att exert [exert]; swing: att strikeWhoosh / throwGrab [swing];
//                            contact i: att strikeImpact / throwSlam [contact] + def hurtMaterial [contact]
//                            + def hurtVocal at i = 0 [exert]
//   clipHit special          start: att specialCharge [charge]; exert; swing: att specialRelease [swing];
//                            contact i: att specialContact [contact] + def hurtMaterial [contact]
//   clipHit block-counter    exert: winner exert; parry: winner parry [parry];
//                            contact i: winner counterImpact [counter] + loser hurtMaterial + hurtVocal (i = 0)
//   any KO, final contact    + global koSweet [koSweet]; def koVocal [exert] REPLACES hurtVocal; koCall beat:
//                            global voiceKo [voice] (the KO line, silent `no-asset` until WI-12 delivers it)
//   shield absorb            the attacker's pre-contact layers only (exert, whoosh / grab, or the block's parry)
//                            + global shieldAbsorb [shieldAbsorb] at EVERY contact; no hurt, vocal, KO or koCall
//   bulk / guard             identical to no absorb (the planner collapses both to 'none'; cues.test pins it)
//   clipClash / cssClash     swing per side: strikeWhoosh, or throwGrab on a throw clash [swing];
//                            clash: p1 clash + p2 clash + global clashSweet [clash]
//   css strike/throw/block   the same slots; no exert (A5); cssBlock's swing is the STRIKER's (the loser's) whoosh
//   reduced                  the plan has no swing or exert beat, so: contact, parry, clash, KO layers and koCall
//
// Ruling (this WI): the special's RELEASE is a swing-family cue (kind 'swing'), not kind 'release'. E-L1 gives the
// release exactly the swing row (peak sync, 60 ms, peak <= contact_0 - 10 ms), §B feeds the swing tap from swing
// cues, and G2's swing liveness (>= 1 measured swing with c0r < 150 ms) can only be met by the ir37 special, whose
// swing beat IS the release. Kind 'release' stays in CUE_KINDS (and its profile) unused, reserved for a sample
// whose release differs from a whoosh.
// =================================================================================================

interface CueBase {
  /** Unique within the plan: `<beatId>/<owner|global>/<slot>`. Dispatch-once is per (exchange scope, id). */
  readonly id: string;
  readonly beatId: string;
  readonly kind: CueKind;
  /**
   * True for the layers that must land BEFORE contact 0 (start / exert / swing / parry beats): the scheduler
   * applies the E-L1 peak-before-contact and onset-before-contact rules to them, and only to them.
   */
  readonly beforeContact0: boolean;
  /** The special take's registered clip url (D8: special sounds are keyed by url, not position); null otherwise. */
  readonly specialUrl: string | null;
}
export interface FighterCue extends CueBase {
  readonly owner: Side;
  readonly slot: FighterSlot;
}
export interface GlobalCue extends CueBase {
  readonly owner: null;
  readonly slot: GlobalSlot;
}
export type Cue = FighterCue | GlobalCue;

/** The beat every pre-contact rule is measured against: contact 0 on a hit path, the clash beat on a clash path. */
export function contact0BeatId(plan: ExchangePlan): string | null {
  const b = plan.beats.find((x) => (x.kind === 'contact' && x.index === 0) || x.kind === 'clash');
  return b ? b.id : null;
}

const PRE_CONTACT_BEATS: ReadonlySet<string> = new Set(['start', 'exert', 'swing', 'parry']);

/**
 * QUICK WHOOSH (WI-5b fix round, measured). A swing beat that lies less than this after its anchor gets the quickWhoosh slot (an
 * 8 ms pre-peak flick) instead of the 40 ms whoosh. Derivation: the anchor resolves at the first playing frame, ~10-25 ms after
 * clip time 0 (anchor latency median 11, p95 28, WI-4 visual run), and the device plays ~46-52 ms after scheduling (WI-3 ruling
 * (d)); a 40 ms pre-peak therefore needs the swing beat >= ~25 + 50 + 40 = 115 ms after the anchor to be placeable on time.
 * Below 120 ms the long whoosh peaked late (ir37 special, c0r 125, swing at +65: measured +47 ms); the quick flick needs only
 * ~25 + 50 + 8 = 83 ms. Every registered take but ir37 `special` #0 has its swing beat later than this (cues.test pins the set),
 * and the CSS lunges (swing at +0) use it too. The choice reads only the plan's own timing, never an amount.
 */
export const QUICK_WHOOSH_BELOW_MS = 120;

/** The A5 cue list of one plan, in beat order. Pure and deterministic; every cue is frozen. */
export function cuesForPlan(plan: ExchangePlan): readonly Cue[] {
  const out: Cue[] = [];
  const special = plan.attackerState === 'special';
  const specialUrl = special ? plan.specialUrl : null;
  const fighter = (beatId: string, beatKind: string, kind: CueKind, owner: Side, slot: FighterSlot): void => {
    out.push(
      Object.freeze({
        id: `${beatId}/${owner}/${slot}`,
        beatId,
        kind,
        owner,
        slot,
        beforeContact0: PRE_CONTACT_BEATS.has(beatKind),
        specialUrl: slot.startsWith('special') ? specialUrl : null,
      }),
    );
  };
  const global = (beatId: string, beatKind: string, kind: CueKind, slot: GlobalSlot): void => {
    out.push(Object.freeze({ id: `${beatId}/global/${slot}`, beatId, kind, owner: null, slot, beforeContact0: PRE_CONTACT_BEATS.has(beatKind), specialUrl: null }));
  };

  // ---- clash paths (no attacker): clipClash, cssClash, and a reduced clash ----
  if (plan.attacker === null || plan.defender === null) {
    const whoosh: FighterSlot = plan.clashState === 'attack_throw' ? 'throwGrab' : 'strikeWhoosh';
    for (const b of plan.beats) {
      if (b.kind === 'swing') fighter(b.id, b.kind, 'swing', b.id === 'swing-p2' ? 'p2' : 'p1', b.nominalMs < QUICK_WHOOSH_BELOW_MS ? 'quickWhoosh' : whoosh);
      else if (b.kind === 'clash') {
        fighter(b.id, b.kind, 'clash', 'p1', 'clash');
        fighter(b.id, b.kind, 'clash', 'p2', 'clash');
        global(b.id, b.kind, 'clash', 'clashSweet');
      }
    }
    return Object.freeze(out);
  }

  // ---- hit paths: clipHit, cssStrike / cssThrow / cssBlock, a reduced hit ----
  const att = plan.attacker;
  const def = plan.defender;
  const shield = plan.absorb === 'shield';
  const move = plan.move;
  const impact: FighterSlot = special ? 'specialContact' : move === 'throw' ? 'throwSlam' : move === 'block' ? 'counterImpact' : 'strikeImpact';
  for (const b of plan.beats) {
    switch (b.kind) {
      case 'start':
        fighter(b.id, b.kind, 'charge', att, 'specialCharge');
        break;
      case 'exert':
        fighter(b.id, b.kind, 'exert', att, 'exert');
        break;
      case 'swing': {
        const quick = b.nominalMs < QUICK_WHOOSH_BELOW_MS;
        if (special) fighter(b.id, b.kind, 'swing', att, quick ? 'quickWhoosh' : 'specialRelease');
        // A CSS block-counter: the swing is the striker's, i.e. the side that LOST the exchange (A5 "striker swing").
        else if (move === 'block') fighter(b.id, b.kind, 'swing', def, quick ? 'quickWhoosh' : 'strikeWhoosh');
        else fighter(b.id, b.kind, 'swing', att, quick ? 'quickWhoosh' : move === 'throw' ? 'throwGrab' : 'strikeWhoosh');
        break;
      }
      case 'parry':
        fighter(b.id, b.kind, 'parry', att, 'parry');
        break;
      case 'contact':
        if (shield) {
          // A shield soak is a deflection, never a hit: the frost tink at every blow, nothing on the defender.
          global(b.id, b.kind, 'shieldAbsorb', 'shieldAbsorb');
          break;
        }
        fighter(b.id, b.kind, impact === 'counterImpact' ? 'counter' : 'contact', att, impact);
        fighter(b.id, b.kind, 'contact', def, 'hurtMaterial');
        if (b.heavy) {
          global(b.id, b.kind, 'koSweet', 'koSweet');
          fighter(b.id, b.kind, 'exert', def, 'koVocal');
        } else if (b.index === 0 && !special) {
          fighter(b.id, b.kind, 'exert', def, 'hurtVocal');
        }
        break;
      case 'koCall':
        global(b.id, b.kind, 'voice', 'voiceKo');
        break;
      default:
        break;
    }
  }
  return Object.freeze(out);
}
