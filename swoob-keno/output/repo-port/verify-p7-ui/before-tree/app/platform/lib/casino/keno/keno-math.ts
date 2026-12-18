/** Integer port of the frozen SWOOB KENO money math. Domain A.
 *
 * Source: swoob-keno output/s17-betui/b1-world/tree/js/math.js, md5
 * cac313964ca6fb7f3f96d89dacccdf9c (pinned in keno-constants.json). That file
 * is never imported here; generate-oracle.mjs runs it and writes oracle/, and
 * the tests compare this port against that output cell for cell.
 *
 * Shape: 40 numbers, pick 1..10, 10 drawn. P(k hits | n picks) is
 * C(n,k) * C(40-n, 10-k) / C(40,10), computed exactly in bigint.
 *
 * Units: multipliers are basis points (ONE_X_BPS = 10000n, 3.86x = 38600n),
 * the unit the source uses, so every cell is copied verbatim. Money is bigint
 * micro-units (1.000000 = 1000000n). The payout is floored once, at settle:
 * floor(wager * multBps / 10000).
 *
 * Load gate: assertKenoTables() runs at import. It throws when any table's
 * shape, freeze, monotonicity or RTP band breaks, and when the canonical
 * table bytes differ from the SHA-256 the oracle took from the frozen source,
 * so a one-cell edit fails at import in every consumer. */
import { sha256 } from "@noble/hashes/sha2";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils";
import constants from "./keno-constants.json";
import { assertKenoConstants } from "./keno-draw";

export const KENO_BOARD_SIZE = constants.boardSize;
export const KENO_DRAW_COUNT = constants.drawCount;
export const KENO_MIN_PICKS = constants.minPicks;
export const KENO_MAX_PICKS = constants.maxPicks;
export const KENO_ONE_X_BPS = 10_000n;
export const KENO_MICRO = 1_000_000n;
/** The platform band, packages/game-calibration/src/rtp-band.ts:49-53
 * (target 9650, inclusive [9600, 9700]). The source gate uses the same pair. */
export const KENO_RTP_MIN_BPS = 9_600n;
export const KENO_RTP_MAX_BPS = 9_700n;
/** C(40, 10). */
export const KENO_TOTAL_DRAWS = 847_660_528n;
/** SHA-256 of the canonical table string (see tableFingerprint), taken by
 * generate-oracle.mjs from the frozen source tables. */
export const KENO_TABLES_SHA256 =
	"dfb3e257096a554b66be098ad05e1d2cc35bbad803e414d19057405d2c0209ab";

export type KenoRisk = "classic" | "low" | "medium" | "high";
export const KENO_RISKS: readonly KenoRisk[] = Object.freeze([
	"classic",
	"low",
	"medium",
	"high",
]);
export const KENO_DEFAULT_RISK: KenoRisk = "classic";
/** Stake ladder in micro-units, 0.10 to 100.00 (source round.js:15). */
export const KENO_WAGER_LADDER_MICRO: readonly bigint[] = Object.freeze(
	constants.wagerLadderMicro.map((v) => BigInt(v)),
);

/** rows[n - 1] is the row for n picks; row[k] is the multiplier for k hits. */
export type KenoTable = readonly (readonly bigint[])[];
export type KenoTables = Readonly<Record<KenoRisk, KenoTable>>;

const deepFreeze = (rows: bigint[][]): KenoTable =>
	Object.freeze(rows.map((r) => Object.freeze(r)));

