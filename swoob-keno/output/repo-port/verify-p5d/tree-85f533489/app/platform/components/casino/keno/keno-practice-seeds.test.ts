import { describe, expect, it } from "vitest";
import { refCell, refDraw } from "@/lib/originals/keno-reference.test-support";
import { bytesToHex } from "@/lib/originals/session/session-bytes";
import {
	createKenoPracticeSeeds,
	createKenoPracticeTransport,
	KENO_PRACTICE_SHORT_COPY,
	KENO_PRACTICE_UNAVAILABLE_COPY,
	kenoPracticeSeedAt,
} from "./keno-practice-seeds";

/** A secure context whose random source always fills the same bytes. */
const fixedContext = (fill: number) => ({
	isSecureContext: true,
	crypto: {
		getRandomValues<T extends ArrayBufferView | null>(array: T): T {
			if (array !== null)
				new Uint8Array(array.buffer, array.byteOffset, array.byteLength).fill(
					fill,
				);
			return array;
		},
	} as Pick<Crypto, "getRandomValues">,
});

const WAGER = {
	risk: "medium" as const,
	picks: [7, 3, 22, 31],
	stakeMicro: 1_000_000n,
};

describe("keno practice seeds", () => {
	it("are deterministic under one prefix and differ by sequence and prefix", () => {
		const a = createKenoPracticeSeeds(fixedContext(9));
		const b = createKenoPracticeSeeds(fixedContext(9));
		const c = createKenoPracticeSeeds(fixedContext(10));
		const seqA = [a(), a(), a()];
		const seqB = [b(), b(), b()];
		expect(seqA).toEqual(seqB);
		expect(seqA[0]).toEqual(kenoPracticeSeedAt("09".repeat(16), 1n));
		expect(bytesToHex(seqA[0]?.outcomeSeed ?? new Uint8Array())).not.toBe(
			bytesToHex(seqA[1]?.outcomeSeed ?? new Uint8Array()),
		);
		expect(c()).not.toEqual(seqA[0]);
	});

	it("refuse an insecure context or a missing random source", () => {
		expect(() =>
			createKenoPracticeSeeds({ ...fixedContext(1), isSecureContext: false }),
		).toThrow(KENO_PRACTICE_UNAVAILABLE_COPY);
		expect(() => createKenoPracticeSeeds({ isSecureContext: true })).toThrow(
			KENO_PRACTICE_UNAVAILABLE_COPY,
		);
	});
});

describe("keno practice transport", () => {
	it("plays the contract draw and pay table on its local seeds, identically on replay", async () => {
		const one = createKenoPracticeTransport(() =>
			createKenoPracticeSeeds(fixedContext(4)),
		);
		const two = createKenoPracticeTransport(() =>
			createKenoPracticeSeeds(fixedContext(4)),
		);
		const roundsOne = [];
		const roundsTwo = [];
		for (let i = 0; i < 25; i++) {
			roundsOne.push(await one.play(WAGER));
			roundsTwo.push(await two.play(WAGER));
		}
		expect(roundsOne).toEqual(roundsTwo);
		// every round equals the independent reference draw and frozen-source cell
		let credits = 1_000_000_000n;
		for (const [i, round] of roundsOne.entries()) {
			const seed = kenoPracticeSeedAt("04".repeat(16), BigInt(i + 1));
			const drawn = refDraw(
				bytesToHex(seed.outcomeSeed),
				bytesToHex(seed.clientSeed),
				[3, 7, 22, 31],
			);
			expect(round.drawn).toEqual(drawn);
			const hits = drawn.filter((n) => [3, 7, 22, 31].includes(n)).length;
			const payout = (1_000_000n * refCell("medium", 4, hits)) / 10_000n;
			expect(round.payoutMicro).toBe(payout.toString());
			credits = credits - 1_000_000n + payout;
			expect(round.balanceMicro).toBe(credits.toString());
			expect(round.nonce).toBeNull();
		}
		expect(one.currency).toBe("practice");
		expect(one.balanceMicro()).toBe(credits.toString());
	});

	it("refuses a stake above the practice credits and touches no seed for it", async () => {
		let made = 0;
		const transport = createKenoPracticeTransport(() => {
			made += 1;
			return createKenoPracticeSeeds(fixedContext(2));
		}, 50_000n);
		await expect(
			transport.play({ ...WAGER, stakeMicro: 100_000n }),
		).rejects.toThrow(KENO_PRACTICE_SHORT_COPY);
		expect(made).toBe(0);
		expect(transport.balanceMicro()).toBe("50000");
	});
});
