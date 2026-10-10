// THE G5 DIFF GUARD's classifier (AUDIO-SPEC r3 G5 rules 1-7, r3.1 errata E-M1 / E-M2 (rule 8), r3.1 FREEZE N1 / N2).
//
// PURE: it takes file texts (base and head) and returns, per rule, ok + findings. No fs, no git, no process: the
// command line (scripts/audio/diff-guard.mjs) reads git and the working tree and calls `classify`; the unit test
// (diffGuard.test.ts) feeds it fixtures, including every control the spec names. NOT imported by the app (rgc5 (b)
// asserts no app module imports src/audio/tooling/**), and outside the rgc5 (c) vocabulary scan, because this file
// must spell out the very lines it forbids.
//
// Self-contained on purpose (its only import is `typescript`), so node runs it directly by type stripping.
//
// THE RULES (rule numbers as in G5 / E-M1):
//   1  untouched files: every frozen file (the five money / outcome engine modules, and the CLI adds every file under
//      src/engine/** and src/characters/**) is byte-identical (EOL-normalised) between base and head.
//   2  every line REMOVED from fightProvider.ts byte-matches an entry of the frozen removable list (a multiset: each
//      entry may be consumed as often as it appears in it).
//   3  every line ADDED to fightProvider.ts, whitespace-trimmed, is one of exactly the WI-6 lines (each at most as often
//      as allowed) or a `//` comment line. Nothing else: no free-form wrapper, no blank line.
//   4  the forbidden-identifier regex (rgc5 (c), no exemptions) over every added fightProvider.ts line and over every
//      added line of every FightExperience.tsx hunk that touches audio or plan code (a hunk "touches" when one of its
//      added or removed lines matches AUDIO_HUNK_RE). Hunks are git's: 3 lines of context, overlapping ones merged.
//   5  frozen tables: the exported fightProvider.ts timing consts (*_MS), and every exported numeric/string const of
//      choreoConsts.ts plus every member of CHO, equal the frozen values.
//   7  call-site allowlist over the WHOLE FightExperience.tsx: every call of an audio / plan entry point matches one
//      frozen argument text (whitespace-normalised), and every free identifier of those texts is declared exactly once,
//      by a frozen declaration, and written only by frozen write statements.
//   8  declaration closure (E-M1, N1, N2) over the whole FightExperience.tsx with the TypeScript checker: seeded from
//      every identifier in the ACTUAL arguments of every entry-point call plus the frozen seed list, closed over the
//      declarations of every identifier found (stopping at imports; FE only) AND over every write to a closure
//      symbol (assignment, compound assignment, ++/--, `x.current =`, useState/useReducer setter calls) with the
//      conditions that control that write inside its function. The forbidden regex over every closure node (comments
//      stripped, strings kept) must find nothing.
//      Node granularity (N1): a destructured name contributes its BindingElement plus its destructure's initializer,
//      never its sibling bindings; a simple variable its VariableDeclaration; a function its declaration; a write its
//      own statement (or the expression body of the arrow it sits in) plus its controlling conditions.
//      AUDIO CALL SITES (WI-5b fix rounds 2 and 3): every call of an audio entry point seeds the closure with the
//      identifiers of its arguments and with EVERY condition that controls it: the enclosing if / ternary / && / loop /
//      switch conditions, every PRECEDING GUARD in each enclosing block (an `if` whose body returns / throws / breaks /
//      continues before the call's own statement), and the same again PAST every function boundary up to the site that
//      passes or registers the function (an effect body, an event-listener registration, a JSX attribute, a ternary
//      that picks the callback), following a NAMED function to each of its references. Controls R8a-R8f.
//      Rule 6 of G5 is "the controls", which live in the unit test.
//   9  (orchestrator ruling WI-5b-R4) FightExperience.tsx makes NO audio reference except a frozen allowlist: the literal hook call
//      `useGameAudio(toAudioView(ctl));` exactly once at the top of the component, the literal exchange statement, the provider and the
//      debug probe imports, and literal `data-sfx` attributes of frozen cues. Imports are resolved through the head file set (an import
//      whose graph reaches src/audio is an audio import). Rule 8 stays as defence in depth; rule 9 is the guarantee. See rule9().

import ts from 'typescript';

// ---- the shared vocabulary -------------------------------------------------------------------------------------------

/** rgc5Audio (c): the forbidden-identifier regex (case-insensitive). */
export const FORBIDDEN_RE = /lamports|stake|payout|multBps|balance|streak|receipt|settle|committed|bigint|\d+n\b/i;
const FORBIDDEN_RE_G = new RegExp(FORBIDDEN_RE.source, 'gi');
/** G5 rule 4: a hunk touches audio or plan code when one of its added or removed lines matches this. */
// (WI-5b-R4: the hook line and the data-sfx attributes are NOT added here: rule 9 makes both byte-literal, so a line scan adds nothing,
// and the E-M2 matrix's exact rule sets stay comparable across rounds.)
export const AUDIO_HUNK_RE = /\b(play[A-Z]\w*|scheduleCue|useExchangeAudio|useAudioDirector|useVideoFrameSampler|bindSoundset|exchangeFactsFrom|planExchange|ExchangeConductor|pickVariant)\b/;

/** Rule 8 (WI-5b fix round): the callees that make a call an AUDIO call site (WI-5b-R4: the hook and its view too). */
export const AUDIO_CALL_RE = /^(play[A-Z]\w*|scheduleCue|recommitCue|recommitChord|canRecommit|getAudioEngine|fireProviderCue|bindSoundset|useExchangeAudio|useAudioDirector|useGameAudio|toAudioView)$/;

export const FP = 'src/provider/fightProvider.ts';
export const FE = 'src/ui/FightExperience.tsx';
export const CHOREO = 'src/fight/choreoConsts.ts';
/** Rule 1's named files (G5). The CLI adds every file of src/engine/** and src/characters/**. */
export const FROZEN_FILES = Object.freeze([
  'src/engine/fightEngine.ts',
  'src/engine/fightAi.ts',
  'src/engine/fightCampaign.ts',
  'src/engine/fightStakes.ts',
  'src/engine/secureRng.ts',
]);

// ---- rule 2: the frozen removable fightProvider.ts lines (byte-exact, b795392 = 5f5f302 for these lines) ---------------

export const REMOVABLE_FP_LINES: readonly string[] = Object.freeze([
  // the five impact import names (FP:20-34)
  '  playClash,',
  '  playHitBlock,',
  '  playHitStrike,',
  '  playHitThrow,',
  '  playKo,',
  // outcomeSound (FP:449-465), 17 lines
  'function outcomeSound(outcome: ExchangeOutcome, roundEnding: boolean): void {',
  "  if (outcome.kind === 'clash') {",
  '    playClash();',
  '    return;',
  '  }',
  '  if (roundEnding) {',
  '    playKo();',
  '    return;',
  '  }',
  "  if (outcome.move === 'strike') {",
  '    playHitStrike();',
  "  } else if (outcome.move === 'throw') {",
  '    playHitThrow();',
  '  } else {',
  '    playHitBlock();',
  '  }',
  '}',
  // the resolve-time impact choice (FP:806-813), 8 lines
  '      // Absorb sound: a SHIELD soak reads as a deflection (the block tink), not a landed hit; a',
  '      // BULK soak looks like a normal hit draining the longer bar, so it keeps the normal hit',
  '      // sound. Zero-param audio either way (RG-C5).',
  "      if (absorbed && getCampaignNode(campaignNodeIdRef.current)?.defense?.kind === 'shield') {",
  '        playHitBlock();',
  '      } else {',
  '        outcomeSound(outcome, roundEnding);',
  '      }',
  // WI-6: the single `playVictory();` of the non-campaign match end (FP:868)
  '          playVictory();',
]);

// ---- rule 3: the only lines fightProvider.ts may gain (trimmed), with their maximum counts -----------------------------

export const ADDABLE_FP_LINES: Readonly<Record<string, number>> = Object.freeze({
  "if (next.matchOver === 'p1') playVictory();": 1,
  'else playDefeat();': 2,
  'playDefeat,': 1,
});

// ---- rule 2 (WI-6, ruling WI-5c 3): the SETTLE calls are byte-identical ------------------------------------------------

/** Every CODE line of fightProvider.ts that names settleMatch / settleCampaign (the two money settles, their call sites, the deps list
 *  that carries them), byte-exact and exactly this often: identical at b795392, 9858208 and a067083. A7 adds its lines right next to
 *  the two call sites, so this is the direct proof that the settles did not move (rules 2 + 3 prove it too, through the hunks). */
export const FROZEN_SETTLE_LINES: Readonly<Record<string, number>> = Object.freeze({
  "  const settleMatch = useCallback((winner: 'p1' | 'p2') => {": 1,
  '  const settleCampaign = useCallback((result: CampaignMatchResult) => {': 1,
  '              settleCampaign(result);': 1,
  '          settleMatch(next.matchOver);': 1,
  '    [schedule, beginPicking, startRoundIntro, setPhaseNow, setMatchStateNow, settleMatch, settleCampaign],': 1,
});
/** The code lines (comments excluded) of a provider text that name a settle, with their counts. */
export function settleLines(fp: string): Map<string, number> {
  const out = new Map<string, number>();
  for (const l of linesOf(fp)) {
    const t = l.trim();
    if (!/\bsettle(Match|Campaign)\b/.test(l) || t.startsWith('//') || t.startsWith('*') || t.startsWith('/*')) continue;
    out.set(l, (out.get(l) ?? 0) + 1);
  }
  return out;
}

/**
 * WI-6 (ruling WI-5c 3): the provider's EXPECTED diff against the pre-WI-5 base (b795392 = 9858208 for this file) is EXACTLY the frozen
 * removals (the 30 WI-5b impact lines + the one `playVictory();` A7 replaces) and the A7 additions (`playDefeat,` and the three
 * victory / defeat lines), each exactly as often: nothing missing, nothing extra, no comment. Against a base that already carries WI-5b
 * (a067083: no `outcomeSound` left to remove) the 30 impact lines are gone from the base, so the expected removal is WI-6's own
 * `playVictory();` alone. Rules 2 and 3 are UPPER bounds (they hold on either base); this is the equality (diffGuard.test, and the CLI's
 * `--exact`).
 */
export function exactProviderDiff(base: string, head: string): string[] {
  const out: string[] = [];
  const removed = new Map<string, number>();
  const added = new Map<string, number>();
  for (const h of hunksOf(lf(base), lf(head))) {
    for (const l of h.removed) removed.set(l, (removed.get(l) ?? 0) + 1);
    for (const l of h.added) added.set(l.trim(), (added.get(l.trim()) ?? 0) + 1);
  }
  const wantRemoved = new Map<string, number>();
  // the WI-5b impact block is already gone from this base: only WI-6's own removal (the LAST entry of REMOVABLE_FP_LINES) is expected
  const wi5bLanded = !lf(base).includes('function outcomeSound(');
  for (const l of wi5bLanded ? REMOVABLE_FP_LINES.slice(-1) : REMOVABLE_FP_LINES) wantRemoved.set(l, (wantRemoved.get(l) ?? 0) + 1);
  for (const [l, n] of wantRemoved) if ((removed.get(l) ?? 0) !== n) out.push(`expected removal ${JSON.stringify(l)} x${n}, found x${removed.get(l) ?? 0}`);
  for (const [l, n] of removed) if (!wantRemoved.has(l)) out.push(`unexpected removal ${JSON.stringify(l)} x${n}`);
  for (const [l, n] of Object.entries(ADDABLE_FP_LINES)) if ((added.get(l) ?? 0) !== n) out.push(`expected addition ${JSON.stringify(l)} x${n}, found x${added.get(l) ?? 0}`);
  for (const [l, n] of added) if (!(l in ADDABLE_FP_LINES)) out.push(`unexpected addition ${JSON.stringify(l)} x${n}`);
  return out;
}

// ---- rule 5: frozen tables (values of b795392) -------------------------------------------------------------------------

export const FROZEN_FP_TIMINGS: Readonly<Record<string, number>> = Object.freeze({
  SHOT_CLOCK_MS: 5000,
  CLOCK_TICK_INTERVAL_MS: 1000,
  VS_INTRO_MS: 1800,
  ROUND_BANNER_MS: 1200,
  ROUND_INTRO_SILENCE_MS: 350,
  FIGHT_BANNER_MS: 900,
  REVEAL_MS: 550,
  RESOLVE_MS: 1800,
  RESOLVE_HIT_MS: 2000,
  RESOLVE_KO_MS: 2400,
  ROUND_END_MS: 2000,
});
export const FROZEN_CHO: Readonly<Record<string, number | string>> = Object.freeze({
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
export const FROZEN_CHOREO_EXPORTS: Readonly<Record<string, number>> = Object.freeze({
  CLIP_RATE: 2,
  DEFAULT_CONTACT_MS: 1600,
  PLAN_RESOLVE_MS: 1800,
  PLAN_RESOLVE_HIT_MS: 2000,
  PLAN_RESOLVE_KO_MS: 2400,
  CLAMP_TAIL_MS: 40,
  WHOOSH_LEAD_MS: 60,
  EXERT_LEAD_MS: 250,
  KO_CALL_DELAY_MS: 150,
});

// ---- rule 7: the call-site allowlist (the REAL WI-4 shape: the plan is built by planExchange, then handed over) --------

export const ENTRY_POINTS = Object.freeze(['useExchangeAudio', 'useAudioDirector', 'exchangeFactsFrom', 'ExchangeConductor', 'planExchange']);
export const FROZEN_CALLS: Readonly<Record<string, readonly string[]>> = Object.freeze({
  useExchangeAudio: ['useExchangeAudio({ conductor, p1Id: p1Def.id as FighterId, p2Id: p2Def.id as FighterId })'],
  useAudioDirector: ['useAudioDirector({ phase, arenaId: effectiveArenaId, p1Id: p1Def.id as FighterId, p2Id: opponentIdOrNull, selectableIds: selectableFighterIds })'],
  exchangeFactsFrom: ['exchangeFactsFrom(matchState, lastOutcome, campaignAudioFacts, reduced, p1Def, p2Def)'],
  // WI-4 maker note: the conductor takes the plan by name; the i*H flag sits on planExchange.
  ExchangeConductor: ['new ExchangeConductor(plan, conductorDeps)'],
  planExchange: ['planExchange(facts, NO_PICKS)', 'planExchange(facts, picks, { accumulateHitstop: true })'],
});
/** Every free identifier of the frozen texts: its ONE frozen declaration (without `const`/`let`) and its frozen writes. */
export const FROZEN_DECLS: Readonly<Record<string, { decl: string; writes: readonly string[] }>> = Object.freeze({
  campaignAudioFacts: { decl: 'campaignAudioFacts = { absorbed: ctl.campaign.absorbed, defenseKind: campaignNode?.defense?.kind ?? null, guarded: ctl.campaign.guarded }', writes: [] },
  facts: { decl: 'facts = exchangeFactsFrom(matchState, lastOutcome, campaignAudioFacts, reduced, p1Def, p2Def)', writes: [] },
  conductor: { decl: 'conductor = new ExchangeConductor(plan, conductorDeps)', writes: [] },
  plan: { decl: 'plan: ExchangePlan', writes: ['plan = planExchange(facts, picks, { accumulateHitstop: true })'] },
  shape: { decl: 'shape = planExchange(facts, NO_PICKS)', writes: [] },
  picks: {
    decl: 'picks: TakePicks = NO_PICKS',
    writes: [
      'picks = { p1: pickVariant(clipVariants(p1Def, shape.clashState).length), p2: pickVariant(clipVariants(p2Def, shape.clashState).length) }',
      "picks = shape.attacker === 'p1' ? { p1: atkPick, p2: defPick } : { p1: defPick, p2: atkPick }",
    ],
  },
  atkPick: { decl: 'atkPick = pickVariant(clipVariants(defForSide(shape.attacker), shape.attackerState).length)', writes: [] },
  defPick: { decl: "defPick = shape.absorb === 'shield' ? 0 : pickVariant(clipVariants(defForSide(shape.defender), shape.defenderState).length)", writes: [] },
  NO_PICKS: { decl: 'NO_PICKS: TakePicks = { p1: 0, p2: 0 }', writes: [] },
  conductorDeps: {
    decl: 'conductorDeps: ConductorDeps = { now: () => performance.now(), setTimer: (fn, ms) => setTimeout(fn, ms), clearTimer: (h) => clearTimeout(h as ReturnType<typeof setTimeout>), }',
    writes: [],
  },
  // WI-8 (useAudioDirector); checked as soon as they exist
  selectableFighterIds: { decl: 'selectableFighterIds = selectableFighters.map((d) => d.id as FighterId)', writes: [] },
  opponentIdOrNull: { decl: "opponentIdOrNull = (phase === 'charSelect' ? null : (opponentId as FighterId))", writes: [] },
});
/** Rule 8's frozen seed list (E-M1 step 1), on top of the identifiers of the actual call arguments (N2). */
export const RULE8_SEEDS = Object.freeze([
  'reduced',
  'effectiveArenaId',
  'phase',
  'matchState',
  'lastOutcome',
  'conductor',
  'facts',
  'picks',
  'p1Def',
  'p2Def',
  'campaignAudioFacts',
  'opponentIdOrNull',
  'selectableFighterIds',
  'conductorDeps',
  'plan',
]);

// ---- small helpers -----------------------------------------------------------------------------------------------------

const lf = (s: string): string => s.replace(/\r\n/g, '\n');
const linesOf = (s: string): string[] => {
  const t = lf(s);
  const out = t.split('\n');
  if (out.length && out[out.length - 1] === '') out.pop();
  return out;
};
/** Whitespace-normalised call text: every whitespace run removed (the texts compared have no meaningful spaces). */
export const normCall = (s: string): string => s.replace(/\s+/g, '');

export interface Hit {
  readonly where: string;
  readonly token: string;
  readonly text: string;
}
export function forbiddenHits(text: string, where: string): Hit[] {
  const out: Hit[] = [];
  for (const m of text.matchAll(FORBIDDEN_RE_G)) out.push({ where, token: m[0], text: text.trim().slice(0, 160) });
  return out;
}

// ---- a line diff (Myers, O((N+M)D)) and git-style hunks ------------------------------------------------------------------

export type Op = { t: '=' | '-' | '+'; a: number; b: number };

export function diffLines(a: readonly string[], b: readonly string[]): Op[] {
  const N = a.length;
  const M = b.length;
  const max = N + M;
  const off = max + 1;
  let v = new Int32Array(2 * max + 3);
  const trace: Int32Array[] = [];
  let found = false;
  for (let d = 0; d <= max && !found; d += 1) {
    trace.push(v.slice());
    const nv = v.slice();
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && v[off + k - 1] < v[off + k + 1]) ? v[off + k + 1] : v[off + k - 1] + 1;
      let y = x - k;
      while (x < N && y < M && a[x] === b[y]) {
        x += 1;
        y += 1;
      }
      nv[off + k] = x;
      if (x >= N && y >= M) {
        found = true;
        break;
      }
    }
    v = nv;
  }
  // backtrack
  const ops: Op[] = [];
  let x = N;
  let y = M;
  for (let d = trace.length - 1; d >= 0; d -= 1) {
    const vd = trace[d];
    const k = x - y;
    const prevK = k === -d || (k !== d && vd[off + k - 1] < vd[off + k + 1]) ? k + 1 : k - 1;
    const prevX = d === 0 ? 0 : vd[off + prevK];
    const prevY = prevX - prevK;
    while (x > prevX && y > prevY) {
      x -= 1;
      y -= 1;
      ops.push({ t: '=', a: x, b: y });
    }
    if (d > 0) {
      if (x === prevX) {
        y -= 1;
        ops.push({ t: '+', a: x, b: y });
      } else {
        x -= 1;
        ops.push({ t: '-', a: x, b: y });
      }
    }
  }
  return ops.reverse();
}