/* Copied verbatim from the source PAYTABLES_BPS (math.js:27-38, 48-83). */
export const KENO_TABLES_BPS: KenoTables = Object.freeze({
	classic: deepFreeze([
		[0n, 38600n],
		[0n, 19000n, 40600n],
		[0n, 9800n, 30200n, 100000n],
		[0n, 7800n, 17500n, 48700n, 216000n],
		[0n, 2400n, 13600n, 39900n, 160700n, 360000n],
		[0n, 0n, 9700n, 36000n, 68200n, 160800n, 400000n],
		[0n, 0n, 4600n, 29200n, 43800n, 136400n, 302200n, 600000n],
		[0n, 0n, 0n, 21400n, 38900n, 126600n, 214300n, 535900n, 700000n],
		[0n, 0n, 0n, 15100n, 29200n, 77900n, 146200n, 428900n, 584900n, 850000n],
		[
			0n,
			0n,
			0n,
			13600n,
			21900n,
			43800n,
			77900n,
			165600n,
			487100n,
			779500n,
			1000000n,
		],
	]),
	low: deepFreeze([
		[6900n, 18000n],
		[0n, 19400n, 38000n],
		[0n, 10800n, 13600n, 250000n],
		[0n, 0n, 21300n, 76600n, 900000n],
		[0n, 0n, 14600n, 40800n, 126400n, 3000000n],
		[0n, 0n, 10700n, 19500n, 60400n, 973600n, 7000000n],
		[0n, 0n, 10700n, 15600n, 34100n, 146300n, 2194300n, 7000000n],
		[0n, 0n, 10700n, 14600n, 19500n, 53600n, 380100n, 974700n, 8000000n],
		[
			0n,
			0n,
			10700n,
			12700n,
			16600n,
			24400n,
			73100n,
			487000n,
			2435200n,
			10000000n,
		],
		[
			0n,
			0n,
			10700n,
			11700n,
			12700n,
			17600n,
			34200n,
			127000n,
			488600n,
			2442800n,
			10000000n,
		],
	]),
	medium: deepFreeze([
		[3900n, 26900n],
		[0n, 17400n, 51000n],
		[0n, 0n, 27100n, 490000n],
		[0n, 0n, 16500n, 97000n, 1000000n],
		[0n, 0n, 13600n, 38800n, 135900n, 3900000n],
		[0n, 0n, 0n, 29300n, 87800n, 1755700n, 7100000n],
		[0n, 0n, 0n, 19500n, 68200n, 292500n, 3900000n, 8000000n],
		[0n, 0n, 0n, 19500n, 39000n, 107300n, 653600n, 3901900n, 9000000n],
		[0n, 0n, 0n, 19500n, 24400n, 48800n, 146300n, 975300n, 4876600n, 10000000n],
		[
			0n,
			0n,
			0n,
			15600n,
			19500n,
			39000n,
			68300n,
			253500n,
			975000n,
			4875000n,
			10000000n,
		],
	]),
	high: deepFreeze([
		[0n, 38600n],
		[0n, 0n, 167000n],
		[0n, 0n, 0n, 795000n],
		[0n, 0n, 0n, 97400n, 2530000n],
		[0n, 0n, 0n, 43700n, 466000n, 4500000n],
		[0n, 0n, 0n, 0n, 107100n, 3408000n, 7100000n],
		[0n, 0n, 0n, 0n, 68200n, 877500n, 3900000n, 8000000n],
		[0n, 0n, 0n, 0n, 48800n, 195000n, 2632900n, 5850900n, 9000000n],
		[0n, 0n, 0n, 0n, 39000n, 107300n, 546100n, 4875500n, 7800800n, 10000000n],
		[
			0n,
			0n,
			0n,
			0n,
			34100n,
			78000n,
			126700n,
			614000n,
			4873300n,
			7797300n,
			10000000n,
		],
	]),
});

/* ---------- input guards (fail closed) ---------- */

export function assertKenoRisk(risk: unknown): asserts risk is KenoRisk {
	if (typeof risk !== "string" || !KENO_RISKS.includes(risk as KenoRisk))
		throw new RangeError("unknown risk");
}

export function assertKenoPicks(picks: unknown): asserts picks is number {
	if (
		typeof picks !== "number" ||
		!Number.isInteger(picks) ||
		picks < KENO_MIN_PICKS ||
		picks > KENO_MAX_PICKS
	)
		throw new RangeError("picks out of range");
}

