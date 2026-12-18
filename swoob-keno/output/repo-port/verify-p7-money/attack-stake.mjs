/**
 * P7 money verification, probe 1: hostile inputs through the SHIPPED keno-console.js.
 *   node attack-stake.mjs <path to public/originals/keno/js/keno-console.js>
 * Prints a markdown table: input | parseStakeMicro | rung stake (micro) | how | <= typed? | on ladder?
 */
const mod = await import(
	new URL(`file:///${process.argv[2].replaceAll("\\", "/")}`).href
);
const host = await import(
	new URL(
		`file:///${process.argv[2].replaceAll("\\", "/").replace(/keno-console\.js$/, "round-host.js")}`,
	).href
);
const { parseStakeMicro, stakeRungFor, fmtMicro, parseRounds, lossLimitMicro, lossLimitReached } = mod;
const LADDER = host.WAGER_LADDER;
const allOpen = () => true;

const show = (v) => (typeof v === "bigint" ? `${v}n` : JSON.stringify(v));

const INPUTS = [
	["7", "over a rung, between steps"],
	["0.01", "under the minimum"],
	["1000", "over the maximum"],
	["2,5", "locale comma"],
	["abc", "not a number"],
	["", "empty"],
	["0", "zero"],
	["-1", "negative"],
	["-0.5", "negative fraction"],
	["1e3", "exponent"],
	["1E3", "exponent upper"],
	["0x10", "hex"],
	["+5", "leading plus"],
	["  5  ", "surrounding whitespace"],
	["5\t", "tab"],
	["\n5", "newline"],
	["1,000", "thousands separator"],
	["1,000.50", "thousands + decimals"],
	["1.000,50", "european grouping"],
	["0.1000001", "7 decimals"],
	["0.100000", "6 decimals"],
	["0.1000009", "7 decimals, last digit high"],
	["9007199254740993", "beyond 2^53"],
	["18446744073709551617", "beyond 2^64"],
	["9999999", "7 whole digits (max width)"],
	["99999999", "8 whole digits"],
	["9999999.999999", "widest accepted"],
	["٠١", "arabic-indic digits"],
	["５", "fullwidth digit 5"],
	["５", "fullwidth 5 literal"],
	["Infinity", "Infinity"],
	["NaN", "NaN"],
	[".5", "leading dot"],
	["5.", "trailing dot"],
	[".", "lone dot"],
	[",", "lone comma"],
	["2.50", "exact rung"],
	["100.00", "exact max rung"],
	["0.10", "exact min rung"],
	["100.000001", "a hair over max"],
	["99.999999", "a hair under max"],
	["0.099999", "a hair under min"],
	["  2 . 5 ", "spaces inside"],
	["2_000", "numeric separator"],
	["1e-3", "negative exponent"],
	["１００", "fullwidth 100"],
	[" ", "only a space"],
	[" 5", "nbsp then 5"],
	["5​", "zero width space"],
];

const rows = [];
for (const [raw, why] of INPUTS) {
	const micro = parseStakeMicro(raw);
	let stake = null;
	let how = "";
	if (micro !== null) {
		const r = stakeRungFor(micro, LADDER, allOpen);
		stake = r ? r.stake : null;
		how = r ? r.how : "no rung";
	}
	const onLadder = stake === null ? "-" : LADDER.includes(stake) ? "yes" : "NO";
	const notHigher =
		micro === null || stake === null
			? "-"
			: stake <= micro
				? "yes"
				: `NO (raised to ${fmtMicro(stake)})`;
	rows.push([
		JSON.stringify(raw),
		why,
		show(micro),
		stake === null ? "-" : `${stake}n (${fmtMicro(stake)})`,
		how,
		notHigher,
		onLadder,
	]);
}
console.log(
	"| input | why | parseStakeMicro | rung stake | how | stake <= typed | on ladder |",
);
console.log("|---|---|---|---|---|---|---|");
for (const r of rows) console.log(`| ${r.join(" | ")} |`);

