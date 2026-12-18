import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import {
	KENO_RISKS,
	KENO_WAGER_LADDER_MICRO,
} from "@/lib/casino/keno/keno-math";
import type { KenoParams } from "@/lib/originals/keno-game-contract";
import { kenoWagerParams } from "./keno-round-transport";
import {
	honestSpin,
	referenceRound,
	testLane,
	withPayout,
	withReceiptFields,
} from "./keno-spin.test-support";
import {
	createKenoUsdcTransport,
	KENO_HALTED_COPY,
	KENO_RETRY_SAME_COPY,
	KENO_REVIEW_COPY,
	type KenoSessionPort,
	type KenoVerifiedSpin,
	kenoPlaybackFromVerifiedSpin,
} from "./keno-usdc-transport";

const { s } = testLane();

/** A session port whose server answers with `answer(input, nonce)`; counts every spin call. */
function port(
	answer: (
		params: Uint8Array,
		stakeMicro: bigint,
		nonce: bigint,
	) => KenoVerifiedSpin,
) {
	let nonce = 0n;
	const spin = vi.fn(async (input: Parameters<KenoSessionPort["spin"]>[0]) => {
		nonce += 1n;
		const verified = answer(input.params, input.stakeMicro, nonce);
		await input.verifyOutcome(verified);
		return verified;
	});
	return { spin, getBalanceMicro: () => 100_000_000n };
}

function paramsFrom(bytes: Uint8Array): KenoParams {
	const risk = KENO_RISKS[bytes[1] ?? -1];
	if (risk === undefined) throw new Error("bad risk byte");
	return { risk, picks: Array.from(bytes.subarray(3)) };
}

const seedFor = (nonce: bigint) => {
	const c = new Uint8Array(32).fill(0x33);
	new DataView(c.buffer).setUint32(0, Number(nonce));
	return c;
};

const honestPort = () =>
	port((params, stakeMicro, nonce) =>
		honestSpin({
			s,
			params: paramsFrom(params),
			stakeMicro,
			nonce,
			clientSeed: seedFor(nonce),
		}),
	);

describe("keno USDC transport replay", () => {
	it("rebuilds draw, hits, multiplier and payout equal to the receipt on 240 rounds", async () => {
		let checked = 0;
		for (const risk of KENO_RISKS)
			for (let n = 1; n <= 10; n++)
				for (const [i, stakeMicro] of KENO_WAGER_LADDER_MICRO.slice(
					0,
					6,
				).entries()) {
					const picks = Array.from({ length: n }, (_, k) => (k * 7 + i) % 40);
					const params = kenoWagerParams({ risk, picks, stakeMicro });
					const nonce = BigInt(checked + 1);
					const clientSeed = seedFor(nonce);
					const spin = honestSpin({
						s,
						params,
						stakeMicro,
						nonce,
						clientSeed,
					});
					const playback = kenoPlaybackFromVerifiedSpin(spin);
					const ref = referenceRound(s, clientSeed, nonce, params, stakeMicro);
					expect(playback.drawn).toEqual(ref.drawn);
					expect(playback.payoutMicro).toBe(ref.payoutMicro.toString());
					expect(playback.payoutMicro).toBe(
						spin.receipt.fields.payoutMicro.toString(),
					);
					expect(playback.hits).toBe(
						ref.drawn.filter((d) => params.picks.includes(d)).length,
					);
					expect(playback.hitNumbers).toEqual(
						ref.drawn.filter((d) => params.picks.includes(d)),
					);
					expect(playback.nonce).toBe(nonce.toString());
					checked += 1;
				}
		expect(checked).toBe(240);
	});

	it("plays one round through the port and returns the replayed playback", async () => {
		const p = honestPort();
		const transport = createKenoUsdcTransport(p);
		const round = await transport.play({
			risk: "medium",
			picks: [30, 2, 17],
			stakeMicro: 1_000_000n,
		});
		expect(p.spin).toHaveBeenCalledTimes(1);
		expect(round.picks).toEqual([2, 17, 30]);
		const ref = referenceRound(
			s,
			seedFor(1n),
			1n,
			{ risk: "medium", picks: [2, 17, 30] },
			1_000_000n,
		);
		expect(round.drawn).toEqual(ref.drawn);
		expect(round.payoutMicro).toBe(ref.payoutMicro.toString());
	});

	it("uses the shared contract mapping only: no draw or pay table of its own", () => {
		const source = readFileSync(
			fileURLToPath(new URL("./keno-usdc-transport.ts", import.meta.url)),
			"utf8",
		);
		expect(source).toContain("kenoPayoutFromOutcomeSeed");
		expect(source).not.toMatch(/keno-draw|keno-math|kenoDrawRound/u);
		expect(source).not.toMatch(/kenoMultiplierBps|kenoSettlePayoutMicro/u);
	});
});

