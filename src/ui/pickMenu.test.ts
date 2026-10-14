// The pick menu: the parts that CAN be unit-tested (JSX has no unit coverage here; the render proof is
// scripts/ui/capture-pick-menu.mjs + scripts/qa-phase294.mjs). This file pins:
//   - the move -> rock/scissors/paper map against the ENGINE's triangle, so a re-pointed BEATS fails here, not on screen,
//   - the win / lose / clash relation for every one of the 9 pairs, and the tag words built from it,
//   - the aria-labels (they start with the move name, which the QA drivers match, and carry the RPS sign),
//   - the timing const (frozen, far under 3 Hz) and the RG-C5 STRUCTURE of the new sources,
//   - the commit semantics: the pick commits on the button's click only, and the preview is display-only.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { BEATS, MOVES, resolveExchange } from '../engine/fightEngine';
import type { Move } from '../engine/fightEngine';
import {
  PICK_CSS_VARS,
  PICK_LABEL,
  PICK_MAX_HZ,
  PICK_MS,
  PICK_ORDER,
  PICK_RPS,
  beatenBy,
  pickAria,
  pickRelation,
  relationTag,
} from './pickMenuConsts';

const here = (p: string): string => fileURLToPath(new URL(p, import.meta.url));
const strip = (src: string): string => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

describe('the move -> rock-paper-scissors map is the engine triangle', () => {
  it('lists exactly the engine moves, STRIKE first', () => {
    expect([...PICK_ORDER].sort()).toEqual([...MOVES].sort());
    expect(PICK_ORDER[0]).toBe('strike');
  });
  it('STRIKE = ROCK, THROW = SCISSORS, BLOCK = PAPER', () => {
    expect(PICK_RPS.strike).toEqual({ sign: 'rock', name: 'ROCK' });
    expect(PICK_RPS.throw).toEqual({ sign: 'scissors', name: 'SCISSORS' });
    expect(PICK_RPS.block).toEqual({ sign: 'paper', name: 'PAPER' });
  });
  it('rock beats scissors beats paper beats rock, in the same order as the engine BEATS', () => {
    const RPS_BEATS: Record<string, string> = { rock: 'scissors', scissors: 'paper', paper: 'rock' };
    for (const m of MOVES) expect(RPS_BEATS[PICK_RPS[m].sign]).toBe(PICK_RPS[BEATS[m]].sign);
  });
  it('the three signs are distinct', () => {
    expect(new Set(MOVES.map((m) => PICK_RPS[m].sign)).size).toBe(3);
  });
});

describe('the relation of every pair matches the engine', () => {
  for (const a of MOVES)
    for (const b of MOVES) {
      it(`${a} against ${b}`, () => {
        const rel = pickRelation(a, b);
        const outcome = resolveExchange(a, b);
        if (a === b) expect(rel).toBe('clash');
        else if (rel === 'win') expect(BEATS[a]).toBe(b);
        else expect(BEATS[b]).toBe(a);
        // the engine agrees about who wins the exchange (p1 = the previewed move)
        if (outcome.kind === 'clash') expect(rel).toBe('clash');
        else expect(outcome.winner).toBe(rel === 'win' ? 'p1' : 'p2');
      });
    }
  it('beatenBy is the inverse of BEATS', () => {
    for (const m of MOVES) expect(BEATS[beatenBy(m)]).toBe(m);
  });
});

describe('the relation tags read as a sentence about the disc they sit on', () => {
  it('hovering STRIKE: THROW loses to STRIKE (gold), BLOCK beats STRIKE (red), STRIKE is your pick', () => {
    expect(relationTag('strike', 'throw')).toEqual({ kind: 'win', verb: 'LOSES TO', subject: 'STRIKE' });
    expect(relationTag('strike', 'block')).toEqual({ kind: 'lose', verb: 'BEATS', subject: 'STRIKE' });
    expect(relationTag('strike', 'strike')).toEqual({ kind: 'clash', verb: 'YOUR PICK', subject: null });
  });
  it('every tag names the PREVIEWED move, never the disc it sits on and never a third move', () => {
    for (const p of MOVES)
      for (const o of MOVES) {
        const t = relationTag(p, o);
        if (p === o) expect(t.subject).toBeNull();
        else expect(t.subject).toBe(PICK_LABEL[p]);
      }
  });
  it('exactly one disc is beaten and one beats, whichever move is previewed', () => {
    for (const p of MOVES) {
      const kinds = MOVES.map((o) => relationTag(p, o).kind).sort();
      expect(kinds).toEqual(['clash', 'lose', 'win']);
    }
  });
});

describe('aria-labels', () => {
  it.each(MOVES as readonly Move[])('%s starts with the move name and carries the rps sign and both relations', (m) => {
    const label = pickAria(m);
    expect(label.startsWith(PICK_LABEL[m])).toBe(true); // the QA drivers match /^(STRIKE|THROW|BLOCK)/
    expect(label.toLowerCase()).toContain(PICK_RPS[m].name.toLowerCase());
    expect(label).toContain(`Beats ${PICK_LABEL[BEATS[m]]}`);
    expect(label).toContain(`Loses to ${PICK_LABEL[beatenBy(m)]}`);
    expect(label).toContain(`Key ${PICK_ORDER.indexOf(m) + 1}`);
  });
});

