// Boundary, replay and CLI-glue tests for the spend tooling (the independent verifier's MAJOR findings, 2026-10-06).
//
//   BOUNDARIES: every cap is pinned EXACTLY: a request that lands on the limit to the micro-dollar is ADMITTED, one micro-dollar more is
//   REFUSED, by the intended rule and not by another one (R1 on a ledger where another category is already overspent so R2 cannot mask
//   it; R2 on a ledger far from the total cap; R6; R7; the buffer / --from-buffer / minimax reserve paths).
//   R8 + REPLAY: a settle above its reserve blocks its category until reconciled; replayLedger reports a cured breach at its line.
//   CLI GLUE (spawnSync, AUDIO_LEDGER_DIR sandbox): a busy lock exits 6, leaves the ledger byte-identical and the lock in place;
//   --stop-at-cents reaches admitRequest (offline `check-admit`) and `reserve()` uses the runtime policy.
// No test here spends money or touches the real ledger.
import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  ALLOCATION_CENTS,
  DEFAULT_POLICY,
  EXIT_LOCK_BUSY,
  EXIT_REFUSED,
  MICRO_PER_CENT,
  MINIMAX_ASSET_ID,
  MINIMAX_MODEL,
  MINIMAX_WORST_CASE_MICRO,
  admitRequest,
  buildPilotGoRecord,
  buildReallocateRecord,
  buildReconcileRecord,
  buildSessionStopRecord,
  parseLedger,
  replayLedger,
  type Category,
  type GenRequest,
} from './genBudget';

const ROOT = path.resolve(__dirname, '..', '..', '..');
const GEN = path.join(ROOT, 'scripts', 'audio', 'gen.mjs');
const C = MICRO_PER_CENT;
const cents = (c: number) => c * C;
const line = (o: Record<string, unknown>) => JSON.stringify(o) + '\n';
let n = 0;
/** a settled reserve: `micro` uUSD charged to `category` (the settle equals its reserve) */
const spent = (category: Category, micro: number, over = 0): string => {
  const id = `b${++n}`;
  return line({ kind: 'reserve', reserveId: id, assetId: 'x', batch: 'pilot', category, chargedTo: category, model: 'm', estimateMicro: micro }) + line({ kind: 'settle', reserveId: id, actualMicro: micro + over, costBasis: 't' });
};
const withGo = (ledger: string) => ledger + line(buildPilotGoRecord('go', ledger, '2026-10-06'));
const req = (category: Category, micro: number, o: Partial<GenRequest> = {}): GenRequest => ({ assetId: 'a/b', batch: 'pilot', category, model: 'fal-ai/elevenlabs/sound-effects/v2', estimateMicro: micro, ...o });
const rule = (d: ReturnType<typeof admitRequest>) => (d.ok ? 'ADMIT' : d.rule);

describe('R1: the 5000-cent cap (Tim 2026-10-12, was 4000), exact to the micro-dollar, with another category already overspent so R2 cannot mask it', () => {
  // music 4550 c is 2000 c over its own 2550 sub-cap (a historical breach) + fighter 10 c: total 4560 c. ambience has 450 c of room.
  const ledger = withGo(spent('music', cents(4550)) + spent('fighter', cents(10)));
  it('lands exactly on the cap: +0 admitted', () => {
    expect(rule(admitRequest(ledger, req('ambience', cents(440))))).toBe('ADMIT');
  });
  it('one micro-dollar more: refused by R1 (exit 3), not by R2 (ambience would be at 440 c + 1 uUSD of 450)', () => {
    const d = admitRequest(ledger, req('ambience', cents(440) + 1));
    expect(d.ok).toBe(false);
    if (!d.ok) {
      expect(d.rule).toBe('R1');
      expect(d.exit).toBe(EXIT_REFUSED);
    }
  });
  it('counts OPEN reserves toward the cap too (an unsettled reserve of 10 c leaves 10 c less)', () => {
    const open = ledger + line({ kind: 'reserve', reserveId: 'open1', assetId: 'x', batch: 'pilot', category: 'ambience', chargedTo: 'ambience', model: 'm', estimateMicro: cents(10) });
    expect(rule(admitRequest(open, req('ambience', cents(430))))).toBe('ADMIT');
    const d = admitRequest(open, req('ambience', cents(430) + 1));
    expect(d.ok).toBe(false);
    if (!d.ok) expect(d.rule).toBe('R1');
  });
});

