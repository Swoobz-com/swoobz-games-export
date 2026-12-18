/**
 * VERIFIER PROBE (read-only, deleted after the run) phase 4c: the write-side clamp on the
 * refused stake floor can only close rungs, is unreachable from the real refusal path, and a
 * stored bound can never raise a stored floor.
 */
import { expect, it } from "vitest";
import { KENO_RISKS } from "@/lib/casino/keno/keno-math";
import { kenoRowMaxMultiplierBps } from "@/lib/originals/keno-game-contract";
import {
	KENO_LADDER,
	kenoMaxNetWinMicro,
	kenoRefusedFloor,
	kenoStakeLimitTable,
} from "./keno-stake-limits";

const BOUND = 999_999_999_999n;
const CAPS = [null, 1_000_000n, 50_000_000n, 1_000_000_000n, 250_000_000_000n];

it("the largest net win any ladder rung on any row can take stays under the clamp bound", () => {
	let max = 0n;
	let zeroRows = 0;
	for (const risk of KENO_RISKS)
		for (let picks = 1; picks <= 10; picks++) {
			const bps = kenoRowMaxMultiplierBps(risk, picks);
			if (bps === null) continue;
			if (bps === 10_000n) zeroRows++;
			for (const stake of KENO_LADDER) {
				const net = kenoMaxNetWinMicro(stake, bps);
				if (net > max) max = net;
				const floor = kenoRefusedFloor(null, { risk, picks, stakeMicro: stake });
				expect(floor).toBe(net);
			}
		}
	console.log(
		`max reachable net win = ${max} micro; bound = ${BOUND}; rows with top cell 1.0x = ${zeroRows}`,
	);
	expect(max).toBeLessThan(BOUND);
});

it("clamping a floor above the bound closes at least as many rungs as the unclamped floor", () => {
	const over = [BOUND + 1n, 10n ** 15n, 10n ** 19n, 10n ** 30n];
	for (const cap of CAPS)
		for (const floor of over) {
			const clamped = kenoStakeLimitTable(cap, false, BOUND);
			const raw = kenoStakeLimitTable(cap, false, floor);
			for (const risk of KENO_RISKS)
				for (let i = 0; i < 10; i++)
					expect(
						BigInt(clamped[risk][i] as string),
						`${risk}/${i + 1} cap=${cap} floor=${floor}`,
					).toBeLessThanOrEqual(BigInt(raw[risk][i] as string));
		}
});

it("the bound is behaviourally identical to no floor, and floor 0 closes every rung", () => {
	for (const cap of CAPS) {
		expect(kenoStakeLimitTable(cap, false, BOUND)).toEqual(
			kenoStakeLimitTable(cap, false, null),
		);
		const zero = kenoStakeLimitTable(cap, false, 0n);
		for (const risk of KENO_RISKS) expect(zero[risk].join()).toBe("0".repeat(1).padEnd(1, "0") + ",0".repeat(9));
	}
});

it("every valid stored floor is <= the bound, so the bound can never raise a stored floor", () => {
	const FLOOR_TEXT = /^[1-9][0-9]{0,11}$/u;
	for (const text of ["1", "999999999999", "100000", "50000000"])
		expect(FLOOR_TEXT.test(text) && BigInt(text) <= BOUND).toBe(true);
	for (const text of ["1000000000000", "99999999999999999999", "0", "01"])
		expect(FLOOR_TEXT.test(text)).toBe(false);
});
