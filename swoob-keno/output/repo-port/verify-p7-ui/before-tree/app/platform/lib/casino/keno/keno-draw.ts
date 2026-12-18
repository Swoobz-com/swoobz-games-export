/** Synchronous port of the frozen SWOOB KENO provably-fair draw. Domain A.
 *
 * Source: swoob-keno output/s17-betui/b1-world/tree/framework/fair.js, md5
 * 0097b9ca346dd7f9802f58fc134ddfe5 (pinned in keno-constants.json). That file
 * runs on async WebCrypto; this one runs the same algorithm on
 * @noble/hashes, synchronously, and must produce the same draw bit for bit
 * (checked against oracle/ by keno-draw.test.ts and keno-parity-1m.test.ts).
 *
 *   roundKey = SHA-256(serverSeed ':' clientSeed ':' nonce ':' tag ':P' picksCommit)
 *   stream   = SHA-256(roundKey ':' ctr) for ctr = 0, 1, 2, ... (32 bytes each)
 *   uniform  = big-endian 16-bit words, rejected at or above 65536 - 65536 % n
 *   draw     = partial Fisher-Yates over [0, boardSize), `count` steps
 *
 * The algorithm is NOT changed here. Mapping session seeds onto these inputs
 * belongs to the game contract, not to this module. */
import { sha256 } from "@noble/hashes/sha2";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils";
import constants from "./keno-constants.json";

export const KENO_TAG = constants.tag;

/** SHA-256 of the canonical draw and stake constants, one `key=value` line
 * each: the tag, boardSize, drawCount and the wager ladder in micro-units.
 * The values are the frozen source's (round.js TAG and WAGER_LADDER, math.js
 * BOARD_SIZE and DRAW_COUNT), as generate-oracle.mjs wrote them into
 * oracle/tables.json; keno-draw.test.ts recomputes this pin from that file. */
export const KENO_CONSTANTS_SHA256 =
	"227698ea04b5366b2b3fb46429d5ee919df52558698186c30d8e7839ac8a0089";

export interface KenoPinnedConstants {
	readonly tag: string;
	readonly boardSize: number;
	readonly drawCount: number;
	readonly wagerLadderMicro: readonly (string | bigint)[];
}

export function kenoConstantsFingerprint(c: KenoPinnedConstants): string {
	const canon =
		`tag=${c.tag}\nboardSize=${c.boardSize}\ndrawCount=${c.drawCount}\n` +
		`ladder=${c.wagerLadderMicro.map((w) => w.toString()).join(",")}\n`;
	return bytesToHex(sha256(utf8ToBytes(canon)));
}

/** Throws unless the constants hash to KENO_CONSTANTS_SHA256. Pure: the tests
 * feed it mutated copies. */
export function assertKenoConstants(c: KenoPinnedConstants): void {
	if (kenoConstantsFingerprint(c) !== KENO_CONSTANTS_SHA256)
		throw new Error("keno draw constants differ from the frozen source");
}

// Load gate: the draw module fails closed on its own, before any draw runs.
assertKenoConstants(constants);

export function kenoSha256Hex(input: string): string {
	return bytesToHex(sha256(utf8ToBytes(input)));
}

/** Counter-mode byte reader keyed on roundKeyHex (fair.js:35-41). */
function byteStream(roundKeyHex: string): () => number {
	let ctr = 0;
	let block: Uint8Array = new Uint8Array(0);
	let at = 0;
	return () => {
		if (at >= block.length) {
			block = sha256(utf8ToBytes(`${roundKeyHex}:${ctr++}`));
			at = 0;
		}
		const b = block[at++];
		if (b === undefined) throw new Error("byte stream underflow");
		return b;
	};
}

/** Largest multiple of n in a 16-bit word (fair.js:45). */
export function kenoRejectionLimit(n: number): number {
	return 65536 - (65536 % n);
}

/** Uniform integer in [0, n) by rejection on 16-bit words (fair.js:48-55). */
function uniform(next: () => number, n: number): number {
	const limit = kenoRejectionLimit(n);
	for (;;) {
		const hi = next();
		const lo = next();
		const w = hi * 256 + lo;
		if (w < limit) return w % n;
	}
}

/** Length-prefixed, numerically sorted pick commitment (fair.js:58-64). */
export function kenoPicksCommit(picks: readonly number[]): string {
	if (!Array.isArray(picks) || picks.length === 0)
		throw new TypeError("picks required for the commitment");
	if (!picks.every((p) => Number.isInteger(p) && p >= 0))
		throw new TypeError("picks must be non-negative integers");
	const sorted = picks.slice().sort((a, b) => a - b);
	for (let i = 1; i < sorted.length; i++)
		if (sorted[i] === sorted[i - 1]) throw new TypeError("duplicate pick");
	return `${sorted.length}:${sorted.join(",")}`;
}

export interface KenoRoundKeyInput {
	readonly serverSeedHex: string;
	readonly clientSeed: string;
	readonly nonce: number;
	readonly tag: string;
	readonly picks: readonly number[];
}

/** fair.js:65-71, same guards in the same order. */
export function kenoRoundKeyHex(input: KenoRoundKeyInput): string {
	const { serverSeedHex, clientSeed, nonce, tag, picks } = input;
	if (
		typeof serverSeedHex !== "string" ||
		!/^[0-9a-f]{64}$/.test(serverSeedHex)
	)
		throw new TypeError("serverSeedHex must be 32 bytes hex");
	if (typeof clientSeed !== "string" || !clientSeed)
		throw new TypeError("clientSeed required");
	if (!Number.isInteger(nonce) || nonce < 0)
		throw new TypeError("nonce must be a non-negative int");
	if (typeof tag !== "string" || !tag) throw new TypeError("tag required");
	return kenoSha256Hex(
		`${serverSeedHex}:${clientSeed}:${nonce}:${tag}:P${kenoPicksCommit(picks)}`,
	);
}

export interface KenoDrawInput extends KenoRoundKeyInput {
	readonly boardSize: number;
	readonly count: number;
}

/** Draw `count` distinct numbers out of [0, boardSize), in draw order
 * (fair.js:74-87). */
export function kenoDeriveDraw(input: KenoDrawInput): {
	roundKeyHex: string;
	drawn: number[];
} {
	const { boardSize, count } = input;
	if (!Number.isInteger(boardSize) || boardSize < 2 || boardSize > 65536)
		throw new RangeError("boardSize");
	if (!Number.isInteger(count) || count < 1 || count > boardSize)
		throw new RangeError("count");
	const roundKeyHex = kenoRoundKeyHex(input);
	const next = byteStream(roundKeyHex);
	const pool = Array.from({ length: boardSize }, (_, i) => i);
	const drawn: number[] = [];
	for (let i = 0; i < count; i++) {
		const j = i + uniform(next, boardSize - i);
		const a = pool[i];
		const b = pool[j];
		if (a === undefined || b === undefined) throw new Error("pool index");
		pool[i] = b;
		pool[j] = a;
		drawn.push(b);
	}
	return { roundKeyHex, drawn };
}

/** The game's own draw: 40 numbers, 10 drawn, the source TAG (round.js:13,
 * one tag for every risk, so the draw never depends on the risk). */
export function kenoDrawRound(input: Omit<KenoRoundKeyInput, "tag">): {
	roundKeyHex: string;
	drawn: number[];
} {
	return kenoDeriveDraw({
		...input,
		tag: KENO_TAG,
		boardSize: constants.boardSize,
		count: constants.drawCount,
	});
}