describe('R2: a sub-cap, exact to the micro-dollar', () => {
  const policy = { ...DEFAULT_POLICY, pilotCeilingCents: 4000 };
  it('ambience at 400 of 450 c: a 50 c request is admitted, 50 c + 1 uUSD is refused by R2 (exit 3)', () => {
    const l = spent('ambience', cents(400));
    expect(rule(admitRequest(l, req('ambience', cents(50)), policy))).toBe('ADMIT');
    const d = admitRequest(l, req('ambience', cents(50) + 1), policy);
    expect(d.ok).toBe(false);
    if (!d.ok) {
      expect(d.rule).toBe('R2');
      expect(d.exit).toBe(EXIT_REFUSED);
    }
  });
  it('the allocation table, one category at a time: every sub-cap admits its full size and refuses +1 uUSD', () => {
    for (const cat of Object.keys(ALLOCATION_CENTS) as Category[]) {
      const full = cents(ALLOCATION_CENTS[cat]);
      const r = (m: number) => req(cat, m, { model: 'fal-ai/elevenlabs/sound-effects/v2' });
      expect(rule(admitRequest('', r(full), policy)), `${cat} +0`).toBe('ADMIT');
      const d = admitRequest('', r(full + 1), policy);
      expect(d.ok, `${cat} +1`).toBe(false);
      if (!d.ok) expect(d.rule === 'R2' || d.rule === 'R1').toBe(true);
    }
  });
  it('--from-buffer charges the BUFFER: buffer at 400 of 450 c admits 50 c and refuses 50 c + 1 uUSD, whatever the request category has left', () => {
    const l = spent('buffer', cents(400));
    const a = admitRequest(l, req('music', cents(50), { fromBuffer: true }), policy);
    expect(a.ok).toBe(true);
    if (a.ok) expect(a.chargedTo).toBe('buffer');
    const d = admitRequest(l, req('music', cents(50) + 1, { fromBuffer: true }), policy);
    expect(d.ok).toBe(false);
    if (!d.ok) expect(d.rule).toBe('R2');
    // the same request WITHOUT the flag is charged to music (which is empty), so it is admitted: the flag is what moves the charge
    const b = admitRequest(l, req('music', cents(50) + 1), policy);
    expect(b.ok).toBe(true);
    if (b.ok) expect(b.chargedTo).toBe('music');
  });
  it('a category that is already OVER its cap refuses everything, even a 1 uUSD request (the breach is not forgiven)', () => {
    const l = spent('ambience', cents(450) + 1);
    const d = admitRequest(l, req('ambience', 1), policy);
    expect(d.ok).toBe(false);
    if (!d.ok) expect(d.rule).toBe('R2');
  });
  it('minimax reserves its 600000 uUSD worst case against the BUFFER, to the micro-dollar: buffer at 390 c admits it, 390 c + 1 uUSD refuses it', () => {
    const mm = req('music', cents(15), { assetId: MINIMAX_ASSET_ID, model: MINIMAX_MODEL });
    const ok = admitRequest(spent('buffer', cents(390)), mm, policy);
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.reserveMicro).toBe(MINIMAX_WORST_CASE_MICRO);
      expect(ok.chargedTo).toBe('buffer');
    }
    const d = admitRequest(spent('buffer', cents(390) + 1), mm, policy);
    expect(d.ok).toBe(false);
    if (!d.ok) expect(d.rule).toBe('R2');
  });
});

