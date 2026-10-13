// rgc5Audio (AUDIO-SPEC r3 G1). (f) (+ r3.1 E-L2 / N7) was added early in WI-1; WI-2 adds (a) the
// fightAudio facade contract and (b) the import graph (bottom of this file). Later work items extend
// this file with cases (c)-(e), (g), (h). WI-5 adds (c) and (d) at the bottom.
//
// (f) AST count of <video> elements: parse every src/ui/**/*.tsx with the TypeScript compiler API and
// count JsxOpeningElement / JsxSelfClosingElement whose tag is `video`. Comments are excluded by
// construction and inline tags are included. The count is FROZEN at 5 (FightExperience.tsx at HEAD
// 5f5f302: lines 316/1187/1258/1513/1547); change it only in the commit that adds or removes one.
// Every element needs a `muted` attribute with no initializer or exactly `{true}`, and no <video> may
// carry a spread attribute (a spread could override `muted` at runtime).
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path, { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { afterEach, describe, expect, expectTypeOf, it } from 'vitest';
import * as fightAudio from '../audio/fightAudio';
import { audioCueLogForTests, setAudioBackendForTests } from '../audio/engine';
import { HYPE_ENABLED } from '../audio/hypeEnabled';
import type { AudioBackend, AudioScheduler, CueOptions, CueVoice, ScheduleResult, ScopeHandle, SourceHandle } from '../audio/scheduler';
import type { CueKind } from '../audio/cues';
import { DEFEAT_NOTE_GAP_MS, DEFEAT_NOTE_MS, DEFEAT_NOTES_HZ, SYNTH_IDS } from '../audio/synthVoices';
import { FORBIDDEN_RE } from '../audio/tooling/diffGuard';
import type { ExchangeOutcome, MatchState, Move } from '../engine/fightEngine';
import type { FighterDef } from '../characters/types';
import type { FIGHTERS as FIGHTER_REGISTRY } from '../characters';
import type { CampaignAudioFacts, ExchangeFacts } from '../fight/exchangeFacts';
import { exchangeFactsFrom } from '../fight/exchangeFacts';
import type { ExchangeConductor } from '../fight/exchangeConductor';
import type { ExchangeAudioArgs, FighterId } from './useExchangeAudio';
import type { Beat, BeatKind, ExchangePlan, PlanPath, Side as PlanSide } from '../fight/exchangePlan';
import type { FighterState } from '../characters/types';
import { ambienceFor, MATCH_PHASES, musicLoopFor, musicSceneFor, type ArenaId } from '../audio/director';
import { BedDirector, type BedBackend, type BedBus, type DirectorRequest } from '../audio/bedDirector';
import { createWebAudioBackend, type BackendEnv } from '../audio/webAudioBackend';
import { AMBIENCE_LOOPS, MUSIC_LOOPS, type LoopRef } from '../audio/loops';
import { ARENAS } from '../arenas/arenas';
import type { AudioDirectorArgs } from './useAudioDirector';
import { AUDIO_VIEW_KEYS, cuesForSelection, HIGHLIGHT_ATTR, MIN_VISIBLE_OPACITY, selectionChangesFrom, SELECTION_HIGHLIGHTS, SFX_CUES, toAudioView } from '../audio/gameAudio';
import type { AudioMode, AudioPhase, AudioSource, AudioView } from '../audio/gameAudio';
import type { FightController, Mode as ProviderMode, Phase as ProviderPhase } from '../provider/fightProvider';

interface VideoFinding {
  file: string;
  line: number;
  mutedOk: boolean;
  hasSpread: boolean;
}

function tagIsVideo(node: ts.JsxOpeningElement | ts.JsxSelfClosingElement): boolean {
  return ts.isIdentifier(node.tagName) && node.tagName.text === 'video';
}

/** True iff the element has a `muted` attribute with no initializer or exactly `{true}`. */
function mutedIsLiteralTrue(attrs: ts.JsxAttributes): boolean {
  return attrs.properties.some((p) => {
    if (!ts.isJsxAttribute(p) || !ts.isIdentifier(p.name) || p.name.text !== 'muted') return false;
    if (p.initializer === undefined) return true;
    return (
      ts.isJsxExpression(p.initializer) &&
      p.initializer.expression !== undefined &&
      p.initializer.expression.kind === ts.SyntaxKind.TrueKeyword
    );
  });
}

function scanVideos(fileName: string, source: string): VideoFinding[] {
  const sf = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found: VideoFinding[] = [];
  const visit = (node: ts.Node): void => {
    if ((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) && tagIsVideo(node)) {
      found.push({
        file: fileName,
        line: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1,
        mutedOk: mutedIsLiteralTrue(node.attributes),
        hasSpread: node.attributes.properties.some((p) => ts.isJsxSpreadAttribute(p)),
      });
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return found;
}

const compliant = (f: VideoFinding): boolean => f.mutedOk && !f.hasSpread;

function tsxFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...tsxFiles(full));
    else if (name.endsWith('.tsx')) out.push(full);
  }
  return out;
}

const UI_DIR = fileURLToPath(new URL('.', import.meta.url));

describe('rgc5Audio (f): <video> elements by AST', () => {
  it('src/ui/**/*.tsx holds exactly 5 <video> elements (>= 3), each muted and spread-free', () => {
    const files = tsxFiles(UI_DIR);
    expect(files.length).toBeGreaterThan(0); // liveness: the scan really read files
    const all = files.flatMap((f) => scanVideos(f, readFileSync(f, 'utf8')));
    expect(all.length).toBeGreaterThanOrEqual(3);
    expect(all).toHaveLength(5);
    expect(all.filter((v) => !compliant(v))).toEqual([]);
  });

  it('controls that must FAIL: muted={false}, muted={m}, no muted, muted + spread', () => {
    for (const src of [
      'const a = <video muted={false}/>;',
      'const a = <video muted={m}/>;',
      'const a = <video/>;',
      'const a = <video muted {...p}/>;',
    ]) {
      const found = scanVideos('fixture.tsx', src);
      expect(found).toHaveLength(1);
      expect(compliant(found[0])).toBe(false);
    }
  });

  it('control that must PASS: <video muted/> (and {true}); non-self-closing and inline tags are counted', () => {
    const bare = scanVideos('fixture.tsx', 'const a = <video muted/>;');
    expect(bare).toHaveLength(1);
    expect(compliant(bare[0])).toBe(true);
    expect(compliant(scanVideos('fixture.tsx', 'const a = <video muted={true}></video>;')[0])).toBe(true);
    expect(scanVideos('fixture.tsx', 'const a = <div><p>x <video muted /> y</p></div>;')).toHaveLength(1);
  });

  it('comments and strings that merely mention <video are not counted', () => {
    expect(scanVideos('fixture.tsx', '// <video muted />\n/* <video/> */\nconst s = "<video/>"; const a = <div/>;')).toHaveLength(0);
  });
});

// =================================================================================================
// WI-2: (a) facade contract, (b) import graph
// =================================================================================================

const SRC = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const AUDIO_DIR = path.join(SRC, 'audio');
const FIGHT_DIR = path.join(SRC, 'fight');

const EXPECTED_EXPORTS = [
  'playClash',
  'playClockTick',
  'playDefeat',
  'playFightBanner',
  'playFlawless',
  'playHitBlock',
  'playHitStrike',
  'playHitThrow',
  'playKo',
  'playLockIn',
  'playPayout',
  'playPickTick',
  'playRoundBanner',
  'playStakeCommit',
  'playVictory',
];

afterEach(() => setAudioBackendForTests(null));

