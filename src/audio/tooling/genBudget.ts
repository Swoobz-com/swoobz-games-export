// THE GENERATION SPEND GATE (AUDIO-SPEC r3.1 F spend rules R1-R6, errata E-M3 / E-M4 / E-L3 / E-L6 / E-L7, FREEZE N3-N5).
//
// PURE: it takes the ledger TEXT (one JSON record per line) and a request, and returns admit or a refusal with the
// exit code the CLI must use. No fs, no process, no clock, no network. The CLI (scripts/audio/gen.mjs) reads the file,
// takes the lock, calls `admitRequest`, and appends what this module returns. The lock and the settle decision are
// also expressed here as pure decisions over an injected `LockFs`, so every one of them is unit-tested without disk.
// NOT imported by the app (rgc5 (b) asserts no app module imports src/audio/tooling/**). Self-contained (no imports),
// so node runs it directly by type stripping.
//
// MONEY: integer cents for caps and allocations (E-L7), integer micro-dollars (1 cent = 10_000 uUSD) for every request.
// All sums use BigInt; a non-integer or unsafe amount anywhere in the ledger is a CORRUPT ledger (R5). No float ever
// touches a cap. `costs.mjs` formats dollars for display only.
//
// EXIT CODES: 3 = refused by a spend rule (R1 / R2 / R4 / R5 / R6) or a second settle; 4 = R3 (a `rest` asset before a
// valid GO); 5 = pilot-go without a TTY; 6 = the ledger lock is busy (N5, distinct from a refusal).
//
// pilotGo IS NOT AUTHENTICATION (N3). It guards against accidental writes by an agent or a stray command. A
// determined local user can append a correctly hashed record by hand and `isValidPilotGo` WILL accept it (test xviii
// keeps that limitation visible). Spending beyond the pilot additionally needs Tim's explicit go in the conversation,
// recorded in qa-boss/AUDIO-RUN-LOG.md.

export const MICRO_PER_CENT = 10_000;
// Tim ruling 2026-10-12 (budget, quality bar; qa-boss/AUDIO-RUN-LOG.md): the total cap goes from 4000 to 5000 cents, the category caps move with it
// (global 100 -> 700, announcer 50 -> 450; the others unchanged) and the session stop moves 1000 cents up (a sessionStop record).
export const CAP_CENTS = 5000;
export const PILOT_CEILING_CENTS = 1215;
export const MINIMAX_MODEL = 'minimax/music-3';
/** E-L6: 300 s x $0.002/s. The reserve for a minimax request is this worst case until it settles. */
export const MINIMAX_WORST_CASE_MICRO = 600_000;
/** The ONE asset a minimax request may be for (R4): the pilot docks arrangement. */
export const MINIMAX_ASSET_ID = 'music/arena-docks';
export const PILOT_GO_WRITER = 'gen.mjs pilot-go';
/** The attested path (orchestrator, 2026-10-06): no TTY, but a `## PILOT GO (Tim, <date>): "<quote>"` line in qa-boss/AUDIO-RUN-LOG.md. */
export const PILOT_GO_ATTESTED_WRITER = 'gen.mjs pilot-go (attested)';

export const EXIT_REFUSED = 3;
export const EXIT_PILOT_GATE = 4;
export const EXIT_NO_TTY = 5;
export const EXIT_LOCK_BUSY = 6;

export const ALLOCATION_CENTS = {
  fighter: 400,
  global: 700,
  music: 2550,
  ambience: 450,
  announcer: 450,
  buffer: 450,
} as const;

export type Category = keyof typeof ALLOCATION_CENTS;
export const CATEGORIES = Object.keys(ALLOCATION_CENTS) as Category[];

export interface Policy {
  capCents: number;
  allocationCents: Readonly<Record<Category, number>>;
  pilotCeilingCents: number;
  /** R7, a SESSION stop (orchestrator, 2026-10-06): refuse (exit 3) when cumulative + reserve would pass this many cents. Not part of the
   *  spec's caps: it keeps a margin on the real fal balance. Unset = no session stop. */
  stopAtCents?: number;
}

export const DEFAULT_POLICY: Policy = {
  capCents: CAP_CENTS,
  allocationCents: ALLOCATION_CENTS,
  pilotCeilingCents: PILOT_CEILING_CENTS,
};

export interface GenRequest {
  assetId: string;
  batch: 'pilot' | 'rest';
  /** The category the asset belongs to. 'buffer' = a probe or other buffer-funded request. */
  category: Category;
  model: string;
  /** Integer micro-dollars, rounded up per request. */
  estimateMicro: number;
  /** Operator asked to charge the buffer instead of the category (the ambience reroll path). */
  fromBuffer?: boolean;
}

