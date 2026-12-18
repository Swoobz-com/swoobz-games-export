/**
 * SWOOB KENO USDC transport (Domain A verification, Domain C playback).
 *
 * The shared v3 session client signs the intent, verifies the response with
 * verifyV3SpinResponse (intent signature, signed receipt, receipt chain, nonce and balance
 * conservation) and hands the verified spin to `verifyOutcome` before it acknowledges.
 * This module then rebuilds the round from the verified outcomeSeed through
 * kenoPayoutFromOutcomeSeed, the same function the server's resolvePayout settles with,
 * and halts play when the receipt says anything else. There is no second implementation of
 * the draw or the pay table here.
 *
 * Keno is registered with payoutPolicy "refuse": the server never clamps a keno payout, so
 * a receipt that carries cap evidence is a mismatch too.
 */
import { PlayerFacingError } from "@/lib/casino/player-error-copy";
import {
	assertKenoLadderStake,
	KENO_GAME_CODE,
	kenoGameContract,
	kenoPayoutFromOutcomeSeed,
} from "@/lib/originals/keno-game-contract";
import type { PayoutCapEvidence } from "@/lib/originals/round-cap/round-cap-terms";
import { bytesEqual } from "@/lib/originals/session/session-bytes";
import type { BetIntent } from "@/lib/originals/session/session-intent";
import {
	type DecodedReceipt,
	RECEIPT_KIND_SPIN,
} from "@/lib/originals/session/session-receipt";
import {
	type KenoPlaybackRound,
	type KenoRoundTransport,
	type KenoWager,
	kenoPlayback,
	kenoWagerParams,
} from "./keno-round-transport";

/** Player copy when a receipt and its replay disagree. */
export const KENO_REVIEW_COPY =
	"This round does not match its receipt, so we stopped play. Close your session and contact support.";
/** Player copy for every wager after a mismatch. */
export const KENO_HALTED_COPY =
	"We stopped play after a round that did not match its receipt. Close your session and contact support.";
/** Player copy for a changed wager while the last one is still unanswered. */
export const KENO_RETRY_SAME_COPY =
	"Retry your last wager or close your session before you change it.";

/** The verified spin as the shared session client hands it over. */
export interface KenoVerifiedSpin {
	readonly intent: BetIntent;
	readonly receipt: DecodedReceipt;
	readonly outcomeSeed: Uint8Array;
	readonly openingBalanceMicro: bigint;
	readonly closingBalanceMicro: bigint;
	readonly payoutCap?: PayoutCapEvidence | null;
}

export interface KenoSessionPort {
	getBalanceMicro(): bigint | null;
	spin(input: {
		readonly requestId: string;
		readonly gameCode: string;
		readonly rulesHash: Uint8Array;
		readonly params: Uint8Array;
		readonly stakeMicro: bigint;
		readonly verifyOutcome: (spin: KenoVerifiedSpin) => void | Promise<void>;
	}): Promise<KenoVerifiedSpin>;
}

/** Called once per verified keno round, after its replay matched (Fair Check records it). */
export type KenoVerifiedRoundSink = (
	spin: KenoVerifiedSpin,
	playback: KenoPlaybackRound,
) => void;

function replayOrThrow(spin: KenoVerifiedSpin): KenoPlaybackRound {
	const { intent, receipt } = spin;
	const fields = receipt.fields;
	if (
		intent.gameCode !== KENO_GAME_CODE ||
		!bytesEqual(intent.rulesHash, kenoGameContract.rulesHash) ||
		fields.kind !== RECEIPT_KIND_SPIN ||
		fields.nonce !== intent.nonce ||
		fields.stakeMicro !== intent.stakeMicro
	)
		throw new Error("keno receipt is not a spin of the reviewed rules");
	const params = kenoGameContract.decodeParams(intent.params);
	if (!bytesEqual(kenoGameContract.encodeParams(params), intent.params))
		throw new Error("keno intent params are not canonical");
	const { round, payoutMicro } = kenoPayoutFromOutcomeSeed({
		outcomeSeed: spin.outcomeSeed,
		clientSeed: intent.clientSeed,
		params,
		stakeMicro: intent.stakeMicro,
	});
	if (
		(spin.payoutCap !== undefined && spin.payoutCap !== null) ||
		fields.payoutMicro !== payoutMicro ||
		fields.balanceMicro !== spin.closingBalanceMicro ||
		spin.openingBalanceMicro < 0n ||
		spin.openingBalanceMicro + payoutMicro !== spin.closingBalanceMicro
	)
		throw new Error("keno receipt payout differs from the replay");
	return kenoPlayback({
		params,
		round,
		stakeMicro: intent.stakeMicro,
		payoutMicro,
		openingBalanceMicro: spin.openingBalanceMicro,
		balanceMicro: spin.closingBalanceMicro,
		nonce: intent.nonce,
	});
}

