// ExchangePlan: the PURE planner that turns "what happened in this exchange" into "which beats occur,
// and when, relative to their anchor" (AUDIO-SPEC r3 A1/A2/A5). No React, no DOM, no clock, no
// provider, no RNG: the take picks are INJECTED, so the same facts + picks always give the same plan.
//
// WI-1 status: NOT wired into the presentation. In nominal mode (the default) the contact times this
// module resolves are exactly the times FightExperience.tsx schedules today; the golden test in
// src/ui/exchangePlanGolden.test.ts proves that for every registered take of every fighter and every
// CSS path. The `accumulateHitstop` option (the A2 `i*H` drift fix) defaults OFF for that reason.
import { ATTACK_STATE } from '../characters';
import { clipVariants } from '../characters/types';
import type { FighterClip, FighterDef, FighterState } from '../characters/types';
import type { Move } from '../engine/fightEngine';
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
import type { ExchangeFacts } from './exchangeFacts';

export type Side = 'p1' | 'p2';
export type PlanPath = 'clipHit' | 'clipClash' | 'cssStrike' | 'cssThrow' | 'cssBlock' | 'cssClash' | 'reduced';
export type BeatKind = 'start' | 'exert' | 'swing' | 'parry' | 'contact' | 'clash' | 'koCall';

export interface Beat {
  readonly id: string;
  readonly kind: BeatKind;
  /** Whose clock the beat is anchored to: an attacker video side, or the stage (CSS paths, koCall). */
  readonly clock: Side | 'stage';
  /** The beat's frame in CLIP time (pre-CLIP_RATE), or null for beats that are not clip frames. */
  readonly clipMs: number | null;
  /** Real ms after the path anchor, UNCLAMPED. Includes `i*H` only when the plan was built with it. */
  readonly nominalMs: number;
  readonly index: number;
  readonly final: boolean;
  readonly heavy: boolean;
  readonly clamped?: boolean;
}

/** The take (variant) index each side plays, drawn by the caller with the same pickVariant as today. */
export interface TakePicks {
  readonly p1: number;
  readonly p2: number;
}

export interface PlanOptions {
  /** A2's `i*H` term: shift contact i by i hitstops. OFF by default = today's schedule. */
  readonly accumulateHitstop?: boolean;
}

export interface ExchangePlan {
  readonly path: PlanPath;
  readonly hitstopMs: number;
  readonly windowMs: number;
  /** The hit's winner (the move's owner on every path, including a CSS block). Null on a clash. */
  readonly attacker: Side | null;
  readonly defender: Side | null;
  readonly move: Move | null;
  readonly roundEnding: boolean;
  readonly absorb: 'none' | 'shield';
  readonly attackerState: FighterState | null;
  readonly attackerTake: number;
  readonly defenderState: FighterState;
  readonly defenderTake: number;
  readonly specialUrl: string | null;
  readonly beats: readonly Beat[];
  // --- additions to the A1 shape (needed to resolve beats from the plan alone) ---
  readonly accumulateHitstop: boolean;
  /** The shared attack state of a clip clash (both sides play it); null otherwise. */
  readonly clashState: FighterState | null;
  readonly clashTakes: Readonly<Record<Side, number>> | null;
  /** Real-ms first contact of each side's played clip; null where no clip plays. */
  readonly firstContactMs: Readonly<Record<Side, number | null>>;
}

export interface ResolveInput {
  /** Absolute time clip time 0 was (or would have been) shown. One number, or one per side. */
  readonly anchorMs?: number | Readonly<Record<Side, number>>;
  /** Absolute time the resolve phase started. Default 0. */
  readonly resolveStartMs?: number;
}

export interface ResolvedBeat extends Beat {
  readonly absMs: number;
  readonly clamped: boolean;
}

const other = (s: Side): Side => (s === 'p1' ? 'p2' : 'p1');

/** The raw contact list of a clip, in CLIP ms: `contacts` supersedes `contactMs`; neither = DEFAULT. */
function clipContactsMs(clip: { contacts?: number[]; contactMs?: number }): number[] {
  return clip.contacts ?? (clip.contactMs != null ? [clip.contactMs] : [DEFAULT_CONTACT_MS]);
}

