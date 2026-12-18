/**
 * Recovery of a signed keno round that is still owed after a reload (Domain A).
 *
 * The session client keeps the exact signed request in this device's key store until the
 * server's receipt is verified. On mount the game asks `pendingSpinIntent` (no network)
 * whether one is owed; if it is a keno intent it calls `retryPendingSpin`, which re-sends the
 * SAME signed bytes (the server answers a committed round as a replay, never a second
 * stake) and runs the keno replay check before it acknowledges. A pending intent of another
 * game is refused here: only that game can show and verify its own round.
 */
import { PlayerFacingError } from "@/lib/casino/player-error-copy";
import { KENO_GAME_CODE } from "@/lib/originals/keno-game-contract";
import type { OriginalsV3SessionClient } from "@/lib/originals/session/session-v3-client.client";
import type { VerifiedV3Spin } from "@/lib/originals/session/session-v3-client-verify.client";
import type { KenoPlaybackRound } from "./keno-round-transport";
import {
	type KenoVerifiedRoundSink,
	kenoPlaybackFromVerifiedSpin,
} from "./keno-usdc-transport";

export const KENO_FOREIGN_PENDING_COPY =
	"Return to the game with your pending round, or close this session.";

export type KenoRecoveryClient = Pick<
	OriginalsV3SessionClient,
	"pendingSpinIntent" | "retryPendingSpin"
>;

export interface KenoRecovered {
	readonly spin: VerifiedV3Spin;
	readonly playback: KenoPlaybackRound;
}

/**
 * One recovery per session client. `pending` answers from the local key store whether a
 * signed round is still owed; `done` settles once that round is replayed and verified, or
 * at once with null when there is none.
 */
export interface KenoRecoveryFlight {
	readonly pending: Promise<boolean>;
	readonly done: Promise<KenoRecovered | null>;
}

/** React can replay mount effects while the first signed recovery is still in flight. */
const recoveryFlights = new WeakMap<KenoRecoveryClient, KenoRecoveryFlight>();

export function resumeKenoRound(
	client: KenoRecoveryClient,
	onVerifiedRound?: KenoVerifiedRoundSink,
): KenoRecoveryFlight {
	const existing = recoveryFlights.get(client);
	if (existing !== undefined) return existing;
	const intent = client.pendingSpinIntent();
	const pending = intent.then(
		(value) => value !== null,
		() => false,
	);
	const done = (async (): Promise<KenoRecovered | null> => {
		const pendingIntent = await intent;
		if (pendingIntent === null) return null;
		if (pendingIntent.gameCode !== KENO_GAME_CODE)
			throw new PlayerFacingError(KENO_FOREIGN_PENDING_COPY);
		let playback: KenoPlaybackRound | null = null;
		const spin = await client.retryPendingSpin((verified) => {
			const replayed = kenoPlaybackFromVerifiedSpin(verified);
			playback = replayed;
			onVerifiedRound?.(verified, replayed);
		});
		if (spin === null) return null;
		if (playback === null)
			throw new Error("keno recovery acknowledged an unverified round");
		return { spin, playback };
	})();
	const flight: KenoRecoveryFlight = { pending, done };
	recoveryFlights.set(client, flight);
	const clear = () => {
		if (recoveryFlights.get(client) === flight) recoveryFlights.delete(client);
	};
	void done.then(clear, clear);
	return flight;
}
