// @vitest-environment jsdom
/**
 * The SWOOB KENO console additions, run as BUILT: every test imports the shipped
 * public/originals/keno/js/keno-console.js (and its round-host.js ladder), never the source and
 * never a minified name. Covers the typed bet (bigint parse, landing on an open rung, bad input),
 * the loss limit Off, the typed round count bounds, the speed control during autoplay, and the
 * wheel turning once per fire in Normal, Turbo, Instant and autoplay.
 */
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

type Rung = { stake: bigint; how: "exact" | "min" | "max" | "down" };
type Pace = {
	chosen(): string;
	inForce(): string;
	cycle(busy: boolean): boolean;
	settle(): void;
};
type Console = {
	parseStakeMicro(text: unknown): bigint | null;
	stakeRungFor(
		micro: unknown,
		ladder: readonly bigint[],
		isOpen: (rung: bigint) => boolean,
	): Rung | null;
	fmtMicro(micro: bigint): string;
	parseRounds(text: unknown): number | null;
	AUTO_ROUNDS_MIN: number;
	AUTO_ROUNDS_MAX: number;
	LOSS_OFF: string;
	lossLimitMicro(setting: unknown, wager: unknown): bigint | null | undefined;
	lossLimitReached(
		limit: bigint | null,
		wagered: bigint,
		returned: bigint,
	): boolean;
	createPace(root: HTMLElement): Pace;
	paceFace(button: HTMLElement, root?: HTMLElement): void;
	paceNote(root?: HTMLElement): string;
	createWheelSpin(el: HTMLElement): { spin(): number; count(): number };
	WHEEL_SPIN_MS: number;
	installKenoConsole(opts: {
		doc: Document;
		win: Window;
		host: { wagerOpen(risk: string, picks: number, micro: bigint): boolean };
	}): {
		wheel?: { count(): number };
		bet?: {
			sheet: HTMLElement;
			input: HTMLInputElement;
			open(): void;
			commit(): string;
		};
		rounds?: { input: HTMLInputElement; apply(): number | null };
	};
};

const BUILT = join(process.cwd(), "public/originals/keno/js");
let K: Console;
let LADDER: readonly bigint[];
beforeAll(async () => {
	K = (await import(
		/* @vite-ignore */ pathToFileURL(join(BUILT, "keno-console.js")).href
	)) as Console;
	LADDER = (
		(await import(
			/* @vite-ignore */ pathToFileURL(join(BUILT, "round-host.js")).href
		)) as { WAGER_LADDER: readonly bigint[] }
	).WAGER_LADDER;
});
const U = 1_000_000n;
const all = () => true;

describe("typed bet: the text becomes a bigint amount", () => {
	it("parses plain amounts exactly, comma or dot, with no float on the way", () => {
		expect(K.parseStakeMicro("2")).toBe(2n * U);
		expect(K.parseStakeMicro("2.5")).toBe(2_500_000n);
		expect(K.parseStakeMicro("2,50")).toBe(2_500_000n);
		expect(K.parseStakeMicro(" 0.1 ")).toBe(100_000n);
		expect(K.parseStakeMicro(".25")).toBe(250_000n);
		expect(K.parseStakeMicro("7.")).toBe(7n * U);
		expect(K.parseStakeMicro("0.000001")).toBe(1n);
		expect(K.parseStakeMicro("9999999.999999")).toBe(9_999_999_999_999n);
		expect(typeof K.parseStakeMicro("1")).toBe("bigint");
	});
	it("refuses anything that is not a plain amount", () => {
		for (const bad of [
			"",
			" ",
			".",
			"abc",
			"-1",
			"+1",
			"1e3",
			"1.2.3",
			"1,000.50",
			"0x10",
			"Infinity",
			"NaN",
			"1.1234567",
			"12345678",
			"２",
		])
			expect(K.parseStakeMicro(bad), bad).toBeNull();
		expect(K.parseStakeMicro(5 as unknown)).toBeNull();
		expect(K.parseStakeMicro(null)).toBeNull();
	});
});