describe('PICK_MS: one frozen timing const (RG-C5)', () => {
  it('is frozen, positive, and every pulse is far under 3 Hz', () => {
    expect(Object.isFrozen(PICK_MS)).toBe(true);
    for (const v of Object.values(PICK_MS)) expect(v).toBeGreaterThan(0);
    // LOW_PULSE and WAIT_DOTS are looped; a full cycle is two LOW_PULSEs (alternate) or one WAIT_DOTS
    expect(1000 / (2 * PICK_MS.LOW_PULSE)).toBeLessThan(PICK_MAX_HZ);
    expect(1000 / PICK_MS.WAIT_DOTS).toBeLessThan(PICK_MAX_HZ);
    expect(PICK_MAX_HZ).toBeLessThanOrEqual(3);
  });
  it('every timing reaches CSS through PICK_CSS_VARS', () => {
    expect(Object.keys(PICK_CSS_VARS).length).toBe(Object.keys(PICK_MS).length);
    expect(Object.isFrozen(PICK_CSS_VARS)).toBe(true);
  });
});

describe('RG-C5 structure + house rules of the new pick-menu sources', () => {
  const files = ['pickMenuConsts.ts', 'pickMenu.tsx', 'pickGlyphs.tsx'];
  const VALUE_WORDS = /(stake|lamports|payout|streak|multBps|multiplier|balance|formatUsd|formatMult|campaignPayout)/i;
  it.each(files)('%s names no stake, streak, multiplier, balance or payout in code', (f) => {
    expect(strip(readFileSync(here(`./${f}`), 'utf8'))).not.toMatch(VALUE_WORDS);
  });
  it.each(files)('%s has no Math.random / Date.now driving anything', (f) => {
    expect(strip(readFileSync(here(`./${f}`), 'utf8'))).not.toMatch(/Math\.random|Date\.now/);
  });
  it.each(files)('%s imports nothing from src/audio, not even a type', (f) => {
    expect(readFileSync(here(`./${f}`), 'utf8')).not.toMatch(/from\s+['"][^'"]*audio/);
  });
  it.each(files)('%s holds no emoji or pictograph', (f) => {
    expect(readFileSync(here(`./${f}`), 'utf8')).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
  });
  it('the pick-menu CSS block holds no emoji or pictograph', () => {
    const css = readFileSync(here('./fight.css'), 'utf8');
    const block = css.slice(css.indexOf('/* ---------------- Pick controls'), css.indexOf('/* Finish them / match point'));
    expect(block.length).toBeGreaterThan(1000);
    expect(block).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
  });
  it('FightExperience no longer carries the emoji RPS glyphs', () => {
    // comments carry a few warning signs from older notes; only code and JSX text can render one
    const src = strip(readFileSync(here('./FightExperience.tsx'), 'utf8')).replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
    expect(src).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    expect(src).not.toContain('fr-pick-rps-glyph');
  });
  it('the menu animates only transform, opacity and clip-path', () => {
    const css = readFileSync(here('./fight.css'), 'utf8');
    const block = css.slice(css.indexOf('/* ---------------- Pick controls'), css.indexOf('/* Finish them / match point'));
    expect(block.length).toBeGreaterThan(1000);
    for (const m of block.matchAll(/transition:\s*([^;]+);/g)) {
      for (const part of m[1].split(',')) expect(part.trim().split(/\s+/)[0]).toMatch(/^(transform|opacity|clip-path|none)$/);
    }
    for (const m of block.matchAll(/@keyframes\s+([\w-]+)\s*\{([\s\S]*?)\n\}/g)) {
      expect(m[2].replace(/(transform|opacity|clip-path)\s*:/g, '')).not.toMatch(/\b(width|height|top|left|right|bottom|margin|padding|color|background|filter|box-shadow)\s*:/);
    }
  });
});

describe('commit semantics: the pick commits on click only; the preview is display-only', () => {
  const src = strip(readFileSync(here('./pickMenu.tsx'), 'utf8'));
  it('onPick is called from onClick and nowhere else', () => {
    expect(src.match(/onPick\(/g)?.length).toBe(1);
    expect(src).toMatch(/onClick=\{\(\) => onPick\(m\)\}/);
  });
  it('the pointer / focus handlers only touch the preview state', () => {
    for (const h of ['onPointerEnter', 'onPointerLeave', 'onPointerDown', 'onPointerUp', 'onPointerCancel', 'onFocus', 'onBlur']) {
      const at = src.indexOf(h);
      expect(at, h).toBeGreaterThan(-1);
    }
    expect(src).not.toMatch(/onPointerDown=\{[^}]*onPick/);
    expect(src).not.toMatch(/onPointerUp=\{[^}]*onPick/);
  });
  it('the buttons stay real buttons with the key hint, and the 1 / 2 / 3 shortcut is untouched in FightExperience', () => {
    expect(src).toMatch(/<button[\s\S]*type="button"/);
    const fx = readFileSync(here('./FightExperience.tsx'), 'utf8');
    expect(fx).toMatch(/\['1', '2', '3'\]\.indexOf\(e\.key\)/);
    expect(fx).toMatch(/<PickMenu[\s\S]*onPick=\{ctl\.pick\}/);
  });
});
