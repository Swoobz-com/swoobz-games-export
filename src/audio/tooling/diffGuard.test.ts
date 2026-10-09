// The G5 diff guard's classifier under test (AUDIO-SPEC r3 G5 rule 6 "controls", r3.1 E-M2 control matrix, FREEZE N1/N2).
//
// Every control is a fixture built from the REAL files: base = the WI-5a commit b795392 (read with git), head = the
// working tree (the WI-5 diff), with one planted change. The classifier must report EXACTLY the rules each control
// names; the intended WI-5 + WI-6 diff (iv) must pass every rule, which proves the guard is not fail-always.
//
// Matrix (E-M2, with this WI's resolution of (ii), see the (ii) case):
//   (i)    FP adds a money-conditioned play call            -> {3, 4}
//   (ii)   FP RESOLVE_MS 1800 -> 1700                       -> {2, 3, 5}   (E-M2 says {5}; unreachable for any FP edit, see below)
//   (ii')  CHO.HITSTOP_MS 100 -> 90 (choreoConsts.ts)       -> {5}         (rule 5 alone, the isolation (ii) was meant to show)
//   (iii)  FE useExchangeAudio with a stake argument        -> {4, 7} (+ 9 since WI-5b-R4: a second exchange-audio call)
//   (iv)   the intended WI-5 + WI-6 diff                    -> {}          (negative control)
//   (v)    FE `mood` from stakeLamports, used as p1Id       -> {7, 8} (+ 9 since WI-5b-R4)
//   (vi)   FE `reduced` derived from stakeLamports          -> {8}
//   (vii)  FE `effectiveArenaId` derived from the receipt   -> {8}
//   (viii) FE `setArenaId(stake-derived)` in its own hunk   -> {8}         (N1: writes are followed)
// WI-5b-R4 (rule 9, RG-C5 by architecture): the FE may not reach the audio layer except through the frozen allowlist. Every control that
// plants an audio reference in FE fails {9} WHATEVER its guard; the money-gated variant fails {8, 9} where rule 8 also sees it (defence
// in depth); a money-free twin of the same shape WITHOUT an audio reference passes every rule (the guard is not keyed on the shape).
// plus this WI's own: (ix) a write CONTROLLED by a money condition -> {8}; (x) an engine file touched -> {1};
// (xi) a frozen declaration changed -> {7}; (xii) a non-audio FP line removed -> {2}; (xiii) a money line in a NON-audio
// FE hunk (the receipt UI) -> {} (the guard is not over-broad: 131 FE lines legitimately carry money words); (xiv) a destructure
// initializer derived from the receipt -> {8} (N1: a BindingElement brings its initializer, never its siblings).
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { CHOREO, classify, diffLines, exactProviderDiff, FE, FORBIDDEN_RE, FP, FROZEN_FILES, FROZEN_SETTLE_LINES, hunksOf, REMOVABLE_FP_LINES, rule8, settleLines, type GuardInput } from './diffGuard';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const BASE = 'b795392';
const lf = (s: string): string => s.replace(/\r\n/g, '\n');
const gitShow = (p: string): string => lf(execFileSync('git', ['show', `${BASE}:${p}`], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 }));
const work = (p: string): string => lf(readFileSync(path.join(ROOT, p), 'utf8'));

/** Replace exactly ONE occurrence (fails the test if the anchor is missing or ambiguous). */
function once(text: string, from: string, to: string): string {
  const n = text.split(from).length - 1;
  expect(n, `anchor must occur exactly once: ${from.slice(0, 80)}`).toBe(1);
  return text.replace(from, () => to);
}

const baseFiles: Record<string, string> = {};
const headFiles: Record<string, string> = {};
for (const p of [FP, FE, CHOREO, ...FROZEN_FILES]) {
  baseFiles[p] = gitShow(p);
  headFiles[p] = work(p);
}
// rule 9 (WI-5b-R4) resolves FightExperience.tsx's imports through the head file set: every src module of the working tree
const srcFiles: Record<string, string> = {};
for (const p of execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '--', 'src'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean)) {
  try {
    srcFiles[p] = work(p);
  } catch {
    // a listed file deleted in the working tree: not part of the head set
  }
}
Object.assign(headFiles, { ...srcFiles, ...headFiles });

/** WI-6's exact lines (A7), applied once, idempotently (so this test survives WI-6 landing). */
function withWi6(fp: string): string {
  let s = fp;
  if (!s.includes('  playDefeat,')) s = once(s, '  playClockTick,\n', '  playClockTick,\n  playDefeat,\n');
  if (!s.includes("if (result === 'met') playVictory();\n            else playDefeat();")) {
    s = once(s, "            if (result === 'met') playVictory();\n", "            if (result === 'met') playVictory();\n            else playDefeat();\n");
  }
  if (!s.includes("if (next.matchOver === 'p1') playVictory();")) {
    s = once(s, '          playVictory();\n          settleMatch(next.matchOver);', "          if (next.matchOver === 'p1') playVictory();\n          else playDefeat();\n          settleMatch(next.matchOver);");
  }
  return s;
}

const intended = (): { base: Record<string, string>; head: Record<string, string> } => ({
  base: { ...baseFiles },
  head: { ...headFiles, [FP]: withWi6(headFiles[FP]) },
});
const run = (patch: (h: Record<string, string>) => void): number[] => {
  const { base, head } = intended();
  patch(head);
  return classify({ base, head } as GuardInput).failing;
};
const REAL_CALL = '    const stopAudio = useExchangeAudio({ conductor, p1Id: p1Def.id as FighterId, p2Id: p2Def.id as FighterId });\n';

