// Tests for the attested pilot-go (orchestrator, 2026-10-06): `gen.mjs pilot-go --verdict go --attest-run-log`.
//   (xix)  no PILOT GO line in the run log -> refused, exit 5, nothing written
//   (xx)   a PILOT GO line present -> the record is written (attested writer, run-log line sha256, ledgerSha256Before) and R3 accepts it
//   (xxi)  a forged attested record without the hashes -> a rest asset is still refused, exit 4
// The CLI runs against a TEMP ledger directory (AUDIO_LEDGER_DIR) so the real ledger is never touched.
// Like the TTY path, this guards against accidents and is NOT a security boundary (test xxii keeps that visible).
import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  EXIT_NO_TTY,
  EXIT_PILOT_GATE,
  PILOT_GO_ATTESTED_WRITER,
  admitRequest,
  decideAttestedPilotGo,
  findPilotGoLine,
  parseLedger,
  sha256Hex,
  type GenRequest,
} from './genBudget';

const ROOT = path.resolve(__dirname, '..', '..', '..');
const GEN = path.join(ROOT, 'scripts', 'audio', 'gen.mjs');
const LINE = '## PILOT GO (Tim, 2026-10-06): "go ga verder dit gaat goed"';
const line = (o: Record<string, unknown>) => JSON.stringify(o) + '\n';
const seedLedger =
  line({ kind: 'reserve', reserveId: 'r1', assetId: 'a', batch: 'pilot', category: 'fighter', chargedTo: 'fighter', model: 'm', estimateMicro: 2000 }) +
  line({ kind: 'settle', reserveId: 'r1', actualMicro: 2000, costBasis: 'test' });
const rest: GenRequest = { assetId: 'hollow-pale/strikeImpact', batch: 'rest', category: 'fighter', model: 'fal-ai/elevenlabs/sound-effects/v2', estimateMicro: 4000 };

function sandbox(runLog: string | null) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pilotgo-'));
  fs.writeFileSync(path.join(dir, 'ledger.jsonl'), seedLedger);
  const runLogPath = path.join(dir, 'AUDIO-RUN-LOG.md');
  if (runLog !== null) fs.writeFileSync(runLogPath, runLog);
  return { dir, runLogPath };
}
function runCli(dir: string, runLogPath: string, extra: string[] = []) {
  return spawnSync(process.execPath, [GEN, 'pilot-go', '--verdict', 'go', '--attest-run-log', '--run-log', runLogPath, ...extra], {
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
    env: { ...process.env, AUDIO_LEDGER_DIR: dir },
    timeout: 30_000,
  });
}

