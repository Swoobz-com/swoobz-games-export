/**
 * The one round seam between the keno host and its stage (Domain C over Domain A input).
 *
 * Practice, demo and USDC play all answer `play(wager)` with a KenoPlaybackRound rebuilt
 * from the round's seed through keno-game-contract.ts; the stage (phase 4) only animates it
 * and never computes an outcome. Board numbers are 0-based, as in the contract params.
 */
import type { KenoRisk } from "@/lib/casino/keno/keno-math";
import {
	type KenoParams,
	type KenoRound,
	kenoValidParams,
} from "@/lib/originals/keno-game-contract";

export interface KenoWager {
	readonly risk: KenoRisk;
	/** 1..10 distinct 0-based board numbers, in any order; the params carry them sorted. */
	readonly picks: readonly number[];
	/** One rung of WAGER_LADDER (KENO_WAGER_LADDER_MICRO). */
	readonly stakeMicro: bigint;
}

export interface KenoPlaybackRound {
	readonly risk: KenoRisk;
	/** Sorted ascending, as signed. */
	readonly picks: readonly number[];
	readonly stakeMicro: string;
	/** The 10 drawn numbers in draw order. */
	readonly drawn: readonly number[];
	/** The picks that were drawn, in draw order. */
	readonly hitNumbers: readonly number[];
	readonly hits: number;
	readonly multiplierBps: string;
	readonly payoutMicro: string;
	/** Balance after the stake debit, before the payout. */
	readonly openingBalanceMicro: string;
	readonly balanceMicro: string;
	/** The session nonce of a USDC round; null in practice and demo. */
	readonly nonce: string | null;
}

export interface KenoRoundTransport {
	readonly currency: "USDC" | "practice";
	balanceMicro(): string | null;
	play(wager: KenoWager): Promise<KenoPlaybackRound>;
}

/** Canonical contract params for a wager: picks sorted, then the contract's own checks. */
export function kenoWagerParams(wager: KenoWager): KenoParams {
	return kenoValidParams({
		risk: wager.risk,
		picks: Array.from(wager.picks).sort((a, b) => a - b),
	});
}

/** The stage's view of a resolved round; money fields come from the caller. */
export function kenoPlayback(args: {
	readonly params: KenoParams;
	readonly round: KenoRound;
	readonly stakeMicro: bigint;
	readonly payoutMicro: bigint;
	readonly openingBalanceMicro: bigint;
	readonly balanceMicro: bigint;
	readonly nonce: bigint | null;
}): KenoPlaybackRound {
	const picked = new Set(args.params.picks);
	return {
		risk: args.params.risk,
		picks: [...args.params.picks],
		stakeMicro: args.stakeMicro.toString(),
		drawn: [...args.round.drawn],
		hitNumbers: args.round.drawn.filter((n) => picked.has(n)),
		hits: args.round.hits,
		multiplierBps: args.round.multiplierBps.toString(),
		payoutMicro: args.payoutMicro.toString(),
		openingBalanceMicro: args.openingBalanceMicro.toString(),
		balanceMicro: args.balanceMicro.toString(),
		nonce: args.nonce === null ? null : args.nonce.toString(),
	};
}