export interface Hunk {
  readonly added: string[];
  readonly removed: string[];
  /** 1-based head line of the first added line (or of the hunk's position). */
  readonly headLine: number;
}

/** git-style hunks: changes with up to 3 lines of context on each side; changes closer than 2*3 lines share a hunk. */
export function hunksOf(base: string, head: string, context = 3): Hunk[] {
  const ops = diffLines(linesOf(base), linesOf(head));
  const changed = ops.map((o, i) => (o.t === '=' ? -1 : i)).filter((i) => i >= 0);
  if (!changed.length) return [];
  const groups: Array<[number, number]> = [];
  let s = changed[0];
  let e = changed[0];
  for (const i of changed.slice(1)) {
    // equal ops strictly between e and i
    if (i - e - 1 <= 2 * context) e = i;
    else {
      groups.push([s, e]);
      s = i;
      e = i;
    }
  }
  groups.push([s, e]);
  const bl = linesOf(base);
  const hl = linesOf(head);
  return groups.map(([gs, ge]) => {
    const added: string[] = [];
    const removed: string[] = [];
    let headLine = -1;
    for (let i = gs; i <= ge; i += 1) {
      const o = ops[i];
      if (o.t === '+') {
        added.push(hl[o.b]);
        if (headLine < 0) headLine = o.b + 1;
      } else if (o.t === '-') removed.push(bl[o.a]);
    }
    if (headLine < 0) headLine = ops[gs].b + 1;
    return { added, removed, headLine };
  });
}

// ---- TypeScript helpers ------------------------------------------------------------------------------------------------

function parse(text: string, name: string): ts.SourceFile {
  return ts.createSourceFile(name, lf(text), ts.ScriptTarget.Latest, true, name.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
}

/** A literal value (number, string, negative number), or undefined for anything computed. */
function literalOf(e: ts.Expression | undefined): number | string | undefined {
  if (!e) return undefined;
  let x = e;
  while (ts.isAsExpression(x) || ts.isParenthesizedExpression(x) || ts.isSatisfiesExpression(x)) x = x.expression;
  if (ts.isNumericLiteral(x)) return Number(x.text);
  if (ts.isStringLiteralLike(x)) return x.text;
  if (ts.isPrefixUnaryExpression(x) && x.operator === ts.SyntaxKind.MinusToken && ts.isNumericLiteral(x.operand)) return -Number(x.operand.text);
  return undefined;
}

/** Top-level `export const NAME = <init>` of a file. */
function exportedConsts(sf: ts.SourceFile): Map<string, ts.Expression | undefined> {
  const out = new Map<string, ts.Expression | undefined>();
  for (const st of sf.statements) {
    if (!ts.isVariableStatement(st)) continue;
    if (!(ts.getModifiers(st) ?? []).some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) continue;
    for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name)) out.set(d.name.text, d.initializer);
  }
  return out;
}

/** The text of a node with every comment removed (string and template contents kept). */
function codeOnly(node: ts.Node, sf: ts.SourceFile): string {
  const text = node.getText(sf);
  const sc = ts.createScanner(ts.ScriptTarget.Latest, false, sf.languageVariant, text);
  let out = '';
  for (let k = sc.scan(); k !== ts.SyntaxKind.EndOfFileToken; k = sc.scan()) {
    if (k === ts.SyntaxKind.SingleLineCommentTrivia || k === ts.SyntaxKind.MultiLineCommentTrivia) continue;
    out += sc.getTokenText();
  }
  return out;
}

const lineOf = (sf: ts.SourceFile, n: ts.Node): number => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;

function calleeName(n: ts.Node): string | null {
  if (ts.isCallExpression(n)) {
    let e: ts.Expression = n.expression;
    while (ts.isParenthesizedExpression(e)) e = e.expression;
    if (ts.isIdentifier(e)) return e.text;
    if (ts.isPropertyAccessExpression(e)) return e.name.text;
    return null;
  }
  if (ts.isNewExpression(n)) {
    const e = n.expression;
    if (ts.isIdentifier(e)) return e.text;
    if (ts.isPropertyAccessExpression(e)) return e.name.text;
  }
  return null;
}