export interface Refusal {
  ok: false;
  exit: number;
  rule: string;
  reason: string;
}

export interface Admission {
  ok: true;
  /** The sub-cap this request is charged to. */
  chargedTo: Category;
  /** What is reserved (>= the estimate: minimax reserves its worst case, E-L6). */
  reserveMicro: number;
  /** Which rules were evaluated and their headroom, for the log line. */
  headroom: { capMicro: string; categoryMicro: string; pilotMicro: string | null };
}

export type Decision = Admission | Refusal;

const refuse = (exit: number, rule: string, reason: string): Refusal => ({ ok: false, exit, rule, reason });

// ---------------------------------------------------------------------------------------------------------------
// SHA-256 (pure, over the UTF-8 bytes of a string). Needed so the pilotGo hash chain (E-L3) can be checked with no
// import; verified against node:crypto in the test.
// ---------------------------------------------------------------------------------------------------------------
const K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01,
  0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc,
  0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08,
  0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

function utf8(s: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < s.length; i++) {
    let c = s.charCodeAt(i);
    if (c >= 0xd800 && c < 0xdc00 && i + 1 < s.length) {
      const d = s.charCodeAt(i + 1);
      if (d >= 0xdc00 && d < 0xe000) {
        c = 0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00);
        i++;
      }
    }
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return out;
}

export function sha256Hex(text: string): string {
  const bytes = utf8(text);
  const bitLen = bytes.length * 8;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  const hi = Math.floor(bitLen / 0x100000000);
  const lo = bitLen >>> 0;
  for (const w of [hi, lo]) bytes.push((w >>> 24) & 255, (w >>> 16) & 255, (w >>> 8) & 255, w & 255);
  const h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const w = new Array<number>(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  for (let off = 0; off < bytes.length; off += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = ((bytes[off + i * 4] << 24) | (bytes[off + i * 4 + 1] << 16) | (bytes[off + i * 4 + 2] << 8) | bytes[off + i * 4 + 3]) >>> 0;
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      hh = g;
      g = f;
      f = e;
      e = (d + t1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) >>> 0;
    }
    h[0] = (h[0] + a) >>> 0;
    h[1] = (h[1] + b) >>> 0;
    h[2] = (h[2] + c) >>> 0;
    h[3] = (h[3] + d) >>> 0;
    h[4] = (h[4] + e) >>> 0;
    h[5] = (h[5] + f) >>> 0;
    h[6] = (h[6] + g) >>> 0;
    h[7] = (h[7] + hh) >>> 0;
  }
  return h.map((x) => x.toString(16).padStart(8, '0')).join('');
}

// ---------------------------------------------------------------------------------------------------------------
// Ledger parsing (R5: anything unreadable or inconsistent refuses).
// ---------------------------------------------------------------------------------------------------------------
export interface LedgerState {
  /** All parsed records, in order. */
  records: Record<string, unknown>[];
  reserves: Map<string, { assetId: string; category: Category; chargedTo: Category; model: string; batch: string; estimateMicro: bigint }>;
  /** First settle wins. */
  settles: Map<string, bigint>;
  /** Sum of settled actual + unsettled reserve estimate, whole ledger. */
  totalMicro: bigint;
  byCategoryMicro: Record<Category, bigint>;
  openReserveMicro: bigint;
  /** Per category: settles that came in ABOVE their reserve since the last `reconcile` record. While > 0 the category refuses new admissions (R8). */
  overrunUnreconciled: Record<Category, number>;
  /** The last `sessionStop` control record (cents), or null. */
  sessionStopCents: number | null;
  /** Sum of the `reallocate` control records, in cents per category (positive = received, negative = given). Always sums to 0. */
  deltaCents: Record<Category, number>;
  minimaxCount: number;
  /** A valid GO exists (E-L3 / N4: GO only; a NO-GO keeps the ceiling). */
  validGo: boolean;
  hasNoGo: boolean;
}

export type ParseResult = { ok: true; state: LedgerState } | { ok: false; reason: string };

const isCategory = (x: unknown): x is Category => typeof x === 'string' && (CATEGORIES as string[]).includes(x);

function microField(rec: Record<string, unknown>, key: string, lineNo: number): bigint | string {
  const v = rec[key];
  if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < 0) return `line ${lineNo}: ${key} must be a non-negative safe integer (got ${JSON.stringify(v)})`;
  return BigInt(v);
}

/** Is this `pilotGo` record valid? writtenBy is one of the two known writers AND ledgerSha256Before is the sha256 of every byte before
 *  it (E-L3). The attested writer must also carry the sha256 of the run-log line it was attested by. */
