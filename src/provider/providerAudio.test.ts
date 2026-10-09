// providerAudio (AUDIO-SPEC r3 G1, WI-5): the provider plays NO impact-family sound any more (they moved to the
// presentation's exchange conductor, so nothing double-fires), and it still plays every phase-anchored sound A7
// keeps. Calls are found with the TypeScript AST, so a call hidden in a comment or a string is not a call and a call
// written oddly (optional chaining, a bracket, parentheses) still is.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const FP = fileURLToPath(new URL('./fightProvider.ts', import.meta.url));

/** The callee name of every call expression whose callee resolves (syntactically) to an identifier or member name. */
export function calledNames(source: string): string[] {
  const sf = ts.createSourceFile('x.ts', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const out: string[] = [];
  const nameOf = (e: ts.Expression): string | null => {
    let x: ts.Expression = e;
    while (ts.isParenthesizedExpression(x) || ts.isNonNullExpression(x) || ts.isAsExpression(x)) x = x.expression;
    if (ts.isIdentifier(x)) return x.text;
    if (ts.isPropertyAccessExpression(x)) return x.name.text;
    if (ts.isElementAccessExpression(x) && ts.isStringLiteralLike(x.argumentExpression)) return x.argumentExpression.text;
    return null;
  };
  const visit = (n: ts.Node): void => {
    if (ts.isCallExpression(n)) {
      const name = nameOf(n.expression);
      if (name) out.push(name);
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}

/** Every name imported from the audio facade. */
export function facadeImports(source: string): string[] {
  const sf = ts.createSourceFile('x.ts', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const out: string[] = [];
  for (const st of sf.statements) {
    if (!ts.isImportDeclaration(st) || !ts.isStringLiteral(st.moduleSpecifier) || !/audio\/fightAudio$/.test(st.moduleSpecifier.text)) continue;
    const b = st.importClause?.namedBindings;
    if (b && ts.isNamedImports(b)) for (const e of b.elements) out.push(e.name.text);
    if (b && ts.isNamespaceImport(b)) out.push(`* as ${b.name.text}`);
  }
  return out;
}

const IMPACT = /^(playHit\w*|playClash|playKo)$/;
/** Every call A7 keeps in the provider, with its HEAD count (playPayout: CPU + campaign; playFlawless: campaign + non-campaign; WI-6:
 *  playVictory and playDefeat once each at the campaign end and once each at the non-campaign end). */
const RETAINED: Readonly<Record<string, number>> = {
  playRoundBanner: 1,
  playFightBanner: 1,
  playLockIn: 1,
  playClockTick: 1,
  playStakeCommit: 1,
  playPayout: 2,
  playVictory: 2,
  playDefeat: 2,
  playFlawless: 2,
};

describe('providerAudio: impacts left the provider, the phase-anchored sounds stayed', () => {
  const src = readFileSync(FP, 'utf8');
  const calls = calledNames(src);

  it('fightProvider.ts calls no playHit*, playClash or playKo, and imports none of them', () => {
    expect(calls.filter((n) => IMPACT.test(n))).toEqual([]);
    expect(facadeImports(src).filter((n) => IMPACT.test(n) || n.startsWith('*'))).toEqual([]);
    expect(src).not.toMatch(/\boutcomeSound\b/);
  });

  it('it still calls every retained sound, as often as at HEAD (liveness: the scan really read the provider)', () => {
    const count = (n: string): number => calls.filter((x) => x === n).length;
    for (const [name, n] of Object.entries(RETAINED)) expect(count(name), name).toBe(n);
    expect(facadeImports(src).sort()).toEqual(Object.keys(RETAINED).sort());
  });

  it('positive controls: the scanner flags an impact call however it is written, and ignores comments and strings', () => {
    for (const fixture of [
      'playHitStrike();',
      'if (x) playKo();',
      'audio.playClash();',
      'audio?.playHitBlock();',
      "audio['playHitThrow']();",
      '(playKo)();',
    ]) {
      expect(calledNames(fixture).some((n) => IMPACT.test(n)), fixture).toBe(true);
    }
    expect(calledNames('// playHitStrike();\nconst s = "playKo()";')).toEqual([]);
    expect(facadeImports("import { playKo, playVictory } from '../audio/fightAudio';")).toEqual(['playKo', 'playVictory']);
    // negative control: a retained call is not an impact
    expect(calledNames('playVictory();').some((n) => IMPACT.test(n))).toBe(false);
  });
});