describe("keno USDC transport halts on a receipt that differs from the replay", () => {
	const wager = { risk: "low" as const, picks: [4, 9], stakeMicro: 500_000n };

	it("a tampered payout halts this round and every later wager", async () => {
		const p = port((params, stakeMicro, nonce) => {
			const spin = honestSpin({
				s,
				params: paramsFrom(params),
				stakeMicro,
				nonce,
				clientSeed: seedFor(nonce),
			});
			return withPayout(spin, spin.receipt.fields.payoutMicro + 1n);
		});
		const transport = createKenoUsdcTransport(p);
		await expect(transport.play(wager)).rejects.toThrow(KENO_REVIEW_COPY);
		await expect(transport.play(wager)).rejects.toThrow(KENO_HALTED_COPY);
		expect(p.spin).toHaveBeenCalledTimes(1);
	});

	it("a forged seed, a capped receipt, a foreign game, an off-ladder stake, a payout field or a balance each halt", () => {
		const base = honestSpin({
			s,
			params: { risk: "high", picks: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] },
			stakeMicro: 100_000n,
			nonce: 1n,
			clientSeed: seedFor(1n),
		});
		const forgedSeed = { ...base, outcomeSeed: new Uint8Array(32).fill(1) };
		const capped = { ...base, payoutCap: { capMicro: 1n, rawPayoutMicro: 2n } };
		const foreign = { ...base, intent: { ...base.intent, gameCode: "yureii" } };
		const offLadder = withReceiptFields(
			{ ...base, intent: { ...base.intent, stakeMicro: 100_001n } },
			{ stakeMicro: 100_001n },
		);
		// only the signed payout field changes; the balances still match the honest replay
		const payoutFieldOnly = withReceiptFields(base, {
			payoutMicro: base.receipt.fields.payoutMicro + 1n,
		});
		// the balances agree with a larger payout; the payout field is honest
		const balancesOnly = withReceiptFields(
			{ ...base, closingBalanceMicro: base.closingBalanceMicro + 1n },
			{ balanceMicro: base.closingBalanceMicro + 1n },
		);
		expect(() => kenoPlaybackFromVerifiedSpin(base)).not.toThrow();
		for (const bad of [
			forgedSeed,
			capped,
			foreign,
			offLadder,
			payoutFieldOnly,
			balancesOnly,
		])
			expect(() => kenoPlaybackFromVerifiedSpin(bad)).toThrow(KENO_REVIEW_COPY);
	});

	it("a receipt for a different wager than the one asked halts", async () => {
		const p = port((_params, _stake, nonce) =>
			honestSpin({
				s,
				params: { risk: "low", picks: [4, 9, 12] },
				stakeMicro: 500_000n,
				nonce,
				clientSeed: seedFor(nonce),
			}),
		);
		const transport = createKenoUsdcTransport(p);
		await expect(transport.play(wager)).rejects.toThrow(KENO_REVIEW_COPY);
		await expect(transport.play(wager)).rejects.toThrow(KENO_HALTED_COPY);
	});
});

describe("keno USDC transport: one flight per wager", () => {
	it("a retry of the same wager joins the open flight (picks in any order)", async () => {
		let release: (() => void) | undefined;
		const gate = new Promise<void>((resolve) => {
			release = resolve;
		});
		const spin = vi.fn(
			async (input: Parameters<KenoSessionPort["spin"]>[0]) => {
				await gate;
				const verified = honestSpin({
					s,
					params: paramsFrom(input.params),
					stakeMicro: input.stakeMicro,
					nonce: 1n,
					clientSeed: seedFor(1n),
				});
				await input.verifyOutcome(verified);
				return verified;
			},
		);
		const transport = createKenoUsdcTransport({
			spin,
			getBalanceMicro: () => 1n,
		});
		const first = transport.play({
			risk: "classic",
			picks: [5, 1],
			stakeMicro: 250_000n,
		});
		const again = transport.play({
			risk: "classic",
			picks: [1, 5],
			stakeMicro: 250_000n,
		});
		expect(again).toBe(first);
		await expect(
			transport.play({ risk: "classic", picks: [1, 5], stakeMicro: 500_000n }),
		).rejects.toThrow(KENO_RETRY_SAME_COPY);
		release?.();
		const [a, b] = await Promise.all([first, again]);
		expect(a).toBe(b);
		expect(spin).toHaveBeenCalledTimes(1);
	});

	it("after a lost response the same wager is retried under the same request id", async () => {
		const spin = vi
			.fn()
			.mockRejectedValueOnce(new Error("Connection lost"))
			.mockImplementation(
				async (input: Parameters<KenoSessionPort["spin"]>[0]) => {
					const verified = honestSpin({
						s,
						params: paramsFrom(input.params),
						stakeMicro: input.stakeMicro,
						nonce: 1n,
						clientSeed: seedFor(1n),
					});
					await input.verifyOutcome(verified);
					return verified;
				},
			);
		const transport = createKenoUsdcTransport({
			spin,
			getBalanceMicro: () => 1n,
		});
		const wager = {
			risk: "medium" as const,
			picks: [8],
			stakeMicro: 1_000_000n,
		};
		await expect(transport.play(wager)).rejects.toThrow("Connection lost");
		await expect(
			transport.play({ ...wager, stakeMicro: 2_000_000n }),
		).rejects.toThrow(KENO_RETRY_SAME_COPY);
		await transport.play(wager);
		expect(spin).toHaveBeenCalledTimes(2);
		expect(spin.mock.calls[0]?.[0].requestId).toBe(
			spin.mock.calls[1]?.[0].requestId,
		);
	});

	it("signs nothing for an off-ladder stake or a bad pick set", async () => {
		const p = honestPort();
		const transport = createKenoUsdcTransport(p);
		await expect(
			transport.play({ risk: "low", picks: [3], stakeMicro: 150_000n }),
		).rejects.toThrow(/ladder/);
		await expect(
			transport.play({ risk: "low", picks: [3, 3], stakeMicro: 100_000n }),
		).rejects.toThrow();
		await expect(
			transport.play({ risk: "low", picks: [40], stakeMicro: 100_000n }),
		).rejects.toThrow();
		expect(p.spin).not.toHaveBeenCalled();
	});
});
