// @vitest-environment jsdom
/**
 * The SWOOB KENO console additions, run as BUILT: every test imports the shipped
 * public/originals/keno/js/keno-console.js (and its round-host.js ladder), never the source and
 * never a minified name. Covers the typed bet (bigint parse, landing on an open rung, bad input),
 * the loss limit Off, the typed round count bounds, the speed control during autoplay, and the
 * wheel turning once per fire in Normal, Turbo, Instant and autoplay.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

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
	AUTO_ROUNDS_DIGITS: number;
	wagerRequestOpen(req: {
		micro: unknown;
		busy: boolean;
		autoplayActive: boolean;
		phase: string;
	}): boolean;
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
		expect(K.paceNote(root)).toBe(
			"Turbo from the next round, same odds. Tap again for Instant.",
		);
		pace.settle();
		expect(K.paceNote(root)).toBe(
			"Turbo: a quicker show, same odds. Tap again for Instant.",
		);
		pace.cycle(false);
		K.paceFace(button, root);
		expect(button.getAttribute("aria-label")).toBe(
			"Speed Instant, 3 of 3. Tap for Normal. Same odds.",
		);
	});
	it("three pips show the three speeds and which one is on; the tooltips follow the chosen speed", () => {
		const root = document.createElement("html");
		const legacy = document.createElement("button");
		legacy.id = "turbo";
		legacy.title = "Turbo: faster presentation only";
		document.body.append(legacy);
		const button = document.createElement("button");
		const pace = K.createPace(root);
		const pips = () =>
			[...button.querySelectorAll(".keno-pips .keno-pip")].map((p) =>
				p.hasAttribute("data-on") ? "on" : "off",
			);
		const seen: string[][] = [];
		for (let i = 0; i < 4; i++) {
			K.paceFace(button, root);
			seen.push(pips());
			expect(button.title).toBe(button.getAttribute("aria-label"));
			expect(legacy.title).toBe(button.getAttribute("aria-label"));
			expect(legacy.title).not.toContain("faster presentation only");
			expect(
				button.querySelector(".keno-pips")?.getAttribute("aria-hidden"),
			).toBe("true");
			pace.cycle(false);
		}
		expect(seen).toEqual([
			["on", "off", "off"],
			["on", "on", "off"],
			["on", "on", "on"],
			["on", "off", "off"],
		]);
		legacy.remove();
	});
});

const LAW =
	"Speed and autoplay change presentation only. Paytable, RTP, odds and bet are identical. STOP ends the run before the next round.";

let unlistenGame: (() => void) | null = null;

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
			<p class="auto-law" id="runLaw">${LAW}</p>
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
	// one game at a time: the previous mount's game must not answer this console's requests
	unlistenGame?.();
	const onSetWager = (e: Event) => {
		const micro = (e as CustomEvent).detail.micro as bigint;
		asked.push(micro);
		if (!game.canStep || !LADDER.includes(micro)) return;
		game.wager = micro;
		state();
	};
	window.addEventListener("swoob:set-wager", onSetWager);
	unlistenGame = () =>
		window.removeEventListener("swoob:set-wager", onSetWager);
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
	it("a refusal the console has not heard of yet keeps the bet and says when it can change", () => {
		const { handles, game } = mountConsole();
		const bet = handles.bet;
		if (!bet) throw new Error("no bet sheet");
		bet.open();
		game.canStep = false; // the game locks the steppers; the console has not been told yet
		bet.input.value = "5";
		expect(bet.commit()).toBe("refused");
		expect(document.getElementById("kenoBetNote")?.textContent).toBe(
			"You can change the bet between rounds.",
		);
		expect(game.wager).toBe(U);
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
	it("takes six digits, so 1000 and 5000 reach the clamp and its note instead of being cut to 100 and 500", () => {
		const { handles } = mountConsole();
		const r = handles.rounds;
		if (!r) throw new Error("no rounds field");
		const sel = document.getElementById("autoRounds") as HTMLSelectElement;
		const note = document.getElementById("kenoRoundsNote");
		expect([r.input.maxLength, K.AUTO_ROUNDS_DIGITS]).toEqual([6, 6]);
		for (const typed of ["1000", "5000", "123456", "999999"]) {
			type(r.input, typed);
			expect([r.input.value, sel.value, note?.textContent]).toEqual([
				"500",
				"500",
				"500 rounds is the most.",
			]);
		}
		// 500 itself, or a zero in front of it, is not a clamp and says nothing
		type(r.input, "0500");
		expect([r.input.value, sel.value, note?.textContent]).toEqual([
			"500",
			"500",
			"",
		]);
	});
	it("sits on the Rounds caption row: the field joins the chip group's wrapper, not the radiogroup, and a note takes the unit's place", () => {
		const { handles } = mountConsole();
		const r = handles.rounds;
		if (!r) throw new Error("no rounds field");
		const field = document.querySelector(".keno-roundsrow > .keno-rounds");
		expect(field).not.toBeNull();
		expect(
			document.querySelector(
				'.keno-roundsrow > .lkn-chips[data-for="autoRounds"]',
			),
		).not.toBeNull();
		expect(document.querySelector(".lkn-chips .keno-rounds")).toBeNull();
		expect(field?.hasAttribute("data-note")).toBe(false);
		type(r.input, "999");
		expect(field?.hasAttribute("data-note")).toBe(true);
		type(r.input, "25");
		expect(field?.hasAttribute("data-note")).toBe(false);
	});
	it("clearing the field or typing 0 tells the card at once: the select's change event fires with 0", () => {
		// look N redraws the Start label, the hint and the chips on every change event of this select
		const { handles } = mountConsole();
		const r = handles.rounds;
		if (!r) throw new Error("no rounds field");
		const sel = document.getElementById("autoRounds") as HTMLSelectElement;
		const heard: string[] = [];
		sel.addEventListener("change", () => heard.push(sel.value));
		type(r.input, "5"); // a custom value: the select now holds the 5 option
		expect([sel.value, heard]).toEqual(["5", ["5"]]);
		type(r.input, ""); // clear: the 5 option goes, the select falls back to 0 by itself
		expect([sel.value, heard]).toEqual(["0", ["5", "0"]]);
		type(r.input, "7");
		type(r.input, "0"); // 0 is not a round count
		expect([sel.value, heard.slice(-2)]).toEqual(["0", ["7", "0"]]);
		expect(heard.at(-1)).toBe(sel.value);
		expect([...sel.options].filter((o) => o.dataset.custom).length).toBe(0);
		// nothing to tell when nothing changed
		const n = heard.length;
		type(r.input, "");
		expect(heard.length).toBe(n);
	});
	it("keeps the autoplay footnote whole and adds a one line form for phones", () => {
		mountConsole();
		const law = document.getElementById("runLaw");
		expect(law?.querySelector(".keno-law-l")?.textContent).toBe(LAW);
		const short = law?.querySelector(".keno-law-s")?.textContent ?? "";
		expect(short).toMatch(/odds/);
		expect(short.length).toBeLessThan(46);
		expect(law?.querySelectorAll(".keno-law-l, .keno-law-s").length).toBe(2);
	});
	it("the built look N card says 1 round for one round", () => {
		const look = readFileSync(
			join(process.cwd(), "public/originals/keno/ui-s17/look-n.js"),
			"utf8",
		);
		// the shipped file is minified: the count's name is mangled, its shape is not
		expect(look).toMatch(/`Start \$\{(\w+)\} Round\$\{\1===1\?"":"s"\}`/);
		expect(look).toMatch(
			/`Runs \$\{(\w+)\} round\$\{\1===1\?"":"s"\}, no loss limit\.`/,
		);
		expect(look).toMatch(
			/`Runs \$\{(\w+)\} round\$\{\1===1\?"":"s"\}\. FIRE turns into STOP\.`/,
		);
		expect(look).not.toMatch(/\$\{\w+\} [Rr]ounds/);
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

/* ---------- no float in the console source ---------- */