/** A pick set: 1..10 distinct integers on [0, 40). */
export function assertKenoPickSet(set: unknown): asserts set is number[] {
	if (!Array.isArray(set)) throw new TypeError("picks must be an array");
	assertKenoPicks(set.length);
	const seen = new Set<number>();
	for (const p of set) {
		if (!Number.isInteger(p) || p < 0 || p >= KENO_BOARD_SIZE)
			throw new RangeError("pick out of board");
		if (seen.has(p)) throw new RangeError("duplicate pick");
		seen.add(p);
	}
}

/* ---------- combinatorics (exact bigint) ---------- */

export function kenoBinom(n: number, k: number): bigint {
	if (k < 0 || k > n) return 0n;
	let r = 1n;
	// Exact, no rounding: after step i, r = C(n - k + i, i), an integer, so the
	// bigint division never truncates (a product of i consecutive integers is
	// divisible by i!).
	for (let i = 1; i <= k; i++) r = (r * BigInt(n - k + i)) / BigInt(i);
	return r;
}

/** Draws (out of C(40,10)) that hit exactly k of n picked numbers. */
export function kenoHitWays(picks: number, k: number): bigint {
	assertKenoPicks(picks);
	if (!Number.isInteger(k) || k < 0 || k > picks)
		throw new RangeError("hits out of range");
	return (
		kenoBinom(picks, k) *
		kenoBinom(KENO_BOARD_SIZE - picks, KENO_DRAW_COUNT - k)
	);
}

function rowOf(table: KenoTable, picks: number): readonly bigint[] {
	const row = table[picks - 1];
	if (!row) throw new Error(`paytable row ${picks} missing`);
	return row;
}

function rowRtpNum(row: readonly bigint[], picks: number): bigint {
	let num = 0n;
	for (let k = 0; k <= picks; k++) {
		const cell = row[k];
		if (cell === undefined) throw new Error(`paytable row ${picks} length`);
		num += kenoHitWays(picks, k) * cell;
	}
	return num;
}

/** The pay row of a risk, in bps; row[k] = multiplier for k hits. */
export function kenoPayRow(
	picks: number,
	risk: KenoRisk = KENO_DEFAULT_RISK,
): readonly bigint[] {
	assertKenoPicks(picks);
	assertKenoRisk(risk);
	return rowOf(KENO_TABLES_BPS[risk], picks);
}

/** Exact RTP in bps as a rational: num / den, den = C(40,10). */
export function kenoRtpRational(
	picks: number,
	risk: KenoRisk = KENO_DEFAULT_RISK,
): { num: bigint; den: bigint } {
	return {
		num: rowRtpNum(kenoPayRow(picks, risk), picks),
		den: KENO_TOTAL_DRAWS,
	};
}

/** Exact RTP in bps, floored. */
export function kenoRtpBpsFloor(
	picks: number,
	risk: KenoRisk = KENO_DEFAULT_RISK,
): bigint {
	const { num, den } = kenoRtpRational(picks, risk);
	return num / den;
}

/* ---------- settlement ---------- */

export function kenoMultiplierBps(
	picks: number,
	hits: number,
	risk: KenoRisk = KENO_DEFAULT_RISK,
): bigint {
	const row = kenoPayRow(picks, risk);
	if (!Number.isInteger(hits) || hits < 0 || hits > picks)
		throw new RangeError("hits out of range");
	const cell = row[hits];
	if (cell === undefined) throw new RangeError("hits out of range");
	return cell;
}

/** Payout in micro-units, floored once, house-favoured:
 * floor(wager * multBps / 10000). The one division truncates toward zero
 * (wager and cell are non-negative), so a fractional micro stays with the
 * house; nothing is rounded before or after it. */
