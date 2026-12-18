"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
	STAGE_LOADER_LINE,
	StageLoaderFace,
} from "@/components/casino/detail/StageLoader";
import { OriginalsSessionEntry } from "@/components/casino/OriginalsSessionEntry";
import { Button } from "@/ds/primitives/Button";
import {
	playerErrorCopy,
	reportPlayerErrorDiagnostic,
} from "@/lib/casino/player-error-copy";
import { reportGameBoardFirstPaint } from "@/lib/originals/first-paint";
import {
	lowerLaneRefusedStakeFloor,
	readLaneRefusedStakeFloor,
	readLaneRoundEvidence,
	saveLaneRoundEvidence,
} from "@/lib/originals/session/session-intent-key.client";
import { formatUsdMicro } from "@/lib/originals/session/session-usdc-format";
import type { OriginalsV3SessionClient } from "@/lib/originals/session/session-v3-client.client";
import { KenoScene } from "./KenoScene";
import {
	createKenoFairCheck,
	type KenoFairCheck,
	kenoFairCheckLane,
} from "./keno-fair-check";
import { KENO_FAIR_PRACTICE_VIEW, kenoUsdcFairView } from "./keno-fair-view";
import type { KenoFairView } from "./keno-host-wire";
import { KENO_PHONE_FRAME_HEIGHT } from "./keno-phone-frame";
import {
	createKenoPracticeSeeds,
	createKenoPracticeTransport,
} from "./keno-practice-seeds";
import { resumeKenoRound } from "./keno-recovery";
import type { KenoRoundTransport, KenoWager } from "./keno-round-transport";
import { kenoRefusedFloor } from "./keno-stake-limits";
import { createKenoUsdcTransport } from "./keno-usdc-transport";
import { useKenoStakeLimitTable } from "./use-keno-stake-limits";

const PRACTICE_FAIR_VIEW = async (): Promise<KenoFairView> =>
	KENO_FAIR_PRACTICE_VIEW;

/** The keno board: the frozen look N stage, fed only by its transport. */
function KenoStage(props: {
	readonly transport: KenoRoundTransport;
	readonly fairCheck?: KenoFairCheck | null;
	readonly fairView: () => Promise<KenoFairView>;
	readonly limits?: Parameters<typeof KenoScene>[0]["limits"];
	readonly onStakeRefused?: (wager: KenoWager) => void;
	readonly hostMarksPractice?: boolean;
}) {
	return (
		<section
			aria-label="Keno board"
			className="h-full min-h-0"
			data-keno-stage=""
			data-currency={props.transport.currency}
			data-commit={props.fairCheck?.commitHex ?? undefined}
			data-host-marks-practice={props.hostMarksPractice ? "" : undefined}
		>
			<KenoScene
				key={props.transport.currency}
				transport={props.transport}
				fairView={props.fairView}
				hostMarksPractice={props.hostMarksPractice ?? false}
				{...(props.limits === undefined ? {} : { limits: props.limits })}
				{...(props.onStakeRefused === undefined
					? {}
					: { onStakeRefused: props.onStakeRefused })}
			/>
		</section>
	);
}

export function KenoGame() {
	return (
		<OriginalsSessionEntry
			gameCode="keno"
			onFirstPaint={reportGameBoardFirstPaint}
			practice={<KenoPracticeGame />}
			demo={<KenoPracticeGame hostMarksPractice />}
		>
			{(client) => <KenoUsdcGame client={client} />}
		</OriginalsSessionEntry>
	);
}

