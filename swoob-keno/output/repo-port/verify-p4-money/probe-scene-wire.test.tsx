// @vitest-environment jsdom
/** TEMP independent verifier probe (swoobz-casino-fairness-qa, d-20261109T142146-95ee66). DELETE AFTER RUN. */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { Exit } from "effect";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { assertKenoLadderStake } from "@/lib/originals/keno-game-contract";
import { KenoScene } from "./KenoScene";
import { KENO_FAIR_PRACTICE_VIEW } from "./keno-fair-view";
import {
	decodeKenoHostMessage,
	type KenoStakeLimitWire,
	kenoRequestWager,
} from "./keno-host-wire";
import {
	type KenoPlaybackRound,
	type KenoRoundTransport,
	kenoWagerParams,
} from "./keno-round-transport";

Object.defineProperty(globalThis, "IS_REACT_ACT_ENVIRONMENT", {
	value: true,
	configurable: true,
});

let hostEl: HTMLDivElement;
let root: Root;
beforeEach(() => {
	hostEl = document.createElement("div");
	document.body.appendChild(hostEl);
	root = createRoot(hostEl);
});
afterEach(() => {
	act(() => root.unmount());
	hostEl.remove();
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
const OPEN: KenoStakeLimitWire = {
	classic: Array(10).fill("100000000"),
	low: Array(10).fill("100000000"),
	medium: Array(10).fill("100000000"),
	high: Array(10).fill("100000000"),
};
const ok = {
	type: "keno:round",
	id: "1",
	risk: "classic",
	picks: "4,17,30",
	stakeMicro: "1000000",
};

function mount(play: KenoRoundTransport["play"], table: KenoStakeLimitWire | null = OPEN) {
	act(() =>
		root.render(
			<KenoScene
				transport={{ currency: "USDC", balanceMicro: () => "100000000", play }}
				fairView={async () => KENO_FAIR_PRACTICE_VIEW}
				limits={{ table }}
			/>,
		),
	);
	const iframe = hostEl.querySelector("iframe");
	const frameWindow = iframe?.contentWindow;
	if (!iframe || !frameWindow) throw new Error("no frame");
	const post = vi.spyOn(frameWindow, "postMessage");
	const send = async (
		data: Record<string, unknown>,
		origin = window.location.origin,
		source: Window = frameWindow,
	) => {
		await act(async () => {
			window.dispatchEvent(new MessageEvent("message", { data, origin, source }));
		});
	};
	const sent = (type: string) =>
		post.mock.calls
			.map(([m]) => m as { type: string })
			.filter((m) => m.type === type);
	return { send, sent, post };
}

const FORGED: ReadonlyArray<readonly [string, Record<string, unknown>]> = [
	["float stake", { ...ok, stakeMicro: "1000000.5" }],
	["negative stake", { ...ok, stakeMicro: "-1000000" }],
	["zero stake", { ...ok, stakeMicro: "0" }],
	["leading zero stake", { ...ok, stakeMicro: "01000000" }],
	["stake as number", { ...ok, stakeMicro: 1000000 }],
	["stake as bigint", { ...ok, stakeMicro: 1000000n }],
	["13-digit stake", { ...ok, stakeMicro: "1000000000000" }],
	["huge stake", { ...ok, stakeMicro: "999999999999999999999999" }],
	["exponent stake", { ...ok, stakeMicro: "1e6" }],
	["hex stake", { ...ok, stakeMicro: "0x10" }],
	["empty stake", { ...ok, stakeMicro: "" }],
	["whitespace stake", { ...ok, stakeMicro: " 1000000" }],
	["missing stake", { type: "keno:round", id: "1", risk: "classic", picks: "4" }],
	["pick 40", { ...ok, picks: "40" }],
	["pick -1", { ...ok, picks: "-1" }],
	["pick 99", { ...ok, picks: "99" }],
	["eleven picks", { ...ok, picks: "0,1,2,3,4,5,6,7,8,9,10" }],
	["no picks", { ...ok, picks: "" }],
	["trailing comma picks", { ...ok, picks: "4," }],
	["unknown risk", { ...ok, risk: "insane" }],
	["extra payout field", { ...ok, payoutMicro: "9999999999" }],
	["extra balance field", { ...ok, balanceMicro: "9999999999" }],
	["extra drawn field", { ...ok, drawn: [1, 2, 3] }],
	["id 0", { ...ok, id: "0" }],
	["id non numeric", { ...ok, id: "a" }],
];

describe("P1 wire decode refuses every forged round shape", () => {
	for (const [name, data] of FORGED)
		it(`rejects ${name}`, () => {
			expect(Exit.isFailure(decodeKenoHostMessage(data, { onExcessProperty: "error", errors: "first" }))).toBe(true);
		});
	it("an inherited payoutMicro is not an own property, so it decodes and is never read", () => {
		const polluted = Object.assign(Object.create({ payoutMicro: "9" }), ok);
		const decoded = decodeKenoHostMessage(polluted, { onExcessProperty: "error", errors: "first" });
		expect(Exit.isSuccess(decoded)).toBe(true);
		expect(Object.hasOwn(Exit.isSuccess(decoded) ? (decoded.value as object) : {}, "payoutMicro")).toBe(false);
		const w = kenoRequestWager(polluted as never);
		expect(w.stakeMicro).toBe(1_000_000n);
		expect(w.picks).toEqual([4, 17, 30]);
	});
	it("accepts the honest round", () => {
		expect(Exit.isSuccess(decodeKenoHostMessage(ok, { onExcessProperty: "error", errors: "first" }))).toBe(true);
	});
	it("DECODE GAP: duplicate and unsorted picks pass the wire", () => {
		for (const picks of ["5,5", "9,3", "4,4,4"])
			expect(Exit.isSuccess(decodeKenoHostMessage({ ...ok, picks }, { onExcessProperty: "error", errors: "first" }))).toBe(true);
	});
	it("but kenoWagerParams refuses duplicates and sorts the rest", () => {
		expect(() => kenoWagerParams({ risk: "classic", picks: [5, 5], stakeMicro: 1_000_000n })).toThrow();
		expect(() => kenoWagerParams({ risk: "classic", picks: [4, 4, 4], stakeMicro: 1_000_000n })).toThrow();
		expect(kenoWagerParams({ risk: "classic", picks: [9, 3], stakeMicro: 1_000_000n }).picks).toEqual([3, 9]);
	});
	it("and the ladder refuses every non-rung stake the wire lets through", () => {
		for (const s of ["1", "1234567", "999999999999", "100000001"])
			expect(() => assertKenoLadderStake(BigInt(s))).toThrow();
		expect(() => assertKenoLadderStake(1_000_000n)).not.toThrow();
	});
	it("kenoRequestWager carries stake as bigint, not number", () => {
		const w = kenoRequestWager(ok as never);
		expect(typeof w.stakeMicro).toBe("bigint");
		expect(w.stakeMicro).toBe(1_000_000n);
	});
});

describe("P2 the scene asks the transport for nothing forged", () => {
	it("no forged round reaches the transport", async () => {
		const play = vi.fn(async () => round);
		const { send, sent } = mount(play);
		for (const [, data] of FORGED) await send(data);
		expect(play).not.toHaveBeenCalled();
		expect(sent("keno:round-result")).toEqual([]);
	});
	it("a duplicate-pick round is refused without settling", async () => {
		const play = vi.fn(async (w) => {
			kenoWagerParams(w);
			return round;
		});
		const { send, sent } = mount(play);
		await send({ ...ok, picks: "5,5" });
		const results = sent("keno:round-result") as { error?: string; round?: unknown }[];
		expect(results).toHaveLength(1);
		expect(results[0]?.round).toBeUndefined();
		expect(typeof results[0]?.error).toBe("string");
	});
	it("the stake handed to the transport is exactly what the frame named", async () => {
		const seen: bigint[] = [];
		const play = vi.fn(async (w) => {
			seen.push(w.stakeMicro);
			return round;
		});
		const { send } = mount(play);
		await send({ ...ok, stakeMicro: "25000000" });
		expect(seen).toEqual([25_000_000n]);
		expect(seen.every((s) => typeof s === "bigint")).toBe(true);
	});
	it("another origin and another window are ignored", async () => {
		const play = vi.fn(async () => round);
		const { send, sent } = mount(play);
		await send(ok, "https://evil.test");
		await send(ok, window.location.origin, window);
		expect(play).not.toHaveBeenCalled();
		expect(sent("keno:round-result")).toEqual([]);
	});
	it("the round object sent back is the transport's own, not the frame's", async () => {
		const play = vi.fn(async () => round);
		const { send, sent } = mount(play);
		await send(ok);
		const results = sent("keno:round-result") as { round?: KenoPlaybackRound }[];
		expect(results[0]?.round).toBe(round);
	});
	it("a stake above the table max never reaches the transport", async () => {
		const play = vi.fn(async () => round);
		const { send, sent } = mount(play, {
			classic: Array(10).fill("1000000"),
			low: Array(10).fill("1000000"),
			medium: Array(10).fill("1000000"),
			high: Array(10).fill("1000000"),
		});
		await send({ ...ok, stakeMicro: "2000000" });
		expect(play).not.toHaveBeenCalled();
		expect((sent("keno:round-result") as { error?: string }[])[0]?.error).toContain("table limit");
	});
	it("with no table loaded no stake reaches the transport", async () => {
		const play = vi.fn(async () => round);
		const { send } = mount(play, null);
		await send(ok);
		expect(play).not.toHaveBeenCalled();
	});
	it("NOTE: a round request before engine-ready is still played", async () => {
		const play = vi.fn(async () => round);
		const { send } = mount(play);
		await send(ok);
		expect(play).toHaveBeenCalledTimes(1);
	});
	it("a replayed id after a settled round costs a fresh transport round, never a replayed payout", async () => {
		const play = vi.fn(async () => round);
		const { send, sent } = mount(play);
		await send(ok);
		await send({ type: "keno:revealed", id: "1" });
		await send(ok);
		expect(play).toHaveBeenCalledTimes(2);
		expect(sent("keno:round-result")).toHaveLength(2);
	});
	it("a second round while one is revealing is refused", async () => {
		const play = vi.fn(async () => round);
		const { send, sent } = mount(play);
		await send(ok);
		await send({ ...ok, id: "2" });
		expect(play).toHaveBeenCalledTimes(1);
		const results = sent("keno:round-result") as { id: string; error?: string }[];
		expect(results[1]?.error).toBe("A round is already in progress.");
	});
	it("keno:revealed with a foreign id cannot unlock the next round", async () => {
		const play = vi.fn(async () => round);
		const { send, sent } = mount(play);
		await send(ok);
		await send({ type: "keno:revealed", id: "7" });
		await send({ ...ok, id: "3" });
		expect(play).toHaveBeenCalledTimes(1);
		const results = sent("keno:round-result") as { error?: string }[];
		expect(results[1]?.error).toBe("A round is already in progress.");
	});
	it("keno:revealed before any round is a no-op", async () => {
		const play = vi.fn(async () => round);
		const { send, sent } = mount(play);
		await send({ type: "keno:revealed", id: "1" });
		expect(sent("keno:balance")).toEqual([]);
		expect(play).not.toHaveBeenCalled();
	});
});