describe('R6 and R7 boundaries', () => {
  it('R6: with no GO, total + request == 1215 c is admitted and +1 uUSD is refused by R6', () => {
    const l = spent('music', cents(800)) + spent('fighter', cents(300)) + spent('ambience', cents(100)); // 1200 c
    expect(rule(admitRequest(l, req('global', cents(15))))).toBe('ADMIT');
    const d = admitRequest(l, req('global', cents(15) + 1));
    expect(d.ok).toBe(false);
    if (!d.ok) expect(d.rule).toBe('R6');
    // after a valid GO the same request is no longer R6's business
    expect(rule(admitRequest(withGo(l), req('global', cents(15) + 1)))).toBe('ADMIT');
  });
  it('R7 from the ledger CONTROL RECORD: exact stop admitted, +1 uUSD refused; a lower --stop wins, a higher one does not loosen it', () => {
    const l = withGo(spent('music', cents(2550)) + spent('ambience', cents(450)) + spent('fighter', cents(396)) + spent('buffer', cents(450))) + line(buildSessionStopRecord(3897, 'test', 'test', '2026-10-06')); // 3846 c
    expect(rule(admitRequest(l, req('global', cents(51))))).toBe('ADMIT');
    const d = admitRequest(l, req('global', cents(51) + 1));
    expect(d.ok).toBe(false);
    if (!d.ok) expect(d.rule).toBe('R7');
    expect(rule(admitRequest(l, req('global', cents(51)), { ...DEFAULT_POLICY, stopAtCents: 3850 }))).toBe('R7'); // the flag is LOWER: it wins
    expect(rule(admitRequest(l, req('global', cents(51) + 1), { ...DEFAULT_POLICY, stopAtCents: 4000 }))).toBe('R7'); // the flag is higher: the record still binds
    const st = parseLedger(l);
    expect(st.ok && st.state.sessionStopCents).toBe(3897);
  });
  it('a malformed sessionStop or reconcile record corrupts the ledger (R5)', () => {
    for (const bad of [{ kind: 'sessionStop', cents: 0, authorizedBy: 'x' }, { kind: 'sessionStop', cents: 3897 }, { kind: 'reconcile', category: 'nope', authorizedBy: 'x' }, { kind: 'reconcile', category: 'music' }]) {
      const d = admitRequest(line(bad), req('global', 1));
      expect(d.ok, JSON.stringify(bad)).toBe(false);
      if (!d.ok) expect(d.rule).toBe('R5');
    }
  });
});

describe('R8: a settle above its reserve blocks its category until a reconcile record', () => {
  const policy = { ...DEFAULT_POLICY, pilotCeilingCents: 4000 };
  const overrun = spent('music', cents(60), cents(60)); // reserve 60 c, settled at 120 c
  it('refuses the overrun category (exit 3, R8), leaves the other categories alone, and a reconcile record clears it', () => {
    const d = admitRequest(overrun, req('music', cents(1)), policy);
    expect(d.ok).toBe(false);
    if (!d.ok) {
      expect(d.rule).toBe('R8');
      expect(d.exit).toBe(EXIT_REFUSED);
    }
    expect(rule(admitRequest(overrun, req('fighter', cents(1)), policy))).toBe('ADMIT');
    const cleared = overrun + line(buildReconcileRecord('music', 'test', 'looked at it', '2026-10-06'));
    expect(rule(admitRequest(cleared, req('music', cents(1)), policy))).toBe('ADMIT');
    // a LATER overrun blocks again
    expect(rule(admitRequest(cleared + spent('music', cents(10), 1), req('music', cents(1)), policy))).toBe('R8');
  });
  it('a settle at or below its reserve never blocks (the boundary: +0 fine, +1 uUSD blocks)', () => {
    expect(rule(admitRequest(spent('music', cents(60), 0), req('music', cents(1)), policy))).toBe('ADMIT');
    expect(rule(admitRequest(spent('music', cents(60), 1), req('music', cents(1)), policy))).toBe('R8');
    const lower = line({ kind: 'reserve', reserveId: 'lo', assetId: 'x', batch: 'pilot', category: 'music', chargedTo: 'music', model: 'm', estimateMicro: cents(60) }) + line({ kind: 'settle', reserveId: 'lo', actualMicro: cents(30), costBasis: 't' });
    expect(rule(admitRequest(lower, req('music', cents(1)), policy))).toBe('ADMIT');
  });
});

