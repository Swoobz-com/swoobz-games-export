// WI-5b-R6 ruling 2: the conductor may HOLD an exchange's sound and fx (a clip with no presented frame), but "the provider/match
// clock is never held (no stall, VS FRIEND unaffected)". These tests prove it STRUCTURALLY, on the shipped sources: the hold lives in a
// module the provider cannot reach, and the only code that owns a conductor (the FE exchange effect) never calls back into the
// controller or the transport. So a held (or expired) exchange cannot delay the shot clock, a phase timer, a pick, a settle or a
// VS FRIEND relay message: those run on the provider's own timers, which never see a conductor.
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel: string): string => readFileSync(path.join(SRC, rel), 'utf8');
const IMPORT_RE = /(?:^|\n)\s*(?:import|export)\s[^;]*?from\s+['"]([^'"]+)['"]/g;

function importsOf(rel: string): string[] {
  const out: string[] = [];
  for (const m of read(rel).matchAll(IMPORT_RE)) out.push(m[1]);
  return out;
}

/** Every src module reachable from `rel` through relative imports (bare packages are leaves). */
function closure(rel: string): Set<string> {
  const seen = new Set<string>();
  const stack = [rel];
  while (stack.length) {
    const cur = stack.pop() as string;
    if (seen.has(cur)) continue;
    seen.add(cur);
    for (const spec of importsOf(cur)) {
      if (!spec.startsWith('.')) continue;
      const base = path.posix.normalize(path.posix.join(path.posix.dirname(cur), spec));
      const hit = ['.ts', '.tsx', '/index.ts'].map((ext) => base + ext).find((f) => existsSync(path.join(SRC, f)));
      if (hit) stack.push(hit);
    }
  }
  return seen;
}

/** The body of the FE's exchange effect: the useEffect whose dependency list is [phase, lastOutcome, reduced]. */
function exchangeEffect(fe: string): string {
  const end = fe.indexOf('}, [phase, lastOutcome, reduced]);');
  expect(end).toBeGreaterThan(0);
  const start = fe.lastIndexOf('useEffect(() => {', end);
  expect(start).toBeGreaterThan(0);
  const body = fe.slice(start, end);
  expect(body).toContain('new ExchangeConductor(plan, conductorDeps)'); // positive control: this IS the conductor's owner
  return body;
}

describe('WI-5b-R6: a held exchange can never hold the provider / match clock (shot clock, phases, VS FRIEND)', () => {
  it('the conductor (where the hold lives) imports only the pure planner and its consts: no provider, transport, engine or UI', () => {
    expect(importsOf('fight/exchangeConductor.ts').sort()).toEqual(['./choreoConsts', './exchangePlan', './exchangePlan']);
  });

  it('the provider cannot reach the conductor, the exchange audio or the FE: its import graph has none of them', () => {
    const g = closure('provider/fightProvider.ts');
    expect(g.has('provider/fightProvider.ts')).toBe(true);
    expect(g.size).toBeGreaterThan(3); // positive control: the walk follows the provider's real imports (engine, transport, ...)
    for (const f of ['fight/exchangeConductor.ts', 'ui/useExchangeAudio.ts', 'ui/FightExperience.tsx']) expect(g.has(f), f).toBe(false);
    // the transport (VS FRIEND) is in that graph, and it too cannot reach the conductor
    expect([...g].some((f) => f.startsWith('transport/'))).toBe(true);
  });

  it('the shot clock and every phase window are the provider\'s own timers (SHOT_CLOCK_MS, RESOLVE_*), never a conductor value', () => {
    const fp = read('provider/fightProvider.ts');
    expect(fp).toMatch(/export const SHOT_CLOCK_MS = 5000;/);
    expect(fp).toMatch(/export const RESOLVE_KO_MS = 2400;/);
    for (const w of ['conductor', 'Conductor', 'heldMs', 'holdExpiry', 'heldExpired']) expect(fp.includes(w), w).toBe(false);
  });

  it('the FE exchange effect (the conductor\'s only owner) calls no controller action and touches no transport: it reads facts, it never drives the match', () => {
    const body = exchangeEffect(read('ui/FightExperience.tsx'));
    const calls = [...body.matchAll(/\bctl\.([A-Za-z_$][\w$]*)\s*\(/g)].map((m) => m[1]);
    expect(calls).toEqual([]);
    for (const w of ['transport', 'Transport', 'relay', 'send(']) expect(body.includes(w), w).toBe(false);
    // control: the same scan DOES see a controller action where the FE has one (the keyboard pick handler below the effect)
    expect(/\bctl\.pick\s*\(/.test(read('ui/FightExperience.tsx'))).toBe(true);
  });
});
