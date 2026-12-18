/**
 * Are the two surviving "float" mutants EQUIVALENT (same value over the whole accepted
 * grammar) or just untested? Brute force the accepted grammar of parseStakeMicro and the
 * whole reachable domain of lossLimitMicro.
 */
const U = 1_000_000n;
const bigintParse = (text) => {
	if (typeof text !== "string") return null;
	const t = text.trim().replace(",", ".");
	const m = /^(\d{0,7})(?:\.(\d{0,6}))?$/.exec(t);
	if (!m) return null;
	const whole = m[1] ?? "";
	const frac = m[2] ?? "";
	if (whole === "" && frac === "") return null;
	return BigInt(whole === "" ? "0" : whole) * U + BigInt(frac.padEnd(6, "0"));
};
const floatParse = (text) => {
	if (typeof text !== "string") return null;
	const t = text.trim().replace(",", ".");
	const m = /^(\d{0,7})(?:\.(\d{0,6}))?$/.exec(t);
	if (!m) return null;
	if ((m[1] ?? "") === "" && (m[2] ?? "") === "") return null;
	return BigInt(Math.round(Number(t) * 1e6));
};

let n = 0;
let diff = 0;
const show = [];
const test = (s) => {
	const a = bigintParse(s);
	const b = floatParse(s);
	n++;
	if (a !== b) {
		diff++;
		if (show.length < 20) show.push(`${JSON.stringify(s)}: bigint ${a} vs float ${b}`);
	}
};
// exhaustive over 0..6 decimals for a spread of wholes, plus a large pseudo-random sweep
const WHOLES = ["", "0", "1", "7", "9", "99", "123", "9999", "100000", "1234567", "9999999", "8388608", "4503599"];
for (const w of WHOLES) {
	test(w === "" ? "0" : w);
	for (let d = 1; d <= 6; d++) {
		for (const pat of ["1", "9", "5", "0", "7", "3"]) {
			const frac = pat.repeat(d);
			test(`${w}.${frac}`);
			test(`${w},${frac}`);
		}
		test(`${w}.${"9".repeat(d)}`);
		test(`${w}.${String(10 ** d - 1).padStart(d, "0")}`);
	}
}
let seed = 1n;
const rnd = (mod) => {
	seed = (seed * 6364136223846793005n + 1442695040888963407n) & ((1n << 64n) - 1n);
	return Number((seed >> 33n) % BigInt(mod));
};
for (let i = 0; i < 400_000; i++) {
	const w = String(rnd(10_000_000));
	const dlen = rnd(7);
	const f = dlen === 0 ? "" : String(rnd(10 ** dlen)).padStart(dlen, "0");
	test(dlen === 0 ? w : `${w}.${f}`);
}
console.log(`parseStakeMicro vs a Number+Math.round parse: ${n} accepted inputs, ${diff} differ`);
for (const s of show) console.log(`  ${s}`);
console.log(
	diff === 0
		? "=> EQUIVALENT over the whole accepted grammar (<= 7 whole + 6 decimals fits a double exactly after rounding).\n   The no-float property is STRUCTURAL, not behavioural: no behaviour test can prove it."
		: "=> NOT equivalent: the float parse is observably wrong, so the surviving mutant is a real coverage gap.",
);

// lossLimitMicro over the whole reachable domain: 10 ladder rungs x settings 1..9999
const LADDER = [100000n, 250000n, 500000n, 1000000n, 2000000n, 5000000n, 10000000n, 25000000n, 50000000n, 100000000n];
let ln = 0;
let ldiff = 0;
const lshow = [];
for (const w of LADDER)
	for (let s = 1; s <= 9999; s++) {
		const a = w * BigInt(s);
		const b = BigInt(Math.round(Number(w) * Number(s)));
		ln++;
		if (a !== b) {
			ldiff++;
			if (lshow.length < 10) lshow.push(`${w} x ${s}: bigint ${a} vs float ${b}`);
		}
	}
console.log(`\nlossLimitMicro vs a Number product: ${ln} reachable pairs, ${ldiff} differ`);
for (const s of lshow) console.log(`  ${s}`);
console.log(
	`max product ${LADDER.at(-1) * 9999n} vs 2^53 ${2n ** 53n}: ${LADDER.at(-1) * 9999n < 2n ** 53n ? "inside the exact-double range" : "OUTSIDE the exact-double range"}`,
);
