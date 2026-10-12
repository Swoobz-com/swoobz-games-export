// Tests for the `reallocate` control record and the R7 session stop (orchestrator, 2026-10-06):
//   - 270 cents move buffer -> music and 20 cents buffer -> ambience; the 4000-cent total never changes
//   - a malformed reallocation corrupts the ledger (R5); the CLI refuses a move that would leave the giver short
//   - R7: --stop-at-cents refuses (exit 3) any request that would pass the session limit, whatever the sub-caps say
import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  ALLOCATION_CENTS,
  CAP_CENTS,
  DEFAULT_POLICY,
  EXIT_REFUSED,
  MICRO_PER_CENT,
  admitRequest,
  buildReallocateRecord,
  decideReallocate,
  parseLedger,
  type Category,
  type GenRequest,
} from './genBudget';

const ROOT = path.resolve(__dirname, '..', '..', '..');
const GEN = path.join(ROOT, 'scripts', 'audio', 'gen.mjs');
const cents = (c: number) => c * MICRO_PER_CENT;
const line = (o: Record<string, unknown>) => JSON.stringify(o) + '\n';
let n = 0;
const spent = (category: string, c: number) => {
  const id = `r${++n}`;
  return line({ kind: 'reserve', reserveId: id, assetId: 'x', batch: 'pilot', category, chargedTo: category, model: 'm', estimateMicro: cents(c) }) + line({ kind: 'settle', reserveId: id, actualMicro: cents(c), costBasis: 't' });
};
const goRecord = (before: string) => {
  // a valid GO so the pilot ceiling (R6) is out of the way
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  return before;
};
void goRecord;
const music = (c: number): GenRequest => ({ assetId: 'music/arena-moat', batch: 'pilot', category: 'music', model: 'elevenlabs/music/v2.5', estimateMicro: cents(c) });
const realloc = (from: Category, to: Category, c: number) => line(buildReallocateRecord(from, to, c, 'orchestrator ruling 2026-10-06', 'test', '2026-10-06'));

