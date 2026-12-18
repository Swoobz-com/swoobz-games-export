// @vitest-environment jsdom
/**
 * The refused stake floor survives a reload: KenoGame reads it from the lane's row before the
 * board mounts, stores every new refusal there, and the floor only ever goes down.
 */
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { originalsV3TestClient } from "@/lib/casino/originals-v3-test-client";
import type { OriginalsV3SessionClient } from "@/lib/originals/session/session-v3-client.client";
import type { KenoWager } from "./keno-round-transport";
import { testLane } from "./keno-spin.test-support";
import { kenoRefusedFloor } from "./keno-stake-limits";

Object.defineProperty(globalThis, "IS_REACT_ACT_ENVIRONMENT", {
	value: true,
	configurable: true,
});

const LANE_ID = "12345678-1234-4234-8234-123456789abc";
const store = vi.hoisted(() => ({
	floor: null as bigint | null,
	reads: 0,
	lowered: [] as bigint[],
	failRead: false,
}));
vi.mock("@/lib/originals/session/session-intent-key.client", () => ({
	readLaneRoundEvidence: async () => [],
	saveLaneRoundEvidence: async () => {},
	readLaneRefusedStakeFloor: async () => {
		store.reads++;
		if (store.failRead) throw new Error("unavailable");
		return store.floor;
	},
	lowerLaneRefusedStakeFloor: async (_lane: string, floor: bigint) => {
		store.lowered.push(floor);
		if (store.floor === null || floor < store.floor) store.floor = floor;
		return store.floor;
	},
}));
type SceneProps = {
	readonly limits?: { readonly table: unknown };
	readonly onStakeRefused?: (wager: KenoWager) => void;
};
const scene = vi.hoisted(() => ({
	props: null as SceneProps | null,
	all: [] as SceneProps[],
}));
vi.mock("./KenoScene", () => ({
	KenoScene: (props: SceneProps) => {
		scene.props = props;
		scene.all.push(props);
		return null;
	},
}));
// The table is the floor itself, so the test reads exactly what reaches the frame.
vi.mock("./use-keno-stake-limits", () => ({
	useKenoStakeLimitTable: (floor: bigint | null) => ({
		floor: floor === null ? null : floor.toString(),
	}),
}));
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
	store.floor = null;
	store.reads = 0;
	store.lowered = [];
	store.failRead = false;
	scene.props = null;
	scene.all = [];
	const lane = testLane();
	const client = originalsV3TestClient({
		pendingSpinIntent: vi.fn(async () => null),
		getBalanceMicro: () => 1_000_000n,
	});
	sessionClient = {
		...client,
		boundLane: () => ({ ...lane, laneId: LANE_ID }),
	} as unknown as OriginalsV3SessionClient;
});
afterEach(() => {
	act(() => root.unmount());
	host.remove();
});

const tableFloor = () =>
	(scene.props?.limits?.table as { floor: string | null } | undefined)?.floor;
const WAGER: KenoWager = {
	risk: "high",
	picks: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
	stakeMicro: 5_000_000n,
};
const floorOf = (wager: KenoWager) =>
	kenoRefusedFloor(null, {
		risk: wager.risk,
		picks: wager.picks.length,
		stakeMicro: wager.stakeMicro,
	});

async function mount() {
	const { KenoGame } = await import("./KenoGame");
	await act(async () => {
		root.render(<KenoGame />);
	});
}

it("a stored floor is in the first table the board gets after a reload", async () => {
	store.floor = 12_345_000n;
	await mount();
	expect(store.reads).toBe(1);
	expect(scene.props).not.toBeNull();
	expect(tableFloor()).toBe("12345000");
	// Not one render of the board ever had the refused rungs live.
	expect(
		scene.all.map(
			(props) => (props.limits?.table as { floor: string | null }).floor,
		),
	).not.toContain(null);
});

it("a refusal is stored on the lane and closes its rungs at once", async () => {
	await mount();
	expect(tableFloor()).toBeNull();
	await act(async () => {
		scene.props?.onStakeRefused?.(WAGER);
	});
	expect(store.lowered).toEqual([floorOf(WAGER)]);
	expect(tableFloor()).toBe(floorOf(WAGER).toString());
});

it("a stored lower floor wins over a later, larger refusal; a refused rung never reopens", async () => {
	store.floor = 1_000n;
	await mount();
	await act(async () => {
		scene.props?.onStakeRefused?.(WAGER);
	});
	expect(tableFloor()).toBe("1000");
	expect(store.floor).toBe(1_000n);
});

it("a failed read never mounts a board with live refused rungs", async () => {
	store.failRead = true;
	await mount();
	expect(scene.props).toBeNull();
	expect(host.textContent).toContain("Retry recovery");
});