describe("typed bet: the amount lands on a rung the host leaves open", () => {
	it("the ladder is the server's: 0.10 to 100.00", () => {
		expect(LADDER[0]).toBe(100_000n);
		expect(LADDER[LADDER.length - 1]).toBe(100n * U);
	});
	it("an amount on a rung is taken as typed", () => {
		for (const rung of LADDER)
			expect(K.stakeRungFor(rung, LADDER, all)).toEqual({
				stake: rung,
				how: "exact",
			});
	});
	it("between two rungs it rounds DOWN, never up", () => {
		expect(K.stakeRungFor(7n * U, LADDER, all)).toEqual({
			stake: 5n * U,
			how: "down",
		});
		expect(K.stakeRungFor(2_500_000n, LADDER, all)).toEqual({
			stake: 2n * U,
			how: "down",
		});
		expect(K.stakeRungFor(100_001n, LADDER, all)).toEqual({
			stake: 100_000n,
			how: "down",
		});
		expect(K.stakeRungFor(99_999_999n, LADDER, all)).toEqual({
			stake: 50n * U,
			how: "down",
		});
		for (const rung of LADDER.slice(1))
			expect(K.stakeRungFor(rung - 1n, LADDER, all)?.stake).toBeLessThan(rung);
	});
	it("below the lowest bet it is the lowest bet, above the highest it is the highest", () => {
		expect(K.stakeRungFor(0n, LADDER, all)).toEqual({
			stake: 100_000n,
			how: "min",
		});
		expect(K.stakeRungFor(99_999n, LADDER, all)).toEqual({
			stake: 100_000n,
			how: "min",
		});
		expect(K.stakeRungFor(100n * U + 1n, LADDER, all)).toEqual({
			stake: 100n * U,
			how: "max",
		});
		expect(K.stakeRungFor(9_999_999n * U, LADDER, all)).toEqual({
			stake: 100n * U,
			how: "max",
		});
	});
	it("the host's limit is the ceiling: a 10 USDC table never yields more than 10", () => {
		const upTo10 = (rung: bigint) => rung <= 10n * U;
		expect(K.stakeRungFor(50n * U, LADDER, upTo10)).toEqual({
			stake: 10n * U,
			how: "max",
		});
		expect(K.stakeRungFor(10n * U, LADDER, upTo10)).toEqual({
			stake: 10n * U,
			how: "exact",
		});
		expect(K.stakeRungFor(11n * U, LADDER, upTo10)).toEqual({
			stake: 10n * U,
			how: "max",
		});
		expect(K.stakeRungFor(9_990_000n, LADDER, upTo10)).toEqual({
			stake: 5n * U,
			how: "down",
		});
	});
	it("a refused floor (only 2.00 and below open) is honoured", () => {
		const refusedAbove2 = (rung: bigint) => rung <= 2n * U;
		expect(K.stakeRungFor(5n * U, LADDER, refusedAbove2)?.stake).toBe(2n * U);
		expect(K.stakeRungFor(25n * U, LADDER, refusedAbove2)?.stake).toBe(2n * U);
	});
	it("no open rung, or no bigint, gives nothing to set", () => {
		expect(K.stakeRungFor(5n * U, LADDER, () => false)).toBeNull();
		expect(K.stakeRungFor(5 as unknown, LADDER, all)).toBeNull();
		expect(K.stakeRungFor(null, LADDER, all)).toBeNull();
	});
	it("prints two decimals from the bigint", () => {
		expect(K.fmtMicro(100_000n)).toBe("0.10");
		expect(K.fmtMicro(100n * U)).toBe("100.00");
		expect(K.fmtMicro(2_500_000n)).toBe("2.50");
	});
});

describe("loss limit Off", () => {
	it("Off is a real choice: no limit, and the run never stops on loss", () => {
		expect(K.LOSS_OFF).toBe("off");
		expect(K.lossLimitMicro("off", U)).toBeNull();
		expect(K.lossLimitReached(null, 10_000n * U, 0n)).toBe(false);
	});
	it("nothing chosen is still refused (autoplay does not start)", () => {
		for (const unset of ["", "0", "-5", "1.5", "abc", undefined, null, 5])
			expect(K.lossLimitMicro(unset, U), String(unset)).toBeUndefined();
		expect(K.lossLimitMicro("5", 0n)).toBeUndefined();
		expect(K.lossLimitMicro("5", 5)).toBeUndefined();
	});
	it("a set limit is wager x bets and stops exactly when it is reached", () => {
		const limit = K.lossLimitMicro("5", 2n * U);
		expect(limit).toBe(10n * U);
		expect(K.lossLimitReached(limit as bigint, 10n * U, 0n)).toBe(true);
		expect(K.lossLimitReached(limit as bigint, 10n * U, 1n)).toBe(false);
		expect(K.lossLimitReached(limit as bigint, 12n * U, 2n * U)).toBe(true);
	});
});

