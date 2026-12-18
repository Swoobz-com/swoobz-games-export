// @vitest-environment jsdom
/**
 * The keno host boundary: the frame can only ask; the transport answers; the bridge carries
 * the transport's own round and nothing the frame sent. Messages from another origin or
 * another window are ignored, and a message with any extra field (a payout, a balance) is
 * refused before the transport is asked.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OriginalsV3ClientError } from "@/lib/originals/session/session-v3-client.client";
import { KenoScene } from "./KenoScene";
import { KENO_DOCUMENT } from "./keno-document";
import {
	KENO_DOCUMENT_PRACTICE,
	KENO_DOCUMENT_USDC,
	resolveKenoDocument,
} from "./keno-document-resolved";
import { KENO_FAIR_PRACTICE_VIEW } from "./keno-fair-view";
import { KENO_HOST_BRIDGE_SOURCE } from "./keno-host-bridge-source";
import {
	decodeKenoHostMessage,
	type KenoStakeLimitWire,
} from "./keno-host-wire";
import { KENO_PHONE_FRAME_HEIGHT } from "./keno-phone-frame";
import type {
	KenoPlaybackRound,
	KenoRoundTransport,
	KenoWager,
} from "./keno-round-transport";
import { KENO_STAKE_REFUSED_COPY } from "./keno-stake-limits";

Object.defineProperty(globalThis, "IS_REACT_ACT_ENVIRONMENT", {
	value: true,
	configurable: true,
});

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
	host = document.createElement("div");
	document.body.appendChild(host);
	root = createRoot(host);
});
afterEach(() => {
	act(() => root.unmount());
	host.remove();
});

const round: KenoPlaybackRound = {
	risk: "classic",
	picks: [4, 17, 30],
	stakeMicro: "1000000",
	drawn: [4, 3, 13, 32, 20, 39, 38, 34, 29, 5],
	hitNumbers: [4],
	hits: 1,
	multiplierBps: "9800",
	payoutMicro: "980000",
	openingBalanceMicro: "9000000",
	balanceMicro: "9980000",
	nonce: "3",
};
const OPEN_TABLE: KenoStakeLimitWire = {
	classic: Array(10).fill("10000000"),
	low: Array(10).fill("10000000"),
	medium: Array(10).fill("10000000"),
	high: Array(10).fill("10000000"),
};
const request = {
	type: "keno:round",
	id: "1",
	risk: "classic",
	picks: "4,17,30",
	stakeMicro: "1000000",
};
type FrameMessage = Record<string, unknown>;

function mount(
	play: KenoRoundTransport["play"],
	options: {
		currency?: "USDC" | "practice";
		table?: KenoStakeLimitWire | null;
		onStakeRefused?: (wager: KenoWager) => void;
	} = {},
) {
	const currency = options.currency ?? "USDC";
	act(() =>
		root.render(
			<KenoScene
				transport={{ currency, balanceMicro: () => "10000000", play }}
				fairView={async () => KENO_FAIR_PRACTICE_VIEW}
				{...(currency === "USDC"
					? {
							limits: {
								table: options.table === undefined ? OPEN_TABLE : options.table,
							},
						}
					: {})}
				{...(options.onStakeRefused
					? { onStakeRefused: options.onStakeRefused }
					: {})}
			/>,
		),
	);
	const iframe = host.querySelector("iframe");
	const frameWindow = iframe?.contentWindow;
	if (!iframe || !frameWindow) throw new Error("Missing game frame");
	const post = vi.spyOn(frameWindow, "postMessage");
	const send = async (
		data: FrameMessage,
		origin = window.location.origin,
		source: Window = frameWindow,
	) => {
		await act(async () => {
			window.dispatchEvent(
				new MessageEvent("message", { data, origin, source }),
			);
		});
	};
	const results = () =>
		post.mock.calls
			.map(([message]) => message as { type: string })
			.filter((message) => message.type === "keno:round-result");
	return { iframe, post, send, results };
}

describe("KenoScene mounts the pinned look N document", () => {
	it("renders one srcDoc frame with the inlined bridge and the currency mark", () => {
		const { iframe } = mount(vi.fn(async () => round));
		expect(iframe.getAttribute("srcdoc")).toBe(KENO_DOCUMENT_USDC);
		expect(iframe.getAttribute("src")).toBeNull();
		expect(KENO_DOCUMENT_USDC).toContain('data-keno-currency="USDC"');
		expect(KENO_DOCUMENT_PRACTICE).toContain('data-keno-currency="practice"');
		expect(KENO_DOCUMENT_USDC).toContain(KENO_HOST_BRIDGE_SOURCE);
		expect(KENO_DOCUMENT_USDC).not.toContain("data-keno-host-bridge");
	});

	it("keeps the frame at its own phone height, never below 664px", () => {
		const { iframe } = mount(vi.fn(async () => round));
		const classes = iframe.className.split(" ");
		expect(classes).toContain(KENO_PHONE_FRAME_HEIGHT);
		expect(classes).toContain("max-md:flex-none");
		// Tablet and desktop keep the flex fill inside the shell's dvh box.
		expect(classes).toContain("flex-1");
		expect(KENO_PHONE_FRAME_HEIGHT).toBe(
			"max-md:h-[max(664px,calc(100dvh-8.5rem-env(safe-area-inset-bottom)))]",
		);
	});

	it("every document script and stylesheet is absolute and carries a sha384 pin", () => {
		const tags =
			KENO_DOCUMENT.match(
				/<(?:script|link)\b[^>]*\b(?:src|href)="[^"]*"[^>]*>/g,
			) ?? [];
		const loads = tags.filter((tag) => !/rel="icon"|<base\b/.test(tag));
		expect(loads.length).toBeGreaterThanOrEqual(10);
		for (const tag of loads) {
			expect(tag).toMatch(/(?:src|href)="\/originals\/keno\//);
			expect(tag).toMatch(/integrity="sha384-[A-Za-z0-9+/=]{64}"/);
		}
		const importMap = KENO_DOCUMENT.match(
			/<script type="importmap">(.*?)<\/script>/s,
		)?.[1];
		const pins = Object.keys(JSON.parse(importMap ?? "{}").integrity ?? {});
		expect(pins.length).toBeGreaterThan(10);
		expect(pins.every((url) => url.startsWith("/originals/keno/"))).toBe(true);
	});

	it("refuses a document without its bridge placeholder", () => {
		expect(() =>
			resolveKenoDocument('<html lang="en" class="gfx"></html>', "USDC"),
		).toThrow(/bridge placeholder/);
	});
});

describe("KenoScene bridge boundary", () => {
	it("ignores another origin and another window, then plays only the frame's own request", async () => {
		const play = vi.fn(async () => round);
		const { send, results } = mount(play);
		await send(request, "https://other.example");
		await send(request, window.location.origin, window);
		expect(play).not.toHaveBeenCalled();
		await send(request);
		expect(play).toHaveBeenCalledExactlyOnceWith({
			risk: "classic",
			picks: [4, 17, 30],
			stakeMicro: 1_000_000n,
		});
		expect(results()).toEqual([{ type: "keno:round-result", id: "1", round }]);
	});

	it("refuses a request that carries a payout or any extra field", async () => {
		const play = vi.fn(async () => round);
		const { send, results } = mount(play);
		await send({ ...request, payoutMicro: "999999999" });
		await send({ ...request, balanceMicro: "1" });
		await send({ ...request, stakeMicro: "0" });
		await send({ ...request, picks: "4,17,40" });
		expect(play).not.toHaveBeenCalled();
		expect(results()).toEqual([]);
		expect(
			decodeKenoHostMessage(
				{ ...request, payoutMicro: "1" },
				{ onExcessProperty: "error" },
			)._tag,
		).toBe("Failure");
	});

	it("the round that crosses back is the transport's object, never the frame's", async () => {
		const play = vi.fn(async () => ({ ...round }));
		const { send, results } = mount(play);
		await send(request);
		const [result] = results() as unknown as { round: KenoPlaybackRound }[];
		expect(result?.round).toEqual(await play.mock.results[0]?.value);
		expect(result?.round.payoutMicro).toBe("980000");
	});

	it("a transport failure sends an error and no round", async () => {
		const { send, results } = mount(
			vi.fn(async () => {
				throw new Error("boom");
			}),
		);
		await send(request);
		const [result] = results() as unknown as {
			round?: unknown;
			error?: string;
		}[];
		expect(result?.round).toBeUndefined();
		expect(typeof result?.error).toBe("string");
	});

	it("a stake-sized refusal tells the host and the player, and asks for a lower bet", async () => {
		const onStakeRefused = vi.fn();
		const { send, results } = mount(
			vi.fn(async () => {
				throw new OriginalsV3ClientError("refused", null, "wager_unavailable");
			}),
			{ onStakeRefused },
		);
		await send(request);
		expect(onStakeRefused).toHaveBeenCalledExactlyOnceWith({
			risk: "classic",
			picks: [4, 17, 30],
			stakeMicro: 1_000_000n,
		});
		expect(results()).toEqual([
			{ type: "keno:round-result", id: "1", error: KENO_STAKE_REFUSED_COPY },
		]);
		expect(host.querySelector('[role="status"]')?.textContent).toBe(
			KENO_STAKE_REFUSED_COPY,
		);
	});

	it("money play refuses a stake above the table limit without asking the transport", async () => {
		const play = vi.fn(async () => round);
		const table = { ...OPEN_TABLE, classic: Array(10).fill("500000") };
		const { send, results } = mount(play, { table });
		await send(request);
		expect(play).not.toHaveBeenCalled();
		expect(results()).toHaveLength(1);
		const loading = mount(play, { table: null });
		await loading.send(request);
		expect(play).not.toHaveBeenCalled();
	});

	it("one round at a time: a second request while one is pending is refused", async () => {
		let finish!: (value: KenoPlaybackRound) => void;
		const play = vi.fn(
			() =>
				new Promise<KenoPlaybackRound>((done) => {
					finish = done;
				}),
		);
		const { send, results } = mount(play);
		await send(request);
		await send({ ...request, id: "2" });
		expect(play).toHaveBeenCalledTimes(1);
		expect(results()).toEqual([
			{
				type: "keno:round-result",
				id: "2",
				error: "A round is already in progress.",
			},
		]);
		await act(async () => finish(round));
		await send({ type: "keno:revealed", id: "1" });
		await send({ ...request, id: "3" });
		expect(play).toHaveBeenCalledTimes(2);
	});
});
