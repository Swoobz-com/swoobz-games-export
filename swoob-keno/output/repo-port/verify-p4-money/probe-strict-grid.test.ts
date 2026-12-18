/** TEMP independent verifier probe (swoobz-casino-fairness-qa, d-20261109T142146-95ee66). DELETE AFTER RUN. */
import { describe, expect, it } from "vitest";
import { KENO_WAGER_LADDER_MICRO } from "@/lib/casino/keno/keno-math";
import {
	deriveSessionSeed,
	sessionCommit,
} from "@/lib/originals/session/session-seed";
import { ORIGINALS_MAX_STAKE_MICRO } from "@/lib/originals/round-cap/round-cap-terms";
import { stakeClampMultiplierBps } from "@/lib/originals/stake-clamp/stake-clamp-multiplier";
import { verifyKenoClosedLane as MUTANT } from "./__p4mut__/keno-fair-check.mutant";
import { kenoFairCheckLane, verifyKenoClosedLane } from "./keno-fair-check";
import { kenoFairClosedView } from "./keno-fair-view";
import {
	kenoMaxNetWinMicro,
	kenoRefusedFloor,
	kenoStakeLimits,
	kenoStakeLimitTable,
	kenoWagerAllowed,
} from "./keno-stake-limits";

const RISKS = ["classic", "low", "medium", "high"] as const;
const WALLET = "11111111111111111111111111111111";

function lane(sessionId: bigint, r: Uint8Array) {
	const player = new Uint8Array(32);
	const s = deriveSessionSeed({ r, sessionId, player });
	return {
		lane: kenoFairCheckLane({
			sessionId,
			walletAddress: WALLET,
			commit: sessionCommit(s),
		}),
		r,
	};
}

describe("MINOR-2: the strict verdict, and the phase-3 mutant it replaced", () => {
	const fixture = lane(7n, new Uint8Array(32).fill(9));
	const args = { ...fixture, records: [], lastSpinNonce: 2n };

	it("the lane commit really opens with the revealed r (so only strictness is under test)", () => {
		expect(verifyKenoClosedLane(args).commitMatches).toBe(true);
	});
	it("a lane with two unrecorded spins is NOT verified and NOT allRecordedRoundsOk", () => {
		const out = verifyKenoClosedLane(args);
		expect(out.unrecordedNonces).toEqual([1n, 2n]);
		expect(out.noRecordedRoundFailed).toBe(true);
		expect(out.everyLaneRoundVerified).toBe(false);
		expect(out.allRecordedRoundsOk).toBe(false);
	});
	it("MUST-FAIL: the phase-3 alias would have called that same lane allRecordedRoundsOk", () => {
		expect(MUTANT(args).allRecordedRoundsOk).toBe(true);
		expect(verifyKenoClosedLane(args).allRecordedRoundsOk).toBe(false);
	});
	it("an unknown spin count is never verified either", () => {
		const out = verifyKenoClosedLane({ ...fixture, records: [] });
		expect(out.allRecordedRoundsOk).toBe(false);
		expect(out.everyLaneRoundVerified).toBe(false);
	});
	it("the sheet says PARTIAL and names the rounds it does not hold", () => {
		const view = kenoFairClosedView("ab", verifyKenoClosedLane(args));
		const text = view.lines.map((l) => `${l.label}|${l.value}`).join("\n");
		expect(text).toMatch(/re-derived\|PARTIAL/);
		expect(text).toMatch(/NOT RECORDED\|round 1, 2/);
		expect(text).not.toMatch(/MATCH, all/);
	});
	it("a bad r fails the whole lane whatever the records say", () => {
		const out = verifyKenoClosedLane({
			lane: fixture.lane,
			r: new Uint8Array(32).fill(8),
			records: [],
			lastSpinNonce: 0n,
		});
		expect(out.commitMatches).toBe(false);
		expect(out.allRecordedRoundsOk).toBe(false);
		expect(
			kenoFairClosedView("ab", out)
				.lines.map((l) => l.value)
				.join("\n"),
		).toMatch(/MISMATCH, the revealed secret does not match the lock/);
	});
});