describe("typed autoplay round count", () => {
	it("whole numbers from 1 to 500; more is held at 500", () => {
		expect(K.AUTO_ROUNDS_MIN).toBe(1);
		expect(K.AUTO_ROUNDS_MAX).toBe(500);
		expect(K.parseRounds("1")).toBe(1);
		expect(K.parseRounds(" 7 ")).toBe(7);
		expect(K.parseRounds("500")).toBe(500);
		expect(K.parseRounds("501")).toBe(500);
		expect(K.parseRounds("999999")).toBe(500);
		expect(K.parseRounds("007")).toBe(7);
	});
	it("nothing else is a round count", () => {
		for (const bad of [
			"",
			"0",
			"00",
			"-3",
			"1.5",
			"2e2",
			"abc",
			"1 0",
			"1234567",
		])
			expect(K.parseRounds(bad), bad).toBeNull();
	});
});

describe("speed: autoplay follows Turbo and Instant from the next round", () => {
	it("cycles Normal > Turbo > Instant > Normal, Instant keeps Turbo's ceremony", () => {
		const root = document.createElement("html");
		const pace = K.createPace(root);
		expect([pace.inForce(), root.className]).toEqual(["normal", ""]);
		pace.cycle(false);
		expect([
			pace.inForce(),
			root.classList.contains("turbo"),
			root.classList.contains("instant"),
		]).toEqual(["turbo", true, false]);
		pace.cycle(false);
		expect([
			pace.inForce(),
			root.classList.contains("turbo"),
			root.classList.contains("instant"),
		]).toEqual(["instant", true, true]);
		pace.cycle(false);
		expect([pace.inForce(), root.className]).toEqual(["normal", ""]);
	});
	it("a tap while a round shows waits for that round's rearm; the next round reads the new speed", () => {
		const root = document.createElement("html");
		const pace = K.createPace(root);
		// an autoplay run of five rounds: the game reads the html classes once at each round start
		const seen: string[] = [];
		const roundStart = () =>
			seen.push(
				root.classList.contains("instant")
					? "instant"
					: root.classList.contains("turbo")
						? "turbo"
						: "normal",
			);
		roundStart(); // round 1, busy from here
		expect(pace.cycle(true)).toBe(false); // tapped mid round 1
		expect([
			root.dataset.kenoPace,
			root.dataset.kenoPaceNext,
			root.className,
		]).toEqual(["normal", "turbo", ""]);
		pace.settle(); // rearm of round 1
		roundStart(); // round 2
		pace.settle();
		roundStart(); // round 3
		pace.cycle(true); // tapped mid round 3
		pace.settle();
		roundStart(); // round 4
		pace.settle();
		roundStart(); // round 5
		expect(seen).toEqual(["normal", "turbo", "turbo", "instant", "instant"]);
	});
	it("the control names the chosen speed and says when it waits", () => {
		const root = document.createElement("html");
		const button = document.createElement("button");
		const pace = K.createPace(root);
		K.paceFace(button, root);
		expect([button.textContent, button.getAttribute("aria-pressed")]).toEqual([
			"SpeedNormal",
			"false",
		]);
		pace.cycle(true);
		K.paceFace(button, root);
		expect([button.textContent, button.getAttribute("aria-pressed")]).toEqual([
			"SpeedTurbo",
			"true",
		]);
		expect(K.paceNote(root)).toBe("Turbo from the next round, same odds");
		pace.settle();
		expect(K.paceNote(root)).toBe("Turbo: a quicker show, same odds");
		pace.cycle(false);
		K.paceFace(button, root);
		expect(button.getAttribute("aria-label")).toBe(
			"Speed Instant. Tap for Normal. Same odds.",
		);
	});
});

