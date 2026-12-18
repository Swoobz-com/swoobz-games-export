/**
 * The words of the keno Fair Check sheet. While the lane is open it shows the session lock and
 * no verdict. After close it says MATCH only on the strict verdict (every lane round recorded
 * here and re-derived), lists unrecorded rounds instead of passing them, and puts failures first.
 */
import { describe, expect, it } from "vitest";
import { KENO_FAIR_COPY } from "./keno-document";
import type { KenoFairCheckResult, KenoRoundVerdict } from "./keno-fair-check";
import {
	KENO_FAIR_PRACTICE_VIEW,
	kenoFairClosedView,
	kenoFairOpenView,
} from "./keno-fair-view";
import type { KenoFairView } from "./keno-host-wire";

const COMMIT = "ab".repeat(32);
const ok = (nonce: bigint): KenoRoundVerdict => ({ nonce, verdict: "ok" });
const result = (over: Partial<KenoFairCheckResult>): KenoFairCheckResult => ({
	commitMatches: true,
	rounds: [ok(1n), ok(2n), ok(3n), ok(4n)],
	unrecordedNonces: [],
	noRecordedRoundFailed: true,
	everyLaneRoundVerified: true,
	allRecordedRoundsOk: true,
	...over,
});
const text = (view: KenoFairView) =>
	view.lines.map((line) => `${line.label} ${line.value}`).join("\n");

describe("keno Fair Check sheet", () => {
	it("while the lane is open: the lock from the start, and no verdict", () => {
		const view = kenoFairOpenView(COMMIT, 3);
		expect(text(view)).toContain(`SESSION LOCK ${COMMIT}`);
		expect(view.lines.map((line) => line.value).join(" ")).not.toMatch(
			/MATCH|verified|\bok\b/i,
		);
	});

	it("MATCH only on the strict verdict", () => {
		const full = text(kenoFairClosedView(COMMIT, result({}), 4n));
		expect(full).toContain("MATCH, all 4 rounds checked");
		expect(full).toContain(`SESSION LOCK ${COMMIT}`);
	});

	it("unrecorded rounds make it PARTIAL and are listed, never assumed", () => {
		const partial = text(
			kenoFairClosedView(
				COMMIT,
				result({
					unrecordedNonces: [5n, 6n],
					everyLaneRoundVerified: false,
					allRecordedRoundsOk: false,
				}),
				6n,
			),
		);
		expect(partial).toContain("PARTIAL");
		expect(partial).toContain("some rounds were not recorded here");
		expect(partial).not.toContain("MATCH, all");
		expect(partial).toMatch(/NOT RECORDED round 5.*6/);
	});

	it("a failed round makes it MISMATCH and is listed first", () => {
		const view = kenoFairClosedView(
			COMMIT,
			result({
				rounds: [
					ok(1n),
					ok(2n),
					{ nonce: 3n, verdict: "seed_mismatch", detail: "x" },
					ok(4n),
				],
				noRecordedRoundFailed: false,
				everyLaneRoundVerified: false,
				allRecordedRoundsOk: false,
			}),
			4n,
		);
		expect(text(view)).toContain("MISMATCH");
		const rounds = view.lines.filter((line) => line.label === "ROUND");
		expect(rounds[0]?.value).toMatch(/^3 does not match/);
	});

	it("a secret that does not open the lock fails the whole lane", () => {
		const view = kenoFairClosedView(
			COMMIT,
			result({
				commitMatches: false,
				noRecordedRoundFailed: false,
				everyLaneRoundVerified: false,
				allRecordedRoundsOk: false,
			}),
			4n,
		);
		expect(text(view)).toContain("does not match the lock");
		expect(text(view)).not.toContain("MATCH, all");
	});

	it("without a close receipt the round count is unknown, not called unrecorded", () => {
		const unknown = text(
			kenoFairClosedView(
				COMMIT,
				result({ everyLaneRoundVerified: false, allRecordedRoundsOk: false }),
				undefined,
			),
		);
		expect(unknown).toContain(
			"PARTIAL, 4 recorded rounds match, the number of rounds in this session is not known yet",
		);
		expect(unknown).not.toContain("not recorded here");
		expect(unknown).not.toContain("NOT RECORDED");
	});

	it("practice says plainly that there is nothing to check, and leaves money to the mode line", () => {
		const sheet = [
			KENO_FAIR_COPY.practice.lead,
			text(KENO_FAIR_PRACTICE_VIEW),
			KENO_FAIR_COPY.practice.foot,
		].join(" | ");
		expect(text(KENO_FAIR_PRACTICE_VIEW)).toMatch(/nothing to check/);
		// The sheet's mode line ("Practice credits, no real money.") says it once.
		expect(sheet).not.toMatch(/money/i);
	});

	it("a session closed with no rounds says so, never all 0 rounds checked", () => {
		const empty = text(kenoFairClosedView(COMMIT, result({ rounds: [] }), 0n));
		expect(empty).toContain(
			"MATCH, the revealed secret matches the lock. No rounds were played in this session",
		);
		expect(empty).not.toMatch(/\b0 rounds\b|all 0/);
	});
});
