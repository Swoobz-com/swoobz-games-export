// Ledger file I/O: the ONE cumulative ledger (scripts/audio/ledger/ledger.jsonl), the exclusive lock (E-M4 / N5),
// reserve-then-settle. The decisions live in src/audio/tooling/genBudget.ts (pure, unit-tested); this file only reads,
// appends, fsyncs and locks.
import fs from 'node:fs';
import crypto from 'node:crypto';
import { LEDGER, LOCK, ensureDir, nowIso } from './common.mjs';
import path from 'node:path';
import {
  acquireLock,
  admitRequest,
  decideSettle,
  decideUnlock,
  parseLedger,
  EXIT_LOCK_BUSY,
} from '../../../src/audio/tooling/genBudget.ts';

/** Set by gen.mjs from flags (e.g. the R7 session stop). */
export const runtime = { policy: undefined };

export class ExitError extends Error {
  constructor(exit, message) {
    super(message);
    this.exit = exit;
  }
}

export function readLedgerText() {
  try {
    return fs.readFileSync(LEDGER, 'utf8');
  } catch (e) {
    if (e && e.code === 'ENOENT') return '';
    throw e;
  }
}

/** Append one or more records as whole lines and fsync before returning. */
export function appendRecords(recs) {
  ensureDir(path.dirname(LEDGER));
  const text = recs.map((r) => JSON.stringify(r) + '\n').join('');
  const fd = fs.openSync(LEDGER, 'a');
  try {
    fs.writeSync(fd, text);
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
}

export const realLockFs = {
  createExclusive(p, content) {
    ensureDir(path.dirname(p));
    try {
      const fd = fs.openSync(p, 'wx'); // O_EXCL
      try {
        fs.writeSync(fd, content);
        fs.fsyncSync(fd);
      } finally {
        fs.closeSync(fd);
      }
      return 'created';
    } catch (e) {
      if (e && e.code === 'EEXIST') return 'exists';
      throw e;
    }
  },
  read(p) {
    try {
      return fs.readFileSync(p, 'utf8');
    } catch {
      return null;
    }
  },
  remove(p) {
    try {
      fs.unlinkSync(p);
    } catch {
      /* already gone */
    }
  },
};

let chain = Promise.resolve();

/** Run fn holding the file lock. Busy lock => ExitError(6). In-process callers are serialised first so only a FOREIGN
 *  process can ever see the lock busy. */
export function withLock(fn, { retryMs = 0 } = {}) {
  const run = async () => {
    // retryMs > 0 is for NON-MONEY appends only (candidate and post records): wait up to that long for a foreign holder.
    // Reserve, settle, adjust and pilot-go never retry: a busy lock is exit 6 immediately (N5).
    const t0 = Date.now();
    let got = acquireLock(realLockFs, LOCK, { pid: process.pid, ts: nowIso() });
    while (!got.ok && Date.now() - t0 < retryMs) {
      await new Promise((r) => setTimeout(r, 75));
      got = acquireLock(realLockFs, LOCK, { pid: process.pid, ts: nowIso() });
    }
    if (!got.ok) throw new ExitError(got.exit ?? EXIT_LOCK_BUSY, got.reason);
    try {
      return await fn();
    } finally {
      realLockFs.remove(LOCK);
    }
  };
  const p = chain.then(run, run);
  chain = p.then(
    () => undefined,
    () => undefined,
  );
  return p;
}

const newId = (prefix) => `${prefix}-${crypto.randomBytes(5).toString('hex')}`;

/** Under the lock: admitRequest, then append the reserve (fsynced) before the lock is released. A refusal is logged too. */
export function reserve(request, meta = {}) {
  return withLock(() => {
    const text = readLedgerText();
    const d = admitRequest(text, request, runtime.policy);
    if (!d.ok) {
      appendRecords([{ kind: 'refusal', ts: nowIso(), rule: d.rule, exit: d.exit, assetId: request.assetId, batch: request.batch, category: request.category, model: request.model, estimateMicro: request.estimateMicro, reason: d.reason }]);
      return d;
    }
    const reserveId = newId('rsv');
    appendRecords([
      {
        kind: 'reserve',
        ts: nowIso(),
        reserveId,
        assetId: request.assetId,
        batch: request.batch,
        category: request.category,
        chargedTo: d.chargedTo,
        model: request.model,
        estimateMicro: d.reserveMicro,
        requestedEstimateMicro: request.estimateMicro,
        ...meta,
      },
    ]);
    return { ...d, reserveId };
  });
}

/** Under the lock: first settle wins; a second exits 3 (returned as a refusal object). */
export function settle(reserveId, actualMicro, extra = {}) {
  return withLock(() => {
    const text = readLedgerText();
    const d = decideSettle(text, reserveId, actualMicro);
    if (!d.ok) return d;
    appendRecords([{ kind: 'settle', ts: nowIso(), reserveId, actualMicro, ...extra }]);
    return { ok: true };
  });
}

/** Append non-money records under the lock. */
export function appendUnderLock(recs) {
  return withLock(() => appendRecords(recs), { retryMs: 20_000 });
}

export function unlock(isPidAlive) {
  const text = realLockFs.read(LOCK);
  const d = decideUnlock(text, isPidAlive);
  if (d.ok && text !== null) realLockFs.remove(LOCK);
  return d;
}

export const pidAlive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e && e.code === 'EPERM';
  }
};

export function loadState() {
  const p = parseLedger(readLedgerText());
  if (!p.ok) throw new ExitError(3, `ledger unreadable: ${p.reason}`);
  return p.state;
}