describe('rgc5 (a): the fightAudio facade contract', () => {
  it('the export set is exactly the 15 play*() functions (the 14 of WI-2 + playDefeat, WI-6 / A7)', () => {
    expect(Object.keys(fightAudio).sort()).toEqual([...EXPECTED_EXPORTS].sort());
    expect(EXPECTED_EXPORTS).toHaveLength(15);
  });

  it('every export is a function with .length === 0 (zero parameters)', () => {
    for (const [name, fn] of Object.entries(fightAudio)) {
      expect(typeof fn, name).toBe('function');
      expect((fn as (...a: unknown[]) => unknown).length, name).toBe(0);
    }
  });

  it('positive control: the arity check catches a parameterised function', () => {
    const bad = (_amount: number): void => undefined;
    expect(bad.length).not.toBe(0);
  });

  // `.length` is blind to defaulted and rest parameters (`(x = 0) => …` has length 0), so the
  // source is checked too: every exported declaration of fightAudio.ts is a function with an EMPTY
  // parameter list, and there is no other kind of export.
  function exportedSignatures(source: string): Array<{ name: string; params: number; isFunction: boolean }> {
    const sf = ts.createSourceFile('fightAudio.ts', source, ts.ScriptTarget.ES2020, true, ts.ScriptKind.TS);
    const out: Array<{ name: string; params: number; isFunction: boolean }> = [];
    for (const st of sf.statements) {
      const exported = (ts.canHaveModifiers(st) ? ts.getModifiers(st) ?? [] : []).some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
      if (ts.isExportDeclaration(st) || ts.isExportAssignment(st)) {
        out.push({ name: '<re-export>', params: -1, isFunction: false });
      } else if (exported && ts.isFunctionDeclaration(st)) {
        out.push({ name: st.name?.text ?? '<anon>', params: st.parameters.length, isFunction: true });
      } else if (exported && ts.isVariableStatement(st)) {
        for (const d of st.declarationList.declarations) {
          const init = d.initializer;
          const fn = init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init)) ? init : null;
          out.push({ name: d.name.getText(sf), params: fn ? fn.parameters.length : -1, isFunction: !!fn });
        }
      } else if (exported) {
        out.push({ name: '<other export>', params: -1, isFunction: false });
      }
    }
    return out;
  }

  it('source: every export of fightAudio.ts is a function declared with ZERO parameters (defaults and rest included)', () => {
    const sigs = exportedSignatures(readFileSync(path.join(AUDIO_DIR, 'fightAudio.ts'), 'utf8'));
    expect(sigs.map((s) => s.name).sort()).toEqual([...EXPECTED_EXPORTS].sort());
    expect(sigs.filter((s) => !s.isFunction || s.params !== 0)).toEqual([]);
  });

  it('positive controls: a defaulted, a rest, an arrow-with-param and a non-function export all FAIL the source check', () => {
    for (const fixture of [
      'export function playKo(_x: number = 0): void {}',
      'export function playKo(..._xs: number[]): void {}',
      'export const playKo = (_x?: number): void => {};',
      'export const LEVEL = 1;',
      "export { playKo } from './x';",
    ]) {
      const sigs = exportedSignatures(fixture);
      expect(sigs.length, fixture).toBe(1);
      expect(sigs[0].isFunction && sigs[0].params === 0, fixture).toBe(false);
    }
    // negative control
    const ok = exportedSignatures('export function playKo(): void {}');
    expect(ok).toEqual([{ name: 'playKo', params: 0, isFunction: true }]);
  });

  // Every call of a member named `resume` — `x.resume()`, `x?.resume()`, `x['resume']()`, `x[`resume`]()` —
  // found by AST, so bracket access and optional chaining cannot hide one. A string literal 'resume'
  // anywhere (e.g. a computed name built elsewhere) is flagged separately.
  function resumeCalls(source: string): number {
    const sf = ts.createSourceFile('x.ts', source, ts.ScriptTarget.ES2020, true, ts.ScriptKind.TS);
    let n = 0;
    const visit = (node: ts.Node): void => {
      if (ts.isCallExpression(node)) {
        const callee = node.expression;
        if (ts.isPropertyAccessExpression(callee) && callee.name.text === 'resume') n += 1;
        else if (ts.isElementAccessExpression(callee) && ts.isStringLiteralLike(callee.argumentExpression) && callee.argumentExpression.text === 'resume') n += 1;
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
    return n;
  }
  const RESUME_LITERAL = /['"`]resume['"`]/;

  it('the resume-on-every-play is gone: the facade and engine never resume or create a context; the backend resumes at ONE site', () => {
    for (const f of ['fightAudio.ts', 'engine.ts']) {
      const src = readFileSync(path.join(AUDIO_DIR, f), 'utf8');
      expect(resumeCalls(src), f).toBe(0);
      expect(src, f).not.toMatch(RESUME_LITERAL);
      expect(src, f).not.toMatch(/new\s+\w*AudioContext/);
    }
    // The backend's only resume() is requestResume(), reached from the gesture and visible handlers.
    const backend = readFileSync(path.join(AUDIO_DIR, 'webAudioBackend.ts'), 'utf8');
    expect(resumeCalls(backend)).toBe(1);
    expect(backend).not.toMatch(RESUME_LITERAL);
  });

  it('positive controls: dot, optional-chain, bracket and template-bracket resume calls are all counted; a mention is not', () => {
    expect(resumeCalls('ctx.resume();')).toBe(1);
    expect(resumeCalls('ctx?.resume();')).toBe(1);
    expect(resumeCalls("ctx['resume']();")).toBe(1);
    expect(resumeCalls('(ctx as any)[`resume`]();')).toBe(1);
    expect(resumeCalls('// ctx.resume()\nconst s = "resume";')).toBe(0);
    expect("ctx['resume']").toMatch(RESUME_LITERAL);
  });

  it('with no browser (node) every play*() is a silent no-op that does not throw', () => {
    for (const name of EXPECTED_EXPORTS) {
      expect(() => (fightAudio as Record<string, () => void>)[name](), name).not.toThrow();
    }
  });

  it('a backend that THROWS never throws out of any play*()', () => {
    const boom = (): never => {
      throw new Error('backend exploded');
    };
    setAudioBackendForTests({
      nowPerf: boom,
      isVisible: boom,
      isRunning: boom,
      currentCtxTime: boom,
      ctxAt: boom,
      outputLatencyS: boom,
      hasSample: boom,
      startSample: boom,
      startSynth: boom,
    });
    for (const name of EXPECTED_EXPORTS) {
      expect(() => (fightAudio as Record<string, () => void>)[name](), name).not.toThrow();
    }
  });

  it('each play*() routes through the engine as a synth cue of a fixed kind (block = parry, then counter 90 ms later)', () => {
    const started: Array<{ id: string; startCtx: number }> = [];
    let now = 1000;
    const fake: AudioBackend = {
      nowPerf: () => now,
      isVisible: () => true,
      isRunning: () => true,
      currentCtxTime: () => now / 1000,
      ctxAt: (perf) => perf / 1000,
      outputLatencyS: () => 0,
      hasSample: () => false,
      startSample: (): SourceHandle => {
        throw new Error('no samples in WI-2');
      },
      startSynth: (id, startCtx): SourceHandle => {
        started.push({ id, startCtx });
        return { startCtx, endCtx: startCtx + 0.5, stop: () => undefined };
      },
    };
    setAudioBackendForTests(fake);
    for (const name of EXPECTED_EXPORTS) {
      (fightAudio as Record<string, () => void>)[name]();
      now += 1000; // let each voice end so per-slot limits never interfere
    }
    const all = audioCueLogForTests();
    // preview bake-in: four of the calls also fire an announcer line (kind voice). A voice line has no synth: with no sample decoded it is
    // logged `no-asset` and silent (spec C), so the synth-only assertions below are over the other cues.
    const voices = all.filter((e) => e.cueId.startsWith('voice-'));
    expect(voices.map((e) => [e.cueId.split('#')[0], e.kind, e.disposition, e.via].join(' ')).sort()).toEqual(
      ['voice-fight', 'voice-flawless', 'voice-round', 'voice-victory'].map((n) => [n, 'voice', 'no-asset', 'none'].join(' ')),
    );
    const log = all.filter((e) => !e.cueId.startsWith('voice-'));
    const kinds = Object.fromEntries(log.map((e) => [e.cueId.split('#')[0], e.kind]));
    expect(kinds).toEqual({
      pickTick: 'ui',
      lockIn: 'ui',
      clash: 'clash',
      strike: 'contact',
      throw: 'contact',
      parry: 'parry',
      counter: 'counter',
      ko: 'koSweet',
      // the banner hit under ROUND../FIGHT! is a switch (hypeEnabled.ts bannerHit, Tim 2026-10-13): off, playRoundBanner/playFightBanner fire the voice only
      // and NO banner cue; on, each fires its fixed `ui` cue. Either way the kind is fixed and the function takes no parameter (checked above).
      ...(HYPE_ENABLED.bannerHit ? { roundBanner: 'ui', fightBanner: 'ui' } : {}),
      flawless: 'fanfare',
      victory: 'fanfare',
      defeat: 'fanfare',
      clockTick: 'ui',
      commitChime: 'ui',
      bankNote: 'fanfare',
    });
    expect(log.every((e) => e.disposition === 'schedule' && e.via === 'synth')).toBe(true);
    if (!HYPE_ENABLED.bannerHit) expect(log.some((e) => /^(roundBanner|fightBanner)#/.test(e.cueId)), 'no banner cue while bannerHit is off').toBe(false);
    expect(started).toHaveLength(HYPE_ENABLED.bannerHit ? 16 : 14); // 15 calls, the block is two cues; the two banner cues only while bannerHit is on
    const parry = started.find((s) => s.id === 'parry');
    const counter = started.find((s) => s.id === 'counter');
    expect(((counter?.startCtx ?? 0) - (parry?.startCtx ?? 0)) * 1000).toBeCloseTo(90, 6);
  });

  it('WI-6 (A7): playDefeat sounds the defeat voice, a module-const DESCENDING sting of at most 1200 ms (the victory mirrored, same for every loss)', () => {
    expect([...DEFEAT_NOTES_HZ].every((hz, k, a) => k === 0 || hz < a[k - 1])).toBe(true);
    expect((DEFEAT_NOTES_HZ.length - 1) * DEFEAT_NOTE_GAP_MS + DEFEAT_NOTE_MS).toBeLessThanOrEqual(1200);
    expect(SYNTH_IDS).toContain('defeat');
    const src = readFileSync(path.join(AUDIO_DIR, 'synthVoices.ts'), 'utf8');
    expect(src.replace(/\s+/g, ' ')).toContain("case 'defeat': v.notes('triangle', DEFEAT_NOTES_HZ, DEFEAT_NOTE_MS, DEFEAT_NOTE_GAP_MS, DEFEAT_VOL);"); // module consts only
  });

  it('repeated calls each sound (the provider scope is fire-and-forget, not dispatch-once), even while the earlier ones are STILL PLAYING', () => {
    let n = 0;
    setAudioBackendForTests({
      nowPerf: () => 0,
      isVisible: () => true,
      isRunning: () => true,
      currentCtxTime: () => 0, // the clock never advances …
      ctxAt: () => 0,
      outputLatencyS: () => 0,
      hasSample: () => false,
      startSample: () => ({ startCtx: 0, endCtx: 10, stop: () => undefined }),
      startSynth: () => {
        n += 1;
        return { startCtx: 0, endCtx: 10, stop: () => undefined }; // … so every source is still live
      },
    });
    fightAudio.playClockTick();
    fightAudio.playClockTick();
    fightAudio.playClockTick();
    expect(n).toBe(3);
    const ids = audioCueLogForTests().map((e) => e.cueId);
    expect(new Set(ids).size).toBe(3); // a fresh id per call: a fixed id would be refused as a live duplicate
    expect(audioCueLogForTests().every((e) => e.disposition === 'schedule')).toBe(true);
  });
});

// ---- (b) import graph -------------------------------------------------------------------------

const IMPORT_RE = /(?:^|\s|;)(?:import|export)\s+(?:type\s+)?(?:[^'";]*?\s+from\s+)?['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)/g;

function resolveImport(fromFile: string, spec: string): string | null {
  if (!spec.startsWith('.')) return null; // packages (react, …) are outside the graph
  const base = path.resolve(path.dirname(fromFile), spec);
  for (const cand of [base, `${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts'), path.join(base, 'index.tsx')]) {
    if (existsSync(cand) && statSync(cand).isFile()) return cand;
  }
  throw new Error(`unresolved import ${spec} from ${fromFile}`);
}

/** Every file reachable from `entries` through relative imports (type imports included). */
function importClosure(entries: string[]): Set<string> {
  const seen = new Set<string>();
  const stack = [...entries];
  while (stack.length) {
    const f = stack.pop() as string;
    if (seen.has(f)) continue;
    seen.add(f);
    const text = readFileSync(f, 'utf8');
    for (const m of text.matchAll(IMPORT_RE)) {
      const r = resolveImport(f, m[1] ?? m[2]);
      if (r && !seen.has(r)) stack.push(r);
    }
  }
  return seen;
}

function listTs(dir: string, skip: (p: string) => boolean): string[] {
  const out: string[] = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (skip(p)) continue;
    if (e.isDirectory()) out.push(...listTs(p, skip));
    else if (/\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name)) out.push(p);
  }
  return out;
}

const FORBIDDEN = [
  path.join(SRC, 'engine', 'fightStakes.ts'),
  path.join(SRC, 'engine', 'fightCampaign.ts'),
  path.join(SRC, 'engine', 'secureRng.ts'),
];
const PROVIDER_DIR = path.join(SRC, 'provider') + path.sep;

function forbiddenIn(closure: Set<string>): string[] {
  return [...closure].filter((f) => FORBIDDEN.includes(f) || f.startsWith(PROVIDER_DIR)).map((f) => path.relative(SRC, f));
}

describe('rgc5 (b): the audio import graph has no money, campaign, outcome-RNG or provider edge', () => {
  const audioFiles = listTs(AUDIO_DIR, (p) => p === path.join(AUDIO_DIR, 'tooling'));
  const fightFiles = existsSync(FIGHT_DIR) ? listTs(FIGHT_DIR, () => false) : [];

  it('the scanned set is not empty (liveness): every WI-2 audio module is in it', () => {
    const names = audioFiles.map((f) => path.basename(f)).sort();
    for (const want of ['clock.ts', 'cues.ts', 'engine.ts', 'fightAudio.ts', 'prefs.ts', 'scheduler.ts', 'synthVoices.ts', 'variants.ts', 'voices.ts', 'webAudioBackend.ts']) {
      expect(names).toContain(want);
    }
    expect(fightFiles.length).toBeGreaterThan(0);
  });

  it('src/audio/** (minus tooling/) and src/fight/** reach none of fightStakes, fightCampaign, secureRng, src/provider', () => {
    const closure = importClosure([...audioFiles, ...fightFiles]);
    expect(forbiddenIn(closure)).toEqual([]);
  });

  it('positive control: the same scanner DOES flag the provider closure', () => {
    const closure = importClosure([path.join(SRC, 'provider', 'fightProvider.ts')]);
    const hits = forbiddenIn(closure);
    expect(hits).toContain(path.join('engine', 'fightCampaign.ts'));
    expect(hits).toContain(path.join('engine', 'secureRng.ts'));
  });

  it('no app module imports src/audio/tooling/**', () => {
    const app = listTs(SRC, (p) => p === path.join(AUDIO_DIR, 'tooling'));
    const closure = importClosure(app);
    expect([...closure].filter((f) => f.startsWith(path.join(AUDIO_DIR, 'tooling') + path.sep))).toEqual([]);
  });

  it('nothing in src/audio imports or calls the outcome RNG (cosmetic variation is Math.random only)', () => {
    const USES_RNG = /from\s+['"][^'"]*secureRng['"]|import\s*\(\s*['"][^'"]*secureRng['"]|\bsecureRandom\s*\(/;
    for (const f of audioFiles) expect(readFileSync(f, 'utf8'), path.basename(f)).not.toMatch(USES_RNG);
    // positive controls: an import and a call are flagged; a prose mention is not
    expect("import { secureRandom } from '../engine/secureRng';").toMatch(USES_RNG);
    expect('const r = secureRandom();').toMatch(USES_RNG);
    expect('// never secureRng').not.toMatch(USES_RNG);
  });

  it('scheduleCue has no gain / intensity / volume parameter (source signature)', () => {
    const src = readFileSync(path.join(AUDIO_DIR, 'scheduler.ts'), 'utf8');
    const sig = /\n\s*scheduleCue\(([^)]*)\)/.exec(src);
    expect(sig).not.toBeNull();
    const params = (sig as RegExpExecArray)[1];
    expect(params).toMatch(/scope.*cueId.*atPerf.*voice.*kind/s);
    expect(params).not.toMatch(/gain|intensity|volume|vol\b|level|amp/i);
    // positive control: the same check flags a gain parameter
    expect('scope, cueId, atPerf, voice, kind, gainDb: number').toMatch(/gain|intensity|volume|vol\b|level|amp/i);
  });
});

// =================================================================================================
// WI-5: (c) the forbidden-identifier scan, (d) the exact closed glue types.
// (h) (musicSceneFor / ambienceFor arity, parameters, purity, sanctum invariance) landed with WI-8's director.ts: see the end of this file.
// =================================================================================================

// ---- (c) forbidden-identifier scan --------------------------------------------------------------
//
// The regex is G5's (one definition, shared with the diff guard). Scanned: src/audio/** (minus tooling/), src/fight/**
// and the glue files, FULL text (comments included: prose is code here too). The ONLY exemptions, each by EXACT token
// and place, never by whole file:
//   E1  fightAudio.ts: the identifiers `playStakeCommit` and `playPayout` (the export names, spec G1 (c)).
//   E2  choreoConsts.ts: the verbatim-moved WI-1 block (ruling 2026-10-02), as the exact (line, token) hits it holds:
//       the words of its prose and the CSS easing name SETTLE_EASE. A new hit, or the same token on another line, fails.
//   E3  the cue-log field `recommitted` (exact whole token, case-sensitive): G2 names the field, the sync driver keys its
//       de-dup on it, and it means "moved by a re-commit". Resolution chosen over a rename: the spec field name stays.
//       `committed` on its own, or any longer word containing it (`recommittedStake`), is still a hit.
//   (WI-5 renamed the conductor's own `committed` vocabulary to `binding` instead of exempting it.)

const GLUE_FILES = ['useExchangeAudio.ts', 'useAudioDirector.ts', 'useVideoFrameSampler.ts'].map((f) => path.join(SRC, 'ui', f)).filter((f) => existsSync(f));
const CHOREO_FILE = path.join(FIGHT_DIR, 'choreoConsts.ts');
const FIGHT_AUDIO_FILE = path.join(AUDIO_DIR, 'fightAudio.ts');
const GAME_AUDIO_FILE = path.join(AUDIO_DIR, 'gameAudio.ts');
/** E2: the exact hits of the moved block (choreoConsts.ts lines 1-69 at WI-1). */
const CHOREO_EXEMPT: ReadonlyArray<readonly [number, string]> = [
  [16, 'committed'],
  [22, 'SETTLE'],
  [32, 'committed'],
  [48, 'SETTLE'],
  [50, 'SETTLE'],
  [66, 'stake'],
  [66, 'streak'],
];

interface VocabHit {
  file: string;
  line: number;
  token: string;
  word: string;
  /** The whole line (E4 is scoped by its exact text, not by a line number that moves). */
  lineText: string;
}

function vocabHits(file: string, text: string): VocabHit[] {
  const out: VocabHit[] = [];
  const re = new RegExp(FORBIDDEN_RE.source, 'gi');
  text.split(/\r?\n/).forEach((l, i) => {
    for (const m of l.matchAll(re)) {
      const at = m.index ?? 0;
      const left = /\w*$/.exec(l.slice(0, at))?.[0] ?? '';
      const right = /^\w*/.exec(l.slice(at + m[0].length))?.[0] ?? '';
      out.push({ file, line: i + 1, token: m[0], word: left + m[0] + right, lineText: l });
    }
  });
  return out;
}

function exempt(h: VocabHit): boolean {
  if (h.file === FIGHT_AUDIO_FILE && (h.word === 'playStakeCommit' || h.word === 'playPayout')) return true;
  if (h.file === CHOREO_FILE && h.line <= 69 && CHOREO_EXEMPT.some(([l, t]) => l === h.line && t === h.token)) return true;
  if (h.word === 'recommitted') return true;
  // E4 (WI-5b-R4): gameAudio.ts mirrors the provider's Phase union (pinned equal by (d')); one member is the wager screen's phase NAME.
  // Exactly that line text, that word, that file: the same word anywhere else in the file (a field, a comment) is still a hit.
  if (h.file === GAME_AUDIO_FILE && h.word === 'stake' && h.lineText === "  | 'stake'") return true;
  return false;
}

describe('rgc5 (c): no money / streak / receipt vocabulary in the audio path', () => {
  const files = [...listTs(AUDIO_DIR, (p) => p === path.join(AUDIO_DIR, 'tooling')), ...listTs(FIGHT_DIR, () => false), ...GLUE_FILES];

  it('liveness: the scanned set holds the audio, fight and glue modules this WI touches', () => {
    const names = files.map((f) => path.relative(SRC, f).split(path.sep).join('/'));
    for (const want of ['audio/cues.ts', 'audio/soundsets.ts', 'audio/scheduler.ts', 'audio/fightAudio.ts', 'fight/exchangeConductor.ts', 'fight/exchangePlan.ts', 'fight/exchangeFacts.ts', 'fight/choreoConsts.ts', 'ui/useExchangeAudio.ts', 'ui/useVideoFrameSampler.ts']) {
      expect(names).toContain(want);
    }
    expect(names.some((n) => n.startsWith('audio/tooling/'))).toBe(false);
  });

  it('every file is clean outside the four exact exemptions', () => {
    const hits = files.flatMap((f) => vocabHits(f, readFileSync(f, 'utf8')));
    expect(hits.length).toBeGreaterThan(0); // the exemptions are real hits: the scan really read the files
    expect(hits.filter((h) => !exempt(h)).map((h) => `${path.relative(SRC, h.file)}:${h.line} ${h.word}`)).toEqual([]);
    // every exemption is still USED (a stale exemption is a hole waiting to be filled)
    const used = hits.filter(exempt);
    expect(used.filter((h) => h.file === CHOREO_FILE)).toHaveLength(CHOREO_EXEMPT.length);
    expect(used.filter((h) => h.file === FIGHT_AUDIO_FILE).map((h) => h.word).sort()).toEqual(['playPayout', 'playStakeCommit']);
    expect(used.some((h) => h.word === 'recommitted')).toBe(true);
    expect(used.filter((h) => h.file === GAME_AUDIO_FILE).map((h) => h.lineText)).toEqual(["  | 'stake'"]);
  });

  it('positive controls: the scanner flags each forbidden word (any case); the exemptions do not reach past their exact token and place', () => {
    for (const src of ['const x = committedStakeRef.current;', 'bal = balanceLamports;', 'if (r.receipt) {}', 'const big = 10n;', 'multBps', 'streakLen', 'settleMatch()', 'PAYOUT', 'bigint']) {
      expect(vocabHits('/x/fixture.ts', src).filter((h) => !exempt(h)).length, src).toBeGreaterThan(0);
    }
    // E3 is the exact token only
    expect(vocabHits('/x/f.ts', 'e.recommitted').filter((h) => !exempt(h))).toEqual([]);
    expect(vocabHits('/x/f.ts', 'recommittedStake').filter((h) => !exempt(h)).length).toBeGreaterThan(0);
    expect(vocabHits('/x/f.ts', 'const committed = 1;').filter((h) => !exempt(h)).length).toBe(1);
    // E4 is gameAudio.ts and the exact union-member line only
    expect(vocabHits(GAME_AUDIO_FILE, "  | 'stake'").filter((h) => !exempt(h))).toEqual([]);
    expect(vocabHits(GAME_AUDIO_FILE, '  readonly stakeLamports: number;').filter((h) => !exempt(h)).length).toBe(2); // stake + lamports
    expect(vocabHits(GAME_AUDIO_FILE, "  | 'stake' // and the payout").filter((h) => !exempt(h)).length).toBe(2);
    expect(vocabHits('/x/other.ts', "  | 'stake'").filter((h) => !exempt(h)).length).toBe(1);
    // E1 is fightAudio.ts and the two export names only
    expect(vocabHits(FIGHT_AUDIO_FILE, 'export function playStakeCommitLoud(): void {}').filter((h) => !exempt(h)).length).toBe(1);
    expect(vocabHits('/x/other.ts', 'export function playPayout(): void {}').filter((h) => !exempt(h)).length).toBe(1);
    // E2 is the exact (line, token) pairs of choreoConsts.ts
    const pad = (n: number, s: string): string => `${'\n'.repeat(n - 1)}${s}`;
    expect(vocabHits(CHOREO_FILE, pad(16, '// committed')).filter((h) => !exempt(h))).toEqual([]);
    expect(vocabHits(CHOREO_FILE, pad(17, '// committed')).filter((h) => !exempt(h)).length).toBe(1);
    expect(vocabHits(CHOREO_FILE, pad(16, '// stake')).filter((h) => !exempt(h)).length).toBe(1);
    expect(vocabHits(CHOREO_FILE, pad(75, '// committed')).filter((h) => !exempt(h)).length).toBe(1);
  });
});

// ---- (d) exact type equality of the closed glue shapes (checked by tsc: expectTypeOf is type-level) ----------------

/** The A1 / B shapes, written out here as the frozen reference. */
interface ClosedExchangeFacts {
  readonly outcome: ExchangeOutcome;
  readonly clashMove: Move | null;
  readonly roundEnding: boolean;
  readonly absorb: 'none' | 'shield' | 'bulk';
  readonly guarded: boolean;
  readonly reduced: boolean;
  readonly p1Def: FighterDef;
  readonly p2Def: FighterDef;
}
interface ClosedCampaignAudioFacts {
  readonly absorbed: boolean;
  readonly defenseKind: 'shield' | 'bulk' | null;
  readonly guarded: boolean;
}
interface ClosedExchangeAudioArgs {
  conductor: ExchangeConductor;
  p1Id: keyof typeof FIGHTER_REGISTRY;
  p2Id: keyof typeof FIGHTER_REGISTRY;
}
/** WI-5b fix round: the plan the audio reads (cuesForPlan) is a closed, value-free shape too. */
interface ClosedBeat {
  readonly id: string;
  readonly kind: BeatKind;
  readonly clock: PlanSide | 'stage';
  readonly clipMs: number | null;
  readonly nominalMs: number;
  readonly index: number;
  readonly final: boolean;
  readonly heavy: boolean;
  readonly clamped?: boolean;
}
interface ClosedExchangePlan {
  readonly path: PlanPath;
  readonly hitstopMs: number;
  readonly windowMs: number;
  readonly attacker: PlanSide | null;
  readonly defender: PlanSide | null;
  readonly move: Move | null;
  readonly roundEnding: boolean;
  readonly absorb: 'none' | 'shield';
  readonly attackerState: FighterState | null;
  readonly attackerTake: number;
  readonly defenderState: FighterState;
  readonly defenderTake: number;
  readonly specialUrl: string | null;
  readonly beats: readonly Beat[];
  readonly accumulateHitstop: boolean;
  readonly clashState: FighterState | null;
  readonly clashTakes: Readonly<Record<PlanSide, number>> | null;
  readonly firstContactMs: Readonly<Record<PlanSide, number | null>>;
}
/** True when `bigint` occurs in T or in any property type, up to 4 levels down. */
type HasBigint<T, D extends unknown[] = []> = D['length'] extends 4
  ? false
  : [T] extends [bigint]
    ? true
    : T extends object
      ? true extends { [K in keyof T]-?: HasBigint<T[K], [...D, 0]> }[keyof T]
        ? true
        : false
      : false;

describe('rgc5 (d): the glue arguments are exact, closed, value-free types', () => {
  it('ExchangeFacts, CampaignAudioFacts, ExchangeAudioArgs and the exchangeFactsFrom parameters equal the frozen shapes (both directions)', () => {
    expectTypeOf<ExchangeFacts>().toEqualTypeOf<ClosedExchangeFacts>();
    expectTypeOf<ClosedExchangeFacts>().toEqualTypeOf<ExchangeFacts>();
    expectTypeOf<CampaignAudioFacts>().toEqualTypeOf<ClosedCampaignAudioFacts>();
    expectTypeOf<ClosedCampaignAudioFacts>().toEqualTypeOf<CampaignAudioFacts>();
    expectTypeOf<ExchangeAudioArgs>().toEqualTypeOf<ClosedExchangeAudioArgs>();
    expectTypeOf<ClosedExchangeAudioArgs>().toEqualTypeOf<ExchangeAudioArgs>();
    expectTypeOf<FighterId>().toEqualTypeOf<keyof typeof FIGHTER_REGISTRY>();
    expectTypeOf<Parameters<typeof exchangeFactsFrom>>().toEqualTypeOf<[MatchState, ExchangeOutcome, CampaignAudioFacts, boolean, FighterDef, FighterDef]>();
    expectTypeOf<ReturnType<typeof exchangeFactsFrom>>().toEqualTypeOf<ExchangeFacts>();
    expect(typeof exchangeFactsFrom).toBe('function'); // a runtime anchor: the type checks above run under tsc
  });

  it('none of them carries a bigint, and scheduleCue has exactly (scope, cueId, atPerf, voice, kind, options?) with a level-free options type', () => {
    expectTypeOf<HasBigint<ExchangeFacts>>().toEqualTypeOf<false>();
    expectTypeOf<HasBigint<CampaignAudioFacts>>().toEqualTypeOf<false>();
    expectTypeOf<HasBigint<Omit<ExchangeAudioArgs, 'conductor'>>>().toEqualTypeOf<false>();
    // WI-5b fix round: the plan (all cuesForPlan sees) is exact and bigint-free
    expectTypeOf<ExchangePlan>().toEqualTypeOf<ClosedExchangePlan>();
    expectTypeOf<ClosedExchangePlan>().toEqualTypeOf<ExchangePlan>();
    expectTypeOf<Beat>().toEqualTypeOf<ClosedBeat>();
    expectTypeOf<HasBigint<ExchangePlan>>().toEqualTypeOf<false>();
    expectTypeOf<HasBigint<Beat>>().toEqualTypeOf<false>();
    // @ts-expect-error a plan with a value field is not the closed plan
    expectTypeOf<ExchangePlan & { tier: number }>().toEqualTypeOf<ClosedExchangePlan>();
    expectTypeOf<Parameters<AudioScheduler['scheduleCue']>>().toEqualTypeOf<[ScopeHandle, string, number, CueVoice, CueKind, CueOptions?]>();
    expectTypeOf<ReturnType<AudioScheduler['scheduleCue']>>().toEqualTypeOf<ScheduleResult>();
    expectTypeOf<keyof CueOptions>().toEqualTypeOf<'contact0Perf' | 'slot' | 'owner'>();
    // positive controls of the type checks themselves (each line is a tsc error WITHOUT its directive)
    // @ts-expect-error a stake field breaks the closed args
    expectTypeOf<ExchangeAudioArgs & { stake: bigint }>().toEqualTypeOf<ClosedExchangeAudioArgs>();
    // @ts-expect-error a bigint is seen by HasBigint
    expectTypeOf<HasBigint<{ a: { b: bigint } }>>().toEqualTypeOf<false>();
    // @ts-expect-error a gain parameter breaks the scheduleCue tuple
    expectTypeOf<[ScopeHandle, string, number, CueVoice, CueKind, CueOptions?, number?]>().toEqualTypeOf<Parameters<AudioScheduler['scheduleCue']>>();
    expect(true).toBe(true);
  });
});

// ---- (d') WI-5b-R4: the ONE view the UI hands to audio is closed and value-free, pinned key-for-key ----------------------------
/** The frozen reference shape of AudioView (src/audio/gameAudio.ts). Adding ANY field (a stake, a multiplier, a receipt) fails tsc here. */
interface ClosedAudioView {
  readonly phase: ProviderPhase;
  readonly mode: ProviderMode | null;
  readonly pickLocked: boolean;
  // Tim 2026-10-12 (the "Finish it." line): one derived FLAG (a fighter at exactly 1 HP), never the HP number itself
  readonly oneHp: boolean;
  // Tim 2026-10-12 (the hype pass): the round line the next round banner names (a closed union of five names, never a number of any kind)
  readonly roundCall: 'round1' | 'round2' | 'round3' | 'round4' | 'final';
}
interface ClosedAudioSource {
  readonly phase: ProviderPhase;
  readonly mode: ProviderMode | null;
  readonly playerPick: { readonly locked: boolean };
  // the round's hit points and the round number only (what the HP bars and the round banner draw); no other field of the match state can be named
  readonly matchState: { readonly p1: { readonly hp: number }; readonly p2: { readonly hp: number }; readonly round: number };
  // the hype pass: the conquest node id, read ONLY for its match format (first to 2 or 3, NODE_ROUNDS_TO_WIN); no other campaign field
  readonly campaign: { readonly nodeId: number | null };
}

describe("rgc5 (d'): toAudioView / AudioView, the UI's only door to sound (WI-5b-R4)", () => {
  it('AudioView, AudioSource and toAudioView equal the frozen shapes (both directions); the phase / mode unions mirror the provider exactly', () => {
    expectTypeOf<AudioView>().toEqualTypeOf<ClosedAudioView>();
    expectTypeOf<ClosedAudioView>().toEqualTypeOf<AudioView>();
    expectTypeOf<AudioSource>().toEqualTypeOf<ClosedAudioSource>();
    expectTypeOf<ClosedAudioSource>().toEqualTypeOf<AudioSource>();
    expectTypeOf<AudioPhase>().toEqualTypeOf<ProviderPhase>();
    expectTypeOf<AudioMode>().toEqualTypeOf<ProviderMode>();
    expectTypeOf<Parameters<typeof toAudioView>>().toEqualTypeOf<[AudioSource]>();
    expectTypeOf<ReturnType<typeof toAudioView>>().toEqualTypeOf<AudioView>();
    expectTypeOf<keyof AudioView>().toEqualTypeOf<'phase' | 'mode' | 'pickLocked' | 'oneHp' | 'roundCall'>();
    expectTypeOf<HasBigint<AudioView>>().toEqualTypeOf<false>();
    expectTypeOf<HasBigint<AudioSource>>().toEqualTypeOf<false>();
    // the provider's controller is accepted structurally (the FE call compiles) although the parameter type cannot NAME a money field
    expectTypeOf<FightController>().toMatchTypeOf<AudioSource>();
    // positive controls of the type pin (each line is a tsc error WITHOUT its directive)
    // @ts-expect-error a stake field breaks the closed view
    expectTypeOf<AudioView & { stake: bigint }>().toEqualTypeOf<ClosedAudioView>();
    // @ts-expect-error a multiplier (a number, not a bigint) breaks it too: the key set itself is pinned, not only bigint-freedom
    expectTypeOf<AudioView & { multBps: number }>().toEqualTypeOf<ClosedAudioView>();
    // @ts-expect-error a source that could read the balance is not the closed source
    expectTypeOf<AudioSource & { balanceLamports: bigint }>().toEqualTypeOf<ClosedAudioSource>();
    expect(AUDIO_VIEW_KEYS).toEqual(['phase', 'mode', 'pickLocked', 'oneHp', 'roundCall']);
  });

  it('runtime: toAudioView copies exactly the five keys, whatever money the controller carries, and no value is a bigint', () => {
    const ctl = { phase: 'charSelect', mode: 'cpu', playerPick: { locked: false, move: null }, matchState: { p1: { hp: 3, roundsWon: 0 }, p2: { hp: 1, roundsWon: 1 }, round: 2 }, campaign: { nodeId: null, beaten: [], frontier: 0 }, stakeLamports: 25_000_000n, balanceLamports: 10n ** 9n, receipt: { payout: 1n } } as const;
    const v = toAudioView(ctl);
    expect(Object.keys(v).sort()).toEqual([...AUDIO_VIEW_KEYS].sort());
    expect(v).toEqual({ phase: 'charSelect', mode: 'cpu', pickLocked: false, oneHp: true, roundCall: 'round2' });
    expect(Object.values(v).some((x) => typeof x === 'bigint')).toBe(false);
    expect(JSON.stringify(v)).not.toMatch(/stake|balance|receipt|payout/i);
    // the view is a fresh object: it never hands the controller (or a reference into it) on
    expect(v).not.toBe(ctl);
    const hp = (p1: number, p2: number) => ({ p1: { hp: p1 }, p2: { hp: p2 }, round: 1 });
    const camp = { nodeId: null };
    expect(toAudioView({ phase: 'picking', mode: null, playerPick: { locked: true }, matchState: hp(3, 3), campaign: camp })).toEqual({ phase: 'picking', mode: null, pickLocked: true, oneHp: false, roundCall: 'round1' });
    // the flag: exactly 1 HP on either side, and nobody down (a KO is never the "Finish it." moment)
    expect([hp(1, 3), hp(3, 1), hp(1, 1), hp(2, 3), hp(1, 0), hp(0, 1), hp(2, 2)].map((m) => toAudioView({ phase: 'picking', mode: 'cpu', playerPick: { locked: false }, matchState: m, campaign: camp }).oneHp)).toEqual([true, true, true, false, false, false, false]);
  });

  // WI-5b-R5 ruling 3: the tick is derived from the SAME state that renders the visible highlight (the tile's class), never from aria-pressed
  const T = 'fr-select-tile';
  const SEL = 'fr-select-tile fr-select-selected';
  const ch = (oldClass: string | null, newClass: string | null, over: Partial<{ region: string | null; visible: boolean; tile: boolean }> = {}) => ({ region: 'pickTick', oldClass, newClass, visible: true, tile: true, ...over });

  it('the pick tick is the HIGHLIGHT turning on: a visible tile gaining its highlight class inside a data-sfx region plays its frozen cue once; losing it, a re-click, a hidden tile, a highlight without its tile, an unknown region are silent', () => {
    const tick = SFX_CUES.pickTick;
    expect(cuesForSelection([ch(T, SEL)])).toEqual([tick]);
    expect(cuesForSelection([ch('fr-arena-tile', 'fr-arena-tile fr-arena-selected')])).toEqual([tick]); // the arena row
    // one selection change = the old tile loses its highlight, the new one gains it: ONE tick (arrow keys and clicks alike)
    expect(cuesForSelection([ch(SEL, T), ch(T, SEL)])).toEqual([tick]);
    expect(cuesForSelection([ch(SEL, SEL)])).toEqual([]); // a re-render of the selected tile
    expect(cuesForSelection([ch(T, SEL, { visible: false })])).toEqual([]); // a hidden element cannot sound
    expect(cuesForSelection([ch('x', 'x fr-select-selected')])).toEqual([]); // the highlight class without its tile
    expect(cuesForSelection([ch(T, SEL, { region: null })])).toEqual([]); // outside every marked region
    expect(cuesForSelection([ch(T, SEL, { region: 'toString' })])).toEqual([]); // not an own frozen cue
    expect(cuesForSelection([ch(T, SEL, { tile: false })])).toEqual([]); // WI-5b-R7: not a tile (a ghost span gaining the class)
    expect(Object.keys(SFX_CUES)).toEqual(['pickTick']);
    expect(SFX_CUES.pickTick).toBe(fightAudio.playPickTick); // the zero-parameter facade call, nothing else
    expect(fightAudio.playPickTick.length).toBe(0);
    expect(HIGHLIGHT_ATTR).toBe('class');
    expect(SELECTION_HIGHLIGHTS).toEqual({ 'fr-select-selected': 'fr-select-tile', 'fr-arena-selected': 'fr-arena-tile' });
  });

  // WI-5b-R8 (verifier MAJOR 2: `<div className="fr-select-bottom" style={{ opacity: money ? 0 : 1 }}>` ABOVE the grid hid the tiles and
  // they still ticked 5 of 5): the visibility walk goes to the document ROOT, on the EFFECTIVE opacity, and asks checkVisibility too
  it('an ANCESTOR ABOVE the region at opacity 0 (or an effective opacity under 0.1, or visibility hidden, or checkVisibility false) silences a tile; the twin (the same chain at opacity 1) ticks', () => {
    const root = { parentElement: null };
    const outer = { parentElement: root };
    const regionEl = { getAttribute: () => 'pickTick', parentElement: outer };
    const tile = (extra: Record<string, unknown> = {}) => ({
      getAttribute: (n: string) => (n === 'class' ? SEL : null),
      closest: (sel: string) => (sel === '[hidden]' ? null : regionEl),
      getClientRects: () => ({ length: 1 }),
      tagName: 'BUTTON',
      parentElement: regionEl as never,
      ...extra,
    });
    const rec = (target: ReturnType<typeof tile>) => ({ type: 'attributes', attributeName: 'class', oldValue: T, target });
    type St = Map<unknown, { opacity: string; visibility: string }>;
    const ticks = (styles: St, target = tile()) =>
      cuesForSelection(selectionChangesFrom([rec(target)], (n) => styles.get(n) ?? { opacity: '1', visibility: 'visible' })).length;
    expect(ticks(new Map())).toBe(1); // the twin: every ancestor opaque
    expect(ticks(new Map([[outer, { opacity: '0', visibility: 'visible' }]]))).toBe(0); // the verifier's outer dim, ABOVE the region
    expect(ticks(new Map([[root, { opacity: '0', visibility: 'visible' }]]))).toBe(0); // at the document root
    expect(ticks(new Map([[outer, { opacity: '0.05', visibility: 'visible' }]]))).toBe(0); // nearly 0
    expect(ticks(new Map<unknown, { opacity: string; visibility: string }>([[outer, { opacity: '0.3', visibility: 'visible' }], [regionEl, { opacity: '0.3', visibility: 'visible' }]]))).toBe(0); // 0.09 effective
    expect(ticks(new Map([[outer, { opacity: '0.5', visibility: 'visible' }]]))).toBe(1); // a half-dim chain is still visible
    expect(ticks(new Map([[outer, { opacity: '1', visibility: 'hidden' }]]))).toBe(0);
    expect(ticks(new Map(), tile({ checkVisibility: () => false }))).toBe(0); // the browser says invisible
    expect(ticks(new Map(), tile({ checkVisibility: () => true }))).toBe(1);
    expect(MIN_VISIBLE_OPACITY).toBe(0.1);
  });

  it('source: the hook observes ONLY the data-sfx regions (never document.body / the whole document) and only the class attribute', () => {
    const src = readFileSync(join(SRC, 'audio', 'gameAudio.ts'), 'utf8').replace(/\/\/.*$/gm, '');
    const observes = [...src.matchAll(/\.observe\(\s*([\w.]+)\s*,\s*\{([^}]*)\}/g)];
    expect(observes.map((m) => m[1])).toEqual(['region']);
    expect(observes[0][2]).toMatch(/attributeFilter:\s*\[HIGHLIGHT_ATTR\]/);
    expect(src).toMatch(/document\.querySelectorAll\(`\[\$\{SFX_ATTR\}\]`\)/);
  });

  it('the observer records map to highlight changes ONLY through the class attribute: an aria-pressed flip (the round-4 trigger, decouplable from the highlight) plays nothing; a hidden ancestor or a box-less element plays nothing', () => {
    const regionEl = { getAttribute: () => 'pickTick' };
    const el = (cls: string, opts: { region?: string | null; hidden?: boolean; boxes?: number; tag?: string; parent?: unknown } = {}) => ({
      getAttribute: (n: string) => (n === 'class' ? cls : n === 'aria-pressed' ? 'true' : null),
      closest: (sel: string) => (sel === '[hidden]' ? (opts.hidden ? { getAttribute: () => '' } : null) : opts.region === null ? null : opts.region ? { getAttribute: () => opts.region as string } : regionEl),
      getClientRects: () => ({ length: opts.boxes ?? 1 }),
      tagName: opts.tag ?? 'BUTTON',
      parentElement: (opts.parent === undefined ? regionEl : opts.parent) as never,
    });
    const rec = (attributeName: string, oldValue: string | null, target: ReturnType<typeof el>) => ({ type: 'attributes', attributeName, oldValue, target });
    expect(cuesForSelection(selectionChangesFrom([rec('class', T, el(SEL))]))).toHaveLength(1);
    expect(cuesForSelection(selectionChangesFrom([rec('aria-pressed', 'false', el(T))]))).toHaveLength(0); // aria-pressed is not the trigger
    expect(cuesForSelection(selectionChangesFrom([rec('aria-pressed', 'false', el(SEL))]))).toHaveLength(0);
    expect(cuesForSelection(selectionChangesFrom([rec('class', T, el(SEL, { hidden: true }))]))).toHaveLength(0);
    expect(cuesForSelection(selectionChangesFrom([rec('class', T, el(SEL, { boxes: 0 }))]))).toHaveLength(0);
    expect(cuesForSelection(selectionChangesFrom([rec('class', T, el(SEL, { region: null }))]))).toHaveLength(0);
  });

  // WI-5b-R7 ruling 2 (verifier ghostConcat: an empty span inside the grid whose class gained "fr-select-" + "selected" ticked 7 times
  // against 5 live; second opinion MED A: a second tile under opacity:0): only a VISIBLE BUTTON rendered DIRECTLY in its region counts
  it('only a tile counts: a BUTTON directly in its region; a ghost SPAN (or any non-button) gaining the class, a button NESTED deeper, or a tile under opacity:0 / visibility:hidden (itself or an ancestor up to the region) plays nothing', () => {
    const regionEl = { getAttribute: () => 'pickTick' };
    const wrap = { parentElement: regionEl };
    const mk = (tag: string, parent: unknown, extra: Record<string, unknown> = {}) => ({
      getAttribute: (n: string) => (n === 'class' ? SEL : null),
      closest: (sel: string) => (sel === '[hidden]' ? null : regionEl),
      getClientRects: () => ({ length: 1 }),
      tagName: tag,
      parentElement: parent as never,
      ...extra,
    });
    const rec = (target: ReturnType<typeof mk>) => ({ type: 'attributes', attributeName: 'class', oldValue: T, target });
    const styles = new Map<unknown, { opacity: string; visibility: string }>();
    const styleOf = (n: unknown) => styles.get(n) ?? { opacity: '1', visibility: 'visible' };
    const tileBtn = mk('BUTTON', regionEl);
    expect(cuesForSelection(selectionChangesFrom([rec(tileBtn)], styleOf))).toHaveLength(1); // the twin: a real tile
    expect(cuesForSelection(selectionChangesFrom([rec(mk('SPAN', regionEl))], styleOf))).toHaveLength(0); // ghostConcat's span
    expect(cuesForSelection(selectionChangesFrom([rec(mk('BUTTON', wrap))], styleOf))).toHaveLength(0); // a button nested in a wrapper
    const hiddenTile = mk('BUTTON', regionEl);
    styles.set(hiddenTile, { opacity: '0', visibility: 'visible' });
    expect(cuesForSelection(selectionChangesFrom([rec(hiddenTile)], styleOf))).toHaveLength(0); // opacity:0 on the tile
    const fadedRegion = { getAttribute: () => 'pickTick' };
    styles.set(fadedRegion, { opacity: '0', visibility: 'visible' });
    const inFaded = { ...mk('BUTTON', fadedRegion), closest: (sel: string) => (sel === '[hidden]' ? null : fadedRegion) };
    expect(cuesForSelection(selectionChangesFrom([rec(inFaded)], styleOf))).toHaveLength(0); // opacity:0 on the region
    const invisible = mk('BUTTON', regionEl);
    styles.set(invisible, { opacity: '1', visibility: 'hidden' });
    expect(cuesForSelection(selectionChangesFrom([rec(invisible)], styleOf))).toHaveLength(0); // visibility:hidden
  });
});

// =================================================================================================
// WI-8: (h) the director's scene functions; (d) the closed AudioDirectorArgs; (b) the director glue's import closure.
// =================================================================================================
const DIRECTOR_FILE = path.join(AUDIO_DIR, 'director.ts');
const DIRECTOR_GLUE = path.join(SRC, 'ui', 'useAudioDirector.ts');

/** The parameter list (as written) of every top-level function declaration named in `names`. */
function sceneParams(text: string, names: readonly string[]): Record<string, string[]> {
  const sf = ts.createSourceFile('director.ts', text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const out: Record<string, string[]> = {};
  for (const st of sf.statements) {
    if (ts.isFunctionDeclaration(st) && st.name && names.includes(st.name.text)) out[st.name.text] = st.parameters.map((p) => p.getText(sf).replace(/\s+/g, ' '));
  }
  return out;
}

/** Identifiers a scene function's BODY reads that are neither its parameters nor an allowed module const (property names excluded). */
function foreignReads(text: string, fn: string, allowed: readonly string[]): string[] {
  const sf = ts.createSourceFile('director.ts', text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const decl = sf.statements.find((st): st is ts.FunctionDeclaration => ts.isFunctionDeclaration(st) && st.name?.text === fn);
  if (!decl?.body) return [`${fn}: no body`];
  const own = new Set([...decl.parameters.map((p) => p.name.getText(sf)), ...allowed]);
  const out: string[] = [];
  const visit = (n: ts.Node): void => {
    if (ts.isIdentifier(n)) {
      const p = n.parent;
      const isPropName = (ts.isPropertyAccessExpression(p) && p.name === n) || (ts.isPropertyAssignment(p) && p.name === n);
      if (!isPropName && !own.has(n.text)) out.push(n.text);
    }
    ts.forEachChild(n, visit);
  };
  visit(decl.body);
  return out;
}

describe('rgc5 (h): musicSceneFor / ambienceFor see (phase, arenaId) and nothing else; sanctum is the same in every calling context', () => {
  const text = readFileSync(DIRECTOR_FILE, 'utf8');
  const WANT = ['phase: AudioPhase', 'arenaId: ArenaId'];

  it('arity 2, the parameter TYPES are exactly [phase, arenaId], and the AST parameter list is exactly (phase: AudioPhase, arenaId: ArenaId)', () => {
    expect(musicSceneFor.length).toBe(2);
    expect(ambienceFor.length).toBe(2);
    expectTypeOf<Parameters<typeof musicSceneFor>>().toEqualTypeOf<[ProviderPhase, ArenaId]>();
    expectTypeOf<Parameters<typeof ambienceFor>>().toEqualTypeOf<[ProviderPhase, ArenaId]>();
    expect(sceneParams(text, ['musicSceneFor', 'ambienceFor'])).toEqual({ musicSceneFor: WANT, ambienceFor: WANT });
  });

  it('positive controls: the AST check flags a third parameter, a DEFAULTED node (arity still 2) and a rest parameter', () => {
    const SIG = 'export function musicSceneFor(phase: AudioPhase, arenaId: ArenaId): MusicScene {';
    expect(text.split(SIG).length - 1).toBe(1);
    const mut = (sig: string): string[] => sceneParams(text.replace(SIG, sig), ['musicSceneFor']).musicSceneFor;
    expect(mut('export function musicSceneFor(phase: AudioPhase, arenaId: ArenaId, mode: string): MusicScene {')).not.toEqual(WANT);
    expect(mut('export function musicSceneFor(phase: AudioPhase, arenaId: ArenaId, node = 0): MusicScene {')).not.toEqual(WANT);
    expect(mut('export function musicSceneFor(phase: AudioPhase, arenaId: ArenaId, ...ctx: unknown[]): MusicScene {')).not.toEqual(WANT);
    // a defaulted parameter really does keep .length at 2, which is why the AST check exists
    const defaulted = (a: string, b: string, node = 0): string => `${a}${b}${node}`;
    expect(defaulted.length).toBe(2);
  });

  it('purity: the bodies read only their parameters and the two frozen phase lists; director.ts has no module-level let / var', () => {
    const allowed = ['MENU_PHASES', 'MATCH_PHASES'];
    expect(foreignReads(text, 'musicSceneFor', allowed)).toEqual([]);
    expect(foreignReads(text, 'ambienceFor', allowed)).toEqual([]);
    expect(text).not.toMatch(/^\s*(?:export\s+)?(?:let|var)\s/m);
    // positive control: a body that reads a module-level variable is flagged
    const leaky = text.replace("if (phase === 'campaignMap') return 'map';", "if (phase === 'campaignMap' || nodeHint > 9) return 'map';");
    expect(foreignReads(leaky, 'musicSceneFor', allowed)).toEqual(['nodeHint']);
  });

  it('sanctum: every match phase gives arena:sanctum (music and ambience), identically after any other calls, in any order, with any global state', () => {
    const baseline = MATCH_PHASES.map((p) => [musicSceneFor(p, 'sanctum'), ambienceFor(p, 'sanctum')]);
    expect(new Set(baseline.flat())).toEqual(new Set(['arena:sanctum']));
    const g = globalThis as Record<string, unknown>;
    const saved = { mode: g.mode, nodeId: g.nodeId, multiplier: g.multiplier };
    let seed = 99;
    const rnd = (): number => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    try {
      for (let k = 0; k < 200; k += 1) {
        // a different "calling context" each time: a quick duel or the final node, any arena first, any phase order
        g.mode = k % 2 ? 'campaign' : 'cpu';
        g.nodeId = k % 10;
        g.multiplier = k % 2 ? 4 : 1.92;
        musicSceneFor(MATCH_PHASES[Math.floor(rnd() * MATCH_PHASES.length)], ['docks', 'torii', 'moat'][k % 3]);
        ambienceFor('campaignMap', 'sanctum');
        const again = MATCH_PHASES.map((p) => [musicSceneFor(p, 'sanctum'), ambienceFor(p, 'sanctum')]);
        expect(again).toEqual(baseline);
      }
    } finally {
      Object.assign(g, saved);
    }
  });

  it('the runtime request carries no field that could tell a quick duel from the final node (closed key set)', () => {
    expectTypeOf<keyof DirectorRequest>().toEqualTypeOf<'phase' | 'arenaId' | 'p1Id' | 'p2Id' | 'selectableIds'>();
    expect(true).toBe(true);
  });
});

/** The B shape of AudioDirectorArgs, written out as the frozen reference. */
interface ClosedAudioDirectorArgs {
  phase: ProviderPhase;
  arenaId: string;
  p1Id: keyof typeof FIGHTER_REGISTRY;
  p2Id: keyof typeof FIGHTER_REGISTRY | null;
  selectableIds: readonly (keyof typeof FIGHTER_REGISTRY)[];
}

describe('rgc5 (d), WI-8: AudioDirectorArgs is exact, closed and value-free', () => {
  it('equals the frozen shape both ways and carries no bigint; a mode or a stake field breaks it', () => {
    expectTypeOf<AudioDirectorArgs>().toEqualTypeOf<ClosedAudioDirectorArgs>();
    expectTypeOf<ClosedAudioDirectorArgs>().toEqualTypeOf<AudioDirectorArgs>();
    expectTypeOf<HasBigint<AudioDirectorArgs>>().toEqualTypeOf<false>();
    // @ts-expect-error a mode field breaks the closed args
    expectTypeOf<AudioDirectorArgs & { mode: ProviderMode }>().toEqualTypeOf<ClosedAudioDirectorArgs>();
    // @ts-expect-error a stake field breaks the closed args
    expectTypeOf<AudioDirectorArgs & { stake: bigint }>().toEqualTypeOf<ClosedAudioDirectorArgs>();
    expect(true).toBe(true);
  });
});

describe('rgc5 (b), WI-8: the director glue reaches no money, campaign, outcome-RNG or provider module', () => {
  it('the closure of useAudioDirector.ts (with director.ts and bedDirector.ts in it) has no forbidden edge', () => {
    const closure = importClosure([DIRECTOR_GLUE]);
    const rel = [...closure].map((f) => path.relative(SRC, f).split(path.sep).join('/'));
    expect(rel).toEqual(expect.arrayContaining(['ui/useAudioDirector.ts', 'audio/director.ts', 'audio/bedDirector.ts', 'audio/loops.ts']));
    expect(forbiddenIn(closure)).toEqual([]);
  });
});

// ---- rgc5 (h3) WI-8-R2: BEHAVIOURAL. (h) pins the two pure scene functions and (b) the import graph; neither can see a read that the
// runtime makes on its own (a storage key, a global). Here the page is POISONED - localStorage / sessionStorage answer every key with a
// "campaign done / flag set" value, indexedDB, document.cookie and the globals beaten / campaign / stake / balance / mode all exist - and
// every read of them is recorded. Over EVERY phase x arena the bed director must target exactly musicSceneFor / ambienceFor and ask for
// exactly their loops, and the Web Audio backend's startLoop must play exactly the requested loop; and NONE of the poison may be read.
const H3_PHASES: readonly AudioPhase[] = ['title', 'mode', 'campaignMap', 'charSelect', 'stake', 'vsIntro', 'roundIntro', 'fightBanner', 'picking', 'reveal', 'resolve', 'roundEnd', 'matchEnd'];
const H3_GLOBALS = ['beaten', 'campaign', 'stake', 'balance', 'mode'] as const;

function poisonPage(): { reads: string[]; restore: () => void } {
  const reads: string[] = [];
  const g = globalThis as unknown as Record<string, unknown>;
  const saved = new Map<string, PropertyDescriptor | undefined>();
  const storage = (name: string): unknown =>
    new Proxy({} as Record<string, unknown>, {
      get(_t, k) {
        reads.push(`${name}.${String(k)}`);
        if (k === 'getItem') return (key: string) => (reads.push(`${name}.getItem(${key})`), /campaign|requiem/i.test(key) ? JSON.stringify({ v: 2, beaten: Array(10).fill(true) }) : '1');
        if (k === 'length') return 1;
        return () => '1';
      },
    });
  const define = (k: string, value: () => unknown): void => {
    saved.set(k, Object.getOwnPropertyDescriptor(g, k));
    Object.defineProperty(g, k, {
      configurable: true,
      get() {
        reads.push(k);
        return value();
      },
    });
  };
  define('localStorage', () => storage('localStorage'));
  define('sessionStorage', () => storage('sessionStorage'));
  define('indexedDB', () => storage('indexedDB'));
  define('document', () => storage('document'));
  for (const k of H3_GLOBALS) define(k, () => (k === 'beaten' ? Array(10).fill(true) : k === 'mode' ? 'campaign' : 1e12));
  return {
    reads,
    restore: () => {
      for (const [k, d] of saved) {
        if (d) Object.defineProperty(g, k, d);
        else delete g[k];
      }
    },
  };
}

describe('rgc5 (h3) behavioural (WI-8-R2): with storage and globals poisoned, the beds follow (phase, arenaId) alone and read none of it', () => {
  it('positive control: the poison is live - a read of localStorage / a global through it IS recorded (else a clean run proves nothing)', () => {
    const p = poisonPage();
    try {
      const g = globalThis as unknown as { localStorage: Storage; beaten: unknown };
      expect(g.localStorage.getItem('frozen-requiem.campaign.v1')).toContain('beaten');
      expect(g.beaten).toEqual(Array(10).fill(true));
    } finally {
      p.restore();
    }
    expect(p.reads).toEqual(expect.arrayContaining(['localStorage', 'localStorage.getItem(frozen-requiem.campaign.v1)', 'beaten']));
    expect((globalThis as unknown as { beaten?: unknown }).beaten).toBeUndefined(); // restored
  });

  it('the BedDirector targets exactly musicSceneFor / ambienceFor and asks the backend for exactly their loops, over every phase x arena', () => {
    const arenas = ARENAS.map((a) => a.id as ArenaId);
    expect(arenas).toHaveLength(10);
    const st = { now: 10 };
    const asked: Array<{ bus: BedBus; url: string }> = [];
    const be: BedBackend = {
      bedsRunning: () => true,
      bedCtxNow: () => st.now,
      hasLoop: () => true,
      loadLoop: () => undefined,
      startLoop: (bus, url, _ref, at) => {
        asked.push({ bus, url });
        return { startCtx: at, fadeOut: () => undefined, stop: () => undefined };
      },
      setOnBedsReady: () => undefined,
      retainLoops: () => undefined,
    };
    const d = new BedDirector(be, true);
    const p = poisonPage();
    const bad: string[] = [];
    try {
      for (const arenaId of arenas) {
        for (const phase of H3_PHASES) {
          st.now += 5; // past every bar wait and fade: each request is judged on its own
          d.update({ phase, arenaId, p1Id: 'gargoyle-spear', p2Id: 'sora-yari', selectableIds: ['gargoyle-spear'] });
          const s = d.debugState();
          const wantM = musicSceneFor(phase, arenaId);
          const wantA = ambienceFor(phase, arenaId);
          if (s?.target?.music !== wantM || s?.target?.ambience !== wantA) bad.push(`${phase}/${arenaId}: target ${JSON.stringify(s?.target)}`);
          // a scene with a loop plays it; a scene with none (arena:moat: ambience only) plays no music at all
          const wantLoop = musicLoopFor(wantM);
          if (wantLoop ? s?.music?.scene !== wantM || s?.music?.url !== wantLoop.url : s?.music !== null) bad.push(`${phase}/${arenaId}: music ${s?.music?.scene}`);
          if ((s?.ambience?.bed ?? null) !== wantA) bad.push(`${phase}/${arenaId}: ambience ${s?.ambience?.bed}`);
          const lastM = asked.filter((x) => x.bus === 'music').pop();
          if (wantLoop && lastM?.url !== wantLoop.url) bad.push(`${phase}/${arenaId}: last music start ${lastM?.url}`);
        }
      }
    } finally {
      p.restore();
    }
    expect(bad).toEqual([]);
    expect(d.debugState()?.errors).toBe(0);
    expect(p.reads).toEqual([]);
  });

  it('the Web Audio backend: startLoop plays exactly the requested loop (its own decoded buffer), for every music and ambience loop', async () => {
    const all: LoopRef[] = [...Object.values(MUSIC_LOOPS), ...Object.values(AMBIENCE_LOOPS)];
    const tagOf = new Map(all.map((l, i) => [l.url, i + 1]));
    const sources: Array<Record<string, unknown>> = [];
    const listeners: Array<(ev: { isTrusted?: boolean }) => void> = [];
    const param = () => ({ value: 0, setValueAtTime: () => undefined, linearRampToValueAtTime: () => undefined, exponentialRampToValueAtTime: () => undefined, cancelScheduledValues: () => undefined, setTargetAtTime: () => undefined });
    const node = (): Record<string, unknown> => ({
      connect: () => undefined, disconnect: () => undefined, start: () => undefined, stop: () => undefined, buffer: null,
      gain: param(), frequency: param(), Q: param(), pan: param(), playbackRate: param(), detune: param(), threshold: param(), ratio: param(), knee: param(), attack: param(), release: param(),
      fftSize: 2048, getFloatTimeDomainData: () => undefined,
    });
    class Ctx {
      state = 'suspended';
      currentTime = 0;
      sampleRate = 48000;
      outputLatency = 0.01;
      baseLatency = 0.005;
      onstatechange: (() => void) | null = null;
      destination = node();
      resume(): Promise<void> {
        this.state = 'running';
        this.onstatechange?.();
        return Promise.resolve();
      }
      suspend(): Promise<void> {
        return Promise.resolve();
      }
      getOutputTimestamp() {
        return { contextTime: this.currentTime, performanceTime: 0 };
      }
      createGain = node;
      createDynamicsCompressor = node;
      createAnalyser = node;
      createOscillator = node;
      createBiquadFilter = node;
      createStereoPanner = node;
      createBufferSource = () => {
        const n = node();
        sources.push(n);
        return n;
      };
      createBuffer = (_c: number, n: number) => ({ getChannelData: () => new Float32Array(n), duration: n / 48000 });
      decodeAudioData = (b: ArrayBuffer) => Promise.resolve({ length: 1000, numberOfChannels: 2, sampleRate: 48000, duration: 1000 / 48000, tag: new Uint8Array(b)[0] });
    }
    const env: BackendEnv = {
      win: { addEventListener: (_t: string, fn: (ev: { isTrusted?: boolean }) => void) => void listeners.push(fn), removeEventListener: () => undefined } as unknown as BackendEnv['win'],
      doc: { visibilityState: 'visible', addEventListener: () => undefined } as unknown as BackendEnv['doc'],
      AudioContextCtor: Ctx as unknown as BackendEnv['AudioContextCtor'],
      nav: { userActivation: { isActive: true, hasBeenActive: true } } as unknown as BackendEnv['nav'],
      now: () => 0,
      storage: null,
      setInterval: () => 0 as unknown as ReturnType<typeof setInterval>,
      fetchBytes: (url: string) => Promise.resolve(new Uint8Array([tagOf.get(url) ?? 255, 0, 0, 0]).buffer),
    };
    const web = createWebAudioBackend({ debug: false, env });
    web.install();
    listeners.forEach((fn) => fn({ isTrusted: true })); // the trusted gesture builds the graph
    for (const l of all) web.loadLoop(l.url, l);
    for (let i = 0; i < 30; i += 1) await Promise.resolve();
    expect(all.every((l) => web.hasLoop(l.url))).toBe(true);
    const p = poisonPage();
    const bad: string[] = [];
    try {
      for (const l of all) {
        for (const bus of ['music', 'ambience'] as const) {
          const n0 = sources.length;
          const h = web.startLoop(bus, l.url, l, 1, 0.05);
          const got = (sources[n0]?.buffer as { tag?: number } | null)?.tag;
          if (!h || sources.length !== n0 + 1 || got !== tagOf.get(l.url)) bad.push(`${bus} ${l.url}: played tag ${got}, want ${tagOf.get(l.url)}`);
          h?.stop();
        }
      }
    } finally {
      p.restore();
    }
    expect(bad).toEqual([]);
    expect(p.reads).toEqual([]);
  });
});