describe("MINOR-3: greying closes the refused rung and nothing below it", () => {
	const CAPS = [null, 0n, 1n, 500_000_000n, 1_000_000_000n, 5_000_000_000n, 10_000_000_000n, 10n ** 15n];

	it("with no refusal, live is exactly cap-fit and under the shared ceiling, derived here", () => {
		for (const cap of CAPS)
			for (const risk of RISKS)
				for (let picks = 1; picks <= 10; picks++) {
					const maxBps = stakeClampMultiplierBps({ game: "keno", risk, picks });
					const got = kenoStakeLimits(cap, { risk, picks });
					for (const rung of got.rungs) {
						const fits =
							cap !== null &&
							maxBps !== null &&
							maxBps > 0n &&
							rung.stakeMicro <= ORIGINALS_MAX_STAKE_MICRO &&
							(rung.stakeMicro * maxBps) / 10_000n <= cap;
						expect(rung.state === "live", `${risk}/${picks}/${rung.stakeMicro}/${cap}`).toBe(fits);
					}
				}
	});

	it("the live rungs are a prefix of the ladder, so one maximum describes them", () => {
		for (const cap of CAPS)
			for (const floor of [null, 0n, 1n, 1_000_000n, 99_000_000n, 10n ** 12n])
				for (const risk of RISKS)
					for (let picks = 1; picks <= 10; picks++) {
						const states = kenoStakeLimits(cap, { risk, picks }, false, floor).rungs.map((r) => r.state);
						const lastLive = states.lastIndexOf("live");
						if (lastLive >= 0)
							expect(states.slice(0, lastLive + 1).every((s) => s === "live"), `${risk}/${picks}/${cap}/${floor}`).toBe(true);
					}
	});

	it("a refusal closes that rung and every rung with an equal or larger possible win, on every row", () => {
		const cap = 10n ** 15n; // every rung cap-fits, so only the refusal can close one
		for (const risk of RISKS)
			for (let picks = 1; picks <= 10; picks++)
				for (const refused of KENO_WAGER_LADDER_MICRO) {
					if (refused > ORIGINALS_MAX_STAKE_MICRO) continue;
					const floor = kenoRefusedFloor(null, { risk, picks, stakeMicro: refused });
					const after = kenoStakeLimits(cap, { risk, picks }, false, floor);
					const refusedRung = after.rungs.find((r) => r.stakeMicro === refused);
					expect(refusedRung?.state, `refused rung still open ${risk}/${picks}/${refused}`).toBe("refused");
					const maxBps = stakeClampMultiplierBps({ game: "keno", risk, picks });
					if (maxBps === null) continue;
					for (const rung of after.rungs) {
						const closedByRefusal = kenoMaxNetWinMicro(rung.stakeMicro, maxBps) >= floor;
						if (rung.stakeMicro <= ORIGINALS_MAX_STAKE_MICRO)
							expect(rung.state === "refused", `${risk}/${picks}/${refused}/${rung.stakeMicro}`).toBe(closedByRefusal);
					}
					// Nothing below the refused rung's win is taken away: the smallest rung stays live
					// unless its own largest win reaches the floor.
					const smallest = after.rungs[0];
					if (kenoMaxNetWinMicro(KENO_WAGER_LADDER_MICRO[0] as bigint, maxBps) < floor)
						expect(smallest?.state, `${risk}/${picks}/${refused}`).toBe("live");
				}
	});

	it("the floor only ever goes down, over every order of refusals", () => {
		let floor: bigint | null = null;
		const seen: bigint[] = [];
		for (const risk of RISKS)
			for (let picks = 10; picks >= 1; picks--)
				for (const stakeMicro of [...KENO_WAGER_LADDER_MICRO].reverse()) {
					floor = kenoRefusedFloor(floor, { risk, picks, stakeMicro });
					seen.push(floor);
				}
		for (let i = 1; i < seen.length; i++)
			expect(seen[i] as bigint <= (seen[i - 1] as bigint)).toBe(true);
	});

	it("the frame table is exactly the largest live rung of each row, and 0 when none", () => {
		for (const cap of CAPS)
			for (const floor of [null, 0n, 1_000_000n, 10n ** 12n]) {
				const table = kenoStakeLimitTable(cap, false, floor);
				for (const risk of RISKS)
					for (let picks = 1; picks <= 10; picks++) {
						const limits = kenoStakeLimits(cap, { risk, picks }, false, floor);
						expect(table[risk]?.[picks - 1]).toBe((limits.maxLiveStakeMicro ?? 0n).toString());
						if (limits.maxLiveStakeMicro !== null)
							expect(kenoWagerAllowed(limits, { risk, picks: Array.from({ length: picks }, (_, i) => i), stakeMicro: limits.maxLiveStakeMicro })).toBe(true);
					}
			}
	});

	it("a zero floor closes the whole ladder: no rung is offered after a refusal of the smallest win", () => {
		const table = kenoStakeLimitTable(10n ** 15n, false, 0n);
		for (const risk of RISKS) expect(table[risk]).toEqual(Array(10).fill("0"));
	});

	it("a refusal never RAISES a row maximum", () => {
		for (const cap of CAPS) {
			const before = kenoStakeLimitTable(cap, false, null);
			for (const floor of [0n, 1n, 1_000_000n, 10n ** 12n]) {
				const after = kenoStakeLimitTable(cap, false, floor);
				for (const risk of RISKS)
					for (let i = 0; i < 10; i++)
						expect(BigInt(after[risk]?.[i] ?? "0") <= BigInt(before[risk]?.[i] ?? "0"), `${risk}/${i}/${cap}/${floor}`).toBe(true);
			}
		}
	});
});
