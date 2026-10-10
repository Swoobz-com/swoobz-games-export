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
import { ancestorOnlySubject, BED_BACKEND_FILE, BED_BACKEND_FNS, BED_DIRECTOR_FILE, bedRuntimeScan, CHOREO, CONTROL_Z, CURTAIN_SELECTOR, classify, controlCoverScan, controlSourceScan, cssRules, directorSourceScan, diffLines, exactProviderDiff, FE, FORBIDDEN_RE, FP, FROZEN_FIGHTER_ID_SITES, FROZEN_FIGHTER_TILE, FROZEN_FILES, FROZEN_SETTLE_LINES, hunksOf, REMOVABLE_FP_LINES, rule8, selectorCouldReachControl, settleLines, type GuardInput } from './diffGuard';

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
    // useGameAudio + toAudioView + useExchangeAudio, and the two data-sfx regions (WI-5b-R4), + useAudioDirector (WI-8, rule 9 (j))
    expect(r.audioCalls).toBe(6);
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

// ---- WI-7 (rule 9 (h)): the player's sound control is a NEW FE surface, admitted through ONE reviewed door ---------------------------
describe('diff guard rule 9 (h) (WI-7): the sound control is the byte-literal prop-less `<AudioPrefsControl />`, a direct child of the viewport root', () => {
  const IMPORT = "import { AudioPrefsControl } from '../audio/AudioPrefsControl';\n";
  const EL = '      <AudioPrefsControl />\n';
  const MONEY_COND = '(ctl.stakeLamports > 10n)';
  type H = Record<string, string>;
  const swapEl = (to: string) => (h: H): void => {
    h[FE] = once(h[FE], EL, to);
  };

  it('the real tree passes every rule, the import is the frozen line, and the element is present exactly once (liveness for every control below)', () => {
    expect(run(() => undefined)).toEqual([]);
    expect(headFiles[FE]).toContain(IMPORT);
    expect(headFiles[FE].split('<AudioPrefsControl').length - 1).toBe(1);
    expect(headFiles[FE]).toContain(EL);
  });

  it('H1 a MONEY-conditioned render (`{stake > 10n && <AudioPrefsControl />}`) fails rule 9', () => {
    const r = run(swapEl(`      {${MONEY_COND} && <AudioPrefsControl />}\n`));
    expect(r).toContain(9);
  });

  it('H2 a condition of ANY kind around it fails exactly {9} (the guarantee is the architecture, not the money word)', () => {
    expect(run(swapEl("      {phase !== 'title' && <AudioPrefsControl />}\n"))).toEqual([9]);
    expect(run(swapEl('      {reduced ? null : <AudioPrefsControl />}\n'))).toEqual([9]);
  });

  it('H3 a PROP (money-derived or not) fails rule 9: the component has no inputs', () => {
    expect(run(swapEl(`      <AudioPrefsControl muted={${MONEY_COND}} />\n`))).toContain(9);
    expect(run(swapEl('      <AudioPrefsControl level={1} />\n'))).toEqual([9]);
    expect(run(swapEl('      <AudioPrefsControl {...{}} />\n'))).toEqual([9]);
  });

  it('H4 a money-conditioned WRAPPER around it (`style={{ opacity }}`, a className toggle) fails rule 9: it must be a direct child of the root', () => {
    expect(run(swapEl(`      <div style={{ opacity: ${MONEY_COND} ? 0 : 1 }}>\n        <AudioPrefsControl />\n      </div>\n`))).toContain(9);
    expect(run(swapEl(`      <div className={${MONEY_COND} ? 'fr-hidden' : ''}>\n        <AudioPrefsControl />\n      </div>\n`))).toContain(9);
    expect(run(swapEl('      <div>\n        <AudioPrefsControl />\n      </div>\n'))).toEqual([9]);
    expect(run(swapEl('      <>\n        <AudioPrefsControl />\n      </>\n'))).toEqual([9]);
  });

  it('H5 the viewport ROOT itself being conditioned fails: its opening element is pinned (a money-derived `style` or `hidden` on it)', () => {
    const root = '<div className="fr-viewport" data-phase={phase}>';
    expect(run((h) => (h[FE] = once(h[FE], root, `<div className="fr-viewport" data-phase={phase} hidden={${MONEY_COND}}>`)))).toContain(9);
  });

  it('H12 an EARLY RETURN of FightExperience above the real one (a money-conditioned `return <div />`) skips the control in a branch: fails rule 9', () => {
    const REAL_RETURN = "  return (\n    // data-phase: the provider's phase, read-only";
    const early = (cond: string) => (h: H): void => {
      h[FE] = once(h[FE], REAL_RETURN, `  if (${cond}) return <div className="fr-viewport" />;\n${REAL_RETURN}`);
    };
    expect(run(early(MONEY_COND))).toContain(9);
    expect(run(early("ctl.mode === 'cpu'"))).toEqual([9]);
    // the twin: the same statement shape that does not return passes
    expect(run((h) => (h[FE] = once(h[FE], REAL_RETURN, `  if (ctl.mode === 'cpu') void 0;\n${REAL_RETURN}`)))).toEqual([]);
  });

  it('H6 a second instance fails (exactly one reference), and so does a control moved INTO the stage (not a direct child of the root)', () => {
    expect(run(swapEl(`${EL}${EL}`))).toEqual([9]);
    expect(run((h) => (h[FE] = once(h[FE], '        {/* Fighters */}\n', `        <AudioPrefsControl />\n        {/* Fighters */}\n`)))).toContain(9);
  });

  it('H7 REMOVING it fails (a hidden control is a regression of the player\'s mute, not a free edit); removing only the import fails too', () => {
    expect(run(swapEl(''))).toEqual([9]);
    expect(run((h) => (h[FE] = once(h[FE], IMPORT, '')))).toContain(9);
  });

  it('H8 the name used as a VALUE (an alias, a component passed along) fails: it may appear only as the pinned element', () => {
    expect(run(swapEl('      <AudioPrefsControl />\n      {(() => { const C = AudioPrefsControl; void C; return null; })()}\n'))).toContain(9);
  });

  it('H9 a DIFFERENT audio-reaching import (the prefs store, the engine, a play function) is not on the frozen list: fails', () => {
    expect(run((h) => (h[FE] = once(h[FE], IMPORT, `${IMPORT}import { updateAudioPrefs } from '../audio/prefsStore';\n`)))).toContain(9);
    expect(run((h) => (h[FE] = once(h[FE], IMPORT, `${IMPORT}import { fireProviderCue } from '../audio/engine';\n`)))).toContain(9);
    expect(run((h) => (h[FE] = once(h[FE], IMPORT, "import { AudioPrefsControl as Sound } from '../audio/AudioPrefsControl';\n")))).toContain(9);
  });

  it('H10 the twin: the SAME literal element in another spot that is still a direct child of the root (after PLAY SAFE) passes every rule: the guard keys on the architecture, not the position', () => {
    expect(run((h) => (h[FE] = once(once(h[FE], EL, ''), '        PLAY SAFE\n      </a>\n', `        PLAY SAFE\n      </a>\n${EL}`)))).toEqual([]);
  });

  it('W1 (WI-6b) the per-fighter hooks are NOT a door for the FE: importing and calling select / confirm / victory from FightExperience fails rule 9, money-conditioned or not; the twin without the audio reference passes', () => {
    const CTL = '  const ctl = useFightController();\n';
    const FH_IMPORT = `${IMPORT}import { playFighterConfirm, playFighterSelect, playFighterVictory } from '../audio/fighterCues';\n`;
    const plant = (cond: string, call: string) => (h: H): void => {
      h[FE] = once(h[FE], IMPORT, FH_IMPORT);
      h[FE] = once(h[FE], CTL, `${CTL}  if (${cond}) ${call};\n`);
    };
    for (const call of ['playFighterConfirm()', 'playFighterSelect()', 'playFighterVictory()']) {
      expect(run(plant('ctl.stakeLamports > 10n', call)), `money-conditioned ${call}`).toContain(9);
      expect(run(plant("ctl.mode === 'cpu'", call)), `money-free ${call}`).toContain(9);
    }
    // the twin: the same shapes WITHOUT any audio reference pass every rule (the guard is keyed on the audio reference, not on the shape)
    expect(run((h) => (h[FE] = once(h[FE], CTL, `${CTL}  if (ctl.mode === 'cpu') void 0;\n`)))).toEqual([]);
    // importing them without a call is a finding too (the import itself is off the allowlist)
    expect(run((h) => (h[FE] = once(h[FE], IMPORT, FH_IMPORT)))).toContain(9);
  });

  it('W2 (WI-6b) the provider is untouched by the hooks: the victory foley rides the facade function the provider already calls (rules 2 + 3 + the settle calls stay green on the real tree)', () => {
    expect(run(() => undefined)).toEqual([]);
    expect(headFiles[FP]).not.toMatch(/fighterCues|playFighter/);
    expect(work('src/audio/fightAudio.ts')).toMatch(/export function playVictory\(\): void \{[\s\S]*playFighterVictory\(\);\s*\}/);
  });

  it('H11 the component and its store are themselves clean of the money vocabulary, and a MONEY-conditioned variant of the component is caught by the same scan', () => {
    const component = work('src/audio/AudioPrefsControl.tsx');
    const store = work('src/audio/prefsStore.ts');
    expect(component).not.toMatch(FORBIDDEN_RE);
    expect(store).not.toMatch(FORBIDDEN_RE);
    const variant = component.replace('aria-pressed={prefs.muted}', 'aria-pressed={prefs.muted && ctl.stakeLamports > 10n}');
    expect(variant).not.toBe(component);
    expect(variant).toMatch(FORBIDDEN_RE);
    // and a prop on the component (the only way money could enter it) is also a changed signature the rgc5 / (h) pins reject
    expect(component).toMatch(/export function AudioPrefsControl\(\): JSX\.Element \{/);
  });
});

describe('diff guard rule 9 (g8) (WI-7-R1 #3): the fighter identity of the WI-6b cues is the frozen tile attribute `data-fighter-id={def.id}`', () => {
  const CSS = 'src/ui/fight.css';
  const ATTR = '      data-fighter-id={def.id}\n';
  const SRC = 'src={`${assetBase}assets/enemies/${def.id}-pfp.webp`}';
  type H = Record<string, string>;

  it('liveness: the real tree passes, the attribute is on the CharacterTile button exactly once, and the pinned site / tile fingerprint are the real ones', () => {
    expect(run(() => undefined)).toEqual([]);
    expect(headFiles[FE].split('data-fighter-id').length - 1).toBe(1);
    expect(headFiles[FE]).toContain(`      aria-label={def.name}\n${ATTR}`);
    expect(Object.keys(FROZEN_FIGHTER_ID_SITES)).toHaveLength(1);
    expect(Object.keys(FROZEN_FIGHTER_TILE)[0]).toMatch(/^src\/ui\/FightExperience\.tsx\|CharacterTile\|[0-9a-f]{8}$/);
    expect(headFiles[CSS]).toContain('.fr-audio {');
  });

  it('G8a a MONEY-conditioned identity fails rule 9 (the verifier P2 shape, and a ctl-style condition)', () => {
    expect(run((h: H) => (h[FE] = once(h[FE], ATTR, "      data-fighter-id={Number(localStorage.getItem('standoff.bank') ?? 0) > 500 ? 'oni-tetsubo' : def.id}\n")))).toContain(9);
    expect(run((h: H) => (h[FE] = once(h[FE], ATTR, "      data-fighter-id={selected && def.id.length > 0 ? def.id : 'oni-tetsubo'}\n")))).toEqual([9]);
  });

  it('G8b a DROPPED or MOVED attribute fails exactly {9} (it would silently mute or re-route the cues)', () => {
    expect(run((h: H) => (h[FE] = once(h[FE], ATTR, '')))).toEqual([9]);
    expect(run((h: H) => (h[FE] = once(once(h[FE], ATTR, ''), '<img className="fr-select-pfp"', '<img data-fighter-id={def.id} className="fr-select-pfp"')))).toEqual([9]);
  });

  it('G8c a local that SHADOWS `def` inside the tile (same attribute text, different value) fails exactly {9}: the whole tile is fingerprinted', () => {
    const r = run((h: H) => (h[FE] = once(h[FE], '}): JSX.Element {\n  return (\n    <button\n      type="button"\n      className={`fr-select-tile', '}): JSX.Element {\n  const def = { ...props0, id: \'oni-tetsubo\' };\n  return (\n    <button\n      type="button"\n      className={`fr-select-tile')));
    expect(r).toContain(9);
  });

  it('G8d the token anywhere else in src/ui (a spread key, a string) fails exactly {9}', () => {
    expect(run((h: H) => (h[FE] = once(h[FE], '<div className="fr-select-crop">', '<div className="fr-select-crop" {...{ [\'data-fighter-id\']: def.id }}>')))).toEqual([9]);
  });

  it('G8e a RENAMED portrait src is a reviewed change of the frozen tile (rule 9 fails, it cannot pass silently); the identity no longer rides on it', () => {
    expect(headFiles[FE]).toContain(SRC);
    expect(run((h: H) => (h[FE] = once(h[FE], SRC, 'src={`${assetBase}assets/portraits/${def.id}.webp`}')))).toEqual([9]);
  });

  it('G8f twin: a comment inside the tile changes nothing (the fingerprint is of the code, not the prose)', () => {
    expect(run((h: H) => (h[FE] = once(h[FE], '<div className="fr-select-crop">', '<div className="fr-select-crop">{/* a reviewed note */}')))).toEqual([]);
  });

  it('G8g (WI-7-R3, verifier minor N7) a SECOND literal `data-fighter-id` attribute OUTSIDE CharacterTile fails exactly {9}, and only the site compare sees it', () => {
    // a plain JSX attribute on an element of FightExperience that is in no data-sfx region: the tile fingerprint is unchanged, the token is a
    // JSX attribute name (not the spread-key / string branch), so the frozen-site compare of (g8) is the one check that can catch it
    const NAME = '              className="fr-select-name"\n';
    expect(headFiles[FE].split(NAME).length - 1).toBe(1);
    const r = classify({ base: intended().base, head: { ...intended().head, [FE]: once(intended().head[FE], NAME, `${NAME}              data-fighter-id={p1Def.id}\n`) } } as GuardInput);
    expect(r.failing).toEqual([9]);
    const f9 = r.results.find((x) => x.rule === 9)?.findings ?? [];
    expect(f9).toHaveLength(1);
    expect(f9[0]).toMatch(/^fighter identity \(data-fighter-id\) site not frozen \(or not as often\): src\/ui\/FightExperience\.tsx\|FightExperience\|<div className="fr-select-name" data-fighter-id=\{p1Def\.id\}/);
  });
});

describe('diff guard rule 9 (i) (WI-7 fix round, verifier P3 / P4): nothing can hide the sound control or paint over it', () => {
  const CSS = 'src/ui/fight.css';
  const EL = '      <AudioPrefsControl />\n';
  const MONEY_COND = '(ctl.balanceLamports < 1n)';
  type H = Record<string, string>;
  const css = (h: H, add: string): void => {
    h[CSS] = `${h[CSS]}\n${add}\n`;
  };

  it('liveness: the real stylesheet passes the cover scan, and it HAS the control rules (a scan of nothing proves nothing)', () => {
    expect(controlCoverScan(headFiles)).toEqual([]);
    expect(cssRules(headFiles[CSS]).some((r) => r.selectors.includes('.fr-audio'))).toBe(true);
    expect(controlCoverScan({ ...headFiles, [CSS]: '' })).toEqual(['rule 9 (i): no stylesheet rule of the sound control was found (a scan of nothing proves nothing)']);
  });

  it('P4 a CSS rule that hides the control after a LOSS without naming fr-audio fails rule 9 (and its plain twin on a foreign class passes)', () => {
    expect(run((h: H) => css(h, ".fr-viewport:has(.fr-receipt-loss) > [role='group'] { display: none; }"))).toContain(9);
    expect(run((h: H) => css(h, '.fr-viewport > div:last-child { opacity: 0; }'))).toEqual([9]);
    expect(run((h: H) => css(h, '.fr-viewport button { visibility: hidden; }'))).toEqual([9]);
    expect(run((h: H) => css(h, '.fr-stage ~ div svg { display: none; }'))).toEqual([9]);
    expect(run((h: H) => css(h, '* { pointer-events: none; }'))).toEqual([9]);
    expect(run((h: H) => css(h, ':not(.fr-x) { filter: brightness(0); }'))).toEqual([9]);
    expect(run((h: H) => css(h, '.fr-audio:has(.x) { display: none; }'))).toEqual([9]);
    expect(run((h: H) => css(h, '.fr-receipt-loss ~ .fr-audio { opacity: 0; }'))).toEqual([9]);
    // twins: a hiding rule whose subject or ancestor requires a class the control never has is fine
    expect(run((h: H) => css(h, '.fr-pick svg { opacity: 0.4; }\n.fr-receipt-loss .fr-x { display: none; }\n@keyframes fr-z { from { opacity: 0 } to { opacity: 1 } }'))).toEqual([]);
  });

  it('P3 a MONEY-conditioned full-screen sibling painted over the control fails rule 9 (inline zIndex, or a class with a high z-index)', () => {
    expect(run((h: H) => (h[FE] = once(h[FE], EL, `${EL}      {${MONEY_COND} && <div style={{ position: 'fixed', inset: 0, zIndex: 999 }} />}\n`)))).toContain(9);
    expect(run((h: H) => (h[FE] = once(h[FE], EL, `${EL}      <div style={{ position: 'fixed', inset: 0, zIndex: 101 }} />\n`)))).toEqual([9]);
    expect(run((h: H) => (h[FE] = once(h[FE], EL, `${EL}      <div style={{ position: 'fixed', inset: 0, zIndex: layer }} />\n`)))).toEqual([9]);
    expect(run((h: H) => css(h, '.fr-loss-cover { position: fixed; inset: 0; z-index: 999; }'))).toEqual([9]);
    expect(run((h: H) => css(h, '.fr-loss-cover { position: fixed; inset: 0; z-index: var(--z); }'))).toEqual([9]);
    // the top layer paints over every z-index
    expect(run((h: H) => (h[FE] = once(h[FE], EL, `${EL}      <dialog open />\n`)))).toEqual([9]);
    // twins: a sibling below the control's layer is fine
    expect(run((h: H) => (h[FE] = once(h[FE], EL, `${EL}      <div style={{ position: 'fixed', inset: 0, zIndex: 100 }} />\n`)))).toEqual([]);
    expect(run((h: H) => css(h, '.fr-loss-cover { position: fixed; inset: 0; z-index: 100; }'))).toEqual([]);
  });

  it('(i5) WI-7-R4 V9: the control\'s OWN layer is pinned at CONTROL_Z above the rotate curtain; lowering it, lifting the curtain or dropping either rule fails', () => {
    // the real stylesheet: root at exactly CONTROL_Z, fixed, the curtain numerically below it
    const rules = cssRules(headFiles[CSS]);
    expect(rules.filter((r) => r.selectors.length === 1 && r.selectors[0] === '.fr-audio').map((r) => /z-index\s*:\s*(\d+)/.exec(r.body)?.[1])).toEqual([String(CONTROL_Z)]);
    const curtain = rules.find((r) => r.selectors.includes(CURTAIN_SELECTOR));
    expect(Number(/z-index\s*:\s*(\d+)/.exec(curtain?.body ?? '')?.[1])).toBeLessThan(CONTROL_Z);
    // V9 itself: the control's z-index 101 -> 50 (below the curtain's 100), and its near twins
    expect(run((h: H) => (h[CSS] = once(h[CSS], `z-index: ${CONTROL_Z};`, 'z-index: 50;')))).toEqual([9]);
    expect(run((h: H) => (h[CSS] = once(h[CSS], `z-index: ${CONTROL_Z};`, 'z-index: 100;')))).toEqual([9]);
    expect(run((h: H) => (h[CSS] = once(h[CSS], `z-index: ${CONTROL_Z};`, '')))).toEqual([9]);
    expect(run((h: H) => css(h, '.fr-audio { z-index: 50; }'))).toEqual([9]);
    expect(run((h: H) => css(h, '.fr-audio-panel { z-index: 5; }'))).toEqual([9]);
    // the curtain lifted to (or over) the control's layer, given a non-numeric layer, or renamed away (the relation can no longer be checked)
    expect(run((h: H) => (h[CSS] = once(h[CSS], 'inset: 0;\n  z-index: 100;', `inset: 0;\n  z-index: ${CONTROL_Z};`)))).toEqual([9]);
    expect(run((h: H) => (h[CSS] = once(h[CSS], 'inset: 0;\n  z-index: 100;', 'inset: 0;\n  z-index: var(--z);')))).toEqual([9]);
    expect(run((h: H) => (h[CSS] = once(h[CSS], `${CURTAIN_SELECTOR} {`, '.fr-rotate-x {')))).toEqual([9]);
    // the control unfixed
    expect(run((h: H) => (h[CSS] = once(h[CSS], '.fr-audio {\n  position: fixed;', '.fr-audio {\n  position: absolute;')))).toEqual([9]);
    // twin: the curtain lowered further is fine
    expect(run((h: H) => (h[CSS] = once(h[CSS], 'inset: 0;\n  z-index: 100;', 'inset: 0;\n  z-index: 90;')))).toEqual([]);
  });

  it('the control\'s OWN rules may not hide it either (i1), and only its own class may name it', () => {
    expect(run((h: H) => css(h, '.fr-audio { opacity: 0.2; }'))).toEqual([9]);
    expect(run((h: H) => css(h, ".fr-viewport[data-phase='matchEnd'] .fr-audio { left: -999px; }"))).toEqual([9]);
  });

  it('the pieces: selectorCouldReachControl', () => {
    for (const reach of ['[role=group]', 'div', 'button:last-child', '.fr-viewport > *', '.fr-viewport:has(.fr-receipt-loss) > [role=group]', '.fr-stage ~ div', '.fr-stage + div > button', 'svg path', ':is(.fr-x, button)']) expect(selectorCouldReachControl(reach), reach).toBe(true);
    for (const safe of ['.fr-pick', '.fr-pick svg', '.fr-overlay > button', '#x div', 'from', '50%', '.fr-hud span']) expect(selectorCouldReachControl(safe), safe).toBe(false);
    for (const anc of ['html', 'body', ':root', '#root', '.fr-viewport', '.fr-viewport:has(.fr-receipt-loss)', "div.fr-viewport[data-phase='x']", 'html body']) expect(ancestorOnlySubject(anc), anc).toBe(true);
    for (const el of ['div', '*', '[role=group]', '.fr-viewport::after', '.fr-viewport > *', 'body > div', 'button']) expect(ancestorOnlySubject(el), el).toBe(false);
  });

  it('an ANCESTOR of the control (body, the viewport) may carry layout, but not a hide / fade / transform (which would take the control with it)', () => {
    expect(run((h: H) => css(h, 'body { margin: 0; overflow: hidden; width: 100%; height: 100%; position: relative; } .fr-viewport { inset: 0; }'))).toEqual([]);
    expect(run((h: H) => css(h, '.fr-viewport:has(.fr-receipt-loss) { opacity: 0; }'))).toContain(9);
    expect(run((h: H) => css(h, 'body { transform: translateX(-100vw); }'))).toEqual([9]);
    // a generated box of the viewport paints at layer 0, under the control (z 101): fine; lifted to the control's layer it is a cover (i3)
    expect(run((h: H) => css(h, '.fr-viewport::after { content: ""; position: fixed; inset: 0; }'))).toEqual([]);
    expect(run((h: H) => css(h, '.fr-viewport::after { content: ""; position: fixed; inset: 0; z-index: 200; }'))).toEqual([9]);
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

describe('diff guard rule 9 (h2) (WI-7-R3): the control reads nothing of the page; its one view of the game is the phase-change notice', () => {
  const CF = 'src/audio/AudioPrefsControl.tsx';
  const WATCH = '    const phaseWatch = new MutationObserver(() => setOpen(false));\n';
  const OBSERVE = "    if (root?.parentElement) phaseWatch.observe(root.parentElement, { attributes: true, attributeFilter: ['data-phase'] });\n";
  const REFS = '  const moreRef = useRef<HTMLButtonElement>(null);\n';
  type H = Record<string, string>;
  const swap = (from: string, to: string) => (h: H): void => {
    h[CF] = once(h[CF], from, to);
  };

  it('liveness: the real tree passes; the control carries the pinned notice exactly once, on the byte-pinned viewport root, and the scan needs the source', () => {
    expect(run(() => undefined)).toEqual([]);
    expect(headFiles[CF].split('new MutationObserver').length - 1).toBe(1);
    expect(headFiles[CF]).toContain(WATCH);
    expect(headFiles[CF]).toContain(OBSERVE);
    expect(controlSourceScan(headFiles)).toEqual([]);
    expect(controlSourceScan({})).toHaveLength(1); // a scan of nothing proves nothing
    expect(headFiles[FE]).toContain('<div className="fr-viewport" data-phase={phase}>'); // the attribute the notice is filtered to, pinned by (h)
  });

  it('H2a a MONEY-conditioned auto-close (close only when the stored bank is high) fails rule 9', () => {
    expect(run(swap(WATCH, "    const phaseWatch = new MutationObserver(() => { if (Number(localStorage.getItem('standoff.bank') ?? 0) > 500) setOpen(false); });\n"))).toEqual([9]);
  });

  it('H2b reading the phase VALUE (a record parameter + getAttribute) fails: the notice may say THAT the phase changed, never to what', () => {
    expect(run(swap(WATCH, "    const phaseWatch = new MutationObserver((recs) => { if ((recs[0].target as HTMLElement).getAttribute('data-phase') === 'stake') setOpen(false); });\n"))).toEqual([9]);
  });

  it('H2c widening the notice (a second attribute, the subtree, a second observer) fails', () => {
    expect(run(swap(OBSERVE, OBSERVE.replace("['data-phase']", "['data-phase', 'data-bank']")))).toEqual([9]);
    expect(run(swap(OBSERVE, OBSERVE.replace('attributes: true,', 'attributes: true, subtree: true,')))).toEqual([9]);
    expect(run(swap(OBSERVE, `${OBSERVE}    phaseWatch.observe(document.body, { childList: true });\n`))).toEqual([9]);
  });

  it('H2d a page read or a money word anywhere in the control fails, with the notice intact', () => {
    expect(run(swap(REFS, `${REFS}  const shown = document.querySelector('.fr-bank')?.textContent ?? '';\n  void shown;\n`))).toEqual([9]);
    expect(run(swap(REFS, `${REFS}  const stakeSeen = useRef(0);\n  void stakeSeen;\n`))).toEqual([9]);
    expect(run(swap("import { AUDIO_LEVEL_ROWS", "import { useFightController } from '../provider/fightProvider';\nvoid useFightController;\nimport { AUDIO_LEVEL_ROWS"))).toContain(9);
  });

  it('H2e any other change of the control\'s code is a reviewed change (the fingerprint), and its twin, a comment, is not', () => {
    expect(run(swap('        title="Sound levels"\n', '        title="Levels"\n'))).toEqual([9]);
    expect(run(swap(REFS, `${REFS}  // a reviewed note\n`))).toEqual([]);
  });
});

describe('diff guard rule 9 (j) (WI-8): the music and ambience director is ONE frozen call, and the director takes (phase, arenaId) only', () => {
  const CALL = '  useAudioDirector({ phase, arenaId: effectiveArenaId, p1Id: p1Def.id as FighterId, p2Id: opponentIdOrNull, selectableIds: selectableFighterIds });\n';
  const IMPORT = "import { useAudioDirector } from './useAudioDirector';\n";
  const DIR = 'src/audio/director.ts';
  const HOOK = 'src/ui/useAudioDirector.ts';
  const SIG = 'export function musicSceneFor(phase: AudioPhase, arenaId: ArenaId): MusicScene {';
  const UPDATE = '      getAudioEngine().beds?.update({ phase, arenaId, p1Id, p2Id, selectableIds });\n';
  type H = Record<string, string>;
  const swapIn = (file: string, from: string, to: string) => (h: H): void => {
    h[file] = once(h[file], from, to);
  };
  const scanWith = (file: string, from: string, to: string): string[] => directorSourceScan({ ...headFiles, [file]: once(headFiles[file], from, to) });

  it('the real tree passes every rule; the import, the call and the sources are present exactly once (liveness for every control below)', () => {
    expect(run(() => undefined)).toEqual([]);
    expect(headFiles[FE]).toContain(IMPORT);
    expect(headFiles[FE].split('useAudioDirector(').length - 1).toBe(1);
    expect(headFiles[FE]).toContain(CALL);
    expect(headFiles[DIR]).toContain(SIG);
    expect(headFiles[HOOK]).toContain(UPDATE);
    expect(directorSourceScan(headFiles)).toEqual([]);
    expect(directorSourceScan({})).toHaveLength(2); // a scan of nothing proves nothing
  });

  it('J1 a MODE input through the call (`mode: ctl.mode`) fails rules 7 and 9 (and tsc: the argument type is closed)', () => {
    const r = run(swapIn(FE, CALL, CALL.replace('selectableIds: selectableFighterIds })', 'selectableIds: selectableFighterIds, mode: ctl.mode } as never)')));
    expect(r).toEqual(expect.arrayContaining([7, 9]));
  });

  it('J2 a call CONDITIONED on the mode (or on money) fails rule 9; a second call fails rule 9', () => {
    expect(run(swapIn(FE, CALL, `  if (ctl.mode !== 'campaign') ${CALL.trimStart()}`))).toContain(9);
    expect(run(swapIn(FE, CALL, `${CALL}${CALL}`))).toContain(9);
  });

  it('J3 the type FighterId outside the exchange statement, the director statement and its two frozen declarations fails rule 9', () => {
    expect(run(swapIn(FE, CALL, `${CALL}  const idOfP1 = p1Def.id as FighterId;\n  void idOfP1;\n`))).toEqual([9]);
  });

  it('J4 musicSceneFor gains a NODE input behind the frozen call (a defaulted third parameter keeps .length 2): the guard fails rule 9 (j2a)', () => {
    expect(run(swapIn(DIR, SIG, 'export function musicSceneFor(phase: AudioPhase, arenaId: ArenaId, nodeId = 0): MusicScene {'))).toEqual([9]);
    expect(scanWith(DIR, SIG, 'export function musicSceneFor(phase: AudioPhase, arenaId: ArenaId, mode?: string): MusicScene {')).toHaveLength(1);
    expect(scanWith(DIR, 'export function ambienceFor(phase: AudioPhase, arenaId: ArenaId): AmbienceBed | null {', 'export function ambienceFor(phase: AudioPhase, arenaId: ArenaId, mode = \'cpu\'): AmbienceBed | null {')).toHaveLength(1);
  });

  it('J5 a module-level let / var in the director (an input a caller could set) fails (j2a)', () => {
    expect(scanWith(DIR, 'export const MIN_LEAD_S = 0.05;', 'export const MIN_LEAD_S = 0.05;\nexport let nodeHint = 0;')).toHaveLength(1);
  });

  it('J6 the glue: an extra update field, a provider import, a money word, a widened argument type each fail (j2b); a comment does not', () => {
    expect(scanWith(HOOK, UPDATE, '      getAudioEngine().beds?.update({ phase, arenaId, p1Id, p2Id, selectableIds, nodeId: 10 } as never);\n')).toHaveLength(1);
    expect(scanWith(HOOK, "import { useEffect } from 'react';", "import { useEffect } from 'react';\nimport { useFightController } from '../provider/fightProvider';")).toHaveLength(1);
    expect(scanWith(HOOK, '  const rosterKey', '  const stakeSeen = 0;\n  void stakeSeen;\n  const rosterKey').length).toBeGreaterThan(0);
    expect(scanWith(HOOK, '  selectableIds: readonly FighterId[];\n', '  selectableIds: readonly FighterId[];\n  mode?: string;\n')).toHaveLength(1);
    expect(scanWith(HOOK, '  const rosterKey', '  // a reviewed note\n  const rosterKey')).toEqual([]);
  });
});

describe('diff guard rule 9 (j2c) (WI-8-R2): the bed RUNTIME (BedDirector + the backend bed code) reads no money, no campaign, no storage', () => {
  const BD = BED_DIRECTOR_FILE;
  const WB = BED_BACKEND_FILE;
  const MUSIC = 'const music = musicSceneFor(req.phase, req.arenaId);';
  const BUF = 'const buf = loopBuffers.get(url);';
  const LOAD = 'loopRefs.set(url, ref);';
  const scanWith = (file: string, from: string, to: string): string[] => bedRuntimeScan({ ...headFiles, [file]: once(headFiles[file], from, to) });
  const runWith = (file: string, from: string, to: string): number[] =>
    run((h) => {
      h[file] = once(h[file], from, to);
    });

  it('the real tree passes; both sources are scanned (liveness: the anchors exist, every bed function is found, a scan of nothing fails)', () => {
    expect(bedRuntimeScan(headFiles)).toEqual([]);
    expect(bedRuntimeScan({})).toHaveLength(2);
    for (const a of [MUSIC]) expect(headFiles[BD]).toContain(a);
    for (const a of [BUF, LOAD]) expect(headFiles[WB]).toContain(a);
    for (const fn of BED_BACKEND_FNS) expect(headFiles[WB]).toContain(`${fn}(`);
    // scoping control: the backend DOES read localStorage, for the prefs (browserEnv): outside the bed code that is not a finding
    expect(headFiles[WB]).toContain('localStorage');
  });

  it('K1 the verifier mutant R2: the BedDirector reads `beaten` from storage and picks sanctum - rule 9 fails (and tsc / the other rules do not catch it)', () => {
    const R2 = "const beaten = (JSON.parse(globalThis.localStorage?.getItem('frozen-requiem.campaign.v1') ?? '{}') as { beaten?: boolean[] }).beaten; const music = beaten?.[9] ? ('arena:sanctum' as MusicScene) : musicSceneFor(req.phase, req.arenaId);";
    expect(runWith(BD, MUSIC, R2)).toEqual([9]);
    const f = scanWith(BD, MUSIC, R2).join('\n');
    for (const w of ['beaten', 'campaign', 'localStorage', 'globalThis', 'getItem']) expect(f).toContain(w);
  });

  it('K2 the verifier mutant R2b: the BedDirector reads ANY storage key (no money or campaign word at all) - rule 9 fails on the read itself', () => {
    const R2B = "const hint = globalThis.localStorage?.getItem('standoff.hint'); const music = hint === '1' ? ('arena:sanctum' as MusicScene) : musicSceneFor(req.phase, req.arenaId);";
    expect(runWith(BD, MUSIC, R2B)).toEqual([9]);
    expect(scanWith(BD, MUSIC, R2B).join('\n')).not.toMatch(/money/);
  });

  it('K3 the verifier mutant R2c: the backend startLoop swaps the loop by a stored flag - rule 9 fails', () => {
    const R2C = "const buf = loopBuffers.get(globalThis.localStorage?.getItem('standoff.hint') === '1' ? 'assets/audio/music/arena-sanctum.opus' : url);";
    expect(runWith(WB, BUF, R2C)).toEqual([9]);
    expect(scanWith(WB, BUF, R2C).join('\n')).toContain('localStorage');
  });

  it('K4 each storage access is its own finding in the BedDirector: sessionStorage, indexedDB, document.cookie', () => {
    expect(scanWith(BD, MUSIC, `const s = sessionStorage.length; void s; ${MUSIC}`).length).toBeGreaterThan(0);
    expect(scanWith(BD, MUSIC, `const db = indexedDB; void db; ${MUSIC}`).length).toBeGreaterThan(0);
    expect(scanWith(BD, MUSIC, `const c = document.cookie; void c; ${MUSIC}`).length).toBeGreaterThan(0);
    expect(scanWith(BD, MUSIC, `const c = (globalThis as Record<string, unknown>)['sessionStorage']; void c; ${MUSIC}`).length).toBeGreaterThan(0);
  });

  it('K5 the campaign vocabulary (not in FORBIDDEN_RE): `campaign` / `beaten` as an identifier or a string in the BedDirector fail; the money words too', () => {
    expect(runWith(BD, MUSIC, `const campaign = 0; void campaign; ${MUSIC}`)).toEqual([9]);
    expect(scanWith(BD, MUSIC, `const beatenAll = false; void beatenAll; ${MUSIC}`)).toHaveLength(2);
    expect(scanWith(BD, MUSIC, `const k = 'campaign'; void k; ${MUSIC}`)).toHaveLength(1);
    expect(scanWith(BD, MUSIC, `const stakeSeen = 0; void stakeSeen; ${MUSIC}`)).toHaveLength(2);
  });

  it('K6 a read hidden in a helper the bed code CALLS is followed and fails; the same helper never called from the bed code is out of scope', () => {
    const HELPER = 'function bedHint(): string | null {\n  return globalThis.localStorage?.getItem(\'x\') ?? null;\n}\n\nexport function createWebAudioBackend(';
    const withHelper = once(headFiles[WB], 'export function createWebAudioBackend(', HELPER);
    expect(bedRuntimeScan({ ...headFiles, [WB]: withHelper })).toEqual([]); // not called from the bed code: out of scope
    const called = once(withHelper, BUF, `void bedHint(); ${BUF}`);
    expect(bedRuntimeScan({ ...headFiles, [WB]: called }).join('\n')).toContain('localStorage');
  });

  it('K7 the backend\'s own storage handle (env.storage) read from the bed code fails', () => {
    expect(scanWith(WB, LOAD, `void env.storage?.getItem('x'); ${LOAD}`).length).toBeGreaterThan(0);
  });

  it('K8 a bed function renamed out of the scan is a finding (it must be declared exactly once)', () => {
    const renamed = headFiles[WB].split('decodeLoop').join('decodeBed');
    expect(bedRuntimeScan({ ...headFiles, [WB]: renamed }).join('\n')).toContain('the bed function decodeLoop is declared 0 time(s)');
  });

  it('K9 twin: a comment naming every forbidden word is not a token and passes', () => {
    expect(scanWith(BD, MUSIC, `// campaign beaten stake localStorage sessionStorage indexedDB document.cookie\n      ${MUSIC}`)).toEqual([]);
  });
});
