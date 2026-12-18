/**
 * VERIFIER PROBE (read-only, deleted after the run) phase 4d: what a stored floor of 0 means to
 * the consumer, whether a real refusal can ever produce 0, and whether the corrected clamp
 * comment is accurate.
 */
import { describe, expect, it } from "vitest";
import { KENO_RISKS } from "@/lib/casino/keno/keno-math";
import { ORIGINALS_MAX_STAKE_MICRO } from "@/lib/originals/round-cap/round-cap-terms";
import { stakeClampMultiplierBps } from "@/lib/originals/stake-clamp/stake-clamp-multiplier";
import {
	kenoMaxNetWinMicro,
	kenoRefusedFloor,
	kenoStakeLimits,
	kenoStakeLimitTable,
} from "./keno-stake-limits";

const CAPS = [
	1_000_000n,
	50_000_000n,
	1_000_000_000n,
	100_000_000_000n,
	10n ** 15n,
];
const FLOOR_MAX_MICRO = 999_999_999_999n;

describe("a stored refused floor of 0", () => {
	it("greys every rung of every row at every cap", () => {
		const live: string[] = [];
		for (const cap of CAPS) {
			const table = kenoStakeLimitTable(cap, false, 0n);
			for (const risk of KENO_RISKS)
				for (let i = 0; i < 10; i++) {
					if (table[risk][i] !== "0")
						live.push(`${cap} ${risk}/${i + 1}=${table[risk][i]}`);
					const limits = kenoStakeLimits(cap, { risk, picks: i + 1 }, false, 0n);
					expect(limits.maxLiveStakeMicro, `${cap} ${risk}/${i + 1}`).toBe(null);
					for (const rung of limits.rungs)
						if (rung.state === "live")
							live.push(`rung ${cap} ${risk}/${i + 1} ${rung.stakeMicro}`);
				}
		}
		expect(live).toEqual([]);
	});

	it("is never raised by a later, larger refusal", () => {
		for (const risk of KENO_RISKS)
			for (let i = 0; i < 10; i++)
				for (const stake of [100_000n, 1_000_000n, ORIGINALS_MAX_STAKE_MICRO])
					expect(
						kenoRefusedFloor(0n, {
							risk,
							picks: i + 1,
							stakeMicro: stake,
						}),
					).toBe(0n);
	});

	it("is never produced by a real refusal: no playable row has a top cell of 1.0x", () => {
		const tops: string[] = [];
		const zeroNet: string[] = [];
		for (const risk of KENO_RISKS)
			for (let i = 0; i < 10; i++) {
				const bps = stakeClampMultiplierBps({
					game: "keno",
					risk,
					picks: i + 1,
				});
				expect(bps, `${risk}/${i + 1}`).not.toBe(null);
				if (bps === null) continue;
				tops.push(`${risk}/${i + 1}=${bps}`);
				if (bps <= 10_000n) zeroNet.push(`${risk}/${i + 1}=${bps}`);
				// Every ladder stake on every row gives a net win above 0.
				for (const stake of [100_000n, 1_000_000n, ORIGINALS_MAX_STAKE_MICRO])
					if (kenoMaxNetWinMicro(stake, bps) <= 0n)
						zeroNet.push(`net ${risk}/${i + 1} ${stake}`);
			}
		expect(tops).toHaveLength(KENO_RISKS.length * 10);
		expect(zeroNet).toEqual([]);
	});
});

describe("the corrected clamp comment", () => {
	it("is accurate: the largest reachable net win is far below the bound", () => {
		let maxBpsSeen = 0n;
		for (const risk of KENO_RISKS)
			for (let i = 0; i < 10; i++) {
				const bps = stakeClampMultiplierBps({
					game: "keno",
					risk,
					picks: i + 1,
				});
				if (bps !== null && bps > maxBpsSeen) maxBpsSeen = bps;
			}
		const maxNet = kenoMaxNetWinMicro(ORIGINALS_MAX_STAKE_MICRO, maxBpsSeen);
		// eslint-disable-next-line no-console
		console.log(
			`maxBps=${maxBpsSeen} maxReachableNet=${maxNet} bound=${FLOOR_MAX_MICRO} ratio=${FLOOR_MAX_MICRO / maxNet}`,
		);
		expect(maxNet).toBeLessThan(FLOOR_MAX_MICRO);
		// "closes no extra rung": at the bound every row is still fully live where the cap allows.
		for (const cap of CAPS) {
			const bounded = kenoStakeLimitTable(cap, false, FLOOR_MAX_MICRO);
			const none = kenoStakeLimitTable(cap, false, null);
			expect(bounded).toEqual(none);
		}
	});

	it("a floor can only restrict: table(floor) <= table(null), cellwise", () => {
		const floors = [
			0n,
			1n,
			100_000n,
			9_000_000n,
			99_900_000_000n,
			FLOOR_MAX_MICRO,
		];
		for (const cap of CAPS) {
			const none = kenoStakeLimitTable(cap, false, null);
			for (const floor of floors) {
				const table = kenoStakeLimitTable(cap, false, floor);
				for (const risk of KENO_RISKS)
					for (let i = 0; i < 10; i++) {
						const cell = table[risk][i];
						const base = none[risk][i];
						expect(typeof cell).toBe("string");
						expect(typeof base).toBe("string");
						expect(
							BigInt(cell ?? "-1") <= BigInt(base ?? "-1"),
							`${cap} ${floor} ${risk}/${i + 1}`,
						).toBe(true);
					}
			}
		}
	});
});