describe('replayLedger: caps re-applied record by record', () => {
  it('a breach that a later reallocation cured is still REPORTED, at its line, with its peak and the line that cured it', () => {
    const l1 = spent('music', cents(2000));
    const l2 = line({ kind: 'reserve', reserveId: 'm1', assetId: 'x', batch: 'pilot', category: 'music', chargedTo: 'music', model: 'm', estimateMicro: cents(60) });
    const l3 = line({ kind: 'settle', reserveId: 'm1', actualMicro: cents(120), costBasis: 't' }); // music now 2000 + 120 = 2120... push it over
    const l4 = spent('music', cents(500)); // 2620 c > 2550
    const l5 = line(buildReallocateRecord('buffer', 'music', 270, 'test', 'cure', '2026-10-06'));
    const text = l1 + l2 + l3 + l4 + l5;
    // lines: l1 = 1,2 | l2 = 3 | l3 = 4 | l4 = 5 (reserve 500 c: music 2120 + 500 = 2620 > 2550), 6 | l5 = 7 (the reallocation)
    const r = replayLedger(text, { ...DEFAULT_POLICY, pilotCeilingCents: 4000 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.breaches).toHaveLength(1);
    const b = r.breaches[0];
    expect(b.rule).toBe('R2');
    expect(b.category).toBe('music');
    expect(b.line).toBe(5);
    expect(BigInt(b.overByMicro)).toBe(BigInt(cents(70)));
    expect(b.curedAtLine).toBe(text.trimEnd().split('\n').length); // the reallocate record is the last line
    expect(r.openBreaches).toHaveLength(0);
    expect(r.overruns).toHaveLength(1);
    expect(r.overruns[0]).toMatchObject({ category: 'music', reserveId: 'm1' });
    expect(r.unreconciled.music).toBe(1);
    expect(r.finalAllocationCents.music).toBe(2820);
  });
  it('a breach that was never cured is OPEN; R1, R6 (until the GO) and R7 (after its record) are all replayed', () => {
    const over = spent('music', cents(3000));
    const r = replayLedger(over);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.openBreaches.map((b) => b.rule)).toContain('R2');
    expect(r.openBreaches.map((b) => b.rule)).toContain('R6'); // 3000 c > the 1215 c ceiling and no GO
    const total = spent('music', cents(2550)) + spent('ambience', cents(450)) + spent('fighter', cents(400)) + spent('buffer', cents(450)) + spent('global', cents(700)) + spent('announcer', cents(450));
    const full = withGo(total) + spent('fighter', 1);
    const r1 = replayLedger(full);
    expect(r1.ok && r1.breaches.some((b) => b.rule === 'R1')).toBe(true);
    const stopped = withGo(spent('fighter', cents(300))) + line(buildSessionStopRecord(200, 'test', 'test', '2026-10-06'));
    const r7 = replayLedger(stopped);
    expect(r7.ok && r7.breaches.some((b) => b.rule === 'R7')).toBe(true);
  });
  it('the pilot total is FROZEN at the GO record, whatever is spent afterwards', () => {
    const before = spent('music', cents(800)) + spent('fighter', cents(300));
    const text = withGo(before) + spent('fighter', cents(50));
    const r = replayLedger(text);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(BigInt(r.totalAtGoMicro as string)).toBe(BigInt(cents(1100)));
    expect(r.goLine).toBe(before.split('\n').length); // the GO is the line after `before`'s lines
    expect(BigInt(r.finalTotalMicro)).toBe(BigInt(cents(1150)));
  });
  it('a clean ledger replays clean, and a corrupt one is refused', () => {
    const r = replayLedger(spent('fighter', cents(5)) + spent('global', cents(5)));
    expect(r.ok && r.breaches.length === 0 && r.overruns.length === 0).toBe(true);
    expect(replayLedger('not json\n').ok).toBe(false);
  });
});

