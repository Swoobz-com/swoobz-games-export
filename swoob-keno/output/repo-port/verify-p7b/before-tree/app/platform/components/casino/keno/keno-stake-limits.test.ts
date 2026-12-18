/**
 * Keno ladder greying, cross-checked against the server's own catalog quote: a rung is live
 * exactly when the server would admit it on a ledger lane under the same cap (refuse policy:
 * the whole gross must fit; shared 10 USDC stake ceiling).
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
	KENO_RISKS,
	KENO_WAGER_LADDER_MICRO,
	type KenoRisk,
} from "@/lib/casino/keno/keno-math";
import {
	KENO_GAME_CODE,
	kenoGameContract,
} from "@/lib/originals/keno-game-contract";
import { ORIGINALS_MAX_STAKE_MICRO } from "@/lib/originals/round-cap/round-cap-terms";
import { OriginalsV3ClientError } from "@/lib/originals/session/session-v3-client.client";
import { v3SingleShotGame } from "@/lib/originals/session/session-v3-game-catalog.server";
import { stakeClampMultiplierBps } from "@/lib/originals/stake-clamp/stake-clamp-multiplier";
import {
	isKenoStakeRefusal,
	kenoMaxNetWinMicro,
	kenoRefusedFloor,
	kenoStakeLimits,
	kenoStakeLimitTable,
	kenoWagerAllowed,
} from "./keno-stake-limits";

const USD = 1_000_000n;
const live = (limits: ReturnType<typeof kenoStakeLimits>) =>
	limits.rungs.filter((r) => r.state === "live").map((r) => r.stakeMicro);
const picksOf = (n: number) => Array.from({ length: n }, (_, i) => i);

let saved: string | undefined;
beforeEach(() => {
	saved = process.env.REAL_OP_ORIGINALS_KENO;
	process.env.REAL_OP_ORIGINALS_KENO = "1";
});
afterEach(() => {
	if (saved === undefined) delete process.env.REAL_OP_ORIGINALS_KENO;
	else process.env.REAL_OP_ORIGINALS_KENO = saved;
});

/** The server's quote gross for a rung, through the registered v3 catalog entry. */
function quoteGross(risk: KenoRisk, n: number, stakeMicro: bigint): bigint {
	const game = v3SingleShotGame(KENO_GAME_CODE);
	if (game === null) throw new Error("keno is not registered");
	return game.quote({
		sessionId: 1n,
		nonce: 1n,
		gameCode: KENO_GAME_CODE,
		rulesHash: kenoGameContract.rulesHash,
		params: kenoGameContract.encodeParams({ risk, picks: picksOf(n) }),
		stakeMicro,
		clientSeed: new Uint8Array(32),
	}).maxPayoutMicro;
}

describe("keno stake limits", () => {
	it("greys every 1000x rung the cover cannot back (5,000 USDC cap: 0.10 to 5.00 live)", () => {
		for (const risk of ["low", "medium", "high"] as const)
			for (const n of [9, 10]) {
				const limits = kenoStakeLimits(5_000n * USD, { risk, picks: n });
				expect(live(limits)).toEqual([
					100_000n,
					250_000n,
					500_000n,
					1_000_000n,
					2_000_000n,
					5_000_000n,
				]);
				expect(limits.maxLiveStakeMicro).toBe(5_000_000n);
				const byStake = new Map(
					limits.rungs.map((r) => [r.stakeMicro, r.state]),
				);
				expect(byStake.get(10_000_000n)).toBe("cover");
				expect(byStake.get(25_000_000n)).toBe("stake_max");
				expect(byStake.get(100_000_000n)).toBe("stake_max");
			}
	});

	it("a 1000x row under a 4,999.99 USDC cap offers only up to 2.00", () => {
		const limits = kenoStakeLimits(4_999_990_000n, {
			risk: "high",
			picks: 10,
		});
		expect(limits.maxLiveStakeMicro).toBe(2_000_000n);
	});

	it("no rung above the shared 10 USDC ceiling is ever live, whatever the cap", () => {
		for (const risk of KENO_RISKS)
			for (let n = 1; n <= 10; n++) {
				const limits = kenoStakeLimits(10n ** 15n, { risk, picks: n });
				expect(live(limits).every((s) => s <= ORIGINALS_MAX_STAKE_MICRO)).toBe(
					true,
				);
				expect(limits.maxLiveStakeMicro).toBe(10_000_000n);
			}
	});

	it("live exactly when the server quote fits the cap, on every row, rung and four caps", () => {
		let compared = 0;
		for (const cap of [1n * USD, 386n * USD, 5_000n * USD, 10_000n * USD])
			for (const risk of KENO_RISKS)
				for (let n = 1; n <= 10; n++) {
					const limits = kenoStakeLimits(cap, { risk, picks: n });
					for (const rung of limits.rungs) {
						const serverAdmits =
							rung.stakeMicro <= ORIGINALS_MAX_STAKE_MICRO &&
							quoteGross(risk, n, rung.stakeMicro) <= cap;
						expect(rung.state === "live").toBe(serverAdmits);
						compared += 1;
					}
				}
		expect(compared).toBe(4 * 4 * 10 * KENO_WAGER_LADDER_MICRO.length);
	});

	it("fails closed with no cap, and stays quiet while the first read is loading", () => {
		expect(
			kenoStakeLimits(null, { risk: "classic", picks: 1 }).rungs.every(
				(r) => r.state === "unavailable",
			),
		).toBe(true);
		const loading = kenoStakeLimits(null, { risk: "classic", picks: 1 }, true);
		expect(loading.rungs.every((r) => r.state === "loading")).toBe(true);
		expect(loading.maxLiveStakeMicro).toBeNull();
		expect(
			kenoStakeLimits(0n, { risk: "classic", picks: 1 }).maxLiveStakeMicro,
		).toBeNull();
	});

	it("kenoWagerAllowed accepts only a live rung of the same row", () => {
		const limits = kenoStakeLimits(5_000n * USD, { risk: "low", picks: 10 });
		const picks = picksOf(10);
		expect(
			kenoWagerAllowed(limits, { risk: "low", picks, stakeMicro: 5_000_000n }),
		).toBe(true);
		expect(
			kenoWagerAllowed(limits, { risk: "low", picks, stakeMicro: 10_000_000n }),
		).toBe(false);
		expect(
			kenoWagerAllowed(limits, { risk: "high", picks, stakeMicro: 100_000n }),
		).toBe(false);
		expect(
			kenoWagerAllowed(limits, {
				risk: "low",
				picks: picksOf(9),
				stakeMicro: 100_000n,
			}),
		).toBe(false);
		expect(
			kenoWagerAllowed(limits, { risk: "low", picks, stakeMicro: 150_000n }),
		).toBe(false);
	});
});

