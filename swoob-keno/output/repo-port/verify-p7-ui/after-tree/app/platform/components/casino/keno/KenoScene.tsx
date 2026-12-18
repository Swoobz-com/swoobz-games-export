"use client";

import { Exit } from "effect";
import { useCallback, useEffect, useRef, useState } from "react";
import { EngineLoaderHold } from "@/components/casino/detail/EngineLoaderHold";
import type { KenoRisk } from "@/lib/casino/keno/keno-math";
import {
	PlayerFacingError,
	playerErrorCopy,
	reportPlayerErrorDiagnostic,
} from "@/lib/casino/player-error-copy";
import { reportGameBoardPlayable } from "@/lib/http/game-board-gate";
import { publishLive } from "@/lib/live/live-bus";
import { registerRoundRecovery } from "@/lib/originals/round-stall-watchdog.client";
import { kenoDocumentFor } from "./keno-document-resolved";
import {
	decodeKenoHostMessage,
	type KenoFairView,
	type KenoHostCommand,
	type KenoStakeLimitWire,
	kenoRequestWager,
} from "./keno-host-wire";
import { KENO_PHONE_FRAME_HEIGHT } from "./keno-phone-frame";
import type { KenoRoundTransport, KenoWager } from "./keno-round-transport";
import {
	isKenoStakeRefusal,
	KENO_LIMITS_LOADING_COPY,
	KENO_ROW_CLOSED_COPY,
	KENO_STAKE_REFUSED_COPY,
} from "./keno-stake-limits";

const PRACTICE_LINE = "Practice credits";
const STALLED_COPY = "That round took too long. Press FIRE to try again.";
const OVER_LIMIT_COPY =
	"That bet is above the table limit for this card. Choose a lower bet.";

export interface KenoSceneLimits {
	/** Largest live stake per risk and pick count; null while the cap read is loading. */
	readonly table: KenoStakeLimitWire | null;
}

/** True when the table offers this stake on this card. */
function tableAllows(table: KenoStakeLimitWire, wager: KenoWager): boolean {
	const max = table[wager.risk]?.[wager.picks.length - 1];
	return (
		max !== undefined &&
		wager.stakeMicro > 0n &&
		wager.stakeMicro <= BigInt(max)
	);
}

/**
 * The keno stage: the frozen look N game in a same-origin srcDoc frame. It only presents what
 * the transport returns. The frame asks for a round; the transport (practice seeds or the USDC
 * session client, which verified the signed receipt) answers; the scene passes that answer on
 * and nothing else. No frame message can carry a payout into the host.
 */
