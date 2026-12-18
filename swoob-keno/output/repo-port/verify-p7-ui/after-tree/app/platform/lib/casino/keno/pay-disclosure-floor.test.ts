/**
 * The pay sheet's RTP sentence never claims more than the exact return.
 *
 * Runs the SHIPPED modules (public/originals/keno/js/pay-disclosure.js with the shipped
 * js/math.js), reads the printed percentages out of the sentence the help sheet shows, and
 * checks each one against the exact rational of the bigint port (keno-math.ts), integer
 * math only: a printed figure P (hundredths of a percent, i.e. bps) is honest for an exact
 * num / den when P x den <= num, and tight when (P + 1) x den > num (within one unit of
 * the last printed digit). No minified identifier is named.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import {
	KENO_MAX_PICKS,
	KENO_MIN_PICKS,
	KENO_RISKS,
	type KenoRisk,
	kenoPayRow,
	kenoRtpRational,
} from "./keno-math";

type Rational = { num: bigint; den: bigint };
type MathModule = {
	MIN_PICKS: number;
	MAX_PICKS: number;
	RISKS: readonly string[];
	rtpRational: (picks: number, risk: string) => Rational;
	payRow: (picks: number, risk: string) => readonly bigint[];
};
type DisclosureModule = {
	payDisclosureText: (math: MathModule, risk: string, label: string) => string;
};

const KENO = join(process.cwd(), "public/originals/keno");
const SOURCE =
	process.env.KENO_SOURCE_DIR ??
	"C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/s17-betui/b1-world/tree";
const hasSource = existsSync(join(SOURCE, "js/pay-disclosure.js"));

const load = async <T>(file: string) =>
	(await import(pathToFileURL(file).href)) as T;

/** "96.55" to 9655n; the sheet prints exactly two decimals. */
function bps(figure: string): bigint {
	const m = /^(\d+)\.(\d{2})$/.exec(figure);
	if (!m) throw new Error(`not a two-decimal figure: ${figure}`);
	return BigInt(m[1] ?? "") * 100n + BigInt(m[2] ?? "");
}

/** The two RTP figures of one risk's sentence. */
function printedRange(text: string): [bigint, bigint] {
	const m = /return to player (\d+\.\d+)% to (\d+\.\d+)%/.exec(text);
	if (!m) throw new Error(`no RTP range in: ${text}`);
	return [bps(m[1] ?? ""), bps(m[2] ?? "")];
}

const atMost = (p: bigint, r: Rational) => p * r.den <= r.num;
const withinOne = (p: bigint, r: Rational) => (p + 1n) * r.den > r.num;
const lt = (a: Rational, b: Rational) => a.num * b.den < b.num * a.den;

function exactRows(risk: KenoRisk) {
	const rows: { picks: number; r: Rational }[] = [];
	for (let n = KENO_MIN_PICKS; n <= KENO_MAX_PICKS; n++)
		rows.push({ picks: n, r: kenoRtpRational(n, risk) });
	return rows;
}

/** Every honesty rule for one risk's printed [lo, hi]; returns the broken rules. */
function broken(risk: KenoRisk, [lo, hi]: [bigint, bigint]): string[] {
	const rows = exactRows(risk);
	const min = rows.reduce((a, b) => (lt(b.r, a.r) ? b : a));
	const max = rows.reduce((a, b) => (lt(a.r, b.r) ? b : a));
	const out: string[] = [];
	if (!atMost(lo, min.r)) out.push(`low end ${lo} above exact min`);
	if (!withinOne(lo, min.r)) out.push(`low end ${lo} not tight`);
	if (!atMost(hi, max.r)) out.push(`high end ${hi} above exact max`);
	if (!withinOne(hi, max.r)) out.push(`high end ${hi} not tight`);
	for (const { picks, r } of rows) {
		// "on every pick count": the low end holds for each row, and each row's own
		// floored figure lies inside the printed range.
		if (!atMost(lo, r)) out.push(`${picks} picks below the low end`);
		const own = r.num / r.den;
		if (own < lo || own > hi) out.push(`${picks} picks (${own}) outside`);
	}
	return out;
}

describe("keno pay sheet RTP figures are floors of the exact rationals", () => {
	it("the shipped math module agrees with the bigint port on every row", async () => {
		const M = await load<MathModule>(join(KENO, "js/math.js"));
		expect([...M.RISKS]).toEqual([...KENO_RISKS]);
		for (const risk of KENO_RISKS)
			for (let n = KENO_MIN_PICKS; n <= KENO_MAX_PICKS; n++) {
				expect(M.rtpRational(n, risk)).toEqual(kenoRtpRational(n, risk));
				expect([...M.payRow(n, risk)]).toEqual([...kenoPayRow(n, risk)]);
			}
	});

	it("every printed figure is <= the exact value and within 0.01 of it, for every risk and pick count", async () => {
		const M = await load<MathModule>(join(KENO, "js/math.js"));
		const D = await load<DisclosureModule>(join(KENO, "js/pay-disclosure.js"));
		const shown: Record<string, [string, string]> = {};
		for (const risk of KENO_RISKS) {
			const range = printedRange(D.payDisclosureText(M, risk, "X"));
			expect(broken(risk, range), risk).toEqual([]);
			shown[risk] = [
				`${range[0] / 100n}.${String(range[0] % 100n).padStart(2, "0")}`,
				`${range[1] / 100n}.${String(range[1] % 100n).padStart(2, "0")}`,
			];
		}
		// The figures this produces today (classic, medium and high used to print 96.56
		// for exact tops of 96.5587% and 96.5500602%).
		expect(shown).toEqual({
			classic: ["96.17", "96.55"],
			low: ["96.27", "96.75"],
			medium: ["96.34", "96.55"],
			high: ["96.34", "96.55"],
		});
	});

	it("must fail: the ceiled top the sheet printed before is caught", () => {
		expect(broken("classic", [9617n, 9656n])).toContain(
			"high end 9656 above exact max",
		);
		expect(broken("medium", [9634n, 9656n])).toContain(
			"high end 9656 above exact max",
		);
		// A figure a whole unit low is caught too (not tight).
		expect(broken("low", [9627n, 9674n])).toContain("high end 9674 not tight");
	});

	it.skipIf(!hasSource)(
		"must fail: the unedited source module (ceiled top) breaks the rule",
		async () => {
			const M = await load<MathModule>(join(KENO, "js/math.js"));
			const raw = await load<DisclosureModule>(
				join(SOURCE, "js/pay-disclosure.js"),
			);
			const bad = KENO_RISKS.filter(
				(risk) =>
					broken(risk, printedRange(raw.payDisclosureText(M, risk, "X")))
						.length > 0,
			);
			expect(bad).toEqual(["classic", "medium", "high"]);
		},
	);
});