// Property sweep: no accepted amount above the lowest rung may ever land above itself,
// and every landed stake must be a ladder rung.
let bad = 0;
let checked = 0;
const lo = LADDER[0];
for (let m = 0n; m <= 120_000_000n; m += 7_777n) {
	const r = stakeRungFor(m, LADDER, allOpen);
	checked++;
	if (!LADDER.includes(r.stake)) {
		bad++;
		console.log(`OFF-LADDER at ${m}: ${r.stake}`);
	}
	if (m >= lo && r.stake > m) {
		bad++;
		console.log(`RAISED at ${m}: ${r.stake}`);
	}
	if (m < lo && r.stake !== lo) {
		bad++;
		console.log(`BELOW-MIN not clamped to min at ${m}: ${r.stake}`);
	}
}
console.log(`\nsweep: ${checked} amounts, ${bad} violations`);

// Round trip through the text the console itself prints.
let fmtBad = 0;
for (const rung of LADDER) {
	const back = parseStakeMicro(fmtMicro(rung));
	if (back !== rung) {
		fmtBad++;
		console.log(`fmt/parse round trip broken: ${rung} -> ${fmtMicro(rung)} -> ${back}`);
	}
}
console.log(`fmtMicro round trip: ${LADDER.length} rungs, ${fmtBad} broken`);

// Is any Number / parseFloat reachable? Scan the shipped bytes.
const fs = await import("node:fs");
const bytes = fs.readFileSync(process.argv[2], "utf8");
const hits = [];
for (const pat of [
	/\bNumber\s*\(/g,
	/parseFloat\s*\(/g,
	/\bparseInt\s*\(/g,
	/Number\.parse(?:Float|Int)\s*\(/g,
	/\.toFixed\s*\(/g,
	/Math\.(?:round|floor|ceil)\s*\(/g,
	/Math\.random/g,
	/Date\.now/g,
])
	for (const m of bytes.matchAll(pat)) hits.push(`${m[0]} @${m.index}`);
console.log(`\nfloat/entropy tokens in the shipped module: ${hits.length}`);
for (const h of hits) console.log(`  ${h}`);

// Round count bounds.
console.log("\n| rounds input | parseRounds |");
console.log("|---|---|");
for (const t of [
	"1", "0", "500", "501", "999999", "1000000", "-1", "1.5", "abc", "", " 5 ",
	"0005", "1e3", "５", "٥", "2,5", "9007199254740993", "500.0", "+5", "0x10",
])
	console.log(`| ${JSON.stringify(t)} | ${show(parseRounds(t))} |`);

// Loss limit.
console.log("\n| setting | wager | lossLimitMicro |");
console.log("|---|---|---|");
for (const [s, w] of [
	["off", 2_000_000n], ["", 2_000_000n], ["1", 2_000_000n], ["9999", 100_000_000n],
	["10000", 2_000_000n], ["0", 2_000_000n], ["-1", 2_000_000n], ["OFF", 2_000_000n],
	["off ", 2_000_000n], [null, 2_000_000n], [undefined, 2_000_000n], ["1e2", 2_000_000n],
	["5", 0n], ["5", -1n], ["5", 2_000_000], ["5", "2000000"],
])
	console.log(`| ${show(s)} | ${show(w)} | ${show(lossLimitMicro(s, w))} |`);

console.log("\n| limit | wagered | returned | lossLimitReached |");
console.log("|---|---|---|---|");
for (const [l, wg, rt] of [
	[null, 10_000_000n, 0n], [undefined, 10_000_000n, 0n],
	[2_000_000n, 2_000_000n, 0n], [2_000_000n, 1_999_999n, 0n],
	[2_000_000n, 4_000_000n, 2_000_001n], [2_000_000n, 4_000_000n, 2_000_000n],
	[2_000_000n, 0n, 10_000_000n],
])
	console.log(`| ${show(l)} | ${show(wg)} | ${show(rt)} | ${lossLimitReached(l, wg, rt)} |`);