/**
 * THE COMBO-STRING LAW (contract §9): derive an attack clip's contact times for the choreography
 * beat. An attack clip is a 1-3 contact STRING: `contacts` (ascending, CLIP-time ms) SUPERSEDES the
 * single-contact `contactMs`; a clip with neither falls back to DEFAULT_CONTACT_MS. Each contact is
 * scaled from CLIP time into beat time (/CLIP_RATE) and clamped into the resolve window with the SAME
 * guard as the pre-combo single-contact form — the latest a blow may land is `resolveWindow - hitstop
 * - 40ms`, so the LAST contact always leaves room for its hitstop and the whole string lands inside
 * 'resolve'. A single-contact clip => a list of one => byte-identical to the pre-combo beat. PURE (no
 * React, no DOM) so the derivation is unit-testable in isolation.
 *
 * Moved out of FightExperience.tsx in WI-1 with identical semantics (the raw-list line is now the shared
 * `clipContactsMs` helper); FE re-exports it.
 */
export function deriveContactTimes(
  clip: { contacts?: number[]; contactMs?: number },
  resolveWindow: number,
  hitstopMs: number,
): number[] {
  const raw = clipContactsMs(clip);
  const latest = Math.max(0, resolveWindow - hitstopMs - 40);
  return raw.map((c) => Math.min(c / CLIP_RATE, latest));
}

/** One clash side's first contact in real ms, read exactly like the clash effect's `firstContact`. */
function firstContactRealMs(clip: FighterClip): number {
  const raw = clip.contacts?.[0] ?? clip.contactMs ?? DEFAULT_CONTACT_MS;
  return raw / CLIP_RATE;
}

function takeOf(def: FighterDef, state: FighterState, index: number): FighterClip {
  const takes = clipVariants(def, state);
  if (!Number.isInteger(index) || index < 0 || index >= takes.length) {
    throw new RangeError(`take ${index} is out of range for ${def.id}/${state} (${takes.length} takes)`);
  }
  return takes[index];
}

function beat(
  id: string,
  kind: BeatKind,
  clock: Side | 'stage',
  clipMs: number | null,
  nominalMs: number,
  index: number,
  final: boolean,
  heavy: boolean,
): Beat {
  return { id, kind, clock, clipMs, nominalMs, index, final, heavy };
}

const NO_FIRST_CONTACT: Readonly<Record<Side, number | null>> = { p1: null, p2: null };

/** The CSS-family beats for a winning move, anchored at the first animation frame after dispatch.
 *  `withSwing` is false on the reduced path (it keeps contact / parry / clash and drops the swing). */
function cssFamilyBeats(move: Move, roundEnding: boolean, hitstopMs: number, withSwing: boolean): Beat[] {
  const beats: Beat[] = [];
  let contactAt: number;
  if (move === 'strike') {
    if (withSwing) beats.push(beat('swing', 'swing', 'stage', null, 0, 0, true, false));
    contactAt = CHO.LUNGE_MS;
  } else if (move === 'throw') {
    if (withSwing) beats.push(beat('swing', 'swing', 'stage', null, CHO.LUNGE_MS, 0, true, false));
    contactAt = CHO.LUNGE_MS + CHO.GRAB_CYCLES * CHO.GRAB_CYCLE_MS;
  } else {
    if (withSwing) beats.push(beat('swing', 'swing', 'stage', null, 0, 0, true, false));
    beats.push(beat('parry', 'parry', 'stage', null, CHO.LUNGE_MS, 0, true, false));
    contactAt = CHO.LUNGE_MS + CHO.BLOCK_TINK_MS;
  }
  beats.push(beat('contact-0', 'contact', 'stage', null, contactAt, 0, true, roundEnding));
  if (roundEnding) {
    beats.push(beat('koCall', 'koCall', 'stage', null, contactAt + hitstopMs + KO_CALL_DELAY_MS, 0, true, true));
  }
  return beats;
}