export function KenoScene({
	transport,
	limits,
	fairView,
	onStakeRefused,
	hostMarksPractice = false,
}: {
	transport: KenoRoundTransport;
	/** Money play only. Absent for practice; a USDC scene without limits offers no stake. */
	limits?: KenoSceneLimits;
	fairView: () => Promise<KenoFairView>;
	/** A stake-sized server refusal (spin_cap and kin): the caller closes that rung and above. */
	onStakeRefused?: (wager: KenoWager) => void;
	hostMarksPractice?: boolean;
}) {
	const usdc = transport.currency === "USDC";
	const frame = useRef<HTMLIFrameElement>(null);
	const transportRef = useRef(transport);
	transportRef.current = transport;
	const fairRef = useRef(fairView);
	fairRef.current = fairView;
	const refusedRef = useRef(onStakeRefused);
	refusedRef.current = onStakeRefused;
	const table = usdc ? (limits?.table ?? null) : null;
	const tableRef = useRef(table);
	tableRef.current = table;
	const phase = useRef<"idle" | "requesting" | "revealing">("idle");
	const roundGen = useRef(0);
	const activeRequestId = useRef<string | null>(null);
	const resting =
		transport.currency === "practice" && !hostMarksPractice
			? PRACTICE_LINE
			: null;
	const restingRef = useRef(resting);
	restingRef.current = resting;
	const [message, setMessage] = useState<string | null>(resting);
	const [row, setRow] = useState<{ risk: KenoRisk; picks: number } | null>(
		null,
	);
	const [engineReady, setEngineReady] = useState(false);
	const [frameDocument] = useState(() => kenoDocumentFor(transport.currency));

	const send = useCallback((command: KenoHostCommand) => {
		frame.current?.contentWindow?.postMessage(command, window.location.origin);
	}, []);
	const limitWire = usdc
		? (table ?? {
				classic: Array(10).fill("0"),
				low: Array(10).fill("0"),
				medium: Array(10).fill("0"),
				high: Array(10).fill("0"),
			})
		: null;
	const limitKey = JSON.stringify(limitWire);
	const limitRef = useRef(limitWire);
	limitRef.current = limitWire;
	// biome-ignore lint/correctness/useExhaustiveDependencies: `limitKey` is the identity of `limitWire`
	useEffect(() => {
		send({ type: "keno:stake-limits", limits: limitRef.current });
	}, [limitKey, send]);

	useEffect(() => {
		let mounted = true;
		const fail = (id: string, error: unknown, wager?: KenoWager) => {
			reportPlayerErrorDiagnostic("keno round", error);
			let copy = playerErrorCopy(error, "We could not complete that round.");
			if (wager !== undefined && isKenoStakeRefusal(error)) {
				refusedRef.current?.(wager);
				copy = KENO_STAKE_REFUSED_COPY;
			}
			setMessage(copy);
			send({ type: "keno:round-result", id, error: copy });
		};
		const receive = async (event: MessageEvent) => {
			if (
				event.origin !== window.location.origin ||
				event.source !== frame.current?.contentWindow
			)
				return;
			const decoded = decodeKenoHostMessage(event.data, {
				onExcessProperty: "error",
				errors: "first",
			});
			if (Exit.isFailure(decoded)) return;
			const request = decoded.value;
			const current = transportRef.current;
			if (request.type === "keno:engine-ready") {
				setEngineReady(true);
				return;
			}
			if (request.type === "keno:ready") {
				reportGameBoardPlayable();
				send({ type: "keno:stake-limits", limits: limitRef.current });
				const balanceMicro = current.balanceMicro();
				if (balanceMicro !== null && phase.current === "idle")
					send({ type: "keno:balance", balanceMicro });
				return;
			}
			if (request.type === "keno:row") {
				setRow({ risk: request.risk, picks: Number(request.picks) });
				return;
			}
			if (request.type === "keno:diagnostic") {
				reportPlayerErrorDiagnostic("keno presentation", request.message);
				return;
			}
			if (request.type === "keno:fair") {
				try {
					const view = await fairRef.current();
					if (mounted) send({ type: "keno:fair-result", id: request.id, view });
				} catch (error) {
					reportPlayerErrorDiagnostic("keno fair check", error);
					if (mounted)
						send({
							type: "keno:fair-result",
							id: request.id,
							error: "The fairness check could not load.",
						});
				}
				return;
			}
			if (request.type === "keno:revealed") {
				if (
					phase.current !== "revealing" ||
					request.id !== activeRequestId.current
				)
					return;
				phase.current = "idle";
				activeRequestId.current = null;
				const balanceMicro = current.balanceMicro();
				if (balanceMicro !== null) send({ type: "keno:balance", balanceMicro });
				// The settled round moves the header balance now, not on the next poll.
				if (current.currency === "USDC") publishLive("money");
				return;
			}
			if (phase.current !== "idle") {
				send({
					type: "keno:round-result",
					id: request.id,
					error: "A round is already in progress.",
				});
				return;
			}
			phase.current = "requesting";
			const gen = ++roundGen.current;
			activeRequestId.current = request.id;
			setMessage(restingRef.current);
			let wager: KenoWager | undefined;
			try {
				wager = kenoRequestWager(request);
				if (current.currency === "USDC") {
					const limits = tableRef.current;
					if (limits === null)
						throw new PlayerFacingError(KENO_LIMITS_LOADING_COPY);
					if (!tableAllows(limits, wager))
						throw new PlayerFacingError(OVER_LIMIT_COPY);
				}
				// The only round that ever crosses the bridge is the transport's own answer.
				const round = await current.play(wager);
				if (!mounted || gen !== roundGen.current) return;
				phase.current = "revealing";
				send({ type: "keno:round-result", id: request.id, round });
			} catch (error) {
				if (!mounted || gen !== roundGen.current) return;
				phase.current = "idle";
				activeRequestId.current = null;
				fail(request.id, error, wager);
			}
		};
		addEventListener("message", receive);
		return () => {
			mounted = false;
			removeEventListener("message", receive);
		};
	}, [send]);

	// Stage watchdog: the frame's request is answered with an error, which re-arms FIRE.
	// The transport keeps its pending request, so firing again retries the same wager.
	useEffect(
		() =>
			registerRoundRecovery("keno", {
				confirmedBalanceMicro: () => {
					const balance = transportRef.current.balanceMicro();
					return balance === null ? null : BigInt(balance);
				},
				recoverToIdle: (confirmed) => {
					if (phase.current !== "requesting") return;
					roundGen.current += 1;
					phase.current = "idle";
					const id = activeRequestId.current;
					activeRequestId.current = null;
					setMessage(STALLED_COPY);
					if (id !== null)
						send({ type: "keno:round-result", id, error: STALLED_COPY });
					if (confirmed !== null)
						send({ type: "keno:balance", balanceMicro: confirmed.toString() });
				},
			}),
		[send],
	);

	const rowNotice =
		usdc && row !== null && row.picks > 0
			? table === null
				? KENO_LIMITS_LOADING_COPY
				: table[row.risk]?.[row.picks - 1] === "0"
					? KENO_ROW_CLOSED_COPY
					: null
			: null;
	const statusText = message ?? rowNotice;
	return (
		<div className="relative flex h-full min-h-0 w-full flex-col bg-[#061d25]">
			<div
				role="status"
				aria-live="polite"
				className={
					statusText === null
						? "sr-only"
						: "z-10 flex min-h-10 items-center bg-[#061d25] px-3 py-1 text-xs text-amber-100"
				}
			>
				{statusText}
			</div>
			<iframe
				ref={frame}
				srcDoc={frameDocument}
				title="Swoob Keno, pick up to ten numbers and watch ten balls drop"
				className={`min-h-0 w-full flex-1 border-0 max-md:flex-none ${KENO_PHONE_FRAME_HEIGHT}`}
				allow="autoplay; fullscreen"
				data-keno-currency={transport.currency}
			/>
			<EngineLoaderHold ready={engineReady} />
		</div>
	);
}
