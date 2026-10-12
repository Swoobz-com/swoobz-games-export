// genBudget.test: AUDIO-SPEC r3.1 G1 tests (i)-(xviii) for the generation spend gate.
//
// Numbering. The spec names (i)-(vi) + the negative control (G1 genBudget.test row) and (xi)-(xvii) (errata E-M3, E-M4,
// E-L3); FREEZE N3 names (xviii). Letters (vii)-(x) are not given a text anywhere, so they are ASSIGNED here, in the
// order of the FREEZE items that have no test letter, and labelled as assigned:
//   (vii)  N4   a NO-GO keeps the R6 ceiling (R6 counts until a valid GO)
//   (viii) N5   lock busy is exit 6 (distinct from a refusal, exit 3); `unlock` refuses while the PID is alive and
//               removes a stale lock
//   (ix)   N5   the first settle for a reserveId wins, the second exits 3
//   (x)    E-L6 minimax reserves its worst case (600_000 uUSD) whatever estimate the caller passes
import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  ALLOCATION_CENTS,
  CAP_CENTS,
  DEFAULT_POLICY,
  EXIT_LOCK_BUSY,
  EXIT_NO_TTY,
  EXIT_PILOT_GATE,
  EXIT_REFUSED,
  MICRO_PER_CENT,
  MINIMAX_ASSET_ID,
  MINIMAX_MODEL,
  MINIMAX_WORST_CASE_MICRO,
  PILOT_CEILING_CENTS,
  PILOT_GO_WRITER,
  acquireLock,
  admitRequest,
  buildPilotGoRecord,
  decideSettle,
  decideUnlock,
  estimateByChars,
  estimateByMillis,
  parseLedger,
  pilotGoPhrase,
  pilotGoPreflight,
  sha256Hex,
  type GenRequest,
  type LockFs,
} from './genBudget';

const cents = (c: number) => c * MICRO_PER_CENT;
const line = (o: Record<string, unknown>) => JSON.stringify(o) + '\n';

let rid = 0;
/** reserve + settle (or an open reserve when actualMicro is undefined). */
function spent(category: string, micro: number, opts: { settle?: boolean; model?: string; chargedTo?: string; assetId?: string } = {}): string {
  const reserveId = `r${++rid}`;
  let t = line({ kind: 'reserve', reserveId, assetId: opts.assetId ?? 'x/y', batch: 'pilot', category, chargedTo: opts.chargedTo ?? category, model: opts.model ?? 'fal-ai/elevenlabs/sound-effects/v2', estimateMicro: micro });
  if (opts.settle !== false) t += line({ kind: 'settle', reserveId, requestId: `q${rid}`, actualMicro: micro });
  return t;
}

const req = (o: Partial<GenRequest> = {}): GenRequest => ({
  assetId: 'sora-yari/strikeImpact',
  batch: 'pilot',
  category: 'fighter',
  model: 'fal-ai/elevenlabs/sound-effects/v2',
  estimateMicro: 3000,
  ...o,
});

/** A policy with the pilot ceiling out of the way, for the rules that are about the $40 cap and sub-caps. */
const postPilot = (ledger: string): string => {
  const rec = buildPilotGoRecord('go', ledger, '2026-10-05');
  return ledger + line(rec);
};