export function isValidPilotGo(rec: Record<string, unknown>, bytesBefore: string): boolean {
  if (rec.kind !== 'pilotGo') return false;
  if (typeof rec.ledgerSha256Before !== 'string' || rec.ledgerSha256Before !== sha256Hex(bytesBefore)) return false;
  if (rec.writtenBy === PILOT_GO_WRITER) return true;
  if (rec.writtenBy === PILOT_GO_ATTESTED_WRITER) return typeof rec.runLogLineSha256 === 'string' && /^[0-9a-f]{64}$/.test(rec.runLogLineSha256);
  return false;
}

export function parseLedger(text: string): ParseResult {
  const state: LedgerState = {
    records: [],
    reserves: new Map(),
    settles: new Map(),
    totalMicro: 0n,
    byCategoryMicro: { fighter: 0n, global: 0n, music: 0n, ambience: 0n, announcer: 0n, buffer: 0n },
    openReserveMicro: 0n,
    deltaCents: { fighter: 0, global: 0, music: 0, ambience: 0, announcer: 0, buffer: 0 },
    overrunUnreconciled: { fighter: 0, global: 0, music: 0, ambience: 0, announcer: 0, buffer: 0 },
    sessionStopCents: null,
    minimaxCount: 0,
    validGo: false,
    hasNoGo: false,
  };
  if (typeof text !== 'string') return { ok: false, reason: 'ledger text is not a string' };
  if (text.length > 0 && !text.endsWith('\n')) return { ok: false, reason: 'ledger does not end with a newline (a torn write)' };
  const lines = text.length === 0 ? [] : text.slice(0, -1).split('\n');
  let offset = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNo = i + 1;
    const before = text.slice(0, offset);
    offset += line.length + 1;
    if (line.trim() === '') return { ok: false, reason: `line ${lineNo}: blank line` };
    let rec: unknown;
    try {
      rec = JSON.parse(line);
    } catch {
      return { ok: false, reason: `line ${lineNo}: not valid JSON` };
    }
    if (rec === null || typeof rec !== 'object' || Array.isArray(rec)) return { ok: false, reason: `line ${lineNo}: not an object` };
    const r = rec as Record<string, unknown>;
    state.records.push(r);
    if (r.kind === 'reserve') {
      const reserveId = r.reserveId;
      if (typeof reserveId !== 'string' || reserveId === '') return { ok: false, reason: `line ${lineNo}: reserve without reserveId` };
      if (state.reserves.has(reserveId)) return { ok: false, reason: `line ${lineNo}: duplicate reserveId ${reserveId}` };
      if (!isCategory(r.category)) return { ok: false, reason: `line ${lineNo}: reserve with unknown category` };
      const chargedTo = r.chargedTo === undefined ? r.category : r.chargedTo;
      if (!isCategory(chargedTo)) return { ok: false, reason: `line ${lineNo}: reserve with unknown chargedTo` };
      const est = microField(r, 'estimateMicro', lineNo);
      if (typeof est === 'string') return { ok: false, reason: est };
      const model = String(r.model ?? '');
      state.reserves.set(reserveId, { assetId: String(r.assetId ?? ''), category: r.category, chargedTo, model, batch: String(r.batch ?? ''), estimateMicro: est });
      if (model.startsWith(MINIMAX_MODEL)) state.minimaxCount++;
    } else if (r.kind === 'settle') {
      const reserveId = r.reserveId;
      if (typeof reserveId !== 'string' || !state.reserves.has(reserveId)) return { ok: false, reason: `line ${lineNo}: settle for an unknown reserve` };
      const act = microField(r, 'actualMicro', lineNo);
      if (typeof act === 'string') return { ok: false, reason: act };
      if (!state.settles.has(reserveId)) {
        state.settles.set(reserveId, act); // first settle wins (N5)
        const rsv = state.reserves.get(reserveId);
        if (rsv && act > rsv.estimateMicro) state.overrunUnreconciled[rsv.chargedTo]++; // a settle above its reserve: R8 until reconciled
      }
    } else if (r.kind === 'reconcile') {
      if (!isCategory(r.category)) return { ok: false, reason: `line ${lineNo}: reconcile needs a known category` };
      if (typeof r.authorizedBy !== 'string' || r.authorizedBy.trim() === '') return { ok: false, reason: `line ${lineNo}: reconcile without authorizedBy` };
      state.overrunUnreconciled[r.category] = 0;
    } else if (r.kind === 'sessionStop') {
      if (typeof r.cents !== 'number' || !Number.isSafeInteger(r.cents) || r.cents <= 0) return { ok: false, reason: `line ${lineNo}: sessionStop cents must be a positive safe integer` };
      if (typeof r.authorizedBy !== 'string' || r.authorizedBy.trim() === '') return { ok: false, reason: `line ${lineNo}: sessionStop without authorizedBy` };
      state.sessionStopCents = r.cents;
    } else if (r.kind === 'reallocate') {
      // A reallocation moves cents between sub-caps and NEVER changes the total (the total cap, CAP_CENTS, is untouched). A malformed one corrupts the ledger (R5).
      const { from, to, cents: moved } = r as { from?: unknown; to?: unknown; cents?: unknown };
      if (!isCategory(from) || !isCategory(to) || from === to) return { ok: false, reason: `line ${lineNo}: reallocate needs two different known categories` };
      if (typeof moved !== 'number' || !Number.isSafeInteger(moved) || moved <= 0) return { ok: false, reason: `line ${lineNo}: reallocate cents must be a positive safe integer` };
      if (typeof r.authorizedBy !== 'string' || r.authorizedBy.trim() === '') return { ok: false, reason: `line ${lineNo}: reallocate without authorizedBy` };
      state.deltaCents[from] -= moved;
      state.deltaCents[to] += moved;
      if (ALLOCATION_CENTS[from] + state.deltaCents[from] < 0) return { ok: false, reason: `line ${lineNo}: reallocate leaves ${from} with a negative allocation` };
    } else if (r.kind === 'pilotGo') {
      if (isValidPilotGo(r, before)) {
        if (r.verdict === 'go') state.validGo = true;
        else if (r.verdict === 'no-go') state.hasNoGo = true;
      }
    }
  }
  for (const [id, rs] of state.reserves) {
    const settled = state.settles.get(id);
    const charge = settled !== undefined ? settled : rs.estimateMicro;
    if (settled === undefined) state.openReserveMicro += rs.estimateMicro;
    state.totalMicro += charge;
    state.byCategoryMicro[rs.chargedTo] += charge;
  }
  return { ok: true, state };
}

