// Independent RTP band: own hypergeometric, own rational compare, from the raw constants JSON.
import { readFileSync } from "node:fs";
const C = JSON.parse(
	readFileSync(
		"C:/Users/Erstr/swoobz-keno/app/platform/lib/casino/keno/keno-constants.json",
		"utf8",
	),
);
console.log("constants keys:", Object.keys(C).join(","));
const BOARD = BigInt(C.boardSize ?? C.board ?? 40);
const DRAW = BigInt(C.drawCount ?? C.draw ?? 10);
const minP = C.minPicks;
const maxP = C.maxPicks;
const fact = (n) => {
	let r = 1n;
	for (let i = 2n; i <= n; i++) r *= i;
	return r;
};
const comb = (n, k) =>
	k < 0n || k > n ? 0n : fact(n) / (fact(k) * fact(n - k));
const DEN = comb(BOARD, DRAW);
const tables = C.tablesBps ?? C.tables;
const risks = Object.keys(tables);
console.log(
	"board",
	BOARD,
	"draw",
	DRAW,
	"picks",
	minP,
	maxP,
	"den",
	DEN,
	"risks",
	risks.join(","),
);
let min = null;
let max = null;
const rows = [];
for (const risk of risks) {
	for (let n = minP; n <= maxP; n++) {
		const row = tables[risk][n - 1].map(BigInt);
		if (row.length !== n + 1)
			throw new Error("row len " + risk + "/" + n + " = " + row.length);
		let num = 0n;
		for (let k = 0n; k <= BigInt(n); k++) {
			const ways = comb(BigInt(n), k) * comb(BOARD - BigInt(n), DRAW - k);
			num += ways * row[Number(k)];
		}
		rows.push({ risk, n, num });
		if (min === null || num < min.num) min = { risk, n, num };
		if (max === null || num > max.num) max = { risk, n, num };
	}
}
const pct = (num) => Number((num * 10n ** 9n) / DEN) / 1e11;
console.log("ROWS", rows.length);
console.log(
	"MIN",
	min.risk,
	min.n,
	"exact_pct",
	pct(min.num).toFixed(6),
	"rem",
	min.num % DEN,
);
console.log(
	"MAX",
	max.risk,
	max.n,
	"exact_pct",
	pct(max.num).toFixed(6),
	"rem",
	max.num % DEN,
	"exact_bps",
	max.num / DEN,
);
for (const risk of risks) {
	const rs = rows.filter((r) => r.risk === risk);
	let lo = null;
	let hi = null;
	for (const r of rs) {
		const f = r.num / DEN;
		const c = (r.num + DEN - 1n) / DEN;
		if (lo === null || f < lo) lo = f;
		if (hi === null || c > hi) hi = c;
	}
	console.log(
		"risk",
		risk,
		"minBps",
		lo,
		"maxBps",
		hi,
		"| look-N prints",
		(Number(lo) / 100).toFixed(1) + "-" + (Number(hi) / 100).toFixed(1),
		"| floor-both would print",
		(Math.floor(Number(lo) / 10) / 10).toFixed(1) +
			"-" +
			(Math.floor(Number(hi) / 10) / 10).toFixed(1),
	);
}
console.log(
	"tile floor-low tenths",
	min.num / (DEN * 10n),
	"ceil-high tenths",
	(max.num + DEN * 10n - 1n) / (DEN * 10n),
	"floor-high tenths",
	max.num / (DEN * 10n),
);