describe('genBudget: spend rules R1-R6', () => {
  it('negative control: a fresh ledger + a pilot SFX request is admitted', () => {
    const d = admitRequest('', req());
    expect(d.ok).toBe(true);
    if (d.ok) {
      expect(d.chargedTo).toBe('fighter');
      expect(d.reserveMicro).toBe(3000);
    }
  });

  it('(i) R1: $49.90 spent (cap $50 since Tim 2026-10-12) + a $0.20 estimate refuses with exit 3', () => {
    const ledger = postPilot(spent('music', cents(2550)) + spent('ambience', cents(450)) + spent('fighter', cents(390)) + spent('buffer', cents(600)) + spent('global', cents(600)) + spent('announcer', cents(400)));
    const st = parseLedger(ledger);
    expect(st.ok && st.state.totalMicro).toBe(BigInt(cents(4990)));
    const d = admitRequest(ledger, req({ category: 'global', estimateMicro: cents(20) })); // 20 cents
    expect(d.ok).toBe(false);
    if (!d.ok) {
      expect(d.exit).toBe(EXIT_REFUSED);
      expect(d.rule).toBe('R1');
    }
    // and a request that fits under the cap is still admitted (control)
    expect(admitRequest(ledger, req({ category: 'global', estimateMicro: cents(5) })).ok).toBe(true);
  });

  it('(ii) R2: a category at its allocation refuses; the same request --from-buffer with buffer room is charged to buffer', () => {
    const ledger = postPilot(spent('ambience', cents(ALLOCATION_CENTS.ambience)));
    const r = req({ category: 'ambience', model: 'mirelo-ai/sfx1.6/text-to-audio', estimateMicro: cents(20) });
    const d = admitRequest(ledger, r);
    expect(d.ok).toBe(false);
    if (!d.ok) {
      expect(d.exit).toBe(EXIT_REFUSED);
      expect(d.rule).toBe('R2');
    }
    const b = admitRequest(ledger, { ...r, fromBuffer: true });
    expect(b.ok).toBe(true);
    if (b.ok) expect(b.chargedTo).toBe('buffer');
    // buffer with no room refuses even --from-buffer
    const full = postPilot(spent('ambience', cents(450)) + spent('buffer', cents(450)));
    const e = admitRequest(full, { ...r, fromBuffer: true });
    expect(e.ok).toBe(false);
    if (!e.ok) expect(e.rule).toBe('R2');
  });

  it('(iii) R3: a rest asset without pilotGo refuses with exit 4; no-go refuses; go admits', () => {
    const rest = req({ batch: 'rest', assetId: 'hollow-pale/strikeImpact' });
    const none = admitRequest('', rest);
    expect(none.ok).toBe(false);
    if (!none.ok) {
      expect(none.exit).toBe(EXIT_PILOT_GATE);
      expect(none.rule).toBe('R3');
    }
    const base = spent('fighter', cents(1));
    const noGo = base + line(buildPilotGoRecord('no-go', base, '2026-10-06'));
    const n = admitRequest(noGo, rest);
    expect(n.ok).toBe(false);
    if (!n.ok) expect(n.exit).toBe(EXIT_PILOT_GATE);
    const go = base + line(buildPilotGoRecord('go', base, '2026-10-06'));
    expect(admitRequest(go, rest).ok).toBe(true);
    // a pilot asset needs no go (control)
    expect(admitRequest('', req()).ok).toBe(true);
  });

  it('(iv) R4: a second minimax/music-3 request refuses; the first is charged to buffer', () => {
    const mm = req({ category: 'music', batch: 'pilot', assetId: MINIMAX_ASSET_ID, model: MINIMAX_MODEL, estimateMicro: cents(15) });
    const first = admitRequest('', mm);
    expect(first.ok).toBe(true);
    if (first.ok) expect(first.chargedTo).toBe('buffer');
    const ledger = spent('music', cents(15), { model: MINIMAX_MODEL, chargedTo: 'buffer', assetId: MINIMAX_ASSET_ID });
    const second = admitRequest(ledger, mm);
    expect(second.ok).toBe(false);
    if (!second.ok) {
      expect(second.exit).toBe(EXIT_REFUSED);
      expect(second.rule).toBe('R4');
    }
    // not for the docks asset, or a rest asset: refused even as the first
    expect(admitRequest('', { ...mm, assetId: 'music/arena-torii' }).ok).toBe(false);
  });

  it('(v) R5: a corrupt ledger refuses with exit 3 (invalid JSON, torn write, unknown settle, float amount)', () => {
    const cases = ['{"kind":"reserve"\n', 'not json\n', spent('fighter', 3000).slice(0, -1), line({ kind: 'settle', reserveId: 'nope', actualMicro: 1 }), line({ kind: 'reserve', reserveId: 'f', category: 'fighter', estimateMicro: 12.5 }), '\n'];
    for (const c of cases) {
      const d = admitRequest(c, req());
      expect(d.ok, JSON.stringify(c)).toBe(false);
      if (!d.ok) {
        expect(d.exit).toBe(EXIT_REFUSED);
        expect(d.rule).toBe('R5');
      }
    }
  });

  it('(vi) E-L7: allocations sum to exactly 5000 cents (Tim 2026-10-12: was 4000); 792 x 3000 uUSD fits; no stored amount is fractional', () => {
    const sum = Object.values(ALLOCATION_CENTS).reduce((a, b) => a + b, 0);
    expect(sum).toBe(5000);
    expect(sum).toBe(CAP_CENTS);
    expect(DEFAULT_POLICY.pilotCeilingCents).toBe(1215);
    expect(792 * 3000).toBe(2_376_000);
    expect(792 * 3000).toBeLessThanOrEqual(ALLOCATION_CENTS.fighter * MICRO_PER_CENT);
    for (const v of [...Object.values(ALLOCATION_CENTS), CAP_CENTS, PILOT_CEILING_CENTS, MICRO_PER_CENT]) expect(Number.isInteger(v)).toBe(true);
    // estimates round UP and stay integers
    expect(estimateByMillis(2000, 1500)).toBe(3000);
    expect(estimateByMillis(2000, 1)).toBe(2);
    expect(estimateByMillis(10_000, 75_000)).toBe(750_000);
    expect(estimateByChars(40_000, 5)).toBe(200);
    for (const n of [estimateByMillis(1999, 1501), estimateByChars(40_000, 7)]) expect(Number.isInteger(n)).toBe(true);
    // a fractional estimate is refused, never stored
    const d = admitRequest('', req({ estimateMicro: 2999.5 }));
    expect(d.ok).toBe(false);
    // every amount in the parsed state is a bigint built from safe integers
    const st = parseLedger(spent('fighter', 3000) + spent('global', 1234));
    expect(st.ok && st.state.totalMicro).toBe(4234n);
  });

  it('(vii) N4: a NO-GO keeps the R6 ceiling (R6 counts until a valid GO)', () => {
    const base = spent('fighter', cents(1200) - 0);
    const withNoGo = base + line(buildPilotGoRecord('no-go', base, '2026-10-06'));
    const d = admitRequest(withNoGo, req({ category: 'global', estimateMicro: cents(20) }));
    expect(d.ok).toBe(false);
    if (!d.ok) expect(d.rule).toBe('R6');
  });

  it('(viii) N5: lock busy is exit 6; unlock refuses a live PID and removes a stale one', () => {
    const files = new Map<string, string>();
    const fs: LockFs = {
      createExclusive: (p, c) => {
        if (files.has(p)) return 'exists';
        files.set(p, c);
        return 'created';
      },
      read: (p) => files.get(p) ?? null,
      remove: (p) => void files.delete(p),
    };
    const a = acquireLock(fs, 'ledger.lock', { pid: 4242, ts: '2026-10-05T00:00:00Z' });
    expect(a.ok).toBe(true);
    const b = acquireLock(fs, 'ledger.lock', { pid: 4243, ts: '2026-10-05T00:00:01Z' });
    expect(b.ok).toBe(false);
    if (!b.ok) {
      expect(b.exit).toBe(EXIT_LOCK_BUSY);
      expect(b.exit).not.toBe(EXIT_REFUSED);
    }
    const alive = decideUnlock(files.get('ledger.lock') ?? null, () => true);
    expect(alive.ok).toBe(false);
    if (!alive.ok) expect(alive.exit).toBe(EXIT_REFUSED);
    const dead = decideUnlock(files.get('ledger.lock') ?? null, () => false);
    expect(dead.ok).toBe(true);
    expect(decideUnlock(null, () => true).ok).toBe(true);
    expect(decideUnlock('garbage', () => true).ok).toBe(true); // no PID recorded: stale
  });

  it('(ix) N5: the first settle for a reserveId wins and a second exits 3', () => {
    const open = spent('fighter', 3000, { settle: false });
    expect(decideSettle(open, 'r' + rid, 2000).ok).toBe(true);
    const once = open + line({ kind: 'settle', reserveId: 'r' + rid, requestId: 'q', actualMicro: 2000 });
    const second = decideSettle(once, 'r' + rid, 1);
    expect(second.ok).toBe(false);
    if (!second.ok) expect(second.exit).toBe(EXIT_REFUSED);
    // even if a second settle record is hand-appended, the first value is the one that counts
    const twice = once + line({ kind: 'settle', reserveId: 'r' + rid, requestId: 'q2', actualMicro: 9 });
    const st = parseLedger(twice);
    expect(st.ok && st.state.totalMicro).toBe(2000n);
    expect(decideSettle(open, 'nope', 1).ok).toBe(false);
    expect(decideSettle(open, 'r' + rid, -1).ok).toBe(false);
  });

  it('(x) E-L6: minimax reserves its worst case (600_000 uUSD) whatever estimate is passed', () => {
    const mm = req({ category: 'music', assetId: MINIMAX_ASSET_ID, model: MINIMAX_MODEL, estimateMicro: cents(15) });
    const d = admitRequest('', mm);
    expect(d.ok).toBe(true);
    if (d.ok) expect(d.reserveMicro).toBe(MINIMAX_WORST_CASE_MICRO);
    // the open reserve is then what R6/R2 see: after reserving, only the settle releases the difference (xiv)
    const open = spent('music', MINIMAX_WORST_CASE_MICRO, { settle: false, model: MINIMAX_MODEL, chargedTo: 'buffer', assetId: MINIMAX_ASSET_ID });
    const st = parseLedger(open);
    expect(st.ok && st.state.byCategoryMicro.buffer).toBe(BigInt(MINIMAX_WORST_CASE_MICRO));
  });

  it('(xi) E-M3 R6: pilot spend 1200 cents + a 20 cent estimate refuses; after a valid GO it admits', () => {
    const base = spent('music', cents(1200));
    const d = admitRequest(base, req({ category: 'music', model: 'elevenlabs/music/v2.5', estimateMicro: cents(20) }));
    expect(d.ok).toBe(false);
    if (!d.ok) {
      expect(d.exit).toBe(EXIT_REFUSED);
      expect(d.rule).toBe('R6');
    }
    const go = base + line(buildPilotGoRecord('go', base, '2026-10-06'));
    expect(admitRequest(go, req({ category: 'music', model: 'elevenlabs/music/v2.5', estimateMicro: cents(20) })).ok).toBe(true);
    // exactly at the ceiling is allowed (<=)
    expect(admitRequest(spent('music', cents(1195)), req({ category: 'music', estimateMicro: cents(20) })).ok).toBe(true);
    expect(admitRequest(spent('music', cents(1196)), req({ category: 'music', estimateMicro: cents(20) })).ok).toBe(false);
  });

  it('(xii) E-M4: two reserves without a settle are both seen by the second admit', () => {
    const ledger = spent('music', cents(600), { settle: false }) + spent('music', cents(600), { settle: false });
    const st = parseLedger(ledger);
    expect(st.ok && st.state.openReserveMicro).toBe(BigInt(cents(1200)));
    const d = admitRequest(ledger, req({ category: 'music', estimateMicro: cents(20) }));
    expect(d.ok).toBe(false);
    if (!d.ok) expect(d.rule).toBe('R6');
  });

  it('(xiii) E-M4: a failed submit keeps the estimate charged (the reserve stays open)', () => {
    const ledger = spent('fighter', 3000, { settle: false });
    const st = parseLedger(ledger);
    expect(st.ok && st.state.totalMicro).toBe(3000n);
    expect(st.ok && st.state.byCategoryMicro.fighter).toBe(3000n);
  });

  it('(xiv) E-M4: a lower settle releases the difference', () => {
    const rid0 = 'rz';
    const open = line({ kind: 'reserve', reserveId: rid0, assetId: 'a', batch: 'pilot', category: 'ambience', model: 'm', estimateMicro: 200_000 });
    expect(parseLedger(open).ok && (parseLedger(open) as { state: { totalMicro: bigint } }).state.totalMicro).toBe(200_000n);
    const settled = open + line({ kind: 'settle', reserveId: rid0, requestId: 'q', actualMicro: 10_000 });
    const st = parseLedger(settled);
    expect(st.ok && st.state.totalMicro).toBe(10_000n);
    expect(st.ok && st.state.openReserveMicro).toBe(0n);
  });

  it('(xv) E-M4: an existing lock is refused (and the lock file content carries pid + ts)', () => {
    const files = new Map<string, string>([['ledger.lock', JSON.stringify({ pid: 1, ts: 't' })]]);
    const fs: LockFs = { createExclusive: (p, c) => (files.has(p) ? 'exists' : (files.set(p, c), 'created')), read: (p) => files.get(p) ?? null, remove: (p) => void files.delete(p) };
    const r = acquireLock(fs, 'ledger.lock', { pid: 2, ts: 't2' });
    expect(r.ok).toBe(false);
    const fresh = new Map<string, string>();
    const fs2: LockFs = { createExclusive: (p, c) => (fresh.has(p) ? 'exists' : (fresh.set(p, c), 'created')), read: (p) => fresh.get(p) ?? null, remove: () => {} };
    expect(acquireLock(fs2, 'l', { pid: 9, ts: 'now' }).ok).toBe(true);
    expect(JSON.parse(fresh.get('l') as string)).toEqual({ pid: 9, ts: 'now' });
  });

  it('(xvi) E-L3: a forged pilotGo with a wrong hash does not unlock a rest asset (exit 4)', () => {
    const base = spent('fighter', cents(1));
    const forged = base + line({ kind: 'pilotGo', writtenBy: PILOT_GO_WRITER, decidedBy: 'Tim', verdict: 'go', date: '2026-10-06', ledgerSha256Before: 'deadbeef'.repeat(8) });
    const d = admitRequest(forged, req({ batch: 'rest', assetId: 'hollow-pale/strikeImpact' }));
    expect(d.ok).toBe(false);
    if (!d.ok) expect(d.exit).toBe(EXIT_PILOT_GATE);
    // wrong writer with a right hash is also ignored
    const wrongWriter = base + line({ ...buildPilotGoRecord('go', base, 'd'), writtenBy: 'a human' });
    const w = admitRequest(wrongWriter, req({ batch: 'rest', assetId: 'hollow-pale/strikeImpact' }));
    expect(w.ok).toBe(false);
    if (!w.ok) expect(w.exit).toBe(EXIT_PILOT_GATE);
    // a record inserted AFTER which more bytes were appended invalidates nothing before it, but a hash taken over a
    // different prefix (the ledger changed under it) is refused
    const stale = line(buildPilotGoRecord('go', base, 'd')) + base; // hash of `base`, but placed before it
    expect(admitRequest(stale, req({ batch: 'rest', assetId: 'x/y' })).ok).toBe(false);
  });

  it('(xvii) E-L3: gen.mjs pilot-go without a TTY exits 5 and writes nothing', () => {
    expect(pilotGoPreflight(undefined)).toMatchObject({ ok: false, exit: EXIT_NO_TTY });
    expect(pilotGoPreflight(false)).toMatchObject({ ok: false, exit: EXIT_NO_TTY });
    expect(pilotGoPreflight(true).ok).toBe(true);
    const script = path.resolve(__dirname, '..', '..', '..', 'scripts', 'audio', 'gen.mjs');
    // sandboxed: AUDIO_LEDGER_DIR points at a temp directory, so this can never touch (or race) the real ledger
    const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), 'xvii-'));
    fs.writeFileSync(path.join(sandbox, 'ledger.jsonl'), '');
    const r = spawnSync(process.execPath, [script, 'pilot-go', '--verdict', 'go'], { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', timeout: 30_000, env: { ...process.env, AUDIO_LEDGER_DIR: sandbox } });
    expect(r.status).toBe(EXIT_NO_TTY);
    expect(r.stderr + r.stdout).toMatch(/not a TTY|interactive terminal/);
    expect(r.stderr + r.stdout).not.toMatch(/fal_[A-Za-z0-9]|Key [0-9a-f-]{20,}/);
    expect(fs.readFileSync(path.join(sandbox, 'ledger.jsonl'), 'utf8')).toBe(''); // nothing written
    expect(fs.existsSync(path.join(sandbox, 'ledger.lock'))).toBe(false);
  });

  it('(xviii) N3: a correctly hashed hand-appended pilotGo IS accepted: the guard is not a security boundary', () => {
    const base = spent('fighter', cents(1));
    const handMade = base + line({ kind: 'pilotGo', writtenBy: PILOT_GO_WRITER, decidedBy: 'Tim', verdict: 'go', date: 'x', ledgerSha256Before: sha256Hex(base) });
    expect(admitRequest(handMade, req({ batch: 'rest', assetId: 'x/y' })).ok).toBe(true);
    // the phrase the CLI demands is GO PILOT <first 8 hex of the ledger sha256>
    expect(pilotGoPhrase('go', base)).toBe(`GO PILOT ${sha256Hex(base).slice(0, 8)}`);
    expect(pilotGoPhrase('no-go', base)).toMatch(/^NO-GO PILOT [0-9a-f]{8}$/);
  });

  it('sha256Hex agrees with node:crypto (ASCII, multibyte, long, block-boundary)', () => {
    for (const s of ['', 'abc', 'x'.repeat(55), 'x'.repeat(56), 'x'.repeat(64), 'x'.repeat(1000), 'üñïçødé \u{1F3B5} 日本語', JSON.stringify({ a: 1 }) + '\n']) {
      expect(sha256Hex(s)).toBe(createHash('sha256').update(s, 'utf8').digest('hex'));
    }
  });
});