export function kenoSettlePayoutMicro(
	wagerMicro: bigint,
	picks: number,
	hits: number,
	risk: KenoRisk = KENO_DEFAULT_RISK,
): bigint {
	if (typeof wagerMicro !== "bigint" || wagerMicro < 0n)
		throw new TypeError("wager must be a non-negative bigint");
	return (wagerMicro * kenoMultiplierBps(picks, hits, risk)) / KENO_ONE_X_BPS;
}

/** Hits between a pick set and a draw (both 0-based board numbers). */
export function kenoCountHits(
	picks: readonly number[],
	drawn: readonly number[],
): number {
	const d = new Set(drawn);
	let h = 0;
	for (const p of picks) if (d.has(p)) h++;
	return h;
}

/* ---------- load gate ---------- */

/** Canonical bytes of a table set: one `risk:n:cells` line per row. */
export function kenoTablesFingerprint(tables: KenoTables): string {
	let canon = "";
	for (const risk of KENO_RISKS)
		tables[risk].forEach((row, i) => {
			canon += `${risk}:${i + 1}:${row.join(",")}\n`;
		});
	return bytesToHex(sha256(utf8ToBytes(canon)));
}

/** Throws unless `tables` is exactly the frozen source tables, every row in
 * shape and inside [9600, 9700] bps. Pure: the tests feed it mutated copies. */
export function assertKenoTables(tables: KenoTables): void {
	if (kenoBinom(KENO_BOARD_SIZE, KENO_DRAW_COUNT) !== KENO_TOTAL_DRAWS)
		throw new Error("C(40,10) drift");
	if (
		!Object.isFrozen(tables) ||
		Object.keys(tables).join() !== KENO_RISKS.join()
	)
		throw new Error("risk tables drift");
	for (const risk of KENO_RISKS) {
		const table = tables[risk];
		if (!Object.isFrozen(table) || table.length !== KENO_MAX_PICKS)
			throw new Error(`paytable ${risk} shape`);
		for (let n = KENO_MIN_PICKS; n <= KENO_MAX_PICKS; n++) {
			const row = rowOf(table, n);
			if (!Object.isFrozen(row))
				throw new Error(`paytable ${risk} row ${n} writable`);
			if (row.length !== n + 1)
				throw new Error(`paytable ${risk} row ${n} length`);
			row.forEach((cell, k) => {
				if (typeof cell !== "bigint" || cell < 0n)
					throw new Error(`paytable ${risk} row ${n} cell`);
				const prev = row[k - 1];
				if (prev !== undefined && cell < prev)
					throw new Error(`paytable ${risk} row ${n} not monotonic`);
			});
			const top = row[n];
			if (top === undefined || top <= 0n)
				throw new Error(`paytable ${risk} row ${n} top`);
			const num = rowRtpNum(row, n);
			if (
				num < KENO_RTP_MIN_BPS * KENO_TOTAL_DRAWS ||
				num > KENO_RTP_MAX_BPS * KENO_TOTAL_DRAWS
			)
				throw new Error(
					`RTP out of band: risk=${risk} picks=${n} rtp=${num / KENO_TOTAL_DRAWS} bps`,
				);
		}
	}
	if (kenoTablesFingerprint(tables) !== KENO_TABLES_SHA256)
		throw new Error("paytable bytes differ from the frozen source");
	assertKenoConstants({
		tag: constants.tag,
		boardSize: KENO_BOARD_SIZE,
		drawCount: KENO_DRAW_COUNT,
		wagerLadderMicro: KENO_WAGER_LADDER_MICRO,
	});
	const ladder = KENO_WAGER_LADDER_MICRO;
	ladder.forEach((w, i) => {
		const prev = ladder[i - 1];
		if (w <= 0n || (prev !== undefined && w <= prev))
			throw new Error("wager ladder drift");
	});
	// golden vector, source math.js:206: 1 pick, 1 hit, 1.000000 staked
	if (kenoSettlePayoutMicro(KENO_MICRO, 1, 1) !== 3_860_000n)
		throw new Error("golden vector 1/1 drift");
}

assertKenoTables(KENO_TABLES_BPS);
