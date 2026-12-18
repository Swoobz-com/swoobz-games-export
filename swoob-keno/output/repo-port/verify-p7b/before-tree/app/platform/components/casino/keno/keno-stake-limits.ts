/**
 * Pre-click stake limits for SWOOB KENO (Domain C over Domain A input).
 *
 * Keno is registered with payoutPolicy "refuse" (PLAN H F3: no max-win cap): the server
 * refuses a wager whose WHOLE gross maximum, stake x top cell of the (risk, picks) row,
 * does not fit the payout cap, and refuses any stake above the shared 10 USDC ceiling. So
 * the ladder offers a rung only when
 *   rung <= ORIGINALS_MAX_STAKE_MICRO   and   rung x maxMultiplierBps / 10_000 <= cap,
 * which is the "fixed" sizing of deriveStakeClamp (cap x 10_000 / maxMultiplierBps). On the
 * ladder this is exact: every rung is a multiple of 100_000 micro, so rung x bps / 10_000
 * has no remainder and the floor in the server's quote cannot admit a rung this refuses.
 *
 * The maximum multiplier is the contract's own (stakeClampMultiplierBps -> keno
 * kenoRowMaxMultiplierBps), never a copy. The chain-anchored lane's Kelly cap
 * (E x edge / 4, net-session-admission-math.ts:181) needs the pool's effective balance, which
 * the browser does not receive; there the server refusal ("spin_cap") stays the binding
 * control, as it is for every game. The ledger lane, which the cap read serves, has no
 * Kelly term.
 */
import type { KenoRisk } from "@/lib/casino/keno/keno-math";
import {
	KENO_RISKS,
	KENO_WAGER_LADDER_MICRO,
} from "@/lib/casino/keno/keno-math";
import { ORIGINALS_MAX_STAKE_MICRO } from "@/lib/originals/round-cap/round-cap-terms";
import {
	deriveStakeClamp,
	STAKE_CLAMP_LOADING,
	type StakeClamp,
	stakeAllowed,
} from "@/lib/originals/stake-clamp/stake-clamp";
import { stakeClampMultiplierBps } from "@/lib/originals/stake-clamp/stake-clamp-multiplier";

/** WAGER_LADDER, 0.10 to 100.00 USDC. */
export const KENO_LADDER: readonly bigint[] = KENO_WAGER_LADDER_MICRO;

export type KenoRungState =
	/** The cover backs the whole gross and the stake is under the shared ceiling. */
	| "live"
	/** The payout cap cannot back stake x top cell. */
	| "cover"
	/** Above the shared 10 USDC stake ceiling (server: stake_above_max). */
	| "stake_max"
	/**
	 * The server refused a stake this session whose largest possible net win was at most this
	 * rung's (spin_cap and the other stake-sized refusals). Kept for the whole session.
	 */
	| "refused"
	/** No valid cap, or an unknown row: nothing is offered. */
	| "unavailable"
	/** Before the first cap read answers: nothing is offered, nothing is announced. */
	| "loading";

export interface KenoRungLimit {
	readonly stakeMicro: bigint;
	readonly state: KenoRungState;
}

export interface KenoStakeLimits {
	readonly risk: KenoRisk;
	readonly picks: number;
	readonly clamp: StakeClamp;
	readonly rungs: readonly KenoRungLimit[];
	/** The largest live rung, or null when no rung is live. */
	readonly maxLiveStakeMicro: bigint | null;
}

export function kenoStakeLimits(
	payoutCapMicro: bigint | null,
	row: { readonly risk: KenoRisk; readonly picks: number },
	loading = false,
	refusedFloorMicro: bigint | null = null,
): KenoStakeLimits {
	const maxBps = stakeClampMultiplierBps({
		game: "keno",
		risk: row.risk,
		picks: row.picks,
	});
	const clamp =
		loading && payoutCapMicro === null
			? STAKE_CLAMP_LOADING
			: deriveStakeClamp(payoutCapMicro, maxBps, "fixed");
	const rungs = KENO_LADDER.map((stakeMicro): KenoRungLimit => {
		if (clamp.kind !== "capped")
			return {
				stakeMicro,
				state: clamp.loading === true ? "loading" : "unavailable",
			};
		if (stakeMicro > ORIGINALS_MAX_STAKE_MICRO)
			return { stakeMicro, state: "stake_max" };
		if (!stakeAllowed(clamp, stakeMicro)) return { stakeMicro, state: "cover" };
		if (
			refusedFloorMicro !== null &&
			(maxBps === null ||
				kenoMaxNetWinMicro(stakeMicro, maxBps) >= refusedFloorMicro)
		)
			return { stakeMicro, state: "refused" };
		return { stakeMicro, state: "live" };
	});
	let maxLiveStakeMicro: bigint | null = null;
	for (const rung of rungs)
		if (rung.state === "live") maxLiveStakeMicro = rung.stakeMicro;
	return {
		risk: row.risk,
		picks: row.picks,
		clamp,
		rungs,
		maxLiveStakeMicro,
	};
}

