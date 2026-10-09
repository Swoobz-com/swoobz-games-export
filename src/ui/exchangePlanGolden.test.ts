// GOLDEN test (AUDIO-SPEC r3 WI-1, re-pinned in WI-4).
//
// PART 1 (unchanged since WI-1): with the i*H flag OFF, the pure planner's contact times equal the schedule
// FightExperience.tsx's choreography effect built BEFORE WI-4, for every registered take of all 12 fighters
// and every CSS path. That schedule is restated below as an ORACLE with literal numbers and NO import of
// choreoConsts or exchangePlan (so it cannot be satisfied by the code under test). It mirrors these
// FightExperience.tsx lines at HEAD 5f5f302 (pre-WI-1 line numbers):
//   hit, clip path : 1929-1933 (atkState / attackerHasClip / defenderHasHit / useClipChoreo)
//                    1944-1945 (winnerHasSpecial, attackerState)   1963 (the clip of the picked take)
//                    1964 (hitstopMs)   1970-1971 (resolveWindow, contactList = deriveContactTimes)
//                    131-139 (deriveContactTimes body: /CLIP_RATE, clamp at window - hitstop - 40)
//                    2023-2025 (each contact fires at contactAt; hitstop clears at contactAt + hitstopMs)
//   hit, CSS strike: 2058 (contact at CHO.LUNGE_MS)
//   hit, CSS throw : 2087 (slamAt = LUNGE_MS + GRAB_CYCLES * GRAB_CYCLE_MS)
//   hit, CSS block : 2117 (parry at LUNGE_MS), 2118 (counterAt = LUNGE_MS + BLOCK_TINK_MS)
//   clash, clip    : 1831-1832 (both sides ship the attack state), 1846-1852 (firstContact, latestT, clashT)
//   clash, CSS     : 1899 (clash at CHO.LUNGE_MS)
//   reduced        : 1801 (the branch schedules nothing; since WI-5 it starts the conductor for AUDIO only, no visual beat)
//   windows        : fightProvider.ts resolveDelay (KO 2400 / hit 2000 / clash 1800)
// The planner's flag-OFF default is therefore still the pre-WI-4 timeline, and the flag-ON plan differs
// from it ONLY by the i*H term on multi-contact strings (the positive control).
//
// PART 2 (WI-4): the effect no longer implements that oracle. It plans with the flag ON and fires every
// visual beat from the ExchangeConductor; the LINE PINS below fix that wiring (see their header for how
// a pin is counted and for the one documented limit).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FIGHTERS } from '../characters';
import { clipVariants } from '../characters/types';
import type { FighterClip, FighterDef, FighterState } from '../characters/types';
import { createMatch } from '../engine/fightEngine';
import type { ExchangeOutcome, MatchState, Move } from '../engine/fightEngine';
import { CHO, PLAN_RESOLVE_HIT_MS, PLAN_RESOLVE_KO_MS, PLAN_RESOLVE_MS } from '../fight/choreoConsts';
import { exchangeFactsFrom } from '../fight/exchangeFacts';
import { deriveContactTimes as plannerDerive, planExchange, resolveBeatTimes } from '../fight/exchangePlan';
import type { Side } from '../fight/exchangePlan';
import { ExchangeConductor } from '../fight/exchangeConductor';
import { RESOLVE_HIT_MS, RESOLVE_KO_MS, RESOLVE_MS } from '../provider/fightProvider';
import { deriveContactTimes as feDerive } from './FightExperience';

// ------------------------------------------------------------------------------------------------
// THE ORACLE: today's schedule, literal numbers only.
// ------------------------------------------------------------------------------------------------
const T = {
  CLIP_RATE: 2.0,
  DEFAULT_CONTACT_MS: 1600,
  HITSTOP: 100,
  KO_HITSTOP: 120,
  WINDOW_HIT: 2000,
  WINDOW_KO: 2400,
  WINDOW_CLASH: 1800,
  CLASH_CLIP_FREEZE: 260,
  RETURN: 220,
  LUNGE: 120,
  GRAB_CYCLES: 3,
  GRAB_CYCLE: 70,
  BLOCK_TINK: 90,
} as const;

const ATTACK: Record<Move, FighterState> = { strike: 'attack_strike', throw: 'attack_throw', block: 'attack_block' };
const LOSE: Record<Move, Move> = { strike: 'throw', throw: 'block', block: 'strike' };
const MOVES: readonly Move[] = ['strike', 'throw', 'block'];

// FE:131-139, literal.
function todayDerive(clip: { contacts?: number[]; contactMs?: number }, window: number, hitstop: number): number[] {
  const raw = clip.contacts ?? (clip.contactMs != null ? [clip.contactMs] : [T.DEFAULT_CONTACT_MS]);
  const latest = Math.max(0, window - hitstop - 40);
  return raw.map((c) => Math.min(c / T.CLIP_RATE, latest));
}

interface TodayHit {
  path: string;
  contacts: number[];
  parry: number | null;
  hitstop: number;
  window: number;
  attackerState: FighterState | null;
  takes: number; // how many takes of the played state the effect could draw from
  clip: FighterClip | null; // the take the effect plays (clip path only)
  clamped: boolean; // did the window clamp move any contact (clip path only)
}

// FE:1929-1971 (clip) and 2040-2118 (CSS), literal.
function todayHit(w: FighterDef, l: FighterDef, move: Move, roundEnding: boolean, pick: number): TodayHit {
  const hitstop = roundEnding ? T.KO_HITSTOP : T.HITSTOP;
  const window = roundEnding ? T.WINDOW_KO : T.WINDOW_HIT;
  const atkState = ATTACK[move];
  const attackerHasClip = clipVariants(w, atkState).length > 0;
  const defenderHasHit = clipVariants(l, 'hit').length > 0;
  if (attackerHasClip && defenderHasHit) {
    const winnerHasSpecial = roundEnding && clipVariants(w, 'special').length > 0;
    const attackerState: FighterState = winnerHasSpecial ? 'special' : atkState;
    const takes = clipVariants(w, attackerState);
    const clip = takes[pick];
    const latest = Math.max(0, window - hitstop - 40);
    const rawReal = (clip.contacts ?? (clip.contactMs != null ? [clip.contactMs] : [T.DEFAULT_CONTACT_MS])).map((c) => c / T.CLIP_RATE);
    return {
      path: 'clipHit',
      clip,
      clamped: rawReal.some((c) => c > latest),
      contacts: todayDerive(clip, window, hitstop),
      parry: null,
      hitstop,
      window,
      attackerState,
      takes: takes.length,
    };
  }
  const base = { hitstop, window, attackerState: null, takes: 1, clip: null, clamped: false };
  if (move === 'strike') return { ...base, path: 'cssStrike', contacts: [T.LUNGE], parry: null };
  if (move === 'throw') {
    return { ...base, path: 'cssThrow', contacts: [T.LUNGE + T.GRAB_CYCLES * T.GRAB_CYCLE], parry: null };
  }
  return { ...base, path: 'cssBlock', contacts: [T.LUNGE + T.BLOCK_TINK], parry: T.LUNGE };
}

