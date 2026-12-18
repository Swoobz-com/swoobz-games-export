import { describe, expect, it } from "vitest";
import constants from "./keno-constants.json";
import {
	assertKenoPickSet,
	assertKenoTables,
	KENO_RISKS,
	KENO_TABLES_BPS,
	KENO_TABLES_SHA256,
	KENO_TOTAL_DRAWS,
	KENO_WAGER_LADDER_MICRO,
	type KenoRisk,
	type KenoTables,
	kenoHitWays,
	kenoMultiplierBps,
	kenoPayRow,
	kenoRtpBpsFloor,
	kenoRtpRational,
	kenoSettlePayoutMicro,
	kenoTablesFingerprint,
} from "./keno-math";
import tables from "./oracle/tables.json";
import vectors from "./oracle/vectors.json";

const big = (xs: readonly string[]) => xs.map((x) => BigInt(x));

/** A deep, frozen copy of the production tables with one cell changed. */
function mutated(
	risk: KenoRisk,
	picks: number,
	hits: number,
	delta: bigint,
): KenoTables {
	const copy = {} as Record<KenoRisk, readonly (readonly bigint[])[]>;
	for (const r of KENO_RISKS)
		copy[r] = Object.freeze(
			KENO_TABLES_BPS[r].map((row, i) =>
				Object.freeze(
					row.map((cell, k) =>
						r === risk && i === picks - 1 && k === hits ? cell + delta : cell,
					),
				),
			),
		);
	return Object.freeze(copy);
}

describe("keno math against the frozen-source oracle", () => {
	it("the oracle came from the pinned source files", () => {
		expect(tables.src).toEqual(constants.source);
		expect(vectors.src).toEqual(constants.source);
	});

	it("shared constants equal the source constants", () => {
		const c = tables.constants;
		expect(constants.boardSize).toBe(c.boardSize);
		expect(constants.drawCount).toBe(c.drawCount);
		expect(constants.minPicks).toBe(c.minPicks);
		expect(constants.maxPicks).toBe(c.maxPicks);
		expect(constants.tag).toBe(c.tag);
		expect(constants.risks).toEqual(c.risks);
		expect(constants.defaultRisk).toBe(c.defaultRisk);
		expect(KENO_RISKS).toEqual(c.risks);
		expect(KENO_WAGER_LADDER_MICRO).toEqual(big(c.wagerLadderMicro));
		expect(KENO_TOTAL_DRAWS).toBe(BigInt(c.totalDraws));
		expect(c.oneXBps).toBe("10000");
		expect(c.rtpMinBps).toBe("9600");
		expect(c.rtpMaxBps).toBe("9700");
	});

	it("has 40 rows and matches every cell", () => {
		expect(tables.rows).toHaveLength(40);
		let cells = 0;
		for (const row of tables.rows) {
			const risk = row.risk as KenoRisk;
			expect(kenoPayRow(row.picks, risk)).toEqual(big(row.cellsBps));
			cells += row.cellsBps.length;
		}
		expect(cells).toBe(4 * (2 + 3 + 4 + 5 + 6 + 7 + 8 + 9 + 10 + 11));
	});

	it("pins the same table fingerprint the oracle took from the source", () => {
		expect(KENO_TABLES_SHA256).toBe(tables.tablesSha256);
		expect(kenoTablesFingerprint(KENO_TABLES_BPS)).toBe(tables.tablesSha256);
	});

	it("matches hit-ways and the exact RTP rational on all 40 rows", () => {
		for (const row of tables.rows) {
			const risk = row.risk as KenoRisk;
			row.hitWays.forEach((w, k) => {
				expect(kenoHitWays(row.picks, k)).toBe(BigInt(w));
			});
			const { num, den } = kenoRtpRational(row.picks, risk);
			expect(num).toBe(BigInt(row.rtpNum));
			expect(den).toBe(BigInt(row.rtpDen));
			expect(kenoRtpBpsFloor(row.picks, risk)).toBe(BigInt(row.rtpBpsFloor));
		}
	});

	it("keeps every row inside the platform band [9600, 9700] bps", () => {
		for (const row of tables.rows) {
			const num = BigInt(row.rtpNum);
			const den = BigInt(row.rtpDen);
			expect(num >= 9600n * den && num <= 9700n * den).toBe(true);
		}
	});

	it("settles every cell on odd wagers exactly as the source (floor once)", () => {
		expect(vectors.settle.length).toBe(65 * 4 * 8);
		let floored = 0;
		for (const s of vectors.settle) {
			const wager = BigInt(s.wager);
			const got = kenoSettlePayoutMicro(
				wager,
				s.picks,
				s.hits,
				s.risk as KenoRisk,
			);
			expect(got).toBe(BigInt(s.payout));
			const mult = kenoMultiplierBps(s.picks, s.hits, s.risk as KenoRisk);
			if (wager * mult !== got * 10_000n) floored++;
		}
		expect(floored).toBeGreaterThan(0);
	});

	it("golden vector: 1 pick, 1 hit, 1.000000 staked pays 3.860000", () => {
		expect(kenoSettlePayoutMicro(1_000_000n, 1, 1)).toBe(3_860_000n);
	});

	it("fails closed on bad input", () => {
		expect(() => kenoPayRow(0)).toThrow(RangeError);
		expect(() => kenoPayRow(11)).toThrow(RangeError);
		expect(() => kenoPayRow(3, "toString" as KenoRisk)).toThrow("unknown risk");
		expect(() => kenoMultiplierBps(3, 4)).toThrow("hits out of range");
		expect(() => kenoSettlePayoutMicro(-1n, 1, 1)).toThrow(TypeError);
		expect(() => assertKenoPickSet([1, 1])).toThrow("duplicate pick");
		expect(() => assertKenoPickSet([40])).toThrow("pick out of board");
		expect(() => assertKenoPickSet([])).toThrow("picks out of range");
	});

	it("the production tables are deep-frozen", () => {
		const row = KENO_TABLES_BPS.classic[0] as bigint[];
		expect(() => {
			row[1] = 1n;
		}).toThrow(TypeError);
		expect(KENO_TABLES_BPS.classic[0]?.[1]).toBe(38_600n);
	});
});