/**
 * The console's source with comments and the text of strings and templates removed, keeping the code
 * inside a template's `${...}`. A behaviour test cannot prove that no float touches an amount (a float
 * path and a bigint path agree on every ladder value), so the source is gated instead.
 */
function codeOnly(src: string): string {
	let out = "";
	const openAt: number[] = []; // brace depth at each open template expression
	let depth = 0;
	let inTemplate = false;
	let i = 0;
	while (i < src.length) {
		const c = src[i];
		const d = src[i + 1];
		if (inTemplate) {
			if (c === "\\") i += 2;
			else if (c === "`") {
				inTemplate = false;
				i++;
			} else if (c === "$" && d === "{") {
				openAt.push(depth);
				depth++;
				inTemplate = false;
				out += " ";
				i += 2;
			} else i++;
			continue;
		}
		if (c === "/" && d === "/") {
			while (i < src.length && src[i] !== "\n") i++;
			continue;
		}
		if (c === "/" && d === "*") {
			const end = src.indexOf("*/", i + 2);
			i = end < 0 ? src.length : end + 2;
			continue;
		}
		if (c === '"' || c === "'") {
			i++;
			while (i < src.length && src[i] !== c) i += src[i] === "\\" ? 2 : 1;
			i++;
			out += '""';
			continue;
		}
		if (c === "`") {
			inTemplate = true;
			out += "``";
			i++;
			continue;
		}
		if (c === "{") depth++;
		if (c === "}") {
			depth--;
			if (openAt.length > 0 && openAt[openAt.length - 1] === depth) {
				openAt.pop();
				inTemplate = true;
				i++;
				continue;
			}
		}
		out += c;
		i++;
	}
	return out;
}