// FE:1831-1852 and 1899, literal.
function todayClash(p1: FighterDef, p2: FighterDef, move: Move, v1: number, v2: number) {
  const atk = ATTACK[move];
  const useClips = clipVariants(p1, atk).length > 0 && clipVariants(p2, atk).length > 0;
  if (!useClips) return { path: 'cssClash', clash: T.LUNGE, takes: [1, 1] };
  const firstContact = (d: FighterDef, vi: number): number => {
    const clip = clipVariants(d, atk)[vi];
    const raw = clip.contacts?.[0] ?? clip.contactMs ?? T.DEFAULT_CONTACT_MS;
    return raw / T.CLIP_RATE;
  };
  const latestT = Math.max(0, T.WINDOW_CLASH - T.CLASH_CLIP_FREEZE - T.RETURN - 40);
  const clash = Math.min(Math.max(firstContact(p1, v1), firstContact(p2, v2)), latestT);
  return { path: 'clipClash', clash, takes: [clipVariants(p1, atk).length, clipVariants(p2, atk).length] };
}

// ------------------------------------------------------------------------------------------------
// Roster under test: the 12 registered fighters, plus the shapes that exercise every ladder branch.
// ------------------------------------------------------------------------------------------------
const NONE = { absorbed: false, defenseKind: null, guarded: false } as const;
const bare = (d: FighterDef, id: string, drop: FighterState[]): FighterDef => {
  const clips = { ...d.clips };
  for (const s of drop) delete clips[s];
  return { ...d, id, clips };
};
const REAL = Object.values(FIGHTERS);
function longContact(): FighterDef {
  const cal = { h: 1, bottom: 0, left: 50 };
  const take = (url: string, extra: { contactMs?: number; contacts?: number[] }): FighterClip => ({ url, cal, ...extra });
  return {
    id: 'long-contact',
    name: 'LONG CONTACT',
    still: '',
    faces: 'right',
    quotes: [],
    clips: {
      hit: take('hit', {}),
      attack_strike: [take('s0', { contactMs: 5000 }), take('s1', { contacts: [1000, 4000, 5000] })],
      attack_throw: take('t0', { contacts: [600, 4800] }),
      attack_block: take('b0', { contactMs: 4600 }),
      special: take('sp0', { contacts: [900, 4900, 5200] }),
    },
  };
}
const ROSTER: FighterDef[] = [
  ...REAL,
  // no clips at all: every exchange takes the CSS path
  { id: 'noclip', name: 'NOCLIP', still: '', faces: 'right', clips: {}, quotes: [] },
  // ships attacks but no `hit`: as a DEFENDER it forces the CSS path against any attacker
  bare(FIGHTERS['gargoyle-spear'], 'nohit', ['hit']),
  // ships `special` but none of the attack states: the ladder tests the NORMAL attack state, so CSS
  bare(FIGHTERS['ir37-pink-tessen'], 'special-only', ['attack_strike', 'attack_throw', 'attack_block']),
  // HIT-CLAMP WITNESS: contacts far past the window (5000/2 = 2500 > 1860 non-KO and > 2240 KO), plus a
  // 3-contact string whose later contacts clamp and whose first does not, so FE's deriveContactTimes clamp
  // and the planner's resolveBeatTimes clamp are compared on a hit that really clamps.
  longContact(),
  // every real fighter with its special removed, so a round-ending win plays the plain attack take
  ...REAL.map((d) => bare(d, `${d.id}-nospecial`, ['special'])),
];

function hitFacts(p1: FighterDef, p2: FighterDef, winner: Side, move: Move, roundEnding: boolean, reduced = false) {
  const outcome: ExchangeOutcome = { kind: 'hit', winner, move, loserMove: LOSE[move] };
  const record = winner === 'p1' ? { p1: move, p2: LOSE[move] } : { p1: LOSE[move], p2: move };
  const state: MatchState = { ...createMatch(), roundOver: roundEnding ? winner : undefined, history: [{ ...record, outcome }] };
  return exchangeFactsFrom(state, outcome, NONE, reduced, p1, p2);
}
function clashFacts(p1: FighterDef, p2: FighterDef, move: Move, reduced = false) {
  const outcome: ExchangeOutcome = { kind: 'clash' };
  const state: MatchState = { ...createMatch(), history: [{ p1: move, p2: move, outcome }] };
  return exchangeFactsFrom(state, outcome, NONE, reduced, p1, p2);
}

interface Counts {
  scenarios: number;
  paths: Record<string, number>;
  mismatchesOff: string[];
  mismatchesOn: number;
  multiContact: number;
  clampedScenarios: number;
  bySide: Record<Side, number>;
}

/** Runs the whole matrix; `accumulate` is the flag under test. Returns what disagreed with the oracle. */
function runHits(accumulate: boolean): Counts {
  const out: Counts = { scenarios: 0, paths: {}, mismatchesOff: [], mismatchesOn: 0, multiContact: 0, clampedScenarios: 0, bySide: { p1: 0, p2: 0 } };
  for (const w of ROSTER) {
    for (const l of ROSTER) {
      for (const move of MOVES) {
        for (const roundEnding of [false, true]) {
          const probe = todayHit(w, l, move, roundEnding, 0);
          for (let pick = 0; pick < probe.takes; pick += 1) {
           const today = todayHit(w, l, move, roundEnding, pick);
           for (const winnerSide of ['p1', 'p2'] as const) {
            const p1 = winnerSide === 'p1' ? w : l;
            const p2 = winnerSide === 'p1' ? l : w;
            const picks = winnerSide === 'p1' ? { p1: pick, p2: 0 } : { p1: 0, p2: pick };
            const plan = planExchange(hitFacts(p1, p2, winnerSide, move, roundEnding), picks, { accumulateHitstop: accumulate });
            const res = resolveBeatTimes(plan);
            const contacts = res.filter((b) => b.kind === 'contact').map((b) => b.absMs);
            const parry = res.find((b) => b.kind === 'parry');
            const tag = `${w.id} vs ${l.id} ${move} ko=${roundEnding} take=${pick} side=${winnerSide}`;
            out.scenarios += 1;
            out.bySide[winnerSide] += 1;
            out.paths[plan.path] = (out.paths[plan.path] ?? 0) + 1;
            if (today.contacts.length > 1) out.multiContact += 1;
            const clamped = res.some((b) => b.clamped);
            if (clamped) out.clampedScenarios += 1;
            const same =
              plan.path === today.path &&
              JSON.stringify(contacts) === JSON.stringify(today.contacts) &&
              // CSS paths schedule a parry arc at LUNGE_MS; a clip path has no parry arc in today's effect
              // (the plan's clip-path parry is a NEW audio-only beat), so it is compared on CSS paths only
              (today.path === 'clipHit' || (parry?.absMs ?? null) === today.parry) &&
              plan.hitstopMs === today.hitstop &&
              plan.windowMs === today.window &&
              plan.attackerState === today.attackerState &&
              // the clamp: planner's resolve clamp flag == "the window guard moved a contact" in today's derivation
              clamped === today.clamped &&
              // FE's OWN deriveContactTimes (the re-export) gives the same list as the oracle on the clip path
              (today.clip === null ||
                JSON.stringify(feDerive(today.clip, today.window, today.hitstop)) === JSON.stringify(today.contacts));
            if (!same) {
              if (accumulate) out.mismatchesOn += 1;
              else out.mismatchesOff.push(tag);
            }
           }
          }
        }
      }
    }
  }
  return out;
}