// ---- WI-6 (AUDIO-SPEC A7, ruling WI-5c 3): the provider's expected diff vs the pre-WI-5 base (b795392 = 9858208 for fightProvider.ts, blob
// 0791953) is EXACTLY the 31 frozen removals and the 4 A7 additions; the settle calls are byte-identical, proven by rule 2 ----
describe('diff guard WI-6: the EXACT intended provider diff, and the settles byte-identical', () => {
  it('the working tree IS the intended fixture: withWi6(head) is a no-op (A7 landed byte-exactly) and exactProviderDiff finds nothing', () => {
    expect(withWi6(headFiles[FP])).toBe(headFiles[FP]);
    expect(exactProviderDiff(baseFiles[FP], headFiles[FP])).toEqual([]);
    const hunks = hunksOf(baseFiles[FP], headFiles[FP]);
    expect([hunks.reduce((a, h) => a + h.added.length, 0), hunks.reduce((a, h) => a + h.removed.length, 0)]).toEqual([4, 31]);
  });

  it('--exact is correct on a base that ALREADY carries WI-5b (a067083) too: the expected diff is WI-6 alone (1 removed, 4 added), and its controls fail', () => {
    const post = lf(execFileSync('git', ['show', `a067083:${FP}`], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 }));
    expect(post.includes('function outcomeSound(')).toBe(false); // WI-5b removed the impact block: nothing but WI-6 is left to remove
    expect(REMOVABLE_FP_LINES.slice(-1)).toEqual(['          playVictory();']); // the last entry is WI-6's own removal (exactProviderDiff relies on it)
    expect(exactProviderDiff(post, headFiles[FP])).toEqual([]);
    const hunks = hunksOf(post, headFiles[FP]);
    expect([hunks.reduce((a, h) => a + h.added.length, 0), hunks.reduce((a, h) => a + h.removed.length, 0)]).toEqual([4, 1]);
    const fp = headFiles[FP];
    const variants = [
      post, // WI-6 absent altogether: nothing removed, nothing added
      once(fp, "            if (result === 'met') playVictory();\n            else playDefeat();\n", "            if (result === 'met') playVictory();\n"), // a missing A7 line
      once(fp, '  playDefeat,\n', ''), // a missing import
      once(fp, "          if (next.matchOver === 'p1') playVictory();\n", "          playVictory();\n          if (next.matchOver === 'p1') playVictory();\n"), // the old playVictory kept
    ];
    for (const v of variants) expect(exactProviderDiff(post, v).length).toBeGreaterThan(0);
    // the pre-WI-5 base still demands the A7 lines on top of the 30 removals: WI-5b alone (a067083 itself) fails against it
    expect(exactProviderDiff(baseFiles[FP], post).length).toBeGreaterThan(0);
  });

  it('the settle lines are byte-identical at base and head and equal the frozen list (5 code lines)', () => {
    const want = new Map(Object.entries(FROZEN_SETTLE_LINES));
    expect(settleLines(baseFiles[FP])).toEqual(want);
    expect(settleLines(headFiles[FP])).toEqual(want);
  });

  it('controls: a missing A7 line, an extra defeat, a missing import and a kept old `playVictory();` each break the EXACT equality (rules 2 + 3 are upper bounds: they let the first and the third through)', () => {
    const fp = headFiles[FP];
    const variants = [
      once(fp, "            if (result === 'met') playVictory();\n            else playDefeat();\n", "            if (result === 'met') playVictory();\n"),
      once(fp, "          else playDefeat();\n          settleMatch(next.matchOver);", "          else playDefeat();\n          settleMatch(next.matchOver);\n          playDefeat();"),
      once(fp, '  playDefeat,\n', ''),
      once(fp, "          if (next.matchOver === 'p1') playVictory();\n", "          playVictory();\n          if (next.matchOver === 'p1') playVictory();\n"),
    ];
    for (const v of variants) expect(exactProviderDiff(baseFiles[FP], v).length, v.slice(0, 0)).toBeGreaterThan(0);
    // rules 2 + 3 alone would accept the first and the third (fewer lines than the upper bound): only the EXACT check sees them
    const loose = (v: string): number[] => classify({ base: intended().base, head: { ...headFiles, [FP]: v } } as GuardInput).failing;
    expect(loose(variants[0]).filter((r) => r === 2 || r === 3)).toEqual([]);
    expect(loose(variants[2]).filter((r) => r === 2 || r === 3)).toEqual([]);
  });

  it('controls: a CHANGED settle call, a REMOVED settle call and a DUPLICATED settle call each fail rule 2 by the settle-line check itself, and so does an ADDED settle call; a comment naming a settle does not', () => {
    const fp = headFiles[FP];
    const finding = (v: string): string[] => (classify({ base: intended().base, head: { ...headFiles, [FP]: v } } as GuardInput).results.find((r) => r.rule === 2)?.findings ?? []).filter((f) => /settle line/.test(f));
    expect(finding(once(fp, '          settleMatch(next.matchOver);', "          settleMatch(next.matchOver ?? 'p2');")).length).toBeGreaterThan(0);
    expect(finding(once(fp, '              settleCampaign(result);\n', '')).length).toBeGreaterThan(0);
    expect(finding(once(fp, '          settleMatch(next.matchOver);', '          settleMatch(next.matchOver);\n          settleMatch(next.matchOver);')).length).toBeGreaterThan(0);
    expect(finding(once(fp, '          settleMatch(next.matchOver);', "          settleMatch(next.matchOver);\n          if (next.flawless) settleCampaign('met');")).length).toBeGreaterThan(0); // an ADDED settle call, the frozen ones intact
    expect(finding(once(fp, '          settleMatch(next.matchOver);', '          // settleMatch(next.matchOver) settles once\n          settleMatch(next.matchOver);'))).toEqual([]);
  });
});

