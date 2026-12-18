"use client";

import { useMemo } from "react";
import type { KenoRisk } from "@/lib/casino/keno/keno-math";
import {
	usePayoutCapLoading,
	usePayoutCapMicro,
} from "@/lib/originals/stake-clamp/stake-clamp-cap.client";
import type { KenoStakeLimitWire } from "./keno-host-wire";
import {
	type KenoStakeLimits,
	kenoStakeLimits,
	kenoStakeLimitTable,
} from "./keno-stake-limits";

/** The session's payout cap as live and greyed ladder rungs for one (risk, picks) row. */
export function useKenoStakeLimits(
	risk: KenoRisk,
	picks: number,
): KenoStakeLimits {
	const cap = usePayoutCapMicro();
	const loading = usePayoutCapLoading();
	return useMemo(
		() => kenoStakeLimits(cap, { risk, picks }, loading),
		[cap, loading, risk, picks],
	);
}

/**
 * The largest live stake for every (risk, picks) row, for the keno frame; null until the first
 * cap read answers. A refused floor closes the rungs a stake-sized refusal ruled out.
 */
export function useKenoStakeLimitTable(
	refusedFloorMicro: bigint | null,
): KenoStakeLimitWire | null {
	const cap = usePayoutCapMicro();
	const loading = usePayoutCapLoading();
	return useMemo(
		() =>
			loading && cap === null
				? null
				: kenoStakeLimitTable(cap, false, refusedFloorMicro),
		[cap, loading, refusedFloorMicro],
	);
}
