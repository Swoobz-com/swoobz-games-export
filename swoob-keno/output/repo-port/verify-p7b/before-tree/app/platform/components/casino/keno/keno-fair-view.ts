/**
 * The words of the keno Fair Check sheet (Domain C over keno-fair-check.ts).
 *
 * Owner ruling F1: the session lock shows from the first moment; rounds are checked only once
 * the lane closes and reveals its secret. While the lane is open nothing here says a round
 * checked out. After close the sheet says "all rounds checked" only on the strict verdict
 * (everyLaneRoundVerified); a round this device never recorded is listed, never assumed.
 */
import { RECEIPT_KIND_CLOSE } from "@/lib/originals/session/session-receipt";
import type {
	KenoFairCheck,
	KenoFairCheckResult,
	KenoRoundVerdict,
} from "./keno-fair-check";
import { kenoRevealedR } from "./keno-fair-check";
import type { KenoFairLine, KenoFairView } from "./keno-host-wire";

const plural = (n: number, one: string, many: string) =>
	`${n} ${n === 1 ? one : many}`;

export const KENO_FAIR_PRACTICE_VIEW: KenoFairView = {
	lines: [
		{ label: "STATUS", value: "Practice play" },
		{
			label: "ROUNDS",
			value:
				"Practice seeds are made on this device, so there is nothing to check",
		},
	],
};

export function kenoFairOpenView(
	commitHex: string,
	recorded: number,
): KenoFairView {
	return {
		lines: [
			{ label: "STATUS", value: "Session open, checked when you close it" },
			{ label: "SESSION LOCK", value: commitHex },
			{
				label: "ROUNDS",
				value: `${plural(recorded, "round", "rounds")} recorded on this device`,
			},
		],
	};
}

const REASON: Record<Exclude<KenoRoundVerdict["verdict"], "ok">, string> = {
	seed_mismatch: "the seed differs",
	draw_mismatch: "the draw differs",
	payout_mismatch: "the payout differs",
	invalid_round: "not a keno round of this session",
};

/** The most round lines the sheet lists; failures are always listed first. */
const MAX_ROUND_LINES = 200;

function listNonces(nonces: readonly bigint[]): string {
	const shown = nonces.slice(0, 20).map(String).join(", ");
	return nonces.length > 20 ? `${shown} and ${nonces.length - 20} more` : shown;
}

/**
 * `lastSpinNonce` is the close receipt's nonce minus one, undefined while the lane's round
 * count is not known on this device (no close receipt read yet).
 */
export function kenoFairClosedView(
	commitHex: string,
	result: KenoFairCheckResult,
	lastSpinNonce: bigint | undefined,
): KenoFairView {
	const lines: KenoFairLine[] = [
		{ label: "STATUS", value: "Session closed, secret revealed" },
		{ label: "SESSION LOCK", value: commitHex },
	];
	const failed = result.rounds.filter((round) => round.verdict !== "ok");
	const total = result.rounds.length;
	if (!result.commitMatches)
		lines.push({
			label: "re-derived",
			value: "MISMATCH, the revealed secret does not match the lock",
		});
	else if (result.everyLaneRoundVerified && total === 0)
		lines.push({
			label: "re-derived",
			value:
				"MATCH, the revealed secret matches the lock. No rounds were played in this session",
		});
	else if (result.everyLaneRoundVerified)
		lines.push({
			label: "re-derived",
			value: `MATCH, all ${plural(total, "round", "rounds")} checked`,
		});
	else if (failed.length > 0)
		lines.push({
			label: "re-derived",
			value: `MISMATCH, ${failed.length} of ${plural(total, "recorded round", "recorded rounds")} do not match`,
		});
	else if (lastSpinNonce === undefined)
		lines.push({
			label: "re-derived",
			value: `PARTIAL, ${plural(total, "recorded round matches", "recorded rounds match")}, the number of rounds in this session is not known yet`,
		});
	else if (result.unrecordedNonces.length > 0)
		lines.push({
			label: "re-derived",
			value: `PARTIAL, ${plural(total, "recorded round matches", "recorded rounds match")}, some rounds were not recorded here`,
		});
	else
		lines.push({
			label: "re-derived",
			value: `PARTIAL, ${plural(total, "recorded round matches", "recorded rounds match")}, a recorded round is outside this session's rounds 1 to ${lastSpinNonce}`,
		});
	const ordered = [
		...failed,
		...result.rounds.filter((r) => r.verdict === "ok"),
	];
	for (const round of ordered.slice(0, MAX_ROUND_LINES))
		lines.push({
			label: "ROUND",
			value:
				round.verdict === "ok"
					? `${round.nonce} matches`
					: `${round.nonce} does not match: ${REASON[round.verdict]}`,
		});
	if (ordered.length > MAX_ROUND_LINES)
		lines.push({
			label: "ROUNDS",
			value: `${ordered.length - MAX_ROUND_LINES} more checked rounds not listed`,
		});
	if (result.unrecordedNonces.length > 0)
		lines.push({
			label: "NOT RECORDED",
			value: `round ${listNonces(result.unrecordedNonces)}, played on another device or before a reload`,
		});
	return { lines };
}

/** The lane status fields the Fair Check reads. */
export interface KenoFairStatusPort {
	status(): Promise<{
		readonly wire: {
			readonly state: string;
			readonly revealedRBase64: string | null;
		};
		readonly latestReceipt: {
			readonly fields: { readonly kind: number; readonly nonce: bigint };
		} | null;
	}>;
}

/** Build the sheet for a USDC lane: the lock while open, every round once closed. */
export async function kenoUsdcFairView(
	fairCheck: KenoFairCheck,
	client: KenoFairStatusPort,
): Promise<KenoFairView> {
	await fairCheck.loaded;
	const status = await client.status();
	const r = kenoRevealedR(status.wire);
	if (r === null)
		return kenoFairOpenView(fairCheck.commitHex, fairCheck.records().length);
	const close = status.latestReceipt;
	const lastSpinNonce =
		close !== null && close.fields.kind === RECEIPT_KIND_CLOSE
			? close.fields.nonce - 1n
			: undefined;
	return kenoFairClosedView(
		fairCheck.commitHex,
		fairCheck.verify(r, lastSpinNonce),
		lastSpinNonce,
	);
}