describe('GOLDEN: planner (flag OFF) == the schedule FightExperience.tsx built before WI-4', () => {
  it('hits: every registered take of every fighter x every move x KO/non-KO x every pairing', () => {
    const c = runHits(false);
    expect(c.mismatchesOff).toEqual([]);
    // liveness: the matrix really visited clip hits, multi-contact strings and every CSS path
    expect(c.paths.clipHit).toBeGreaterThan(1000);
    expect(c.paths.cssStrike).toBeGreaterThan(0);
    expect(c.paths.cssThrow).toBeGreaterThan(0);
    expect(c.paths.cssBlock).toBeGreaterThan(0);
    expect(c.multiContact).toBeGreaterThan(100);
    // the hit-clamp witness: the planner clamp and FE's clamp were compared on hits that really clamp
    expect(c.clampedScenarios).toBeGreaterThan(50);
  });

  it('hits: calling planExchange with no options is the flag-OFF behaviour (the default is nominal)', () => {
    const thorn = FIGHTERS['thorn-warden'];
    const facts = hitFacts(thorn, thorn, 'p1', 'throw', false);
    const dflt = resolveBeatTimes(planExchange(facts, { p1: 0, p2: 0 }));
    const off = resolveBeatTimes(planExchange(facts, { p1: 0, p2: 0 }, { accumulateHitstop: false }));
    expect(dflt).toEqual(off);
    expect(dflt.filter((b) => b.kind === 'contact').map((b) => b.absMs)).toEqual(todayHit(thorn, thorn, 'throw', false, 0).contacts);
  });

  it('positive control: the i*H flag ON must DIFFER from today on the multi-contact strings (the golden can fail)', () => {
    const on = runHits(true);
    expect(on.mismatchesOn).toBeGreaterThan(0);
    // and it differs ONLY where a string has a 2nd contact: every single-contact scenario still matches
    const off = runHits(false);
    expect(off.mismatchesOff).toEqual([]);
    expect(on.mismatchesOn).toBeLessThanOrEqual(off.multiContact);
    // both attackers are exercised: every scenario ran once as p1-winner and once as p2-winner
    expect(off.bySide.p1).toBeGreaterThan(0);
    expect(off.bySide.p1).toBe(off.bySide.p2);
    // (no `p1 + p2 === scenarios` here: each scenario increments exactly one side, so that sum equals the
    //  scenario count by construction - a tautology, removed in WI-4 per the WI-1 residual list)
  });

  it('clashes: every ordered pairing x every move x every (p1 take, p2 take)', () => {
    let scenarios = 0;
    const paths: Record<string, number> = {};
    const bad: string[] = [];
    for (const p1 of ROSTER) {
      for (const p2 of ROSTER) {
        for (const move of MOVES) {
          const n = todayClash(p1, p2, move, 0, 0).takes;
          for (let v1 = 0; v1 < n[0]; v1 += 1) {
            for (let v2 = 0; v2 < n[1]; v2 += 1) {
              const today = todayClash(p1, p2, move, v1, v2);
              const plan = planExchange(clashFacts(p1, p2, move), { p1: v1, p2: v2 });
              const clash = resolveBeatTimes(plan).find((b) => b.kind === 'clash');
              scenarios += 1;
              paths[plan.path] = (paths[plan.path] ?? 0) + 1;
              if (plan.path !== today.path || clash?.absMs !== today.clash) bad.push(`${p1.id}/${p2.id} ${move} ${v1}/${v2}`);
            }
          }
        }
      }
    }
    expect(bad).toEqual([]);
    expect(paths.clipClash).toBeGreaterThan(1000);
    expect(paths.cssClash).toBeGreaterThan(0);
    expect(scenarios).toBe((paths.clipClash ?? 0) + (paths.cssClash ?? 0));
  });

  it('reduced motion: the effect arms no VISUAL beat (the conductor runs for audio only); the plan is `reduced` with CSS-family times and no swing/exert', () => {
    // The FE half: the effect's `if (reduced)` branch equals its frozen snapshot, contains no timer, no video or stage
    // watch and no visual conductor consumer (on / after / addConsumer / a second conductor), and starts the conductor
    // exactly once (WI-5: the audio consumer, attached before the branch, schedules the reduced cues). Comments
    // dropped, string contents blanked, `if (reduced) {` exactly once in the effect.
    expect(reducedBranchProblems(feSource())).toEqual([]);
    // The plan half, for every real pairing (hits) and every move.
    for (const w of REAL) {
      for (const l of REAL) {
        for (const move of MOVES) {
          const plan = planExchange(hitFacts(w, l, 'p1', move, false, true), { p1: 0, p2: 0 });
          expect(plan.path).toBe('reduced');
          expect(plan.beats.some((b) => b.kind === 'swing' || b.kind === 'exert')).toBe(false);
          const css = todayHit(NOCLIP, NOCLIP, move, false, 0);
          expect(resolveBeatTimes(plan).filter((b) => b.kind === 'contact').map((b) => b.absMs)).toEqual(css.contacts);
        }
      }
    }
  });

  it('FE re-exports the planner`s deriveContactTimes (same function, so deriveContactTimes.test.ts keeps its witness)', () => {
    expect(feDerive).toBe(plannerDerive);
  });

  it('the planner`s window mirrors equal the provider`s exported RESOLVE_* values', () => {
    expect(PLAN_RESOLVE_MS).toBe(RESOLVE_MS);
    expect(PLAN_RESOLVE_HIT_MS).toBe(RESOLVE_HIT_MS);
    expect(PLAN_RESOLVE_KO_MS).toBe(RESOLVE_KO_MS);
    // ...and the oracle's literals equal them too, so the oracle is not testing against itself
    expect([T.WINDOW_CLASH, T.WINDOW_HIT, T.WINDOW_KO]).toEqual([RESOLVE_MS, RESOLVE_HIT_MS, RESOLVE_KO_MS]);
    expect([T.HITSTOP, T.KO_HITSTOP, T.CLASH_CLIP_FREEZE, T.RETURN, T.LUNGE, T.GRAB_CYCLES, T.GRAB_CYCLE, T.BLOCK_TINK]).toEqual([
      CHO.HITSTOP_MS,
      CHO.KO_HITSTOP_MS,
      CHO.CLASH_CLIP_FREEZE_MS,
      CHO.RETURN_MS,
      CHO.LUNGE_MS,
      CHO.GRAB_CYCLES,
      CHO.GRAB_CYCLE_MS,
      CHO.BLOCK_TINK_MS,
    ]);
  });
});