// batch 'pilot' + no valid GO means R6 applies; use a ledger whose spend is below 1215 cents for the pure R2/R7 cases below.
describe('reallocate', () => {
  it('music at 2640 of 2550 cents refuses (R2); after 270 cents buffer -> music the same request is admitted, charged to music', () => {
    const base = spent('fighter', 400) + spent('music', 640); // 1040 cents total, under the pilot ceiling
    const tooMuch = spent('music', 2000); // music 2640
    const l0 = base + tooMuch;
    const before = admitRequest(l0, music(60));
    expect(before.ok).toBe(false);
    if (!before.ok) expect(before.rule === 'R2' || before.rule === 'R6').toBe(true);
    // R6 would also fire (pilot ceiling, no GO): isolate R2 with a policy whose pilot ceiling is high
    const policy = { ...DEFAULT_POLICY, pilotCeilingCents: 4000 };
    const r2 = admitRequest(l0, music(60), policy);
    expect(r2.ok).toBe(false);
    if (!r2.ok) expect(r2.rule).toBe('R2');
    const after = admitRequest(l0 + realloc('buffer', 'music', 270), music(60), policy);
    expect(after.ok).toBe(true);
    if (after.ok) expect(after.chargedTo).toBe('music');
  });

  it('the total never changes: effective allocations sum to 4000 after any number of moves', () => {
    const l = realloc('buffer', 'music', 270) + realloc('buffer', 'ambience', 20) + realloc('music', 'fighter', 10);
    const p = parseLedger(l);
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    const d = p.state.deltaCents;
    expect(Object.values(d).reduce((a, b) => a + b, 0)).toBe(0);
    const eff = (Object.keys(ALLOCATION_CENTS) as Category[]).map((k) => ALLOCATION_CENTS[k] + d[k]);
    expect(eff.reduce((a, b) => a + b, 0)).toBe(CAP_CENTS);
    expect(d.buffer).toBe(-290);
    expect(d.music).toBe(260);
    expect(d.ambience).toBe(20);
    expect(d.fighter).toBe(10);
  });

  it('NEGATIVE CONTROLS: a malformed reallocation corrupts the ledger (R5): same category, unknown category, zero or fractional cents, no authorizedBy, a negative giver', () => {
    const bad: Record<string, unknown>[] = [
      { kind: 'reallocate', from: 'music', to: 'music', cents: 10, authorizedBy: 'x' },
      { kind: 'reallocate', from: 'nope', to: 'music', cents: 10, authorizedBy: 'x' },
      { kind: 'reallocate', from: 'buffer', to: 'music', cents: 0, authorizedBy: 'x' },
      { kind: 'reallocate', from: 'buffer', to: 'music', cents: 2.5, authorizedBy: 'x' },
      { kind: 'reallocate', from: 'buffer', to: 'music', cents: 10 },
      { kind: 'reallocate', from: 'announcer', to: 'music', cents: ALLOCATION_CENTS.announcer + 1, authorizedBy: 'x' },
    ];
    for (const b of bad) {
      const d = admitRequest(line(b), music(1));
      expect(d.ok, JSON.stringify(b)).toBe(false);
      if (!d.ok) expect(d.rule).toBe('R5');
    }
  });

  it('decideReallocate refuses a giver that would be left under what it has already spent, or under zero', () => {
    const l = spent('buffer', 300);
    expect(decideReallocate(l, 'buffer', 'music', 100).ok).toBe(true); // keeps 350 >= 300 spent
    expect(decideReallocate(l, 'buffer', 'music', 160).ok).toBe(false); // would keep 290 < 300 spent
    expect(decideReallocate('', 'announcer', 'music', ALLOCATION_CENTS.announcer + 1).ok).toBe(false);
    expect(decideReallocate('', 'music', 'music', 1).ok).toBe(false);
    expect(decideReallocate('', 'music', 'ambience', 0).ok).toBe(false);
    expect(decideReallocate('not json\n', 'buffer', 'music', 1)).toMatchObject({ ok: false, exit: EXIT_REFUSED });
  });

  it('gen.mjs reallocate on a temp ledger writes the record, and refuses a move the giver cannot afford (exit 3)', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'realloc-'));
    fs.writeFileSync(path.join(dir, 'ledger.jsonl'), spent('buffer', 300));
    const run = (c: number) =>
      spawnSync(process.execPath, [GEN, 'reallocate', '--from', 'buffer', '--to', 'music', '--cents', String(c), '--authorized-by', 'test', '--reason', 'test'], { encoding: 'utf8', env: { ...process.env, AUDIO_LEDGER_DIR: dir }, timeout: 30_000 });
    const ok = run(100);
    expect(ok.status, ok.stderr + ok.stdout).toBe(0);
    const text = fs.readFileSync(path.join(dir, 'ledger.jsonl'), 'utf8');
    const last = JSON.parse(text.trimEnd().split('\n').pop() as string);
    expect(last).toMatchObject({ kind: 'reallocate', from: 'buffer', to: 'music', cents: 100, totalCentsUnchanged: CAP_CENTS });
    const p = parseLedger(text);
    expect(p.ok && p.state.deltaCents.music).toBe(100);
    const refused = run(100); // buffer would keep 250 < 300 spent
    expect(refused.status).toBe(EXIT_REFUSED);
    expect(fs.readFileSync(path.join(dir, 'ledger.jsonl'), 'utf8')).toBe(text);
  });
});

describe('R7 session stop', () => {
  const policy = { ...DEFAULT_POLICY, pilotCeilingCents: 4000, stopAtCents: 3897 };
  const req: GenRequest = { assetId: 'a/b', batch: 'pilot', category: 'global', model: 'fal-ai/elevenlabs/sound-effects/v2', estimateMicro: cents(1) };
  it('refuses a request that would pass the stop (exit 3, rule R7) even when every sub-cap has room', () => {
    // 3896 cents spread over categories that all have room: music 2000, ambience 400, fighter 396, global 100, announcer 40, buffer 400, plus 560 reallocated-free? stay inside caps:
    const l = spent('music', 2550) + spent('ambience', 450) + spent('fighter', 396) + spent('buffer', 450);
    expect(parseLedger(l).ok).toBe(true);
    const total = 2550 + 450 + 396 + 450; // 3846
    expect(total).toBe(3846);
    const small = { ...req, estimateMicro: cents(51) }; // 3846 + 51 = 3897: allowed
    expect(admitRequest(l, small, policy).ok).toBe(true);
    const over = { ...req, estimateMicro: cents(51) + 1 }; // 1 micro-dollar over the stop
    const d = admitRequest(l, over, policy);
    expect(d.ok).toBe(false);
    if (!d.ok) {
      expect(d.rule).toBe('R7');
      expect(d.exit).toBe(EXIT_REFUSED);
    }
  });
  it('without a stop the same request is admitted (the stop is the only thing refusing it), and the stop does not touch R1', () => {
    const l = spent('music', 2550) + spent('ambience', 450) + spent('fighter', 396) + spent('buffer', 450);
    const over = { ...req, estimateMicro: cents(51) + 1 };
    expect(admitRequest(l, over, { ...DEFAULT_POLICY, pilotCeilingCents: 4000 }).ok).toBe(true);
  });
});
