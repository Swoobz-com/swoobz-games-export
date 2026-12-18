/**
 * VERIFIER PROBE (read-only, deleted after the run): a refused stake floor can only CLOSE rungs.
 * For every (risk, picks) row and a grid of caps and floors the live stake with a floor is <= the
 * live stake without one, is itself a ladder rung, and never exceeds the cap-derived maximum.
 */
import { expect, it } from "vitest";
import { assertKenoLadderStake } from "@/lib/originals/keno-game-contract";
import { KENO_RISKS } from "@/lib/casino/keno/keno-math";
import {
	kenoRefusedFloor,
	kenoStakeLimitTable,
} from "./keno-stake-limits";

const CAPS = [
	null,
	1_000_000n,
	50_000_000n,
	1_000_000_000n,
	250_000_000_000n,
] as const;
const FLOORS = [
	0n,
	1n,
	1_000n,
	5_000_000n,
	99_000_000n,
	10_000_000_000n,
	99_999_999_999_999_999_999n,
] as const;

it("a floor only ever closes rungs, and every live rung is a ladder stake", () => {
	for (const cap of CAPS) {
		const open = kenoStakeLimitTable(cap, false, null);
		for (const floor of FLOORS) {
			const closed = kenoStakeLimitTable(cap, false, floor);
			for (const risk of KENO_RISKS)
				for (let i = 0; i < 10; i++) {
					const a = BigInt(open[risk][i] as string);
					const b = BigInt(closed[risk][i] as string);
					expect(b, `${risk}/${i + 1} cap=${cap} floor=${floor}`).toBeLessThanOrEqual(a);
					if (b > 0n) expect(() => assertKenoLadderStake(b)).not.toThrow();
				}
		}
	}
});

it("the floor from a refusal closes that rung and leaves no larger live rung on any row", () => {
	const cap = 1_000_000_000n;
	for (const risk of KENO_RISKS)
		for (let picks = 1; picks <= 10; picks++) {
			const open = kenoStakeLimitTable(cap, false, null);
			const stake = BigInt(open[risk][picks - 1] as string);
			if (stake === 0n) continue;
			const floor = kenoRefusedFloor(null, { risk, picks, stakeMicro: stake });
			const closed = kenoStakeLimitTable(cap, false, floor);
			expect(
				BigInt(closed[risk][picks - 1] as string),
				`${risk}/${picks} refused ${stake}`,
			).toBeLessThan(stake);
		}
});

it("a loading table is null-equivalent (no rung) whatever the floor", () => {
	const loading = kenoStakeLimitTable(null, true, 5_000_000n);
	for (const risk of KENO_RISKS)
		expect(loading[risk]).toEqual(Array.from({ length: 10 }, () => "0"));
});