function planClash(facts: ExchangeFacts, picks: TakePicks): ExchangePlan {
  const { p1Def, p2Def, clashMove } = facts;
  const clashAtk: FighterState | null = clashMove ? ATTACK_STATE[clashMove] : null;
  const base = {
    attacker: null,
    defender: null,
    move: null,
    roundEnding: false,
    absorb: 'none' as const,
    attackerState: null,
    attackerTake: 0,
    defenderState: 'idle' as const,
    defenderTake: 0,
    specialUrl: null,
    windowMs: PLAN_RESOLVE_MS,
  };

  const cssBeats = (withSwing: boolean): Beat[] => {
    const beats: Beat[] = [];
    if (withSwing) {
      beats.push(beat('swing-p1', 'swing', 'stage', null, 0, 0, false, false));
      beats.push(beat('swing-p2', 'swing', 'stage', null, 0, 1, true, false));
    }
    beats.push(beat('clash', 'clash', 'stage', null, CHO.LUNGE_MS, 0, true, false));
    return beats;
  };

  if (facts.reduced) {
    return {
      ...base,
      path: 'reduced',
      hitstopMs: CHO.CLASH_FREEZE_MS,
      beats: cssBeats(false),
      accumulateHitstop: false,
      clashState: null,
      clashTakes: null,
      firstContactMs: NO_FIRST_CONTACT,
    };
  }

  const clashUseClips =
    clashAtk != null && clipVariants(p1Def, clashAtk).length > 0 && clipVariants(p2Def, clashAtk).length > 0;
  if (!clashUseClips || clashAtk == null) {
    return {
      ...base,
      path: 'cssClash',
      hitstopMs: CHO.CLASH_FREEZE_MS,
      beats: cssBeats(true),
      accumulateHitstop: false,
      clashState: null,
      clashTakes: null,
      firstContactMs: NO_FIRST_CONTACT,
    };
  }

  const c1 = firstContactRealMs(takeOf(p1Def, clashAtk, picks.p1));
  const c2 = firstContactRealMs(takeOf(p2Def, clashAtk, picks.p2));
  return {
    ...base,
    path: 'clipClash',
    hitstopMs: CHO.CLASH_CLIP_FREEZE_MS,
    beats: [
      beat('swing-p1', 'swing', 'p1', null, Math.max(0, c1 - WHOOSH_LEAD_MS), 0, false, false),
      beat('swing-p2', 'swing', 'p2', null, Math.max(0, c2 - WHOOSH_LEAD_MS), 1, true, false),
      beat('clash', 'clash', 'stage', null, Math.max(c1, c2), 0, true, false),
    ],
    accumulateHitstop: false,
    clashState: clashAtk,
    clashTakes: { p1: picks.p1, p2: picks.p2 },
    firstContactMs: { p1: c1, p2: c2 },
  };
}

/**
 * Plan one resolved exchange. Pure and deterministic. Throws (fail-closed) on a shield soak that
 * ends a round (no damage happened, so it cannot) and on a take pick that does not exist.
 *
 * Bulk and guard collapse to `none`: they draw the SAME beats as an unsoaked hit, which is the whole
 * point of their presentation (a normal hit draining a longer bar).
 */
