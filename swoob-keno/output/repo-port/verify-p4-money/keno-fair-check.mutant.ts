/**
 * Fair Check data for SWOOB KENO (Domain A, pure; PLAN H F1). No UI: phase 4 mounts it.
 *
 * F1: the session commit is shown the moment the lane opens, and every round is verified
 * once the lane closes. Nothing here says "hash ok" for a round on its own word.
 *
 * REVEAL PATH (traced, not invented):
 *   - the server puts r in the lane status only when the lane state is "closed"
 *     (lib/originals/session/net-session-v3-lifecycle.server.ts:599-605, wire field
 *     `revealedRBase64`, session-v3-http-contract.ts:91);
 *   - the client parses it (session-v3-client-json.client.ts:179) and verifyV3LaneStatus
 *     refuses a status whose r does not hash to the lane's commit
 *     (session-v3-client-verify.client.ts:157-166);
 *   - client.status() / client.ownedStatus(laneId) return that status.
 *   s = deriveSessionSeed(r, sessionId, player) (session-seed.ts) and commit = sha256(s).
 *
 * This module re-derives all of it itself: it checks sha256(s) against the commit it
 * captured at open, recomputes every recorded round's seed_n = spinOutcomeSeed(s, clientSeed,
 * nonce), then the draw and the payout through kenoGameContract.resolvePayout and
 * kenoResolveRound, and compares them with what the round showed and what its signed receipt
 * paid. A round is recorded on this device as it is verified (keno-usdc-transport.ts,
 * recovery); rounds the lane holds that this device never saw are listed, not guessed.
 */
import { PublicKey } from "@solana/web3.js";
import {
	KENO_GAME_CODE,
	kenoGameContract,
	kenoResolveRound,
} from "@/lib/originals/keno-game-contract";
import { bytesEqual, bytesToHex } from "@/lib/originals/session/session-bytes";
import {
	type BetIntent,
	decodeIntentCanonical,
	encodeIntentCanonical,
} from "@/lib/originals/session/session-intent";
import type { LaneRoundEvidence } from "@/lib/originals/session/session-intent-key.client";
import {
	deriveSessionSeed,
	sessionCommit,
	spinOutcomeSeed,
} from "@/lib/originals/session/session-seed";
import { decodeSessionBase64 } from "@/lib/originals/session/session-v3-open.client";
import type { KenoPlaybackRound } from "../keno-round-transport";
import type { KenoVerifiedSpin } from "../keno-usdc-transport";

export interface KenoFairCheckLane {
	readonly sessionId: bigint;
	/** The player's wallet public key, 32 bytes. */
	readonly player: Uint8Array;
	/** sha256(s), signed into the open terms before any wager. */
	readonly commit: Uint8Array;
}

/** What one round claimed while the lane was open. */
export interface KenoFairRecord {
	readonly intent: BetIntent;
	readonly outcomeSeed: Uint8Array;
	readonly receiptPayoutMicro: bigint;
	/** The draw the stage was given, in order. */
	readonly drawn: readonly number[];
}

export type KenoRoundVerdict =
	| { readonly nonce: bigint; readonly verdict: "ok" }
	| {
			readonly nonce: bigint;
			readonly verdict:
				| "seed_mismatch"
				| "draw_mismatch"
				| "payout_mismatch"
				| "invalid_round";
			readonly detail: string;
	  };

export interface KenoFairCheckResult {
	/** sha256(deriveSessionSeed(r)) equals the commit captured at open. */
	readonly commitMatches: boolean;
	readonly rounds: readonly KenoRoundVerdict[];
	/** Spin nonces the lane signed that this device holds no keno record for. */
	readonly unrecordedNonces: readonly bigint[];
	/** The commit matches and no round this device recorded failed. Says nothing of unrecorded rounds. */
	readonly noRecordedRoundFailed: boolean;
	/**
	 * The strict verdict: the commit matches, the lane's spin count is known, every one of those
	 * rounds is recorded here and every one is "ok". The only result a UI may call "all verified".
	 */
	readonly everyLaneRoundVerified: boolean;
	/** Same as everyLaneRoundVerified (kept for callers); never true while a round is unrecorded. */
	readonly allRecordedRoundsOk: boolean;
}

const playerKey = (walletAddress: string): Uint8Array => {
	const parsed = new PublicKey(walletAddress);
	if (parsed.toBase58() !== walletAddress)
		throw new Error("noncanonical wallet address");
	return parsed.toBytes();
};