describe("MUST-FAIL control: the load gate", () => {
	it("accepts the production tables", () => {
		expect(() => assertKenoTables(KENO_TABLES_BPS)).not.toThrow();
	});

	it("throws when one cell moves by 1 bps, even though the row stays in band", () => {
		const t = mutated("classic", 1, 1, 1n);
		const oracleRow = tables.rows[0];
		expect(oracleRow?.risk).toBe("classic");
		expect(oracleRow?.picks).toBe(1);
		const num =
			BigInt(oracleRow?.rtpNum ?? "0") + BigInt(oracleRow?.hitWays[1] ?? "0");
		expect(
			num >= 9600n * KENO_TOTAL_DRAWS && num <= 9700n * KENO_TOTAL_DRAWS,
		).toBe(true);
		expect(() => assertKenoTables(t)).toThrow(
			"paytable bytes differ from the frozen source",
		);
	});

	it("throws on a row pushed out of band", () => {
		expect(() => assertKenoTables(mutated("high", 10, 4, 10_000n))).toThrow(
			/RTP out of band: risk=high picks=10/,
		);
	});

	it("throws on a non-monotonic row and a writable row", () => {
		expect(() => assertKenoTables(mutated("low", 3, 2, -5_000n))).toThrow(
			"paytable low row 3 not monotonic",
		);
		const writable = {
			...KENO_TABLES_BPS,
			low: Object.freeze(KENO_TABLES_BPS.low.map((r) => [...r])),
		};
		expect(() => assertKenoTables(Object.freeze(writable))).toThrow(
			"paytable low row 1 writable",
		);
	});
});