export function planExchange(facts: ExchangeFacts, picks: TakePicks, options: PlanOptions = {}): ExchangePlan {
  const accumulate = options.accumulateHitstop === true;
  const absorb: 'none' | 'shield' = facts.absorb === 'shield' ? 'shield' : 'none';
  if (absorb === 'shield' && facts.roundEnding) {
    throw new Error('a shield-absorbed exchange cannot end a round');
  }
  if (facts.outcome.kind === 'clash') return planClash(facts, picks);

  const attacker = facts.outcome.winner;
  const defender = other(attacker);
  const move = facts.outcome.move;
  const roundEnding = facts.roundEnding;
  const defOf = (s: Side): FighterDef => (s === 'p1' ? facts.p1Def : facts.p2Def);
  const hitstopMs = roundEnding ? CHO.KO_HITSTOP_MS : CHO.HITSTOP_MS;
  const windowMs = roundEnding ? PLAN_RESOLVE_KO_MS : PLAN_RESOLVE_HIT_MS;
  const common = { attacker, defender, move, roundEnding, absorb, hitstopMs, windowMs };

  if (facts.reduced) {
    return {
      ...common,
      path: 'reduced',
      attackerState: null,
      attackerTake: 0,
      defenderState: 'idle',
      defenderTake: 0,
      specialUrl: null,
      beats: cssFamilyBeats(move, roundEnding, hitstopMs, false),
      accumulateHitstop: false,
      clashState: null,
      clashTakes: null,
      firstContactMs: NO_FIRST_CONTACT,
    };
  }

  // The fallback ladder, exactly as the effect decides it (contract §4): the attacker must ship the
  // NORMAL attack state for the move (even when a special will replace it) AND the defender a `hit`.
  const atkState = ATTACK_STATE[move];
  const attackerHasClip = clipVariants(defOf(attacker), atkState).length > 0;
  const defenderHasHit = clipVariants(defOf(defender), 'hit').length > 0;
  if (!(attackerHasClip && defenderHasHit)) {
    return {
      ...common,
      path: move === 'strike' ? 'cssStrike' : move === 'throw' ? 'cssThrow' : 'cssBlock',
      attackerState: null,
      attackerTake: 0,
      defenderState: 'idle',
      defenderTake: 0,
      specialUrl: null,
      beats: cssFamilyBeats(move, roundEnding, hitstopMs, true),
      accumulateHitstop: false,
      clashState: null,
      clashTakes: null,
      firstContactMs: NO_FIRST_CONTACT,
    };
  }

  // Clip path. THE SPECIAL LAW: a round-ending win by a fighter that ships `special` plays it.
  const winnerHasSpecial = roundEnding && clipVariants(defOf(attacker), 'special').length > 0;
  const attackerState: FighterState = winnerHasSpecial ? 'special' : atkState;
  const attackerTake = picks[attacker];
  const clip = takeOf(defOf(attacker), attackerState, attackerTake);
  const loserHasKo = clipVariants(defOf(defender), 'ko').length > 0;
  const defenderState: FighterState = absorb === 'shield' ? 'idle' : roundEnding && loserHasKo ? 'ko' : 'hit';
  const defenderTake = absorb === 'shield' ? 0 : picks[defender];
  if (absorb !== 'shield') takeOf(defOf(defender), defenderState, defenderTake);

  const contacts = clipContactsMs(clip);
  if (contacts.length === 0) throw new RangeError(`${defOf(attacker).id}/${attackerState} take has no contacts`);
  const c0r = contacts[0] / CLIP_RATE;
  const lastIdx = contacts.length - 1;
  const beats: Beat[] = [];
  if (attackerState === 'special') beats.push(beat('start', 'start', attacker, 0, 0, 0, false, false));
  beats.push(beat('exert', 'exert', attacker, null, Math.max(0, c0r - EXERT_LEAD_MS), 0, false, false));
  if (attackerState !== 'special' && move === 'block') {
    beats.push(beat('parry', 'parry', attacker, null, Math.max(0, c0r - CHO.BLOCK_TINK_MS), 0, false, false));
  } else {
    beats.push(beat('swing', 'swing', attacker, null, Math.max(0, c0r - WHOOSH_LEAD_MS), 0, false, false));
  }
  contacts.forEach((c, i) => {
    const nominal = accumulate ? c / CLIP_RATE + i * hitstopMs : c / CLIP_RATE;
    const isFinal = i === lastIdx;
    beats.push(beat(`contact-${i}`, 'contact', attacker, c, nominal, i, isFinal, isFinal && roundEnding));
  });
  if (roundEnding) {
    const finalNominal = beats[beats.length - 1].nominalMs;
    beats.push(beat('koCall', 'koCall', 'stage', null, finalNominal + hitstopMs + KO_CALL_DELAY_MS, 0, true, true));
  }

  return {
    ...common,
    path: 'clipHit',
    attackerState,
    attackerTake,
    defenderState,
    defenderTake,
    specialUrl: attackerState === 'special' ? clip.url : null,
    beats,
    accumulateHitstop: accumulate,
    clashState: null,
    clashTakes: null,
    firstContactMs: { p1: attacker === 'p1' ? c0r : null, p2: attacker === 'p2' ? c0r : null },
  };
}