/** The Fair Check identity of a bound lane (client.boundLane()). */
export function kenoFairCheckLane(lane: {
	readonly sessionId: bigint;
	readonly walletAddress: string;
	readonly commit: Uint8Array;
}): KenoFairCheckLane {
	if (lane.commit.length !== 32)
		throw new Error("lane commit must be 32 bytes");
	return {
		sessionId: lane.sessionId,
		player: playerKey(lane.walletAddress),
		commit: Uint8Array.from(lane.commit),
	};
}

/** r from a lane status, only once the lane is closed; null before that. */
export function kenoRevealedR(status: {
	readonly state: string;
	readonly revealedRBase64: string | null;
}): Uint8Array | null {
	if (status.state !== "closed" || status.revealedRBase64 === null) return null;
	return decodeSessionBase64(status.revealedRBase64, 32);
}

function verifyRound(
	s: Uint8Array,
	lane: KenoFairCheckLane,
	record: KenoFairRecord,
): KenoRoundVerdict {
	const { intent } = record;
	const nonce = intent.nonce;
	let expectedPayout: bigint;
	let expectedDrawn: readonly number[];
	try {
		if (
			intent.gameCode !== KENO_GAME_CODE ||
			!bytesEqual(intent.rulesHash, kenoGameContract.rulesHash) ||
			intent.sessionId !== lane.sessionId
		)
			throw new Error("round is not a keno round of this lane");
		const params = kenoGameContract.decodeParams(intent.params);
		const seed = spinOutcomeSeed(s, intent.clientSeed, nonce);
		if (!bytesEqual(seed, record.outcomeSeed))
			return {
				nonce,
				verdict: "seed_mismatch",
				detail: `seed_n ${bytesToHex(seed)} differs from the shown ${bytesToHex(record.outcomeSeed)}`,
			};
		expectedDrawn = kenoResolveRound({
			s,
			clientSeed: intent.clientSeed,
			nonce,
			params,
		}).drawn;
		expectedPayout = kenoGameContract.resolvePayout({
			s,
			clientSeed: intent.clientSeed,
			nonce,
			params,
			stakeMicro: intent.stakeMicro,
		});
	} catch (error) {
		return {
			nonce,
			verdict: "invalid_round",
			detail: error instanceof Error ? error.message : "unreadable round",
		};
	}
	if (
		expectedDrawn.length !== record.drawn.length ||
		expectedDrawn.some((n, i) => record.drawn[i] !== n)
	)
		return {
			nonce,
			verdict: "draw_mismatch",
			detail: `draw ${expectedDrawn.join(",")} differs from the shown ${record.drawn.join(",")}`,
		};
	if (expectedPayout !== record.receiptPayoutMicro)
		return {
			nonce,
			verdict: "payout_mismatch",
			detail: `payout ${expectedPayout} differs from the receipt ${record.receiptPayoutMicro}`,
		};
	return { nonce, verdict: "ok" };
}

/**
 * Verify a closed lane from its revealed r. `lastSpinNonce`, when given (the close receipt's
 * nonce minus one), lists every spin nonce 1..lastSpinNonce this device has no record for.
 */
export function verifyKenoClosedLane(args: {
	readonly lane: KenoFairCheckLane;
	readonly r: Uint8Array;
	readonly records: readonly KenoFairRecord[];
	readonly lastSpinNonce?: bigint;
}): KenoFairCheckResult {
	const s = deriveSessionSeed({
		r: args.r,
		sessionId: args.lane.sessionId,
		player: args.lane.player,
	});
	const commitMatches = bytesEqual(sessionCommit(s), args.lane.commit);
	const ordered = [...args.records].sort((a, b) =>
		a.intent.nonce < b.intent.nonce
			? -1
			: a.intent.nonce > b.intent.nonce
				? 1
				: 0,
	);
	const rounds = ordered.map((record) => verifyRound(s, args.lane, record));
	const seen = new Set(ordered.map((record) => record.intent.nonce));
	const unrecordedNonces: bigint[] = [];
	if (args.lastSpinNonce !== undefined)
		for (let n = 1n; n <= args.lastSpinNonce; n++)
			if (!seen.has(n)) unrecordedNonces.push(n);
	const noRecordedRoundFailed =
		commitMatches && rounds.every((round) => round.verdict === "ok");
	const everyLaneRoundVerified =
		noRecordedRoundFailed &&
		args.lastSpinNonce !== undefined &&
		unrecordedNonces.length === 0 &&
		rounds.every(
			(round) =>
				round.nonce >= 1n &&
				args.lastSpinNonce !== undefined &&
				round.nonce <= args.lastSpinNonce,
		);
	return {
		commitMatches,
		rounds,
		unrecordedNonces,
		noRecordedRoundFailed,
		everyLaneRoundVerified,
		allRecordedRoundsOk: noRecordedRoundFailed, // MUTANT: the phase-3 MINOR-2 defect
	};
}

