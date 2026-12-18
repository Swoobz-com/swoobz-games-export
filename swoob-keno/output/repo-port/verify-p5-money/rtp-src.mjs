// Independent RTP band from the FROZEN SOURCE math.js (md5 cac3139...), own hypergeometric.
const SRC =
	"file:///C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/s17-betui/b1-world/tree/js/math.js";
const m = await import(SRC);
console.log("source exports:", Object.keys(m).join(","));
const BOARD = 40n;
const DRAW = 10n;
const minP = Number(m.MIN_PICKS ?? 1);
const maxP = Number(m.MAX_PICKS ?? 10);
const risks = m.RISKS ?? ["classic", "low", "medium", "high"];
const fact = (n) => {
	let r = 1n;
	for (let i = 2n; i <= n; i++) r *= i;
	return r;
};
const comb = (n, k) =>
	k < 0n || k > n ? 0n : fact(n) / (fact(k) * fact(n - k));
const DEN = comb(BOARD, DRAW);
console.log("DEN C(40,10) =", DEN, "picks", minP, "to", maxP, "risks", String(risks));
const rows = [];
let min = null;
let max = null;
for (const risk of risks) {
	for (let n = minP; n <= maxP; n++) {
		const row = m.payRow(n, risk).map(BigInt);
		if (row.length !== n + 1) throw new Error("row len " + risk + "/" + n);
		let num = 0n;
		for (let k = 0n; k <= BigInt(n); k++)
			num += comb(BigInt(n), k) * comb(BOARD - BigInt(n), DRAW - k) * row[Number(k)];
		rows.push({ risk, n, num, row });
		if (min === null || num < min.num) min = { risk, n, num };
		if (max === null || num > max.num) max = { risk, n, num };
	}
}
const pct = (num) => Number((num * 10n ** 9n) / DEN) / 1e11;
console.log("rows", rows.length);
console.log("MIN", min.risk, min.n, pct(min.num).toFixed(6) + "%");
console.log(
	"MAX",
	max.risk,
	max.n,
	pct(max.num).toFixed(6) + "%",
	"remainder",
	max.num % DEN,
	"exact bps",
	max.num / DEN,
);
// every row inside [9200, 10000] bps?
let over = 0;
let under = 0;
for (const r of rows) {
	const p = pct(r.num);
	if (p > 100) over++;
	if (p < 92) under++;
}
console.log("rows over 100%:", over, "rows under 92%:", under);
// per-risk pay-disclosure band (floor min, ceil max, whole bps) and the two display rules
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
		risk.padEnd(8),
		"exact band bps",
		String(lo).padStart(5),
		String(hi).padStart(5),
		"| look-N toFixed(1):",
		(Number(lo) / 100).toFixed(1) + "-" + (Number(hi) / 100).toFixed(1),
		"| floor-both:",
		(Math.floor(Number(lo) / 10) / 10).toFixed(1) +
			"-" +
			(Math.floor(Number(hi) / 10) / 10).toFixed(1),
	);
}
console.log(
	"TILE tenths: floor-low",
	min.num / (DEN * 10n),
	"ceil-high",
	(max.num + DEN * 10n - 1n) / (DEN * 10n),
	"floor-high",
	max.num / (DEN * 10n),
);
// Which rows exceed 96.7 (i.e. are excluded by a floor-both band)?
const above967 = rows.filter((r) => pct(r.num) > 96.7);
console.log(
	"rows strictly above 96.7%:",
	above967.map((r) => r.risk + "/" + r.n + "=" + pct(r.num).toFixed(4)).join(" "),
);
