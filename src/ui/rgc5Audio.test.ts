// rgc5Audio (f) (AUDIO-SPEC r3 G1 + r3.1 E-L2 / N7), added early in WI-1 as its own file; later work items
// extend this file with cases (a)-(e), (g), (h).
//
// (f) AST count of <video> elements: parse every src/ui/**/*.tsx with the TypeScript compiler API and
// count JsxOpeningElement / JsxSelfClosingElement whose tag is `video`. Comments are excluded by
// construction and inline tags are included. The count is FROZEN at 5 (FightExperience.tsx at HEAD
// 5f5f302: lines 316/1187/1258/1513/1547); change it only in the commit that adds or removes one.
// Every element needs a `muted` attribute with no initializer or exactly `{true}`, and no <video> may
// carry a spread attribute (a spread could override `muted` at runtime).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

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
