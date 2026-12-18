/* INDEPENDENT verifier, item 2 + 3: run the FROZEN SOURCE itself and compare it
 * to the TS port. Seeds are mine (sha256 of "verify-p1:<i>"), NOT the oracle's
 * parity convention, so a hard-coded oracle cannot pass this. */
import { createHash } from "node:crypto";
import {
	kenoSettlePayoutMicro,
	kenoMultiplierBps,
	kenoCountHits,
	type KenoRisk,
} from "../../../../../../../../swoobz-keno/app/platform/lib/casino/keno/keno-math.ts";
import {
	kenoDeriveDraw,
	kenoRejectionLimit,
	kenoPicksCommit,
	kenoRoundKeyHex,
	kenoSha256Hex,
	KENO_TAG,
} from "../../../../../../../../swoobz-keno/app/platform/lib/casino/keno/keno-draw.ts";

const SRC =
	"file:///C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/s17-betui/b1-world/tree";
const M: any = await import(`${SRC}/js/math.js`);
const F: any = await import(`${SRC}/framework/fair.js`);
const R: any = await import(`${SRC}/js/round.js`);
const RISKS = ["classic", "low", "medium", "high"] as const;

/* ---------- item 2: settlement against SRC settlePayout ---------- */
let mis = 0;
let cases = 0;
let truncated = 0;
const LADDER: bigint[] = [...R.WAGER_LADDER];
const WAGERS = [
	0n,
	1n,
	2n,
	3n,
	7n,
	99n,
	9_999n,
	10_000n,
	10_001n,
	1_234_567n,
	...LADDER,
	100_000_001n,
	1_000_000_000n,
];
for (const risk of RISKS)
	for (let n = 1; n <= 10; n++)
		for (let hits = 0; hits <= n; hits++) {
			if (M.multiplierBps(n, hits, risk) !== kenoMultiplierBps(n, hits, risk as KenoRisk))
				console.log(`MULT MISMATCH ${risk}/${n}/${hits}`);
			for (const w of WAGERS) {
				const a = M.settlePayout(w, n, hits, risk) as bigint;
				const b = kenoSettlePayoutMicro(w, n, hits, risk as KenoRisk);
				cases++;
				if (a !== b) {
					mis++;
					console.log(`SETTLE MISMATCH ${risk}/${n}/${hits} w=${w}: src=${a} ts=${b}`);
				}
				const mult = M.multiplierBps(n, hits, risk) as bigint;
				if ((w * mult) % 10_000n !== 0n && mult > 0n) truncated++;
			}
		}
console.log(`[item2] settle cases=${cases} mismatches=${mis} floor-truncating cases=${truncated}`);

// named boundaries
const smallest = LADDER[0]!; // 0.100000
let payingCells = 0;
let smallestMis = 0;
for (const risk of RISKS)
	for (let n = 1; n <= 10; n++)
		for (let hits = 0; hits <= n; hits++) {
			const mult = M.multiplierBps(n, hits, risk) as bigint;
			if (mult === 0n) continue;
			payingCells++;
			const a = M.settlePayout(smallest, n, hits, risk) as bigint;
			const b = kenoSettlePayoutMicro(smallest, n, hits, risk as KenoRisk);
			const expect = (smallest * mult) / 10_000n;
			if (!(a === b && b === expect)) smallestMis++;
		}
console.log(
	`[item2] smallest ladder wager (${smallest}) on all ${payingCells} paying cells: mismatches=${smallestMis}`,
);
const topW = LADDER[LADDER.length - 1]!;
console.log(
	`[item2] top wager ${topW} at 1000x: src=${M.settlePayout(topW, 10, 10, "high")} ts=${kenoSettlePayoutMicro(topW, 10, 10, "high")}`,
);
// non-integer / rounding direction: 0.100000 at 1.07x -> 10700 bps
console.log(
	`[item2] 7 micro at 3.86x: exact=${(7n * 38600n) / 10000n}+${(7n * 38600n) % 10000n}/10000 src=${M.settlePayout(7n, 1, 1)} ts=${kenoSettlePayoutMicro(7n, 1, 1)} (floors DOWN, house-favoured)`,
);
// throws
for (const bad of [-1n, 1, 1.5, "1", null, undefined]) {
	let s = "no-throw";
	let t = "no-throw";
	try {
		M.settlePayout(bad as any, 1, 1);
	} catch (e: any) {
		s = e.constructor.name;
	}
	try {
		kenoSettlePayoutMicro(bad as any, 1, 1);
	} catch (e: any) {
		t = e.constructor.name;
	}
	if (s !== t) console.log(`GUARD MISMATCH wager=${String(bad)}: src=${s} ts=${t}`);
}
console.log("[item2] wager-type guards agree");