// ---------------------------------------------------------------------------------------------------------------
// admitRequest: R1 .. R6.
// ---------------------------------------------------------------------------------------------------------------
const cents = (c: number): bigint => BigInt(c) * BigInt(MICRO_PER_CENT);

export function admitRequest(ledgerText: string, request: GenRequest, policy: Policy = DEFAULT_POLICY): Decision {
  // R5: an unreadable or corrupt ledger refuses everything.
  const parsed = parseLedger(ledgerText);
  if (!parsed.ok) return refuse(EXIT_REFUSED, 'R5', `ledger unreadable: ${parsed.reason}`);
  const st = parsed.state;

  if (!Number.isSafeInteger(request.estimateMicro) || request.estimateMicro <= 0) {
    return refuse(EXIT_REFUSED, 'R1', `estimateMicro must be a positive safe integer (got ${request.estimateMicro})`);
  }
  if (!isCategory(request.category)) return refuse(EXIT_REFUSED, 'R2', `unknown category ${String(request.category)}`);
  if (request.batch !== 'pilot' && request.batch !== 'rest') return refuse(EXIT_PILOT_GATE, 'R3', `unknown batch ${String(request.batch)}`);

  // R3: pilot gate. A `rest` asset needs a valid GO from gen.mjs pilot-go. NO-GO and forged records do not count.
  if (request.batch === 'rest' && !st.validGo) {
    return refuse(EXIT_PILOT_GATE, 'R3', st.hasNoGo ? 'pilot verdict is NO-GO: no rest asset may be generated' : 'no valid pilotGo record: no rest asset may be generated');
  }

  const isMinimax = request.model.startsWith(MINIMAX_MODEL);
  // E-L6: minimax reserves its worst case.
  const reserveMicro = isMinimax ? Math.max(request.estimateMicro, MINIMAX_WORST_CASE_MICRO) : request.estimateMicro;
  const reserve = BigInt(reserveMicro);

  // R4: one minimax request in the whole ledger, for the pilot docks asset only.
  if (isMinimax) {
    if (request.batch !== 'pilot' || request.assetId !== MINIMAX_ASSET_ID) {
      return refuse(EXIT_REFUSED, 'R4', `minimax/music-3 is allowed only for the pilot docks asset ${MINIMAX_ASSET_ID}`);
    }
    if (st.minimaxCount >= 1) return refuse(EXIT_REFUSED, 'R4', 'a minimax/music-3 request already exists in the ledger (limit: one)');
  }

  // Where it is charged: minimax and 'buffer' always go to the buffer; --from-buffer too (R2 exception).
  const chargedTo: Category = isMinimax || request.category === 'buffer' || request.fromBuffer === true ? 'buffer' : request.category;

  // R8: a category whose settles have come in above their reserves refuses new admissions until a `reconcile` record clears it.
  if (st.overrunUnreconciled[chargedTo] > 0) {
    return refuse(EXIT_REFUSED, 'R8', `${chargedTo}: ${st.overrunUnreconciled[chargedTo]} settle(s) exceeded their reserve and are not reconciled (gen.mjs reconcile)`);
  }

  // R6: until a valid GO, everything counts toward the pilot, ceiling 1215 cents.
  let pilotMicro: string | null = null;
  if (!st.validGo) {
    const ceiling = cents(policy.pilotCeilingCents);
    const after = st.totalMicro + reserve;
    pilotMicro = (ceiling - after).toString();
    if (after > ceiling) {
      return refuse(EXIT_REFUSED, 'R6', `pilot ceiling: ${st.totalMicro} + ${reserve} uUSD would exceed ${ceiling} (${policy.pilotCeilingCents} cents) before a valid GO`);
    }
  }

  // R1: cumulative cap over the WHOLE ledger (settled actual + open reserve estimates).
  const cap = cents(policy.capCents);
  if (st.totalMicro + reserve > cap) {
    return refuse(EXIT_REFUSED, 'R1', `cumulative cap: ${st.totalMicro} + ${reserve} uUSD would exceed ${cap} (${policy.capCents} cents)`);
  }

  // R7: the session stop (a margin on the real fal balance), when one is set.
  // the effective stop is the LOWER of the flag/policy value and the ledger's `sessionStop` control record
  const stops = [policy.stopAtCents, st.sessionStopCents ?? undefined].filter((x): x is number => x !== undefined);
  const stopCents = stops.length ? Math.min(...stops) : undefined;
  if (stopCents !== undefined && st.totalMicro + reserve > cents(stopCents)) {
    return refuse(EXIT_REFUSED, 'R7', `session stop: ${st.totalMicro} + ${reserve} uUSD would pass ${cents(stopCents)} (${stopCents} cents)`);
  }

  // R2: category sub-cap (or buffer room when charged to the buffer), after any `reallocate` records.
  const effCents = policy.allocationCents[chargedTo] + st.deltaCents[chargedTo];
  const alloc = cents(effCents);
  if (st.byCategoryMicro[chargedTo] + reserve > alloc) {
    return refuse(EXIT_REFUSED, 'R2', `${chargedTo} sub-cap: ${st.byCategoryMicro[chargedTo]} + ${reserve} uUSD would exceed ${alloc} (${effCents} cents)`);
  }

  return {
    ok: true,
    chargedTo,
    reserveMicro,
    headroom: { capMicro: (cap - st.totalMicro - reserve).toString(), categoryMicro: (alloc - st.byCategoryMicro[chargedTo] - reserve).toString(), pilotMicro },
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Settle (E-M4 / N5): the first settle for a reserveId wins; a second exits 3.
// ---------------------------------------------------------------------------------------------------------------
export type SettleDecision = { ok: true } | Refusal;

export function decideSettle(ledgerText: string, reserveId: string, actualMicro: number): SettleDecision {
  const parsed = parseLedger(ledgerText);
  if (!parsed.ok) return refuse(EXIT_REFUSED, 'R5', `ledger unreadable: ${parsed.reason}`);
  if (!Number.isSafeInteger(actualMicro) || actualMicro < 0) return refuse(EXIT_REFUSED, 'settle', `actualMicro must be a non-negative safe integer (got ${actualMicro})`);
  if (!parsed.state.reserves.has(reserveId)) return refuse(EXIT_REFUSED, 'settle', `unknown reserve ${reserveId}`);
  if (parsed.state.settles.has(reserveId)) return refuse(EXIT_REFUSED, 'settle', `reserve ${reserveId} is already settled (the first settle wins)`);
  return { ok: true };
}

// ---------------------------------------------------------------------------------------------------------------
// The lock (E-M4 / N5): O_EXCL file holding PID + timestamp. Busy = exit 6. `unlock` refuses while the PID is alive.
// ---------------------------------------------------------------------------------------------------------------
export interface LockFs {
  /** Create the file only if it does not exist (O_EXCL). */
  createExclusive(path: string, content: string): 'created' | 'exists';
  read(path: string): string | null;
  remove(path: string): void;
}

export interface LockInfo {
  pid: number;
  ts: string;
}

export const lockContent = (info: LockInfo): string => JSON.stringify(info);

export function acquireLock(fs: LockFs, path: string, info: LockInfo): { ok: true } | Refusal {
  const res = fs.createExclusive(path, lockContent(info));
  if (res === 'created') return { ok: true };
  const held = fs.read(path);
  return refuse(EXIT_LOCK_BUSY, 'lock', `ledger lock is busy (${path} held by ${held ?? 'unknown'}); if it is stale run: node scripts/audio/gen.mjs unlock`);
}

/** `gen.mjs unlock`: refuses if the recorded PID is alive; removes the lock only for a dead PID or an unreadable lock file. */
export function decideUnlock(lockText: string | null, isPidAlive: (pid: number) => boolean): { ok: true; reason: string } | Refusal {
  if (lockText === null) return { ok: true, reason: 'no lock file' };
  let pid: number | null = null;
  try {
    const j = JSON.parse(lockText) as { pid?: unknown };
    if (typeof j.pid === 'number' && Number.isSafeInteger(j.pid) && j.pid > 0) pid = j.pid;
  } catch {
    pid = null;
  }
  if (pid === null) return { ok: true, reason: 'lock file is unreadable (no PID): treated as stale' };
  if (isPidAlive(pid)) return refuse(EXIT_REFUSED, 'unlock', `PID ${pid} is alive: the lock is not stale, refusing to remove it`);
  return { ok: true, reason: `PID ${pid} is dead: stale lock removed` };
}

// ---------------------------------------------------------------------------------------------------------------
// pilot-go (E-L3): TTY only, exact phrase.
// ---------------------------------------------------------------------------------------------------------------
export function pilotGoPreflight(stdinIsTTY: boolean | undefined): { ok: true } | Refusal {
  return stdinIsTTY === true ? { ok: true } : refuse(EXIT_NO_TTY, 'pilot-go', 'pilot-go needs an interactive terminal (stdin is not a TTY)');
}

export const ledgerSha8 = (ledgerText: string): string => sha256Hex(ledgerText).slice(0, 8);

export function pilotGoPhrase(verdict: 'go' | 'no-go', ledgerText: string): string {
  return `${verdict === 'go' ? 'GO' : 'NO-GO'} PILOT ${ledgerSha8(ledgerText)}`;
}

export function buildPilotGoRecord(verdict: 'go' | 'no-go', ledgerText: string, date: string, notes = ''): Record<string, unknown> {
  return { kind: 'pilotGo', writtenBy: PILOT_GO_WRITER, decidedBy: 'Tim', verdict, date, ledgerSha256Before: sha256Hex(ledgerText), notes };
}

// ---------------------------------------------------------------------------------------------------------------
// Pricing helpers (integer micro-dollars, rounded UP per request).
// ---------------------------------------------------------------------------------------------------------------
/** price per second in micro-dollars x seconds (seconds given as integer milliseconds), rounded up. */
export function estimateByMillis(microPerSecond: number, millis: number): number {
  return Number((BigInt(microPerSecond) * BigInt(millis) + 999n) / 1000n);
}

/** price per 1000 chars in micro-dollars x characters, rounded up. */
export function estimateByChars(microPerThousandChars: number, chars: number): number {
  return Number((BigInt(microPerThousandChars) * BigInt(chars) + 999n) / 1000n);
}

// ---------------------------------------------------------------------------------------------------------------
// The attested pilot-go (no TTY). Like the TTY path this GUARDS AGAINST ACCIDENTS and is NOT a security boundary: anyone who can
// edit qa-boss/AUDIO-RUN-LOG.md or the ledger can produce a record that R3 accepts. Its value is that a GO cannot be written
// without the written line from Tim being present in the run log, and that the record carries that line's hash.
// ---------------------------------------------------------------------------------------------------------------
export interface PilotGoLine {
  line: string;
  date: string;
  quote: string;
  sha256: string;
}

/** The first line that starts `## PILOT GO (Tim, YYYY-MM-DD):` and carries a quoted text. */
export function findPilotGoLine(runLogText: string): PilotGoLine | null {
  for (const raw of runLogText.split(/\r?\n/)) {
    const m = /^## PILOT GO \(Tim, (\d{4}-\d{2}-\d{2})\):\s*"([^"]+)"/.exec(raw);
    if (m) return { line: raw, date: m[1], quote: m[2], sha256: sha256Hex(raw) };
  }
  return null;
}

export function decideAttestedPilotGo(runLogText: string | null, ledgerText: string): { ok: true; record: Record<string, unknown>; line: PilotGoLine } | Refusal {
  if (runLogText === null) return refuse(EXIT_NO_TTY, 'pilot-go', 'the run log is missing: no PILOT GO line to attest');
  const line = findPilotGoLine(runLogText);
  if (!line) return refuse(EXIT_NO_TTY, 'pilot-go', 'no line starting "## PILOT GO (Tim, <date>):" with a quoted text in the run log');
  const record = {
    kind: 'pilotGo',
    writtenBy: PILOT_GO_ATTESTED_WRITER,
    decidedBy: 'Tim',
    verdict: 'go',
    date: line.date,
    ledgerSha256Before: sha256Hex(ledgerText),
    runLogLineSha256: line.sha256,
    attestedBy: 'qa-boss/AUDIO-RUN-LOG.md',
    quote: line.quote,
    notes: 'attested path: guards against accidents, not a security boundary',
  };
  return { ok: true, record, line };
}

// ---------------------------------------------------------------------------------------------------------------
// The `reallocate` control record (orchestrator ruling, total unchanged). Moves cents between sub-caps; the 4000-cent cap and the
// pilot ceiling are untouched. It is written by `gen.mjs reallocate` under the lock.
// ---------------------------------------------------------------------------------------------------------------
export function buildReallocateRecord(from: Category, to: Category, movedCents: number, authorizedBy: string, reason: string, date: string): Record<string, unknown> {
  return { kind: 'reallocate', from, to, cents: movedCents, authorizedBy, reason, date, totalCentsUnchanged: CAP_CENTS };
}

/** Would this reallocation be valid against the ledger (known categories, positive cents, the giver keeps a non-negative allocation and
 *  is not pushed under what it has already spent)? Refusal exit 3. */
export function decideReallocate(ledgerText: string, from: Category, to: Category, movedCents: number): { ok: true } | Refusal {
  const parsed = parseLedger(ledgerText);
  if (!parsed.ok) return refuse(EXIT_REFUSED, 'R5', `ledger unreadable: ${parsed.reason}`);
  if (!isCategory(from) || !isCategory(to) || from === to) return refuse(EXIT_REFUSED, 'reallocate', 'two different known categories are required');
  if (!Number.isSafeInteger(movedCents) || movedCents <= 0) return refuse(EXIT_REFUSED, 'reallocate', 'cents must be a positive integer');
  const st = parsed.state;
  const left = ALLOCATION_CENTS[from] + st.deltaCents[from] - movedCents;
  if (left < 0) return refuse(EXIT_REFUSED, 'reallocate', `${from} would be left with a negative allocation`);
  if (cents(left) < st.byCategoryMicro[from]) return refuse(EXIT_REFUSED, 'reallocate', `${from} has already spent more than the ${left} cents it would keep`);
  return { ok: true };
}

export function buildReconcileRecord(category: Category, authorizedBy: string, reason: string, date: string): Record<string, unknown> {
  return { kind: 'reconcile', category, authorizedBy, reason, date };
}

export function buildSessionStopRecord(stopCents: number, authorizedBy: string, reason: string, date: string): Record<string, unknown> {
  return { kind: 'sessionStop', cents: stopCents, authorizedBy, reason, date };
}

// ---------------------------------------------------------------------------------------------------------------
// REPLAY. The final state of a ledger can look fine after a breach was cured (a reallocation, a lucky refund). `replayLedger` walks the
// ledger RECORD BY RECORD, re-applies every cap as it stood at that line (the sub-caps after the reallocations seen so far, the pilot
// ceiling until the GO record, the session stop after its record) and reports every moment a cap was exceeded, whether it was cured
// later, plus every settle that came in above its reserve. costs.mjs prints it and exits non-zero for any historical breach.
// ---------------------------------------------------------------------------------------------------------------
export interface ReplayBreach {
  line: number;
  rule: 'R1' | 'R2' | 'R6' | 'R7';
  category: Category | null;
  spentMicro: string;
  limitMicro: string;
  overByMicro: string;
  curedAtLine: number | null;
}
export interface ReplayOverrun {
  line: number;
  reserveId: string;
  category: Category;
  reserveMicro: string;
  actualMicro: string;
  overByMicro: string;
}
export interface ReplayResult {
  ok: true;
  lines: number;
  breaches: ReplayBreach[];
  openBreaches: ReplayBreach[];
  overruns: ReplayOverrun[];
  unreconciled: Record<Category, number>;
  goLine: number | null;
  totalAtGoMicro: string | null;
  sessionStopCents: number | null;
  finalTotalMicro: string;
  finalByCategoryMicro: Record<Category, string>;
  finalAllocationCents: Record<Category, number>;
}

export function replayLedger(text: string, policy: Policy = DEFAULT_POLICY): ReplayResult | { ok: false; reason: string } {
  const parsed = parseLedger(text);
  if (!parsed.ok) return { ok: false, reason: parsed.reason };
  const lines = text.length === 0 ? [] : text.slice(0, -1).split('\n');
  const reserves = new Map<string, { chargedTo: Category; est: bigint }>();
  const settled = new Set<string>();
  const spent: Record<Category, bigint> = { fighter: 0n, global: 0n, music: 0n, ambience: 0n, announcer: 0n, buffer: 0n };
  const delta: Record<Category, number> = { fighter: 0, global: 0, music: 0, ambience: 0, announcer: 0, buffer: 0 };
  const unrec: Record<Category, number> = { fighter: 0, global: 0, music: 0, ambience: 0, announcer: 0, buffer: 0 };
  let total = 0n;
  let goLine: number | null = null;
  let totalAtGo: bigint | null = null;
  let stop: number | null = null;
  const breaches: ReplayBreach[] = [];
  const active = new Map<string, ReplayBreach>();
  const overruns: ReplayOverrun[] = [];
  let offset = 0;

  const check = (line: number) => {
    const probes: { key: string; rule: ReplayBreach['rule']; category: Category | null; spent: bigint; limit: bigint }[] = [];
    probes.push({ key: 'R1', rule: 'R1', category: null, spent: total, limit: cents(policy.capCents) });
    for (const c of CATEGORIES) probes.push({ key: `R2:${c}`, rule: 'R2', category: c, spent: spent[c], limit: cents(policy.allocationCents[c] + delta[c]) });
    if (goLine === null) probes.push({ key: 'R6', rule: 'R6', category: null, spent: total, limit: cents(policy.pilotCeilingCents) });
    if (stop !== null) probes.push({ key: 'R7', rule: 'R7', category: null, spent: total, limit: cents(stop) });
    for (const pr of probes) {
      const over = pr.spent > pr.limit;
      const cur = active.get(pr.key);
      if (over && !cur) {
        const b: ReplayBreach = { line, rule: pr.rule, category: pr.category, spentMicro: pr.spent.toString(), limitMicro: pr.limit.toString(), overByMicro: (pr.spent - pr.limit).toString(), curedAtLine: null };
        active.set(pr.key, b);
        breaches.push(b);
      } else if (over && cur) {
        // the breach deepened: keep the PEAK
        const ob = pr.spent - pr.limit;
        if (ob > BigInt(cur.overByMicro)) {
          cur.spentMicro = pr.spent.toString();
          cur.limitMicro = pr.limit.toString();
          cur.overByMicro = ob.toString();
        }
      } else if (!over && cur) {
        cur.curedAtLine = line;
        active.delete(pr.key);
      }
    }
    // the GO closes R6 for good
    if (goLine !== null) active.delete('R6');
  };

  for (let i = 0; i < lines.length; i++) {
    const lineNo = i + 1;
    const r = JSON.parse(lines[i]) as Record<string, unknown>;
    const before = text.slice(0, offset);
    offset += lines[i].length + 1;
    if (r.kind === 'reserve') {
      const chargedTo = (r.chargedTo === undefined ? r.category : r.chargedTo) as Category;
      const est = BigInt(r.estimateMicro as number);
      reserves.set(r.reserveId as string, { chargedTo, est });
      spent[chargedTo] += est;
      total += est;
      check(lineNo);
    } else if (r.kind === 'settle') {
      const id = r.reserveId as string;
      const rs = reserves.get(id);
      if (rs && !settled.has(id)) {
        settled.add(id);
        const act = BigInt(r.actualMicro as number);
        const d = act - rs.est;
        spent[rs.chargedTo] += d;
        total += d;
        if (d > 0n) {
          overruns.push({ line: lineNo, reserveId: id, category: rs.chargedTo, reserveMicro: rs.est.toString(), actualMicro: act.toString(), overByMicro: d.toString() });
          unrec[rs.chargedTo]++;
        }
        check(lineNo);
      }
    } else if (r.kind === 'reallocate') {
      delta[r.from as Category] -= r.cents as number;
      delta[r.to as Category] += r.cents as number;
      check(lineNo);
    } else if (r.kind === 'reconcile') {
      unrec[r.category as Category] = 0;
    } else if (r.kind === 'sessionStop') {
      stop = r.cents as number;
      check(lineNo);
    } else if (r.kind === 'pilotGo' && goLine === null && r.verdict === 'go' && isValidPilotGo(r, before)) {
      goLine = lineNo;
      totalAtGo = total; // the pilot total is frozen here
      check(lineNo);
    }
  }
  const finalAlloc = {} as Record<Category, number>;
  const finalSpent = {} as Record<Category, string>;
  for (const c of CATEGORIES) {
    finalAlloc[c] = policy.allocationCents[c] + delta[c];
    finalSpent[c] = spent[c].toString();
  }
  return {
    ok: true,
    lines: lines.length,
    breaches,
    openBreaches: breaches.filter((b) => b.curedAtLine === null),
    overruns,
    unreconciled: unrec,
    goLine,
    totalAtGoMicro: totalAtGo === null ? null : totalAtGo.toString(),
    sessionStopCents: stop,
    finalTotalMicro: total.toString(),
    finalByCategoryMicro: finalSpent,
    finalAllocationCents: finalAlloc,
  };
}
