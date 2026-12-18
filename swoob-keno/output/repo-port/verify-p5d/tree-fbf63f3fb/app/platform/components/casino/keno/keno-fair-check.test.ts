/**
 * Fair Check over a closed keno lane (PLAN H F1): the commit is known at open, and after close
 * the revealed r re-derives every round. The must-fail is a server that played one round from a
 * DIFFERENT seed, consistently enough that the live replay accepted it.
 */
import { describe, expect, it } from "vitest";
import type { KenoParams } from "@/lib/originals/keno-game-contract";
import { bytesToHex } from "@/lib/originals/session/session-bytes";
import type { LaneRoundEvidence } from "@/lib/originals/session/session-intent-key.client";
import {
	createKenoFairCheck,
	type KenoFairStore,
	kenoFairCheckLane,
	kenoRevealedR,
} from "./keno-fair-check";
import { clientSeedOf, honestSpin, testLane } from "./keno-spin.test-support";
import {
	createKenoUsdcTransport,
	type KenoSessionPort,
	type KenoVerifiedSpin,
} from "./keno-usdc-transport";

const lane = testLane(21);
const ROUNDS: readonly { params: KenoParams; stake: bigint }[] = [
	{ params: { risk: "classic", picks: [5] }, stake: 100_000n },
	{
		params: { risk: "low", picks: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] },
		stake: 1_000_000n,
	},
	{ params: { risk: "medium", picks: [11, 22, 33] }, stake: 500_000n },
	{ params: { risk: "high", picks: [0, 39] }, stake: 2_000_000n },
];

const paramsFrom = (bytes: Uint8Array): KenoParams => {
	const risks = ["classic", "low", "medium", "high"] as const;
	const risk = risks[bytes[1] ?? -1];
	if (risk === undefined) throw new Error("bad risk byte");
	return { risk, picks: Array.from(bytes.subarray(3)) };
};

/** Plays ROUNDS through the real transport; `seedOf(nonce)` is the s the server uses. */
async function playLane(
	seedOf: (nonce: bigint) => Uint8Array,
	store?: KenoFairStore,
) {
	const fair = createKenoFairCheck(
		kenoFairCheckLane({
			sessionId: lane.sessionId,
			walletAddress: lane.walletAddress,
			commit: lane.commit,
		}),
		store,
	);
	let nonce = 0n;
	const port: KenoSessionPort = {
		getBalanceMicro: () => 1n,
		async spin(input) {
			nonce += 1n;
			const verified: KenoVerifiedSpin = honestSpin({
				s: seedOf(nonce),
				params: paramsFrom(input.params),
				stakeMicro: input.stakeMicro,
				nonce,
				clientSeed: clientSeedOf(Number(nonce)),
				sessionId: lane.sessionId,
			});
			await input.verifyOutcome(verified);
			return verified;
		},
	};
	const transport = createKenoUsdcTransport(port, {
		onVerifiedRound: fair.record,
	});
	for (const round of ROUNDS)
		await transport.play({
			risk: round.params.risk,
			picks: round.params.picks,
			stakeMicro: round.stake,
		});
	return fair;
}