// ------------------------------------------------------------------------------------------------
// LINE PINS (WI-4). The choreography effect no longer implements the oracle above: it builds the facts
// ONLY through exchangeFactsFrom, plans with the planner (shape plan -> pickVariant takes -> plan with
// the i*H flag ON), and fires EVERY visual beat from the ExchangeConductor (conductor.on / after /
// onHitstopEnd). These pins fix that wiring; the conductor's timing itself is node-tested in
// src/fight/exchangeConductor.test.ts. The provider pin keeps the window ladder the planner mirrors.
//
// HOW A PIN IS COUNTED (closes the WI-1 residuals):
//   - The effect slice starts AT the first `useEffect(() => {` after the unique marker comment and ends at
//     the first `}, [phase, lastOutcome, reduced]);` after it, and must contain exactly ONE `useEffect(`
//     (a decoy effect before or inside it is a problem, see the decoy controls).
//   - Comments are dropped and whitespace runs outside strings are squashed. String and template CONTENTS
//     are blanked in a parallel view before a pin is located, so a pin text sitting inside a string (or a
//     template) never counts (the M*s controls); the located occurrence is then compared on the UNBLANKED
//     view, so a pin's own string literals ('clash', 'contact', ...) are still checked character for
//     character.
//   - The reduced branch is checked twice: an EXACT snapshot of its code, and a scan for every timer and
//     visual scheduler entry point (at, setTimeout, setInterval, requestAnimationFrame, queueMicrotask, watchVideo,
//     watchStageFrame, new ExchangeConductor, .on/.after/.addConsumer) with optional whitespace before the call
//     (the R4* controls). WI-5: it must start the conductor EXACTLY once (the audio-only run, A5 reduced row).
//   - In the whole effect there is NO wall-clock timer: zero `at(` calls (the KO zoom hangs on the final beat),
//     and setTimeout / setInterval / queueMicrotask / requestAnimationFrame / deriveContactTimes do not occur.
//     So no beat can be armed outside the conductor.
//   - Lifecycle counts (blanked view): conductor.start() x7, watchStageFrame(conductor) x4, return teardown x4,
//     and `hitstop: true` only in the two onHitstopBegin consumers (so a freeze added at contact fire, MF2,
//     fails here and not only in the visual driver).
//
// KNOWN LIMIT (documented, not closed): a pin is TEXT. A pinned line moved into dead code (an `if (false)`
// block, a closure that is never called) while the live behaviour is replaced still counts exactly once.
// tsc's noUnusedLocals catches the uncalled-const-closure form; the `if (false)` form is caught by nothing
// here. The conductor tests are the behavioural guard for the timing, and qa-visual-sync for the wiring.
// ------------------------------------------------------------------------------------------------
const NOCLIP: FighterDef = { id: 'noclip', name: 'NOCLIP', still: '', faces: 'right', clips: {}, quotes: [] };

function feSource(): string {
  return readFileSync(new URL('./FightExperience.tsx', import.meta.url), 'utf8');
}
function providerSource(): string {
  return readFileSync(new URL('../provider/fightProvider.ts', import.meta.url), 'utf8');
}

/** A placeholder for a blanked string/template character (never occurs in source). */
const BLANK = '␀';

interface View {
  /** Comments dropped, whitespace runs outside strings squashed to one space, string contents KEPT. */
  code: string;
  /** The same, with every string / template content character replaced by BLANK (same length). */
  blank: string;
}

/** One pass: drop `//` and block comments, squash whitespace outside strings, and build the two views.
 *  Code-only slices (the effect, the provider) contain no regex literals or JSX text, so this is enough;
 *  a template literal's `${...}` is treated as template content (blanked), which only ever HIDES text. */
function scan(src: string): View {
  let code = '';
  let blank = '';
  let pendingSpace = false;
  const emit = (c: string, b: string): void => {
    if (pendingSpace && code.length > 0) {
      code += ' ';
      blank += ' ';
    }
    pendingSpace = false;
    code += c;
    blank += b;
  };
  let i = 0;
  const n = src.length;
  while (i < n) {
    const c = src[i];
    const d = src[i + 1];
    if (c === '/' && d === '/') {
      while (i < n && src[i] !== '\n') i += 1;
      pendingSpace = true;
      continue;
    }
    if (c === '/' && d === '*') {
      const e = src.indexOf('*/', i + 2);
      i = e < 0 ? n : e + 2;
      pendingSpace = true;
      continue;
    }
    if (/\s/.test(c)) {
      pendingSpace = true;
      i += 1;
      continue;
    }
    if (c === "'" || c === '"' || c === '`') {
      emit(c, c);
      i += 1;
      while (i < n && src[i] !== c) {
        if (src[i] === '\\' && i + 1 < n) {
          code += src[i] + src[i + 1];
          blank += BLANK + BLANK;
          i += 2;
          continue;
        }
        code += src[i];
        blank += BLANK;
        i += 1;
      }
      if (i < n) {
        code += c;
        blank += c;
        i += 1;
      }
      continue;
    }
    emit(c, c);
    i += 1;
  }
  return { code, blank };
}

const countOf = (hay: string, needle: string): number => (needle.length === 0 ? 0 : hay.split(needle).length - 1);

const EFFECT_MARKER = "// Drive the resolve choreography when we enter 'resolve'.";
const EFFECT_START = 'useEffect(() => {';
const EFFECT_END = '}, [phase, lastOutcome, reduced]);';
const EFFECT_TAIL = 'return teardown; }, [phase, lastOutcome, reduced]);';

/** The choreography effect as two views (see `scan`). Problems are returned, not thrown. */
function effectSlice(source: string): { view: View; problems: string[] } {
  const problems: string[] = [];
  const empty = { view: { code: '', blank: '' }, problems };
  const markers = countOf(source, EFFECT_MARKER);
  if (markers !== 1) problems.push(`marker occurs ${markers}x (need exactly 1)`);
  const at = source.indexOf(EFFECT_MARKER);
  if (at < 0) return empty;
  const tail = scan(source.slice(at + EFFECT_MARKER.length));
  if (!tail.blank.startsWith(EFFECT_START)) {
    problems.push('the first code after the marker is not `useEffect(() => {`');
    return empty;
  }
  const end = tail.blank.indexOf(EFFECT_END);
  if (end < 0) {
    problems.push('effect end not found');
    return empty;
  }
  const view = { code: tail.code.slice(0, end + EFFECT_END.length), blank: tail.blank.slice(0, end + EFFECT_END.length) };
  const effects = countOf(view.blank, 'useEffect(');
  if (effects !== 1) problems.push(`the effect slice holds ${effects} useEffect( calls (need exactly 1)`);
  if (!view.blank.endsWith(EFFECT_TAIL)) problems.push('the effect does not end in `return teardown;`');
  return { view, problems };
}

