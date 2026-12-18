/**
 * VERIFIER PROBE (read-only, deleted after the run) phase 4c: the zero-round wording can only
 * appear when the close receipt proves zero spins, the strict verdict is unchanged for nonzero
 * lanes, and the practice sheet is still honest about money.
 */
import { expect, it } from "vitest";
import {
	deriveSessionSeed,
	sessionCommit,
} from "@/lib/originals/session/session-seed";
import { bytesToHex } from "@/lib/originals/session/session-bytes";
import { KENO_FAIR_COPY } from "./keno-document";
import { kenoDocumentFor } from "./keno-document-resolved";
import { verifyKenoClosedLane } from "./keno-fair-check";
import {
	KENO_FAIR_PRACTICE_VIEW,
	kenoFairClosedView,
} from "./keno-fair-view";

const text = (view: {
	readonly lines: readonly { readonly label: string; readonly value: string }[];
}) => view.lines.map((line) => `${line.label} ${line.value}`).join("\n");

const R = new Uint8Array(32).fill(11);
const PLAYER = new Uint8Array(32).fill(4);
const SESSION = 77n;
const SEED = deriveSessionSeed({ r: R, sessionId: SESSION, player: PLAYER });
const LANE = {
	sessionId: SESSION,
	player: PLAYER,
	commit: sessionCommit(SEED),
};
const ZERO = "No rounds were played in this session";

const sheet = (lastSpinNonce: bigint | undefined, lane = LANE) =>
	text(
		kenoFairClosedView(
			bytesToHex(lane.commit),
			verifyKenoClosedLane({ lane, r: R, records: [], lastSpinNonce }),
			lastSpinNonce,
		),
	);

it("the zero-round wording needs a close receipt that proves zero spins", () => {
	expect(sheet(0n)).toContain(
		`MATCH, the revealed secret matches the lock. ${ZERO}`,
	);
	// No close receipt read: the count is unknown, so the sheet may not claim zero.
	const unknown = sheet(undefined);
	expect(unknown).not.toContain(ZERO);
	expect(unknown).toContain("the number of rounds in this session is not known yet");
	// The lane signed spins this device has no record of: never "no rounds were played".
	for (const last of [1n, 3n, 50n]) {
		const partial = sheet(last);
		expect(partial, `lastSpinNonce=${last}`).not.toContain(ZERO);
		expect(partial).toContain("some rounds were not recorded here");
	}
});

it("a lane whose secret does not match the lock never shows the zero wording", () => {
	const wrong = { ...LANE, commit: new Uint8Array(32).fill(1) };
	const shown = sheet(0n, wrong);
	expect(shown).toContain("MISMATCH, the revealed secret does not match the lock");
	expect(shown).not.toContain(ZERO);
});

it("the strict verdict itself is unchanged by the new branch", () => {
	const zero = verifyKenoClosedLane({
		lane: LANE,
		r: R,
		records: [],
		lastSpinNonce: 0n,
	});
	expect(zero.everyLaneRoundVerified).toBe(true);
	expect(zero.allRecordedRoundsOk).toBe(true);
	expect(zero.unrecordedNonces).toEqual([]);
	const unknown = verifyKenoClosedLane({ lane: LANE, r: R, records: [] });
	expect(unknown.everyLaneRoundVerified).toBe(false);
	const three = verifyKenoClosedLane({
		lane: LANE,
		r: R,
		records: [],
		lastSpinNonce: 3n,
	});
	expect(three.everyLaneRoundVerified).toBe(false);
	expect(three.unrecordedNonces).toEqual([1n, 2n, 3n]);
});

it("a hand-made all-verified result with an unknown count cannot exist from the verifier", () => {
	// The only production caller passes verifyKenoClosedLane's own result, and that result can
	// never be everyLaneRoundVerified with an unknown count: the zero wording is then unreachable.
	for (const last of [undefined, 0n, 1n, 2n, 7n]) {
		const result = verifyKenoClosedLane({
			lane: LANE,
			r: R,
			records: [],
			lastSpinNonce: last,
		});
		if (result.everyLaneRoundVerified) expect(last).toBe(0n);
	}
});

it("practice still says no money moves, and says it once", () => {
	const shown = text(KENO_FAIR_PRACTICE_VIEW);
	expect(shown).toContain("Practice play");
	expect(shown).toContain("nothing to check");
	expect(shown).not.toMatch(/no money moves/i);
	expect(KENO_FAIR_COPY.practice.lead).toMatch(/No money moves\./);
	const body = kenoDocumentFor("practice").replace(
		/<script[\s\S]*?<\/script>/g,
		"",
	);
	expect(body).toContain(KENO_FAIR_COPY.practice.lead);
	expect(body).not.toMatch(/verified|re-derived/i);
	const usdc = kenoDocumentFor("USDC").replace(/<script[\s\S]*?<\/script>/g, "");
	expect(usdc).not.toMatch(/practice|demo|no real money/i);
	expect(usdc).toContain(KENO_FAIR_COPY.USDC.lead);
});
