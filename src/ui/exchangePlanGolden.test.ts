// GOLDEN test (AUDIO-SPEC r3 WI-1): with the i*H flag OFF, the pure planner's contact times equal the
// times FightExperience.tsx's choreography effect schedules TODAY, for every registered take of all 12
// fighters and every CSS path.
//
// JSX has no unit coverage, so "today" cannot be executed here. Instead this file carries an ORACLE:
// a literal re-statement of the effect's timing arithmetic, written with literal numbers and NO import
// of choreoConsts or exchangePlan (so it cannot be satisfied by the code under test). It mirrors these
// FightExperience.tsx lines at HEAD 5f5f302 (line numbers are pre-WI-1; the WI-1 diff only removes
// definitions above them):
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
//   reduced        : 1801 (the branch schedules nothing)
//   windows        : fightProvider.ts resolveDelay (KO 2400 / hit 2000 / clash 1800)
// A line-pin section below reads the live FE source and fails if any mirrored line changes, so the
// oracle can never silently drift from the code it describes.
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

describe('GOLDEN: planner (flag OFF) == the schedule FightExperience.tsx builds today', () => {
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
    expect(off.bySide.p1 + off.bySide.p2).toBe(off.scenarios);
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

  it('reduced motion: today schedules nothing; the plan is `reduced` with CSS-family times and no swing/exert', () => {
    // The oracle half: the effect's `if (reduced)` branch contains no timer (comments stripped, branch bounded
    // by the choreography effect, `if (reduced) {` required exactly once inside it).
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
// LINE PINS: the oracle describes these FE / provider lines. If one changes, the oracle must be
// re-derived on purpose, so this fails loudly instead of letting the golden test pass vacuously.
// ------------------------------------------------------------------------------------------------
const NOCLIP: FighterDef = { id: 'noclip', name: 'NOCLIP', still: '', faces: 'right', clips: {}, quotes: [] };

function feSource(): string {
  return readFileSync(new URL('./FightExperience.tsx', import.meta.url), 'utf8');
}
function providerSource(): string {
  return readFileSync(new URL('../provider/fightProvider.ts', import.meta.url), 'utf8');
}
const squash = (s: string): string => s.replace(/\s+/g, ' ');
const countOf = (hay: string, needle: string): number => hay.split(needle).length - 1;

/** Remove `//` and block comments, leaving string / template contents alone. Code-only slices (the
 *  choreography effect, the provider) contain no JSX text or regex literals, so this scanner is enough. */
function stripComments(src: string): string {
  let out = '';
  let i = 0;
  const n = src.length;
  while (i < n) {
    const c = src[i];
    const d = src[i + 1];
    if (c === '/' && d === '/') {
      while (i < n && src[i] !== '\n') i += 1;
      continue;
    }
    if (c === '/' && d === '*') {
      const e = src.indexOf('*/', i + 2);
      i = e < 0 ? n : e + 2;
      out += ' ';
      continue;
    }
    if (c === "'" || c === '"' || c === '`') {
      out += c;
      i += 1;
      while (i < n && src[i] !== c) {
        if (src[i] === '\\') {
          out += src[i];
          i += 1;
        }
        out += src[i] ?? '';
        i += 1;
      }
      out += src[i] ?? '';
      i += 1;
      continue;
    }
    out += c;
    i += 1;
  }
  return out;
}

const EFFECT_MARKER = "// Drive the resolve choreography when we enter 'resolve'.";
const EFFECT_END = '}, [phase, lastOutcome, reduced]);';

/** The choreography effect's code, comment-stripped and whitespace-squashed: from the unique marker to the
 *  end of that effect (whose last statement is its `return () => clearCho();`). Problems are returned, not thrown. */
function effectSlice(source: string): { code: string; problems: string[] } {
  const problems: string[] = [];
  const markers = countOf(source, EFFECT_MARKER);
  if (markers !== 1) problems.push(`marker occurs ${markers}x (need exactly 1)`);
  const start = source.indexOf(EFFECT_MARKER);
  if (start < 0) return { code: '', problems };
  const end = source.indexOf(EFFECT_END, start);
  if (end < 0) {
    problems.push('effect end not found');
    return { code: '', problems };
  }
  const raw = source.slice(start + EFFECT_MARKER.length, end + EFFECT_END.length);
  const code = squash(stripComments(raw));
  if (!code.endsWith('return () => clearCho(); }, [phase, lastOutcome, reduced]);')) {
    problems.push('the effect does not end in `return () => clearCho();`');
  }
  return { code, problems };
}

/** Pins that must each occur EXACTLY ONCE in `code` (comments already stripped). */
const pinProblems = (code: string, pins: readonly string[]): string[] =>
  pins.flatMap((p) => {
    const n = countOf(code, squash(p));
    return n === 1 ? [] : [`${n === 0 ? 'missing' : `duplicated x${n}`}: ${p}`];
  });

/** Every mirrored FE line, checked inside the choreography effect only, comments excluded, once each. */
function fePinProblems(source: string): string[] {
  const { code, problems } = effectSlice(source);
  return [...problems, ...pinProblems(code, FE_PINS)];
}

/** The reduced branch (the `if (reduced) {` inside the effect, to the first following clearCho return)
 *  must exist exactly once and schedule nothing. */
function reducedBranchProblems(source: string): string[] {
  const { code, problems } = effectSlice(source);
  const out = [...problems];
  const opens = countOf(code, 'if (reduced) {');
  if (opens !== 1) out.push(`'if (reduced) {' occurs ${opens}x inside the effect (need exactly 1)`);
  const start = code.indexOf('if (reduced) {');
  if (start < 0) return out;
  const end = code.indexOf('return () => clearCho();', start);
  if (end < 0) return [...out, 'reduced branch has no closing clearCho return'];
  const branch = code.slice(start, end);
  if (/\bat\(/.test(branch)) out.push('reduced branch calls at(...)');
  if (/setTimeout/.test(branch)) out.push('reduced branch calls setTimeout');
  return out;
}

const FE_PINS = [
  'const pickedAtkVar = pickVariant(clipVariants(defForSide(w), attackerState).length);',
  'const clip = clipVariants(defForSide(w), attackerState)[pickedAtkVar];',
  'const clip = clipVariants(d, atk)[vi];',
  'const p1ClashVar = pickVariant(clipVariants(p1Def, atk).length);',
  'const p2ClashVar = pickVariant(clipVariants(p2Def, atk).length);',
  'contactList.forEach((contactAt, i) => {',
  'const atkState = ATTACK_STATE[move];',
  'const attackerHasClip = clipVariants(defForSide(w), atkState).length > 0;',
  "const defenderHasHit = clipVariants(defForSide(l), 'hit').length > 0;",
  'const useClipChoreo = attackerHasClip && defenderHasHit;',
  "const winnerHasSpecial = roundEnding && clipVariants(defForSide(w), 'special').length > 0;",
  "const attackerState: FighterState = winnerHasSpecial ? 'special' : atkState;",
  'const hitstopMs = roundEnding ? CHO.KO_HITSTOP_MS : CHO.HITSTOP_MS;',
  'const resolveWindow = roundEnding ? RESOLVE_KO_MS : RESOLVE_HIT_MS;',
  'const contactList = deriveContactTimes(clip, resolveWindow, hitstopMs);',
  '}, contactAt); scheduleImpactClear(w, contactAt); at(() => dispatchFx({ hitstop: false }), contactAt + hitstopMs);',
  'clashAtk != null && clipVariants(p1Def, clashAtk).length > 0 && clipVariants(p2Def, clashAtk).length > 0;',
  'const raw = clip.contacts?.[0] ?? clip.contactMs ?? DEFAULT_CONTACT_MS;',
  'const latestT = Math.max(0, RESOLVE_MS - CHO.CLASH_CLIP_FREEZE_MS - CHO.RETURN_MS - 40);',
  'const clashT = Math.min(Math.max(firstContact(p1Def, p1ClashVar), firstContact(p2Def, p2ClashVar)), latestT);',
  'triggerShake(); }, clashT);',
  'dispatchFx({ clash: true, nonce: fx.nonce + 2 }); triggerShake(); }, CHO.LUNGE_MS);',
  'if (roundEnding) setKoZoom({ active: false, spotX: contactX }); else triggerShake(); }, CHO.LUNGE_MS);',
  'const slamAt = CHO.LUNGE_MS + CHO.GRAB_CYCLES * CHO.GRAB_CYCLE_MS;',
  '}, slamAt);',
  'nonce: fx.nonce + 5 }); }, CHO.LUNGE_MS);',
  'const counterAt = CHO.LUNGE_MS + CHO.BLOCK_TINK_MS;',
  '}, counterAt);',
  'if (reduced) {',
] as const;

const PROVIDER_PINS = [
  "const resolveDelay = roundEnding ? RESOLVE_KO_MS : outcome.kind === 'hit' ? RESOLVE_HIT_MS : RESOLVE_MS;",
] as const;

describe('GOLDEN line pins: the oracle still describes the live source', () => {
  it('every mirrored FightExperience.tsx line occurs exactly once in the choreography effect (comments excluded)', () => {
    expect(fePinProblems(feSource())).toEqual([]);
    expect(reducedBranchProblems(feSource())).toEqual([]);
  });

  it('the provider resolveDelay ladder (KO > hit > clash) is unchanged (comments excluded, exactly once)', () => {
    expect(pinProblems(squash(stripComments(providerSource())), PROVIDER_PINS)).toEqual([]);
  });

  it('the comment stripper leaves strings alone and removes both comment kinds', () => {
    expect(squash(stripComments("a // x\nb /* y */ c 'p//q' \"r/*s*/\" `t//u`"))).toBe("a b c 'p//q' \"r/*s*/\" `t//u`");
  });
});

// ------------------------------------------------------------------------------------------------
// MUTATION CONTROLS (permanent): each mutant is applied to the FE source TEXT in memory and the pin
// checker must report it. The "d" variants keep the ORIGINAL line alive inside a comment, which is the
// shape that fooled the first pin checker (a substring match found the commented original).
// ------------------------------------------------------------------------------------------------
const M9_LINE = 'const clip = clipVariants(defForSide(w), attackerState)[pickedAtkVar];';
const M12_LINE = 'const clip = clipVariants(d, atk)[vi];';
const M13_LINE = 'contactList.forEach((contactAt, i) => {';

function mutate(src: string, original: string, replacement: string, keepOriginalInComment: boolean): string {
  expect(countOf(src, original)).toBe(1); // the line really exists exactly once in the live source
  return src.replace(original, keepOriginalInComment ? `${replacement} // ${original}` : replacement);
}

describe('GOLDEN mutation controls: the pin checker catches M9, M12, M13, their d-variants and R4', () => {
  const live = feSource();
  const afterMarker = (m: string, offset: number): boolean => offset > live.indexOf(EFFECT_MARKER) && m.length > 0;

  it('control: the live source is clean (so every detection below is caused by the mutation)', () => {
    expect(fePinProblems(live)).toEqual([]);
    expect(reducedBranchProblems(live)).toEqual([]);
  });

  const cases: ReadonlyArray<readonly [string, string, string]> = [
    ['M9', M9_LINE, 'const clip = clipVariants(defForSide(w), attackerState)[0];'],
    ['M12', M12_LINE, 'const clip = clipVariants(d, atk)[0];'],
    ['M13', M13_LINE, 'contactList.slice(0, 1).forEach((contactAt, i) => {'],
  ];
  for (const [name, original, replacement] of cases) {
    it(`${name}: plain mutation is detected`, () => {
      const problems = fePinProblems(mutate(live, original, replacement, false));
      expect(problems.some((p) => p.startsWith('missing') && p.includes(original))).toBe(true);
    });
    it(`${name}d: mutation with the original line kept in a comment is detected`, () => {
      const mutated = mutate(live, original, replacement, true);
      expect(mutated).toContain(`// ${original}`); // the decoy is really there
      const problems = fePinProblems(mutated);
      expect(problems.some((p) => p.startsWith('missing') && p.includes(original))).toBe(true);
    });
  }

  it('a duplicated live line (mutated copy added next to the original) is detected as not-exactly-once', () => {
    const dup = live.replace(M9_LINE, `${M9_LINE} ${M9_LINE.replace('[pickedAtkVar]', '[0]')} ${M9_LINE}`);
    expect(fePinProblems(dup).some((p) => p.startsWith('duplicated') && p.includes(M9_LINE))).toBe(true);
  });

  it('a pin that exists only OUTSIDE the choreography effect does not count', () => {
    const outside = live.replace(M12_LINE, '/* removed */').replace(EFFECT_MARKER, `${M12_LINE}\n${EFFECT_MARKER}`);
    expect(fePinProblems(outside).some((p) => p.startsWith('missing') && p.includes(M12_LINE))).toBe(true);
  });

  it('R4: a timer injected into the reduced branch is detected', () => {
    const r4 = live.replace(/if \(reduced\) \{/g, (m, offset: number) =>
      afterMarker(m, offset) ? `${m} at(() => dispatchFx({ hitstop: true }), 50);` : m,
    );
    expect(r4).not.toBe(live);
    expect(reducedBranchProblems(r4).some((p) => p.includes('calls at('))).toBe(true);
  });

  it('R4b: a decoy `if (reduced) {` placed before the real one is detected (the first-match trap)', () => {
    const r4b = live.replace(EFFECT_MARKER, `${EFFECT_MARKER}\n    if (reduced) { }`);
    expect(reducedBranchProblems(r4b).some((p) => p.includes('occurs 2x'))).toBe(true);
    expect(fePinProblems(r4b).some((p) => p.startsWith('duplicated') && p.includes('if (reduced) {'))).toBe(true);
  });

  it('R4d: a timer that only appears in a comment inside the reduced branch is NOT a false alarm', () => {
    const r4d = live.replace(/if \(reduced\) \{/g, (m, offset: number) =>
      afterMarker(m, offset) ? `${m} // at(() => dispatchFx({}), 50);` : m,
    );
    expect(r4d).not.toBe(live);
    expect(reducedBranchProblems(r4d)).toEqual([]);
  });
});