/** True only for a live rung of the limits' own row; the host re-checks every wager with it. */
export function kenoWagerAllowed(
	limits: KenoStakeLimits,
	wager: {
		readonly risk: KenoRisk;
		readonly picks: readonly number[];
		readonly stakeMicro: bigint;
	},
): boolean {
	if (wager.risk !== limits.risk || wager.picks.length !== limits.picks)
		return false;
	return limits.rungs.some(
		(rung) => rung.stakeMicro === wager.stakeMicro && rung.state === "live",
	);
}

/** The largest net win a stake can take on a row: stake x (top cell - 1), floored. */
export function kenoMaxNetWinMicro(stakeMicro: bigint, maxBps: bigint): bigint {
	const net = (stakeMicro * (maxBps - 10_000n)) / 10_000n;
	return net > 0n ? net : 0n;
}

/** Client codes for "this stake is too large right now"; spin_cap reaches the client as wager_unavailable. */
const STAKE_REFUSALS: ReadonlySet<string> = new Set([
	"wager_unavailable",
	"cap_below_stake",
	"stake_above_max",
]);

/** True for a 409 refusal of the stake itself; the server took nothing. */
export function isKenoStakeRefusal(error: unknown): boolean {
	if (typeof error !== "object" || error === null) return false;
	const { reason, conflict } = error as {
		reason?: unknown;
		conflict?: unknown;
	};
	return (
		reason === "refused" &&
		typeof conflict === "string" &&
		STAKE_REFUSALS.has(conflict)
	);
}

/**
 * The session floor after a refused wager: every rung whose largest net win is at least the
 * refused one is closed from now on, on this row and on every other. It only ever goes down.
 */
export function kenoRefusedFloor(
	previous: bigint | null,
	wager: {
		readonly risk: KenoRisk;
		readonly picks: number;
		readonly stakeMicro: bigint;
	},
): bigint {
	const maxBps = stakeClampMultiplierBps({
		game: "keno",
		risk: wager.risk,
		picks: wager.picks,
	});
	// An unknown row cannot be played; it never lowers the floor.
	if (maxBps === null) return previous ?? wager.stakeMicro;
	const net = kenoMaxNetWinMicro(wager.stakeMicro, maxBps);
	return previous === null || net < previous ? net : previous;
}

export const KENO_STAKE_REFUSED_COPY =
	"Bet not placed. Your balance is unchanged. The table cannot cover a bet this large right now, so this bet and larger ones are closed for the rest of the session. Choose a lower bet.";
export const KENO_ROW_CLOSED_COPY =
	"No bet fits this card right now. Pick fewer numbers or a lower risk.";
export const KENO_LIMITS_LOADING_COPY =
	"Bets open once the table limit loads. Try again in a moment.";

/** The frame's view of the limits: the largest live stake per risk and pick count ("0" = none). */
export function kenoStakeLimitTable(
	payoutCapMicro: bigint | null,
	loading: boolean,
	refusedFloorMicro: bigint | null,
): Record<KenoRisk, string[]> {
	const table = {} as Record<KenoRisk, string[]>;
	for (const risk of KENO_RISKS)
		table[risk] = Array.from({ length: 10 }, (_, i) =>
			(
				kenoStakeLimits(
					payoutCapMicro,
					{ risk, picks: i + 1 },
					loading,
					refusedFloorMicro,
				).maxLiveStakeMicro ?? 0n
			).toString(),
		);
	return table;
}