describe("keno Fair Check", () => {
	it("exposes the session commit before any round", async () => {
		const fair = createKenoFairCheck(
			kenoFairCheckLane({
				sessionId: lane.sessionId,
				walletAddress: lane.walletAddress,
				commit: lane.commit,
			}),
		);
		expect(fair.commitHex).toBe(bytesToHex(lane.commit));
		expect(fair.records()).toEqual([]);
	});

	it("verifies every round of a closed lane from the revealed r", async () => {
		const fair = await playLane(() => lane.s);
		expect(fair.records()).toHaveLength(4);
		const result = fair.verify(lane.r, 4n);
		expect(result.commitMatches).toBe(true);
		expect(result.rounds).toEqual([
			{ nonce: 1n, verdict: "ok" },
			{ nonce: 2n, verdict: "ok" },
			{ nonce: 3n, verdict: "ok" },
			{ nonce: 4n, verdict: "ok" },
		]);
		expect(result.unrecordedNonces).toEqual([]);
		expect(result.allRecordedRoundsOk).toBe(true);
	});

	it("MUST-FAIL: one round forged from another seed is caught after close", async () => {
		const other = testLane(77).s;
		const fair = await playLane((nonce) => (nonce === 3n ? other : lane.s));
		const result = fair.verify(lane.r, 4n);
		expect(result.commitMatches).toBe(true);
		expect(result.rounds.map((r) => r.verdict)).toEqual([
			"ok",
			"ok",
			"seed_mismatch",
			"ok",
		]);
		expect(result.allRecordedRoundsOk).toBe(false);
	});

	it("MUST-FAIL: an r that does not open the commit fails the whole lane", async () => {
		const fair = await playLane(() => lane.s);
		const result = fair.verify(new Uint8Array(32).fill(99), 4n);
		expect(result.commitMatches).toBe(false);
		expect(result.allRecordedRoundsOk).toBe(false);
	});

	it("MUST-FAIL: a recorded payout that the revealed seed does not produce", async () => {
		const fair = await playLane(() => lane.s);
		const [first] = fair.records();
		if (first === undefined) throw new Error("no record");
		const forged = {
			...first,
			receiptPayoutMicro: first.receiptPayoutMicro + 1n,
		};
		const { verifyKenoClosedLane } = await import("./keno-fair-check");
		const result = verifyKenoClosedLane({
			lane: kenoFairCheckLane({
				sessionId: lane.sessionId,
				walletAddress: lane.walletAddress,
				commit: lane.commit,
			}),
			r: lane.r,
			records: [forged, ...fair.records().slice(1)],
		});
		expect(result.rounds[0]?.verdict).toBe("payout_mismatch");
		expect(result.allRecordedRoundsOk).toBe(false);
	});

	it("lists spin nonces this device never recorded instead of passing them", async () => {
		const fair = await playLane(() => lane.s);
		expect(fair.verify(lane.r, 6n).unrecordedNonces).toEqual([5n, 6n]);
	});

	it("refuses a second record of one nonce with different evidence", async () => {
		const fair = await playLane(() => lane.s);
		const spin = honestSpin({
			s: testLane(5).s,
			params: { risk: "classic", picks: [5] },
			stakeMicro: 100_000n,
			nonce: 1n,
			clientSeed: clientSeedOf(1),
		});
		expect(() =>
			fair.record(spin, {
				risk: "classic",
				picks: [5],
				stakeMicro: "100000",
				drawn: [],
				hitNumbers: [],
				hits: 0,
				multiplierBps: "0",
				payoutMicro: "0",
				openingBalanceMicro: "0",
				balanceMicro: "0",
				nonce: "1",
			}),
		).toThrow(/different evidence/);
	});

	it("reads r from a lane status only once the lane is closed", () => {
		const r64 = Buffer.from(lane.r).toString("base64");
		expect(kenoRevealedR({ state: "open", revealedRBase64: r64 })).toBeNull();
		expect(
			kenoRevealedR({ state: "closed", revealedRBase64: null }),
		).toBeNull();
		expect(kenoRevealedR({ state: "closed", revealedRBase64: r64 })).toEqual(
			lane.r,
		);
	});
});

/** The IndexedDB row as a map: one evidence list per lane, same write rules. */
function memoryStore(): KenoFairStore & { rows: LaneRoundEvidence[] } {
	const rows: LaneRoundEvidence[] = [];
	return {
		rows,
		load: async () => [...rows],
		async save(evidence) {
			if (!rows.some((row) => row.nonce === evidence.nonce))
				rows.push(evidence);
		},
	};
}
const freshCheck = (store: KenoFairStore) =>
	createKenoFairCheck(
		kenoFairCheckLane({
			sessionId: lane.sessionId,
			walletAddress: lane.walletAddress,
			commit: lane.commit,
		}),
		store,
	);

