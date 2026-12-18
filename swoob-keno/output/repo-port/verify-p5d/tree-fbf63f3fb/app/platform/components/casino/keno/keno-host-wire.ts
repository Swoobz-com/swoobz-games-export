/**
 * Closed messages between the keno frame and its host (Domain C over Domain A input).
 *
 * The frame may only ask: for a round on a card at a stake, for the Fair Check view, and say
 * that a round finished showing. No frame message carries a payout, a draw or a balance, and an
 * extra property fails the decode, so nothing the frame claims about money is ever read.
 */
import { Schema } from "effect";
import type { KenoRisk } from "@/lib/casino/keno/keno-math";
import type { KenoPlaybackRound } from "./keno-round-transport";

const text = (pattern: RegExp) =>
	Schema.String.check(
		Schema.makeFilter((value: string) => pattern.test(value)),
	);
const risk = Schema.Literals(["classic", "low", "medium", "high"]);
const id = text(/^[1-9][0-9]{0,9}$/);

export const decodeKenoHostMessage = Schema.decodeUnknownExit(
	Schema.Union([
		Schema.Struct({ type: Schema.Literal("keno:ready") }),
		/** The stage drew its first frames with the host balance: the host loader may leave. */
		Schema.Struct({ type: Schema.Literal("keno:engine-ready") }),
		/** The card the player is building, so the host can say when no stake fits it. */
		Schema.Struct({
			type: Schema.Literal("keno:row"),
			risk,
			picks: text(/^(?:[0-9]|10)$/),
		}),
		Schema.Struct({
			type: Schema.Literal("keno:round"),
			id,
			risk,
			/** 1 to 10 sorted 0-based board numbers, comma separated. */
			picks: text(/^(?:[0-9]|[1-3][0-9])(?:,(?:[0-9]|[1-3][0-9])){0,9}$/),
			stakeMicro: text(/^[1-9][0-9]{0,11}$/),
		}),
		/** The round with this id finished showing and the frame is back to picking. */
		Schema.Struct({ type: Schema.Literal("keno:revealed"), id }),
		Schema.Struct({ type: Schema.Literal("keno:fair"), id }),
		/** A presentation fault the frame recovered from; the host only logs it. */
		Schema.Struct({
			type: Schema.Literal("keno:diagnostic"),
			message: Schema.String,
		}),
	]),
);

/** One label and value line of the Fair Check sheet; labels are the sheet's own row names. */
export interface KenoFairLine {
	readonly label:
		| "STATUS"
		| "SESSION LOCK"
		| "ROUNDS"
		| "ROUND"
		| "NOT RECORDED"
		| "re-derived";
	readonly value: string;
}
export interface KenoFairView {
	readonly lines: readonly KenoFairLine[];
}

/** Maximum live stake per risk, one entry per pick count 1..10, in micro-USDC ("0" = none). */
export type KenoStakeLimitWire = Readonly<Record<KenoRisk, readonly string[]>>;

export type KenoHostCommand =
	| { readonly type: "keno:balance"; readonly balanceMicro: string }
	/** null: practice credits, every ladder rung is open. */
	| {
			readonly type: "keno:stake-limits";
			readonly limits: KenoStakeLimitWire | null;
	  }
	| {
			readonly type: "keno:round-result";
			readonly id: string;
			readonly round: KenoPlaybackRound;
	  }
	| {
			readonly type: "keno:round-result";
			readonly id: string;
			readonly error: string;
	  }
	| {
			readonly type: "keno:fair-result";
			readonly id: string;
			readonly view: KenoFairView;
	  }
	| {
			readonly type: "keno:fair-result";
			readonly id: string;
			readonly error: string;
	  };

/** The frame's round request as a wager; the contract checks run in kenoWagerParams. */
export function kenoRequestWager(request: {
	readonly risk: KenoRisk;
	readonly picks: string;
	readonly stakeMicro: string;
}): {
	readonly risk: KenoRisk;
	readonly picks: number[];
	readonly stakeMicro: bigint;
} {
	return {
		risk: request.risk,
		picks: request.picks.split(",").map((n) => Number(n)),
		stakeMicro: BigInt(request.stakeMicro),
	};
}