describe('the REAL ledger replays the historical music breach (exit 8, not a silent pass)', () => {
  const real = path.join(ROOT, 'scripts', 'audio', 'ledger', 'ledger.jsonl');
  it.skipIf(!fs.existsSync(real))('costs.mjs exits 8 on the real ledger and says HISTORICAL BREACH for music', () => {
    const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'audio', 'costs.mjs')], { encoding: 'utf8', timeout: 60_000 });
    expect(r.status, r.stderr).toBe(8);
    expect(r.stdout).toMatch(/HISTORICAL BREACH\s+line \d+\s+R2 music/);
    expect(r.stdout).toMatch(/FROZEN at the GO record/);
    expect(r.stdout).toMatch(/NOT a clean ledger/);
  });
});

// ------------------------------------------------------------------------------------------------------------------------------
// CLI GLUE
// ------------------------------------------------------------------------------------------------------------------------------
function sandbox(ledger: string, lockPid: number | null) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spendglue-'));
  fs.writeFileSync(path.join(dir, 'ledger.jsonl'), ledger);
  const lock = path.join(dir, 'ledger.lock');
  const lockText = JSON.stringify({ pid: lockPid, ts: 'test' });
  if (lockPid !== null) fs.writeFileSync(lock, lockText);
  return { dir, lock, lockText };
}
const run = (dir: string, args: string[], extraEnv: Record<string, string> = {}) => spawnSync(process.execPath, [GEN, ...args], { encoding: 'utf8', env: { ...process.env, AUDIO_LEDGER_DIR: dir, ...extraEnv }, timeout: 30_000 });

describe('CLI glue: a busy lock', () => {
  const seed = spent('buffer', cents(10));
  const commands: Record<string, string[]> = {
    settle: ['settle', '--reserve', 'b1', '--micro', '1'],
    adjust: ['adjust', '--reserve', 'b1', '--delta-micro', '1', '--reason', 'test'],
    reallocate: ['reallocate', '--from', 'buffer', '--to', 'music', '--cents', '1', '--authorized-by', 'test', '--reason', 'test'],
    'session-stop': ['session-stop', '--cents', '3897', '--authorized-by', 'test', '--reason', 'test'],
    reconcile: ['reconcile', '--category', 'music', '--authorized-by', 'test', '--reason', 'test'],
    note: ['note', '--text', 'test'],
  };
  for (const [name, args] of Object.entries(commands)) {
    it(`${name}: exit 6 (not 3), the ledger is byte-identical, and the foreign lock is still in place`, () => {
      const sb = sandbox(seed, process.pid); // the lock holder (this test process) is alive
      const before = fs.readFileSync(path.join(sb.dir, 'ledger.jsonl'), 'utf8');
      const r = run(sb.dir, args);
      expect(r.status, r.stderr + r.stdout).toBe(EXIT_LOCK_BUSY);
      expect(r.status).not.toBe(EXIT_REFUSED);
      expect(fs.readFileSync(path.join(sb.dir, 'ledger.jsonl'), 'utf8')).toBe(before);
      expect(fs.existsSync(sb.lock)).toBe(true);
      expect(fs.readFileSync(sb.lock, 'utf8')).toBe(sb.lockText);
      expect(r.stderr).toMatch(/lock is busy/);
    });
  }
  it('control: the same command with NO lock succeeds and releases its own lock', () => {
    const sb = sandbox(seed, null);
    const r = run(sb.dir, commands.note);
    expect(r.status, r.stderr).toBe(0);
    expect(fs.existsSync(sb.lock)).toBe(false);
    expect(fs.readFileSync(path.join(sb.dir, 'ledger.jsonl'), 'utf8')).toContain('"kind":"note"');
  });
  it('a stale lock (dead PID) is only removed by `unlock`, never by another command', () => {
    const sb = sandbox(seed, 999999);
    const r = run(sb.dir, commands.note);
    expect(r.status).toBe(EXIT_LOCK_BUSY);
    expect(fs.existsSync(sb.lock)).toBe(true);
    const u = run(sb.dir, ['unlock']);
    expect(u.status, u.stderr).toBe(0);
    expect(fs.existsSync(sb.lock)).toBe(false);
  });
});