describe("keno stake refusal greying (MINOR-3)", () => {
	const BIG_CAP = 1_000_000_000n * USD;
	const bps = (risk: KenoRisk, picks: number) => {
		const value = stakeClampMultiplierBps({ game: "keno", risk, picks });
		if (value === null) throw new Error("no multiplier");
		return value;
	};

	it("a spin_cap refusal closes that rung and every larger one, on every row, for the session", () => {
		const floor = kenoRefusedFloor(null, {
			risk: "classic",
			picks: 3,
			stakeMicro: 1_000_000n,
		});
		expect(floor).toBe(kenoMaxNetWinMicro(1_000_000n, bps("classic", 3)));
		let refusedRungs = 0;
		for (const risk of KENO_RISKS)
			for (let picks = 1; picks <= 10; picks++) {
				const limits = kenoStakeLimits(BIG_CAP, { risk, picks }, false, floor);
				for (const rung of limits.rungs) {
					if (rung.state === "stake_max") continue;
					const net = kenoMaxNetWinMicro(rung.stakeMicro, bps(risk, picks));
					expect(rung.state).toBe(net >= floor ? "refused" : "live");
					if (rung.state === "refused") refusedRungs++;
				}
			}
		expect(refusedRungs).toBeGreaterThan(0);
		const same = kenoStakeLimits(
			BIG_CAP,
			{ risk: "classic", picks: 3 },
			false,
			floor,
		);
		const refused = same.rungs
			.filter((r) => r.state === "refused")
			.map((r) => r.stakeMicro);
		expect(refused[0]).toBe(1_000_000n);
		expect(same.maxLiveStakeMicro).toBeLessThan(1_000_000n);
		expect(
			kenoWagerAllowed(same, {
				risk: "classic",
				picks: picksOf(3),
				stakeMicro: 1_000_000n,
			}),
		).toBe(false);
	});

	it("the floor only ever goes down", () => {
		const high = kenoRefusedFloor(null, {
			risk: "classic",
			picks: 3,
			stakeMicro: 2_000_000n,
		});
		const low = kenoRefusedFloor(high, {
			risk: "classic",
			picks: 3,
			stakeMicro: 500_000n,
		});
		expect(low < high).toBe(true);
		expect(
			kenoRefusedFloor(low, {
				risk: "classic",
				picks: 3,
				stakeMicro: 5_000_000n,
			}),
		).toBe(low);
	});

	it("the frame table drops the closed rungs and leaves the shared quote alone", () => {
		const floor = kenoRefusedFloor(null, {
			risk: "high",
			picks: 10,
			stakeMicro: 200_000n,
		});
		const before = kenoStakeLimitTable(BIG_CAP, false, null);
		const after = kenoStakeLimitTable(BIG_CAP, false, floor);
		expect(BigInt(after.high[9] ?? "0")).toBeLessThan(200_000n);
		for (const risk of KENO_RISKS)
			after[risk].forEach((max, i) => {
				expect(BigInt(max)).toBeLessThanOrEqual(BigInt(before[risk][i] ?? "0"));
			});
		// The shared quote (no floor) is unchanged by the session floor.
		expect(
			kenoStakeLimits(BIG_CAP, { risk: "high", picks: 10 }).maxLiveStakeMicro,
		).toBe(BigInt(before.high[9] ?? "0"));
	});

	it("only a stake-sized 409 refusal counts", () => {
		const refusal = (reason: "refused" | "conflict", code: string) =>
			new OriginalsV3ClientError(
				reason,
				null,
				code as ConstructorParameters<typeof OriginalsV3ClientError>[2],
			);
		expect(isKenoStakeRefusal(refusal("refused", "wager_unavailable"))).toBe(
			true,
		);
		expect(isKenoStakeRefusal(refusal("refused", "cap_below_stake"))).toBe(
			true,
		);
		expect(isKenoStakeRefusal(refusal("refused", "stake_above_max"))).toBe(
			true,
		);
		expect(isKenoStakeRefusal(refusal("conflict", "wager_unavailable"))).toBe(
			false,
		);
		expect(isKenoStakeRefusal(new OriginalsV3ClientError("timeout"))).toBe(
			false,
		);
		expect(isKenoStakeRefusal(new Error("refused"))).toBe(false);
	});
});