/** Each pin must occur EXACTLY ONCE. An occurrence counts only if it matches on BOTH views: the blanked
 *  view (so a copy sitting inside a string or template can never match: its code characters are blanked)
 *  AND the code view (so the pin's own string literals are compared character for character). */
function pinProblems(view: View, pins: readonly string[]): string[] {
  return pins.flatMap((p) => {
    const pin = scan(p);
    let hits = 0;
    for (let k = view.blank.indexOf(pin.blank); k >= 0; k = view.blank.indexOf(pin.blank, k + 1)) {
      if (view.code.slice(k, k + pin.code.length) === pin.code) hits += 1;
    }
    if (hits === 0) return [`missing: ${p}`];
    return hits === 1 ? [] : [`duplicated x${hits}: ${p}`];
  });
}

/** Every pinned FE line, inside the choreography effect only, comments and string contents excluded. */
function fePinProblems(source: string): string[] {
  const { view, problems } = effectSlice(source);
  return [...problems, ...pinProblems(view, FE_PINS)];
}

/** Calls that schedule anything (optional whitespace before the paren), on the BLANKED view. */
const TIMER_CALL = /\b(at|setTimeout|setInterval|requestAnimationFrame|queueMicrotask|watchVideo|watchStageFrame)\s*\(/g;
const CONDUCTOR_USE = /\bnew\s+ExchangeConductor\b|\.\s*(on|after|addConsumer)\s*\(/g;
const CONDUCTOR_START = /\bconductor\s*\.\s*start\s*\(/g;

/** The reduced branch: `if (reduced) {` exactly once in the effect, up to the first `return teardown;` after it.
 *  It must equal the frozen snapshot, contain no timer / visual conductor call, and start the conductor exactly once. */
function reducedBranchProblems(source: string): string[] {
  const { view, problems } = effectSlice(source);
  const out = [...problems];
  const opens = countOf(view.blank, 'if (reduced) {');
  if (opens !== 1) out.push(`'if (reduced) {' occurs ${opens}x inside the effect (need exactly 1)`);
  const start = view.blank.indexOf('if (reduced) {');
  if (start < 0) return out;
  const close = 'return teardown;';
  const end = view.blank.indexOf(close, start);
  if (end < 0) return [...out, 'reduced branch has no closing teardown return'];
  const blank = view.blank.slice(start, end + close.length);
  const code = view.code.slice(start, end + close.length);
  for (const m of blank.matchAll(TIMER_CALL)) out.push(`reduced branch calls ${m[1]}(...)`);
  for (const m of blank.matchAll(CONDUCTOR_USE)) out.push(`reduced branch uses the conductor (${m[0].trim()})`);
  const starts = [...blank.matchAll(CONDUCTOR_START)].length;
  if (starts !== 1) out.push(`reduced branch starts the conductor ${starts}x (need exactly 1: the audio-only run)`);
  if (code !== REDUCED_BRANCH) out.push('reduced branch differs from its frozen snapshot');
  return out;
}

/** In the whole effect: NO wall-clock timer at all (the KO zoom hangs on the final beat since the fix round). */
function effectTimerProblems(source: string): string[] {
  const { view, problems } = effectSlice(source);
  const out = [...problems];
  const ats = [...view.blank.matchAll(/\bat\s*\(/g)].length;
  if (ats !== 0) out.push(`the effect has ${ats} at( calls (need 0)`);
  for (const name of ['setTimeout', 'setInterval', 'queueMicrotask', 'requestAnimationFrame', 'deriveContactTimes']) {
    const k = [...view.blank.matchAll(new RegExp(`\\b${name}\\s*\\(`, 'g'))].length;
    if (k) out.push(`the effect calls ${name} ${k}x`);
  }
  return [...out, ...pinProblems(view, KO_ZOOM_PINS), ...lifecycleProblems(view)];
}

/**
 * LIFECYCLE COUNTS (fix round), on the blanked view: every conductor path starts its conductor exactly once
 * (7 paths: clipClash, cssClash, clipHit, cssStrike, cssThrow, cssBlock, and since WI-5 the audio-only reduced
 * run), the four CSS paths anchor on the first stage frame, the effect returns `teardown` from its four exits, and `hitstop: true` is dispatched
 * ONLY from the two onHitstopBegin consumers (the gate), never with the contact fx (mutant MF2).
 */
const LIFECYCLE: ReadonlyArray<readonly [string, number]> = [
  ['conductor.start()', 7],
  ['watchStageFrame(conductor)', 4],
  ['return teardown;', 4],
  ['hitstop: true', 2],
  ['onHitstopBegin: () => dispatchFx({ hitstop: true })', 2],
];
function lifecycleProblems(view: View): string[] {
  return LIFECYCLE.flatMap(([needle, want]) => {
    const got = countOf(view.blank, needle);
    return got === want ? [] : [`lifecycle: ${needle} occurs ${got}x (need ${want})`];
  });
}

const REDUCED_BRANCH = scan(`if (reduced) {
      syncProbe?.begin(probeArgs('reduced', [], cssBeats(lastOutcome.kind, probeMove, roundEnding)));
      dispatchFx({ p1: IDLE_UNIT, p2: IDLE_UNIT, p1State: 'idle', p2State: 'idle', p1Var: 0, p2Var: 0, hitstop: false, impact: null,
        victoryChain: null, spark: null, shield: null, absorbFloat: null, dust: null, clash: false, });
      conductor.start();
      return teardown;`).code;

const KO_ZOOM_PINS = [
  "const koFinalId = plan.beats.filter((b) => b.kind === 'contact').pop()?.id;",
  'conductor.after(koFinalId, 0, () => setKoZoom((z) => (z ? { ...z, active: true } : z)));',
  'conductor.after(koFinalId, CHO.KO_ZOOM_HOLD_MS, () => setKoZoom((z) => (z ? { ...z, active: false } : z)), plan.windowMs - CLAMP_TAIL_MS);',
] as const;

const M9_LINE = 'const pickedAtkVar = plan.attackerTake;';
const M12_LINE = 'const p1ClashVar = plan.clashTakes.p1;';
const M13_LINE = "const contactBeats = plan.beats.filter((b) => b.kind === 'contact');";
const MF_LINE = 'plan = planExchange(facts, picks, { accumulateHitstop: true });';

const FE_PINS = [
  // the facts: ONLY exchangeFactsFrom, from the frozen campaign-audio declaration (G5 rule 7 text)
  'const campaignAudioFacts = { absorbed: ctl.campaign.absorbed, defenseKind: campaignNode?.defense?.kind ?? null, guarded: ctl.campaign.guarded };',
  'const facts = exchangeFactsFrom(matchState, lastOutcome, campaignAudioFacts, reduced, p1Def, p2Def);',
  "const shieldAbsorb = facts.absorb === 'shield';",
  // the plan: shape -> pickVariant takes -> plan with i*H ON -> the conductor
  'const shape = planExchange(facts, NO_PICKS);',
  'picks = { p1: pickVariant(clipVariants(p1Def, shape.clashState).length), p2: pickVariant(clipVariants(p2Def, shape.clashState).length) };',
  'const atkPick = pickVariant(clipVariants(defForSide(shape.attacker), shape.attackerState).length);',
  "const defPick = shape.absorb === 'shield' ? 0 : pickVariant(clipVariants(defForSide(shape.defender), shape.defenderState).length);",
  "picks = shape.attacker === 'p1' ? { p1: atkPick, p2: defPick } : { p1: defPick, p2: atkPick };",
  MF_LINE,
  'const conductor = new ExchangeConductor(plan, conductorDeps);',
  // WI-5: the audio consumer, attached before any start and torn down with the conductor
  'const stopAudio = useExchangeAudio({ conductor, p1Id: p1Def.id as FighterId, p2Id: p2Def.id as FighterId });',
  'for (const stop of stopWatching) stop(); conductor.dispose(); stopAudio(); clearCho(); };',
  // clip clash: takes from the plan, the clash beat and the freeze end from the conductor, both videos watched
  "if (plan.path === 'clipClash' && plan.clashState && plan.clashTakes) {",
  M12_LINE,
  'const p2ClashVar = plan.clashTakes.p2;',
  "conductor.on('clash', (beat) => { syncProbe?.fire(0, beat.clamped);",
  "stopWatching.push(watchVideo('p1', atk, p1ClashVar, conductor), watchVideo('p2', atk, p2ClashVar, conductor));",
  // CSS clash
  "if (plan.path === 'cssClash') {",
  "conductor.after('clash', CHO.CLASH_FREEZE_MS, () =>",
  // clip hit: every take and state from the plan, every contact a conductor beat
  "if (plan.path === 'clipHit' && plan.attackerState) {",
  M9_LINE,
  'const clip = clipVariants(defForSide(w), attackerState)[pickedAtkVar];',
  'const loserState = plan.defenderState;',
  'const pickedLoserVar = plan.defenderTake;',
  M13_LINE,
  'for (const contact of contactBeats) { conductor.on(contact.id, (beat) => { const i = beat.index; const isFinal = beat.final; syncProbe?.fire(i, beat.clamped);',
  'scheduleImpactClear(conductor, w, contact.id);',
  'conductor.addConsumer({ onHitstopBegin: () => dispatchFx({ hitstop: true }), onHitstopEnd: (beat) => dispatchFx(roundEnding && beat.final ? { hitstop: false, p1: launch.p1, p2: launch.p2 } : { hitstop: false }), });',
  'conductor.after(finalId, CHO.HITS_HOLD_MS, () => setHitsCounter((h) => (h ? { ...h, leaving: true } : h)));',
  'conductor.after(finalId, CHO.HITS_HOLD_MS + CHO.HITS_FADE_MS, () => setHitsCounter(null));',
  'stopWatching.push(watchVideo(w, attackerState, pickedAtkVar, conductor));',
  // CSS hit paths: anchored on the first stage frame, every beat from the conductor
  "} else if (plan.path === 'cssStrike') {",
  "conductor.after('contact-0', plan.hitstopMs, () => {",
  "} else if (plan.path === 'cssThrow') {",
  "conductor.after('swing', c * CHO.GRAB_CYCLE_MS, () => {",
  "} else if (plan.path === 'cssBlock') {",
  "conductor.on('parry', () => { syncProbe?.fire(0);",
  "conductor.on('contact-0', () => { syncProbe?.fire(1);",
  "conductor.after('parry', CHO.BLOCK_SHIELD_MS, () => dispatchFx({ shield: null }));",
  'if (reduced) {',
  // WI-5b fix round: the ONLY two places the effect draws a take (pickVariant -> Math.random). The reduced-prefix proof below rests on them:
  // a reduced plan never has path clipClash / clipHit, so neither condition can hold and the prefix draws nothing.
  "if (shape.path === 'clipClash' && shape.clashState) {",
  "} else if (shape.path === 'clipHit' && shape.attacker && shape.defender && shape.attackerState) {",
] as const;

const PROVIDER_PINS = [
  "const resolveDelay = roundEnding ? RESOLVE_KO_MS : outcome.kind === 'hit' ? RESOLVE_HIT_MS : RESOLVE_MS;",
] as const;

describe('REDUCED PREFIX (WI-5b fix round): reduced motion now runs the shared planning prefix; it changes NO non-audio behaviour', () => {
  // What the prefix does when `reduced` is true, in order (FightExperience.tsx effect):
  //   1 facts / campaignAudioFacts / helper closures ............ unchanged, computed before WI-5 too
  //   2 shape = planExchange(facts, NO_PICKS) ................... pure; path 'reduced' (proved below)
  //   3 the two pickVariant branches ............................ NOT entered: they require path clipClash / clipHit (pinned above)
  //   4 plan = planExchange(facts, picks, { i*H on }) ............ pure; equal to the shape plan, whatever the picks (proved below)
  //   5 new ExchangeConductor(plan, deps) ....................... pure; no timer until start()
  //   6 useExchangeAudio({...}) ................................. audio only (its scope, its consumer)
  //   7 the syncProbe hitstop consumer (?audiodebug only) ........ never called: a reduced plan opens no video hitstop (proved below)
  //   8 teardown ................................................ = the old `() => clearCho()` + conductor.dispose() + stopAudio()
  //                                                                  + debug-only probe marks; stopWatching is empty (the branch
  //                                                                  calls no watchVideo / watchStageFrame: the branch scan)
  // The branch itself is the pinned snapshot: the same fx dispatch as before, plus conductor.start() for the audio-only run.
  const ALL: readonly FighterDef[] = [...Object.values(FIGHTERS), NOCLIP];
  it('every reduced exchange (every fighter pair, move, KO / not, shield / none, every clash) plans path `reduced` from NO_PICKS, so no take is drawn', () => {
    let n = 0;
    for (const w of ALL) {
      for (const l of [ALL[0], w]) {
        for (const move of MOVES) {
          for (const ko of [false, true]) {
            const facts = hitFacts(w, l, 'p1', move, ko, true);
            const shape = planExchange(facts, { p1: 0, p2: 0 });
            expect(shape.path).toBe('reduced');
            // 4: the picks cannot matter (and cannot throw), not even out-of-range ones
            expect(planExchange(facts, { p1: 99, p2: 7 }, { accumulateHitstop: true })).toEqual(planExchange(facts, { p1: 0, p2: 0 }, { accumulateHitstop: true }));
            n += 1;
          }
          const clash = planExchange(clashFacts(w, l, move, true), { p1: 0, p2: 0 });
          expect(clash.path).toBe('reduced');
          n += 1;
        }
      }
    }
    expect(n).toBeGreaterThan(200);
  });

  it('a reduced conductor run opens NO video hitstop (so the debug hitstop consumer never runs) and fires only its own beats', () => {
    const plan = planExchange(hitFacts(FIGHTERS['thorn-warden'], FIGHTERS['gargoyle-spear'], 'p1', 'throw', true, true), { p1: 0, p2: 0 }, { accumulateHitstop: true });
    let t = 0;
    const q: Array<{ at: number; fn: () => void }> = [];
    const c = new ExchangeConductor(plan, { now: () => t, setTimer: (fn, ms) => q.push({ at: t + ms, fn }), clearTimer: () => undefined });
    const events: string[] = [];
    c.addConsumer({ onHitstopBegin: () => events.push('hitstopBegin'), onHitstopEnd: () => events.push('hitstopEnd'), onBeat: (b) => events.push(b.id) });
    c.start();
    for (let k = 0; k < 50 && q.length; k += 1) {
      q.sort((a, b) => a.at - b.at);
      const e = q.shift() as { at: number; fn: () => void };
      t = Math.max(t, e.at);
      e.fn();
    }
    expect(events).toEqual(['contact-0', 'koCall']);
  });
});

describe('GOLDEN line pins (WI-4): the effect is wired to the planner and the conductor', () => {
  it('every pinned FightExperience.tsx line occurs exactly once in the choreography effect (comments and strings excluded)', () => {
    expect(fePinProblems(feSource())).toEqual([]);
    expect(reducedBranchProblems(feSource())).toEqual([]);
    expect(effectTimerProblems(feSource())).toEqual([]);
  });

  it('the provider resolveDelay ladder (KO > hit > clash) is unchanged (comments excluded, exactly once)', () => {
    expect(pinProblems(scan(providerSource()), PROVIDER_PINS)).toEqual([]);
  });

  it('the scanner drops both comment kinds, squashes whitespace, keeps string contents in `code` and blanks them in `blank`', () => {
    const v = scan("a // x\nb /* y */  c 'p//q' \"r/*s*/\" `t//u`");
    expect(v.code).toBe("a b c 'p//q' \"r/*s*/\" `t//u`");
    expect(v.blank).toBe(`a b c '${BLANK.repeat(4)}' "${BLANK.repeat(6)}" \`${BLANK.repeat(4)}\``);
    expect(v.code.length).toBe(v.blank.length);
    // an escaped quote stays inside its string
    expect(scan("x('a\\'b') y").blank).toBe(`x('${BLANK.repeat(4)}') y`);
  });

  it('the WI-4 FE plans with the i*H flag ON; the planner default stays OFF (the oracle tests above)', () => {
    expect(fePinProblems(feSource()).filter((p) => p.includes('accumulateHitstop'))).toEqual([]);
    const thorn = FIGHTERS['thorn-warden'];
    const facts = hitFacts(thorn, thorn, 'p1', 'throw', false);
    const on = resolveBeatTimes(planExchange(facts, { p1: 0, p2: 0 }, { accumulateHitstop: true }));
    expect(on.filter((b) => b.kind === 'contact').map((b) => b.absMs)).toEqual([958.5, 1204]);
  });
});

// ------------------------------------------------------------------------------------------------
// MUTATION CONTROLS (permanent): each mutant is applied to the FE source TEXT in memory and the checker
// must report it. "d" keeps the ORIGINAL line alive inside a comment; "s" keeps it alive inside a string
// literal (the M12s residual): neither may satisfy the pin.
// ------------------------------------------------------------------------------------------------
function mutate(src: string, original: string, replacement: string, decoy: 'none' | 'comment' | 'string'): string {
  expect(countOf(src, original)).toBe(1); // the line really exists exactly once in the live source
  const kept =
    decoy === 'comment' ? `${replacement} // ${original}` : decoy === 'string' ? `${replacement} const __decoy = ${JSON.stringify(original)};` : replacement;
  return src.replace(original, kept);
}

describe('GOLDEN mutation controls: the pin checker catches M9, M12, M13, MF and their d / s variants', () => {
  const live = feSource();

  it('control: the live source is clean (so every detection below is caused by the mutation)', () => {
    expect(fePinProblems(live)).toEqual([]);
    expect(reducedBranchProblems(live)).toEqual([]);
    expect(effectTimerProblems(live)).toEqual([]);
  });

  const cases: ReadonlyArray<readonly [string, string, string]> = [
    ['M9', M9_LINE, 'const pickedAtkVar = 0;'],
    ['M12', M12_LINE, 'const p1ClashVar = 0;'],
    ['M13', M13_LINE, "const contactBeats = plan.beats.filter((b) => b.kind === 'contact').slice(0, 1);"],
    ['MF', MF_LINE, 'plan = planExchange(facts, picks);'],
  ];
  for (const [name, original, replacement] of cases) {
    it(`${name}: plain mutation is detected`, () => {
      const problems = fePinProblems(mutate(live, original, replacement, 'none'));
      expect(problems.some((p) => p.startsWith('missing') && p.includes(original))).toBe(true);
    });
    it(`${name}d: mutation with the original line kept in a comment is detected`, () => {
      const mutated = mutate(live, original, replacement, 'comment');
      expect(mutated).toContain(`// ${original}`); // the decoy is really there
      expect(fePinProblems(mutated).some((p) => p.startsWith('missing') && p.includes(original))).toBe(true);
    });
    it(`${name}s: mutation with the original line kept inside a string literal is detected`, () => {
      const mutated = mutate(live, original, replacement, 'string');
      expect(mutated).toContain(JSON.stringify(original)); // the decoy is really there
      expect(fePinProblems(mutated).some((p) => p.startsWith('missing') && p.includes(original))).toBe(true);
    });
  }

  it('a string literal INSIDE a pin is still compared exactly (a changed literal is reported, not blanked away)', () => {
    // same length on purpose: 'parry' -> 'parrx' is identical on the blanked view
    const mutated = live.replace("conductor.on('parry', () => {", "conductor.on('parrx', () => {");
    expect(mutated).not.toBe(live);
    expect(fePinProblems(mutated).some((p) => p.startsWith('missing') && p.includes("conductor.on('parry'"))).toBe(true);
    // and same-length literals never collide into a false 'duplicated' (cssClash / cssThrow / cssBlock are all 8 chars)
    expect(fePinProblems(live).some((p) => p.startsWith('duplicated'))).toBe(false);
  });

  it('a duplicated live line (a mutated copy next to the original) is detected as not-exactly-once', () => {
    const dup = live.replace(M9_LINE, `${M9_LINE} ${M9_LINE}`);
    expect(fePinProblems(dup).some((p) => p.startsWith('duplicated') && p.includes(M9_LINE))).toBe(true);
  });

  it('a pin that exists only OUTSIDE the choreography effect does not count', () => {
    const outside = live.replace(M12_LINE, 'const p1ClashVar = 0;').replace(EFFECT_MARKER, `${M12_LINE}\n  ${EFFECT_MARKER}`);
    expect(fePinProblems(outside).some((p) => p.startsWith('missing') && p.includes(M12_LINE))).toBe(true);
  });

  it('decoy effect BEFORE the real one: the slice starts at the decoy and holds two useEffect( calls', () => {
    const decoy = live.replace(EFFECT_MARKER, `${EFFECT_MARKER}\n  useEffect(() => { if (reduced) { } }, [phase]);`);
    expect(fePinProblems(decoy).some((p) => p.includes('2 useEffect( calls'))).toBe(true);
  });

  it('decoy effect with the SAME deps line placed first: the slice is the decoy and every pin goes missing', () => {
    const decoy = live.replace(EFFECT_MARKER, `${EFFECT_MARKER}\n  useEffect(() => { return teardown; }, [phase, lastOutcome, reduced]);\n`);
    const problems = fePinProblems(decoy);
    expect(problems.some((p) => p.startsWith('missing') && p.includes(M13_LINE))).toBe(true);
  });

  it('code between the marker and the effect is detected (the slice must START at useEffect)', () => {
    const shifted = live.replace(EFFECT_MARKER, `${EFFECT_MARKER}\n  const ${'x'.repeat(3)} = 1;`);
    expect(fePinProblems(shifted).some((p) => p.includes('first code after the marker'))).toBe(true);
  });

  it('MT: a wall-clock beat timer added to the clip-hit branch is detected (the effect may hold no at( call)', () => {
    const mt = live.replace(M13_LINE, `${M13_LINE} at(() => dispatchFx({ hitstop: false }), 1000);`);
    expect(effectTimerProblems(mt).some((p) => p.includes('1 at( calls'))).toBe(true);
    const st = live.replace(M13_LINE, `${M13_LINE} setTimeout (() => dispatchFx({ hitstop: false }), 1000);`);
    expect(effectTimerProblems(st).some((p) => p.includes('setTimeout'))).toBe(true);
    const dc = live.replace(M13_LINE, `${M13_LINE} const old = deriveContactTimes(clip, 2000, 100);`);
    expect(effectTimerProblems(dc).some((p) => p.includes('deriveContactTimes'))).toBe(true);
  });

  it('lifecycle controls: a dropped start(), a dropped stage-frame watch, a dropped teardown return, and MF2 are each detected', () => {
    const once = (from: string, to: string): string => {
      const i = live.indexOf(from, live.indexOf(EFFECT_MARKER));
      expect(i).toBeGreaterThan(0);
      return live.slice(0, i) + to + live.slice(i + from.length);
    };
    expect(effectTimerProblems(once('conductor.start();', ';')).some((p) => p.includes('conductor.start() occurs 6x'))).toBe(true);
    expect(effectTimerProblems(once('stopWatching.push(watchStageFrame(conductor));', ';')).some((p) => p.includes('watchStageFrame(conductor) occurs 3x'))).toBe(true);
    expect(effectTimerProblems(once('return teardown;', 'return () => clearCho();')).some((p) => p.includes('return teardown; occurs 3x'))).toBe(true);
    // MF2: the freeze dispatched WITH the contact fx again (the pre-gate shape); the line pins alone missed it
    const mf2 = live.replace(/(\.\.\.fxPatch,\s*nonce: fx\.nonce \+ 3 \+ i,\s*hitRetrigger)/, 'hitstop: true, $1');
    expect(mf2).not.toBe(live);
    expect(fePinProblems(mf2)).toEqual([]); // the pins really do not see it...
    expect(effectTimerProblems(mf2).some((p) => p.includes('hitstop: true occurs 3x'))).toBe(true); // ...the count does
  });

  const reducedInject = (code: string): string => {
    const m = /if \(reduced\) \{/g;
    const markerAt = live.indexOf(EFFECT_MARKER);
    const out = live.replace(m, (s, offset: number) => (offset > markerAt ? `${s} ${code}` : s));
    expect(out).not.toBe(live);
    return out;
  };

  for (const [name, code, expectText] of [
    ['R4 at', 'at(() => dispatchFx({ hitstop: true }), 50);', 'calls at('],
    ['R4 at with whitespace', 'at (() => dispatchFx({ hitstop: true }), 50);', 'calls at('],
    ['R4 setTimeout', 'setTimeout(() => dispatchFx({}), 50);', 'calls setTimeout('],
    ['R4 setTimeout with whitespace', 'setTimeout\n (() => dispatchFx({}), 50);', 'calls setTimeout('],
    ['R4 setInterval', 'setInterval(() => dispatchFx({}), 50);', 'calls setInterval('],
    ['R4 requestAnimationFrame', 'requestAnimationFrame (() => dispatchFx({}));', 'calls requestAnimationFrame('],
    ['R4 queueMicrotask', 'queueMicrotask(() => dispatchFx({}));', 'calls queueMicrotask('],
    ['R4 watchStageFrame', 'watchStageFrame(conductor);', 'calls watchStageFrame('],
    ['R4 conductor', 'new ExchangeConductor(planExchange(facts, NO_PICKS), conductorDeps).start();', 'uses the conductor'],
    ['R4 visual consumer on the reduced run', "conductor.on('contact-0', () => dispatchFx({ hitstop: true }));", 'uses the conductor'],
    ['R4 derived timer on the reduced run', "conductor.after('contact-0', 10, () => dispatchFx({}));", 'uses the conductor'],
    ['R4 second start', 'conductor.start();', 'starts the conductor 2x'],
  ] as const) {
    it(`${name}: injected into the reduced branch is detected by the scan and by the snapshot`, () => {
      const problems = reducedBranchProblems(reducedInject(code));
      expect(problems.some((p) => p.includes(expectText))).toBe(true);
      expect(problems).toContain('reduced branch differs from its frozen snapshot');
    });
  }

  it('R4b: a decoy `if (reduced) {` placed before the real one is detected (the first-match trap)', () => {
    const r4b = live.replace(EFFECT_MARKER, `${EFFECT_MARKER}\n  `).replace("const facts = exchangeFactsFrom(", 'if (reduced) { } const facts = exchangeFactsFrom(');
    expect(reducedBranchProblems(r4b).some((p) => p.includes('occurs 2x'))).toBe(true);
    expect(fePinProblems(r4b).some((p) => p.startsWith('duplicated') && p.includes('if (reduced) {'))).toBe(true);
  });

  it('R4d: a timer that only appears in a comment or a string inside the reduced branch is NOT a false alarm for the scan', () => {
    const r4d = reducedInject('// at(() => dispatchFx({}), 50); setTimeout(x)');
    expect(reducedBranchProblems(r4d)).toEqual([]);
    const r4s = reducedInject("const note = 'setTimeout(() => {}, 1)';");
    const problems = reducedBranchProblems(r4s);
    expect(problems.some((p) => p.includes('calls'))).toBe(false); // the scan sees no call...
    expect(problems).toEqual(['reduced branch differs from its frozen snapshot']); // ...the snapshot still sees the change
  });
});