/** What the gate forbids outside the one named pixel helper. */
const FLOAT_USE: ReadonlyArray<[string, RegExp]> = [
	["Number(", /\bNumber\s*\(/],
	["parseFloat", /\bparseFloat\b/],
	[".toFixed", /\.toFixed\b/],
	["Math.round", /\bMath\s*\.\s*round\b/],
];
const PIXEL_HELPER =
	/const pixelRound = \(cssPixels\) => Math\.round\(cssPixels\);/;
function floatUse(src: string): string[] {
	const code = codeOnly(src).replace(PIXEL_HELPER, "");
	return FLOAT_USE.filter(([, re]) => re.test(code)).map(([name]) => name);
}

describe("keno-console.js source: no float on the way", () => {
	const src = readFileSync(
		join(process.cwd(), "lib/casino/keno/presentation/keno-console.js"),
		"utf8",
	);
	it("uses no Number(, parseFloat, .toFixed or Math.round, except in the one named pixel helper", () => {
		expect(floatUse(src)).toEqual([]);
		// the helper exists once, takes CSS pixels, and is the only Math.round
		expect(src.match(/Math\.round/g)?.length).toBe(1);
		expect(src).toMatch(PIXEL_HELPER);
		expect(src).toMatch(
			/pixelRound\(plate\.getBoundingClientRect\(\)\.bottom\)/,
		);
	});
	it("the gate itself catches each one (control: it is not vacuous)", () => {
		expect(floatUse(`${src}\nconst x = Number("1");`)).toEqual(["Number("]);
		expect(floatUse(`${src}\nconst x = parseFloat("1.5");`)).toEqual([
			"parseFloat",
		]);
		expect(floatUse(`${src}\nconst x = Number.parseFloat("1.5");`)).toEqual([
			"parseFloat",
		]);
		expect(floatUse(`${src}\nconst x = (1).toFixed(2);`)).toEqual([".toFixed"]);
		expect(floatUse(`${src}\nconst x = Math.round(1.4);`)).toEqual([
			"Math.round",
		]);
		expect(floatUse(`${src}\nconst x = \`\${Number(a)}\`;`)).toEqual([
			"Number(",
		]);
		// a mention in a comment or a string is not use
		expect(
			floatUse(
				`${src}\n// Number( parseFloat .toFixed Math.round\nconst s = "Number( Math.round";\nconst t = \`parseFloat\`;`,
			),
		).toEqual([]);
	});
});

/* ---------- the host round machine is the last guard for a typed bet ---------- */

type RoundApi = {
	setPicks(arr: number[]): boolean;
	clearPicks(): boolean;
	setWager(micro: unknown): boolean;
	get(): { wager: bigint; phase: string };
};
describe("round-host setWager (as built) refuses what is not an open ladder rung", () => {
	let R: { createRound(): RoundApi; WAGER_LADDER: readonly bigint[] };
	const host = window as unknown as { kenoHost?: unknown };
	beforeAll(async () => {
		R = (await import(
			/* @vite-ignore */ pathToFileURL(join(BUILT, "round-host.js")).href
		)) as typeof R;
	});
	afterEach(() => {
		delete host.kenoHost;
	});
	const mount = (open: (micro: bigint) => boolean, picks = true) => {
		host.kenoHost = {
			wagerOpen: (_risk: string, _picks: number, micro: bigint) => open(micro),
			row: () => {},
			diagnostic: () => {},
		};
		const round = R.createRound();
		if (picks) round.setPicks([1, 2, 3]);
		return round;
	};

	it("an off-ladder bigint is rejected, with or without picks, and the wager stays", () => {
		const off = [
			0n,
			1n,
			99_999n,
			100_001n,
			3_000_000n,
			100_000_001n,
			-1_000_000n,
			1n << 62n,
		];
		for (const picks of [true, false]) {
			const round = mount(() => true, picks);
			const before = round.get().wager;
			expect(R.WAGER_LADDER.includes(before)).toBe(true);
			for (const micro of off) {
				expect(R.WAGER_LADDER.includes(micro)).toBe(false);
				expect(round.setWager(micro)).toBe(false);
				expect(round.get().wager).toBe(before);
			}
		}
	});
	it("anything that is not a bigint is rejected, even when its value is a ladder rung", () => {
		const round = mount(() => true);
		const before = round.get().wager;
		const nope: unknown[] = [
			1_000_000,
			2_000_000,
			"2000000",
			2e6,
			null,
			undefined,
			{},
			[2_000_000n],
			true,
		];
		for (const v of nope) {
			expect(round.setWager(v)).toBe(false);
			expect(round.get().wager).toBe(before);
		}
	});
	it("a ladder rung the host's limits close is rejected; an open one is taken (control)", () => {
		const round = mount((micro) => micro <= 2_000_000n);
		expect(round.setWager(5_000_000n)).toBe(false);
		expect(round.setWager(100_000_000n)).toBe(false);
		expect(round.get().wager).toBe(1_000_000n);
		expect(round.setWager(2_000_000n)).toBe(true);
		expect(round.get().wager).toBe(2_000_000n);
	});
	it("every ladder rung is taken when the host leaves it open (the guard is not a blanket refusal)", () => {
		const round = mount(() => true);
		for (const rung of R.WAGER_LADDER) {
			expect(round.setWager(rung)).toBe(true);
			expect(round.get().wager).toBe(rung);
		}
	});
});

/* ---------- a typed bet never moves the wager under an autoplay run ---------- */

describe("a set-wager event in the autoplay gap", () => {
	const ask = (
		extra: Partial<Parameters<Console["wagerRequestOpen"]>[0]> = {},
	) =>
		K.wagerRequestOpen({
			micro: 2n * U,
			busy: false,
			autoplayActive: false,
			phase: "pick",
			...extra,
		});
	it("is open only for a bigint, in the pick phase, with no round showing and no run active", () => {
		expect(ask()).toBe(true);
		// the gap between two autoplay rounds: phase pick, nothing showing, the run still on
		expect(ask({ autoplayActive: true })).toBe(false);
		expect(ask({ busy: true })).toBe(false);
		for (const phase of ["draw", "settled", ""])
			expect(ask({ phase })).toBe(false);
		for (const micro of [2_000_000, "2000000", null, undefined])
			expect(ask({ micro })).toBe(false);
	});
	it("leaves the wager alone while the run is active, and moves it once the run is over (control)", () => {
		// the same listener shape as the one game.js installs
		const game = { wager: U, phase: "pick", busy: false, autoplay: true };
		const onSet = (e: Event) => {
			const micro = (e as CustomEvent).detail?.micro;
			if (
				!K.wagerRequestOpen({
					micro,
					busy: game.busy,
					autoplayActive: game.autoplay,
					phase: game.phase,
				})
			)
				return;
			game.wager = micro;
		};
		window.addEventListener("swoob:set-wager", onSet);
		const send = (micro: unknown) =>
			window.dispatchEvent(
				new CustomEvent("swoob:set-wager", { detail: { micro } }),
			);
		try {
			send(2n * U);
			expect(game.wager).toBe(U);
			game.autoplay = false;
			send(2n * U);
			expect(game.wager).toBe(2n * U);
		} finally {
			window.removeEventListener("swoob:set-wager", onSet);
		}
	});
	it("the built game.js decides every set-wager event with that same call", () => {
		// the shipped file is minified: the imported name is aliased and the game's own names are mangled,
		// the object keys that carry the guard's inputs are not
		const game = readFileSync(join(BUILT, "game.js"), "utf8");
		const alias = /wagerRequestOpen(?: as (\w+))?[,}]/.exec(game);
		expect(alias).not.toBeNull();
		const call = alias?.[1] ?? "wagerRequestOpen";
		const at = game.indexOf('swoob:set-wager"');
		expect(at).toBeGreaterThan(0);
		const listener = game.slice(at, at + 400);
		expect(listener).toMatch(
			new RegExp(
				`\\b${call}\\(\\{micro:\\w+,busy:\\w+,autoplayActive:[\\w.]+,phase:[\\w.()]+\\}\\)`,
			),
		);
		// the old inline guard is gone, so the two cannot drift apart
		expect(listener).not.toMatch(/typeof \w+!=="bigint"\|\|/);
	});
});