function KenoUsdcGame({ client }: { client: OriginalsV3SessionClient }) {
	const [ready, setReady] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [recovered, setRecovered] = useState<string | null>(null);
	const [retry, setRetry] = useState(0);
	// Null while nothing is known to be owed: the loader says only its own line.
	const [checkingText, setCheckingText] = useState<string | null>(null);
	// The commit is captured from the open terms as soon as the lane is bound (F1). Records
	// persist on the lane's own IndexedDB row, so a reload still checks every round seen here.
	const fairCheck = useMemo(() => {
		const lane = client.boundLane();
		if (lane === null) return null;
		const laneId = lane.laneId;
		return createKenoFairCheck(kenoFairCheckLane(lane), {
			load: () => readLaneRoundEvidence(laneId),
			save: (evidence) => saveLaneRoundEvidence(laneId, evidence),
		});
	}, [client]);
	// After a stake-sized refusal that rung and every rung with an equal or larger win stay
	// closed for this session (keno-stake-limits.ts, kenoRefusedFloor). The floor is stored on
	// the lane's IndexedDB row beside the round evidence and read back before the board mounts,
	// so a reload never shows a refused rung live again. It only ever goes down.
	const laneId = useMemo(() => client.boundLane()?.laneId ?? null, [client]);
	const [refusedFloor, setRefusedFloor] = useState<bigint | null>(null);
	const floorRef = useRef<{ laneId: string | null; floor: bigint | null }>({
		laneId,
		floor: null,
	});
	const lowerFloor = useCallback((forLane: string | null, floor: bigint) => {
		const current = floorRef.current;
		if (current.laneId !== forLane) return;
		if (current.floor !== null && current.floor <= floor) return;
		floorRef.current = { laneId: forLane, floor };
		setRefusedFloor(floor);
	}, []);
	const onStakeRefused = useCallback(
		(wager: KenoWager) => {
			const next = kenoRefusedFloor(floorRef.current.floor, {
				risk: wager.risk,
				picks: wager.picks.length,
				stakeMicro: wager.stakeMicro,
			});
			lowerFloor(laneId, next);
			if (laneId === null) return;
			void lowerLaneRefusedStakeFloor(laneId, next)
				.then((stored) => lowerFloor(laneId, stored))
				.catch((cause: unknown) =>
					reportPlayerErrorDiagnostic("keno refused stake floor save", cause),
				);
		},
		[laneId, lowerFloor],
	);
	const fairView = useCallback(
		(): Promise<KenoFairView> =>
			fairCheck === null
				? Promise.reject(new Error("keno lane is not bound"))
				: kenoUsdcFairView(fairCheck, client),
		[client, fairCheck],
	);
	const transport = useMemo(
		() =>
			createKenoUsdcTransport(
				client,
				fairCheck === null ? {} : { onVerifiedRound: fairCheck.record },
			),
		[client, fairCheck],
	);
	const limitTable = useKenoStakeLimitTable(refusedFloor);
	useEffect(() => {
		let alive = true;
		setReady(false);
		setError(null);
		setCheckingText(retry === 0 ? null : "Retrying your pending round…");
		if (floorRef.current.laneId !== laneId) {
			floorRef.current = { laneId, floor: null };
			setRefusedFloor(null);
		}
		// The board mounts only after the stored floor is known: a failed read is an error with
		// a retry, never a board whose refused rungs show live.
		const storedFloor =
			laneId === null
				? Promise.resolve(null)
				: readLaneRefusedStakeFloor(laneId, (cause) =>
						reportPlayerErrorDiagnostic(
							"keno refused stake floor cleared",
							cause,
						),
					);
		const flight = resumeKenoRound(client, fairCheck?.record);
		void flight.pending.then((owed) => {
			if (owed && alive && retry === 0)
				setCheckingText("Checking your last round…");
		});
		void Promise.all([flight.done, storedFloor])
			.then(([result, floor]) => {
				if (floor !== null && alive) lowerFloor(laneId, floor);
				if (result !== null && alive)
					setRecovered(
						`Previous round recovered. Payout: ${formatUsdMicro(result.spin.receipt.fields.payoutMicro)}.`,
					);
				if (alive) setReady(true);
			})
			.catch((cause: unknown) => {
				reportPlayerErrorDiagnostic("keno round recovery", cause);
				if (alive)
					setError(
						playerErrorCopy(cause, "We could not restore your last round."),
					);
			});
		return () => {
			alive = false;
		};
	}, [client, fairCheck, retry, laneId, lowerFloor]);
	if (!ready && error === null)
		return (
			<div
				className={`relative h-full min-h-0 ${KENO_PHONE_FRAME_HEIGHT}`}
				data-keno-recovery=""
			>
				<StageLoaderFace message={checkingText ?? STAGE_LOADER_LINE} />
			</div>
		);
	if (!ready)
		return (
			<div
				className={`flex h-full flex-col items-center justify-center gap-4 bg-[#061d25] p-6 text-white ${KENO_PHONE_FRAME_HEIGHT}`}
			>
				<p role="status">{error}</p>
				<Button
					presentation="bare"
					type="button"
					className="rounded-lg border border-white/30 px-4 py-2"
					onClick={() => setRetry((value) => value + 1)}
				>
					Retry recovery
				</Button>
			</div>
		);
	return (
		<div className="flex h-full min-h-0 flex-col">
			{recovered !== null && (
				<p
					role="status"
					className="bg-[#061d25] px-3 py-2 text-sm text-amber-100"
				>
					{recovered}
				</p>
			)}
			<div className="min-h-0 flex-1">
				<KenoStage
					transport={transport}
					fairCheck={fairCheck}
					fairView={fairView}
					limits={{ table: limitTable }}
					onStakeRefused={onStakeRefused}
				/>
			</div>
		</div>
	);
}

/**
 * Practice is a separate transport and never reads or writes the money ledger. It is also
 * the keno demo: credits held in memory, no network call, no OP and no engagement event.
 */
export function KenoPracticeGame({
	hostMarksPractice = false,
}: {
	readonly hostMarksPractice?: boolean;
}) {
	const transport = useMemo(
		() => createKenoPracticeTransport(() => createKenoPracticeSeeds(window)),
		[],
	);
	return (
		<KenoStage
			transport={transport}
			fairView={PRACTICE_FAIR_VIEW}
			hostMarksPractice={hostMarksPractice}
		/>
	);
}