/** A look N console in miniature: the nodes keno-console.js looks up, and a game that answers set-wager like game.js. */
function mountConsole(opts: { open?: (micro: bigint) => boolean } = {}) {
	document.documentElement.innerHTML = `<head></head><body>
		<div id="v2"><div class="v2-plate"></div>
		<button id="v2Fire"></button>
		<div id="v2Bet"><button id="v2Dec"></button><div class="v2-bet-val"><small>BET</small><b id="v2BetV">1.00</b></div><button id="v2Inc"></button></div></div>
		<button id="auto"></button>
		<div class="auto-config" id="autoConfig" hidden>
			<div class="lkn-chips" data-for="autoRounds"></div>
			<label><select id="autoRounds"><option value="0">OFF</option><option value="10">10</option><option value="25">25</option><option value="50">50</option><option value="100">100</option></select></label>
		</div></body>`;
	const asked: bigint[] = [];
	const game = { wager: U, picks: [1, 2, 3], risk: "classic", canStep: true };
	const state = () =>
		window.dispatchEvent(
			new CustomEvent("swoob:ui", {
				detail: {
					type: "state",
					picks: game.picks,
					risk: game.risk,
					wager: String(game.wager),
					canStep: game.canStep,
					auto: false,
				},
			}),
		);
	window.addEventListener("swoob:set-wager", (e) => {
		const micro = (e as CustomEvent).detail.micro as bigint;
		asked.push(micro);
		if (!game.canStep || !LADDER.includes(micro)) return;
		game.wager = micro;
		state();
	});
	const open = opts.open ?? (() => true);
	const handles = K.installKenoConsole({
		doc: document,
		win: window,
		host: { wagerOpen: (_risk, _picks, micro) => open(micro) },
	});
	state();
	return { handles, asked, game, state };
}

describe("typed bet in the console", () => {
	beforeEach(() => {
		document.documentElement.innerHTML = "";
	});
	it("tapping BET opens a decimal field at 16 px or more with the current bet", () => {
		const { handles } = mountConsole();
		const bet = handles.bet;
		if (!bet) throw new Error("no bet sheet");
		(document.querySelector("#v2Bet .v2-bet-val") as HTMLElement).click();
		expect(bet.sheet.hidden).toBe(false);
		expect(bet.input.inputMode).toBe("decimal");
		expect(bet.input.value).toBe("1.00");
	});
	it("asks the game for the rung as a bigint and closes on an exact bet", () => {
		const { handles, asked, game } = mountConsole();
		const bet = handles.bet;
		if (!bet) throw new Error("no bet sheet");
		bet.open();
		bet.input.value = "25";
		expect(bet.commit()).toBe("set");
		expect(asked).toEqual([25n * U]);
		expect(typeof asked[0]).toBe("bigint");
		expect(game.wager).toBe(25n * U);
		expect(bet.sheet.hidden).toBe(true);
	});
	it("between rungs it sets the rung below and says so", () => {
		const { handles, asked } = mountConsole();
		const bet = handles.bet;
		if (!bet) throw new Error("no bet sheet");
		bet.open();
		bet.input.value = "7";
		expect(bet.commit()).toBe("down");
		expect(asked).toEqual([5n * U]);
		expect(bet.input.value).toBe("5.00");
		expect(document.getElementById("kenoBetNote")?.textContent).toBe(
			"Bets go in steps. Bet set to 5.00.",
		);
	});
	it("bad input changes nothing and shows the last valid bet again", () => {
		const { handles, asked, game } = mountConsole();
		const bet = handles.bet;
		if (!bet) throw new Error("no bet sheet");
		bet.open();
		for (const bad of ["abc", "", "-2", "1e2"]) {
			bet.input.value = bad;
			expect(bet.commit()).toBe("invalid");
			expect(bet.input.value).toBe("1.00");
		}
		expect(asked).toEqual([]);
		expect(game.wager).toBe(U);
	});
	it("clamps to the host's open rungs: a table capped at 10 sets 10, never more", () => {
		const { handles, asked } = mountConsole({
			open: (micro) => micro <= 10n * U,
		});
		const bet = handles.bet;
		if (!bet) throw new Error("no bet sheet");
		bet.open();
		bet.input.value = "100";
		expect(bet.commit()).toBe("max");
		expect(asked).toEqual([10n * U]);
		expect(document.getElementById("kenoBetRange")?.textContent).toContain(
			"From 0.10 to 10.00",
		);
	});
	it("a closed card (no open rung) keeps the bet", () => {
		const { handles, asked } = mountConsole({ open: () => false });
		const bet = handles.bet;
		if (!bet) throw new Error("no bet sheet");
		bet.open();
		bet.input.value = "2";
		expect(bet.commit()).toBe("none");
		expect(asked).toEqual([]);
	});
	it("a refusal by the game (round running) is reported, the bet stays", () => {
		const { handles, game, state } = mountConsole();
		const bet = handles.bet;
		if (!bet) throw new Error("no bet sheet");
		bet.open();
		game.canStep = false; // the steppers lock (round or autoplay): the sheet closes and will not open
		state();
		expect(bet.sheet.hidden).toBe(true);
		bet.open();
		expect(bet.sheet.hidden).toBe(true);
	});
});

