/** The TS half of the parity digest. It writes the same line per draw as
 * generate-oracle.mjs, in the same order, with the same conventions (also
 * recorded in oracle/digest.json, which the tests compare against these). */
import { sha256 } from "@noble/hashes/sha2";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils";
import { kenoDrawRound, kenoSha256Hex } from "./keno-draw";
import {
	KENO_MAX_PICKS,
	KENO_MIN_PICKS,
	KENO_ONE_X_BPS,
	KENO_RISKS,
	KENO_WAGER_LADDER_MICRO,
	type KenoRisk,
	type KenoTables,
	kenoCountHits,
	kenoMultiplierBps,
	kenoSettlePayoutMicro,
} from "./keno-math";

export const KENO_PARITY_PICK_ORDER: readonly number[] = [
	37, 3, 21, 14, 0, 29, 8, 39, 17, 25,
];

export function kenoParityInputs(i: number) {
	return {
		serverSeedHex: kenoSha256Hex(`keno-parity:${i}`),
		clientSeed: kenoSha256Hex(`keno-parity-client:${i}`).slice(0, 16),
		nonce: i,
	};
}

function wagerFor(i: number): bigint {
	const w = KENO_WAGER_LADDER_MICRO[i % KENO_WAGER_LADDER_MICRO.length];
	if (w === undefined) throw new Error("ladder");
	return w;
}

/** One parity line. `tables` replaces the production tables (must-fail
 * control only); without it the production settle path is used. */
export function kenoParityLine(
	risk: KenoRisk,
	n: number,
	i: number,
	tables?: KenoTables,
): string {
	const picks = KENO_PARITY_PICK_ORDER.slice(0, n);
	const { roundKeyHex, drawn } = kenoDrawRound({
		...kenoParityInputs(i),
		picks,
	});
	const hits = kenoCountHits(picks, drawn);
	const wager = wagerFor(i);
	let mult: bigint;
	let payout: bigint;
	if (tables) {
		const cell = tables[risk][n - 1]?.[hits];
		if (cell === undefined) throw new Error("cell");
		mult = cell;
		payout = (wager * cell) / KENO_ONE_X_BPS;
	} else {
		mult = kenoMultiplierBps(n, hits, risk);
		payout = kenoSettlePayoutMicro(wager, n, hits, risk);
	}
	return `${risk}|${n}|${i}|${roundKeyHex}|${drawn.join(",")}|${hits}|${mult}|${wager}|${payout}\n`;
}

export function kenoParityDigest(
	seedsPerCell: number,
	tables?: KenoTables,
): { draws: number; seedsPerCell: number; sha256: string } {
	const h = sha256.create();
	let draws = 0;
	for (const risk of KENO_RISKS)
		for (let n = KENO_MIN_PICKS; n <= KENO_MAX_PICKS; n++)
			for (let i = 0; i < seedsPerCell; i++) {
				h.update(utf8ToBytes(kenoParityLine(risk, n, i, tables)));
				draws++;
			}
	return { draws, seedsPerCell, sha256: bytesToHex(h.digest()) };
}

/** Same digest, yielding to the event loop after every (risk, picks) cell, so
 * a minutes-long run does not starve the vitest worker's RPC heartbeat. */
export async function kenoParityDigestYielding(
	seedsPerCell: number,
): Promise<{ draws: number; seedsPerCell: number; sha256: string }> {
	const h = sha256.create();
	let draws = 0;
	for (const risk of KENO_RISKS)
		for (let n = KENO_MIN_PICKS; n <= KENO_MAX_PICKS; n++) {
			for (let i = 0; i < seedsPerCell; i++) {
				h.update(utf8ToBytes(kenoParityLine(risk, n, i)));
				draws++;
			}
			await new Promise((resolve) => setImmediate(resolve));
		}
	return { draws, seedsPerCell, sha256: bytesToHex(h.digest()) };
}
