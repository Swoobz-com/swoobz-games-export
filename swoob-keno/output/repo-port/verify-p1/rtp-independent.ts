/* INDEPENDENT verifier, item 1 + 2 (read-only).
 * Cells are parsed from the FROZEN SOURCE TEXT (js/math.js), never from the TS
 * port and never from oracle/. Binomials, hypergeometric RTP and the floor-once
 * payout are re-implemented here from scratch. */
import { readFileSync } from "node:fs";
import {
	KENO_TABLES_BPS,
	KENO_WAGER_LADDER_MICRO,
	kenoMultiplierBps,
	kenoSettlePayoutMicro,
	kenoRtpRational,
	type KenoRisk,
} from "../../../../../../../../swoobz-keno/app/platform/lib/casino/keno/keno-math.ts";

const SRC =
	"C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/s17-betui/b1-world/tree";
const REPO = "C:/Users/Erstr/swoobz-keno/app/platform/lib/casino/keno";

/* ---- 1. parse the four tables out of the SOURCE TEXT ---- */
const text = readFileSync(`${SRC}/js/math.js`, "utf8");
function block(startRe: RegExp): string {
	const m = startRe.exec(text);
	if (!m) throw new Error(`block not found: ${startRe}`);
	const from = m.index + m[0].length;
	const end = text.indexOf("\n}", from);
	return text.slice(from, end);
}
function parseRows(body: string): Map<number, bigint[]> {
	const rows = new Map<number, bigint[]>();
	for (const line of body.split("\n")) {
		const m = /^\s*(\d+)\s*:\s*\[([^\]]*)\]/.exec(line);
		if (!m) continue;
		const cells = m[2]
			.split(",")
			.map((s) => s.trim())
			.filter((s) => s.length > 0)
			.map((s) => {
				if (!/^\d[\d_]*n$/.test(s)) throw new Error(`bad cell literal ${s}`);
				return BigInt(s.slice(0, -1).replaceAll("_", ""));
			});
		rows.set(Number(m[1]), cells);
	}
	return rows;
}
const srcTables = new Map<string, Map<number, bigint[]>>([
	["classic", parseRows(block(/export const PAYTABLE_BPS = Object\.freeze\(\{/))],
	["low", parseRows(block(/const LOW_BPS = \{/))],
	["medium", parseRows(block(/const MEDIUM_BPS = \{/))],
	["high", parseRows(block(/const HIGH_BPS = \{/))],
]);
const RISKS = ["classic", "low", "medium", "high"] as const;

/* ---- 2. own exact combinatorics ---- */
function C(n: number, k: number): bigint {
	if (k < 0 || k > n || n < 0) return 0n;
	let num = 1n;
	let den = 1n;
	for (let i = 0; i < k; i++) {
		num *= BigInt(n - i);
		den *= BigInt(i + 1);
	}
	return num / den;
}
const TOTAL = C(40, 10);
if (TOTAL !== 847660528n) throw new Error(`C(40,10) = ${TOTAL}`);

/* ---- 3. shape, RTP, mismatches ---- */
const oracle = JSON.parse(readFileSync(`${REPO}/oracle/tables.json`, "utf8"));
let cellMismatchTs = 0;
let cellMismatchOracle = 0;
let hitWaysMismatch = 0;
let rtpMismatchTs = 0;
let rtpMismatchOracle = 0;
const report: {
	risk: string;
	n: number;
	rtp: string;
	rtpFloor: bigint;
	inBand: boolean;
	maxMultX: string;
}[] = [];

for (const risk of RISKS) {
	const srcTable = srcTables.get(risk)!;
	if (srcTable.size !== 10) throw new Error(`${risk}: ${srcTable.size} rows`);
	for (let n = 1; n <= 10; n++) {
		const src = srcTable.get(n)!;
		if (src.length !== n + 1) throw new Error(`${risk} row ${n} length ${src.length}`);

		// (a) TS port cells
		const ts = KENO_TABLES_BPS[risk as KenoRisk][n - 1]!;
		if (ts.length !== src.length || src.some((v, k) => v !== ts[k])) {
			cellMismatchTs += src.filter((v, k) => v !== ts[k]).length || 1;
			console.log(`CELL MISMATCH ts  ${risk}/${n}: src=${src} ts=${ts}`);
		}
		// (b) oracle cells + hit-ways
		const orow = oracle.rows.find((r: any) => r.risk === risk && r.picks === n);
		const ocells = orow.cellsBps.map((s: string) => BigInt(s));
		if (ocells.length !== src.length || src.some((v, k) => v !== ocells[k])) {
			cellMismatchOracle += src.filter((v, k) => v !== ocells[k]).length || 1;
			console.log(`CELL MISMATCH ora ${risk}/${n}: src=${src} oracle=${ocells}`);
		}
		for (let k = 0; k <= n; k++) {
			const mine = C(n, k) * C(40 - n, 10 - k);
			if (mine !== BigInt(orow.hitWays[k])) {
				hitWaysMismatch++;
				console.log(`HITWAYS MISMATCH ${risk}/${n}/${k}: mine=${mine} oracle=${orow.hitWays[k]}`);
			}
		}

		// (c) my own exact RTP
		let num = 0n;
		for (let k = 0; k <= n; k++) num += C(n, k) * C(40 - n, 10 - k) * src[k]!;
		const rtpFloor = num / TOTAL;
		// exact decimal, 6 dp of a bps value
		const scaled = (num * 1_000_000n) / TOTAL;
		const rtp = `${scaled / 1_000_000n}.${(scaled % 1_000_000n).toString().padStart(6, "0")}`;

		// against the TS port's rational
		const tsR = kenoRtpRational(n, risk as KenoRisk);
		if (tsR.den !== TOTAL || tsR.num !== num) {
			rtpMismatchTs++;
			console.log(`RTP MISMATCH ts ${risk}/${n}: mine=${num}/${TOTAL} ts=${tsR.num}/${tsR.den}`);
		}
		if (BigInt(orow.rtpNum) !== num || BigInt(orow.rtpDen) !== TOTAL || BigInt(orow.rtpBpsFloor) !== rtpFloor) {
			rtpMismatchOracle++;
			console.log(`RTP MISMATCH oracle ${risk}/${n}`);
		}

		// (d) max multiplier of the row, recomputed from the SRC cells
		let maxCell = 0n;
		for (const c of src) if (c > maxCell) maxCell = c;
		const maxTs = kenoMultiplierBps(n, n, risk as KenoRisk);
		const monotonic = src.every((v, k) => k === 0 || v >= src[k - 1]!);
		if (monotonic && maxCell !== src[n]) throw new Error("top is not the max");
		if (maxTs !== maxCell) console.log(`MAXMULT MISMATCH ${risk}/${n}: src=${maxCell} ts=${maxTs}`);

		report.push({
			risk,
			n,
			rtp,
			rtpFloor,
			inBand: rtpFloor >= 9600n && num <= 9700n * TOTAL && num >= 9600n * TOTAL,
			maxMultX: `${maxCell / 10000n}.${(maxCell % 10000n).toString().padStart(4, "0")}`,
		});
	}
}

console.log("\n| risk | picks | exact RTP (bps) | in [9600,9700] | max mult |");
console.log("|---|---|---|---|---|");
for (const r of report)
	console.log(`| ${r.risk} | ${r.n} | ${r.rtp} | ${r.inBand ? "yes" : "NO"} | ${r.maxMultX}x |`);

const sorted = [...report].sort((a, b) =>
	Number(BigInt(a.rtp.replace(".", "")) - BigInt(b.rtp.replace(".", ""))),
);
console.log(`\nMIN RTP: ${sorted[0]!.risk}/${sorted[0]!.n} = ${sorted[0]!.rtp} bps`);
console.log(`MAX RTP: ${sorted[39]!.risk}/${sorted[39]!.n} = ${sorted[39]!.rtp} bps`);
console.log(`rows out of band: ${report.filter((r) => !r.inBand).length}/40`);
console.log(
	`cell mismatches: vs TS port = ${cellMismatchTs}, vs oracle = ${cellMismatchOracle}; ` +
		`hit-ways mismatches = ${hitWaysMismatch}; RTP mismatches: ts = ${rtpMismatchTs}, oracle = ${rtpMismatchOracle}`,
);

/* ---- 4. ladder against round.js:15 ---- */
const rtext = readFileSync(`${SRC}/js/round.js`, "utf8");
const lm = /export const WAGER_LADDER = Object\.freeze\(\[([^\]]*)\]\)/.exec(rtext)!;
const srcLadder = lm[1]
	.split(",")
	.map((s) => s.trim())
	.filter(Boolean)
	.map((s) => BigInt(s.slice(0, -1).replaceAll("_", "")));
const tsLadder = [...KENO_WAGER_LADDER_MICRO];
console.log(`\nladder SRC   : ${srcLadder.join(",")}`);
console.log(`ladder TS    : ${tsLadder.join(",")}`);
console.log(
	`ladder equal : ${srcLadder.length === tsLadder.length && srcLadder.every((v, i) => v === tsLadder[i])}`,
);

/* ---- 5. floor-once boundaries, own arithmetic ---- */
let payoutMismatch = 0;
let floorBites = 0;
const smallest = srcLadder[0]!;
for (const risk of RISKS) {
	const t = srcTables.get(risk)!;
	for (let n = 1; n <= 10; n++) {
		const row = t.get(n)!;
		for (let hits = 0; hits <= n; hits++) {
			const mult = row[hits]!;
			for (const w of [
				0n,
				1n,
				3n,
				7n,
				99n,
				smallest,
				...srcLadder,
				100_000_000n,
				1n,
				9_999n,
				10_001n,
				1_234_567n,
			]) {
				const mine = (w * mult) / 10_000n; // floor, both non-negative
				const got = kenoSettlePayoutMicro(w, n, hits, risk as KenoRisk);
				if (mine !== got) {
					payoutMismatch++;
					console.log(`PAYOUT MISMATCH ${risk}/${n}/${hits} w=${w}: mine=${mine} ts=${got}`);
				}
				if (mult > 0n && (w * mult) % 10_000n !== 0n) floorBites++;
			}
		}
	}
}
// the largest wager at the 1000x top cell
const top = 100_000_000n;
const thousandX = 10_000_000n;
console.log(
	`\n1000x at top wager: ts=${kenoSettlePayoutMicro(top, 10, 10, "high")} mine=${(top * thousandX) / 10_000n} (= 100000.000000)`,
);
console.log(
	`payout mismatches = ${payoutMismatch}; cases where the floor truncated = ${floorBites}`,
);
