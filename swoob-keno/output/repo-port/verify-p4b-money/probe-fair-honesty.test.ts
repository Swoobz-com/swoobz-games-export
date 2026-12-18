/**
 * VERIFIER PROBE (read-only, deleted after the run): the Fair Check sheet never claims more than
 * it knows (M3), and each currency's document carries honest words from first paint (M4).
 */
import { expect, it } from "vitest";
import { RECEIPT_KIND_CLOSE } from "@/lib/originals/session/session-receipt";
import { KENO_FAIR_COPY } from "./keno-document";
import { kenoDocumentFor } from "./keno-document-resolved";
import type { KenoFairCheck, KenoFairCheckResult } from "./keno-fair-check";
import { kenoUsdcFairView } from "./keno-fair-view";

const COMMIT = "a".repeat(64);
const text = (view: {
	readonly lines: readonly { readonly label: string; readonly value: string }[];
}) =>
	view.lines.map((line) => `${line.label} ${line.value}`).join("\n");

function fairCheck(seen: { nonce?: bigint | undefined }): KenoFairCheck {
	const result = (lastSpinNonce: bigint | undefined): KenoFairCheckResult => ({
		commitMatches: true,
		rounds: [{ nonce: 1n, verdict: "ok" }],
		unrecordedNonces: lastSpinNonce === undefined ? [] : [2n],
		everyLaneRoundVerified: false,
		allRecordedRoundsOk: false,
		noRecordedRoundFailed: true,
	});
	return {
		commitHex: COMMIT,
		loaded: Promise.resolve(),
		record: () => {},
		records: () => [],
		verify: (_r: Uint8Array, lastSpinNonce?: bigint) => {
			seen.nonce = lastSpinNonce;
			return result(lastSpinNonce);
		},
	} as unknown as KenoFairCheck;
}

const port = (latestReceipt: {
	fields: { kind: number; nonce: bigint };
} | null) => ({
	status: async () => ({
		wire: {
			state: "closed",
			revealedRBase64: Buffer.from(new Uint8Array(32).fill(7)).toString(
				"base64",
			),
		},
		latestReceipt,
	}),
});

it("no close receipt: the sheet says the count is unknown and verify is told the same", async () => {
	const seen: { nonce?: bigint | undefined } = {};
	const view = await kenoUsdcFairView(fairCheck(seen), port(null));
	expect(seen.nonce).toBeUndefined();
	const shown = text(view);
	expect(shown).toContain("the number of rounds in this session is not known yet");
	expect(shown).not.toContain("MATCH, all");
	expect(shown).not.toContain("NOT RECORDED");
});

it("a latest receipt that is not the close receipt is not read as a round count", async () => {
	const seen: { nonce?: bigint | undefined } = {};
	const view = await kenoUsdcFairView(
		fairCheck(seen),
		port({ fields: { kind: RECEIPT_KIND_CLOSE + 1, nonce: 9n } }),
	);
	expect(seen.nonce).toBeUndefined();
	expect(text(view)).toContain("not known yet");
});

it("with the close receipt the count is known and the unrecorded rounds are listed", async () => {
	const seen: { nonce?: bigint | undefined } = {};
	const view = await kenoUsdcFairView(
		fairCheck(seen),
		port({ fields: { kind: RECEIPT_KIND_CLOSE, nonce: 3n } }),
	);
	expect(seen.nonce).toBe(2n);
	const shown = text(view);
	expect(shown).toContain("some rounds were not recorded here");
	expect(shown).toContain("NOT RECORDED round 2");
	expect(shown).not.toContain("not known yet");
});

it("the USDC document never names demo or practice money, and never denies real money", () => {
	const usdc = kenoDocumentFor("USDC");
	const body = usdc.replace(/<script[\s\S]*?<\/script>/g, "");
	expect(body).not.toMatch(/demo/i);
	expect(body).not.toMatch(/practice/i);
	expect(body).not.toMatch(/no real money/i);
	expect(body).toContain(KENO_FAIR_COPY.USDC.lead);
	expect(body).toContain(KENO_FAIR_COPY.USDC.foot);
	expect(usdc).toContain('data-keno-currency="USDC"');
});

it("the practice document never claims a practice round was checked", () => {
	const body = kenoDocumentFor("practice").replace(
		/<script[\s\S]*?<\/script>/g,
		"",
	);
	expect(body).toContain(KENO_FAIR_COPY.practice.lead);
	expect(body).toContain(KENO_FAIR_COPY.practice.foot);
	expect(body).not.toContain("checks every round you played here");
	expect(body).not.toMatch(/verified|re-derived/i);
	expect(body).toMatch(/No money moves/);
});