describe('diff guard: the E-M2 control matrix on the real files', () => {
  it('(iv) NEGATIVE CONTROL: the intended WI-5 + WI-6 diff passes EVERY rule (the guard is not fail-always)', () => {
    const { base, head } = intended();
    expect(head[FP]).not.toBe(base[FP]); // the diff is real...
    expect(head[FE]).not.toBe(base[FE]);
    const out = classify({ base, head });
    expect(out.results.map((r) => [r.rule, r.findings])).toEqual([1, 2, 3, 4, 5, 7, 8, 9].map((r) => [r, []]));
    expect(out.failing).toEqual([]);
    expect(out.closure?.nodes ?? 0).toBeGreaterThan(40); // ...and the closure scan read real code
  });

  it('(i) FP adds `if (payout > committedStakeRef.current) playVictory();` -> fails exactly {3, 4}', () => {
    expect(run((h) => (h[FP] = once(h[FP], '      const roundEnding = Boolean(next.roundOver);\n', '      const roundEnding = Boolean(next.roundOver);\n      if (payout > committedStakeRef.current) playVictory();\n')))).toEqual([3, 4]);
  });

  // (ii) RESOLUTION: E-M2 asks for exactly {5}. Any edit of an FP line is a removed line (not in rule 2's frozen list) and
  // an added line (not in rule 3's allowlist), so {5} alone is unreachable for an FP fixture; rules 2 and 3 firing too is
  // the guard being stricter, not weaker. (ii') shows rule 5 in isolation on the CHO table, which no other rule covers.
  it('(ii) FP `export const RESOLVE_MS = 1800;` -> 1700 fails {2, 3, 5}; (ii\') CHO.HITSTOP_MS 100 -> 90 fails exactly {5}', () => {
    expect(run((h) => (h[FP] = once(h[FP], 'export const RESOLVE_MS = 1800;', 'export const RESOLVE_MS = 1700;')))).toEqual([2, 3, 5]);
    expect(run((h) => (h[CHOREO] = once(h[CHOREO], '  HITSTOP_MS: 100,', '  HITSTOP_MS: 90,')))).toEqual([5]);
  });

  it('(iii) FE adds `useExchangeAudio({ conductor, p1Id, p2Id, stake: ctl.stakeLamports })` -> fails exactly {4, 7}, plus 9 since R4 (a second exchange-audio call)', () => {
    expect(run((h) => (h[FE] = once(h[FE], REAL_CALL, `${REAL_CALL}    useExchangeAudio({ conductor, p1Id, p2Id, stake: ctl.stakeLamports });\n`)))).toEqual([4, 7, 9]);
  });

  it('(v) the reviewer\'s N2 fixture: `mood` from stakeLamports in one hunk, `useExchangeAudio({ conductor, p1Id: mood, p2Id })` in another -> exactly {7, 8}, plus 9 since R4 (a second exchange-audio call)', () => {
    const failing = run((h) => {
      h[FE] = once(h[FE], '  const ctl = useFightController();\n', "  const ctl = useFightController();\n  const mood = ctl.stakeLamports > 10n ? 'gargoyle-spear' : 'lich-scythe';\n");
      h[FE] = once(h[FE], REAL_CALL, `${REAL_CALL}    useExchangeAudio({ conductor, p1Id: mood, p2Id });\n`);
    });
    expect(failing).toEqual([7, 8, 9]);
  });

  it('(vi) `const reduced = prefersReduced || ctl.stakeLamports > 10n;` -> exactly {8}', () => {
    expect(run((h) => (h[FE] = once(h[FE], '  const ctl = useFightController();\n  const reduced = useReducedMotion();\n', '  const ctl = useFightController();\n  const reduced = prefersReduced || ctl.stakeLamports > 10n;\n')))).toEqual([8]);
  });

  it('(vii) `const effectiveArenaId = ctl.receipt ? \'sanctum\' : arenaId;` -> exactly {8}', () => {
    expect(run((h) => (h[FE] = once(h[FE], 'const effectiveArenaId = campaignNode ? campaignNode.arenaId : arenaId;', "const effectiveArenaId = ctl.receipt ? 'sanctum' : arenaId;")))).toEqual([8]);
  });

  it('(viii) N1: `setArenaId(ctl.stakeLamports > 10n ? \'a\' : \'b\')` in a separate hunk (a WRITE to a closure symbol) -> exactly {8}', () => {
    expect(run((h) => (h[FE] = once(h[FE], '    saveArenaId(arenaId);\n', "    saveArenaId(arenaId);\n    setArenaId(ctl.stakeLamports > 10n ? 'a' : 'b');\n")))).toEqual([8]);
  });

  it('(ix) a write CONTROLLED by a money condition, `if (ctl.receipt) setArenaId(\'sanctum\');` -> exactly {8}', () => {
    expect(run((h) => (h[FE] = once(h[FE], '    saveArenaId(arenaId);\n', "    saveArenaId(arenaId);\n    if (ctl.receipt) setArenaId('sanctum');\n")))).toEqual([8]);
  });

  it('(x) a touched engine module -> exactly {1}; (xi) a changed frozen declaration -> exactly {7}; (xii) a removed non-audio FP line -> exactly {2}', () => {
    expect(run((h) => (h['src/engine/fightCampaign.ts'] = `${h['src/engine/fightCampaign.ts']}// touched\n`))).toEqual([1]);
    expect(run((h) => (h[FE] = once(h[FE], '  now: () => performance.now(),\n', '  now: () => performance.now() + 1,\n')))).toEqual([7]);
    expect(run((h) => (h[FP] = once(h[FP], '          settleMatch(next.matchOver);\n', '')))).toEqual([2]);
  });

  it('(xiv) N1 granularity: a destructured seed (`phase`, `matchState`, `lastOutcome`) is followed into its destructure INITIALIZER -> exactly {8}', () => {
    const line = '  const { phase, matchState, lastOutcome, playerPick, mode, aiPersonality, friend, shotClockSeconds } = ctl;\n';
    expect(run((h) => (h[FE] = once(h[FE], line, line.replace('= ctl;', '= (ctl.receipt ? ctl : ctl);'))))).toEqual([8]);
  });

  // RULE 8 AS DEFENCE IN DEPTH (WI-5b-R4): FE has no audio call any more, so these controls re-plant the HEAD-era audio reference
  // (`import { playPickTick } ...` and the key-handler call). Rule 9 now fails ANY such plant (the architecture); rule 8 must still see the
  // money in the plant's conditions, so the money-gated shape fails {8, 9} and its money-free twin fails {9} only.
  const PICK_IMPORT = "import { toAudioView, useGameAudio } from '../audio/gameAudio';\n";
  const plantPick = (h: Record<string, string>): void => {
    h[FE] = once(h[FE], PICK_IMPORT, `${PICK_IMPORT}import { playPickTick } from '../audio/fightAudio';\n`);
  };

  it('(xv) the SPLIT-HUNK fixture (second opinion HIGH): `const hot = ctl.balance > base;` in a non-audio hunk and `if (hot) playPickTick();` in another -> {8, 9} (rule 9 alone for the money-free twin)', () => {
    const failing = run((h) => {
      plantPick(h);
      h[FE] = once(h[FE], '  const ctl = useFightController();\n', '  const ctl = useFightController();\n  const hot = ctl.balance > base;\n');
      h[FE] = once(h[FE], '    saveArenaId(arenaId);\n', '    saveArenaId(arenaId);\n    if (hot) playPickTick();\n');
    });
    expect(failing).toEqual([8, 9]);
    // the same gate through a ternary and through && (controlling conditions of every shape)
    expect(run((h) => {
      plantPick(h);
      h[FE] = once(h[FE], '  const ctl = useFightController();\n', '  const ctl = useFightController();\n  const hot = ctl.balance > base;\n');
      h[FE] = once(h[FE], '    saveArenaId(arenaId);\n', '    saveArenaId(arenaId);\n    hot && playPickTick();\n');
    })).toEqual([8, 9]);
    // control: the same play call gated by a money-free flag: rule 8 is not over-broad, and rule 9 fails it anyway (no audio in FE)
    expect(run((h) => {
      plantPick(h);
      h[FE] = once(h[FE], '  const ctl = useFightController();\n', '  const ctl = useFightController();\n  const hot = ctl.mode === \'cpu\';\n');
      h[FE] = once(h[FE], '    saveArenaId(arenaId);\n', '    saveArenaId(arenaId);\n    if (hot) playPickTick();\n');
    })).toEqual([9]);
  });

  // ---- WI-5b fix round 3 (verifier MAJOR): the rule-8 bypasses rule 8 learned to see, each with a money-free twin ----
  const KEY_GUARD = "    if (phase !== 'charSelect') return undefined;\n    // Only SELECTABLE fighters";
  const KEY_SET = '        if (nextId !== playerId) setPlayerId(nextId);\n';
  const KEY_PLAY = '          playPickTick(); // side effect kept OUT of the setState updater (StrictMode-safe)\n';
  const withKeyPlay = (h: Record<string, string>): void => {
    plantPick(h);
    h[FE] = once(h[FE], KEY_SET, `        if (nextId !== playerId) {\n${KEY_PLAY}          setPlayerId(nextId);\n        }\n`);
  };
  const CTL = '  const ctl = useFightController();\n';
  const money = `${CTL}  const hot = ctl.stakeLamports > 10n;\n`;
  const clean = `${CTL}  const hot = ctl.mode === 'cpu';\n`;
  const twin = (plant: (h: Record<string, string>, decl: string) => void): void => {
    expect(run((h) => (withKeyPlay(h), plant(h, money))), 'the money-gated shape must FAIL {8, 9}: rule 8 sees the money, rule 9 the audio').toEqual([8, 9]);
    expect(run((h) => (withKeyPlay(h), plant(h, clean))), 'the money-free twin with an audio reference fails rule 9 ONLY').toEqual([9]);
  };

  it('R8c: a PRECEDING GUARD in the call\'s own block (`if (hot) return;` and `if (!hot) return;` right before playPickTick()) -> {8, 9} since R4 (rule 8 still sees the money, rule 9 the audio); money-free twin {9}', () => {
    twin((h, decl) => {
      h[FE] = once(h[FE], CTL, decl);
      h[FE] = once(h[FE], KEY_PLAY, `          if (hot) return;\n${KEY_PLAY}`);
    });
    twin((h, decl) => {
      h[FE] = once(h[FE], CTL, decl);
      h[FE] = once(h[FE], KEY_PLAY, `          if (!hot) return;\n${KEY_PLAY}`);
    });
  });

  it('R8d: the guard sits on the EFFECT that registers the key listener (`if (phase !== \'charSelect\' || hot) return undefined;`), past the function boundary -> {8, 9} since R4 (rule 8 still sees the money, rule 9 the audio); money-free twin {9}', () => {
    twin((h, decl) => {
      h[FE] = once(h[FE], CTL, decl);
      h[FE] = once(h[FE], KEY_GUARD, KEY_GUARD.replace("phase !== 'charSelect')", "phase !== 'charSelect' || hot)"));
    });
    // the same, as a separate guard statement before the registration (the call sits two functions down: onKey -> effect body)
    twin((h, decl) => {
      h[FE] = once(h[FE], CTL, decl);
      h[FE] = once(h[FE], KEY_GUARD, `    if (hot) return undefined;\n${KEY_GUARD}`);
    });
  });

  // the audio line goes 60 lines below the money declaration (a separate hunk), so rule 4 cannot be what catches it: rule 8 alone must
  const FAR = 'const effectiveArenaId = campaignNode ? campaignNode.arenaId : arenaId;\n';

  it('R8e: a ternary that PICKS the callback (`const onTick = hot ? () => playPickTick() : () => undefined;`) -> {8, 9} since R4 (rule 8 still sees the money, rule 9 the audio); money-free twin {9}', () => {
    twin((h, decl) => {
      h[FE] = once(h[FE], CTL, decl);
      h[FE] = once(h[FE], FAR, `${FAR}  const onTick = hot ? () => playPickTick() : () => undefined;\n  void onTick;\n`);
    });
  });

  it('R8f: a NAMED callback declared in one place and registered under a guard elsewhere is followed to its registration (`const onHot = () => playPickTick();` ... `if (hot) window.addEventListener(\'x\', onHot);`) -> {8, 9} since R4 (rule 8 still sees the money, rule 9 the audio); money-free twin {9}', () => {
    twin((h, decl) => {
      h[FE] = once(h[FE], CTL, decl);
      h[FE] = once(h[FE], FAR, `${FAR}  const onHot = () => playPickTick();\n`);
      h[FE] = once(h[FE], KEY_GUARD, `${KEY_GUARD.split('\n')[0]}\n    if (hot) window.addEventListener('x', onHot);\n    ${KEY_GUARD.split('\n')[1]}`);
    });
  });

  it('the rule-8 report counts the audio sites and the conditions they contributed (the scan read them)', () => {
    const r = rule8(headFiles[FE]);
    // useGameAudio + toAudioView + useExchangeAudio, and the two data-sfx regions (WI-5b-R4)
    expect(r.audioCalls).toBe(5);
    expect(r.audioGuards).toBeGreaterThan(0); // the arena row's `mode !== 'campaign'` and the screens' phase conditions
    // defence in depth: a money condition around a data-sfx region is a rule-8 hit (and a rule-9 finding if the attribute is not literal)
    const gated = once(headFiles[FE], '              {mode !== \'campaign\' && (\n                <div className="fr-arena-section">', '              {mode !== \'campaign\' && ctl.stakeLamports > 10n && (\n                <div className="fr-arena-section">');
    expect(rule8(gated).hits.some((x) => /stake/i.test(x.token))).toBe(true);
  });

  it('(xiii) NOT over-broad: a money word in a NON-audio FE hunk (receipt UI) is not a finding', () => {
    expect(run((h) => (h[FE] = once(h[FE], '<div className="fr-receipt-title">MATCH RECEIPT</div>', '<div className="fr-receipt-title">MATCH RECEIPT {String(ctl.receipt?.playerWon)}</div>')))).toEqual([]);
  });

  it('the base itself (no change at all) passes rules 1-8, and FAILS rule 9 on its direct audio references (the pre-R4 FE: positive control)', () => {
    const out = classify({ base: baseFiles, head: { ...srcFiles, ...baseFiles } });
    expect(out.failing).toEqual([9]);
    const r9 = out.results.find((r) => r.rule === 9)?.findings ?? [];
    expect(r9.some((f) => /'\.\.\/audio\/fightAudio' reaches src\/audio/.test(f))).toBe(true); // the import of the play facade
    expect(r9.filter((f) => /'playPickTick' \(from the non-allowlisted/.test(f))).toHaveLength(3); // its three call sites
    expect(r9.some((f) => /useGameAudio is called 0 time/.test(f))).toBe(true); // and no hook
  });
});

describe('diff guard rule 9 (WI-5b-R4): FE makes no audio reference except the frozen allowlist', () => {
  const CTL = '  const ctl = useFightController();\n';
  const HOOK = '  useGameAudio(toAudioView(ctl));\n';
  const GA_IMPORT = "import { toAudioView, useGameAudio } from '../audio/gameAudio';\n";
  const PICK = `${GA_IMPORT}import { playPickTick } from '../audio/fightAudio';\n`;
  const KEY_IF = "      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {\n";
  const KEY_SET = '        if (nextId !== playerId) setPlayerId(nextId);\n';
  const KEY_GUARD = "    if (phase !== 'charSelect') return undefined;\n    // Only SELECTABLE fighters";
  const FAR = 'const effectiveArenaId = campaignNode ? campaignNode.arenaId : arenaId;\n';
  const MONEY = `${CTL}  const hot = ctl.stakeLamports > 10n;\n`;
  const CLEAN = `${CTL}  const hot = ctl.mode === 'cpu';\n`;
  type H = Record<string, string>;
  /** The key handler calls playPickTick again (the HEAD-era shape), imported from the play facade. */
  const keyPlay = (h: H): void => {
    h[FE] = once(h[FE], GA_IMPORT, PICK);
    h[FE] = once(h[FE], KEY_SET, '        if (nextId !== playerId) {\n          playPickTick();\n          setPlayerId(nextId);\n        }\n');
  };
  /**
   * One bypass shape, three ways: `audio(h, decl)` plants it WITH an audio reference, `twin(h, decl)` plants the same shape WITHOUT one.
   *   money + audio  -> fails, rule 9 among the failing rules (rule 8 too where it can see the money: defence in depth)
   *   clean + audio  -> fails EXACTLY {9}: the guarantee is the architecture, whatever the guard
   *   clean twin     -> passes every rule: rule 9 is not keyed on the shape or the guard, only on the audio reference
   */
  const matrix = (audio: (h: H, decl: string) => void, twin: (h: H, decl: string) => void): number[] => {
    const m = run((h) => audio(h, MONEY));
    expect(m, 'the money-gated shape with an audio reference must fail rule 9').toContain(9);
    expect(run((h) => audio(h, CLEAN)), 'the money-free shape with an audio reference fails EXACTLY {9}').toEqual([9]);
    expect(run((h) => twin(h, CLEAN)), 'the money-free twin without an audio reference passes every rule').toEqual([]);
    return m;
  };

  it('B1 early return before the call (`if (hot) return;` in the key handler, r2 R8c)', () => {
    const m = matrix(
      (h, d) => (keyPlay(h), (h[FE] = once(h[FE], CTL, d)), (h[FE] = once(h[FE], KEY_IF, `      if (hot) return;\n${KEY_IF}`))),
      (h, d) => ((h[FE] = once(h[FE], CTL, d)), (h[FE] = once(h[FE], KEY_IF, `      if (hot) return;\n${KEY_IF}`))),
    );
    expect(m).toEqual([8, 9]);
  });

  it('B2 guarded registration (`if (phase !== \'charSelect\' || hot) return undefined;`, r2 R8d)', () => {
    const m = matrix(
      (h, d) => (keyPlay(h), (h[FE] = once(h[FE], CTL, d)), (h[FE] = once(h[FE], KEY_GUARD, KEY_GUARD.replace("phase !== 'charSelect')", "phase !== 'charSelect' || hot)")))),
      (h, d) => ((h[FE] = once(h[FE], CTL, d)), (h[FE] = once(h[FE], KEY_GUARD, KEY_GUARD.replace("phase !== 'charSelect')", "phase !== 'charSelect' || hot)")))),
    );
    expect(m).toEqual([8, 9]);
  });

  it('B3 a ternary that picks the callback (`hot ? () => playPickTick() : () => undefined`, r2 R8e)', () => {
    matrix(
      (h, d) => ((h[FE] = once(h[FE], GA_IMPORT, PICK)), (h[FE] = once(h[FE], CTL, d)), (h[FE] = once(h[FE], FAR, `${FAR}  const onTick = hot ? () => playPickTick() : () => undefined;\n  void onTick;\n`))),
      (h, d) => ((h[FE] = once(h[FE], CTL, d)), (h[FE] = once(h[FE], FAR, `${FAR}  const onTick = hot ? () => setArenaId(arenaId) : () => undefined;\n  void onTick;\n`))),
    );
  });

  it('B4 a named callback registered under a guard elsewhere (`const onHot = () => playPickTick();` ... `if (hot) addEventListener(...)`, r3 R8f)', () => {
    const reg = (h: H): void => {
      h[FE] = once(h[FE], KEY_GUARD, `${KEY_GUARD.split('\n')[0]}\n    if (hot) window.addEventListener('x', onHot);\n    ${KEY_GUARD.split('\n')[1]}`);
    };
    matrix(
      (h, d) => ((h[FE] = once(h[FE], GA_IMPORT, PICK)), (h[FE] = once(h[FE], CTL, d)), (h[FE] = once(h[FE], FAR, `${FAR}  const onHot = () => playPickTick();\n`)), reg(h)),
      (h, d) => ((h[FE] = once(h[FE], CTL, d)), (h[FE] = once(h[FE], FAR, `${FAR}  const onHot = () => undefined;\n`)), reg(h)),
    );
  });

  it('B5 the function passed as a VALUE (`if (hot) setTimeout(playPickTick, 0);`, r3 survivor R8e\')', () => {
    matrix(
      (h, d) => ((h[FE] = once(h[FE], GA_IMPORT, PICK)), (h[FE] = once(h[FE], CTL, d)), (h[FE] = once(h[FE], KEY_SET, `        if (hot) setTimeout(playPickTick, 0);\n${KEY_SET}`))),
      (h, d) => ((h[FE] = once(h[FE], CTL, d)), (h[FE] = once(h[FE], KEY_SET, `        if (hot) setTimeout(() => undefined, 0);\n${KEY_SET}`))),
    );
  });

  it('B6 a WRAPPER helper `maybe(f)` that holds the guard (r3 survivor R8f\')', () => {
    const maybe = '  const maybe = (f: () => void): void => {\n    if (hot) return;\n    f();\n  };\n';
    matrix(
      (h, d) => ((h[FE] = once(h[FE], GA_IMPORT, PICK)), (h[FE] = once(h[FE], CTL, `${d}${maybe}`)), (h[FE] = once(h[FE], KEY_SET, `        maybe(playPickTick);\n${KEY_SET}`))),
      (h, d) => ((h[FE] = once(h[FE], CTL, `${d}${maybe}`)), (h[FE] = once(h[FE], KEY_SET, `        maybe(() => undefined);\n${KEY_SET}`))),
    );
  });

  it('B7 the guard in a BARE BLOCK before the call (`{ if (hot) return; }`, r3 survivor R8g)', () => {
    matrix(
      (h, d) => (keyPlay(h), (h[FE] = once(h[FE], CTL, d)), (h[FE] = once(h[FE], KEY_IF, `      {\n        if (hot) return;\n      }\n${KEY_IF}`))),
      (h, d) => ((h[FE] = once(h[FE], CTL, d)), (h[FE] = once(h[FE], KEY_IF, `      {\n        if (hot) return;\n      }\n${KEY_IF}`))),
    );
  });

  it('B8 the guard in TRY/FINALLY before the call (r3 survivor R8g2)', () => {
    const tf = '      try {\n        if (hot) return;\n      } finally {\n        void 0;\n      }\n';
    matrix(
      (h, d) => (keyPlay(h), (h[FE] = once(h[FE], CTL, d)), (h[FE] = once(h[FE], KEY_IF, `${tf}${KEY_IF}`))),
      (h, d) => ((h[FE] = once(h[FE], CTL, d)), (h[FE] = once(h[FE], KEY_IF, `${tf}${KEY_IF}`))),
    );
  });

  it('B9 an IMPORTED helper: `gate(ctl, playPickTick)` (r3 survivor R8h), and a helper module that imports the sound itself', () => {
    const GATE = 'src/ui/zzGate.ts';
    const gateLine = `${GA_IMPORT}import { gate } from './zzGate';\n`;
    matrix(
      (h, d) => {
        h[GATE] = 'export function gate(c: { mode: unknown }, f: () => void): void {\n  if (c.mode) f();\n}\n';
        h[FE] = once(h[FE], GA_IMPORT, `${PICK}import { gate } from './zzGate';\n`);
        h[FE] = once(h[FE], CTL, d);
        h[FE] = once(h[FE], KEY_SET, `        gate(ctl, playPickTick);\n${KEY_SET}`);
      },
      (h, d) => {
        h[GATE] = 'export function gate(c: { mode: unknown }, f: () => void): void {\n  if (c.mode) f();\n}\n';
        h[FE] = once(h[FE], GA_IMPORT, gateLine);
        h[FE] = once(h[FE], CTL, d);
        h[FE] = once(h[FE], KEY_SET, `        gate(ctl, () => undefined);\n${KEY_SET}`);
      },
    );
    // the helper module plays the sound ITSELF: FE never names an audio identifier, but its import reaches src/audio
    const SFX = 'src/ui/zzSfx.ts';
    const viaModule = (h: H): void => {
      h[SFX] = "import { playPickTick } from '../audio/fightAudio';\nexport function gate(c: { mode: unknown }): void {\n  if (c.mode) playPickTick();\n}\n";
      h[FE] = once(h[FE], GA_IMPORT, `${GA_IMPORT}import { gate } from './zzSfx';\n`);
      h[FE] = once(h[FE], KEY_SET, `        gate(ctl);\n${KEY_SET}`);
    };
    expect(run(viaModule)).toEqual([9]);
    const { base, head } = intended();
    viaModule(head);
    expect(classify({ base, head }).results.find((r) => r.rule === 9)?.findings.join('\n')).toMatch(/'\.\/zzSfx' reaches src\/audio \(src\/audio\//);
  });

  it('B10 the hook\'s argument chosen by a condition: `useGameAudio(hot ? toAudioView(ctl) : toAudioView(ctl))`', () => {
    const m = matrix(
      (h, d) => ((h[FE] = once(h[FE], CTL, d)), (h[FE] = once(h[FE], HOOK, '  useGameAudio(hot ? toAudioView(ctl) : toAudioView(ctl));\n'))),
      (h, d) => (h[FE] = once(h[FE], CTL, d)), // twin: the literal hook, with the same (unused) flag declared
    );
    expect(m).toEqual([8, 9]); // rule 8 follows the hook's arguments too
  });

  it('B11 a SPREAD into the view: `useGameAudio({ ...toAudioView(ctl), x: hot })`', () => {
    matrix(
      (h, d) => ((h[FE] = once(h[FE], CTL, d)), (h[FE] = once(h[FE], HOOK, '  useGameAudio({ ...toAudioView(ctl), x: hot });\n'))),
      (h, d) => (h[FE] = once(h[FE], CTL, d)),
    );
  });

  it('the hook itself: twice, inside a branch, moved into a callback, or with a different `ctl` -> exactly {9}', () => {
    expect(run((h) => (h[FE] = once(h[FE], HOOK, `${HOOK}${HOOK}`)))).toEqual([9]);
    expect(run((h) => (h[FE] = once(h[FE], HOOK, '  if (reduced) {\n    useGameAudio(toAudioView(ctl));\n  }\n')))).toEqual([9]);
    expect(run((h) => (h[FE] = once(h[FE], HOOK, '  const later = () => useGameAudio(toAudioView(ctl));\n  void later;\n')))).toEqual([9]);
    expect(run((h) => (h[FE] = once(h[FE], HOOK, '')))).toEqual([9]); // no hook at all (its import is then unused: also a finding)
    expect(run((h) => (h[FE] = once(h[FE], CTL, "  const ctl = { ...useFightController(), phase: 'charSelect' as const };\n")))).toEqual([9]);
    expect(run((h) => (h[FE] = once(h[FE], FAR, `${FAR}  ctl.phase = 'charSelect';\n`)))).toEqual([9]); // a write to a field the view reads
    // ...also through an ALIAS (the hook's `ctl` itself is never written here: only the field rule can see it)
    expect(run((h) => (h[FE] = once(h[FE], FAR, `${FAR}  const alias = ctl;\n  alias.mode = 'cpu';\n`)))).toEqual([9]);
    expect(run((h) => (h[FE] = once(h[FE], FAR, `${FAR}  const alias = ctl;\n  void alias.mode;\n`)))).toEqual([]); // twin: a READ is fine
    expect(run((h) => (h[FE] = once(h[FE], FAR, `${FAR}  Object.assign(ctl, { mode: 'cpu' });\n`)))).toEqual([9]);
    // and the exchange statement: an extra argument, or a second call
    expect(run((h) => (h[FE] = once(h[FE], '    const stopAudio = useExchangeAudio({ conductor, p1Id: p1Def.id as FighterId, p2Id: p2Def.id as FighterId });\n', '    const stopAudio = useExchangeAudio({ conductor, p1Id: p1Def.id as FighterId, p2Id: p1Def.id as FighterId });\n')))).toContain(9);
  });

  it('data-sfx: only a string literal naming a frozen cue, on an intrinsic element without a spread, at the frozen number of sites -> otherwise exactly {9}', () => {
    const GRID = '<div className="fr-select-grid" data-sfx="pickTick">';
    expect(run((h) => (h[FE] = once(h[FE], GRID, '<div className="fr-select-grid" data-sfx={reduced ? \'pickTick\' : \'none\'}>')))).toEqual([9]);
    expect(run((h) => (h[FE] = once(h[FE], GRID, '<div className="fr-select-grid" data-sfx="boom">')))).toEqual([9]);
    expect(run((h) => (h[FE] = once(h[FE], GRID, '<div className="fr-select-grid" data-sfx="pickTick" {...{ title: \'x\' }}>')))).toEqual([9]);
    expect(run((h) => (h[FE] = once(h[FE], GRID, `<div data-sfx="pickTick">${GRID}`).replace('</div>\n              {/* EARNABLE', '</div></div>\n              {/* EARNABLE')))).toContain(9);
    expect(run((h) => (h[FE] = once(h[FE], FAR, `${FAR}  const sfxName = 'pickTick';\n  void sfxName;\n`)))).toEqual([]); // R5: a NAME containing "sfx" is not judged any more (sites are); the attribute itself as a string still is:
    expect(run((h) => (h[FE] = once(h[FE], FAR, `${FAR}  const spreadMe = { 'data-sfx': 'pickTick' };
  void spreadMe;
`)))).toEqual([9]);
    expect(run((h) => (h[FE] = once(h[FE], FAR, `${FAR}  stageRef.current?.setAttribute('aria-pressed', 'true');\n`)))).toEqual([9]);
    expect(run((h) => (h[FE] = once(h[FE], FAR, `${FAR}  void stageRef.current?.dataset;\n`)))).toEqual([9]);
  });

  it('no side door: an <audio> element, a direct AudioContext, the debug audio global, a window element access -> exactly {9}', () => {
    expect(run((h) => (h[FE] = once(h[FE], '<div className="fr-select-grid" data-sfx="pickTick">', '<div className="fr-select-grid" data-sfx="pickTick"><audio src="x.ogg" />')))).toEqual([9]);
    expect(run((h) => (h[FE] = once(h[FE], FAR, `${FAR}  const ac = typeof AudioContext === 'undefined' ? null : new AudioContext();\n  void ac;\n`)))).toEqual([9]);
    expect(run((h) => (h[FE] = once(h[FE], FAR, `${FAR}  void (window as unknown as Record<string, unknown>)['__standoff' + 'Audio'];\n`)))).toEqual([9]);
    expect(run((h) => (h[FE] = once(h[FE], FAR, `${FAR}  void import('../audio/fightAudio');\n`)))).toEqual([9]);
  });

  it('the debug probe may never reach a sounding module: its import graph is frozen', () => {
    expect(run((h) => (h['src/audio/debug/syncProbe.ts'] = `import { playPickTick } from '../fightAudio';\nvoid playPickTick;\n${h['src/audio/debug/syncProbe.ts']}`))).toEqual([9]);
  });
});

describe('diff guard rule 9, REPO-WIDE (WI-5b-R5 rulings 2-3): the round-4 escapes, each a failing control with a money-free twin that passes', () => {
  const GRID = '<div className="fr-select-grid" data-sfx="pickTick">';
  const IMP = "import { toAudioView, useGameAudio } from '../audio/gameAudio';\n";
  const HOOK = '  useGameAudio(toAudioView(ctl));\n';
  const CT_ARIA = '      aria-pressed={selected}\n      aria-label={def.name}';
  const CT_CLASS = "      className={`fr-select-tile${selected ? ' fr-select-selected' : ''}`}";
  type H = Record<string, string>;
  /** money-gated escape -> rule 9 among the failing rules; money-free escape -> EXACTLY {9}; twin without the audio surface -> passes. */
  const matrix = (escape: (h: H, money: boolean) => void, twin: (h: H) => void, exact9ForMoney = false): void => {
    const m = run((h) => escape(h, true));
    expect(m, 'the money-gated escape must fail rule 9').toContain(9);
    if (exact9ForMoney) expect(m).toEqual([9]);
    expect(run((h) => escape(h, false)), 'the money-free escape fails EXACTLY {9}: the site / the API itself is the finding').toEqual([9]);
    expect(run(twin), 'the twin without the pinned surface passes every rule').toEqual([]);
  };
  const cond = (money: boolean): string => (money ? 'ctl.balanceLamports > 100n' : "ctl.mode === 'cpu'");

  it('E1 a hidden <span aria-pressed={...}> inside the data-sfx grid (the round-4 hook read aria-pressed on document.body)', () => {
    matrix(
      (h, money) => (h[FE] = once(h[FE], GRID, `${GRID}<span hidden aria-pressed={${cond(money)} ? "true" : "false"} />`)),
      // WI-5b-R7: nothing may be added INSIDE a region any more (its whole subtree is frozen), so the twin sits OUTSIDE it
      (h) => (h[FE] = once(h[FE], GRID, `<span hidden data-x={ctl.mode === 'cpu' ? "a" : "b"} />${GRID}`)),
      true,
    );
  });

  it('E2 a SIBLING FILE src/ui/Sib.tsx with its own data-sfx region and aria-pressed, rendered by FE', () => {
    const sib = (attrs: string): string => `import type { JSX } from 'react';\nexport function Sib({ on }: { on: boolean }): JSX.Element {\n  return (<span hidden${attrs}><i data-on={on ? 'a' : 'b'} /></span>);\n}\n`;
    const plant = (h: H, attrs: string, prop: string): void => {
      h['src/ui/Sib.tsx'] = sib(attrs);
      h[FE] = once(h[FE], IMP, `${IMP}import { Sib } from './Sib';\n`);
      h[FE] = once(h[FE], GRID, `<Sib on={${prop}} />${GRID}`);
    };
    matrix((h, money) => plant(h, ' data-sfx="pickTick"', cond(money)), (h) => plant(h, '', cond(false)));
    // the same sibling with a pressed child and no region is a finding too (aria-pressed is pinned across src/ui)
    expect(run((h) => {
      h['src/ui/Sib.tsx'] = "import type { JSX } from 'react';\nexport function Sib({ on }: { on: boolean }): JSX.Element {\n  return <i aria-pressed={on} />;\n}\n";
      h[FE] = once(h[FE], IMP, `${IMP}import { Sib } from './Sib';\n`);
      h[FE] = once(h[FE], GRID, `<Sib on={${cond(false)}} />${GRID}`);
    })).toEqual([9]);
  });

  it('E3 a region in a WRAPPER whose name does not contain "sfx" (the round-4 check keyed on the substring), and the frozen region moved away', () => {
    const wrapperFn = (withRegion: boolean): string => `
function Wrapper({ on, children }: { on: boolean; children: React.ReactNode }): JSX.Element {
  return on ? <div${withRegion ? ' data-sfx="pickTick"' : ''} style={{ display: 'contents' }}>{children}</div> : <div style={{ display: 'contents' }}>{children}</div>;
}
`;
    const plant = (h: H, on: string, withRegion: boolean): void => {
      h[FE] = once(h[FE], GRID, `<Wrapper on={${on}}><i className="x" /></Wrapper>${GRID}`);
      h[FE] = `${h[FE]}${wrapperFn(withRegion)}`;
    };
    matrix((h, money) => plant(h, cond(money), true), (h) => plant(h, cond(false), false));
    // the frozen region itself removed from the grid (the region "moved" into some wrapper) is a finding on its own
    expect(run((h) => (h[FE] = once(h[FE], GRID, '<div className="fr-select-grid">')))).toEqual([9]);
  });

  it('E4 aria-pressed DECOUPLED from the highlight (`aria-pressed={selected && armedFlag}`, a module flag set from money: 0 ticks, highlight unchanged) and the highlight class decoupled from `selected`', () => {
    const armed = (h: H, money: boolean): void => {
      h[FE] = once(h[FE], 'function CharacterTile({', 'let armedFlag = true;\nfunction CharacterTile({');
      h[FE] = once(h[FE], CT_ARIA, '      aria-pressed={selected && armedFlag}\n      aria-label={def.name}');
      h[FE] = once(h[FE], HOOK, `${HOOK}  armedFlag = ${cond(money)};\n`);
    };
    matrix(armed, (h) => {
      h[FE] = once(h[FE], 'function CharacterTile({', 'let armedFlag = true;\nfunction CharacterTile({');
      h[FE] = once(h[FE], HOOK, `${HOOK}  armedFlag = ${cond(false)};\n`);
    });
    // the highlight itself conditioned apart from `selected` (className not the pinned text) is a finding even money-free
    expect(run((h) => (h[FE] = once(h[FE], CT_CLASS, "      className={`fr-select-tile${selected && Math.random() > 0 ? ' fr-select-selected' : ''}`}")))).toEqual([9]);
    // ...and the highlight class used anywhere else (a fake highlighted tile)
    expect(run((h) => (h[FE] = once(h[FE], GRID, `${GRID}<i className="fr-select-tile fr-select-selected" hidden />`)))).toEqual([9]);
  });

  it('E5 a sibling ping.ts that makes sound itself (`new AudioContext()`, `new Audio()`), called as ping(ctl.balanceLamports) from FE', () => {
    const viaFe = (h: H, arg: string): void => {
      h[FE] = once(h[FE], IMP, `${IMP}import { ping } from './ping';\n`);
      h[FE] = once(h[FE], HOOK, `${HOOK}  useEffect(() => { ping(${arg}); }, [${arg}]);\n`);
    };
    const ctx = "export function ping(n: number | bigint): void {\n  const C = (globalThis as unknown as { AudioContext?: typeof AudioContext }).AudioContext;\n  if (C) void new C();\n  void n;\n}\n";
    const el = "export function ping(n: number | bigint): void {\n  const a = new Audio('/x.ogg');\n  void a.play();\n  void n;\n}\n";
    const quiet = 'export function ping(n: number | bigint): void {\n  void n;\n}\n';
    matrix((h, money) => ((h['src/ui/ping.ts'] = ctx), viaFe(h, money ? 'ctl.balanceLamports' : 'ctl.mode')), (h) => ((h['src/ui/ping.ts'] = quiet), viaFe(h, 'ctl.mode')));
    matrix((h, money) => ((h['src/ui/ping.ts'] = el), viaFe(h, money ? 'ctl.balanceLamports' : 'ctl.mode')), (h) => ((h['src/ui/ping.ts'] = quiet), viaFe(h, 'ctl.mode')));
    // the API is banned in ANY src file outside src/audio, imported by FE or not; the string form and <audio> too; a src/audio file may
    for (const body of ["export const x = 'AudioContext';\n", 'export const k = () => <audio src="x.ogg" />;\n', "export const w = (window as unknown as Record<string, unknown>)['__standoff' + 'Audio'];\n"]) {
      expect(run((h) => (h['src/ui/zz.tsx'] = body)), body).toEqual([9]);
    }
    expect(run((h) => (h['src/audio/zz.ts'] = 'export const make = (): AudioContext => new AudioContext();\n'))).toEqual([]);
    // a non-frozen module importing src/audio (even unused by FE) is a finding
    expect(run((h) => (h['src/ui/zz.ts'] = "import { playPickTick } from '../audio/fightAudio';\nexport const z = playPickTick;\n"))).toEqual([9]);
  });

  it('positive control: the repo-wide scan reads the real sites (removing one frozen site fails; the real tree passes)', () => {
    expect(run((h) => (h['src/ui/shared/BetConsole.tsx'] = h['src/ui/shared/BetConsole.tsx'].replace('aria-pressed={on}', 'aria-pressed={on || false}')))).toEqual([9]);
    expect(run(() => undefined)).toEqual([]);
  });

  // ---- WI-5b-R7 ruling 2 (verifier ghostConcat / pingSplit, second opinion MED A, LOW D): each a failing control with a passing twin ----
  const viaFe7 = (h: H, arg: string): void => {
    h[FE] = once(h[FE], IMP, `${IMP}import { ping } from './ping';\n`);
    h[FE] = once(h[FE], HOOK, `${HOOK}  useEffect(() => { ping(${arg}); }, [${arg}]);\n`);
  };
  const ping7 = (escape: (money: boolean) => string, twin: string): void => {
    matrix((h, money) => ((h['src/ui/ping.ts'] = escape(money)), viaFe7(h, money ? 'ctl.balanceLamports' : 'ctl.mode')), (h) => ((h['src/ui/ping.ts'] = twin), viaFe7(h, 'ctl.mode')));
  };

  it('R7a ghostConcat: an empty span INSIDE the grid whose class gains "fr-select-" + "selected" (no literal token): the frozen region subtree fails; the twin (same concat, outside the regions) passes', () => {
    matrix(
      (h, money) => (h[FE] = once(h[FE], GRID, `${GRID}<span className={"fr-select-tile" + (${cond(money)} ? " fr-select-" + "selected" : "")} />`)),
      (h) => (h[FE] = once(h[FE], GRID, `<span className={"fr-select-" + (${cond(false)} ? "a" : "b")} />${GRID}`)),
      true,
    );
  });

  it('R7b pingSplit: Reflect.get(globalThis, ["Aud","io","Context"].join("")) in a sibling ping.ts: dynamic global access fails; Reflect.get on a LOCAL object passes', () => {
    ping7(
      () => 'export function ping(n: number | bigint): void {\n  const k = ["Aud", "io", "Context"].join("");\n  const C = Reflect.get(globalThis, k) as (new () => object) | undefined;\n  if (C) void new C();\n  void n;\n}\n',
      'export function ping(n: number | bigint): void {\n  const o = { ab: 1 };\n  void Reflect.get(o, ["a", "b"].join(""));\n  void n;\n}\n',
    );
    // the same global used as a value any other way: an alias, a helper argument, Object.getOwnPropertyDescriptor
    for (const body of ['export const g = globalThis;\n', 'const get = (o: object, k: string): unknown => (o as Record<string, unknown>)[k];\nexport const c = get(self, "x");\n', 'export const d = Object.getOwnPropertyDescriptor(window, "x");\n']) {
      expect(run((h) => (h['src/ui/zz.ts'] = body)), body).toEqual([9]);
    }
    // twins: a static member, typeof, and a LOCAL binding named like a global (the relay's `const self = ...`) are not dynamic access
    for (const body of ['export const m = window.matchMedia("(pointer: coarse)");\n', 'export const has = typeof window !== "undefined";\n', 'export function f(self: { id: number }): number {\n  return [self].length;\n}\n']) {
      expect(run((h) => (h['src/ui/zz.ts'] = body)), body).toEqual([]);
    }
  });

  it('R7c a SECOND CharacterTile with a money-conditioned `selected` under opacity:0 (second opinion MED A): inside the grid and outside it, the frozen tile call sites fail; an opacity:0 div with no tile passes', () => {
    const tile = (money: boolean): string => `<div style={{ opacity: 0 }}><CharacterTile def={FIGHTERS[playerId]} assetBase={ASSET_BASE} selected={${cond(money)}} onSelect={() => undefined} /></div>`;
    matrix((h, money) => (h[FE] = once(h[FE], GRID, `${GRID}${tile(money)}`)), (h) => (h[FE] = once(h[FE], GRID, `<div style={{ opacity: 0 }}><i className="x" /></div>${GRID}`)), true);
    matrix((h, money) => (h[FE] = once(h[FE], GRID, `${tile(money)}${GRID}`)), (h) => (h[FE] = once(h[FE], GRID, `<div style={{ opacity: 0 }}><i className="x" /></div>${GRID}`)), true);
  });

  it('R7d window["Audio" + "Context"], eval, new Function in a sibling ping.ts: each fails; a static window member, a function NAMED evaluate, and new Map pass', () => {
    ping7(() => 'export function ping(n: number | bigint): void {\n  const C = (window as unknown as Record<string, unknown>)["Aud" + "ioContext"];\n  void C;\n  void n;\n}\n', 'export function ping(n: number | bigint): void {\n  void window.matchMedia("(pointer: coarse)");\n  void n;\n}\n');
    ping7(() => 'export function ping(n: number | bigint): void {\n  if (n) eval("1");\n}\n', 'export function ping(n: number | bigint): void {\n  const evaluate = (x: unknown): unknown => x;\n  void evaluate(n);\n}\n');
    ping7(() => 'export function ping(n: number | bigint): void {\n  if (n) new Function("return 1")();\n}\n', 'export function ping(n: number | bigint): void {\n  void new Map([[n, 1]]);\n}\n');
    for (const body of ['export const f = Function("return 1");\n', 'export const g = ({}).constructor.constructor("return 1");\n', 'export const t = (): void => void setTimeout("1", 0);\n']) {
      expect(run((h) => (h['src/ui/zz.ts'] = body)), body).toEqual([9]);
    }
  });

  it('R7e (LOW D) an unmuted <video> in src/ui, and speechSynthesis outside src/audio, fail; a muted <video> and a variable named speech pass', () => {
    matrix((h) => (h[FE] = once(h[FE], GRID, `<video src="x.webm" autoPlay playsInline />${GRID}`)), (h) => (h[FE] = once(h[FE], GRID, `<video src="x.webm" autoPlay muted playsInline />${GRID}`)), true);
    expect(run((h) => (h[FE] = once(h[FE], GRID, `<video src="x.webm" muted={false} />${GRID}`)))).toEqual([9]);
    ping7(() => 'export function ping(n: number | bigint): void {\n  if (n) speechSynthesis.speak(new SpeechSynthesisUtterance("x"));\n}\n', 'export function ping(n: number | bigint): void {\n  const speech = String(n);\n  void speech;\n}\n');
  });

  it('R7 a SELF-CLOSING data-sfx element (no subtree for the region freeze) is still a non-frozen data-sfx site', () => {
    expect(run((h) => (h[FE] = once(h[FE], GRID, `<i data-sfx="pickTick" />${GRID}`)))).toEqual([9]);
  });

  // ---- WI-5b-R8 (verifier MAJOR 2): a money-conditioned dim on a wrapper ABOVE a region (inline style or a toggled class), the JSX
  // ancestry of each region is frozen; the twin dims a SIBLING (not an ancestor) and passes ----
  const BOTTOM = '<div className="fr-select-bottom">';
  it('R8a outerDimInline: `style={{ opacity: <money> ? 0 : 1 }}` on the wrapper above the grid fails (the ancestry); the twin on a sibling passes', () => {
    matrix(
      (h, money) => (h[FE] = once(h[FE], BOTTOM, `<div className="fr-select-bottom" style={{ opacity: ${cond(money)} ? 0 : 1 }}>`)),
      (h) => (h[FE] = once(h[FE], GRID, `<div style={{ opacity: ${cond(false)} ? 0.5 : 1 }} />${GRID}`)),
      true,
    );
  });

  it('R8b outerDimClass: a className toggled on the wrapper above the grid (with a CSS rule opacity:0) fails; the twin toggles a sibling', () => {
    matrix(
      (h, money) => (h[FE] = once(h[FE], BOTTOM, `<div className={${cond(money)} ? "fr-select-bottom fr-select-dim" : "fr-select-bottom"}>`)),
      (h) => (h[FE] = once(h[FE], GRID, `<i className={${cond(false)} ? "fr-x-dim" : "fr-x"} />${GRID}`)),
      true,
    );
  });

  // ---- WI-5c (verifier LOW, round 9): (g7) imperative .muted / .volume / .style writes in src/ui, scope-aware; every control has a twin ----
  const G7_CONTROLS = [
    'export function f(v: HTMLVideoElement): void { v.muted = false; }',
    'export function f(v: HTMLVideoElement): void { v.volume++; }',
    "export function f(v: HTMLVideoElement): void { v['muted'] = false; }",
    "export function f(v: HTMLVideoElement): void { Reflect.set(v, 'muted', false); }",
    'export function f(v: HTMLVideoElement): void { Object.assign(v, { muted: false }); }',
    "export function f(v: HTMLVideoElement): void { Object.defineProperty(v, 'volume', { value: 0 }); }",
    "export function f(el: HTMLElement): void { el.style.opacity = '0'; }",
    "export function f(el: HTMLElement): void { const s = el.style; s.opacity = '0'; }",
    "export function f(el: HTMLElement): void { const { style } = el; style.opacity = '0'; }",
    "export function f(el: HTMLElement): void { const { style: st } = el; st.setProperty('opacity', '0'); }",
    "export function f(el: HTMLElement): void { Object.assign(el.style, { opacity: '0' }); }",
    "const paint = (s: { opacity: string }): void => { s.opacity = '0'; };\nexport function f(el: HTMLElement): void { paint(el.style); }",
    "const paint = (s: { opacity: string }): void => { s.opacity = '0'; };\nexport function f(el: HTMLElement): void { const s = el.style; paint(s); }",
    'export function f(v: Record<string, unknown>, k: string): void { v[k] = 1; }',
  ];
  const G7_TWINS = [
    'export function f(v: HTMLVideoElement): boolean { return v.muted; }',
    "export function f(v: object): void { Reflect.set(v, 'title', 'x'); }",
    'export const o = Object.assign({}, { muted: false });',
    'export function f(): number { const style = { opacity: 0 }; style.opacity = 1; return style.opacity; }',
    "export function g(style: { opacity: string }): void { style.opacity = '0'; }",
    'export function f(el: HTMLElement): string { return el.style.opacity; }',
    "export function f(el: HTMLElement): void { const s = el.style; void s.opacity; { const s = { opacity: '1' }; s.opacity = '0'; } }",
    'export function f(v: Record<string, unknown>): void { v.title = 1; }',
  ];
  it('G7 each imperative .muted / .volume / .style write, alias (const, destructured, renamed), escape and dynamic-key write in a src/ui file FAILS {9}; its twin (a read, a fresh object, a shadowing local, a parameter, a static key) passes', () => {
    for (const body of G7_CONTROLS) expect(run((h) => (h['src/ui/zz.ts'] = body)), body).toEqual([9]);
    for (const body of G7_TWINS) expect(run((h) => (h['src/ui/zz.ts'] = body)), body).toEqual([]);
  });

  it('G7 the FROZEN style / dynamic-key sites in FE: a new style write, a changed pinned write and a new dynamic-key write each fail {9}; the real tree passes', () => {
    const leave = "    if (el) el.style.transform = '';\n";
    expect(run((h) => (h[FE] = once(h[FE], leave, `${leave}    if (el) el.style.opacity = '0';\n`)))).toEqual([9]);
    expect(run((h) => (h[FE] = once(h[FE], leave, "    if (el) el.style.transform = 'none';\n")))).toEqual([9]);
    expect(run((h) => (h[FE] = once(h[FE], '                videoRefs.current[key] = el;\n', '                videoRefs.current[key] = el;\n                videoRefs.current[key + 1] = el;\n')))).toEqual([9]);
    expect(run(() => undefined)).toEqual([]);
  });

  it('R7 positive control: the real tree carries exactly the frozen tile call sites and region fingerprints (a change to a region body fails)', () => {
    expect(run((h) => (h[FE] = once(h[FE], '<LockedTile key={def.id} nodeId={bossNodeId(def.id) ?? undefined} />', '<LockedTile key={def.id} nodeId={bossNodeId(def.id) ?? 0} />')))).toEqual([9]);
    expect(run(() => undefined)).toEqual([]);
  });
});

describe('diff guard: the pieces', () => {
  it('diffLines is a correct minimal line diff (Myers), on known cases', () => {
    const show = (a: string[], b: string[]): string => diffLines(a, b).map((o) => (o.t === '=' ? ` ${a[o.a]}` : o.t === '-' ? `-${a[o.a]}` : `+${b[o.b]}`)).join('|');
    expect(show(['a', 'b', 'c'], ['a', 'b', 'c'])).toBe(' a| b| c');
    expect(show(['a', 'b', 'c'], ['a', 'c'])).toBe(' a|-b| c');
    expect(show(['a', 'c'], ['a', 'b', 'c'])).toBe(' a|+b| c');
    expect(show([], ['x'])).toBe('+x');
    expect(show(['x'], [])).toBe('-x');
    // a property: applying the ops reproduces b, and the edit count is minimal for a known pair
    const a = 'abcabba'.split('');
    const b = 'cbabac'.split('');
    const ops = diffLines(a, b);
    expect(ops.filter((o) => o.t !== '-').map((o) => (o.t === '=' ? a[o.a] : b[o.b])).join('')).toBe('cbabac');
    expect(ops.filter((o) => o.t !== '=').length).toBe(5); // Myers' paper example: D = 5
  });

  it('hunksOf groups like git -U3: changes 6 equal lines apart share a hunk, 7 apart do not', () => {
    const lines = Array.from({ length: 30 }, (_, i) => `l${i}`);
    const near = [...lines];
    near[5] = 'X';
    near[12] = 'Y'; // 6 equal lines between
    expect(hunksOf(lines.join('\n'), near.join('\n'))).toHaveLength(1);
    const far = [...lines];
    far[5] = 'X';
    far[13] = 'Y'; // 7 equal lines between
    expect(hunksOf(lines.join('\n'), far.join('\n'))).toHaveLength(2);
  });

  it('the forbidden regex is the rgc5 (c) one and is case-insensitive; a positive control and negative controls', () => {
    for (const s of ['committedStakeRef', 'ctl.receipt', 'balanceLamports', 'Payout', '10n', 'settleMatch', 'multBps', 'bigint', 'streak']) expect(s, s).toMatch(FORBIDDEN_RE);
    for (const s of ['commitLead', 'recommitCue', 'contact', 'n1', 'ok']) expect(s, s).not.toMatch(FORBIDDEN_RE);
  });

  it('rule 8 strips comments but keeps strings: a money word in a closure comment is not a hit, inside a string it is', () => {
    const fe = headFiles[FE];
    const commented = once(fe, '  const ctl = useFightController();\n  const reduced = useReducedMotion();\n', '  const ctl = useFightController();\n  const reduced = useReducedMotion(); // never the receipt\n');
    expect(rule8(commented).hits).toEqual([]);
    const stringed = once(fe, 'const effectiveArenaId = campaignNode ? campaignNode.arenaId : arenaId;', "const effectiveArenaId = campaignNode ? campaignNode.arenaId : (ctl as any)['receipt'] ? arenaId : arenaId;");
    expect(rule8(stringed).hits.map((h) => h.token.toLowerCase())).toContain('receipt');
  });

  it('rule 8 seeds from the ACTUAL call arguments (N2), not only from the frozen names', () => {
    const fe = once(headFiles[FE], REAL_CALL, `${REAL_CALL}    useExchangeAudio({ conductor, p1Id: zeta, p2Id: p2Def.id as FighterId });\n`);
    const withDecl = once(fe, '  const ctl = useFightController();\n', '  const ctl = useFightController();\n  const zeta = String(ctl.balance);\n');
    const r = rule8(withDecl);
    expect(r.seeds).toContain('zeta');
    expect(r.hits.some((h) => /balance/i.test(h.token))).toBe(true);
  });
});