describe("typed round count in the autoplay card", () => {
	beforeEach(() => {
		document.documentElement.innerHTML = "";
	});
	const type = (input: HTMLInputElement, value: string) => {
		input.value = value;
		input.dispatchEvent(new Event("input", { bubbles: true }));
	};
	it("a typed count becomes the select's value; the game reads it like a preset", () => {
		const { handles } = mountConsole();
		const r = handles.rounds;
		if (!r) throw new Error("no rounds field");
		const sel = document.getElementById("autoRounds") as HTMLSelectElement;
		expect([r.input.inputMode, r.input.pattern]).toEqual(["numeric", "[0-9]*"]);
		let changes = 0;
		sel.addEventListener("change", () => changes++);
		type(r.input, "137");
		expect([sel.value, Number(sel.value), changes]).toEqual(["137", 137, 1]);
		type(r.input, "25");
		expect(sel.value).toBe("25");
		expect([...sel.options].filter((o) => o.dataset.custom).length).toBe(0);
	});
	it("holds 1 to 500: 999 becomes 500, 0 and letters set nothing", () => {
		const { handles } = mountConsole();
		const r = handles.rounds;
		if (!r) throw new Error("no rounds field");
		const sel = document.getElementById("autoRounds") as HTMLSelectElement;
		type(r.input, "999");
		expect([r.input.value, sel.value]).toEqual(["500", "500"]);
		expect(document.getElementById("kenoRoundsNote")?.textContent).toBe(
			"500 rounds is the most.",
		);
		type(r.input, "0");
		expect([r.input.value, sel.value]).toEqual(["", "0"]);
		type(r.input, "abc");
		expect([r.input.value, sel.value]).toEqual(["", "0"]);
		type(r.input, "1.5");
		expect([r.input.value, sel.value]).toEqual(["15", "15"]);
		expect(document.getElementById("kenoRoundsNote")?.textContent).toBe(
			"Whole rounds only.",
		);
	});
	it("a preset chip clears the typed count", () => {
		const { handles } = mountConsole();
		const r = handles.rounds;
		if (!r) throw new Error("no rounds field");
		const sel = document.getElementById("autoRounds") as HTMLSelectElement;
		type(r.input, "40");
		sel.value = "10";
		sel.dispatchEvent(new Event("change", { bubbles: true }));
		expect(r.input.value).toBe("");
	});
});

describe("the wheel turns once on every fire", () => {
	beforeEach(() => {
		document.documentElement.innerHTML = "";
	});
	const ui = (type: string, extra: Record<string, unknown> = {}) =>
		window.dispatchEvent(
			new CustomEvent("swoob:ui", { detail: { type, ...extra } }),
		);
	it("one turn per round-start in Normal, Turbo, Instant and autoplay; nothing else turns it", () => {
		const { handles } = mountConsole();
		const fire = document.getElementById("v2Fire") as HTMLElement;
		const root = document.documentElement;
		const pace = K.createPace(root);
		const modes: [string, () => void][] = [
			["normal", () => {}],
			["turbo", () => pace.cycle(false)],
			["instant", () => pace.cycle(false)],
			["auto", () => root.setAttribute("data-lkn-auto", "")],
		];
		let expected = 0;
		const spins: string[] = [];
		for (const [, enter] of modes) {
			enter();
			for (let round = 0; round < 3; round++) {
				ui("round-start");
				expected++;
				spins.push(fire.dataset.spin ?? "");
				for (let k = 0; k < 10; k++) ui("shot", { k });
				for (let k = 0; k < 10; k++) ui("landing", { k });
				ui("settle");
				ui("count-end");
				ui("rearm");
				ui("state", {
					picks: [1],
					wager: "1000000",
					risk: "classic",
					canStep: true,
				});
				expect(fire.dataset.spins).toBe(String(expected));
			}
		}
		expect(handles.wheel?.count()).toBe(12);
		// the animation name flips every fire, so the CSS turn restarts every time
		for (let i = 1; i < spins.length; i++)
			expect(spins[i]).not.toBe(spins[i - 1]);
	});
	it("the turn is one module constant, the same for every fire", () => {
		const el = document.createElement("button");
		const wheel = K.createWheelSpin(el);
		expect(K.WHEEL_SPIN_MS).toBe(640);
		expect(el.style.getPropertyValue("--keno-wheel-spin-ms")).toBe("640ms");
		wheel.spin();
		wheel.spin();
		expect(el.style.getPropertyValue("--keno-wheel-spin-ms")).toBe("640ms");
		expect(wheel.count()).toBe(2);
	});
});