describe("keno Fair Check strictness (MINOR-2)", () => {
	it("never calls a lane verified while a lane round is unrecorded or the spin count is unknown", async () => {
		const fair = await playLane(() => lane.s);
		const full = fair.verify(lane.r, 4n);
		expect(full.everyLaneRoundVerified).toBe(true);
		expect(full.allRecordedRoundsOk).toBe(true);

		const missing = fair.verify(lane.r, 6n);
		expect(missing.noRecordedRoundFailed).toBe(true);
		expect(missing.everyLaneRoundVerified).toBe(false);
		expect(missing.allRecordedRoundsOk).toBe(false);

		const unknownCount = fair.verify(lane.r);
		expect(unknownCount.noRecordedRoundFailed).toBe(true);
		expect(unknownCount.allRecordedRoundsOk).toBe(false);
	});
});
describe("keno Fair Check persistence (MINOR-1)", () => {
	it("records survive a reload: a fresh check on the same store verifies every round", async () => {
		const store = memoryStore();
		const live = await playLane(() => lane.s, store);
		await Promise.resolve();
		expect(store.rows.map((row) => row.nonce)).toEqual([1n, 2n, 3n, 4n]);

		const reloaded = freshCheck(store);
		await reloaded.loaded;
		expect(reloaded.records()).toEqual(live.records());
		const result = reloaded.verify(lane.r, 4n);
		expect(result.rounds.every((round) => round.verdict === "ok")).toBe(true);
		expect(result.everyLaneRoundVerified).toBe(true);
	});

	it("a forged round still fails after a reload", async () => {
		const store = memoryStore();
		await playLane((nonce) => (nonce === 2n ? testLane(77).s : lane.s), store);
		await Promise.resolve();
		const reloaded = freshCheck(store);
		await reloaded.loaded;
		const result = reloaded.verify(lane.r, 4n);
		expect(result.rounds.find((round) => round.nonce === 2n)?.verdict).not.toBe(
			"ok",
		);
		expect(result.everyLaneRoundVerified).toBe(false);
	});

	it("ignores stored rows of another session and rows that are not keno evidence", async () => {
		const store = memoryStore();
		await playLane(() => lane.s, store);
		await Promise.resolve();
		const [first] = store.rows;
		if (first === undefined) throw new Error("no row");
		store.rows.push(
			{ ...first, nonce: 7n },
			{ ...first, nonce: 8n, intentWire: new Uint8Array([1, 2, 3]) },
		);
		const reloaded = freshCheck(store);
		await reloaded.loaded;
		expect(reloaded.records().map((record) => record.intent.nonce)).toEqual([
			1n,
			2n,
			3n,
			4n,
		]);
		const otherLane = createKenoFairCheck(
			kenoFairCheckLane({
				sessionId: lane.sessionId + 1n,
				walletAddress: lane.walletAddress,
				commit: lane.commit,
			}),
			store,
		);
		await otherLane.loaded;
		expect(otherLane.records()).toEqual([]);
	});

	it("a store that fails to load leaves the check usable and the rounds unrecorded", async () => {
		const broken: KenoFairStore = {
			load: () => Promise.reject(new Error("idb gone")),
			save: () => Promise.reject(new Error("idb gone")),
		};
		const fair = await playLane(() => lane.s, broken);
		await fair.loaded;
		expect(fair.verify(lane.r, 4n).everyLaneRoundVerified).toBe(true);
		const reloaded = freshCheck(broken);
		await reloaded.loaded;
		expect(reloaded.verify(lane.r, 4n).unrecordedNonces).toEqual([
			1n,
			2n,
			3n,
			4n,
		]);
		expect(reloaded.verify(lane.r, 4n).everyLaneRoundVerified).toBe(false);
	});
});
