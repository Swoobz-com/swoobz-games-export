// @vitest-environment jsdom
import { act, type ReactNode, StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { originalsV3TestClient } from "@/lib/casino/originals-v3-test-client";
import type { OriginalsV3SessionClient } from "@/lib/originals/session/session-v3-client.client";
import type { VerifiedV3Spin } from "@/lib/originals/session/session-v3-client-verify.client";
import {
	honestSpin,
	referenceRound,
	testLane,
	withPayout,
} from "./keno-spin.test-support";
import { KENO_REVIEW_COPY } from "./keno-usdc-transport";

Object.defineProperty(globalThis, "IS_REACT_ACT_ENVIRONMENT", {
	value: true,
	configurable: true,
});
let sessionClient: OriginalsV3SessionClient;
vi.mock("@/components/casino/OriginalsSessionEntry", () => ({
	OriginalsSessionEntry: ({
		children,
	}: {
		children: (client: OriginalsV3SessionClient) => ReactNode;
	}) => children(sessionClient),
}));

let root: Root;
let host: HTMLDivElement;
beforeEach(() => {
	host = document.createElement("div");
	document.body.appendChild(host);
	root = createRoot(host);
});
afterEach(() => {
	act(() => root.unmount());
	host.remove();
});

const { s } = testLane();
const PARAMS = { risk: "low" as const, picks: [2, 5, 8, 13, 21] };
const STAKE = 1_000_000n;

/** A seed whose reference round pays, so the recovered payout line names a real amount. */
function payingClientSeed(): Uint8Array {
	for (let i = 0; i < 5_000; i++) {
		const c = new Uint8Array(32).fill(0x44);
		new DataView(c.buffer).setUint32(0, i);
		if (referenceRound(s, c, 1n, PARAMS, STAKE).payoutMicro > 0n) return c;
	}
	throw new Error("no paying seed");
}
const CLIENT_SEED = payingClientSeed();
const SPIN = honestSpin({
	s,
	params: PARAMS,
	stakeMicro: STAKE,
	nonce: 1n,
	clientSeed: CLIENT_SEED,
});
const pendingIntent = (gameCode = "keno") => ({ ...SPIN.intent, gameCode });

/** retryPendingSpin as the session client runs it: the game's check runs before acknowledgement. */
function retryAnswering(spin: typeof SPIN) {
	return vi.fn(
		async (verify: (result: VerifiedV3Spin) => void | Promise<void>) => {
			// SAFETY: the keno check reads only the fields KenoVerifiedSpin declares.
			const full = spin as unknown as VerifiedV3Spin;
			await verify(full);
			return full;
		},
	);
}

const usd = (micro: bigint) => `$${(Number(micro) / 1_000_000).toFixed(2)}`;

it("recovers a pending keno intent after reload, replays it and settles, once under StrictMode", async () => {
	const pendingSpinIntent = vi.fn(async () => pendingIntent());
	const retryPendingSpin = retryAnswering(SPIN);
	sessionClient = originalsV3TestClient({
		pendingSpinIntent,
		retryPendingSpin,
		getBalanceMicro: () => 1_000_000n,
	});
	const { KenoGame } = await import("./KenoGame");
	await act(async () => {
		root.render(
			<StrictMode>
				<KenoGame />
			</StrictMode>,
		);
	});
	expect(pendingSpinIntent).toHaveBeenCalledTimes(1);
	expect(retryPendingSpin).toHaveBeenCalledTimes(1);
	const payout = referenceRound(s, CLIENT_SEED, 1n, PARAMS, STAKE).payoutMicro;
	expect(host.textContent).toContain(
		`Previous round recovered. Payout: ${usd(payout)}.`,
	);
	expect(host.querySelector("[data-keno-stage]")).not.toBeNull();
});

it("refuses a pending intent that belongs to another game and never retries it", async () => {
	const retryPendingSpin = retryAnswering(SPIN);
	sessionClient = originalsV3TestClient({
		pendingSpinIntent: vi.fn(async () => pendingIntent("yureii")),
		retryPendingSpin,
		getBalanceMicro: () => 1_000_000n,
	});
	const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
	const { KenoGame } = await import("./KenoGame");
	await act(async () => {
		root.render(<KenoGame />);
	});
	expect(retryPendingSpin).not.toHaveBeenCalled();
	expect(host.textContent).toContain(
		"Return to the game with your pending round, or close this session.",
	);
	expect(host.querySelector("[data-keno-stage]")).toBeNull();
	warn.mockRestore();
});

it("halts recovery when the recovered receipt differs from the replay", async () => {
	sessionClient = originalsV3TestClient({
		pendingSpinIntent: vi.fn(async () => pendingIntent()),
		retryPendingSpin: retryAnswering(
			withPayout(SPIN, SPIN.receipt.fields.payoutMicro + 1n),
		),
		getBalanceMicro: () => 1_000_000n,
	});
	const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
	const { KenoGame } = await import("./KenoGame");
	await act(async () => {
		root.render(<KenoGame />);
	});
	expect(host.textContent).toContain(KENO_REVIEW_COPY);
	expect(host.textContent).not.toContain("Previous round recovered");
	expect(host.querySelector("[data-keno-stage]")).toBeNull();
	warn.mockRestore();
});

it("goes straight to the stage with no notice when no round is pending", async () => {
	sessionClient = originalsV3TestClient({
		pendingSpinIntent: vi.fn(async () => null),
		getBalanceMicro: () => 1_000_000n,
	});
	const { KenoGame } = await import("./KenoGame");
	await act(async () => {
		root.render(<KenoGame />);
	});
	expect(host.querySelector("[data-keno-stage]")).not.toBeNull();
	expect(host.textContent).not.toContain("Checking your last round");
	expect(host.textContent).not.toContain("Previous round recovered");
});