/**
 * Where a lane's records outlive the page: the lane's own row in the intent-key IndexedDB
 * (saveLaneRoundEvidence / readLaneRoundEvidence), or an in-memory map in tests.
 */
export interface KenoFairStore {
	load(): Promise<readonly LaneRoundEvidence[]>;
	save(evidence: LaneRoundEvidence): Promise<void>;
}

/** A keno record as lane evidence: the shown draw travels as one byte per ball. */
export function kenoFairEvidence(record: KenoFairRecord): LaneRoundEvidence {
	return {
		nonce: record.intent.nonce,
		intentWire: encodeIntentCanonical(record.intent),
		outcomeSeed: Uint8Array.from(record.outcomeSeed),
		payoutMicro: record.receiptPayoutMicro,
		shown: Uint8Array.from(record.drawn),
	};
}

/** Lane evidence back as a keno record; null when the bytes are not a keno round. */
export function kenoFairRecordFromEvidence(
	evidence: LaneRoundEvidence,
): KenoFairRecord | null {
	try {
		const intent = decodeIntentCanonical(evidence.intentWire);
		if (intent.nonce !== evidence.nonce || intent.gameCode !== KENO_GAME_CODE)
			return null;
		return {
			intent,
			outcomeSeed: Uint8Array.from(evidence.outcomeSeed),
			receiptPayoutMicro: evidence.payoutMicro,
			drawn: [...evidence.shown],
		};
	} catch {
		return null;
	}
}

export interface KenoFairCheck {
	/** Lowercase hex of the session commit, available from the moment the lane opens. */
	readonly commitHex: string;
	/** Settles once the records this device stored for the lane are loaded (or failed to load). */
	readonly loaded: Promise<void>;
	/** Record a verified round; a second record for one nonce must say the same thing. */
	record(spin: KenoVerifiedSpin, playback: KenoPlaybackRound): void;
	records(): readonly KenoFairRecord[];
	verify(r: Uint8Array, lastSpinNonce?: bigint): KenoFairCheckResult;
}

export function createKenoFairCheck(
	lane: KenoFairCheckLane,
	store?: KenoFairStore,
): KenoFairCheck {
	const byNonce = new Map<bigint, KenoFairRecord>();
	const differs = (a: KenoFairRecord, b: KenoFairRecord) =>
		!bytesEqual(a.outcomeSeed, b.outcomeSeed) ||
		a.receiptPayoutMicro !== b.receiptPayoutMicro ||
		!bytesEqual(a.intent.clientSeed, b.intent.clientSeed);
	// A stored record that disagrees with one seen live is dropped: the live one is checked.
	const loaded = (store?.load() ?? Promise.resolve([])).then(
		(stored) => {
			for (const evidence of stored) {
				const record = kenoFairRecordFromEvidence(evidence);
				if (record === null || record.intent.sessionId !== lane.sessionId)
					continue;
				if (!byNonce.has(record.intent.nonce))
					byNonce.set(record.intent.nonce, record);
			}
		},
		() => undefined,
	);
	return {
		commitHex: bytesToHex(lane.commit),
		loaded,
		record(spin, playback) {
			const next: KenoFairRecord = {
				intent: spin.intent,
				outcomeSeed: Uint8Array.from(spin.outcomeSeed),
				receiptPayoutMicro: spin.receipt.fields.payoutMicro,
				drawn: [...playback.drawn],
			};
			const prior = byNonce.get(spin.intent.nonce);
			if (prior !== undefined && differs(prior, next))
				throw new Error("keno round recorded twice with different evidence");
			byNonce.set(spin.intent.nonce, next);
			// Best effort: a failed write leaves the round unrecorded after a reload, never wrong.
			void store?.save(kenoFairEvidence(next)).catch(() => undefined);
		},
		records: () => [...byNonce.values()],
		verify: (r, lastSpinNonce) =>
			verifyKenoClosedLane({
				lane,
				r,
				records: [...byNonce.values()],
				...(lastSpinNonce === undefined ? {} : { lastSpinNonce }),
			}),
	};
}