/* ---------- item 3: 1000 OWN seeds, draw element by element ---------- */
const sha = (s: string) => createHash("sha256").update(s, "utf8").digest("hex");
function ownInputs(i: number) {
	const h = sha(`verify-p1:${i}`);
	const picksPool = [...Array(40).keys()];
	// deterministic unsorted pick set from the hash, size 1..10
	const nPicks = 1 + (parseInt(h.slice(0, 2), 16) % 10);
	const picks: number[] = [];
	let cursor = 2;
	while (picks.length < nPicks) {
		const v = parseInt(h.slice(cursor % 60, (cursor % 60) + 2), 16) % 40;
		cursor += 2;
		if (!picks.includes(picksPool[v]!)) picks.push(picksPool[v]!);
		if (cursor > 400) break;
	}
	return {
		serverSeedHex: sha(`verify-p1-server:${i}`),
		clientSeed: sha(`verify-p1-client:${i}`).slice(0, 16),
		nonce: i * 7 + 3,
		picks,
	};
}
let drawOk = 0;
let drawBad = 0;
let keyBad = 0;
let shapeBad = 0;
const tagsTried = [KENO_TAG, "SWOOBKENO:40/10:classic"];
if (tagsTried[0] !== R.TAG) console.log(`TAG MISMATCH: ts=${KENO_TAG} src=${R.TAG}`);
const hitHist = new Map<number, number>();
for (let i = 0; i < 1000; i++) {
	const inp = ownInputs(i);
	const srcRes = await F.deriveDraw({
		...inp,
		tag: R.TAG,
		boardSize: M.BOARD_SIZE,
		count: M.DRAW_COUNT,
	});
	const tsRes = kenoDeriveDraw({
		...inp,
		tag: KENO_TAG,
		boardSize: 40,
		count: 10,
	});
	const same =
		srcRes.drawn.length === tsRes.drawn.length &&
		srcRes.drawn.every((v: number, k: number) => v === tsRes.drawn[k]);
	if (same) drawOk++;
	else {
		drawBad++;
		if (drawBad < 4) console.log(`DRAW MISMATCH i=${i}: src=${srcRes.drawn} ts=${tsRes.drawn}`);
	}
	if (srcRes.roundKeyHex !== tsRes.roundKeyHex) keyBad++;
	// fairness shape: 10 distinct in range
	const set = new Set(tsRes.drawn);
	if (set.size !== 10 || tsRes.drawn.some((v) => !Number.isInteger(v) || v < 0 || v >= 40))
		shapeBad++;
	const hits = kenoCountHits(inp.picks, tsRes.drawn);
	if (hits !== M.countHits(inp.picks, srcRes.drawn)) console.log(`HITS MISMATCH i=${i}`);
	hitHist.set(hits, (hitHist.get(hits) ?? 0) + 1);
}
console.log(
	`[item3] own 1000 seeds: identical draws=${drawOk}/1000, mismatches=${drawBad}, roundKey mismatches=${keyBad}, shape violations=${shapeBad}`,
);
console.log(`[item3] hit histogram over the 1000 own rounds: ${[...hitHist].sort((a, b) => a[0] - b[0]).map(([k, v]) => `${k}:${v}`).join(" ")}`);

/* ---------- item 3: determinism + fairness properties ---------- */
const d0 = kenoDeriveDraw({ ...ownInputs(1), tag: KENO_TAG, boardSize: 40, count: 10 });
let stable = true;
for (let r = 0; r < 10; r++) {
	const d = kenoDeriveDraw({ ...ownInputs(1), tag: KENO_TAG, boardSize: 40, count: 10 });
	if (d.roundKeyHex !== d0.roundKeyHex || d.drawn.join() !== d0.drawn.join()) stable = false;
}
console.log(`[item3] 10 reruns of one seed bit-identical: ${stable}`);
let limMis = 0;
for (let n = 1; n <= 40; n++) {
	if (kenoRejectionLimit(n) !== F.rejectionLimit(n)) limMis++;
	const lim = kenoRejectionLimit(n);
	if (lim % n !== 0 || lim > 65536 || 65536 - lim >= n) limMis++; // largest multiple, no bias
}
console.log(`[item3] rejection limits 1..40 vs SRC + no-modulo-bias property: violations=${limMis}`);
let commitMis = 0;
for (const p of [[5], [37, 3, 21], [39, 0, 10, 2], [3, 29], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]])
	if (kenoPicksCommit(p) !== F.picksCommit(p)) commitMis++;
console.log(`[item3] picksCommit vs SRC: mismatches=${commitMis}; picks-in-key sample: ${kenoPicksCommit([37, 3, 21])}`);
// picks really change the draw (picks are in the key)
const a = kenoDeriveDraw({ serverSeedHex: sha("x"), clientSeed: "c", nonce: 0, tag: KENO_TAG, picks: [1, 2, 3], boardSize: 40, count: 10 });
const b = kenoDeriveDraw({ serverSeedHex: sha("x"), clientSeed: "c", nonce: 0, tag: KENO_TAG, picks: [1, 2, 4], boardSize: 40, count: 10 });
console.log(`[item3] a different pick set gives a different draw: ${a.drawn.join() !== b.drawn.join()}`);
console.log(`[item3] sha256 helper agrees with SRC: ${kenoSha256Hex("abc") === (await F.sha256Hex("abc"))}`);
// uniformity smoke: first drawn number over 20000 keys, chi-square-ish spread
const counts = new Array(40).fill(0);
for (let i = 0; i < 20000; i++) {
	const d = kenoDeriveDraw({ serverSeedHex: sha(`u:${i}`), clientSeed: "u", nonce: i, tag: KENO_TAG, picks: [0], boardSize: 40, count: 10 });
	counts[d.drawn[0]!]++;
}
const exp = 20000 / 40;
const chi = counts.reduce((s, c) => s + ((c - exp) * (c - exp)) / exp, 0);
console.log(`[item3] first-ball uniformity over 20000 draws: chi2=${chi.toFixed(1)} on 39 df (crit 54.6 @95%), min=${Math.min(...counts)} max=${Math.max(...counts)}`);