/** Every call / new of an entry point in the file. */
function entryCalls(sf: ts.SourceFile): Array<ts.CallExpression | ts.NewExpression> {
  const out: Array<ts.CallExpression | ts.NewExpression> = [];
  const visit = (n: ts.Node): void => {
    if ((ts.isCallExpression(n) || ts.isNewExpression(n)) && ENTRY_POINTS.includes(calleeName(n) ?? '')) {
      // a plain call `planExchange(...)` or `new ExchangeConductor(...)`; `ExchangeConductor(...)` without new also counts
      out.push(n);
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}

// ---- rule 7 -----------------------------------------------------------------------------------------------------------

export function rule7(feText: string): string[] {
  const sf = parse(feText, 'FightExperience.tsx');
  const out: string[] = [];
  const used = new Set<string>();
  for (const call of entryCalls(sf)) {
    const name = calleeName(call) as string;
    const text = normCall(call.getText(sf));
    const allowed = (FROZEN_CALLS[name] ?? []).map(normCall);
    if (!allowed.includes(text)) out.push(`L${lineOf(sf, call)}: ${name} call is not a frozen text: ${call.getText(sf).replace(/\s+/g, ' ').slice(0, 160)}`);
    for (const a of call.arguments ?? []) {
      const visit = (n: ts.Node): void => {
        if (ts.isIdentifier(n) && FROZEN_DECLS[n.text] && !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n)) used.add(n.text);
        if (ts.isShorthandPropertyAssignment(n) && FROZEN_DECLS[n.name.text]) used.add(n.name.text);
        ts.forEachChild(n, visit);
      };
      visit(a);
    }
  }
  // the frozen declarations are checked for every name that is used by an entry call, or declared at all
  const decls = new Map<string, ts.VariableDeclaration[]>();
  const writes = new Map<string, ts.BinaryExpression[]>();
  const visit = (n: ts.Node): void => {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && FROZEN_DECLS[n.name.text]) {
      const l = decls.get(n.name.text) ?? [];
      l.push(n);
      decls.set(n.name.text, l);
    }
    if (ts.isBinaryExpression(n) && n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && n.operatorToken.kind <= ts.SyntaxKind.LastAssignment) {
      let root: ts.Expression = n.left;
      while (ts.isPropertyAccessExpression(root) || ts.isElementAccessExpression(root) || ts.isParenthesizedExpression(root)) root = root.expression;
      if (ts.isIdentifier(root) && FROZEN_DECLS[root.text]) {
        const l = writes.get(root.text) ?? [];
        l.push(n);
        writes.set(root.text, l);
      }
    }
    if ((ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) && (n.operator === ts.SyntaxKind.PlusPlusToken || n.operator === ts.SyntaxKind.MinusMinusToken)) {
      if (ts.isIdentifier(n.operand) && FROZEN_DECLS[n.operand.text]) out.push(`L${lineOf(sf, n)}: ${n.operand.text} is incremented/decremented (no frozen write)`);
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  for (const name of new Set([...used, ...decls.keys()])) {
    const spec = FROZEN_DECLS[name];
    const ds = decls.get(name) ?? [];
    if (ds.length !== 1) out.push(`${name}: declared ${ds.length}x (need exactly 1 frozen declaration)`);
    for (const d of ds) if (normCall(d.getText(sf)) !== normCall(spec.decl)) out.push(`L${lineOf(sf, d)}: ${name} declaration is not the frozen text: ${d.getText(sf).replace(/\s+/g, ' ').slice(0, 160)}`);
    for (const w of writes.get(name) ?? []) {
      if (!spec.writes.map(normCall).includes(normCall(w.getText(sf)))) out.push(`L${lineOf(sf, w)}: ${name} is written by a non-frozen statement: ${w.getText(sf).replace(/\s+/g, ' ').slice(0, 160)}`);
    }
  }
  return out;
}

// ---- rule 8 -----------------------------------------------------------------------------------------------------------

function checkerFor(feText: string, name = 'FightExperience.tsx'): { sf: ts.SourceFile; checker: ts.TypeChecker } {
  const fileName = `/virtual/${name.replace(/^.*\//, '')}`;
  const sf = ts.createSourceFile(fileName, lf(feText), ts.ScriptTarget.Latest, true, fileName.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const options: ts.CompilerOptions = { noLib: true, noResolve: true, jsx: ts.JsxEmit.Preserve, target: ts.ScriptTarget.Latest, allowJs: false, types: [] };
  const host: ts.CompilerHost = {
    getSourceFile: (f) => (f === fileName ? sf : undefined),
    getDefaultLibFileName: () => '/virtual/lib.d.ts',
    writeFile: () => undefined,
    getCurrentDirectory: () => '/virtual',
    getCanonicalFileName: (f) => f,
    useCaseSensitiveFileNames: () => true,
    getNewLine: () => '\n',
    fileExists: (f) => f === fileName,
    readFile: (f) => (f === fileName ? sf.text : undefined),
    directoryExists: () => true,
    getDirectories: () => [],
  };
  const program = ts.createProgram({ rootNames: [fileName], options, host });
  return { sf: program.getSourceFile(fileName) as ts.SourceFile, checker: program.getTypeChecker() };
}

/** True for an identifier that NAMES something rather than referencing a value (property names, keys, types, labels). */
function isNamePosition(id: ts.Identifier): boolean {
  const p = id.parent;
  if (!p) return true;
  if (ts.isPropertyAccessExpression(p) && p.name === id) return true;
  if (ts.isQualifiedName(p) && p.right === id) return true;
  if (ts.isPropertyAssignment(p) && p.name === id) return true;
  if (ts.isBindingElement(p) && p.propertyName === id) return true;
  if (ts.isJsxAttribute(p)) return true;
  if (ts.isLabeledStatement(p) || ts.isBreakOrContinueStatement(p)) return true;
  if (ts.isPropertySignature(p) || ts.isPropertyDeclaration(p) || ts.isMethodDeclaration(p) || ts.isMethodSignature(p)) return p.name === id;
  for (let n: ts.Node | undefined = p; n; n = n.parent) {
    if (ts.isTypeNode(n) && !ts.isTypeQueryNode(n)) return true;
    if (ts.isExpression(n) || ts.isStatement(n)) break;
  }
  return false;
}

const isFunctionLike = (n: ts.Node): boolean =>
  ts.isArrowFunction(n) || ts.isFunctionExpression(n) || ts.isFunctionDeclaration(n) || ts.isMethodDeclaration(n) || ts.isConstructorDeclaration(n) || ts.isGetAccessor(n) || ts.isSetAccessor(n);

/** The node a declaration contributes to the closure (N1 granularity), plus extra nodes (a destructure's initializer). */
function declNodes(d: ts.Declaration): ts.Node[] {
  if (ts.isBindingElement(d)) {
    let root: ts.Node = d;
    while (root.parent && (ts.isBindingElement(root.parent) || ts.isObjectBindingPattern(root.parent) || ts.isArrayBindingPattern(root.parent))) root = root.parent;
    const vd = root.parent;
    const out: ts.Node[] = [d];
    if (vd && ts.isVariableDeclaration(vd) && vd.initializer) out.push(vd.initializer);
    if (vd && ts.isParameter(vd) && vd.initializer) out.push(vd.initializer);
    return out;
  }
  return [d];
}

export interface ClosureReport {
  readonly hits: Hit[];
  readonly nodes: number;
  readonly symbols: number;
  readonly seeds: string[];
  readonly writes: number;
  /** Audio call sites whose arguments and controlling conditions seeded the closure (WI-5b fix round). */
  readonly audioCalls: number;
  /** Conditions (controls + preceding guards, past function boundaries) the audio call sites contributed (fix round 3). */
  readonly audioGuards: number;
  /** "L<line>: <first 100 chars>" of every closure node, sorted by line: what the scan actually read. */
  readonly nodeList: string[];
}

export function rule8(feText: string): ClosureReport {
  const { sf, checker } = checkerFor(feText);
  // symbol -> every identifier that references it (for the write scan)
  const refs = new Map<ts.Symbol, ts.Identifier[]>();
  const allIds: ts.Identifier[] = [];
  const collect = (n: ts.Node): void => {
    if (ts.isIdentifier(n)) allIds.push(n);
    ts.forEachChild(n, collect);
  };
  collect(sf);
  const symOf = (id: ts.Identifier): ts.Symbol | undefined => {
    if (ts.isShorthandPropertyAssignment(id.parent) && id.parent.name === id) return checker.getShorthandAssignmentValueSymbol(id.parent);
    return checker.getSymbolAtLocation(id);
  };
  for (const id of allIds) {
    const s = symOf(id);
    if (!s) continue;
    const l = refs.get(s) ?? [];
    l.push(id);
    refs.set(s, l);
  }

  const nodes = new Set<ts.Node>();
  const seen = new Set<ts.Symbol>();
  const queue: ts.Symbol[] = [];
  const seedNames: string[] = [];
  const enqueue = (s: ts.Symbol | undefined): void => {
    if (s && !seen.has(s)) {
      seen.add(s);
      queue.push(s);
    }
  };
  const followIdentifiersIn = (node: ts.Node): void => {
    const visit = (n: ts.Node): void => {
      if (ts.isIdentifier(n) && !isNamePosition(n)) enqueue(symOf(n));
      ts.forEachChild(n, visit);
    };
    visit(node);
  };
  const addNode = (n: ts.Node): void => {
    if (nodes.has(n)) return;
    nodes.add(n);
    followIdentifiersIn(n);
  };

  // SEEDS (N2): every identifier in the actual arguments of every entry-point call, plus the frozen list by name
  for (const call of entryCalls(sf)) {
    for (const a of call.arguments ?? []) {
      const visit = (n: ts.Node): void => {
        if (ts.isIdentifier(n) && !isNamePosition(n)) {
          const s = symOf(n);
          if (s) seedNames.push(n.text);
          enqueue(s);
        }
        ts.forEachChild(n, visit);
      };
      visit(a);
    }
  }
  for (const id of allIds) {
    if (!RULE8_SEEDS.includes(id.text)) continue;
    const p = id.parent;
    const isDecl = (ts.isVariableDeclaration(p) || ts.isBindingElement(p) || ts.isFunctionDeclaration(p)) && (p as ts.NamedDeclaration).name === id;
    if (isDecl) {
      seedNames.push(id.text);
      enqueue(symOf(id));
    }
  }

  // the write sites of a symbol (N1)
  const writeSites = (s: ts.Symbol): ts.Node[] => {
    const out: ts.Node[] = [];
    for (const id of refs.get(s) ?? []) {
      // assignment / compound assignment whose left side is rooted at the symbol
      let top: ts.Node = id;
      while (top.parent && (ts.isPropertyAccessExpression(top.parent) || ts.isElementAccessExpression(top.parent) || ts.isParenthesizedExpression(top.parent)) && (top.parent as ts.PropertyAccessExpression).expression === top) top = top.parent;
      const p = top.parent;
      if (p && ts.isBinaryExpression(p) && p.left === top && p.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && p.operatorToken.kind <= ts.SyntaxKind.LastAssignment) out.push(p);
      else if (p && (ts.isPrefixUnaryExpression(p) || ts.isPostfixUnaryExpression(p)) && (p.operator === ts.SyntaxKind.PlusPlusToken || p.operator === ts.SyntaxKind.MinusMinusToken)) out.push(p);
    }
    // useState / useReducer: element 0 is the state, element 1 its setter; every call of the setter writes the state
    for (const d of s.declarations ?? []) {
      if (!ts.isBindingElement(d) || !ts.isArrayBindingPattern(d.parent)) continue;
      const pattern = d.parent;
      if (pattern.elements.indexOf(d) !== 0) continue;
      const vd = pattern.parent;
      if (!ts.isVariableDeclaration(vd) || !vd.initializer || !ts.isCallExpression(vd.initializer)) continue;
      const callee = calleeName(vd.initializer);
      if (callee !== 'useState' && callee !== 'useReducer') continue;
      const setter = pattern.elements[1];
      if (!setter || !ts.isBindingElement(setter) || !ts.isIdentifier(setter.name)) continue;
      const ss = checker.getSymbolAtLocation(setter.name);
      for (const id of (ss && refs.get(ss)) ?? []) {
        const call = id.parent;
        if (call && ts.isCallExpression(call) && call.expression === id) out.push(call);
      }
    }
    return out;
  };
  /** A write's own statement (or the arrow expression body it is), plus every condition controlling it inside its function. */
  const writeNodes = (w: ts.Node): ts.Node[] => {
    const out: ts.Node[] = [];
    let stmt: ts.Node = w;
    while (stmt.parent && !ts.isBlock(stmt.parent) && !ts.isSourceFile(stmt.parent) && !ts.isCaseClause(stmt.parent) && !ts.isDefaultClause(stmt.parent) && !ts.isModuleBlock(stmt.parent) && !(ts.isArrowFunction(stmt.parent) && stmt.parent.body === stmt) && !ts.isIfStatement(stmt.parent)) {
      stmt = stmt.parent;
    }
    out.push(stmt);
    for (let child: ts.Node = w, n: ts.Node | undefined = w.parent; n && !isFunctionLike(n); child = n, n = n.parent) {
      if (ts.isIfStatement(n) && child !== n.expression) out.push(n.expression);
      else if (ts.isConditionalExpression(n) && child !== n.condition) out.push(n.condition);
      else if (ts.isBinaryExpression(n) && child === n.right && [ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(n.operatorToken.kind)) out.push(n.left);
      else if ((ts.isWhileStatement(n) || ts.isDoStatement(n)) && child !== n.expression) out.push(n.expression);
      else if (ts.isForStatement(n) && n.condition && child !== n.condition) out.push(n.condition);
      else if (ts.isSwitchStatement(n) && child !== n.expression) out.push(n.expression);
      else if (ts.isCaseClause(n)) out.push(n.expression);
    }
    return out;
  };

  // AUDIO CALL SITES (WI-5b fix round, second-opinion HIGH; fix round 3, verifier MAJOR): every audio call in the file (any play*(),
  // the scheduler, the engine, the soundsets, the glue hooks) seeds the closure with the identifiers of its arguments AND with every
  // condition that controls it. Without this, `const hot = ctl.balance > base;` in a non-audio hunk plus `if (hot) playPickTick();`
  // in another passed every rule: rule 4 scans only the hunk lines, and `hot` was in no entry call. Round 2 took only the ANCESTOR
  // conditions inside the call's own function; the surviving bypasses were a preceding GUARD (`if (hot) return;` before the call,
  // R8c), a guard on the effect that REGISTERS the listener (`if (phase !== 'charSelect' || hot) return undefined;`, R8d), and a
  // ternary that picks the callback (`hot ? () => playX() : noop`, R8e). `controlsOf` therefore adds the preceding guards of every
  // enclosing block and keeps walking past function boundaries to the registration site, following a named function to each of its
  // references. The arguments are FOLLOWED, not scanned as text (an argument text is rule 4's and rule 7's), so control (iii) keeps
  // exactly {4, 7}.
  // WI-5b-R4: an element carrying `data-sfx` is an audio SITE too (the hook sounds its selection): the conditions that decide whether it
  // is rendered at all (`{hot && <div data-sfx="pickTick">}`) are scanned like a play call's (defence in depth behind rule 9).
  const audioCalls: Array<ts.CallExpression | ts.JsxElement | ts.JsxSelfClosingElement> = [];
  const hasSfx = (el: ts.JsxOpeningElement | ts.JsxSelfClosingElement): boolean =>
    el.attributes.properties.some((p) => ts.isJsxAttribute(p) && ts.isIdentifier(p.name) && p.name.text === 'data-sfx');
  const findAudio = (n: ts.Node): void => {
    if (ts.isCallExpression(n) && AUDIO_CALL_RE.test(calleeName(n) ?? '')) audioCalls.push(n);
    else if (ts.isJsxElement(n) && hasSfx(n.openingElement)) audioCalls.push(n);
    else if (ts.isJsxSelfClosingElement(n) && hasSfx(n)) audioCalls.push(n);
    ts.forEachChild(n, findAudio);
  };
  findAudio(sf);
  /** True when the statement contains a return / throw / break / continue outside any nested function (a GUARD when it is an `if`). */
  const hasJump = (st: ts.Node): boolean => {
    let found = false;
    const visit = (x: ts.Node): void => {
      if (found) return;
      if (ts.isReturnStatement(x) || ts.isThrowStatement(x) || ts.isBreakStatement(x) || ts.isContinueStatement(x)) {
        found = true;
        return;
      }
      if (x !== st && isFunctionLike(x)) return;
      ts.forEachChild(x, visit);
    };
    visit(st);
    return found;
  };
  const statementsOf = (n: ts.Node): ts.NodeArray<ts.Statement> | null =>
    ts.isBlock(n) || ts.isModuleBlock(n) || ts.isSourceFile(n) || ts.isCaseClause(n) || ts.isDefaultClause(n) ? n.statements : null;
  /** Every condition controlling `start`, past function boundaries, through named-function references (see the note above). */
  const controlsOf = (start: ts.Node, out: Set<ts.Node>, seen: Set<ts.Node>): void => {
    if (seen.has(start)) return;
    seen.add(start);
    for (let child: ts.Node = start, n: ts.Node | undefined = start.parent; n; child = n, n = n.parent) {
      if (ts.isIfStatement(n) && child !== n.expression) out.add(n.expression);
      else if (ts.isConditionalExpression(n) && child !== n.condition) out.add(n.condition);
      else if (ts.isBinaryExpression(n) && child === n.right && [ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(n.operatorToken.kind)) out.add(n.left);
      else if ((ts.isWhileStatement(n) || ts.isDoStatement(n)) && child !== n.expression) out.add(n.expression);
      else if (ts.isForStatement(n) && n.condition && child !== n.condition) out.add(n.condition);
      else if (ts.isSwitchStatement(n) && child !== n.expression) out.add(n.expression);
      else if (ts.isCaseClause(n) && child !== n.expression) out.add(n.expression);
      const stmts = statementsOf(n);
      if (stmts) {
        for (const st of stmts) {
          if (st === child) break;
          if (ts.isIfStatement(st) && hasJump(st)) out.add(st.expression);
        }
      }
      if (isFunctionLike(n)) {
        // a NAMED function: every reference is a site that passes or registers it; an inline one reaches its site by parentage
        let name: ts.Identifier | undefined;
        if (ts.isFunctionDeclaration(n) && n.name) name = n.name;
        else if (n.parent && ts.isVariableDeclaration(n.parent) && ts.isIdentifier(n.parent.name) && n.parent.initializer === n) name = n.parent.name;
        if (name) {
          const s = checker.getSymbolAtLocation(name);
          for (const ref of (s && refs.get(s)) ?? []) if (ref !== name) controlsOf(ref, out, seen);
        }
      }
    }
  };
  let audioGuards = 0;
  for (const call of audioCalls) {
    if (ts.isCallExpression(call)) for (const a of call.arguments) followIdentifiersIn(a);
    const conds = new Set<ts.Node>();
    controlsOf(call, conds, new Set());
    audioGuards += conds.size;
    for (const cond of conds) addNode(cond);
  }

  let writes = 0;
  while (queue.length) {
    const s = queue.shift() as ts.Symbol;
    for (const d of s.declarations ?? []) {
      if (d.getSourceFile() !== sf) continue; // FE only
      if (ts.isImportSpecifier(d) || ts.isImportClause(d) || ts.isNamespaceImport(d) || ts.isImportEqualsDeclaration(d)) continue; // stops at imports
      for (const n of declNodes(d)) addNode(n);
    }
    for (const w of writeSites(s)) {
      writes += 1;
      for (const n of writeNodes(w)) addNode(n);
    }
  }

  const hits: Hit[] = [];
  for (const n of nodes) hits.push(...forbiddenHits(codeOnly(n, sf), `L${lineOf(sf, n)}`));
  const nodeList = [...nodes]
    .map((n) => ({ line: lineOf(sf, n), t: codeOnly(n, sf).replace(/\s+/g, ' ').slice(0, 100) }))
    .sort((a, b) => a.line - b.line)
    .map((x) => `L${x.line}: ${x.t}`);
  return { hits, nodes: nodes.size, symbols: seen.size, seeds: [...new Set(seedNames)].sort(), writes, nodeList, audioCalls: audioCalls.length, audioGuards };
}

// ---- rule 9 (orchestrator ruling WI-5b-R4: RG-C5 by ARCHITECTURE, not by flow tracing) ------------------------------------
//
// Rounds 2 and 3 patched rule 8 one syntax shape at a time (an early return, a guarded registration, a ternary callback, a named
// callback, a function passed as a value, a wrapper helper, a bare block, try/finally, an imported helper) and it never converged.
// Rule 9 does not trace flow. It forbids FightExperience.tsx to reach the audio layer at all, except through a FROZEN allowlist,
// each entry reviewed per item:
//   (a) IMPORTS. Every import of FE is resolved; a module whose static import graph reaches src/audio/** ("audio-reaching") may only
//       be imported by a byte-frozen import line (FROZEN_AUDIO_IMPORTS). Packages: only FROZEN_PACKAGES. No dynamic import(), no
//       require(), no `export ... from`. An import that cannot be resolved is a finding (the guard cannot see past it).
//   (b) REFERENCES. Every identifier that resolves (TypeScript checker) to an allowlisted audio-reaching import may appear only where
//       its entry allows: useGameAudio / toAudioView only inside THE hook statement, useExchangeAudio / FighterId only inside THE
//       exchange statement; the provider (its own audio is frozen by rules 2-3) and the debug probe (measurement only, its import graph
//       frozen by (f)) anywhere. A reference to anything else imported from an audio-reaching module is a finding.
//   (c) THE HOOK. `useGameAudio(toAudioView(ctl));` byte-literal (whitespace-normalised), exactly once, as a statement directly in the
//       body of `function FightExperience`; its `ctl` is the single `const ctl = useFightController();` of that component, never
//       written (assignment, ++/--, delete), and no statement in FE writes a field toAudioView reads (phase, mode, playerPick, locked)
//       or calls Object.assign / defineProperty / defineProperties / setPrototypeOf / Reflect.set / Reflect.defineProperty /
//       Reflect.deleteProperty.
//   (d) THE EXCHANGE. `const stopAudio = useExchangeAudio({ conductor, p1Id: p1Def.id as FighterId, p2Id: p2Def.id as FighterId });`
//       byte-literal, exactly once (closed argument type, rgc5 (d); its identifiers are rules 7 and 8's).
//   (e) DATA-SFX. A token containing "sfx" (identifier, string, template, regex; comments are not tokens) may only be the JSX attribute
//       name `data-sfx` on an intrinsic element with no spread attribute, whose initializer is a STRING LITERAL naming a frozen cue
//       (FROZEN_SFX_CUES), and there are exactly FROZEN_SFX_SITES of them. FE may not write DOM attributes at all (setAttribute,
//       setAttributeNS, toggleAttribute, removeAttribute, dataset), so no attribute the audio layer reads can be set off the JSX.
//   (h) THE CONTROL (WI-7). The player's sound control is `<AudioPrefsControl />` (src/audio/AudioPrefsControl.tsx): imported by the frozen
//       line, referenced exactly once, as that byte-literal prop-less self-closing element, a DIRECT child (no `{cond && ...}`, no fragment, no
//       wrapper) of the byte-literal viewport root `<div className="fr-viewport" data-phase={phase}>` that `FightExperience` returns. The
//       component has no inputs, so nothing the game knows can reach it; no condition, prop, wrapper or early `return` of FightExperience can hide,
//       dim or vary it (that root is its only own return).
//   (j) THE DIRECTOR (WI-8). `useAudioDirector({ phase, arenaId: effectiveArenaId, p1Id: p1Def.id as FighterId, p2Id: opponentIdOrNull,
//       selectableIds: selectableFighterIds });` byte-literal, exactly once, as a statement directly in the body of `function FightExperience`
//       (its argument text is also rule 7's; its free identifiers rules 7 and 8's). The import is the frozen line. The TYPE `FighterId` (from the
//       exchange import) may appear inside the exchange statement, inside the director statement, and inside the two frozen declaration
//       statements of `selectableFighterIds` / `opponentIdOrNull` (FROZEN_DECLS), nowhere else. Repo-wide, directorSourceScan pins the
//       director's two scene functions to (phase, arenaId) and the glue hook's imports, argument type and single update call.
//   (f) NO SIDE DOOR. No `<audio>` element; no AudioContext / webkitAudioContext / HTMLAudioElement / Audio / Howl / __standoffAudio
//       token; no element access on window / globalThis / self. The debug probe's import graph is exactly FROZEN_PROBE_GRAPH (it can
//       never reach a module that makes a sound).
// Over-strictness is accepted (ruling): a legitimate new entry point is a reviewed change of these frozen tables.

export const FROZEN_PACKAGES = Object.freeze(['react']);
/** spec -> the exact (whitespace-normalised) import line, and how its names may be used. */
export const FROZEN_AUDIO_IMPORTS: Readonly<Record<string, { line: string; use: 'hook' | 'exchange' | 'free' | 'control' | 'director' }>> = Object.freeze({
  // WI-8: the music and ambience director's glue hook; its one call is pinned by (j) below
  './useAudioDirector': { line: "import { useAudioDirector } from './useAudioDirector';", use: 'director' },
  '../audio/gameAudio': { line: "import { toAudioView, useGameAudio } from '../audio/gameAudio';", use: 'hook' },
  // WI-7: the prop-less sound control; its one reference is pinned by (h) below
  '../audio/AudioPrefsControl': { line: "import { AudioPrefsControl } from '../audio/AudioPrefsControl';", use: 'control' },
  './useExchangeAudio': { line: "import { useExchangeAudio, type FighterId } from './useExchangeAudio';", use: 'exchange' },
  // the provider: its own sound calls are frozen line-by-line by rules 2-3; FE takes its controller and three timing consts
  '../provider/fightProvider': { line: "import { RESOLVE_HIT_MS, RESOLVE_KO_MS, RESOLVE_MS, useFightController } from '../provider/fightProvider';", use: 'free' },
  // the WI-3 debug probe: it RECORDS beats under ?audiodebug=1 on a dev build (null otherwise); it makes no sound (graph frozen below)
  '../audio/debug/syncProbe': { line: "import { cssBeats, probeClip, syncProbe, type ProbeBeat, type ProbeBeginArgs, type ProbeClip, type ProbePath } from '../audio/debug/syncProbe';", use: 'free' },
});
export const HOOK_STATEMENT = 'useGameAudio(toAudioView(ctl));';
export const EXCHANGE_STATEMENT = 'const stopAudio = useExchangeAudio({ conductor, p1Id: p1Def.id as FighterId, p2Id: p2Def.id as FighterId });';
export const CTL_DECL = 'ctl = useFightController()';
/** (j) WI-8: the director statement (spec G5 rule 7's frozen call text, as a statement). */
export const DIRECTOR_STATEMENT = 'useAudioDirector({ phase, arenaId: effectiveArenaId, p1Id: p1Def.id as FighterId, p2Id: opponentIdOrNull, selectableIds: selectableFighterIds });';
/** (j) WI-8: the frozen declarations (FROZEN_DECLS) whose statements may name the type FighterId. */
export const DIRECTOR_FIGHTER_ID_DECLS = Object.freeze(['selectableFighterIds', 'opponentIdOrNull']);
/** (h) WI-7: the one allowed reference to the sound control, and the one element it may be a direct child of. */
export const CONTROL_ELEMENT = '<AudioPrefsControl />';
export const CONTROL_PARENT = '<div className="fr-viewport" data-phase={phase}>';
export const FROZEN_PROBE_GRAPH = Object.freeze(['src/audio/debug/debugFlags.ts', 'src/audio/debug/syncProbe.ts', 'src/fight/choreoConsts.ts']);
/** The fields toAudioView reads: no FE statement may write one. */
export const AUDIO_SOURCE_FIELDS = Object.freeze(['phase', 'mode', 'playerPick', 'locked']);
const SIDE_DOOR_RE = /AudioContext|HTMLAudioElement|^Audio$|^Howl|__standoffAudio/;
const ASSET_RE = /\.(css|svg|png|webp|jpe?g|json)$/i;

/** Resolve a relative module specifier from a repo-relative file against the supplied file set. */
function resolveIn(from: string, spec: string, files: Readonly<Record<string, string | null>>): string | null {
  const parts = from.split('/').slice(0, -1);
  for (const seg of spec.split('/')) {
    if (seg === '.' || seg === '') continue;
    if (seg === '..') parts.pop();
    else parts.push(seg);
  }
  const base = parts.join('/');
  if (ASSET_RE.test(base)) return base;
  for (const c of [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`]) if (typeof files[c] === 'string') return c;
  return null;
}

/** The static + dynamic import graph of `start` within `files` (relative specifiers only), and the specifiers it could not resolve. */
export function importGraph(start: string, files: Readonly<Record<string, string | null>>): { reached: string[]; unresolved: string[] } {
  const seen = new Set<string>([start]);
  const unresolved: string[] = [];
  const queue = [start];
  while (queue.length) {
    const f = queue.shift() as string;
    const text = files[f];
    if (typeof text !== 'string' || ASSET_RE.test(f)) continue;
    for (const imp of ts.preProcessFile(text, true, true).importedFiles) {
      if (!imp.fileName.startsWith('.')) continue;
      const r = resolveIn(f, imp.fileName, files);
      if (r === null) unresolved.push(`${f} -> ${imp.fileName}`);
      else if (!seen.has(r)) {
        seen.add(r);
        queue.push(r);
      }
    }
  }
  return { reached: [...seen].sort(), unresolved };
}
const reachesAudio = (g: { reached: string[] }): boolean => g.reached.some((p) => p.startsWith('src/audio/'));

export function rule9(feText: string, files: Readonly<Record<string, string | null>>): string[] {
  const out: string[] = [];
  const { sf, checker } = checkerFor(feText);
  const at = (n: ts.Node): string => `L${lineOf(sf, n)}`;
  const txt = (n: ts.Node): string => n.getText(sf).replace(/\s+/g, ' ').slice(0, 140);
  const symOf = (id: ts.Identifier): ts.Symbol | undefined =>
    ts.isShorthandPropertyAssignment(id.parent) && id.parent.name === id ? checker.getShorthandAssignmentValueSymbol(id.parent) : checker.getSymbolAtLocation(id);

  // (a) imports --------------------------------------------------------------------------------------------------------------
  const audioImports = new Map<ts.ImportDeclaration, { spec: string; allowed: (typeof FROZEN_AUDIO_IMPORTS)[string] | null }>();
  for (const st of sf.statements) {
    if (ts.isExportDeclaration(st) && st.moduleSpecifier) {
      out.push(`${at(st)}: \`export ... from\` in FE (a re-export can carry an audio entry point out of sight): ${txt(st)}`);
      continue;
    }
    if (!ts.isImportDeclaration(st) || !ts.isStringLiteral(st.moduleSpecifier)) continue;
    const spec = st.moduleSpecifier.text;
    if (!spec.startsWith('.')) {
      if (!FROZEN_PACKAGES.includes(spec)) out.push(`${at(st)}: package import '${spec}' is not on the frozen package list (${FROZEN_PACKAGES.join(', ')})`);
      continue;
    }
    const resolved = resolveIn(FE, spec, files);
    if (resolved === null) {
      out.push(`${at(st)}: import '${spec}' cannot be resolved against the supplied files (the guard cannot see past it)`);
      continue;
    }
    if (ASSET_RE.test(resolved)) continue;
    const g = importGraph(resolved, files);
    for (const u of g.unresolved) out.push(`${at(st)}: import '${spec}' reaches an unresolvable module (${u})`);
    if (!reachesAudio(g)) continue;
    const allowed = FROZEN_AUDIO_IMPORTS[spec] ?? null;
    audioImports.set(st, { spec, allowed });
    if (!allowed) out.push(`${at(st)}: '${spec}' reaches src/audio (${g.reached.filter((p) => p.startsWith('src/audio/')).slice(0, 3).join(', ')}) and is not on the frozen audio import list: ${txt(st)}`);
    else if (normCall(st.getText(sf)) !== normCall(allowed.line)) out.push(`${at(st)}: the import of '${spec}' is not the frozen line \`${allowed.line}\`: ${txt(st)}`);
  }
  const probe = importGraph('src/audio/debug/syncProbe.ts', files);
  if (probe.unresolved.length || probe.reached.join('|') !== FROZEN_PROBE_GRAPH.join('|')) {
    out.push(`the debug probe's import graph is not the frozen one (${FROZEN_PROBE_GRAPH.join(', ')}): ${probe.reached.join(', ')}${probe.unresolved.length ? `; unresolved ${probe.unresolved.join(', ')}` : ''}`);
  }

  // the HOOK and EXCHANGE statements, located through the checker (an alias or a shadow cannot pass for them)
  const importOf = (id: ts.Identifier): { decl: ts.ImportDeclaration; name: string } | null => {
    const s = symOf(id);
    for (const d of s?.declarations ?? []) {
      let decl: ts.Node | undefined;
      let name = '';
      if (ts.isImportSpecifier(d)) {
        decl = d.parent.parent.parent;
        name = (d.propertyName ?? d.name).text;
      } else if (ts.isImportClause(d)) {
        decl = d.parent;
        name = 'default';
      } else if (ts.isNamespaceImport(d)) {
        decl = d.parent.parent;
        name = '*';
      }
      if (decl && ts.isImportDeclaration(decl)) return { decl, name };
    }
    return null;
  };
  const allIds: ts.Identifier[] = [];
  const collect = (n: ts.Node): void => {
    if (ts.isIdentifier(n)) allIds.push(n);
    ts.forEachChild(n, collect);
  };
  collect(sf);
  const insideImport = (n: ts.Node): boolean => {
    for (let p: ts.Node | undefined = n; p; p = p.parent) if (ts.isImportDeclaration(p)) return true;
    return false;
  };
  const callsOf = (spec: string, name: string): ts.CallExpression[] =>
    allIds
      .filter((id) => !insideImport(id) && ts.isCallExpression(id.parent) && id.parent.expression === id)
      .filter((id) => {
        const o = importOf(id);
        return !!o && audioImports.get(o.decl)?.spec === spec && o.name === name;
      })
      .map((id) => id.parent as ts.CallExpression);

  // (c) the hook
  const hookCalls = callsOf('../audio/gameAudio', 'useGameAudio');
  let hookStmt: ts.Node | null = null;
  if (hookCalls.length !== 1) out.push(`useGameAudio is called ${hookCalls.length} time(s); the ruling demands exactly one \`${HOOK_STATEMENT}\``);
  for (const call of hookCalls) {
    const st = call.parent;
    const fn = st?.parent?.parent;
    const top = !!st && ts.isExpressionStatement(st) && ts.isBlock(st.parent) && !!fn && ts.isFunctionDeclaration(fn) && fn.name?.text === 'FightExperience';
    if (!ts.isExpressionStatement(st) || normCall(st.getText(sf)) !== normCall(HOOK_STATEMENT)) out.push(`${at(call)}: the hook call is not the byte-literal \`${HOOK_STATEMENT}\`: ${txt(st ?? call)}`);
    else if (!top) out.push(`${at(call)}: \`${HOOK_STATEMENT}\` is not a statement directly in the body of function FightExperience (a guard, a callback or a branch around it can condition it)`);
    else hookStmt = st;
    const arg = call.arguments[0];
    const inner = arg && ts.isCallExpression(arg) ? arg.arguments[0] : undefined;
    if (inner && ts.isIdentifier(inner)) {
      const s = symOf(inner);
      const decls = s?.declarations ?? [];
      const d = decls[0];
      const okDecl =
        decls.length === 1 && !!d && ts.isVariableDeclaration(d) && ts.isVariableDeclarationList(d.parent) && (d.parent.flags & ts.NodeFlags.Const) !== 0 && normCall(d.getText(sf)) === normCall(CTL_DECL);
      const initCallee = okDecl && d && ts.isVariableDeclaration(d) && d.initializer && ts.isCallExpression(d.initializer) && ts.isIdentifier(d.initializer.expression) ? d.initializer.expression : null;
      const fromProvider = initCallee ? audioImports.get(importOf(initCallee)?.decl as ts.ImportDeclaration)?.spec === '../provider/fightProvider' : false;
      if (!okDecl || !fromProvider) out.push(`${at(call)}: the hook's \`ctl\` is not the single \`const ${CTL_DECL};\` of the provider's controller (${decls.map((x) => txt(x)).join(' | ') || 'no declaration'})`);
      // never written
      for (const id of allIds) {
        if (symOf(id) !== s || id === inner) continue;
        let top2: ts.Node = id;
        while (top2.parent && (ts.isPropertyAccessExpression(top2.parent) || ts.isElementAccessExpression(top2.parent) || ts.isParenthesizedExpression(top2.parent)) && (top2.parent as ts.PropertyAccessExpression).expression === top2) top2 = top2.parent;
        const p = top2.parent;
        const written =
          (p && ts.isBinaryExpression(p) && p.left === top2 && p.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && p.operatorToken.kind <= ts.SyntaxKind.LastAssignment) ||
          (p && (ts.isPrefixUnaryExpression(p) || ts.isPostfixUnaryExpression(p)) && (p.operator === ts.SyntaxKind.PlusPlusToken || p.operator === ts.SyntaxKind.MinusMinusToken)) ||
          (p && ts.isDeleteExpression(p));
        if (written) out.push(`${at(id)}: the hook's \`ctl\` is written: ${txt(p as ts.Node)}`);
      }
    } else out.push(`${at(call)}: the hook's argument is not \`toAudioView(ctl)\``);
  }

  // (d) the exchange statement
  const exchCalls = callsOf('./useExchangeAudio', 'useExchangeAudio');
  let exchStmt: ts.Node | null = null;
  if (exchCalls.length !== 1) out.push(`useExchangeAudio is called ${exchCalls.length} time(s); exactly one \`${EXCHANGE_STATEMENT}\` is allowed`);
  for (const call of exchCalls) {
    const decl = call.parent;
    const stmt = decl && ts.isVariableDeclaration(decl) ? decl.parent?.parent : null;
    if (!stmt || !ts.isVariableStatement(stmt) || stmt.declarationList.declarations.length !== 1 || normCall(stmt.getText(sf)) !== normCall(EXCHANGE_STATEMENT)) {
      out.push(`${at(call)}: the exchange audio call is not the byte-literal \`${EXCHANGE_STATEMENT}\`: ${txt(stmt ?? call)}`);
    } else exchStmt = stmt;
  }

  // (j) the director statement
  const dirCalls = callsOf('./useAudioDirector', 'useAudioDirector');
  let dirStmt: ts.Node | null = null;
  if (dirCalls.length !== 1) out.push(`useAudioDirector is called ${dirCalls.length} time(s); exactly one \`${DIRECTOR_STATEMENT}\` is allowed (rule 9 (j))`);
  for (const call of dirCalls) {
    const st = call.parent;
    const fn = st?.parent?.parent;
    const top = !!st && ts.isExpressionStatement(st) && ts.isBlock(st.parent) && !!fn && ts.isFunctionDeclaration(fn) && fn.name?.text === 'FightExperience';
    if (!st || !ts.isExpressionStatement(st) || normCall(st.getText(sf)) !== normCall(DIRECTOR_STATEMENT)) out.push(`${at(call)}: the director call is not the byte-literal \`${DIRECTOR_STATEMENT}\`: ${txt(st ?? call)}`);
    else if (!top) out.push(`${at(call)}: \`${DIRECTOR_STATEMENT}\` is not a statement directly in the body of function FightExperience (a guard, a callback or a branch around it can condition it)`);
    else dirStmt = st;
  }
  // the frozen declaration statements that may name the type FighterId (their text is rule 7's FROZEN_DECLS)
  const fighterIdDecls: ts.Node[] = [];
  const findDecls = (n: ts.Node): void => {
    if (ts.isVariableStatement(n) && n.declarationList.declarations.length === 1) {
      const d = n.declarationList.declarations[0];
      if (ts.isIdentifier(d.name) && DIRECTOR_FIGHTER_ID_DECLS.includes(d.name.text) && normCall(d.getText(sf)) === normCall(FROZEN_DECLS[d.name.text].decl)) fighterIdDecls.push(n);
    }
    ts.forEachChild(n, findDecls);
  };
  findDecls(sf);

  // (h) the control: exactly one reference, the byte-literal prop-less element, a direct child of the viewport root FightExperience returns
  const controlRefs = allIds.filter((id) => {
    if (insideImport(id)) return false;
    const o = importOf(id);
    return !!o && audioImports.get(o.decl)?.spec === '../audio/AudioPrefsControl';
  });
  let controlEl: ts.Node | null = null;
  const controlImported = [...audioImports.values()].some((v) => v.spec === '../audio/AudioPrefsControl');
  if (controlImported && controlRefs.length !== 1) out.push(`AudioPrefsControl is referenced ${controlRefs.length} time(s); the ruling demands exactly one \`${CONTROL_ELEMENT}\``);
  if (!controlImported) out.push(`the sound control import is missing: \`${FROZEN_AUDIO_IMPORTS['../audio/AudioPrefsControl'].line}\``);
  for (const id of controlRefs) {
    const el = id.parent;
    if (!ts.isJsxSelfClosingElement(el) || el.tagName !== id || normCall(el.getText(sf)) !== normCall(CONTROL_ELEMENT)) {
      out.push(`${at(id)}: the sound control is not the byte-literal prop-less element \`${CONTROL_ELEMENT}\`: ${txt(el)}`);
      continue;
    }
    const root = el.parent;
    let up: ts.Node | undefined = root?.parent;
    while (up && ts.isParenthesizedExpression(up)) up = up.parent;
    const fn = up && ts.isReturnStatement(up) && ts.isBlock(up.parent) ? up.parent.parent : undefined;
    const rootOk = !!root && ts.isJsxElement(root) && normCall(root.openingElement.getText(sf)) === normCall(CONTROL_PARENT) && !!fn && ts.isFunctionDeclaration(fn) && fn.name?.text === 'FightExperience';
    // FightExperience has exactly ONE return of its own (nested functions excluded): an early `return` above it would skip the control in a branch
    const ownReturns = (n: ts.Node, depth = 0): number => {
      let c = ts.isReturnStatement(n) ? 1 : 0;
      ts.forEachChild(n, (k) => {
        if (!ts.isFunctionLike(k)) c += ownReturns(k, depth + 1);
      });
      return c;
    };
    if (rootOk && fn && ts.isFunctionDeclaration(fn) && fn.body && ownReturns(fn.body) !== 1) {
      out.push(`${at(el)}: FightExperience has ${ownReturns(fn.body)} return statements of its own; the control's root must be the ONE return (an early return skips the control in a branch)`);
    }
    if (!rootOk) out.push(`${at(el)}: \`${CONTROL_ELEMENT}\` is not a direct child of the viewport root \`${CONTROL_PARENT}\` that FightExperience returns (a condition, a wrapper or a fragment around it can hide or vary it): ${txt(el.parent ?? el)}`);
    else controlEl = el;
  }

  // (b) every reference to an audio-reaching import, against its entry's allowed place
  const within = (n: ts.Node, root: ts.Node | null): boolean => {
    if (!root) return false;
    for (let p: ts.Node | undefined = n; p; p = p.parent) if (p === root) return true;
    return false;
  };
  for (const id of allIds) {
    if (insideImport(id)) continue;
    const o = importOf(id);
    if (!o) continue;
    const entry = audioImports.get(o.decl);
    if (!entry) continue;
    if (!entry.allowed) {
      out.push(`${at(id)}: '${id.text}' (from the non-allowlisted audio-reaching '${entry.spec}') is referenced: ${txt(id.parent)}`);
      continue;
    }
    if (entry.allowed.use === 'hook' && !within(id, hookStmt)) out.push(`${at(id)}: '${id.text}' may appear only inside \`${HOOK_STATEMENT}\`: ${txt(id.parent)}`);
    if (entry.allowed.use === 'exchange') {
      // (j) the TYPE FighterId may also sit in the director statement and in its two frozen declarations; useExchangeAudio may not
      const typeOk = id.text === 'FighterId' && (within(id, dirStmt) || fighterIdDecls.some((d) => within(id, d)));
      if (!within(id, exchStmt) && !typeOk) out.push(`${at(id)}: '${id.text}' may appear only inside the exchange statement: ${txt(id.parent)}`);
    }
    if (entry.allowed.use === 'director' && !within(id, dirStmt)) out.push(`${at(id)}: '${id.text}' may appear only inside \`${DIRECTOR_STATEMENT}\`: ${txt(id.parent)}`);
    if (entry.allowed.use === 'control' && !within(id, controlEl)) out.push(`${at(id)}: '${id.text}' may appear only as the pinned element \`${CONTROL_ELEMENT}\`: ${txt(id.parent)}`);
  }

  // (c, global) no write to a field toAudioView reads; no reflective writes
  const visit = (n: ts.Node): void => {
    const lhsField = (e: ts.Expression): string | null => {
      let x = e;
      while (ts.isParenthesizedExpression(x)) x = x.expression;
      if (ts.isPropertyAccessExpression(x)) return x.name.text;
      if (ts.isElementAccessExpression(x) && ts.isStringLiteralLike(x.argumentExpression)) return x.argumentExpression.text;
      return null;
    };
    if (ts.isBinaryExpression(n) && n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && n.operatorToken.kind <= ts.SyntaxKind.LastAssignment) {
      const f = lhsField(n.left);
      if (f && AUDIO_SOURCE_FIELDS.includes(f)) out.push(`${at(n)}: FE writes '.${f}', a field toAudioView reads: ${txt(n)}`);
    }
    if ((ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) && (n.operator === ts.SyntaxKind.PlusPlusToken || n.operator === ts.SyntaxKind.MinusMinusToken)) {
      const f = lhsField(n.operand);
      if (f && AUDIO_SOURCE_FIELDS.includes(f)) out.push(`${at(n)}: FE writes '.${f}', a field toAudioView reads: ${txt(n)}`);
    }
    if (ts.isDeleteExpression(n)) {
      const f = lhsField(n.expression);
      if (f && AUDIO_SOURCE_FIELDS.includes(f)) out.push(`${at(n)}: FE deletes '.${f}', a field toAudioView reads: ${txt(n)}`);
    }
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && ts.isIdentifier(n.expression.expression)) {
      const obj = n.expression.expression.text;
      const m = n.expression.name.text;
      if ((obj === 'Object' && ['assign', 'defineProperty', 'defineProperties', 'setPrototypeOf'].includes(m)) || (obj === 'Reflect' && ['set', 'defineProperty', 'deleteProperty', 'setPrototypeOf'].includes(m))) {
        out.push(`${at(n)}: FE calls ${obj}.${m} (a reflective write the guard cannot follow): ${txt(n)}`);
      }
    }
    if (ts.isCallExpression(n) && n.expression.kind === ts.SyntaxKind.ImportKeyword) out.push(`${at(n)}: dynamic import() in FE: ${txt(n)}`);
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'require') out.push(`${at(n)}: require() in FE: ${txt(n)}`);
    // (e) DOM attribute writes
    if (ts.isPropertyAccessExpression(n) && ['setAttribute', 'setAttributeNS', 'toggleAttribute', 'removeAttribute', 'dataset'].includes(n.name.text)) {
      out.push(`${at(n)}: FE touches DOM attributes directly (.${n.name.text}): ${txt(n.parent)}`);
    }
    // (f) side doors
    if (ts.isElementAccessExpression(n) && ts.isIdentifier(n.expression) && ['window', 'globalThis', 'self'].includes(n.expression.text)) {
      out.push(`${at(n)}: element access on ${n.expression.text} in FE: ${txt(n)}`);
    }
    if ((ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) && ts.isIdentifier(n.tagName) && n.tagName.text === 'audio') out.push(`${at(n)}: an <audio> element in FE`);
    if ((ts.isIdentifier(n) || ts.isStringLiteralLike(n) || ts.isPrivateIdentifier(n)) && SIDE_DOOR_RE.test(n.text)) out.push(`${at(n)}: '${n.text}' (a direct audio API) in FE`);
    ts.forEachChild(n, visit);
  };
  visit(sf);

  // (e, g) WI-5b-R5: data-sfx / aria-pressed / highlight-class sites and the audio-API ban are checked REPO-WIDE (rule9Repo), by site,
  // never by an "sfx" substring
  out.push(...rule9Repo(files));
  return out;
}

// ---- rule 9, repo-wide (orchestrator rulings WI-5b-R5 2 and 3) ----------------------------------------------------------------------
//
// Round 4 checked only FightExperience.tsx and keyed the data-sfx check on the substring "sfx". The verifier escaped it five ways with
// diff-guard exit 0: a hidden <span aria-pressed={money}> inside the grid (the hook read aria-pressed on document.body), a sibling file
// Sib.tsx with its own data-sfx, a wrapper renamed to avoid "sfx", `aria-pressed={selected && armedFlag}` with a money-derived flag
// (0 ticks, the highlight unchanged), and a sibling ping.ts with `new AudioContext()` / `new Audio()` fed ctl.balanceLamports. Now:
//   (g1) AUDIO APIs: no AudioContext / webkitAudioContext / OfflineAudioContext / BaseAudioContext / HTMLAudioElement / Audio /
//        AudioWorklet(Node) / Howl / Howler / howler / __standoffAudio token, and no <audio> element, in any src file outside
//        src/audio/** (tests excepted by an explicit list); no element access on window / globalThis / self / document there either.
//   (g2) AUDIO IMPORTERS: only the frozen modules (the FE, the exchange glue, the provider) may import from src/audio/**.
//   (g3) SITES in src/ui/** (non-test): every `data-sfx` and every `aria-pressed` JSX attribute, and every occurrence of a highlight class
//        (`fr-select-selected`, `fr-arena-selected`), is one of the FROZEN sites, identified by file + enclosing function + the exact
//        (whitespace-normalised) opening element / attribute text, each exactly as often as frozen. The token itself anywhere else (a
//        string, an object key for a spread, a template) is a finding; a spread attribute on an element that carries one is a finding.
// The hook (gameAudio.ts) observes only the two frozen regions and sounds only when a tile GAINS its highlight class (ruling 3), so the
// pinned className sites are where the tick comes from: the same `selected` that draws the highlight.
// WI-5b-R7 (ruling 2; verifier ghostConcat / pingSplit, second opinion MED A, LOW D):
//   (g4) DYNAMIC GLOBAL ACCESS outside src/audio (non-test): a global object (globalThis / window / self / frames / parent / top) used
//        as a VALUE (a call argument as in Reflect.get(globalThis, k), an alias, a return) instead of a static `window.name` access;
//        `eval`; `Function` / `new Function`; a call through `.constructor`; setTimeout / setInterval with a string.
//   (g5) THE TILES: every `<CharacterTile>` / `<ArenaTile>` call site in src/ui is frozen (file + function + exact text), and the WHOLE
//        JSX subtree of each data-sfx region is frozen (FNV-1a of its normalised text): nothing can be added inside a region (a ghost
//        span with a concatenated class, a second tile under opacity:0). At runtime only a visible BUTTON directly in its region ticks.
//   (g6) every <video> in src/ui carries `muted` (or muted={true}); speechSynthesis / SpeechSynthesisUtterance only under src/audio.

export const FROZEN_API_TEST_FILES = Object.freeze(['src/ui/rgc5Audio.test.ts', 'src/ui/useExchangeAudio.test.ts']);
const API_IDENT_RE = /^(AudioContext|webkitAudioContext|OfflineAudioContext|BaseAudioContext|HTMLAudioElement|Audio|AudioWorklet|AudioWorkletNode|Howl|Howler|__standoffAudio|speechSynthesis|SpeechSynthesisUtterance)$/;
const API_STRING_RE = /AudioContext|HTMLAudioElement|AudioWorklet|__standoffAudio|^howler$|^Audio$|speechSynthesis|SpeechSynthesisUtterance/i;
/** (g4) the global objects whose dynamic use (as a value) is banned outside src/audio. */
const GLOBAL_OBJECTS = new Set(['globalThis', 'window', 'self', 'frames', 'parent', 'top']);
/** (g5) the tile components whose call sites are frozen. */
const TILE_COMPONENTS = new Set(['CharacterTile', 'ArenaTile']);
export const FROZEN_TILE_CALL_SITES = Object.freeze({
  'src/ui/FightExperience.tsx|FightExperience|<CharacterTile key={def.id} def={def} assetBase={ASSET_BASE} selected={def.id === playerId} onSelect={() => { if (def.id !== playerId) setPlayerId(def.id); }} />': 1,
  'src/ui/FightExperience.tsx|FightExperience|<ArenaTile key={arena.id} name={arena.name} thumbUrl={`${ASSET_BASE}${arena.file}`} selected={arena.id === arenaId} onSelect={() => { if (arena.id !== arenaId) setArenaId(arena.id); }} />': 1,
} as Record<string, number>);
/** (g5) file|function|opening element|fnv1a(normalised subtree) -> how often. Regenerate ONLY on a reviewed change of a region. */
export const FROZEN_SFX_REGIONS = Object.freeze({
  'src/ui/FightExperience.tsx|FightExperience|<div className="fr-arena-row" data-sfx="pickTick">|f4573848': 1,
  'src/ui/FightExperience.tsx|FightExperience|<div className="fr-select-grid" data-sfx="pickTick">|7efc10c3': 1,
} as Record<string, number>);

/** WI-5b-R8 (verifier MAJOR 2): file|function|region opening element|fnv1a(the opening elements of every JSX ANCESTOR of the region, inner
 *  to outer, up to its component's root) -> how often. A money-conditioned `style={{ opacity }}` or className on ANY wrapper above a region
 *  (the verifier's outer dim) changes this chain: rule 9 fails. Regenerate ONLY on a reviewed change of the layout around a region. */
export const FROZEN_SFX_ANCESTRY = Object.freeze({
  'src/ui/FightExperience.tsx|FightExperience|<div className="fr-arena-row" data-sfx="pickTick">|bba89401': 1,
  'src/ui/FightExperience.tsx|FightExperience|<div className="fr-select-grid" data-sfx="pickTick">|b9b6cf30': 1,
} as Record<string, number>);

/** FNV-1a 32-bit, hex: a stable fingerprint of a region's normalised JSX text (no crypto dependency in the guard). */
export function fnv1a(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/** A binding pattern / name declares `name`. */
function bindsName(b: ts.BindingName, name: string): boolean {
  if (ts.isIdentifier(b)) return b.text === name;
  return b.elements.some((e) => !ts.isOmittedExpression(e) && bindsName(e.name, name));
}

/** `name` is declared in a scope enclosing `n` (a parameter, a local / module variable, function, class or import): then it is a local
 *  binding that shadows the global (the relay's `const self = ...`), not the global object. */
function locallyDeclared(n: ts.Node, name: string): boolean {
  const declares = (st: ts.Statement): boolean => {
    if (ts.isVariableStatement(st)) return st.declarationList.declarations.some((d) => bindsName(d.name, name));
    if ((ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st)) && st.name) return st.name.text === name;
    if (ts.isImportDeclaration(st) && st.importClause) {
      const c = st.importClause;
      if (c.name && c.name.text === name) return true;
      const nb = c.namedBindings;
      if (nb && ts.isNamespaceImport(nb)) return nb.name.text === name;
      if (nb && ts.isNamedImports(nb)) return nb.elements.some((e) => e.name.text === name);
    }
    return false;
  };
  for (let p: ts.Node | undefined = n.parent; p; p = p.parent) {
    if (ts.isFunctionLike(p) && p.parameters.some((q) => bindsName(q.name, name))) return true;
    if ((ts.isBlock(p) || ts.isSourceFile(p) || ts.isModuleBlock(p) || ts.isCaseClause(p) || ts.isDefaultClause(p)) && p.statements.some(declares)) return true;
    if ((ts.isForStatement(p) || ts.isForOfStatement(p) || ts.isForInStatement(p)) && p.initializer && ts.isVariableDeclarationList(p.initializer) && p.initializer.declarations.some((d) => bindsName(d.name, name))) return true;
    if (ts.isCatchClause(p) && p.variableDeclaration && bindsName(p.variableDeclaration.name, name)) return true;
  }
  return false;
}

/** (g4) a global object identifier in a VALUE position (not `window.x`, not `typeof window`, not a declaration / property name, not a
 *  local binding that shadows it). */
function globalAsValue(n: ts.Identifier): boolean {
  const p = n.parent;
  if (!p) return false;
  if (locallyDeclared(n, n.text)) return false;
  if (ts.isPropertyAccessExpression(p) && p.expression === n) return false; // window.addEventListener: a static member
  if (ts.isPropertyAccessExpression(p) && p.name === n) return false; // x.self
  if (ts.isTypeOfExpression(p)) return false; // typeof window
  if ((ts.isPropertyAssignment(p) || ts.isPropertyDeclaration(p) || ts.isPropertySignature(p) || ts.isMethodDeclaration(p) || ts.isParameter(p) || ts.isVariableDeclaration(p) || ts.isBindingElement(p) || ts.isShorthandPropertyAssignment(p)) && (p as { name?: ts.Node }).name === n) return false;
  if (ts.isTypeReferenceNode(p) || ts.isTypeQueryNode(p) || ts.isQualifiedName(p) || ts.isImportSpecifier(p) || ts.isExportSpecifier(p)) return false;
  if (ts.isJsxAttribute(p)) return false;
  return true;
}

export const FROZEN_AUDIO_IMPORTERS = Object.freeze(['src/provider/fightProvider.ts', 'src/ui/FightExperience.tsx', 'src/ui/useExchangeAudio.ts', 'src/ui/useAudioDirector.ts']);
/** file|function|normalised text -> how often. */
export const FROZEN_SFX_SITES = Object.freeze({
  'src/ui/FightExperience.tsx|FightExperience|<div className="fr-arena-row" data-sfx="pickTick">': 1,
  'src/ui/FightExperience.tsx|FightExperience|<div className="fr-select-grid" data-sfx="pickTick">': 1,
} as Record<string, number>);
export const FROZEN_ARIA_PRESSED_SITES = Object.freeze({
  'src/ui/FightExperience.tsx|CharacterTile|aria-pressed={selected}': 1,
  'src/ui/FightExperience.tsx|ArenaTile|aria-pressed={selected}': 1,
  'src/ui/shared/BetConsole.tsx|BetConsole|aria-pressed={on}': 2,
} as Record<string, number>);
export const FROZEN_HIGHLIGHT_SITES = Object.freeze({
  "src/ui/FightExperience.tsx|CharacterTile|className={`fr-select-tile${selected ? ' fr-select-selected' : ''}`}": 1,
  "src/ui/FightExperience.tsx|ArenaTile|className={`fr-arena-tile${selected ? ' fr-arena-selected' : ''}`}": 1,
} as Record<string, number>);
const HIGHLIGHT_RE = /fr-select-selected|fr-arena-selected/;

/** The name of the outermost named function (declaration, or a const holding an arrow / function expression) around a node. */
function enclosingFn(n: ts.Node): string {
  let name = '<module>';
  for (let p: ts.Node | undefined = n.parent; p; p = p.parent) {
    if (ts.isFunctionDeclaration(p) && p.name) name = p.name.text;
    else if ((ts.isArrowFunction(p) || ts.isFunctionExpression(p)) && p.parent && ts.isVariableDeclaration(p.parent) && ts.isIdentifier(p.parent.name)) name = p.parent.name.text;
  }
  return name;
}

// (g7) WI-5c (verifier LOW, round 9): IMPERATIVE writes in src/ui (non-test) to an element's `.muted` / `.volume` (an audio path that
//      bypasses the muted-video pin of g6) or `.style` (a dim / hide that bypasses the frozen JSX regions and their ancestry, g5):
//   - any assignment, ++ / --, or delete whose target is `<x>.muted` / `<x>.volume` / `<x>.style` (or the string-keyed element access);
//     a write through a DYNAMIC key (`x[k] = ...`), which could reach any of them, is a FROZEN site (the video registry today);
//   - Reflect.set / Reflect.defineProperty / Object.defineProperty / Object.defineProperties naming muted / volume / style (or a dynamic key),
//     and Object.assign onto an existing object with a muted / volume / style key;
//   - a write INTO a style object: `<s>.<prop> = ...`, `<s>[k] = ...`, `<s>.setProperty(...)` / `.removeProperty(...)`,
//     `Object.assign(<s>, ...)`, Reflect.set(<s>, ...), where <s> is `<x>.style` or, SCOPE-AWARE (the checker resolves the binding, so a
//     shadowing local plain object is not one), a local bound to one: `const s = el.style`, `const { style } = el`, `{ style: s }`.
//     These are the only legitimate kind (the map parallax, the stage metrics): each is a FROZEN site, file + function + statement text.
//   - a style object that ESCAPES (passed to a function, returned, stored in an object / array, spread, given to JSX, assigned on): a
//     helper `paint(el.style)` would write it out of sight of the site pins, so the escape itself is a finding.
// Reads stay free (`video.muted` in a condition, `style={...}` JSX attributes, a local `const style: React.CSSProperties`).
export const FROZEN_STYLE_WRITES = Object.freeze({
  'src/ui/FightExperience.tsx|CampaignMap|el.style.transform = `scale(${MAP_SCENERY_SCALE}) translate(${(-nx * MAP_PARALLAX_MAX_PCT).toFixed(3)}%, ${(-ny * MAP_PARALLAX_MAX_PCT).toFixed(3)}%)`;': 1,
  "src/ui/FightExperience.tsx|CampaignMap|el.style.transform = '';": 1,
  "src/ui/FightExperience.tsx|useStageMetrics|el.style.setProperty('--sw', `${rect.width / 100}px`);": 1,
  "src/ui/FightExperience.tsx|useStageMetrics|el.style.setProperty('--sh', `${rect.height / 100}px`);": 1,
} as Record<string, number>);
/** (g7) the writes through a DYNAMIC key in src/ui (non-test), which could reach .muted / .volume / .style: the video registry, frozen. */
export const FROZEN_DYNAMIC_KEY_WRITES = Object.freeze({
  'src/ui/FightExperience.tsx|Fighter|registry[side] = (state, take) => videoRefs.current[`${state}-${take}`] ?? null;': 1,
  'src/ui/FightExperience.tsx|Fighter|registry[side] = null;': 1,
  'src/ui/FightExperience.tsx|Fighter|videoRefs.current[key] = el;': 1,
} as Record<string, number>);
const MEDIA_WRITE_PROPS = new Set(['muted', 'volume']);
const GUARDED_PROPS = new Set(['muted', 'volume', 'style']);
const stripExpr = (e: ts.Expression): ts.Expression => {
  let x = e;
  while (ts.isParenthesizedExpression(x) || ts.isAsExpression(x) || ts.isNonNullExpression(x) || ts.isTypeAssertionExpression(x) || ts.isSatisfiesExpression(x)) x = x.expression;
  return x;
};
/** The static property name of `x.name` / `x['name']`; null for anything else (a dynamic key included). */
function staticProp(e: ts.Expression): string | null {
  const x = stripExpr(e);
  if (ts.isPropertyAccessExpression(x)) return x.name.text;
  if (ts.isElementAccessExpression(x) && ts.isStringLiteralLike(x.argumentExpression)) return x.argumentExpression.text;
  return null;
}
/** (g7) Is `e` an element's style object: `<x>.style`, or a local the checker resolves to a binding of one (scope-aware). */
function isStyleObject(e: ts.Expression, checker: ts.TypeChecker): boolean {
  const x = stripExpr(e);
  if (staticProp(x) === 'style') return true;
  if (!ts.isIdentifier(x)) return false;
  const sym = checker.getSymbolAtLocation(x);
  for (const d of sym?.declarations ?? []) {
    if (ts.isVariableDeclaration(d) && ts.isIdentifier(d.name) && d.initializer && staticProp(d.initializer) === 'style') return true;
    if (ts.isBindingElement(d)) {
      const key = d.propertyName ? (ts.isIdentifier(d.propertyName) || ts.isStringLiteralLike(d.propertyName) ? d.propertyName.text : null) : ts.isIdentifier(d.name) ? d.name.text : null;
      if (key === 'style') return true;
    }
  }
  return false;
}
const ASSIGN_OPS = new Set<ts.SyntaxKind>([
  ts.SyntaxKind.EqualsToken, ts.SyntaxKind.PlusEqualsToken, ts.SyntaxKind.MinusEqualsToken, ts.SyntaxKind.AsteriskEqualsToken, ts.SyntaxKind.SlashEqualsToken,
  ts.SyntaxKind.PercentEqualsToken, ts.SyntaxKind.AsteriskAsteriskEqualsToken, ts.SyntaxKind.LessThanLessThanEqualsToken, ts.SyntaxKind.GreaterThanGreaterThanEqualsToken,
  ts.SyntaxKind.GreaterThanGreaterThanGreaterThanEqualsToken, ts.SyntaxKind.AmpersandEqualsToken, ts.SyntaxKind.BarEqualsToken, ts.SyntaxKind.CaretEqualsToken,
  ts.SyntaxKind.AmpersandAmpersandEqualsToken, ts.SyntaxKind.BarBarEqualsToken, ts.SyntaxKind.QuestionQuestionEqualsToken,
]);
const objectLiteralKeys = (e: ts.Expression): string[] => {
  const x = stripExpr(e);
  if (!ts.isObjectLiteralExpression(x)) return [];
  return x.properties.map((pr) => (pr.name && (ts.isIdentifier(pr.name) || ts.isStringLiteralLike(pr.name)) ? pr.name.text : '')).filter(Boolean);
};
/** (g7) Scan one src/ui (non-test) file: findings for media / style writes that are never allowed, and the style-write SITES (pinned). */
export function styleWriteScan(f: string, text: string): { findings: string[]; sites: Map<string, number>; dynamic: Map<string, number> } {
  const { sf, checker } = checkerFor(text, f);
  const findings: string[] = [];
  const sites = new Map<string, number>();
  const dynamic = new Map<string, number>();
  const at = (n: ts.Node): string => `${f}:${lineOf(sf, n)}`;
  const txt = (n: ts.Node): string => n.getText(sf).replace(/\s+/g, ' ').slice(0, 140);
  const site = (n: ts.Node, into: Map<string, number> = sites): void => {
    let st: ts.Node = n;
    for (let q: ts.Node | undefined = n; q; q = q.parent) {
      if (ts.isExpressionStatement(q) || ts.isVariableStatement(q) || ts.isReturnStatement(q)) {
        st = q;
        break;
      }
    }
    const k = `${f}|${enclosingFn(n)}|${normSite(st, sf)}`;
    into.set(k, (into.get(k) ?? 0) + 1);
  };
  const target = (t0: ts.Expression, n: ts.Node, how: string): void => {
    const t = stripExpr(t0);
    const prop = staticProp(t);
    if (prop !== null && MEDIA_WRITE_PROPS.has(prop)) findings.push(`${at(n)}: an imperative .${prop} ${how} in src/ui (an audio path outside src/audio): ${txt(n)}`);
    else if (prop === 'style') findings.push(`${at(n)}: the element's .style object itself ${how === 'write' ? 'replaced' : how} in src/ui: ${txt(n)}`);
    else if ((ts.isPropertyAccessExpression(t) || ts.isElementAccessExpression(t)) && isStyleObject(t.expression, checker)) site(n);
    else if (ts.isElementAccessExpression(t) && !ts.isStringLiteralLike(t.argumentExpression) && !ts.isNumericLiteral(t.argumentExpression)) site(n, dynamic); // a write through a DYNAMIC key could reach any of them: each is a FROZEN site
  };
  const WRITERS_RE = /^(Reflect\.set|Reflect\.defineProperty|Object\.defineProperty|Object\.defineProperties|Object\.assign)$/;
  /** A style-object expression used anywhere but as the base of a member access, a tracked alias's initializer, or a writer's target. */
  const escapes = (e: ts.Node): boolean => {
    const q = e.parent;
    if (!q) return false;
    if (ts.isParenthesizedExpression(q) || ts.isAsExpression(q) || ts.isNonNullExpression(q) || ts.isTypeAssertionExpression(q) || ts.isSatisfiesExpression(q)) return escapes(q);
    if ((ts.isPropertyAccessExpression(q) || ts.isElementAccessExpression(q)) && q.expression === e) return false;
    if (ts.isVariableDeclaration(q) && q.initializer === e && ts.isIdentifier(q.name)) return false; // an alias: its writes are tracked
    if (ts.isCallExpression(q) && q.arguments[0] === e && WRITERS_RE.test(normCall(stripExpr(q.expression).getText(sf)))) return false; // a site
    return true;
  };
  const visit = (n: ts.Node): void => {
    if (ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n)) {
      if (staticProp(n) === 'style' && escapes(n)) findings.push(`${at(n)}: an element's style object escapes (passed, returned, stored or spread) in src/ui: ${txt(n.parent ?? n)}`);
    } else if (ts.isIdentifier(n) && n.parent && !(ts.isVariableDeclaration(n.parent) && n.parent.name === n) && !(ts.isBindingElement(n.parent) && (n.parent.name === n || n.parent.propertyName === n)) && !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n) && !(ts.isPropertyAssignment(n.parent) && n.parent.name === n) && !ts.isJsxAttribute(n.parent) && isStyleObject(n, checker) && escapes(n)) {
      findings.push(`${at(n)}: a style-object alias '${n.text}' escapes (passed, returned, stored or spread) in src/ui: ${txt(n.parent)}`);
    }
    if (ts.isBinaryExpression(n) && ASSIGN_OPS.has(n.operatorToken.kind)) target(n.left, n, 'write');
    else if ((ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) && (n.operator === ts.SyntaxKind.PlusPlusToken || n.operator === ts.SyntaxKind.MinusMinusToken)) target(n.operand, n, 'write');
    else if (ts.isDeleteExpression(n)) target(n.expression, n, 'delete');
    else if (ts.isCallExpression(n)) {
      const callee = stripExpr(n.expression);
      const name = normCall(callee.getText(sf));
      if (ts.isPropertyAccessExpression(callee) && (callee.name.text === 'setProperty' || callee.name.text === 'removeProperty') && isStyleObject(callee.expression, checker)) site(n);
      else if (WRITERS_RE.test(name)) {
        const [first, second] = n.arguments;
        const firstFresh = !!first && ts.isObjectLiteralExpression(stripExpr(first));
        if (first && isStyleObject(first, checker)) site(n);
        else if (name === 'Reflect.set' || name === 'Reflect.defineProperty' || name === 'Object.defineProperty') {
          if (second && (!ts.isStringLiteralLike(stripExpr(second)) || GUARDED_PROPS.has((stripExpr(second) as ts.StringLiteralLike).text))) findings.push(`${at(n)}: ${name} on a guarded or dynamic key in src/ui (.muted / .volume / .style): ${txt(n)}`);
        } else if (!firstFresh && n.arguments.slice(1).some((a) => objectLiteralKeys(a).some((k) => GUARDED_PROPS.has(k)))) findings.push(`${at(n)}: ${name} writes a .muted / .volume / .style key onto an existing object in src/ui: ${txt(n)}`);
        else if (name === 'Object.defineProperties' && !firstFresh && second && objectLiteralKeys(second).some((k) => GUARDED_PROPS.has(k))) findings.push(`${at(n)}: ${name} defines a .muted / .volume / .style key in src/ui: ${txt(n)}`);
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return { findings, sites, dynamic };
}

// (g8) WI-7-R1 ruling 3: THE FIGHTER IDENTITY of the WI-6b cues. The audio layer learns which fighter is highlighted ONLY from the tile's
//      `data-fighter-id` attribute (fighterCues.ts FIGHTER_ID_ATTR), so that attribute is pinned like the highlight class: the one site is the
//      whole opening element of CharacterTile's button (file + function + exact text, `data-fighter-id={def.id}` on it), exactly once; the
//      token anywhere else in src/ui is a finding; and the WHOLE CharacterTile function is frozen by fingerprint (comments excluded), so a local
//      that shadows `def`, a value-conditioned id, a moved attribute or a dropped one fails rule 9 instead of silently re-routing or muting
//      the cues. The portrait `src` no longer carries identity (renaming it cannot mute anything; it is still a reviewed change of the tile).
export const FIGHTER_ID_ATTR_NAME = 'data-fighter-id';
export const FROZEN_FIGHTER_ID_SITES = Object.freeze({
  "src/ui/FightExperience.tsx|CharacterTile|<button type=\"button\" className={`fr-select-tile${selected ? ' fr-select-selected' : ''}`} onClick={onSelect} aria-pressed={selected} aria-label={def.name} data-fighter-id={def.id} >": 1,
} as Record<string, number>);
/** file|function|fnv1a(the function printed without comments) -> how often. Regenerate ONLY on a reviewed change of the tile. */
export const FROZEN_FIGHTER_TILE = Object.freeze({
  'src/ui/FightExperience.tsx|CharacterTile|1705dc97': 1,
} as Record<string, number>);
const FIGHTER_TILE_FNS = new Set(['CharacterTile']);
const printer = ts.createPrinter({ removeComments: true });

// (i) WI-7 fix round (verifier minors P3 / P4): THE CONTROL STAYS IN SIGHT AND ON TOP. Rule 9 (h) pins WHERE the control is rendered;
//     these pin that nothing can hide it or cover it from the side:
//   (i1) STYLESHEETS (every src/**/*.css): every selector that names the control (`fr-audio`) is its own class (optionally its own
//        state / pseudo / descendant), and those rules carry no hiding declaration;
//   (i2) a rule with a hiding, moving or layering declaration (display / visibility / opacity / pointer-events / clip / mask / filter /
//        transform / animation / position / z-index / content-visibility / a size, ...) must NOT be able to match an element of the control:
//        its subject must require a class or id the control does not have (the control's elements carry only `fr-audio*` classes), or the
//        selector must put the subject under an ANCESTOR (through descendant / child combinators only) that requires such a class (the
//        control's only ancestors are the pinned `.fr-viewport`, #root, body and html). `:not()` / `:is()` / `:where()` / `:has()` are
//        stripped before the test (conservative: it can only make a selector reach MORE), so
//        `.fr-viewport:has(.fr-receipt-loss) > [role=group] { display: none }` (P4) fails;
//   (i3) no rule but the control's own sets a z-index at or above the control's (CONTROL_Z), or a non-numeric one (a var() could carry
//        it): nothing in the viewport's stacking context can be painted over it (a money-conditioned full-screen class is caught here);
//   (i4) src/ui (non-test): an inline `zIndex` must be a numeric literal below CONTROL_Z (P3: `{lost && <div style={{ position: 'fixed',
//        inset: 0, zIndex: 999 }} />}` fails); the string 'z-index', createPortal, showModal / showPopover / requestFullscreen, a `popover`
//        attribute and a <dialog> (the browser's top layer paints over every z-index) are findings.
//   (i5) WI-7-R4 (verifier MAJOR V9, z-index 101 -> 50 survived): the control's OWN layer is pinned, not only everyone else's. The root rule
//        `.fr-audio` sets `position: fixed` and `z-index: CONTROL_Z` exactly once, no other rule of the control sets a z-index, and the
//        portrait rotate curtain's rule (`.fr-rotate`, CURTAIN_SELECTOR) exists with a numeric z-index BELOW CONTROL_Z: the relation
//        "the control sits above the curtain" is checked against both numbers, so lowering the control (or lifting the curtain) fails here.
//        The live half is the viewport gate's VP6 (touch emulated, the curtain really up, the control tapped over it).
// What stays a LIVE check (scripts/qa-audio-ui.mjs, mobile probe): that the control is visible and topmost at its centre in each phase.
export const CONTROL_Z = 101;
/** (i5) the portrait rotate curtain's own rule: the full-screen layer the control must stay above. */
export const CURTAIN_SELECTOR = '.fr-rotate';
const CONTROL_ANCESTOR_CLASSES = new Set(['fr-viewport']);
export const OWN_CONTROL_SELECTOR = /^\.fr-audio(?:-[a-z]+)*(?:\[aria-(?:pressed|expanded)='true'\])?(?::hover|:focus-visible)?(?: \.fr-audio(?:-[a-z]+)*)?$/;
export const HIDING_DECL = /display\s*:\s*none|visibility\s*:|opacity\s*:|pointer-events\s*:|clip(?:-path)?\s*:|(?:^|;)\s*(?:width|height|max-width|max-height)\s*:\s*0|scale\(\s*0|translate/;
/** On a selector that could be an element OF the control: anything that hides, fades, disables, moves, resizes or layers it. */
const HIDE_OR_MOVE_DECL = /(?:^|[;{\s])(?:display\s*:\s*(?:none|contents)|visibility\s*:|opacity\s*:|pointer-events\s*:|clip\s*:|clip-path\s*:|mask(?:-image)?\s*:|-webkit-mask\s*:|filter\s*:|transform\s*:|translate\s*:|scale\s*:|rotate\s*:|zoom\s*:|animation(?:-name)?\s*:|position\s*:|z-index\s*:|content-visibility\s*:|inset\s*:|left\s*:|right\s*:|top\s*:|bottom\s*:|(?:max-)?(?:width|height)\s*:|font-size\s*:\s*0|color\s*:\s*transparent)/;
/** On a selector that can only be an ANCESTOR of the control (html, body, :root, #root, the pinned .fr-viewport): what hides or moves
 *  every descendant, the fixed control included (a transform re-bases position: fixed). Sizes / position / overflow of an ancestor do not. */
const ANCESTOR_HIDE_DECL = /(?:^|[;{\s])(?:display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:|filter\s*:|clip\s*:|clip-path\s*:|mask(?:-image)?\s*:|-webkit-mask\s*:|transform\s*:|translate\s*:|scale\s*:|rotate\s*:|zoom\s*:|animation(?:-name)?\s*:|content-visibility\s*:)/;

/** (i2) the subject of `sel` can only be an ancestor of the control (html / body / :root / #root / .fr-viewport, any attribute or state). */
export function ancestorOnlySubject(sel: string): boolean {
  const cs = compounds(sel);
  const subj = cs[0].text;
  if (subj.includes('::')) return false; // a generated box is a new box, not the ancestor
  if (/^:root(?::[a-z-]+)*$/i.test(subj)) return true;
  const bare = subj.replace(/\[[^\]]*\]/g, '').replace(/:[a-z-]+(?:\([^()]*\))?/gi, '');
  const toks = bare.match(/^[a-z]+|\.[\w-]+|#[\w-]+/gi) ?? [];
  if (toks.length === 0 || toks.join('') !== bare) return false;
  const hasAnchor = toks.some((t) => ['html', 'body', '#root', '.fr-viewport'].includes(t));
  return hasAnchor && toks.every((t) => ['html', 'body', 'div', '#root', '.fr-viewport'].includes(t));
}

/** The CSS rules of a stylesheet as (selectors, body), comments removed; at-rule preludes (@media ...) are dropped, their inner rules kept. */
export function cssRules(css: string): Array<{ selectors: string[]; body: string }> {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  return [...text.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selectors: m[1].split(',').map((x) => x.trim()).filter(Boolean), body: m[2] }));
}

/** (i2) the compound selectors of a selector, RIGHT to LEFT; `comb` is the combinator between a compound and the next one to its left. */
function compounds(sel: string): Array<{ text: string; comb: string }> {
  // strip functional pseudo-classes (conservative: dropping a requirement can only make a compound match MORE)
  let s = sel;
  for (let k = 0; k < 8 && /:(?:not|is|where|has|matches|-webkit-any)\(/.test(s); k += 1) s = s.replace(/:(?:not|is|where|has|matches|-webkit-any)\([^()]*\)/g, '');
  s = s.replace(/\s*([>+~])\s*/g, '$1').replace(/\s+/g, ' ').trim();
  const parts: string[] = [];
  const combs: string[] = [];
  let cur = '';
  let depth = 0;
  for (const ch of s) {
    if (ch === '[' || ch === '(') depth += 1;
    if (ch === ']' || ch === ')') depth -= 1;
    if (depth === 0 && (ch === ' ' || ch === '>' || ch === '+' || ch === '~')) {
      parts.push(cur);
      combs.push(ch);
      cur = '';
      continue;
    }
    cur += ch;
  }
  parts.push(cur);
  const out: Array<{ text: string; comb: string }> = [];
  for (let i = parts.length - 1; i >= 0; i -= 1) out.push({ text: parts[i], comb: i > 0 ? combs[i - 1] : '' });
  return out;
}

const classesOf = (compound: string): string[] => [...compound.replace(/\[[^\]]*\]/g, '').matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]);
const idsOf = (compound: string): string[] => [...compound.replace(/\[[^\]]*\]/g, '').matchAll(/#(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]);

/** (i2) can `sel` match an element of the control (or a pseudo-element of one)? true = the guard cannot rule it out. */
export function selectorCouldReachControl(sel: string): boolean {
  if (/^(?:from|to|\d+(?:\.\d+)?%)$/.test(sel.trim())) return false; // a @keyframes step selects no element
  const cs = compounds(sel);
  // the subject must carry a class / id that no element of the control has
  if (classesOf(cs[0].text).some((k) => !k.startsWith('fr-audio')) || idsOf(cs[0].text).some((i) => i !== 'root')) return false;
  // walking left: through + / ~ the element stays a sibling of the subject; through ' ' / '>' it is an ANCESTOR of it. An ancestor that
  // must carry a class / id the control's ancestors never have rules the control out, PROVIDED every combinator from the subject to it is
  // an ancestor one (a sibling hop on the way could land on a sibling of the control's own ancestor chain).
  let ancestorsOnly = true;
  for (let k = 0; k < cs.length - 1; k += 1) {
    if (cs[k].comb === '+' || cs[k].comb === '~') {
      ancestorsOnly = false;
      continue;
    }
    const anc = cs[k + 1].text;
    const foreign = classesOf(anc).some((x) => !x.startsWith('fr-audio') && !CONTROL_ANCESTOR_CLASSES.has(x)) || idsOf(anc).some((i) => i !== 'root');
    if (foreign && ancestorsOnly) return false;
  }
  return true;
}

// (h2) WI-7-R3 (ruling 2: the panel auto-closes on every phase change): WHAT THE CONTROL MAY READ. (h) pins where the control is rendered and
//      that it has no inputs; (h2) pins its own source, so no game value can reach it from the page either:
//   (h2a) its imports are exactly `react` and `./prefsStore` (the levels and the flag the player sets);
//   (h2b) no token of its code (identifier, string, template; comments are not tokens) matches the money vocabulary FORBIDDEN_RE;
//   (h2c) it reads nothing of the page: no DOM / storage / global read (CONTROL_READ_NAMES), no element access except `prefs[row.key]`,
//         `document` only for `activeElement` / `addEventListener` / `removeEventListener`, `.value` only as the slider's own
//         `e.currentTarget.value`, `.parentElement` only in the pinned observe call and its own `if (root?.parentElement)` guard;
//   (h2d) its ONE view of the game is a phase-change NOTICE: exactly one `new MutationObserver(() => setOpen(false))` (no record parameter:
//         it is told THAT the phase changed, never to what) and exactly one observe call, the byte-literal CONTROL_PHASE_WATCH.observe on its
//         parent, the viewport root whose `data-phase={phase}` (h) pins byte-literally: the notice carries the phase transitions, nothing else;
//   (h2e) the whole component, printed without comments, is frozen by fingerprint (FROZEN_CONTROL_COMPONENT): any other change of it is a
//         reviewed regeneration, so a variant the scans above do not name (a money-conditioned close, a timer keyed on a game value) fails too.
export const CONTROL_FILE = 'src/audio/AudioPrefsControl.tsx';
export const CONTROL_IMPORTS = Object.freeze(['./prefsStore', 'react']);
export const CONTROL_PHASE_WATCH = Object.freeze({
  observer: 'new MutationObserver(() => setOpen(false))',
  observe: "phaseWatch.observe(root.parentElement, { attributes: true, attributeFilter: ['data-phase'] })",
});
/** file|fnv1a(the component printed without comments) -> 1. Regenerate ONLY on a reviewed change of the control. */
export const FROZEN_CONTROL_COMPONENT = Object.freeze({ 'src/audio/AudioPrefsControl.tsx|7216b300': 1 } as Record<string, number>);
const CONTROL_READ_NAMES = new Set([
  'getAttribute', 'getAttributeNS', 'getAttributeNode', 'getAttributeNames', 'hasAttribute', 'dataset', 'querySelector',
  'querySelectorAll', 'closest', 'matches', 'getElementById', 'getElementsByClassName', 'getElementsByTagName', 'getElementsByName',
  'textContent', 'innerText', 'innerHTML', 'outerHTML', 'nodeValue', 'children', 'childNodes', 'firstChild', 'lastChild', 'firstElementChild',
  'lastElementChild', 'nextSibling', 'previousSibling', 'nextElementSibling', 'previousElementSibling', 'parentNode', 'offsetParent',
  'ownerDocument', 'body', 'documentElement', 'cookie', 'takeRecords', 'oldValue', 'attributeOldValue', 'characterData', 'characterDataOldValue',
  'childList', 'subtree', 'getComputedStyle', 'checkVisibility', 'getBoundingClientRect', 'localStorage', 'sessionStorage', 'indexedDB',
  'location', 'history', 'navigator', 'window', 'globalThis', 'self', 'top', 'frames', '__standoffAudio', '__standoffSync',
]);
/** (h2) the control's own source. */
// ---- rule 9 (j2), WI-8: the director's own sources ------------------------------------------------------------------------------------
// The music is a function of (phase, arenaId) only (spec D, RG-C5). The FE call is frozen by (j) and rule 7; this pins the other end, so an
// input added BEHIND the frozen call (a third parameter, a default, a module read) is a guard finding, not only an rgc5 (h) test failure:
//   (j2a) src/audio/director.ts: `musicSceneFor` and `ambienceFor` are function declarations with exactly the parameter list
//         `phase: AudioPhase, arenaId: ArenaId`, and director.ts has no module-level `let` / `var` (nothing a caller could set);
//   (j2b) src/ui/useAudioDirector.ts imports exactly DIRECTOR_HOOK_IMPORTS, declares the frozen AudioDirectorArgs members, calls the director
//         only as the frozen DIRECTOR_HOOK_UPDATE text (exactly once), and carries no money vocabulary (FORBIDDEN_RE, comments included).
export const DIRECTOR_FILE = 'src/audio/director.ts';
export const DIRECTOR_HOOK_FILE = 'src/ui/useAudioDirector.ts';
export const DIRECTOR_SCENE_FNS = Object.freeze(['musicSceneFor', 'ambienceFor']);
export const DIRECTOR_SCENE_PARAMS = 'phase: AudioPhase, arenaId: ArenaId';
export const DIRECTOR_HOOK_IMPORTS = Object.freeze(['../audio/director', '../audio/engine', '../audio/gameAudio', './useExchangeAudio', 'react']);
export const DIRECTOR_HOOK_ARGS = Object.freeze(['phase: AudioPhase;', 'arenaId: ArenaId;', 'p1Id: FighterId;', 'p2Id: FighterId | null;', 'selectableIds: readonly FighterId[];']);
export const DIRECTOR_HOOK_UPDATE = 'getAudioEngine().beds?.update({ phase, arenaId, p1Id, p2Id, selectableIds })';

export function directorSourceScan(files: Readonly<Record<string, string | null>>): string[] {
  const out: string[] = [];
  const dir = files[DIRECTOR_FILE];
  const hook = files[DIRECTOR_HOOK_FILE];
  if (typeof dir !== 'string') out.push(`rule 9 (j2): ${DIRECTOR_FILE} was not supplied (a scan of nothing proves nothing)`);
  if (typeof hook !== 'string') out.push(`rule 9 (j2): ${DIRECTOR_HOOK_FILE} was not supplied (a scan of nothing proves nothing)`);
  if (typeof dir === 'string') {
    const sf = parse(lf(dir), DIRECTOR_FILE);
    const found = new Map<string, number>();
    for (const st of sf.statements) {
      if (ts.isFunctionDeclaration(st) && st.name && DIRECTOR_SCENE_FNS.includes(st.name.text)) {
        found.set(st.name.text, (found.get(st.name.text) ?? 0) + 1);
        const params = st.parameters.map((p) => p.getText(sf).replace(/\s+/g, ' ').trim()).join(', ');
        if (params !== DIRECTOR_SCENE_PARAMS) out.push(`${DIRECTOR_FILE}:${lineOf(sf, st)}: ${st.name.text}(${params}) - the scene functions take exactly (${DIRECTOR_SCENE_PARAMS}) (rule 9 (j2a))`);
      }
      if (ts.isVariableStatement(st) && (st.declarationList.flags & (ts.NodeFlags.Let | ts.NodeFlags.Const)) !== ts.NodeFlags.Const) {
        out.push(`${DIRECTOR_FILE}:${lineOf(sf, st)}: a module-level let / var in the pure director (rule 9 (j2a)): ${st.getText(sf).slice(0, 80)}`);
      }
    }
    for (const name of DIRECTOR_SCENE_FNS) if (found.get(name) !== 1) out.push(`${DIRECTOR_FILE}: ${name} is declared ${found.get(name) ?? 0} time(s) as a function declaration (want exactly 1, rule 9 (j2a))`);
  }
  if (typeof hook === 'string') {
    const text = lf(hook);
    const sf = parse(text, DIRECTOR_HOOK_FILE);
    const specs = ts.preProcessFile(text, true, true).importedFiles.map((i) => i.fileName).sort();
    if (JSON.stringify(specs) !== JSON.stringify(DIRECTOR_HOOK_IMPORTS)) out.push(`${DIRECTOR_HOOK_FILE}: imports ${JSON.stringify(specs)}, the hook may import exactly ${JSON.stringify(DIRECTOR_HOOK_IMPORTS)} (rule 9 (j2b))`);
    text.split('\n').forEach((l, i) => {
      const m = FORBIDDEN_RE.exec(l);
      if (m) out.push(`${DIRECTOR_HOOK_FILE}:${i + 1}: '${m[0]}' (money vocabulary) in the director's glue (rule 9 (j2b))`);
    });
    let args: string[] | null = null;
    let updates = 0;
    const visit = (n: ts.Node): void => {
      if (ts.isInterfaceDeclaration(n) && n.name.text === 'AudioDirectorArgs') args = n.members.map((m) => m.getText(sf).replace(/\s+/g, ' ').trim());
      if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === 'update') {
        updates += 1;
        if (normCall(n.getText(sf)) !== normCall(DIRECTOR_HOOK_UPDATE)) out.push(`${DIRECTOR_HOOK_FILE}:${lineOf(sf, n)}: the director update is not the frozen \`${DIRECTOR_HOOK_UPDATE}\` (rule 9 (j2b)): ${n.getText(sf).slice(0, 100)}`);
      }
      ts.forEachChild(n, visit);
    };
    visit(sf);
    if (updates !== 1) out.push(`${DIRECTOR_HOOK_FILE}: the director is updated ${updates} time(s) (want exactly the one frozen call, rule 9 (j2b))`);
    const got = (args ?? []) as string[];
    if (JSON.stringify(got) !== JSON.stringify(DIRECTOR_HOOK_ARGS)) out.push(`${DIRECTOR_HOOK_FILE}: AudioDirectorArgs is ${JSON.stringify(got)}, frozen ${JSON.stringify(DIRECTOR_HOOK_ARGS)} (rule 9 (j2b))`);
  }
  return out;
}

// ---- rule 9 (j2c), WI-8-R2: the bed RUNTIME behind the scene functions -----------------------------------------------------------------
// (j2a) pins musicSceneFor / ambienceFor and (j2b) the glue; neither sees a read the runtime makes on its own (the verifier's mutants: a
// localStorage read of `beaten` in the BedDirector, a read of an arbitrary storage key there, a backend startLoop that swaps the loop by a
// stored flag). So the runtime's own code is scanned too:
//   (j2c) src/audio/bedDirector.ts (the whole file) and the bed code of src/audio/webAudioBackend.ts (BED_BACKEND_FNS, each declared exactly
//         once, plus every local function they call, followed transitively so a helper cannot hide a read) carry, in no code token
//         (identifier, string, template; comments are not tokens): the money vocabulary FORBIDDEN_RE, the campaign vocabulary
//         BED_FORBIDDEN_RE (beaten, campaign), a storage / page read by name (BED_READ_NAMES: localStorage, sessionStorage, indexedDB,
//         document.cookie, the page globals, the backend's own `storage` / getItem) or a string naming one (BED_READ_RE).
export const BED_DIRECTOR_FILE = 'src/audio/bedDirector.ts';
export const BED_BACKEND_FILE = 'src/audio/webAudioBackend.ts';
export const BED_BACKEND_FNS = Object.freeze(['fetchLoopBytes', 'fetchLoop', 'bedFailed', 'allowedLoops', 'applyRetain', 'decodeLoop', 'loadLoop', 'retainLoops', 'startLoop', 'fadeOut']);
export const BED_FORBIDDEN_RE = /beaten|campaign/i;
export const BED_READ_RE = /localStorage|sessionStorage|indexedDB|cookie|getItem/i;
const BED_READ_NAMES = new Set([
  'localStorage', 'sessionStorage', 'indexedDB', 'cookie', 'document', 'window', 'globalThis', 'self', 'top', 'parent', 'frames', 'location',
  'history', 'navigator', 'storage', 'getItem', 'key', '__standoffAudio', '__standoffSync',
]);

export function bedRuntimeScan(files: Readonly<Record<string, string | null>>): string[] {
  const out: string[] = [];
  const bed = files[BED_DIRECTOR_FILE];
  const web = files[BED_BACKEND_FILE];
  if (typeof bed !== 'string') out.push(`rule 9 (j2c): ${BED_DIRECTOR_FILE} was not supplied (a scan of nothing proves nothing)`);
  if (typeof web !== 'string') out.push(`rule 9 (j2c): ${BED_BACKEND_FILE} was not supplied (a scan of nothing proves nothing)`);
  const tokens = (file: string, sf: ts.SourceFile, root: ts.Node): void => {
    const visit = (n: ts.Node): void => {
      const at = `${file}:${lineOf(sf, n)}`;
      if (ts.isIdentifier(n) || ts.isPrivateIdentifier(n)) {
        if (FORBIDDEN_RE.test(n.text) || BED_FORBIDDEN_RE.test(n.text)) out.push(`${at}: '${n.text}' (money / campaign vocabulary) in the bed runtime (rule 9 (j2c))`);
        if (BED_READ_NAMES.has(n.text)) out.push(`${at}: '${n.text}' reads storage or the page from the bed runtime (rule 9 (j2c))`);
      } else if (ts.isStringLiteralLike(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) {
        if (FORBIDDEN_RE.test(n.text) || BED_FORBIDDEN_RE.test(n.text)) out.push(`${at}: the string '${n.text.slice(0, 60)}' carries money / campaign vocabulary in the bed runtime (rule 9 (j2c))`);
        if (BED_READ_RE.test(n.text) || BED_READ_NAMES.has(n.text)) out.push(`${at}: the string '${n.text.slice(0, 60)}' names a storage / page read in the bed runtime (rule 9 (j2c))`);
      }
      ts.forEachChild(n, visit);
    };
    visit(root);
  };
  if (typeof bed === 'string') {
    const sf = parse(lf(bed), BED_DIRECTOR_FILE);
    tokens(BED_DIRECTOR_FILE, sf, sf);
  }
  if (typeof web === 'string') {
    const sf = parse(lf(web), BED_BACKEND_FILE);
    const fns = new Map<string, ts.Node[]>();
    const add = (name: string, node: ts.Node): void => {
      fns.set(name, [...(fns.get(name) ?? []), node]);
    };
    const collect = (n: ts.Node): void => {
      if (ts.isFunctionDeclaration(n) && n.name) add(n.name.text, n);
      if (ts.isMethodDeclaration(n) && ts.isIdentifier(n.name)) add(n.name.text, n);
      if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer && (ts.isArrowFunction(n.initializer) || ts.isFunctionExpression(n.initializer))) add(n.name.text, n);
      ts.forEachChild(n, collect);
    };
    collect(sf);
    for (const name of BED_BACKEND_FNS) {
      const k = fns.get(name)?.length ?? 0;
      if (k !== 1) out.push(`${BED_BACKEND_FILE}: the bed function ${name} is declared ${k} time(s) (want exactly 1, rule 9 (j2c))`);
    }
    const seen = new Set<ts.Node>();
    const queue: ts.Node[] = BED_BACKEND_FNS.flatMap((name) => fns.get(name) ?? []);
    while (queue.length > 0) {
      const n = queue.shift() as ts.Node;
      if (seen.has(n)) continue;
      seen.add(n);
      tokens(BED_BACKEND_FILE, sf, n);
      const calls = (c: ts.Node): void => {
        if (ts.isCallExpression(c) && ts.isIdentifier(c.expression)) queue.push(...(fns.get(c.expression.text) ?? []));
        ts.forEachChild(c, calls);
      };
      calls(n);
    }
  }
  return out;
}

export function controlSourceScan(files: Readonly<Record<string, string | null>>): string[] {
  const out: string[] = [];
  const src = files[CONTROL_FILE];
  if (typeof src !== 'string') return [`rule 9 (h2): the control's source ${CONTROL_FILE} was not supplied (a scan of nothing proves nothing)`];
  const text = lf(src);
  const sf = parse(text, CONTROL_FILE);
  const at = (n: ts.Node): string => `${CONTROL_FILE}:${lineOf(sf, n)}`;
  const norm = (n: ts.Node): string => n.getText(sf).replace(/\s+/g, ' ').replace(/\(\s/g, '(').replace(/\s\)/g, ')').trim();
  const specs = ts.preProcessFile(text, true, true).importedFiles.map((i) => i.fileName).sort();
  if (JSON.stringify(specs) !== JSON.stringify(CONTROL_IMPORTS)) out.push(`${CONTROL_FILE}: imports ${JSON.stringify(specs)}, the control may import exactly ${JSON.stringify(CONTROL_IMPORTS)} (rule 9 (h2a))`);
  let observers = 0;
  let observes = 0;
  const visit = (n: ts.Node): void => {
    if ((ts.isIdentifier(n) || ts.isPrivateIdentifier(n) || ts.isStringLiteralLike(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) && FORBIDDEN_RE.test(n.text)) {
      out.push(`${at(n)}: '${n.text}' carries the money vocabulary inside the sound control (rule 9 (h2b))`);
    }
    if (ts.isIdentifier(n) && CONTROL_READ_NAMES.has(n.text)) out.push(`${at(n)}: '${n.text}' reads the page from inside the sound control (rule 9 (h2c))`);
    if (ts.isStringLiteralLike(n) && CONTROL_READ_NAMES.has(n.text)) out.push(`${at(n)}: the string '${n.text}' names a page read inside the sound control (rule 9 (h2c))`);
    if (ts.isElementAccessExpression(n) && norm(n) !== 'prefs[row.key]') out.push(`${at(n)}: element access ${norm(n).slice(0, 80)} inside the sound control (rule 9 (h2c))`);
    if (ts.isPropertyAccessExpression(n)) {
      const name = n.name.text;
      if (ts.isIdentifier(n.expression) && n.expression.text === 'document' && !['activeElement', 'addEventListener', 'removeEventListener'].includes(name)) out.push(`${at(n)}: document.${name} inside the sound control (rule 9 (h2c))`);
      if (name === 'value' && norm(n) !== 'e.currentTarget.value') out.push(`${at(n)}: ${norm(n)} reads a value that is not the slider's own (rule 9 (h2c))`);
      if (name === 'parentElement') {
        let p: ts.Node | undefined = n.parent;
        while (p && !ts.isCallExpression(p) && !ts.isStatement(p)) p = p.parent;
        const inWatch = !!p && ts.isCallExpression(p) && norm(p) === CONTROL_PHASE_WATCH.observe;
        const inGuard = !!p && ts.isIfStatement(p) && norm(p.expression) === 'root?.parentElement';
        if (!inWatch && !inGuard) out.push(`${at(n)}: .parentElement outside the pinned phase notice (rule 9 (h2c))`);
      }
    }
    if (ts.isNewExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'MutationObserver') {
      observers += 1;
      if (norm(n) !== CONTROL_PHASE_WATCH.observer) out.push(`${at(n)}: ${norm(n).slice(0, 120)} is not the pinned phase notice \`${CONTROL_PHASE_WATCH.observer}\` (rule 9 (h2d))`);
    }
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === 'observe') {
      observes += 1;
      if (norm(n) !== CONTROL_PHASE_WATCH.observe) out.push(`${at(n)}: ${norm(n).slice(0, 140)} is not the pinned phase notice \`${CONTROL_PHASE_WATCH.observe}\` (rule 9 (h2d))`);
    }
    if (ts.isIdentifier(n) && /^(ResizeObserver|IntersectionObserver|PerformanceObserver|ReportingObserver)$/.test(n.text)) out.push(`${at(n)}: ${n.text} inside the sound control (rule 9 (h2d))`);
    ts.forEachChild(n, visit);
  };
  visit(sf);
  if (observers !== 1 || observes !== 1) out.push(`${CONTROL_FILE}: ${observers} MutationObserver(s) and ${observes} observe call(s); the control has exactly one phase notice (rule 9 (h2d))`);
  const fp = `${CONTROL_FILE}|${fnv1a(printer.printFile(sf).replace(/\s+/g, ' ').trim())}`;
  for (const [k, n] of Object.entries(FROZEN_CONTROL_COMPONENT)) if (k !== fp || n !== 1) out.push(`the sound control changed: fingerprint ${fp} (frozen ${k}); a reviewed change regenerates FROZEN_CONTROL_COMPONENT (rule 9 (h2e))`);
  return out;
}

/** (i) the stylesheet and inline-style scan. */
export function controlCoverScan(files: Readonly<Record<string, string | null>>): string[] {
  const out: string[] = [];
  const cssFiles = Object.keys(files).filter((f) => f.startsWith('src/') && f.endsWith('.css') && typeof files[f] === 'string').sort();
  let ownRules = 0;
  const rootZ: string[] = [];
  let rootFixed = false;
  const childZ: string[] = [];
  const curtainZ: string[] = [];
  const zOf = (body: string): string[] => [...body.matchAll(/(?:^|[;{\s])z-index\s*:\s*([^;!]+)/g)].map((m) => m[1].trim());
  for (const f of cssFiles) {
    for (const r of cssRules(files[f] as string)) {
      const names = r.selectors.filter((x) => x.includes('fr-audio'));
      for (const x of names) if (!OWN_CONTROL_SELECTOR.test(x)) out.push(`${f}: '${x}' names the sound control in a context (an ancestor / sibling / state / :has()); only its own class may style it (rule 9 (i1))`);
      const own = names.length > 0 && names.length === r.selectors.length && names.every((x) => OWN_CONTROL_SELECTOR.test(x));
      if (own) {
        ownRules += 1;
        if (HIDING_DECL.test(r.body)) out.push(`${f}: the sound control's own rule '${r.selectors.join(', ')}' hides, fades, disables or moves it away (rule 9 (i1))`);
        if (r.selectors.length === 1 && r.selectors[0] === '.fr-audio') {
          rootZ.push(...zOf(r.body));
          if (/(?:^|[;{\s])position\s*:\s*fixed\b/.test(r.body)) rootFixed = true;
        } else childZ.push(...zOf(r.body).map((v) => `${r.selectors.join(', ')} -> ${v}`));
        continue;
      }
      if (r.selectors.includes(CURTAIN_SELECTOR)) curtainZ.push(...zOf(r.body));
      {
        for (const x of r.selectors) if (!x.includes('fr-audio') && (ancestorOnlySubject(x) ? ANCESTOR_HIDE_DECL.test(r.body) : selectorCouldReachControl(x) && HIDE_OR_MOVE_DECL.test(r.body))) out.push(`${f}: '${x}' can match an element of the sound control and hides / moves / layers it (${r.body.replace(/\s+/g, ' ').trim().slice(0, 80)}) (rule 9 (i2))`);
      }
      for (const m of r.body.matchAll(/(?:^|[;{\s])z-index\s*:\s*([^;!]+)/g)) {
        const v = m[1].trim();
        if (v === 'auto') continue;
        if (!/^-?\d+$/.test(v)) out.push(`${f}: '${r.selectors.join(', ')}' sets a non-numeric z-index '${v}' (it could carry a value above the sound control) (rule 9 (i3))`);
        else if (Number(v) >= CONTROL_Z) out.push(`${f}: '${r.selectors.join(', ')}' sets z-index ${v}, at or above the sound control's ${CONTROL_Z}: it can paint over it (rule 9 (i3))`);
      }
    }
  }
  if (ownRules === 0) out.push('rule 9 (i): no stylesheet rule of the sound control was found (a scan of nothing proves nothing)');
  else {
    if (rootZ.length !== 1 || rootZ[0] !== String(CONTROL_Z)) out.push(`the sound control's root rule '.fr-audio' must set z-index ${CONTROL_Z} exactly once, found ${JSON.stringify(rootZ)}: its layer is pinned so it cannot be lowered under the rotate curtain or a cover (rule 9 (i5))`);
    if (!rootFixed) out.push(`the sound control's root rule '.fr-audio' must be position: fixed (its layer and place are pinned) (rule 9 (i5))`);
    if (childZ.length) out.push(`a rule of the sound control other than its root sets a z-index (${childZ.join('; ')}); only '.fr-audio' carries the control's layer (rule 9 (i5))`);
    if (curtainZ.length === 0) out.push(`the portrait rotate curtain's rule '${CURTAIN_SELECTOR}' with a z-index was not found: the relation "control above the curtain" cannot be checked (rule 9 (i5))`);
    for (const v of curtainZ) if (!/^-?\d+$/.test(v) || Number(v) >= CONTROL_Z) out.push(`the rotate curtain '${CURTAIN_SELECTOR}' sets z-index '${v}', which is not a number below the sound control's ${CONTROL_Z}: the curtain could paint over it (rule 9 (i5))`);
  }
  for (const f of Object.keys(files).filter((x) => x.startsWith('src/ui/') && /\.tsx?$/.test(x) && !/\.test\.tsx?$/.test(x) && typeof files[x] === 'string').sort()) {
    const text = lf(files[f] as string);
    const sf = parse(text, f);
    const at = (n: ts.Node): string => `${f}:${lineOf(sf, n)}`;
    const visit = (n: ts.Node): void => {
      if (ts.isPropertyAssignment(n) && (ts.isIdentifier(n.name) || ts.isStringLiteral(n.name)) && (n.name.text === 'zIndex' || n.name.text === 'z-index')) {
        const v = n.initializer;
        const lit = ts.isNumericLiteral(v) ? Number(v.text) : ts.isPrefixUnaryExpression(v) && v.operator === ts.SyntaxKind.MinusToken && ts.isNumericLiteral(v.operand) ? -Number(v.operand.text) : null;
        if (lit === null) out.push(`${at(n)}: an inline zIndex that is not a numeric literal (${n.getText(sf).slice(0, 80)}) can paint over the sound control (rule 9 (i4))`);
        else if (lit >= CONTROL_Z) out.push(`${at(n)}: an inline zIndex ${lit}, at or above the sound control's ${CONTROL_Z} (rule 9 (i4))`);
      }
      if (ts.isShorthandPropertyAssignment(n) && n.name.text === 'zIndex') out.push(`${at(n)}: a shorthand inline zIndex (a variable) can paint over the sound control (rule 9 (i4))`);
      if ((ts.isStringLiteralLike(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) && /z-?index/i.test(n.text)) out.push(`${at(n)}: the string '${n.text.slice(0, 40)}' in src/ui (a style string / key can paint over the sound control) (rule 9 (i4))`);
      if (ts.isIdentifier(n) && ['createPortal', 'showModal', 'showPopover', 'requestFullscreen', 'webkitRequestFullscreen'].includes(n.text)) out.push(`${at(n)}: '${n.text}' (the top layer / a portal paints outside the viewport's stacking order, over the sound control) (rule 9 (i4))`);
      if ((ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) && ts.isIdentifier(n.tagName) && n.tagName.text === 'dialog') out.push(`${at(n)}: a <dialog> element (top layer) in src/ui (rule 9 (i4))`);
      if (ts.isJsxAttribute(n) && ts.isIdentifier(n.name) && n.name.text === 'popover') out.push(`${at(n)}: a popover attribute (top layer) in src/ui (rule 9 (i4))`);
      ts.forEachChild(n, visit);
    };
    visit(sf);
  }
  return out;
}

export function rule9Repo(files: Readonly<Record<string, string | null>>): string[] {
  const out: string[] = [];
  const seen = { fid: new Map<string, number>(), ftile: new Map<string, number>(), sfx: new Map<string, number>(), aria: new Map<string, number>(), hl: new Map<string, number>(), tile: new Map<string, number>(), region: new Map<string, number>(), ancestry: new Map<string, number>(), style: new Map<string, number>(), dynamic: new Map<string, number>() };
  const bump = (m: Map<string, number>, k: string): void => {
    m.set(k, (m.get(k) ?? 0) + 1);
  };
  const srcFiles = Object.keys(files).filter((f) => f.startsWith('src/') && /\.tsx?$/.test(f) && typeof files[f] === 'string').sort();
  if (!srcFiles.includes(FE)) out.push('the repo-wide scan was not given the src file set (a scan of nothing proves nothing)');
  for (const f of srcFiles) {
    const audioDir = f.startsWith('src/audio/');
    const isTest = /\.test\.tsx?$/.test(f);
    const text = lf(files[f] as string);
    const sf = parse(text, f);
    const at = (n: ts.Node): string => `${f}:${lineOf(sf, n)}`;
    const txt = (n: ts.Node): string => n.getText(sf).replace(/\s+/g, ' ').slice(0, 140);
    // (g2)
    if (!audioDir && !isTest) {
      for (const imp of ts.preProcessFile(text, true, true).importedFiles) {
        if (!imp.fileName.startsWith('.')) {
          if (/howler/i.test(imp.fileName)) out.push(`${f}: imports the audio package '${imp.fileName}' outside src/audio`);
          continue;
        }
        const r = resolveIn(f, imp.fileName, files);
        if (r && r.startsWith('src/audio/') && !FROZEN_AUDIO_IMPORTERS.includes(f)) out.push(`${f}: imports '${imp.fileName}' from src/audio but is not a frozen audio importer (${FROZEN_AUDIO_IMPORTERS.join(', ')})`);
      }
    }
    const apiScan = !audioDir && !(isTest && FROZEN_API_TEST_FILES.includes(f));
    const uiPins = f.startsWith('src/ui/') && !isTest;
    if (uiPins) {
      // (g7) imperative .muted / .volume / .style writes (WI-5c)
      const g7 = styleWriteScan(f, text);
      out.push(...g7.findings);
      for (const [k, n] of g7.sites) seen.style.set(k, (seen.style.get(k) ?? 0) + n);
      for (const [k, n] of g7.dynamic) seen.dynamic.set(k, (seen.dynamic.get(k) ?? 0) + n);
    }
    const visit = (n: ts.Node): void => {
      // (g1) audio APIs outside src/audio
      if (apiScan) {
        if (ts.isIdentifier(n) && API_IDENT_RE.test(n.text)) out.push(`${at(n)}: '${n.text}' (an audio API) outside src/audio: ${txt(n.parent ?? n)}`);
        else if ((ts.isStringLiteralLike(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) && API_STRING_RE.test(n.text)) out.push(`${at(n)}: '${n.text}' (an audio API name) outside src/audio`);
        if ((ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) && ts.isIdentifier(n.tagName) && n.tagName.text === 'audio') out.push(`${at(n)}: an <audio> element outside src/audio`);
        if (!isTest && ts.isElementAccessExpression(n) && ts.isIdentifier(n.expression) && ['window', 'globalThis', 'self', 'document'].includes(n.expression.text)) out.push(`${at(n)}: element access on ${n.expression.text} outside src/audio: ${txt(n)}`);
        // (g4) dynamic global access (WI-5b-R7 ruling 2)
        if (!isTest) {
          if (ts.isIdentifier(n) && GLOBAL_OBJECTS.has(n.text) && globalAsValue(n) && !(ts.isElementAccessExpression(n.parent) && n.parent.expression === n)) out.push(`${at(n)}: the global '${n.text}' used as a value (dynamic global access) outside src/audio: ${txt(n.parent ?? n)}`);
          if (ts.isIdentifier(n) && n.text === 'eval' && !(n.parent && ts.isPropertyAccessExpression(n.parent) && n.parent.name === n)) out.push(`${at(n)}: eval outside src/audio: ${txt(n.parent ?? n)}`);
          if (ts.isIdentifier(n) && n.text === 'Function' && n.parent && (ts.isNewExpression(n.parent) || ts.isCallExpression(n.parent)) && n.parent.expression === n) out.push(`${at(n)}: the Function constructor outside src/audio: ${txt(n.parent)}`);
          if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === 'constructor') out.push(`${at(n)}: a call through .constructor outside src/audio: ${txt(n)}`);
          if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && ['setTimeout', 'setInterval'].includes(n.expression.text) && n.arguments[0] && (ts.isStringLiteralLike(n.arguments[0]) || ts.isTemplateExpression(n.arguments[0]) || ts.isBinaryExpression(n.arguments[0]))) out.push(`${at(n)}: ${n.expression.text} with a string (an eval) outside src/audio: ${txt(n)}`);
        }
      }
      // (g3) pinned sites in src/ui
      if (uiPins) {
        // (g5) the tile call sites, and every data-sfx region's whole subtree
        if ((ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) && ts.isIdentifier(n.tagName) && TILE_COMPONENTS.has(n.tagName.text)) {
          const whole = ts.isJsxOpeningElement(n) ? n.parent : n;
          bump(seen.tile, `${f}|${enclosingFn(n)}|${normSite(whole, sf)}`);
        }
        if (ts.isJsxOpeningElement(n) && n.attributes.properties.some((x) => ts.isJsxAttribute(x) && ts.isIdentifier(x.name) && x.name.text === 'data-sfx')) {
          bump(seen.region, `${f}|${enclosingFn(n)}|${normSite(n, sf)}|${fnv1a(normSite(n.parent, sf))}`);
          const chain: string[] = [];
          for (let p: ts.Node | undefined = n.parent.parent; p && !ts.isFunctionLike(p); p = p.parent) if (ts.isJsxElement(p)) chain.push(normSite(p.openingElement, sf));
          bump(seen.ancestry, `${f}|${enclosingFn(n)}|${normSite(n, sf)}|${fnv1a(chain.join(' > '))}`);
        }
        // (g6) every <video> is muted
        if ((ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) && ts.isIdentifier(n.tagName) && n.tagName.text === 'video') {
          const m = n.attributes.properties.find((x) => ts.isJsxAttribute(x) && ts.isIdentifier(x.name) && x.name.text === 'muted') as ts.JsxAttribute | undefined;
          const init = m?.initializer;
          const on = !!m && (!init || (ts.isJsxExpression(init) && !!init.expression && init.expression.kind === ts.SyntaxKind.TrueKeyword));
          if (!on) out.push(`${at(n)}: a <video> without a literal \`muted\` (an unmuted clip is an audio path outside src/audio): ${txt(n).slice(0, 100)}`);
        }
        // (g8) the fighter identity attribute: pinned with its whole opening element; the tile function frozen by fingerprint
        if (ts.isJsxAttribute(n) && ts.isIdentifier(n.name) && n.name.text === FIGHTER_ID_ATTR_NAME) {
          const el = n.parent.parent;
          bump(seen.fid, `${f}|${enclosingFn(n)}|${ts.isJsxOpeningElement(el) || ts.isJsxSelfClosingElement(el) ? normSite(el, sf) : txt(n)}`);
        } else if ((ts.isStringLiteralLike(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n) || ts.isIdentifier(n)) && /data-fighter-id/i.test(n.text) && !(n.parent && ts.isJsxAttribute(n.parent) && n.parent.name === n)) {
          out.push(`${at(n)}: '${n.text}' outside the pinned tile attribute (a spread key, a string, a DOM call) (rule 9 (g8))`);
        }
        if (ts.isFunctionDeclaration(n) && n.name && FIGHTER_TILE_FNS.has(n.name.text)) {
          bump(seen.ftile, `${f}|${n.name.text}|${fnv1a(printer.printNode(ts.EmitHint.Unspecified, n, sf).replace(/\s+/g, ' ').trim())}`);
        }
        if (ts.isJsxAttribute(n) && ts.isIdentifier(n.name) && (n.name.text === 'data-sfx' || n.name.text === 'aria-pressed')) {
          const el = n.parent.parent;
          const opening = ts.isJsxOpeningElement(el) || ts.isJsxSelfClosingElement(el) ? el : null;
          if (opening && opening.attributes.properties.some((x) => ts.isJsxSpreadAttribute(x))) out.push(`${at(n)}: ${n.name.text} on an element with a spread attribute: ${txt(opening)}`);
          if (n.name.text === 'data-sfx') bump(seen.sfx, `${f}|${enclosingFn(n)}|${opening ? normSite(opening, sf) : txt(n)}`);
          else bump(seen.aria, `${f}|${enclosingFn(n)}|${normSite(n, sf)}`);
        } else if ((ts.isStringLiteralLike(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n) || ts.isIdentifier(n)) && /data-sfx|aria-pressed/i.test(n.text) && !(n.parent && ts.isJsxAttribute(n.parent) && n.parent.name === n)) {
          out.push(`${at(n)}: '${n.text}' outside a pinned JSX attribute (a spread key, a string, a DOM call)`);
        }
        if ((ts.isStringLiteralLike(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) && HIGHLIGHT_RE.test(n.text)) {
          let attr: ts.Node | undefined = n.parent;
          while (attr && !ts.isJsxAttribute(attr) && !ts.isStatement(attr)) attr = attr.parent;
          if (attr && ts.isJsxAttribute(attr)) bump(seen.hl, `${f}|${enclosingFn(attr)}|${normSite(attr, sf)}`);
          else out.push(`${at(n)}: the highlight class '${n.text}' outside a pinned className site`);
        }
        if (ts.isPropertyAccessExpression(n) && ['setAttribute', 'setAttributeNS', 'toggleAttribute', 'removeAttribute', 'dataset', 'className', 'classList'].includes(n.name.text)) {
          out.push(`${at(n)}: DOM attribute / class write (.${n.name.text}) in src/ui: ${txt(n.parent ?? n)}`);
        }
      }
      ts.forEachChild(n, visit);
    };
    visit(sf);
  }
  const compare = (what: string, got: Map<string, number>, want: Readonly<Record<string, number>>): void => {
    for (const [k, n] of got) if ((want[k] ?? 0) !== n) out.push(`${what} site not frozen (or not as often): ${k} x${n} (frozen x${want[k] ?? 0})`);
    for (const [k, n] of Object.entries(want)) if ((got.get(k) ?? 0) !== n) out.push(`${what} frozen site missing or moved: ${k} x${n} (found x${got.get(k) ?? 0})`);
  };
  compare('fighter identity (data-fighter-id)', seen.fid, FROZEN_FIGHTER_ID_SITES);
  compare('fighter tile (CharacterTile)', seen.ftile, FROZEN_FIGHTER_TILE);
  out.push(...controlCoverScan(files));
  out.push(...controlSourceScan(files));
  out.push(...directorSourceScan(files));
  out.push(...bedRuntimeScan(files));
  compare('data-sfx', seen.sfx, FROZEN_SFX_SITES);
  compare('aria-pressed', seen.aria, FROZEN_ARIA_PRESSED_SITES);
  compare('highlight class', seen.hl, FROZEN_HIGHLIGHT_SITES);
  compare('tile call', seen.tile, FROZEN_TILE_CALL_SITES);
  compare('data-sfx region subtree', seen.region, FROZEN_SFX_REGIONS);
  compare('data-sfx region ancestry', seen.ancestry, FROZEN_SFX_ANCESTRY);
  compare('imperative style write', seen.style, FROZEN_STYLE_WRITES);
  compare('dynamic-key write', seen.dynamic, FROZEN_DYNAMIC_KEY_WRITES);
  return out;
}

/** A JSX opening element without its children, or one attribute: its text, whitespace-normalised. */
function normSite(n: ts.Node, sf: ts.SourceFile): string {
  return n.getText(sf).replace(/\s+/g, ' ').trim();
}

// ---- rules 1-5 and the classification ----------------------------------------------------------------------------------

export interface GuardInput {
  /** path -> text at base / at head (null = the file does not exist there). */
  readonly base: Readonly<Record<string, string | null>>;
  readonly head: Readonly<Record<string, string | null>>;
  /** Rule 1's frozen set; defaults to FROZEN_FILES. The CLI passes FROZEN_FILES + src/engine/** + src/characters/**. */
  readonly frozenFiles?: readonly string[];
}

export interface RuleResult {
  readonly rule: number;
  readonly ok: boolean;
  readonly findings: string[];
}

export interface Classification {
  readonly results: RuleResult[];
  readonly failing: number[];
  readonly closure: ClosureReport | null;
}

const text = (m: Readonly<Record<string, string | null>>, p: string): string => lf(m[p] ?? '');

export function classify(input: GuardInput): Classification {
  const results: RuleResult[] = [];
  const push = (rule: number, findings: string[]): void => {
    results.push({ rule, ok: findings.length === 0, findings });
  };

  // rule 1
  const frozen = input.frozenFiles ?? FROZEN_FILES;
  const r1: string[] = [];
  for (const p of frozen) {
    const a = input.base[p];
    const b = input.head[p];
    if (a === undefined && b === undefined) r1.push(`${p}: not supplied`);
    else if ((a === null) !== (b === null) || lf(a ?? '') !== lf(b ?? '')) r1.push(`${p}: differs between base and head`);
  }
  push(1, r1);

  // rules 2-4 on fightProvider.ts
  const fpHunks = hunksOf(text(input.base, FP), text(input.head, FP));
  const removable = new Map<string, number>();
  for (const l of REMOVABLE_FP_LINES) removable.set(l, (removable.get(l) ?? 0) + 1);
  const r2: string[] = [];
  for (const h of fpHunks) {
    for (const l of h.removed) {
      const left = removable.get(l) ?? 0;
      if (left <= 0) r2.push(`removed line not in the frozen list: ${JSON.stringify(l)}`);
      else removable.set(l, left - 1);
    }
  }
  // WI-6 (ruling WI-5c 3): the settle lines at head, byte-exact, exactly as frozen
  const settles = settleLines(text(input.head, FP));
  for (const [l, n] of settles) if ((FROZEN_SETTLE_LINES[l] ?? 0) !== n) r2.push(`settle line not frozen (or not as often): ${JSON.stringify(l)} x${n} (frozen x${FROZEN_SETTLE_LINES[l] ?? 0})`);
  for (const [l, n] of Object.entries(FROZEN_SETTLE_LINES)) if ((settles.get(l) ?? 0) !== n) r2.push(`frozen settle line missing or changed: ${JSON.stringify(l)} x${n} (found x${settles.get(l) ?? 0})`);
  push(2, r2);
  const addable = new Map<string, number>(Object.entries(ADDABLE_FP_LINES));
  const r3: string[] = [];
  const r4: string[] = [];
  for (const h of fpHunks) {
    for (const l of h.added) {
      const t = l.trim();
      r4.push(...forbiddenHits(l, `${FP} +L${h.headLine}`).map((x) => `${x.where}: '${x.token}' in ${JSON.stringify(x.text)}`));
      if (t.startsWith('//')) continue;
      const left = addable.get(t) ?? 0;
      if (left <= 0) r3.push(`added line not allowed: ${JSON.stringify(l)}`);
      else addable.set(t, left - 1);
    }
  }
  push(3, r3);

  // rule 4, FightExperience.tsx hunks that touch audio / plan code
  for (const h of hunksOf(text(input.base, FE), text(input.head, FE))) {
    if (![...h.added, ...h.removed].some((l) => AUDIO_HUNK_RE.test(l))) continue;
    for (const l of h.added) r4.push(...forbiddenHits(l, `${FE} hunk +L${h.headLine}`).map((x) => `${x.where}: '${x.token}' in ${JSON.stringify(x.text)}`));
  }
  push(4, r4);

  // rule 5
  const r5: string[] = [];
  const fpConsts = exportedConsts(parse(text(input.head, FP), 'fightProvider.ts'));
  const msNames = [...fpConsts.keys()].filter((n) => /_MS$/.test(n));
  for (const [name, want] of Object.entries(FROZEN_FP_TIMINGS)) {
    const got = literalOf(fpConsts.get(name));
    if (got !== want) r5.push(`${FP} ${name} = ${String(got)} (frozen ${want})`);
  }
  for (const n of msNames) if (!(n in FROZEN_FP_TIMINGS)) r5.push(`${FP} exports a timing const that is not in the frozen table: ${n}`);
  const choreo = input.head[CHOREO];
  if (choreo === undefined || choreo === null) r5.push(`${CHOREO}: not supplied`);
  else {
    const cc = exportedConsts(parse(choreo, 'choreoConsts.ts'));
    for (const [name, want] of Object.entries(FROZEN_CHOREO_EXPORTS)) {
      const got = literalOf(cc.get(name));
      if (got !== want) r5.push(`${CHOREO} ${name} = ${String(got)} (frozen ${want})`);
    }
    let cho = cc.get('CHO');
    while (cho && (ts.isAsExpression(cho) || ts.isParenthesizedExpression(cho) || ts.isSatisfiesExpression(cho))) cho = cho.expression;
    if (!cho || !ts.isObjectLiteralExpression(cho)) r5.push(`${CHOREO} CHO is not an object literal`);
    else {
      const got = new Map<string, number | string | undefined>();
      for (const p of cho.properties) {
        if (!ts.isPropertyAssignment(p) || !(ts.isIdentifier(p.name) || ts.isStringLiteral(p.name))) {
          r5.push(`${CHOREO} CHO has a non-literal member`);
          continue;
        }
        got.set(p.name.text, literalOf(p.initializer));
      }
      for (const [k, v] of Object.entries(FROZEN_CHO)) if (got.get(k) !== v) r5.push(`${CHOREO} CHO.${k} = ${String(got.get(k))} (frozen ${String(v)})`);
      for (const k of got.keys()) if (!(k in FROZEN_CHO)) r5.push(`${CHOREO} CHO.${k} is not in the frozen table`);
    }
  }
  push(5, r5);

  // rules 7 and 8, the whole head FightExperience.tsx
  const fe = input.head[FE];
  let closure: ClosureReport | null = null;
  if (fe === undefined || fe === null) {
    push(7, [`${FE}: not supplied`]);
    push(8, [`${FE}: not supplied`]);
  } else {
    push(7, rule7(fe));
    closure = rule8(fe);
    const r8 = closure.hits.map((x) => `closure node ${x.where}: '${x.token}' in ${JSON.stringify(x.text)}`);
    if (closure.nodes === 0) r8.push('the closure is EMPTY: no entry-point call and no seed was found (a scan of nothing proves nothing)');
    push(8, r8);
  }

  // rule 9 (WI-5b-R4), the whole head FightExperience.tsx against the head file set (the import graph needs every src module)
  if (fe === undefined || fe === null) push(9, [`${FE}: not supplied`]);
  else push(9, rule9(fe, input.head));

  return { results, failing: results.filter((r) => !r.ok).map((r) => r.rule), closure };
}
