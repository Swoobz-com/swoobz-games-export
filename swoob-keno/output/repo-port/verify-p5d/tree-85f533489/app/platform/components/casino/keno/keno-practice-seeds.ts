/**
 * Practice and demo play for SWOOB KENO (Domain C; never reads or writes the money ledger).
 *
 * A practice round runs the SAME draw and pay table as a USDC round:
 * kenoPayoutFromOutcomeSeed from keno-game-contract.ts, fed with local seeds instead of a
 * session's seed_n. The seeds are a deterministic sequence under one random 16-byte prefix
 * drawn from the browser's secure random source, as the Yureii practice seeds are, so a
 * practice run is reproducible from its prefix and no practice round ever touches a
 * real-money seed.
 */
import { sha256 } from "@noble/hashes/sha2";
import { kenoPayoutFromOutcomeSeed } from "@/lib/originals/keno-game-contract";
import { asciiBytes, bytesToHex } from "@/lib/originals/session/session-bytes";
import {
	type KenoRoundTransport,
	kenoPlayback,
	kenoWagerParams,
} from "./keno-round-transport";

interface PracticeEntropyContext {
	readonly isSecureContext: boolean;
	readonly crypto?: Pick<Crypto, "getRandomValues">;
}

export interface KenoPracticeSeed {
	/** Stands in for seed_n. */
	readonly outcomeSeed: Uint8Array;
	readonly clientSeed: Uint8Array;
}

export const KENO_PRACTICE_UNAVAILABLE_COPY =
	"Secure randomness is unavailable. Reload in a secure browser to play.";
export const KENO_PRACTICE_SHORT_COPY = "Not enough practice credits.";

/** Practice credits a fresh practice or demo table starts with (1,000.00). */
export const KENO_PRACTICE_START_MICRO = 1_000_000_000n;

/** The n-th practice seed pair under a prefix; pure, so a run replays from its prefix. */
export function kenoPracticeSeedAt(
	prefixHex: string,
	sequence: bigint,
): KenoPracticeSeed {
	if (!/^[0-9a-f]{32}$/u.test(prefixHex) || sequence < 1n)
		throw new Error("keno practice seed inputs are malformed");
	const label = `${prefixHex}:${sequence.toString(10)}`;
	return {
		outcomeSeed: sha256(asciiBytes(`keno-practice-outcome:${label}`)),
		clientSeed: sha256(asciiBytes(`keno-practice-client:${label}`)),
	};
}

/** Practice-only entropy. Real-money rounds keep their canonical session seed. */
export function createKenoPracticeSeeds(
	context: PracticeEntropyContext,
): () => KenoPracticeSeed {
	if (
		!context.isSecureContext ||
		typeof context.crypto?.getRandomValues !== "function"
	)
		throw new Error(KENO_PRACTICE_UNAVAILABLE_COPY);
	const bytes = new Uint8Array(16);
	try {
		context.crypto.getRandomValues(bytes);
	} catch {
		throw new Error(KENO_PRACTICE_UNAVAILABLE_COPY);
	}
	const prefixHex = bytesToHex(bytes);
	let sequence = 0n;
	return () => kenoPracticeSeedAt(prefixHex, ++sequence);
}

/**
 * The practice and demo transport: credits held in memory, no network call, no OP and no
 * engagement event. The seed source is created on the first round, so a server render
 * never touches window.crypto.
 */
export function createKenoPracticeTransport(
	seedSource: () => () => KenoPracticeSeed,
	startingCreditsMicro: bigint = KENO_PRACTICE_START_MICRO,
): KenoRoundTransport {
	let credits = startingCreditsMicro;
	let next: (() => KenoPracticeSeed) | null = null;
	return {
		currency: "practice",
		balanceMicro: () => credits.toString(),
		async play(wager) {
			const params = kenoWagerParams(wager);
			const stakeMicro = wager.stakeMicro;
			if (credits < stakeMicro) throw new Error(KENO_PRACTICE_SHORT_COPY);
			next ??= seedSource();
			const seed = next();
			const { round, payoutMicro } = kenoPayoutFromOutcomeSeed({
				outcomeSeed: seed.outcomeSeed,
				clientSeed: seed.clientSeed,
				params,
				stakeMicro,
			});
			const opening = credits - stakeMicro;
			credits = opening + payoutMicro;
			return kenoPlayback({
				params,
				round,
				stakeMicro,
				payoutMicro,
				openingBalanceMicro: opening,
				balanceMicro: credits,
				nonce: null,
			});
		},
	};
}