describe('CLI glue: --stop-at-cents reaches admitRequest', () => {
  const ledger = withGo(spent('fighter', cents(300))); // 300 c spent
  it('check-admit (offline): admitted without the flag, REFUSED R7 exit 3 with --stop-at-cents 100, admitted again at --stop-at-cents 400', () => {
    const sb = sandbox(ledger, null);
    const base = ['check-admit', '--category', 'global', '--estimate-micro', String(cents(10))];
    expect(run(sb.dir, base).status).toBe(0);
    const stopped = run(sb.dir, [...base, '--stop-at-cents', '100']);
    expect(stopped.status).toBe(EXIT_REFUSED);
    expect(stopped.stdout).toMatch(/REFUSED R7/);
    expect(run(sb.dir, [...base, '--stop-at-cents', '400']).status).toBe(0);
    expect(run(sb.dir, [...base, '--stop-at-cents', 'abc']).status).toBe(1);
    expect(fs.readFileSync(path.join(sb.dir, 'ledger.jsonl'), 'utf8')).toBe(ledger); // read-only
  });
  it('reserve() (the real admission path) applies runtime.policy: a refusal under the stop is LOGGED and no reserve is written; without it the reserve is written', () => {
    const sb = sandbox(ledger, null);
    const mod = pathToFileURL(path.join(ROOT, 'scripts', 'audio', 'lib', 'ledger.mjs')).href;
    const code = `
      const m = await import(${JSON.stringify(mod)});
      const budget = await import(${JSON.stringify(pathToFileURL(path.join(ROOT, 'src', 'audio', 'tooling', 'genBudget.ts')).href)});
      const request = { assetId: 'glue/test', batch: 'pilot', category: 'global', model: 'fal-ai/elevenlabs/sound-effects/v2', estimateMicro: ${cents(10)} };
      m.runtime.policy = { ...budget.DEFAULT_POLICY, stopAtCents: 100 };
      const refused = await m.reserve(request);
      m.runtime.policy = undefined;
      const admitted = await m.reserve(request);
      console.log(JSON.stringify({ refused: refused.ok === false ? refused.rule : 'ADMITTED', admitted: admitted.ok === true }));
    `;
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8', env: { ...process.env, AUDIO_LEDGER_DIR: sb.dir }, timeout: 30_000 });
    expect(r.status, r.stderr).toBe(0);
    expect(JSON.parse(r.stdout.trim().split('\n').pop() as string)).toEqual({ refused: 'R7', admitted: true });
    const text = fs.readFileSync(path.join(sb.dir, 'ledger.jsonl'), 'utf8');
    const kinds = text.trimEnd().split('\n').map((l) => JSON.parse(l).kind);
    expect(kinds.filter((k) => k === 'refusal')).toHaveLength(1);
    expect(kinds.filter((k) => k === 'reserve')).toHaveLength(2); // the seed's + exactly one new (the admitted one)
    expect(fs.existsSync(sb.lock)).toBe(false);
  });
});
