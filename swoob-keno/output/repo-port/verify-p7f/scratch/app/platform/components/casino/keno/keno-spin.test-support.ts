/**
 * Test-only: verified keno spins as the shared session client hands them over, built by an
 * honest server from a session seed s. Every expected payout comes from the independent
 * node:crypto reference (keno-reference.test-support.ts), never from the production resolver.
 */
import { PublicKey } from "@solana/web3.js";
import type { KenoParams } from "@/lib/originals/keno-game-contract";
import { kenoGameContract } from "@/lib/originals/keno-game-contract";
import {
	refDraw,
	refPayout,
	refSeedHex,
} from "@/lib/originals/keno-reference.test-support";
import { hexToBytes } from "@/lib/originals/session/session-bytes";
import {
	deriveSessionSeed,
	sessionCommit,
} from "@/lib/originals/session/session-seed";
import type { KenoVerifiedSpin } from "./keno-usdc-transport";

export const TEST_SESSION_ID = 9n;

/** A lane identity: r, the wallet, s and the commit, as the open terms would carry them. */
export function testLane(fill = 11) {
	const r = new Uint8Array(32).fill(fill);
	const playerBytes = new Uint8Array(32).fill(fill + 1);
	const walletAddress = new PublicKey(playerBytes).toBase58();
	const s = deriveSessionSeed({
		r,
		sessionId: TEST_SESSION_ID,
		player: playerBytes,
	});
	return {
		r,
		walletAddress,
		s,
		commit: sessionCommit(s),
		sessionId: TEST_SESSION_ID,
	};
}

export function clientSeedOf(i: number): Uint8Array {
	const c = new Uint8Array(32).fill(0x5a);
	new DataView(c.buffer).setUint32(0, i);
	return c;
}

/** The reference round for (s, clientSeed, nonce, params): draw and payout. */
export function referenceRound(
	s: Uint8Array,
	clientSeed: Uint8Array,
	nonce: bigint,
	params: KenoParams,
	stakeMicro: bigint,
) {
	const seedHex = refSeedHex(s, clientSeed, nonce);
	return {
		seedHex,
		drawn: refDraw(
			seedHex,
			Buffer.from(clientSeed).toString("hex"),
			params.picks,
		),
		payoutMicro: refPayout(s, clientSeed, nonce, params, stakeMicro),
	};
}

/** What an honest server answers for this intent; `balanceBefore` is the pre-spin balance. */
export function honestSpin(args: {
	readonly s: Uint8Array;
	readonly params: KenoParams;
	readonly stakeMicro: bigint;
	readonly nonce: bigint;
	readonly clientSeed: Uint8Array;
	readonly balanceBefore?: bigint;
	readonly sessionId?: bigint;
}): KenoVerifiedSpin {
	const ref = referenceRound(
		args.s,
		args.clientSeed,
		args.nonce,
		args.params,
		args.stakeMicro,
	);
	const opening = (args.balanceBefore ?? 100_000_000n) - args.stakeMicro;
	const closing = opening + ref.payoutMicro;
	return {
		intent: {
			sessionId: args.sessionId ?? TEST_SESSION_ID,
			nonce: args.nonce,
			gameCode: "keno",
			rulesHash: kenoGameContract.rulesHash,
			params: kenoGameContract.encodeParams(args.params),
			stakeMicro: args.stakeMicro,
			clientSeed: args.clientSeed,
		},
		// The shared client verifies the real signatures; these fixtures test the keno boundary.
		receipt: {
			body: new Uint8Array(193),
			signature: new Uint8Array(64),
			fields: {
				kind: 1,
				sessionId: args.sessionId ?? TEST_SESSION_ID,
				nonce: args.nonce,
				balanceMicro: closing,
				stakeMicro: args.stakeMicro,
				payoutMicro: ref.payoutMicro,
				prevHash: new Uint8Array(32),
				intentHash: new Uint8Array(32),
				commit: new Uint8Array(32),
				aux: new Uint8Array(32),
			},
		},
		outcomeSeed: hexToBytes(ref.seedHex, 32, "outcome seed"),
		openingBalanceMicro: opening,
		closingBalanceMicro: closing,
	};
}

/** The same spin with some signed spin-receipt fields replaced. */
export function withReceiptFields(
	spin: KenoVerifiedSpin,
	patch: {
		readonly payoutMicro?: bigint;
		readonly balanceMicro?: bigint;
		readonly stakeMicro?: bigint;
	},
): KenoVerifiedSpin {
	const fields = spin.receipt.fields;
	if (fields.kind !== 1) throw new Error("fixture is not a spin receipt");
	return {
		...spin,
		receipt: { ...spin.receipt, fields: { ...fields, ...patch } },
	};
}

/** The same spin with its signed payout changed (and the balances kept self-consistent). */
export function withPayout(
	spin: KenoVerifiedSpin,
	payoutMicro: bigint,
): KenoVerifiedSpin {
	const closing = spin.openingBalanceMicro + payoutMicro;
	return {
		...withReceiptFields(spin, { payoutMicro, balanceMicro: closing }),
		closingBalanceMicro: closing,
	};
}
