import { describe, expect, it } from "vitest";
import constants from "./keno-constants.json";
import {
	assertKenoConstants,
	KENO_CONSTANTS_SHA256,
	kenoConstantsFingerprint,
	kenoDeriveDraw,
	kenoDrawRound,
	kenoPicksCommit,
	kenoRejectionLimit,
	kenoRoundKeyHex,
} from "./keno-draw";
import {
	KENO_TABLES_BPS,
	KENO_WAGER_LADDER_MICRO,
	type KenoRisk,
	kenoCountHits,
	kenoMultiplierBps,
	kenoSettlePayoutMicro,
} from "./keno-math";
import {
	KENO_PARITY_PICK_ORDER,
	kenoParityDigest,
	kenoParityInputs,
} from "./keno-parity.test-support";
import digest from "./oracle/digest.json";
import tables from "./oracle/tables.json";
import vectors from "./oracle/vectors.json";

describe("keno draw against the frozen fair.js oracle", () => {
	it("uses the oracle's parity conventions", () => {
		expect(digest.conventions.pickOrder).toEqual([...KENO_PARITY_PICK_ORDER]);
		expect(vectors.pickOrder).toEqual([...KENO_PARITY_PICK_ORDER]);
		const first = vectors.samples[0];
		expect(first && kenoParityInputs(first.i)).toEqual({
			serverSeedHex: first?.serverSeedHex,
			clientSeed: first?.clientSeed,
			nonce: first?.nonce,
		});
	});

	it("reproduces every sample round bit for bit", () => {
		expect(vectors.samples).toHaveLength(120);
		for (const s of vectors.samples) {
			const { roundKeyHex, drawn } = kenoDrawRound({
				serverSeedHex: s.serverSeedHex,
				clientSeed: s.clientSeed,
				nonce: s.nonce,
				picks: s.picks,
			});
			expect(roundKeyHex).toBe(s.roundKeyHex);
			expect(drawn).toEqual(s.drawn);
			const hits = kenoCountHits(s.picks, drawn);
			expect(hits).toBe(s.hits);
			const risk = s.risk as KenoRisk;
			expect(kenoMultiplierBps(s.n, hits, risk)).toBe(BigInt(s.multBps));
			expect(kenoSettlePayoutMicro(BigInt(s.wager), s.n, hits, risk)).toBe(
				BigInt(s.payout),
			);
			expect(KENO_WAGER_LADDER_MICRO).toContain(BigInt(s.wager));
		}
	});

	it("draws 10 distinct numbers on the board", () => {
		for (const s of vectors.samples) {
			expect(new Set(s.drawn).size).toBe(10);
			expect(s.drawn.every((d) => d >= 0 && d < 40)).toBe(true);
		}
	});

	it("matches rejection limits and pick commitments", () => {
		for (const r of vectors.rejectionLimits)
			expect(kenoRejectionLimit(r.n)).toBe(r.limit);
		for (const c of vectors.picksCommits)
			expect(kenoPicksCommit(c.picks)).toBe(c.commit);
	});

	it("rejects the same bad inputs with the same errors", () => {
		const base = { ...kenoParityInputs(0), tag: "t", picks: [1, 2, 3] };
		const tagged = { ...base, tag: digest.conventions.tag };
		expect(vectors.errors.length).toBeGreaterThan(0);
		for (const c of vectors.errors) {
			const run = () => kenoRoundKeyHex({ ...tagged, ...c.patch });
			if (c.error === null) expect(run).not.toThrow();
			else {
				expect(run).toThrow(c.error.message);
				expect(run).toThrow(c.error.name === "TypeError" ? TypeError : Error);
			}
		}
		expect(() => kenoDeriveDraw({ ...base, boardSize: 1, count: 1 })).toThrow(
			"boardSize",
		);
		expect(() => kenoDeriveDraw({ ...base, boardSize: 40, count: 41 })).toThrow(
			"count",
		);
	});

	it("fast digest: 10,000 draws equal the oracle digest", () => {
		expect(digest.fast.draws).toBe(10_000);
		expect(kenoParityDigest(digest.fast.seedsPerCell)).toEqual(digest.fast);
	});
});

describe("MUST-FAIL control: the digest", () => {
	it("a table cell changed by 1 bps changes the 10,000-draw digest", () => {
		const row = KENO_TABLES_BPS.classic.map((r, i) =>
			Object.freeze(r.map((c, k) => (i === 0 && k === 1 ? c + 1n : c))),
		);
		const t = Object.freeze({
			...KENO_TABLES_BPS,
			classic: Object.freeze(row),
		});
		const control = kenoParityDigest(digest.fast.seedsPerCell, t);
		expect(control.draws).toBe(10_000);
		expect(control.sha256).not.toBe(digest.fast.sha256);
		// the same path with the untouched tables does match: the control is the cell
		expect(kenoParityDigest(digest.fast.seedsPerCell, KENO_TABLES_BPS)).toEqual(
			digest.fast,
		);
	});
});

describe("keno draw constants pin (load gate)", () => {
	const source = tables.constants;
	it("the pin is the fingerprint of the frozen-source constants in oracle/tables.json", () => {
		expect(kenoConstantsFingerprint(source)).toBe(KENO_CONSTANTS_SHA256);
		expect(kenoConstantsFingerprint(constants)).toBe(KENO_CONSTANTS_SHA256);
		expect(() => assertKenoConstants(constants)).not.toThrow();
	});

	it.each([
		["tag", { tag: "SWOOBKENO:40/10:high" }],
		["boardSize", { boardSize: 41 }],
		["drawCount", { drawCount: 11 }],
		[
			"one ladder rung",
			{
				wagerLadderMicro: source.wagerLadderMicro.map((w, i) =>
					i === 9 ? "1000000000" : w,
				),
			},
		],
		["a dropped rung", { wagerLadderMicro: source.wagerLadderMicro.slice(1) }],
	] as const)("a changed %s fails closed", (_name, patch) => {
		expect(() => assertKenoConstants({ ...source, ...patch })).toThrow(
			/differ from the frozen source/,
		);
	});
});