describe('attested pilot-go', () => {
  it('(xix) no PILOT GO line -> exit 5 and nothing is written (missing file, empty log, a near-miss line, a quote-less line)', () => {
    const cases: (string | null)[] = [null, '# run log\nnothing here\n', '## PILOT GO pending\n', '## PILOT GO (Tim, 2026-10-06): no quotes here\n', 'see ## PILOT GO (Tim, 2026-10-06): "inline, not a heading"\n', '### PILOT GO (Tim, 2026-10-06): "wrong level"\n', '## PILOT GO (Eve, 2026-10-06): "wrong person"\n'];
    for (const c of cases) {
      const sb = sandbox(c);
      const r = runCli(sb.dir, sb.runLogPath);
      expect(r.status, JSON.stringify(c)).toBe(EXIT_NO_TTY);
      expect(fs.readFileSync(path.join(sb.dir, 'ledger.jsonl'), 'utf8')).toBe(seedLedger);
      expect(decideAttestedPilotGo(c, seedLedger).ok).toBe(false);
    }
  });

  it('(xx) a PILOT GO line present -> written with the attested writer, the line sha256 and ledgerSha256Before; R3 then admits a rest asset', () => {
    const sb = sandbox(`# log\n\n${LINE}\n\nmore text\n`);
    const r = runCli(sb.dir, sb.runLogPath);
    expect(r.status, r.stderr + r.stdout).toBe(0);
    expect(r.stdout).toMatch(/NOT a security boundary/);
    const text = fs.readFileSync(path.join(sb.dir, 'ledger.jsonl'), 'utf8');
    const last = JSON.parse(text.trimEnd().split('\n').pop() as string);
    expect(last.kind).toBe('pilotGo');
    expect(last.verdict).toBe('go');
    expect(last.writtenBy).toBe(PILOT_GO_ATTESTED_WRITER);
    expect(last.runLogLineSha256).toBe(sha256Hex(LINE));
    expect(last.ledgerSha256Before).toBe(sha256Hex(seedLedger));
    expect(last.quote).toBe('go ga verder dit gaat goed');
    const st = parseLedger(text);
    expect(st.ok && st.state.validGo).toBe(true);
    expect(admitRequest(text, rest).ok).toBe(true); // R3 accepts it under the same hash rule
    // and before the GO the same request was refused
    expect(admitRequest(seedLedger, rest)).toMatchObject({ ok: false, exit: EXIT_PILOT_GATE });
  });

  it('(xxi) a forged attested record is still refused with exit 4: no hashes, a wrong ledger hash, a missing line hash, a wrong writer', () => {
    const good = decideAttestedPilotGo(LINE, seedLedger);
    expect(good.ok).toBe(true);
    if (!good.ok) return;
    const rec = good.record;
    const variants: Record<string, Record<string, unknown>> = {
      'no hashes at all': { kind: 'pilotGo', writtenBy: PILOT_GO_ATTESTED_WRITER, decidedBy: 'Tim', verdict: 'go', date: '2026-10-06' },
      'wrong ledger hash': { ...rec, ledgerSha256Before: 'ab'.repeat(32) },
      'missing run-log line hash': { ...rec, runLogLineSha256: undefined },
      'malformed run-log line hash': { ...rec, runLogLineSha256: 'xyz' },
      'unknown writer': { ...rec, writtenBy: 'gen.mjs pilot-go (attested by a human)' },
    };
    for (const [name, v] of Object.entries(variants)) {
      const d = admitRequest(seedLedger + line(v), rest);
      expect(d.ok, name).toBe(false);
      if (!d.ok) expect(d.exit, name).toBe(EXIT_PILOT_GATE);
    }
    // control: the untouched record IS accepted
    expect(admitRequest(seedLedger + line(rec), rest).ok).toBe(true);
  });

  it('(xxii) the limitation stays visible: a hand-built attested record with the right hashes is accepted, and the CLI says so', () => {
    const hand = { kind: 'pilotGo', writtenBy: PILOT_GO_ATTESTED_WRITER, decidedBy: 'Tim', verdict: 'go', date: 'x', ledgerSha256Before: sha256Hex(seedLedger), runLogLineSha256: sha256Hex('any text at all') };
    expect(admitRequest(seedLedger + line(hand), rest).ok).toBe(true);
    const src = fs.readFileSync(GEN, 'utf8');
    expect(src).toMatch(/NOT a security boundary/);
  });

  it('the attested path writes GO only (a NO-GO or a missing verdict is a usage error) and the TTY path still needs a TTY', () => {
    const sb = sandbox(LINE + '\n');
    const r = spawnSync(process.execPath, [GEN, 'pilot-go', '--verdict', 'no-go', '--attest-run-log', '--run-log', sb.runLogPath], { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', env: { ...process.env, AUDIO_LEDGER_DIR: sb.dir } });
    expect(r.status).toBe(1);
    expect(fs.readFileSync(path.join(sb.dir, 'ledger.jsonl'), 'utf8')).toBe(seedLedger);
    const plain = spawnSync(process.execPath, [GEN, 'pilot-go', '--verdict', 'go'], { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', env: { ...process.env, AUDIO_LEDGER_DIR: sb.dir } });
    expect(plain.status).toBe(EXIT_NO_TTY);
  });

  it('findPilotGoLine reads the real run log line (if present) and hashes it', () => {
    const real = path.join(ROOT, 'qa-boss', 'AUDIO-RUN-LOG.md');
    if (!fs.existsSync(real)) return;
    const f = findPilotGoLine(fs.readFileSync(real, 'utf8'));
    if (f) {
      expect(f.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(f.sha256).toBe(sha256Hex(f.line));
    }
  });
});
