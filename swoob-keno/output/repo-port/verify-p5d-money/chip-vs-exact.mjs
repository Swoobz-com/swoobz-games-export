// P5d: drive the SHIPPED chip formatter + pay-disclosure over all 4 risks and
// compare every printed figure with the EXACT rational return. Independent
// hypergeometric; pay rows read from the frozen source math.js.
const FROZEN =
	"file:///C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/s17-betui/b1-world/tree/js/math.js";
const PUB = "file:///C:/Users/Erstr/swoobz-keno/app/platform/public/originals/keno/js/";
const m = await import(FROZEN);
const pubMath = await import(PUB + "math.js");
const { payDisclosure, payDisclosureText } = await import(PUB + "pay-disclosure.js");

// The formatter EXACTLY as it ships in ui-s17/look-n.js (minified `be`):
//   const be=t=>`${t/100n}.${t%100n/10n}`
const chip = (t) => `${t / 100n}.${(t % 100n) / 10n}`;

const BOARD = 40n;
const DRAW = 10n;
const fact = (n) => {
	let r = 1n;
	for (let i = 2n; i <= n; i++) r *= i;
	return r;
};
const comb = (n, k) => (k < 0n || k > n ? 0n : fact(n) / (fact(k) * fact(n - k)));
const DEN = comb(BOARD, DRAW);
const risks = m.RISKS ?? ["classic", "low", "medium", "high"];
const minP = Number(m.MIN_PICKS ?? 1);
const maxP = Number(m.MAX_PICKS ?? 10);

// numerator of the exact return for (risk, picks), i.e. rtp = num / DEN (as a fraction of 1)
const rows = [];
for (const risk of risks)
	for (let n = minP; n <= maxP; n++) {
		const row = m.payRow(n, risk).map(BigInt);
		const pubRow = pubMath.payRow(n, risk).map(BigInt);
		if (row.join(",") !== pubRow.join(",")) throw new Error("frozen vs public row drift " + risk + "/" + n);
		let num = 0n;
		for (let k = 0n; k <= BigInt(n); k++)
			num += comb(BigInt(n), k) * comb(BOARD - BigInt(n), DRAW - k) * row[Number(k)];
		rows.push({ risk, n, num });
	}
console.log("rows", rows.length, "DEN", DEN);
// exact bps as a scaled integer with 8 extra decimals, for printing
const bps8 = (num) => (num * 10n ** 8n) / DEN; // num/DEN IS the bps; scale by 1e8
const show = (num) => {
	const v = bps8(num);
	return `${v / 10n ** 8n}.${String(v % 10n ** 8n).padStart(8, "0")} bps`;
};
// exact one-decimal FLOOR of the percent = floor(bps/10) in tenths
const tenthFloor = (num) => num / (DEN * 10n); // tenths of a percent = bps/10, floored

let gmin = null;
let gmax = null;
for (const r of rows) {
	if (gmin === null || r.num < gmin.num) gmin = r;
	if (gmax === null || r.num > gmax.num) gmax = r;
}
console.log("GLOBAL MIN", gmin.risk + "/" + gmin.n, show(gmin.num));
console.log("GLOBAL MAX", gmax.risk + "/" + gmax.n, show(gmax.num), "exact int bps?", gmax.num % DEN === 0n);
const tLow = tenthFloor(gmin.num);
const tHigh = tenthFloor(gmax.num);
console.log(
	"INDEPENDENT TILE BAND (floor both ends):",
	`${tLow / 10n}.${tLow % 10n}-${tHigh / 10n}.${tHigh % 10n}%`,
);

let overclaim = 0;
let outsideBand = 0;
console.log("");
console.log("risk     | pd.min pd.max | chip string   | exact min / exact max                    | <= exact? | in tile band?");
for (const risk of risks) {
	const d = payDisclosure(pubMath, risk);
	const rs = rows.filter((r) => r.risk === risk);
	let lo = null;
	let hi = null;
	for (const r of rs) {
		if (lo === null || r.num < lo) lo = r.num;
		if (hi === null || r.num > hi) hi = r.num;
	}
	const s = `${chip(d.rtpMinBps)}-${chip(d.rtpMaxBps)}%`;
	// the two chip figures as tenths
	const cLoT = (d.rtpMinBps / 100n) * 10n + (d.rtpMinBps % 100n) / 10n;
	const cHiT = (d.rtpMaxBps / 100n) * 10n + (d.rtpMaxBps % 100n) / 10n;
	const honestLoT = tenthFloor(lo);
	const honestHiT = tenthFloor(hi);
	const ok = cLoT <= honestLoT && cHiT <= honestHiT;
	const inBand = cLoT >= tLow && cHiT <= tHigh && cLoT <= tHigh && cHiT >= tLow;
	if (!ok) overclaim++;
	if (!inBand) outsideBand++;
	console.log(
		risk.padEnd(8),
		"|",
		String(d.rtpMinBps).padStart(5),
		String(d.rtpMaxBps).padStart(5),
		"|",
		s.padEnd(13),
		"|",
		show(lo),
		"/",
		show(hi),
		"|",
		ok ? "YES" : "NO  *** OVER-CLAIM",
		"| ",
		inBand ? "YES" : "NO  *** OUTSIDE",
		"| honest tenths",
		String(honestLoT),
		String(honestHiT),
		"chip tenths",
		String(cLoT),
		String(cHiT),
		"| types",
		typeof d.rtpMinBps,
		typeof d.rtpMaxBps,
	);
	// pay-disclosure's own printed two-decimal sheet
	console.log("   payNote:", payDisclosureText(pubMath, risk, risk[0].toUpperCase() + risk.slice(1)));
	// does the printed two-decimal TOP exceed the exact top?
	const printedTopCentibps = d.rtpMaxBps * 10n ** 6n; // bps * 1e6
	const exactTop = (hi * 10n ** 6n) / DEN; // bps * 1e6, floored
	console.log(
		"   printed top (2dp) =",
		`${d.rtpMaxBps / 100n}.${String(d.rtpMaxBps % 100n).padStart(2, "0")}%`,
		"exact top =",
		show(hi),
		printedTopCentibps > exactTop ? "*** PRINTED TOP EXCEEDS EXACT" : "ok",
		"delta(bps*1e6) =",
		String(printedTopCentibps - exactTop),
	);
}
console.log("");
console.log("chip over-claims:", overclaim, " chip figures outside the tile band:", outsideBand);

// Could the chip MIS-FLOOR? It is pure BigInt: t/100n and (t%100n)/10n.
// Prove there is no float anywhere by grepping the shipped bundle separately;
// here: exhaustively check the formatter against an integer oracle for every bps 9200..10000.
let bad = 0;
for (let b = 9200n; b <= 10000n; b++) {
	const want = `${b / 100n}.${(b % 100n) / 10n}`;
	if (chip(b) !== want) bad++;
	// and against the float version the commit removed
	const float = (Number(b) / 100).toFixed(1);
	if (chip(b) !== float) {
		// expected whenever half-up differs from floor; count them
	}
}
let halfUpDiff = 0;
for (let b = 9200n; b <= 10000n; b++) {
	if (chip(b) !== (Number(b) / 100).toFixed(1)) halfUpDiff++;
}
console.log("formatter oracle mismatches:", bad, "| bps values where the OLD float half-up differed:", halfUpDiff);