/**
 * Rebuild the playback from the verified outcomeSeed, never from server animation data.
 * Any disagreement throws a PlayerFacingError with KENO_REVIEW_COPY; the cause is kept.
 */
export function kenoPlaybackFromVerifiedSpin(
	spin: KenoVerifiedSpin,
): KenoPlaybackRound {
	try {
		return replayOrThrow(spin);
	} catch (cause) {
		const error = new PlayerFacingError(KENO_REVIEW_COPY);
		(error as { cause?: unknown }).cause = cause;
		throw error;
	}
}

export function createKenoUsdcTransport(
	client: KenoSessionPort,
	options: { readonly onVerifiedRound?: KenoVerifiedRoundSink } = {},
): KenoRoundTransport {
	let halted = false;
	let pending: {
		readonly requestId: string;
		readonly params: Uint8Array;
		readonly stakeMicro: bigint;
	} | null = null;
	// One flight per wager. A retry of the same wager while the first call is still answering
	// joins that flight: a second call would queue behind the session lock, find the first
	// call's pending request already cleared, and sign a NEW spin under the same request id.
	let flight: {
		readonly params: Uint8Array;
		readonly stakeMicro: bigint;
		readonly promise: Promise<KenoPlaybackRound>;
	} | null = null;
	const sameWager = (
		a: { readonly params: Uint8Array; readonly stakeMicro: bigint },
		params: Uint8Array,
		stakeMicro: bigint,
	) => bytesEqual(a.params, params) && a.stakeMicro === stakeMicro;

	async function playOnce(
		params: Uint8Array,
		stakeMicro: bigint,
	): Promise<KenoPlaybackRound> {
		if (halted) throw new PlayerFacingError(KENO_HALTED_COPY);
		if (pending !== null && !sameWager(pending, params, stakeMicro))
			throw new PlayerFacingError(KENO_RETRY_SAME_COPY);
		pending ??= { requestId: crypto.randomUUID(), params, stakeMicro };
		let playback: KenoPlaybackRound | null = null;
		await client.spin({
			requestId: pending.requestId,
			gameCode: kenoGameContract.gameCode,
			rulesHash: kenoGameContract.rulesHash,
			params,
			stakeMicro,
			verifyOutcome(spin) {
				try {
					if (
						!bytesEqual(spin.intent.params, params) ||
						spin.intent.stakeMicro !== stakeMicro
					)
						throw new PlayerFacingError(KENO_REVIEW_COPY);
					const verified = kenoPlaybackFromVerifiedSpin(spin);
					playback = verified;
					options.onVerifiedRound?.(spin, verified);
				} catch (error) {
					halted = true;
					throw error;
				}
			},
		});
		if (playback === null) {
			halted = true;
			throw new PlayerFacingError(KENO_REVIEW_COPY);
		}
		pending = null;
		return playback;
	}

	return {
		currency: "USDC",
		balanceMicro: () => client.getBalanceMicro()?.toString() ?? null,
		play(wager: KenoWager) {
			let params: Uint8Array;
			const stakeMicro = wager.stakeMicro;
			try {
				// Nothing is signed for params or a stake the contract would refuse.
				params = kenoGameContract.encodeParams(kenoWagerParams(wager));
				assertKenoLadderStake(stakeMicro);
			} catch (error) {
				return Promise.reject(error);
			}
			if (flight !== null) {
				if (sameWager(flight, params, stakeMicro)) return flight.promise;
				return Promise.reject(new PlayerFacingError(KENO_RETRY_SAME_COPY));
			}
			const current = {
				params,
				stakeMicro,
				promise: playOnce(params, stakeMicro),
			};
			flight = current;
			const release = () => {
				if (flight === current) flight = null;
			};
			current.promise.then(release, release);
			return current.promise;
		},
	};
}