/**
 * Turn a plan's nominal offsets into absolute times (A2/A5). `anchorMs` is when clip time 0 was shown
 * (default 0 = the nominal timeline), `resolveStartMs` is when the resolve window opened (default 0).
 *
 * Clip paths clamp every contact to `resolveStart + (W - H - 40)` (the same guard deriveContactTimes
 * applies, now on absolute time) and mark the beats it moved `clamped`; the swing / exert / parry /
 * start / koCall beats are derived from the CLAMPED first and final contact. A clip clash meets at
 * `min(max_k(anchor_k + c0r_k), resolveStart + (W - H - RETURN - 40))`. CSS and reduced beats are
 * fixed offsets from the anchor and are never clamped. With anchor 0 and the flag off, every contact
 * and clash time here equals the time the effect schedules today.
 */
export function resolveBeatTimes(plan: ExchangePlan, input: ResolveInput = {}): ResolvedBeat[] {
  const resolveStart = input.resolveStartMs ?? 0;
  const anchorOf = (s: Side): number => {
    const a = input.anchorMs ?? 0;
    return typeof a === 'number' ? a : a[s];
  };
  const H = plan.hitstopMs;

  if (plan.path === 'clipHit' && plan.attacker != null) {
    const A = anchorOf(plan.attacker);
    const latest = resolveStart + Math.max(0, plan.windowMs - H - CLAMP_TAIL_MS);
    const contacts = plan.beats.filter((b) => b.kind === 'contact');
    const absContacts = contacts.map((b) => {
      const raw = A + b.nominalMs;
      return { abs: Math.min(raw, latest), clamped: raw > latest };
    });
    const abs0 = absContacts[0].abs;
    const absFinal = absContacts[absContacts.length - 1].abs;
    return plan.beats.map((b): ResolvedBeat => {
      switch (b.kind) {
        case 'contact':
          return { ...b, absMs: absContacts[b.index].abs, clamped: absContacts[b.index].clamped };
        case 'start':
          return { ...b, absMs: A, clamped: false };
        case 'exert':
          return { ...b, absMs: Math.max(A, abs0 - EXERT_LEAD_MS), clamped: false };
        case 'swing':
          return { ...b, absMs: Math.max(A, abs0 - WHOOSH_LEAD_MS), clamped: false };
        case 'parry':
          return { ...b, absMs: Math.max(A, abs0 - CHO.BLOCK_TINK_MS), clamped: false };
        case 'koCall':
          return { ...b, absMs: absFinal + H + KO_CALL_DELAY_MS, clamped: false };
        default:
          return { ...b, absMs: A + b.nominalMs, clamped: false };
      }
    });
  }

  if (plan.path === 'clipClash') {
    const a1 = anchorOf('p1');
    const a2 = anchorOf('p2');
    const c1 = plan.firstContactMs.p1 ?? 0;
    const c2 = plan.firstContactMs.p2 ?? 0;
    const latest = resolveStart + Math.max(0, plan.windowMs - H - CHO.RETURN_MS - CLAMP_TAIL_MS);
    const meet = Math.max(a1 + c1, a2 + c2);
    const clashAbs = Math.min(meet, latest);
    return plan.beats.map((b): ResolvedBeat => {
      if (b.kind === 'clash') return { ...b, absMs: clashAbs, clamped: meet > latest };
      const side: Side = b.clock === 'p2' ? 'p2' : 'p1';
      const A = side === 'p1' ? a1 : a2;
      const c = side === 'p1' ? c1 : c2;
      return { ...b, absMs: Math.max(A, Math.min(A + c, clashAbs) - WHOOSH_LEAD_MS), clamped: false };
    });
  }

  // cssStrike / cssThrow / cssBlock / cssClash / reduced: anchored at the first frame after dispatch.
  const A = anchorOf(plan.attacker ?? 'p1');
  return plan.beats.map((b): ResolvedBeat => ({ ...b, absMs: A + b.nominalMs, clamped: false }));
}
