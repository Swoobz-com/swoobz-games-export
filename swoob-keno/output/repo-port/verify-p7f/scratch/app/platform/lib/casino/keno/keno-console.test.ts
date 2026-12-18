// @vitest-environment jsdom
/**
 * The SWOOB KENO console additions, run as BUILT: every test imports the shipped
 * public/originals/keno/js/keno-console.js (and its round-host.js ladder), never the source and
 * never a minified name. Covers the typed bet (bigint parse, landing on an open rung, bad input),
 * the loss limit Off, the typed round count bounds, the speed control during autoplay, and the
 * wheel turning once per fire in Normal, Turbo, Instant and autoplay.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import {
	afterEach,
	beforeAll,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vitest";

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
	createWheelSpin(el: HTMLElement): {
		spin(): number;
		run(): void;
		stop(): void;
		running(): boolean;
		count(): number;
	};
	WHEEL_SPIN_MS: number;
	WHEEL_RUN_TURN_MS: number;
	WHEEL_COAST_MAX_MS: number;
	WHEEL_REST_DEG: number;
	BET_NOTE_MS: number;
	installKenoConsole(opts: {
		doc: Document;
		win: Window;
		host: { wagerOpen(risk: string, picks: number, micro: bigint): boolean };
	}): {
		wheel?: { count(): number; running(): boolean };
		bet?: {
			input: HTMLInputElement;
			note: HTMLElement;
			open(): void;
			commit(): string;
			cancel(): void;
			editing(): boolean;
			typed(): bigint | null;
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
	it("a malformed value is never a limit: lossLimitMicro gives undefined (game.js refuses it, the console turns it into Off)", () => {
		for (const unset of ["", "0", "-5", "1.5", "abc", undefined, null, 5])
			expect(K.lossLimitMicro(unset, U), String(unset)).toBeUndefined();
		expect(K.lossLimitMicro("5", 0n)).toBeUndefined();
		expect(K.lossLimitMicro("5", 5)).toBeUndefined();
	});
	it("the built card starts with Off chosen and has no unset choice (owner ruling, 2026-11-10)", () => {
		// the shipped document lives in keno-document.ts (written by the build)
		const shipped = readFileSync(
			join(process.cwd(), "components/casino/keno/keno-document.ts"),
			"utf8",
		);
		const html = /<select id="autoLoss"[\s\S]*?<\/select>/.exec(shipped)?.[0];
		expect(html).toBeDefined();
		const doc = new DOMParser().parseFromString(html ?? "", "text/html");
		const sel = doc.getElementById("autoLoss") as HTMLSelectElement | null;
		expect(sel).not.toBeNull();
		expect(sel?.value).toBe("off");
		expect([...(sel?.options ?? [])].map((o) => o.value)).toEqual([
			"off",
			"1",
			"5",
			"10",
			"25",
		]);
		// so a run starts from rounds alone, with no limit
		expect(K.lossLimitMicro(sel?.value, U)).toBeNull();
	});
	it("a loss select left with no valid choice falls back to Off when the console installs, and says so to the game", () => {
		document.documentElement.innerHTML = `<head></head><body><select id="autoLoss"><option value="off">OFF</option><option value="5">5 BETS</option></select></body>`;
		const sel = document.getElementById("autoLoss") as HTMLSelectElement;
		sel.selectedIndex = -1;
		expect(sel.value).toBe("");
		const heard: string[] = [];
		sel.addEventListener("change", () => heard.push(sel.value));
		K.installKenoConsole({
			doc: document,
			win: window,
			host: { wagerOpen: () => true },
		});
		expect(sel.value).toBe("off");
		expect(heard).toEqual(["off"]);
		// a numeric choice is kept as it is
		sel.value = "5";
		K.installKenoConsole({
			doc: document,
			win: window,
			host: { wagerOpen: () => true },
		});
		expect(sel.value).toBe("5");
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
	it("whole numbers from 1 to 100; more is held at 100 (owner ruling, 2026-11-11)", () => {
		expect(K.AUTO_ROUNDS_MIN).toBe(1);
		expect(K.AUTO_ROUNDS_MAX).toBe(100);
		expect(K.parseRounds("1")).toBe(1);
		expect(K.parseRounds(" 7 ")).toBe(7);
		expect(K.parseRounds("100")).toBe(100);
		expect(K.parseRounds("101")).toBe(100);
		expect(K.parseRounds("500")).toBe(100);
		expect(K.parseRounds("999999")).toBe(100);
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

describe("Instant runs rounds one after another (owner ruling, 2026-11-10)", () => {
	const shipped = (file: string) =>
		readFileSync(join(process.cwd(), "public/originals/keno", file), "utf8")
			.replace(/\/\*[\s\S]*?\*\//g, "")
			.replace(/\s+/g, " ");
	/** Every [selector, value] in `css` that sets `prop`. */
	const setters = (css: string, prop: string) =>
		[...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, sel, body]) =>
			[
				...(body ?? "").matchAll(new RegExp(`${prop}\\s*:\\s*([^;]+)`, "g")),
			].map((m) => [(sel ?? "").trim(), cssMs((m[1] ?? "").trim())]),
		);
	/** A CSS time as whole milliseconds ("1.8s", ".5s", "500ms"); the build's minifier writes seconds. */
	const cssMs = (v: string) => {
		const m = /^(\d*\.?\d+)(ms|s)$/.exec(v);
		if (!m) return `unparsed ${v}`;
		return `${Math.round(parseFloat(m[1] ?? "") * (m[2] === "s" ? 1000 : 1))}ms`;
	};
	/** Every shipped stylesheet, so a rule anywhere that changes Normal or Turbo shows up. */
	const FILES = readdirSync(join(process.cwd(), "public/originals/keno"), {
		recursive: true,
		encoding: "utf8",
	})
		.map((f) => f.replace(/\\/g, "/"))
		.filter((f) => f.endsWith(".css"));
	it("only html.instant changes the round floor and the autoplay gap: 500ms and 150ms, one line each", () => {
		const console_ = shipped("ui-s17/keno-console.css");
		expect(setters(console_, "--round-floor-ms")).toEqual([
			["html.instant", "500ms"],
		]);
		expect(setters(console_, "--autoplay-gap-ms")).toEqual([
			["html.instant", "150ms"],
		]);
	});
	it("Normal and Turbo keep the frozen values: no other shipped rule sets them", () => {
		expect(FILES).toContain("framework/arcade.b1.css");
		const all = FILES.flatMap((f) => {
			const css = shipped(f);
			return ["--round-floor-ms", "--autoplay-gap-ms"].flatMap((p) =>
				setters(css, p).map(([sel, v]) => `${f} ${sel} ${p} ${v}`),
			);
		});
		expect(all.sort()).toEqual(
			[
				"framework/arcade.b1.css :root --autoplay-gap-ms 450ms",
				"framework/arcade.b1.css :root --round-floor-ms 1800ms",
				"ui-s17/keno-console.css html.instant --autoplay-gap-ms 150ms",
				"ui-s17/keno-console.css html.instant --round-floor-ms 500ms",
			].sort(),
		);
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
			"SpeedNormalnext: Turbo",
			"false",
		]);
		pace.cycle(true);
		K.paceFace(button, root);
		expect([button.textContent, button.getAttribute("aria-pressed")]).toEqual([
			"SpeedTurbonext: Instant",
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
		expect(button.querySelector(".keno-next")?.textContent).toBe(
			"next: Normal",
		);
	});
	it("Instant is named on the face before it is reached: every speed shows what the next tap gives", () => {
		const root = document.createElement("html");
		const button = document.createElement("button");
		const pace = K.createPace(root);
		const seen: string[] = [];
		for (let i = 0; i < 3; i++) {
			K.paceFace(button, root);
			seen.push(
				`${button.querySelector("b")?.textContent} > ${button.querySelector(".keno-next")?.textContent}`,
			);
			// one control: the face is rebuilt in place, never a second button
			expect(button.querySelectorAll(".keno-pace").length).toBe(1);
			pace.cycle(false);
		}
		expect(seen).toEqual([
			"Normal > next: Turbo",
			"Turbo > next: Instant",
			"Instant > next: Normal",
		]);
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
		<button id="auto"></button><button id="play"></button>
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

describe("typed bet: the BET value turns into a field in the bar", () => {
	beforeEach(() => {
		document.documentElement.innerHTML = "";
	});
	afterEach(() => {
		vi.useRealTimers();
	});
	const mounted = (opts: { open?: (micro: bigint) => boolean } = {}) => {
		const m = mountConsole(opts);
		const bet = m.handles.bet;
		if (!bet) throw new Error("no inline bet");
		const val = document.querySelector("#v2Bet .v2-bet-val") as HTMLElement;
		const key = (k: string) =>
			bet.input.dispatchEvent(
				new KeyboardEvent("keydown", { key: k, bubbles: true }),
			);
		const note = () => (bet.note.hidden ? "" : bet.note.textContent);
		return { ...m, bet, val, key, note };
	};
	it("a tap on the value opens a decimal field in place, in the bar, with the current bet; there is no sheet", () => {
		const { bet, val, note } = mounted();
		expect(bet.editing()).toBe(false);
		val.click();
		expect(bet.editing()).toBe(true);
		expect(bet.input.parentElement).toBe(val);
		expect(bet.input.inputMode).toBe("decimal");
		expect(bet.input.value).toBe("1.00");
		expect(document.activeElement).toBe(bet.input);
		expect(val.hasAttribute("data-edit")).toBe(true);
		// the range, one short line on the bar
		expect(note()).toBe("0.10 to 100.00");
		expect(bet.note.parentElement?.id).toBe("v2Bet");
		expect(document.querySelector('[role="dialog"]')).toBeNull();
		expect(document.getElementById("kenoBetCfg")).toBeNull();
		expect(
			[...document.querySelectorAll("button")].map((b) => b.textContent),
		).not.toContain("Set bet");
	});
	it("the field is 16 px or more in the built styles, so a phone does not zoom", () => {
		const css = readFileSync(
			join(process.cwd(), "public/originals/keno/ui-s17/keno-console.css"),
			"utf8",
		);
		const rule = /#v2Bet \.keno-betin\{([^}]*)\}/.exec(
			css.replace(/\s+/g, " ").replace(/ ?([{};:,]) ?/g, "$1"),
		)?.[1];
		expect(rule).toBeDefined();
		const px = Number(/font:\d+ (\d+(?:\.\d+)?)px/.exec(rule ?? "")?.[1]);
		expect(px).toBeGreaterThanOrEqual(16);
	});
	it("Enter sets the typed rung as a bigint and closes the field", () => {
		const { bet, val, key, asked, game, note } = mounted();
		val.click();
		bet.input.value = "25";
		key("Enter");
		expect(asked).toEqual([25n * U]);
		expect(typeof asked[0]).toBe("bigint");
		expect(game.wager).toBe(25n * U);
		expect(bet.editing()).toBe(false);
		expect(note()).toBe("");
	});
	it("leaving the field sets it too", () => {
		const { bet, val, asked, game } = mounted();
		val.click();
		bet.input.value = "2";
		bet.input.blur();
		expect(asked).toEqual([2n * U]);
		expect(game.wager).toBe(2n * U);
		expect(bet.editing()).toBe(false);
	});
	it("a tap on - or + sets the typed amount first, so the step starts from it", () => {
		for (const id of ["v2Dec", "v2Inc"]) {
			const { bet, val, asked } = mounted();
			val.click();
			bet.input.value = "5";
			document.getElementById(id)?.dispatchEvent(new Event("pointerdown"));
			expect(asked).toEqual([5n * U]);
			expect(bet.editing()).toBe(false);
		}
	});
	it("Escape keeps the last bet and asks nothing", () => {
		const { bet, val, key, asked, game, note } = mounted();
		val.click();
		bet.input.value = "50";
		key("Escape");
		expect(asked).toEqual([]);
		expect(game.wager).toBe(U);
		expect(bet.editing()).toBe(false);
		expect(note()).toBe("");
		// Escape does not reach the page (it would close a drawer behind the bar)
		const heard: string[] = [];
		document.addEventListener("keydown", (e) => heard.push(e.key));
		val.click();
		key("Escape");
		expect(heard).toEqual([]);
	});
	it("between rungs it sets the rung below and says so in one line that clears by itself", () => {
		vi.useFakeTimers();
		expect(K.BET_NOTE_MS).toBe(2400);
		const { bet, val, asked, note } = mounted();
		val.click();
		bet.input.value = "7";
		expect(bet.commit()).toBe("down");
		expect(asked).toEqual([5n * U]);
		expect(note()).toBe("Rounded down to 5.00");
		vi.advanceTimersByTime(K.BET_NOTE_MS - 1);
		expect(note()).toBe("Rounded down to 5.00");
		vi.advanceTimersByTime(1);
		expect(note()).toBe("");
	});
	it("float-edge amounts reach the rung exactly as typed: the micro amount of 1.005, 8.2, 0.07, 0.29, 2.675, 99.995 and 1234567.123456 is pinned", () => {
		// 1.005 * 1e6 and 8.2 * 1e6 are not whole numbers as floats; a float parse throws on them or loses the last micro
		const cases: [string, bigint, bigint, string][] = [
			["1.005", 1_005_000n, U, "down"],
			["8.2", 8_200_000n, 5n * U, "down"],
			["0.07", 70_000n, 100_000n, "min"],
			["0.29", 290_000n, 250_000n, "down"],
			["2.675", 2_675_000n, 2n * U, "down"],
			["99.995", 99_995_000n, 50n * U, "down"],
			["1234567.123456", 1_234_567_123_456n, 100n * U, "max"],
			["1,005", 1_005_000n, U, "down"],
			["2.000001", 2_000_001n, 2n * U, "down"],
		];
		for (const [typed, micro, stake, how] of cases) {
			const { bet, val, asked } = mounted();
			val.click();
			bet.input.value = typed;
			expect(bet.commit(), typed).toBe(how);
			expect(bet.typed(), typed).toBe(micro);
			expect(typeof bet.typed()).toBe("bigint");
			expect(asked, typed).toEqual(stake === U ? [] : [stake]);
		}
	});
	it("under the lowest bet it sets the lowest, and says so", () => {
		const { bet, val, asked, note } = mounted();
		val.click();
		bet.input.value = "0.01";
		expect(bet.commit()).toBe("min");
		expect(asked).toEqual([100_000n]);
		expect(note()).toBe("Lowest bet is 0.10");
	});
	it("bad input changes nothing, shows the last bet again and says what to type", () => {
		const { bet, val, asked, game, note } = mounted();
		for (const bad of ["abc", "", "-2", "1e2"]) {
			val.click();
			bet.input.value = bad;
			expect(bet.commit()).toBe("invalid");
			expect(bet.editing()).toBe(false);
			expect(note()).toBe("Type an amount like 2.50");
		}
		expect(asked).toEqual([]);
		expect(game.wager).toBe(U);
		expect(document.getElementById("v2BetV")?.textContent).toBe("1.00");
	});
	it("clamps to the host's open rungs: a table capped at 10 sets 10, never more, and the range says so", () => {
		const { bet, val, asked, note } = mounted({
			open: (micro) => micro <= 10n * U,
		});
		val.click();
		expect(note()).toBe("0.10 to 10.00");
		bet.input.value = "100";
		expect(bet.commit()).toBe("max");
		expect(asked).toEqual([10n * U]);
		expect(note()).toBe("Highest here is 10.00");
	});
	it("a closed card (no open rung) keeps the bet", () => {
		const { bet, val, asked, note } = mounted({ open: () => false });
		val.click();
		expect(note()).toBe("No bet open right now");
		bet.input.value = "2";
		expect(bet.commit()).toBe("none");
		expect(asked).toEqual([]);
		expect(note()).toBe("No bet open right now");
	});
	it("locked steppers (a round or autoplay) close the field, keep the bet, and the value does not open", () => {
		const { bet, val, asked, game, state } = mounted();
		val.click();
		bet.input.value = "5";
		game.canStep = false;
		state();
		expect(bet.editing()).toBe(false);
		expect(asked).toEqual([]);
		expect(game.wager).toBe(U);
		val.click();
		expect(bet.editing()).toBe(false);
		val.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
		expect(bet.editing()).toBe(false);
		expect(val.getAttribute("aria-disabled")).toBe("true");
	});
	it("FIRE with the field open plays at the bet in force: the field closes, nothing is asked, and one line says the bet was kept", () => {
		vi.useFakeTimers();
		const { bet, val, asked, note } = mounted();
		val.click();
		bet.input.value = "5";
		window.dispatchEvent(
			new CustomEvent("swoob:ui", { detail: { type: "round-start" } }),
		);
		expect(bet.editing()).toBe(false);
		expect(asked).toEqual([]);
		expect(note()).toBe("Bet kept at 1.00");
		vi.advanceTimersByTime(K.BET_NOTE_MS);
		expect(note()).toBe("");
		// a round starting with the field closed says nothing
		window.dispatchEvent(
			new CustomEvent("swoob:ui", { detail: { type: "round-start" } }),
		);
		expect(note()).toBe("");
	});
	it("in the game's real order (a state with canStep false, then round-start) the line still says the bet was kept, for BET_NOTE_MS", () => {
		vi.useFakeTimers();
		const { bet, val, asked, game, state, note } = mounted();
		val.click();
		bet.input.value = "5";
		// game.js locks the steppers first (busy, canStep false), then sends round-start
		game.canStep = false;
		state();
		expect(bet.editing()).toBe(false);
		window.dispatchEvent(
			new CustomEvent("swoob:ui", { detail: { type: "round-start" } }),
		);
		expect(asked).toEqual([]);
		expect(game.wager).toBe(U);
		expect(note()).toBe("Bet kept at 1.00");
		// further locked states during the round leave the line alone
		state();
		vi.advanceTimersByTime(K.BET_NOTE_MS - 1);
		expect(note()).toBe("Bet kept at 1.00");
		vi.advanceTimersByTime(1);
		expect(note()).toBe("");
		// the next round, started with the field closed, says nothing
		game.canStep = true;
		state();
		game.canStep = false;
		state();
		window.dispatchEvent(
			new CustomEvent("swoob:ui", { detail: { type: "round-start" } }),
		);
		expect(note()).toBe("");
		// a lock that closes the field and lifts again with no round in between leaves nothing behind
		game.canStep = true;
		state();
		val.click();
		game.canStep = false;
		state();
		game.canStep = true;
		state();
		window.dispatchEvent(
			new CustomEvent("swoob:ui", { detail: { type: "round-start" } }),
		);
		expect(note()).toBe("");
	});
	describe("a refused bet", () => {
		const root = document.documentElement;
		afterEach(() => {
			delete root.dataset.roundState;
		});
		it("while a round is in progress or a run is active (heard or not yet heard) keeps the bet and says when it can change", () => {
			for (const now of ["drawing", "busy", "auto"]) {
				const { bet, val, game, note } = mounted();
				val.click();
				if (now === "drawing") root.dataset.roundState = now;
				else
					window.dispatchEvent(
						new CustomEvent("swoob:ui", {
							detail: {
								type: "state",
								picks: game.picks,
								risk: game.risk,
								wager: String(game.wager),
								canStep: true,
								[now]: true,
							},
						}),
					);
				game.canStep = false; // the game refuses; the console has not been told why
				bet.input.value = "5";
				expect(bet.commit(), now).toBe("refused");
				expect(note(), now).toBe("Change it between rounds");
				expect(game.wager).toBe(U);
				delete root.dataset.roundState;
			}
		});
		it("between rounds (the host's own limits) keeps the bet with a neutral line", () => {
			delete root.dataset.roundState;
			const { bet, val, game, note } = mounted();
			val.click();
			game.canStep = false; // refused for a reason of the host's, with no round showing and no run
			bet.input.value = "5";
			expect(bet.commit()).toBe("refused");
			expect(note()).toBe("That bet is not open right now");
			expect(game.wager).toBe(U);
			// "idle", and "settled" after a finished round with nothing running (the page keeps that mark): no round is in progress
			for (const mark of ["idle", "settled"]) {
				root.dataset.roundState = mark;
				val.click();
				bet.input.value = "5";
				expect(bet.commit(), mark).toBe("refused");
				expect(note(), mark).toBe("That bet is not open right now");
			}
		});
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
		type(r.input, "37");
		expect([sel.value, Number(sel.value), changes]).toEqual(["37", 37, 1]);
		type(r.input, "25");
		expect(sel.value).toBe("25");
		expect([...sel.options].filter((o) => o.dataset.custom).length).toBe(0);
	});
	it("holds 1 to 100: 101 and 999 become 100, 0 and letters set nothing", () => {
		const { handles } = mountConsole();
		const r = handles.rounds;
		if (!r) throw new Error("no rounds field");
		const sel = document.getElementById("autoRounds") as HTMLSelectElement;
		for (const typed of ["101", "999"]) {
			type(r.input, typed);
			expect([r.input.value, sel.value]).toEqual(["100", "100"]);
			expect(document.getElementById("kenoRoundsNote")?.textContent).toBe(
				"100 rounds is the most.",
			);
		}
		// the clamp lands on the 100 preset itself: no extra custom option
		expect([...sel.options].filter((o) => o.dataset.custom).length).toBe(0);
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
	it("the unit next to the field says round for one round, rounds otherwise, as it is typed; screen readers hear it with the field", () => {
		const { handles } = mountConsole();
		const r = handles.rounds;
		if (!r) throw new Error("no rounds field");
		const unit = document.getElementById("kenoRoundsUnit") as HTMLElement;
		expect(unit.textContent).toBe("rounds");
		expect(r.input.getAttribute("aria-describedby")?.split(" ")).toContain(
			"kenoRoundsUnit",
		);
		const seen: string[] = [];
		for (const v of ["1", "12", "", "01", "0", "2", "1"]) {
			type(r.input, v);
			seen.push(`${r.input.value}:${unit.textContent}`);
		}
		expect(seen).toEqual([
			"1:round",
			"12:rounds",
			":rounds",
			"1:round",
			":rounds",
			"2:rounds",
			"1:round",
		]);
		// a preset clears the typed count, and the unit goes back to rounds
		const sel = document.getElementById("autoRounds") as HTMLSelectElement;
		sel.value = "10";
		sel.dispatchEvent(new Event("change", { bubbles: true }));
		expect([r.input.value, unit.textContent]).toEqual(["", "rounds"]);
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
	it("takes six digits, so 1000 and 5000 reach the clamp and its note instead of being cut short", () => {
		const { handles } = mountConsole();
		const r = handles.rounds;
		if (!r) throw new Error("no rounds field");
		const sel = document.getElementById("autoRounds") as HTMLSelectElement;
		const note = document.getElementById("kenoRoundsNote");
		expect([r.input.maxLength, K.AUTO_ROUNDS_DIGITS]).toEqual([6, 6]);
		for (const typed of ["500", "1000", "5000", "123456", "999999"]) {
			type(r.input, typed);
			expect([r.input.value, sel.value, note?.textContent]).toEqual([
				"100",
				"100",
				"100 rounds is the most.",
			]);
		}
		// 100 itself, or a zero in front of it, is not a clamp and says nothing
		type(r.input, "0100");
		expect([r.input.value, sel.value, note?.textContent]).toEqual([
			"100",
			"100",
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
			/`Runs \$\{(\w+)\} round\$\{\1===1\?"":"s"\}, no loss limit\. Tap STOP to end it\.`/,
		);
		expect(look).toMatch(
			/`Runs \$\{(\w+)\} round\$\{\1===1\?"":"s"\}\. FIRE turns into STOP\.`/,
		);
		expect(look).not.toMatch(/\$\{\w+\} [Rr]ounds/);
	});
	it("the built screen-reader strings say 1 round for one round, and the run summary still reads its status line", () => {
		const read = (f: string) =>
			readFileSync(join(process.cwd(), "public/originals/keno", f), "utf8");
		const v2 = read("ui-v2/v2.js");
		const game = read("js/game.js");
		// FIRE's accessible name while autoplay is armed
		expect(v2).toMatch(/`auto · \$\{([\w.]+)\} round\$\{\1===1\?"":"s"\}`/);
		// the play label and the status line the live region reads
		expect(game).toMatch(
			/`AUTO<small>\$\{(\w+)\} round\$\{\1===1\?"":"s"\}<\/small>`/,
		);
		expect(game).toMatch(
			/ · \$\{([\w.]+)\} round\$\{\1===1\?"":"s"\} · wagered /,
		);
		for (const src of [v2, game])
			expect(src).not.toMatch(/\$\{[\w.[\]]+\} rounds/);
		// v2.js turns the status line into the "Auto finished" line: its pattern must read both forms
		const lit = /\/\^AUTO .*? · returned \(\[\\d\.\]\+\)\/i/.exec(v2)?.[0];
		expect(lit).toBeDefined();
		const re = new Function(`return ${lit};`)() as RegExp;
		const one = re.exec(
			"AUTO DONE · 1 round · wagered 1.00 · returned 0.00 · net -1.00",
		);
		const many = re.exec(
			"AUTO DONE · 25 rounds · wagered 25.00 · returned 20.00 · net -5.00",
		);
		expect(one?.[2]).toBe("1");
		expect(many?.[2]).toBe("25");
		expect(v2).toMatch(
			/Auto finished: \$\{(\w+)\[2\]\} round\$\{\1\[2\]==="1"\?"":"s"\}, /,
		);
	});
	it("the built autoplay status names the chosen speed, so Instant never reads as turbo", () => {
		const game = readFileSync(join(BUILT, "game.js"), "utf8");
		expect(game).not.toMatch(/"turbo · presentation only"/);
		expect(game).toMatch(
			/(\w+)=document\.documentElement\.dataset\.kenoPaceNext\|\|"normal";\w+\(\w+,\1!=="normal"\?`\$\{\1\} · presentation only`:""\)/,
		);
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

describe("the wheel keeps turning through an autoplay run (owner ruling, 2026-11-10)", () => {
	type Seg = {
		from: number;
		to: number;
		opts: KeyframeAnimationOptions;
		progress: number | null;
		playState: string;
		cancelled: boolean;
	};
	/** A stand-in for the Web Animations API on the wheel: records each animation; a test sets its progress and state. */
	const fakeWaapi = (el: HTMLElement) => {
		const segs: Seg[] = [];
		const w = window as unknown as { KeyframeEffect?: unknown };
		const had = "KeyframeEffect" in w;
		const before = w.KeyframeEffect;
		w.KeyframeEffect = class {
			get pseudoElement() {
				return null;
			}
		};
		(el as unknown as { animate: unknown }).animate = (
			kf: { rotate: string }[],
			opts: KeyframeAnimationOptions,
		) => {
			const seg: Seg = {
				from: Number.parseFloat(kf[0]?.rotate ?? ""),
				to: Number.parseFloat(kf[1]?.rotate ?? ""),
				opts,
				progress: (opts.delay ?? 0) > 0 ? null : 0,
				playState: "running",
				cancelled: false,
			};
			segs.push(seg);
			return {
				get playState() {
					return seg.playState;
				},
				effect: { getComputedTiming: () => ({ progress: seg.progress }) },
				cancel() {
					seg.cancelled = true;
					seg.playState = "idle";
					seg.progress = null;
				},
			};
		};
		const restore = () => {
			if (had) w.KeyframeEffect = before;
			else delete w.KeyframeEffect;
		};
		const live = () => segs.filter((s) => !s.cancelled);
		/** The i-th animation of `list` (all of them by default); a missing one fails the test. */
		const at = (i: number, list: Seg[] = segs): Seg => {
			const s = list[i];
			if (!s) throw new Error(`no animation ${i}`);
			return s;
		};
		return { segs, live, at, restore };
	};
	const root = document.documentElement;
	afterEach(() => {
		delete root.dataset.rm;
	});
	it("a single fire is one turn from rest to the next rest; a fire during a turn carries on from the wheel's angle, never back to zero", () => {
		const el = document.createElement("button");
		const fx = fakeWaapi(el);
		try {
			const wheel = K.createWheelSpin(el);
			wheel.spin();
			expect(fx.live().map((s) => [s.from, s.to, s.opts.duration])).toEqual([
				[0, 360, K.WHEEL_SPIN_MS],
			]);
			expect(fx.at(0).opts.pseudoElement).toBe("::after");
			expect(el.dataset.spin).toBeUndefined(); // the CSS fallback turn stays off
			// half way through the turn (eased progress 0.5 = 180 degrees) a second fire
			fx.at(0).progress = 0.5;
			wheel.spin();
			const second = fx.at(0, fx.live());
			expect(fx.at(0).cancelled).toBe(true);
			// on to the next whole turn at least one turn on (720), at the start speed of a fresh fire: 540 degrees in 1.5 x 640 ms
			expect([second.from, second.to, second.opts.duration]).toEqual([
				180,
				720,
				(K.WHEEL_SPIN_MS * 540) / 360,
			]);
			// it starts at speed (a curve with a steep start), not from a standstill
			expect(second.opts.easing).not.toBe(fx.at(0).opts.easing);
			// at rest after it, at a whole turn: the next fire is one turn from 0, like the first
			second.progress = 1;
			second.playState = "finished";
			wheel.spin();
			const third = fx.at(0, fx.live());
			expect([third.from, third.to, third.opts.duration]).toEqual([
				0,
				360,
				K.WHEEL_SPIN_MS,
			]);
			expect(third.opts.easing).toBe(fx.at(0).opts.easing);
			expect(wheel.count()).toBe(3);
		} finally {
			fx.restore();
		}
	});
	it("a run turns at one steady pace with no standstill between rounds, and eases out to rest on a handle when it ends", () => {
		const el = document.createElement("button");
		const fx = fakeWaapi(el);
		try {
			const wheel = K.createWheelSpin(el);
			wheel.run();
			const up = fx.at(0, fx.live());
			const loop = fx.at(1, fx.live());
			// a quarter turn to reach the pace, then an endless linear turn that starts the moment the speed-up ends
			expect([up.from, up.to, up.opts.iterations ?? 1]).toEqual([0, 90, 1]);
			expect([loop.from, loop.to]).toEqual([90, 450]);
			expect(loop.opts).toMatchObject({
				duration: K.WHEEL_RUN_TURN_MS,
				easing: "linear",
				iterations: Number.POSITIVE_INFINITY,
				delay: up.opts.duration,
			});
			// rounds inside the run only count: no new animation, nothing restarts
			for (let i = 0; i < 5; i++) wheel.spin();
			expect(fx.segs.length).toBe(2);
			expect(wheel.count()).toBe(5);
			// the run ends with the loop at 0.25 of a turn: 90 + 90 = 180 degrees; it coasts to the next whole turn at least half a turn on
			up.progress = 1;
			up.playState = "finished";
			loop.progress = 0.25;
			wheel.stop();
			const coast = fx.at(0, fx.live());
			// 180 degrees at the run's pace with a start slope of 1.5: 180 x 1.5 x 900 / 360 = 675 ms
			expect([coast.from, coast.to, coast.opts.duration]).toEqual([
				180, 360, 675,
			]);
			expect(coast.to % 360).toBe(0);
			expect(coast.opts.easing).toBe(
				"cubic-bezier(0.333333, 0.5, 0.666667, 1)",
			);
			expect(coast.opts.fill).toBe("forwards");
			expect(wheel.running()).toBe(false);
			// a second stop does nothing
			wheel.stop();
			expect(fx.segs.length).toBe(3);
		} finally {
			fx.restore();
		}
	});
	it("STOP during the speed-up lets the speed-up finish and coasts from its end, and every motion that ends on a whole turn is dropped at its end", () => {
		/** The fake wheel, with every animation object kept so a test can fire its finish. */
		const wheelWith = () => {
			const el = document.createElement("button");
			const fx = fakeWaapi(el);
			const anims: { onfinish?: (() => void) | null }[] = [];
			const host = el as unknown as { animate: (...a: unknown[]) => unknown };
			const real = host.animate;
			host.animate = (...a: unknown[]) => {
				const anim = real(...a) as { onfinish?: (() => void) | null };
				anims.push(anim);
				return anim;
			};
			return { fx, anims, wheel: K.createWheelSpin(el) };
		};
		const a = wheelWith();
		try {
			a.wheel.run();
			const up = a.fx.at(0, a.fx.live());
			const loop = a.fx.at(1, a.fx.live());
			up.progress = 0.4; // still speeding up
			a.wheel.stop();
			// the speed-up stays as it is; the loop gives way to a coast that starts where the speed-up ends, at the run's pace
			expect(up.cancelled).toBe(false);
			expect(loop.cancelled).toBe(true);
			const coast = a.fx.at(1, a.fx.live());
			expect([coast.from, coast.to, coast.opts.delay]).toEqual([
				90,
				360,
				up.opts.duration,
			]);
			expect(coast.opts.duration).toBe((270 * 1.5 * 900) / 360);
			// the coast's end drops every animation: the wheel has no rotate left, exactly the untouched wheel
			a.anims.at(-1)?.onfinish?.();
			expect(a.fx.live()).toEqual([]);
		} finally {
			a.fx.restore();
		}
		// a single fire from rest ends on 360 and is dropped then too
		const b = wheelWith();
		try {
			b.wheel.spin();
			expect(b.fx.live().length).toBe(1);
			b.anims[0]?.onfinish?.();
			expect(b.fx.live()).toEqual([]);
		} finally {
			b.fx.restore();
		}
	});
	it("reduced motion (the OS setting or CALM) gets no turn and no run; the fires are still counted", () => {
		const el = document.createElement("button");
		const fx = fakeWaapi(el);
		const mm = window.matchMedia;
		try {
			root.dataset.rm = "1";
			const wheel = K.createWheelSpin(el);
			wheel.spin();
			wheel.run();
			wheel.spin();
			wheel.stop();
			expect(fx.segs).toEqual([]);
			expect(wheel.count()).toBe(2);
			delete root.dataset.rm;
			window.matchMedia = ((q: string) => ({
				matches: q === "(prefers-reduced-motion: reduce)",
			})) as unknown as typeof window.matchMedia;
			wheel.run();
			wheel.spin();
			expect(fx.segs).toEqual([]);
		} finally {
			window.matchMedia = mm;
			fx.restore();
		}
	});
	it("the console starts the run on the state that says autoplay is on, eases out on STOP or the run's end, and a press that starts a run does not stop it", () => {
		document.documentElement.innerHTML = "";
		const { handles } = mountConsole();
		const wheelEl = document.getElementById("v2Fire") as HTMLElement;
		const state = (auto: boolean) =>
			window.dispatchEvent(
				new CustomEvent("swoob:ui", { detail: { type: "state", auto } }),
			);
		const startRound = () =>
			window.dispatchEvent(
				new CustomEvent("swoob:ui", { detail: { type: "round-start" } }),
			);
		const playBtn = document.getElementById("play") as HTMLButtonElement;
		// a press on #play that starts a run: the run starts during the press, the click after it is not a STOP
		playBtn.addEventListener("pointerdown", () => {
			state(true);
			startRound();
		});
		playBtn.dispatchEvent(new Event("pointerdown", { bubbles: true }));
		playBtn.dispatchEvent(
			new MouseEvent("click", { bubbles: true, detail: 1 }),
		);
		expect(handles.wheel?.running()).toBe(true);
		expect(wheelEl.dataset.spin).toBe("run"); // jsdom has no Web Animations: the CSS fallback
		// more rounds in the run: still running
		startRound();
		state(true);
		expect(handles.wheel?.running()).toBe(true);
		// STOP: FIRE clicks #play (a click with no press before it)
		playBtn.click();
		expect(handles.wheel?.running()).toBe(false);
		expect(wheelEl.dataset.spin).toBeUndefined();
		// the rest of the run's last round says auto: true again: no restart
		state(true);
		expect(handles.wheel?.running()).toBe(false);
		// the run ends
		state(false);
		expect(handles.wheel?.running()).toBe(false);
		// a new run, ended by the game (round count, loss limit): the state turns auto off and the wheel stops
		state(true);
		expect(handles.wheel?.running()).toBe(true);
		state(false);
		expect(handles.wheel?.running()).toBe(false);
		// a single fire after the run: one turn
		const spins = Number(wheelEl.dataset.spins);
		startRound();
		expect(Number(wheelEl.dataset.spins)).toBe(spins + 1);
		expect(handles.wheel?.running()).toBe(false);
	});
	it("the run's pace and the coast bound are module constants; the wheel rests only at a whole turn, which looks exactly like the untouched wheel", () => {
		expect([
			K.WHEEL_RUN_TURN_MS,
			K.WHEEL_COAST_MAX_MS,
			K.WHEEL_REST_DEG,
		]).toEqual([900, 2025, 360]);
		// a coast from any angle of a run ends on a whole turn, at least half a turn on, and leaves at the run's pace
		const el = document.createElement("button");
		const fx = fakeWaapi(el);
		try {
			const wheel = K.createWheelSpin(el);
			for (const p of [0, 0.1, 0.33, 0.5, 0.77, 0.99]) {
				wheel.run();
				const loop = fx.at(1, fx.live());
				fx.at(0, fx.live()).progress = 1;
				fx.at(0, fx.live()).playState = "finished";
				loop.progress = p;
				wheel.stop();
				const coast = fx.at(0, fx.live());
				const deg = coast.to - coast.from;
				const ms = Number(coast.opts.duration);
				expect(coast.to % 360, String(p)).toBe(0);
				expect(deg).toBeGreaterThanOrEqual(180);
				expect(deg).toBeLessThan(540);
				expect(ms).toBeLessThan(K.WHEEL_COAST_MAX_MS);
				// the curve's start slope (1.5) x distance / duration is the run's pace
				expect((1.5 * deg) / ms).toBeCloseTo(360 / K.WHEEL_RUN_TURN_MS, 9);
				coast.progress = 1;
				coast.playState = "finished";
			}
		} finally {
			fx.restore();
		}
	});
	it("reduced motion switched on during a run (CALM or the OS setting) stops the turning at once, and the run's end adds no coast", async () => {
		const mm = window.matchMedia;
		let reduce = false;
		const heard: (() => void)[] = [];
		window.matchMedia = ((q: string) => ({
			matches: q === "(prefers-reduced-motion: reduce)" && reduce,
			addEventListener: (_t: string, fn: () => void) => heard.push(fn),
		})) as unknown as typeof window.matchMedia;
		try {
			for (const how of ["calm", "os"]) {
				reduce = false;
				delete root.dataset.rm;
				const el = document.createElement("button");
				const fx = fakeWaapi(el);
				try {
					const wheel = K.createWheelSpin(el);
					wheel.run();
					expect(fx.live().length, how).toBe(2);
					if (how === "calm") {
						root.dataset.rm = "1";
						await new Promise((r) => setTimeout(r, 0)); // the attribute observer runs after the change
					} else {
						reduce = true;
						for (const fn of heard) fn();
					}
					expect(fx.live(), how).toEqual([]);
					wheel.spin();
					wheel.stop();
					expect(fx.live(), how).toEqual([]);
					expect(wheel.running()).toBe(false);
				} finally {
					fx.restore();
				}
			}
		} finally {
			window.matchMedia = mm;
		}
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

/** What the gate forbids in keno-console.js. */
const FLOAT_USE: ReadonlyArray<[string, RegExp]> = [
	["Number(", /\bNumber\s*\(/],
	["parseFloat", /\bparseFloat\b/],
	[".toFixed", /\.toFixed\b/],
	["Math.round", /\bMath\s*\.\s*round\b/],
	["Math.floor", /\bMath\s*\.\s*floor\b/],
	["Math.trunc", /\bMath\s*\.\s*trunc\b/],
	["Math.ceil", /\bMath\s*\.\s*ceil\b/],
];
function floatUse(src: string): string[] {
	const code = codeOnly(src);
	return FLOAT_USE.filter(([, re]) => re.test(code)).map(([name]) => name);
}

/**
 * The functions an amount passes through: stake parse and rung, print, the set-wager guard, loss limit, and
 * installKenoConsole, whose arrow functions commit() and range() carry the typed stake to the game and print the
 * open range. The round count is parsed by parseRounds, outside it, so its integer helpers stay where they are.
 */
const MONEY_FUNCTIONS = [
	"parseStakeMicro",
	"stakeRungFor",
	"fmtMicro",
	"wagerRequestOpen",
	"lossLimitMicro",
	"lossLimitReached",
	"installKenoConsole",
] as const;
/** The body of `function name(...) {...}` in code-only text (strings are already blanked, so braces balance). */
function functionBody(code: string, name: string): string {
	const at = code.indexOf(`function ${name}(`);
	if (at < 0) throw new Error(`no function ${name}`);
	let i = code.indexOf("(", at);
	for (let depth = 0; i < code.length; i++) {
		if (code[i] === "(") depth++;
		else if (code[i] === ")" && --depth === 0) break;
	}
	const open = code.indexOf("{", i);
	let end = open;
	for (let depth = 0; end < code.length; end++) {
		if (code[end] === "{") depth++;
		else if (code[end] === "}" && --depth === 0) break;
	}
	return code.slice(open, end + 1);
}
/** A `+` with no operand on its left (not `++`, not `+=`): unary plus, which turns a value into a float. */
function hasUnaryPlus(code: string): boolean {
	for (let i = 0; i < code.length; i++) {
		if (code[i] !== "+") continue;
		if (code[i + 1] === "+" || code[i - 1] === "+" || code[i + 1] === "=")
			continue;
		let j = i - 1;
		while (j >= 0 && /\s/.test(code.charAt(j))) j--;
		if (j < 0 || !/[\w$)\]"`]/.test(code.charAt(j))) return true;
	}
	return false;
}
/** In the money functions nothing may make a number of an amount: no Math at all, no Number, no unary plus, plus the file-wide list. */
function moneyFloatUse(src: string): string[] {
	const code = codeOnly(src);
	const found = new Set<string>();
	for (const name of MONEY_FUNCTIONS) {
		const body = functionBody(code, name);
		for (const [what, re] of FLOAT_USE) if (re.test(body)) found.add(what);
		if (/\bMath\s*\./.test(body)) found.add("Math.");
		if (/\bNumber\b|\bparseInt\b/.test(body)) found.add("Number");
		if (hasUnaryPlus(body)) found.add("unary +");
	}
	return [...found].sort();
}

/** Code-only text with each regular expression literal blanked to "", so its slashes, stars and bars are not read as operators. */
function blankRegex(code: string): string {
	let out = "";
	let i = 0;
	while (i < code.length) {
		if (code[i] !== "/") {
			out += code[i];
			i++;
			continue;
		}
		const before = out.trimEnd();
		const prev = before.slice(-1);
		const word = /[\w$]+$/.exec(before)?.[0];
		const startsRegex =
			prev === "" ||
			"(,=:[!&|?{};+-*%<>~^".includes(prev) ||
			word === "return" ||
			word === "typeof";
		if (!startsRegex) {
			out += "/";
			i++;
			continue;
		}
		let inClass = false;
		for (i++; i < code.length; i++) {
			const c = code[i];
			if (c === "\\") i++;
			else if (c === "[") inClass = true;
			else if (c === "]") inClass = false;
			else if (c === "/" && !inClass) break;
		}
		i++;
		while (i < code.length && /[a-z]/.test(code.charAt(i))) i++;
		out += '""';
	}
	return out;
}
/** An operand the gate knows is a bigint: a bigint literal, MICRO_PER_UNIT or a BigInt(...) call. Mixing a bigint with a number throws, so the other side is a bigint too. */
const BIGINT_RIGHT = /^\s*(?:BigInt\s*\(|MICRO_PER_UNIT\b|\d[\d_]*n\b)/;
function bigintLeft(code: string, end: number): boolean {
	let k = end - 1;
	while (k >= 0 && /\s/.test(code.charAt(k))) k--;
	if (code[k] === ")") {
		let depth = 0;
		for (; k >= 0; k--) {
			if (code[k] === ")") depth++;
			else if (code[k] === "(" && --depth === 0) break;
		}
		return /\bBigInt\s*$/.test(code.slice(0, k));
	}
	const word = /[\w$]+$/.exec(code.slice(0, k + 1))?.[0] ?? "";
	return word === "MICRO_PER_UNIT" || /^\d[\d_]*n$/.test(word);
}
/**
 * Arithmetic that can run on a float: `*`, `/`, `%`, `|`, `~` or `>>` (with `**`, `>>>` and the compound forms) where no
 * operand is a known bigint. In the money functions every amount is a bigint, so each such operator must have one. The
 * keyword list above cannot see `BigInt(typed * 1000000)` or `BigInt((typed * 1000000) | 0)`; this rule does.
 */
function moneyArithmetic(src: string): string[] {
	const code = blankRegex(codeOnly(src));
	const found: string[] = [];
	for (const name of MONEY_FUNCTIONS) {
		const body = functionBody(code, name);
		for (let i = 0; i < body.length; i++) {
			const c = body[i];
			let op = "";
			if (c === "*") op = body[i + 1] === "*" ? "**" : "*";
			else if (c === "/" || c === "%" || c === "~") op = c;
			else if (c === "|" && body[i + 1] !== "|" && body[i - 1] !== "|")
				op = "|";
			else if (c === ">" && body[i + 1] === ">")
				op = body[i + 2] === ">" ? ">>>" : ">>";
			if (!op) continue;
			const after = i + op.length + (body[i + op.length] === "=" ? 1 : 0);
			const right = BIGINT_RIGHT.test(body.slice(after));
			const left = op !== "~" && bigintLeft(body, i);
			if (!left && !right) found.push(`${op} in ${name}`);
			i = after - 1;
		}
	}
	return found;
}

describe("keno-console.js source: no float on the way", () => {
	const src = readFileSync(
		join(process.cwd(), "lib/casino/keno/presentation/keno-console.js"),
		"utf8",
	);
	it("the stake and loss-limit functions make no number of an amount: no Math, no Number, no unary plus", () => {
		expect(moneyFloatUse(src)).toEqual([]);
		// the gate is not vacuous: the float shortcuts a later edit could slip in are each caught
		const swap = (before: string, after: string) => {
			expect(src.split(before).length).toBe(2);
			return moneyFloatUse(src.replace(before, after));
		};
		expect(
			swap(
				"return wager * BigInt(setting);",
				"return wager * BigInt(Math.trunc(+setting));",
			),
		).toEqual(["Math.", "Math.trunc", "unary +"]);
		expect(
			swap(
				'BigInt(whole === "" ? "0" : whole) * MICRO_PER_UNIT',
				"BigInt(Math.floor(+whole * 1e6))",
			),
		).toEqual(["Math.", "Math.floor", "unary +"]);
		expect(
			swap(
				'return typeof limit === "bigint" && wagered - returned >= limit;',
				'return typeof limit === "bigint" && +wagered - returned >= limit;',
			),
		).toEqual(["unary +"]);
		expect(
			swap(
				"if (micro <= lo) return",
				"if (Number(micro) <= Math.max(0, +lo)) return",
			),
		).toEqual(["Math.", "Number", "Number(", "unary +"]);
		// commit() and range(), the arrow functions inside installKenoConsole, are gated too
		expect(
			swap(
				"detail: { micro: r.stake },",
				"detail: { micro: BigInt(+String(r.stake)) },",
			),
		).toEqual(["unary +"]);
		expect(
			swap(
				"if (r.stake !== S.wager)\n",
				"if (Number(r.stake) !== Number(S.wager))\n",
			),
		).toEqual(["Number", "Number("]);
		expect(
			swap(
				// biome-ignore lint/suspicious/noTemplateCurlyInString: the source text of range(), matched byte for byte
				"? `${fmtMicro(lo.stake)} to ${fmtMicro(hi.stake)}`",
				// biome-ignore lint/suspicious/noTemplateCurlyInString: the same line with a float mutant in it
				"? `${fmtMicro(BigInt(Math.max(0, +String(lo.stake))))} to ${fmtMicro(hi.stake)}`",
			),
		).toEqual(["Math.", "unary +"]);
		expect(
			swap(
				"const hi = stakeRungFor(1n << 62n, WAGER_LADDER, openRung);",
				"const hi = stakeRungFor(BigInt(Number.MAX_SAFE_INTEGER), WAGER_LADDER, openRung);",
			),
		).toEqual(["Number"]);
		// binary plus, ++ and += are not unary
		expect(hasUnaryPlus('a + b; i++; x += 1; f(a) + g[1]; "" + c')).toBe(false);
		expect(hasUnaryPlus("const x = +y;")).toBe(true);
		expect(hasUnaryPlus("f(+y)")).toBe(true);
	});
	it("no float arithmetic on an amount: every *, /, %, |, ~ and >> in the money functions has a bigint operand", () => {
		expect(moneyArithmetic(src)).toEqual([]);
		// the swaps match the source with runs of spaces read as one, so a harmless re-spacing does not break an anchor
		const flat = src.replace(/[ \t]+/g, " ");
		const swap = (before: string, after: string) => {
			expect(flat.split(before).length).toBe(2);
			return moneyArithmetic(flat.replace(before, after));
		};
		// the two float parses the keyword list let through (verifier, round 7d), in commit()
		expect(
			swap(
				"const micro = parseStakeMicro(typed);",
				"const micro = parseStakeMicro(typed) === null ? null : BigInt(typed * 1000000);",
			),
		).toEqual(["* in installKenoConsole"]);
		expect(
			swap(
				"const micro = parseStakeMicro(typed);",
				"const micro = parseStakeMicro(typed) === null ? null : BigInt((typed * 1000000) | 0);",
			),
		).toEqual(["* in installKenoConsole", "| in installKenoConsole"]);
		// a power, a remainder, a shift and a bitwise not on numbers, each in a different money function
		expect(
			swap(
				"const hi = stakeRungFor(1n << 62n, WAGER_LADDER, openRung);",
				"const hi = stakeRungFor(BigInt(2 ** 62), WAGER_LADDER, openRung);",
			),
		).toEqual(["** in installKenoConsole"]);
		expect(
			swap(
				'BigInt(frac.padEnd(6, "0"))',
				'BigInt(frac.padEnd(6, "0") % 1000000)',
			),
		).toEqual(["% in parseStakeMicro"]);
		expect(
			swap(
				"return wager * BigInt(setting);",
				"return wager * BigInt(setting >> 0);",
			),
		).toEqual([">> in lossLimitMicro"]);
		expect(
			swap(
				"return { stake, how: stake === micro",
				"return { stake: BigInt(~~Number.parseInt(String(stake))), how: stake === micro",
			),
		).toEqual(["~ in stakeRungFor", "~ in stakeRungFor"]);
		// bigint arithmetic passes: a known bigint on either side, spacing, a compound form
		expect(
			swap(
				'BigInt(whole === "" ? "0" : whole) * MICRO_PER_UNIT',
				'BigInt(whole === "" ? "0" : whole)*MICRO_PER_UNIT',
			),
		).toEqual([]);
		expect(
			swap(
				"return wager * BigInt(setting);",
				"return BigInt(setting) * wager / 1n;",
			),
		).toEqual([]);
		// a regular expression is not arithmetic, nor is || or a comment
		expect(
			moneyArithmetic(
				src.replace(
					'if (typeof text !== "string") return null;',
					'if (typeof text !== "string" || /a*b|c/.test(text)) return null; // a / b * c',
				),
			),
		).toEqual([]);
	});
	it("uses no Number(, parseFloat, .toFixed, Math.round, Math.floor, Math.trunc or Math.ceil", () => {
		expect(floatUse(src)).toEqual([]);
		// the bet sheet's pixel helper went with the sheet: no Math.round is left at all
		expect(src).not.toMatch(/Math\s*\.\s*round/);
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
		for (const fn of ["floor", "trunc", "ceil"])
			expect(floatUse(`${src}\nconst x = Math.${fn}(1.4);`)).toEqual([
				`Math.${fn}`,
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
	/**
	 * The swoob:set-wager listener exactly as built: its source is cut out of the shipped game.js and run
	 * with stand-ins for the game's own (minified) names, and with the BUILT wagerRequestOpen as its guard.
	 * A stand-in is found by what the listener does with it (".setWager(", '.set("wager"', ".bump("), so a
	 * change to the listener's behaviour shows up here as a different call log.
	 */
	const builtListener = () => {
		const game = readFileSync(join(BUILT, "game.js"), "utf8");
		const head = 'addEventListener("swoob:set-wager",';
		const at = game.indexOf(head);
		expect(at).toBeGreaterThan(0);
		expect(game.indexOf(head, at + 1)).toBe(-1);
		const start = at + head.length;
		let end = game.indexOf("{", start);
		for (let depth = 0; end < game.length; end++) {
			if (game[end] === "{") depth++;
			else if (game[end] === "}" && --depth === 0) break;
		}
		const code = game.slice(start, end + 1);
		expect(code).toMatch(/^\w+=>\{/);
		const name = (re: RegExp) => re.exec(code)?.[1];
		const guard =
			/wagerRequestOpen(?: as ([\w$]+))?[,}]/.exec(game)?.[1] ??
			"wagerRequestOpen";
		const roles = {
			guard,
			busy: name(/\bbusy:([\w$]+)/),
			autoplay: name(/\bautoplayActive:([\w$]+)\.active\b/),
			round: name(/([\w$]+)\.setWager\(/),
			store: name(/([\w$]+)\.set\("wager"/),
			counter: name(/([\w$]+)\.bump\(/),
			betValue: name(/\.bump\(([\w$]+)\)/),
		};
		for (const [role, id] of Object.entries(roles))
			expect(id, `listener names its ${role}`).toBeDefined();
		const ids = Object.values(roles) as string[];
		expect(new Set(ids).size).toBe(ids.length);
		const make = new Function(...ids, `return (${code});`);
		return (s: {
			micro: unknown;
			busy?: boolean;
			active?: boolean;
			phase?: string;
			wager?: bigint;
			accept?: boolean;
		}) => {
			const log: string[] = [];
			let wager = s.wager ?? U;
			const betValue = {};
			const stand: Record<keyof typeof roles, unknown> = {
				guard: K.wagerRequestOpen,
				busy: s.busy ?? false,
				autoplay: { active: s.active ?? false },
				round: {
					get: () => ({ phase: s.phase ?? "pick", wager }),
					setWager: (m: unknown) => {
						log.push(`setWager ${String(m)}`);
						if (s.accept === false) return false;
						wager = m as bigint;
						return true;
					},
				},
				store: { set: (k: string, v: string) => log.push(`store ${k}=${v}`) },
				counter: {
					bump: (el: unknown) =>
						log.push(`bump ${el === betValue ? "bet" : "other"}`),
				},
				betValue,
			};
			const listener = make(
				...(Object.keys(roles) as (keyof typeof roles)[]).map((r) => stand[r]),
			) as (e: { detail?: unknown }) => void;
			listener({ detail: { micro: s.micro } });
			return log;
		};
	};
	it("the BUILT listener moves the wager only through the guard: refused in the autoplay gap, once the run is over it sets exactly the rung asked", () => {
		const send = builtListener();
		const set = (m: bigint) => [
			`setWager ${m}`,
			`store wager=${m}`,
			"bump bet",
		];
		// open: the asked rung, exactly, stored and shown
		expect(send({ micro: 2n * U })).toEqual(set(2n * U));
		for (const rung of LADDER.filter((r) => r !== U))
			expect(send({ micro: rung })).toEqual(set(rung));
		// the autoplay gap: phase pick, nothing showing, the run still on
		expect(send({ micro: 2n * U, active: true })).toEqual([]);
		// a round showing, or not the pick phase
		expect(send({ micro: 2n * U, busy: true })).toEqual([]);
		for (const phase of ["draw", "settled", ""])
			expect(send({ micro: 2n * U, phase })).toEqual([]);
		// not a bigint, even when its value is a rung
		for (const micro of [2_000_000, "2000000", null, undefined, {}])
			expect(send({ micro })).toEqual([]);
		// the bet already in force: nothing to do
		expect(send({ micro: U })).toEqual([]);
		// the round machine refuses: nothing stored, nothing shown
		expect(send({ micro: 2n * U, accept: false })).toEqual([
			`setWager ${2n * U}`,
		]);
	});
});

/* ---------- the loss limit stops the built autoplay loop ---------- */

describe("the BUILT autoplay loop and its loss limit", () => {
	/**
	 * The autoplay run exactly as built: the async function in the shipped game.js that calls lossLimitMicro is cut
	 * out and run with stand-ins for the game's own (minified) names, and with the BUILT lossLimitMicro and
	 * lossLimitReached. Each stand-in is found by what the run does with it ('.canCommit()', '.fmtMoney(',
	 * '"loss limit reached"', ...). The two stand-ins tied to the refusal are optional: if a change drops the refusal,
	 * the run below shows it as rounds played, not as a missing name.
	 */
	const builtRun = () => {
		const game = readFileSync(join(BUILT, "game.js"), "utf8");
		/** The local name game.js imports `name` under, or undefined when it no longer imports it. */
		const alias = (name: string) => {
			const m = new RegExp(`\\b${name}(?: as ([\\w$]+))?[,}]`).exec(game);
			return m ? (m[1] ?? name) : undefined;
		};
		const lossMicro = alias("lossLimitMicro");
		expect(lossMicro, "game.js imports lossLimitMicro").toBeDefined();
		const esc = (id: unknown) => String(id).replace(/\$/g, "\\$");
		const call =
			new RegExp(`(?<![\\w$.])${esc(lossMicro)}\\(`).exec(game)?.index ?? -1;
		expect(call).toBeGreaterThan(0);
		const start = game.lastIndexOf("async function ", call);
		let end = game.indexOf("{", start);
		for (let depth = 0; end < game.length; end++) {
			if (game[end] === "{") depth++;
			else if (game[end] === "}" && --depth === 0) break;
		}
		const code = game.slice(start, end + 1);
		expect(code).toMatch(/^async function [\w$]+\([\w$]+\)\{/);
		expect(code).toContain('"loss limit reached"');
		const name = (re: RegExp) => re.exec(code)?.[1];
		const gap = /await ([\w$]+)\(([\w$]+)\(\)\.autoplayGap\)/.exec(code);
		const refusal = /\{([\w$]+)\(!0\),([\w$]+)\("choose a loss limit/.exec(
			code,
		);
		const roles = {
			lossMicro,
			lossReached: alias("lossLimitReached") ?? "__noLossLimitReached",
			roundsMax: alias("AUTO_ROUNDS_MAX"),
			autoplay: name(/if\(([\w$]+)\.active\|\|/),
			round: name(/([\w$]+)\.canCommit\(\)/),
			lossSel: name(
				new RegExp(`(?<![\\w$.])${esc(lossMicro)}\\(([\\w$]+)\\.value,`),
			),
			setAutoConfig: refusal?.[1] ?? "__noSetAutoConfig",
			setStatus: refusal?.[2] ?? "__noSetStatus",
			render: name(/\.returned=0n,([\w$]+)\(/),
			stop: name(/([\w$]+)\("loss limit reached"\)/),
			playRound: name(/=await ([\w$]+)\(\);if\(!/),
			afterRound: name(/\.payout,([\w$]+)\(\);/),
			winSel: name(/Number\(([\w$]+)\.value\)/),
			balanceTarget: name(/if\(([\w$]+)\.checked&&/),
			gap: gap?.[1],
			cadence: gap?.[2],
			roundsSel: name(/([\w$]+)\.value="0"/),
			fmt: name(/([\w$]+)\.fmtMoney\(/),
			document: "document",
		};
		for (const [role, id] of Object.entries(roles))
			expect(id, `the run names its ${role}`).toBeDefined();
		const ids = Object.values(roles) as string[];
		expect(new Set(ids).size).toBe(ids.length);
		const make = new Function(...ids, `return (${code});`);
		const lib = Object.fromEntries(
			Object.entries(K).filter(([k]) =>
				["lossLimitMicro", "lossLimitReached"].includes(k),
			),
		) as Pick<Console, "lossLimitMicro" | "lossLimitReached">;
		/**
		 * One run: `rounds` planned, the loss select at `loss`, the bet `wager`, every round paying `pays` (in order, then 0).
		 * `balance` is the start balance (each round takes the bet and adds the payout), `winStop` the stop-on-win select's
		 * value, and `hiddenAfter` the number of rounds after which the tab is hidden. `stopAfter` taps STOP while that round
		 * shows (the player's STOP calls the same stop request), and `balanceTarget` ticks the stop-at-a-profit box. The log
		 * records every round, every gap between rounds, every stop request and every status line, in order.
		 */
		return async (s: {
			rounds: number;
			loss: string;
			wager: bigint;
			pays?: bigint[];
			balance?: bigint;
			winStop?: string;
			hiddenAfter?: number;
			stopAfter?: number;
			balanceTarget?: boolean;
		}) => {
			const log: string[] = [];
			const auto: Record<string, unknown> = { active: false };
			let played = 0;
			let balance = s.balance ?? 1_000_000n * U;
			const stand: Record<keyof typeof roles, unknown> = {
				lossMicro: lib.lossLimitMicro,
				lossReached: lib.lossLimitReached,
				roundsMax: K.AUTO_ROUNDS_MAX,
				autoplay: auto,
				round: {
					canCommit: () => true,
					get: () => ({ wager: s.wager, balance }),
				},
				lossSel: { value: s.loss },
				setAutoConfig: (open: boolean) => log.push(`config ${open}`),
				setStatus: (t: string) => log.push(`status ${t}`),
				render: () => {},
				stop: (why: string) => {
					if (auto.active) {
						auto.stopRequested = true;
						auto.stopReason = why;
					}
					log.push(`stop ${why}`);
				},
				playRound: async () => {
					const payout = s.pays?.[played] ?? 0n;
					played++;
					balance += payout - s.wager;
					log.push("round");
					if (played === s.stopAfter)
						(stand.stop as (why: string) => void)("player stop");
					return { wager: s.wager, payout };
				},
				afterRound: () => {},
				winSel: { value: s.winStop ?? "0" },
				balanceTarget: { checked: s.balanceTarget ?? false },
				gap: async () => {
					log.push("gap");
				},
				cadence: () => ({ autoplayGap: 0 }),
				roundsSel: { value: String(s.rounds) },
				fmt: { fmtMoney: (m: bigint) => K.fmtMicro(m) },
				document: {
					get hidden() {
						return played >= (s.hiddenAfter ?? Number.POSITIVE_INFINITY);
					},
				},
			};
			const run = make(
				...(Object.keys(roles) as (keyof typeof roles)[]).map((r) => stand[r]),
			) as (n: number) => Promise<void>;
			await run(s.rounds);
			return { played, log, active: auto.active };
		};
	};
	it("a set limit stops the run when it is reached: 5 bets of 1.00 lost is 5 rounds, of 2.00 it is 5 rounds too (the limit follows the bet)", async () => {
		const run = builtRun();
		const at1 = await run({ rounds: 20, loss: "5", wager: U });
		expect(at1.played).toBe(5);
		expect(at1.log).toContain("stop loss limit reached");
		expect(at1.active).toBe(false);
		// the limit is the bet in play times 5, never a fixed 1.00 bet times 5
		const at2 = await run({ rounds: 20, loss: "5", wager: 2n * U });
		expect(at2.played).toBe(5);
		expect(at2.log).toContain("stop loss limit reached");
		// a return counts against the loss: 2.00 back after round 1 makes room for two more rounds
		const back = await run({ rounds: 20, loss: "5", wager: U, pays: [2n * U] });
		expect(back.played).toBe(7);
	});
	it("Off never stops the run on loss: every planned round plays", async () => {
		const run = builtRun();
		const off = await run({ rounds: 20, loss: K.LOSS_OFF, wager: U });
		expect(off.played).toBe(20);
		expect(off.log).not.toContain("stop loss limit reached");
	});
	it("the run itself plays at most 100 rounds, whatever count it is handed (owner ruling, 2026-11-11)", async () => {
		const run = builtRun();
		for (const rounds of [101, 500, 5000]) {
			const r = await run({ rounds, loss: K.LOSS_OFF, wager: U });
			expect(r.played, String(rounds)).toBe(100);
			expect(r.log.at(-1)).toMatch(/^status AUTO COMPLETE · 100 rounds/);
		}
		const exact = await run({ rounds: 100, loss: K.LOSS_OFF, wager: U });
		expect(exact.played).toBe(100);
	});
	it("an unset or malformed limit starts no run: nothing plays, the card stays open and the status asks for a choice", async () => {
		const run = builtRun();
		for (const loss of ["", "0", "abc", "1.5"]) {
			const r = await run({ rounds: 20, loss, wager: U });
			expect(r.played, loss).toBe(0);
			expect(r.log).toEqual([
				"config true",
				"status choose a loss limit or Off to start autoplay",
			]);
		}
	});
	it("stop on win stops at a win of exactly the chosen multiple (>=), and not below it", async () => {
		const run = builtRun();
		// a win of exactly 2x the bet with stop on win at 2x: the run stops after that round
		const at = await run({
			rounds: 20,
			loss: K.LOSS_OFF,
			wager: U,
			winStop: "2",
			pays: [0n, 2n * U],
		});
		expect(at.played).toBe(2);
		expect(at.log).toContain("stop stop on win");
		// one micro under 2x does not stop it
		const under = await run({
			rounds: 5,
			loss: K.LOSS_OFF,
			wager: U,
			winStop: "2",
			pays: [2n * U - 1n],
		});
		expect(under.played).toBe(5);
		expect(under.log).not.toContain("stop stop on win");
	});
	it("a balance under the bet stops the run before the round it cannot pay for", async () => {
		const run = builtRun();
		const r = await run({
			rounds: 20,
			loss: K.LOSS_OFF,
			wager: U,
			balance: 3n * U,
		});
		expect(r.played).toBe(3);
		expect(r.log).toContain("stop balance below bet");
		// exactly the bet left still plays that round
		const exact = await run({
			rounds: 20,
			loss: K.LOSS_OFF,
			wager: 2n * U,
			balance: 2n * U,
		});
		expect(exact.played).toBe(1);
	});
	it("a hidden tab stops the run before its next round", async () => {
		const run = builtRun();
		const r = await run({
			rounds: 20,
			loss: K.LOSS_OFF,
			wager: U,
			hiddenAfter: 2,
		});
		expect(r.played).toBe(2);
		expect(r.log).toContain("stop tab hidden");
		const now = await run({
			rounds: 20,
			loss: K.LOSS_OFF,
			wager: U,
			hiddenAfter: 0,
		});
		expect(now.played).toBe(0);
		expect(now.log).toContain("stop tab hidden");
	});
	it("a STOP tapped while a round shows lets that round finish and starts no further round", async () => {
		const run = builtRun();
		const r = await run({
			rounds: 20,
			loss: K.LOSS_OFF,
			wager: U,
			stopAfter: 3,
		});
		expect(r.played).toBe(3);
		expect(r.active).toBe(false);
		const stopAt = r.log.indexOf("stop player stop");
		expect(stopAt).toBeGreaterThan(0);
		expect(r.log.slice(stopAt + 1).filter((x) => x === "round")).toEqual([]);
		expect(r.log.at(-1)).toMatch(/^status AUTO PLAYER STOP · 3 rounds/);
	});
	it("the balance target stops only above the start balance (>): a round that returns exactly the bet goes on, one micro more stops", async () => {
		const run = builtRun();
		// round 1 pays the bet back: the balance equals the start balance, the run goes on; round 2 pays 2x and is above it
		const even = await run({
			rounds: 20,
			loss: K.LOSS_OFF,
			wager: U,
			balanceTarget: true,
			pays: [U, 2n * U],
		});
		expect(even.played).toBe(2);
		expect(even.log).toContain("stop balance target reached");
		// one micro above the start balance stops right after that round
		const above = await run({
			rounds: 20,
			loss: K.LOSS_OFF,
			wager: U,
			balanceTarget: true,
			pays: [U + 1n],
		});
		expect(above.played).toBe(1);
		expect(above.log).toContain("stop balance target reached");
		// unticked, a profit never stops the run
		const off = await run({
			rounds: 5,
			loss: K.LOSS_OFF,
			wager: U,
			pays: [2n * U],
		});
		expect(off.played).toBe(5);
	});
	it("a loss limit crossed by the round that just settled stops the run right after it: no gap, no further round, also on the last planned round", async () => {
		const run = builtRun();
		// the 5th round reaches 5 bets lost: the post-round check stops before the gap
		const mid = await run({ rounds: 20, loss: "5", wager: U });
		expect(mid.played).toBe(5);
		expect(
			mid.log
				.filter((x) => x === "round" || x === "gap" || x.startsWith("stop"))
				.slice(-3),
		).toEqual(["gap", "round", "stop loss limit reached"]);
		// the 5th round is also the last planned one: the run still ends on the loss limit, not as complete
		const last = await run({ rounds: 5, loss: "5", wager: U });
		expect(last.played).toBe(5);
		expect(last.log).toContain("stop loss limit reached");
		expect(last.log.at(-1)).toMatch(
			/^status AUTO LOSS LIMIT REACHED · 5 rounds/,
		);
	});
});

/* ---------- the typed bet guard and a zero amount ---------- */

describe("wagerRequestOpen and a micro amount of 0n", () => {
	it("is open for 0n in the pick phase: the guard checks the type and the phase, and round.setWager() refuses the amount", () => {
		expect(
			K.wagerRequestOpen({
				micro: 0n,
				busy: false,
				autoplayActive: false,
				phase: "pick",
			}),
		).toBe(true);
	});
});

/* ---------- a held key plays one round (owner ruling, 2026-11-11) ---------- */

describe("the BUILT key listeners: one press is one round", () => {
	/** The function source that starts right after `head` in the built game.js (brace matched). */
	const cut = (game: string, at: number) => {
		let end = game.indexOf("{", at);
		for (let depth = 0; end < game.length; end++) {
			if (game[end] === "{") depth++;
			else if (game[end] === "}" && --depth === 0) break;
		}
		return game.slice(at, end + 1);
	};
	type Key = {
		key: string;
		repeat: boolean;
		target: unknown;
		prevented: boolean;
		stopped: boolean;
		preventDefault(): void;
		stopImmediatePropagation(): void;
	};
	/**
	 * The window capture listener and the page's document keydown listener, exactly as built, run in the
	 * browser's order (window capture first, the document listener only when the capture did not stop the
	 * event), with the browser's own default for a focused button: an Enter keydown that nobody prevented
	 * clicks it. Returns how often the play button and the focused button were clicked.
	 */
	const builtKeys = (opts: { capture?: boolean } = {}) => {
		const game = readFileSync(join(BUILT, "game.js"), "utf8");
		const capHead = 'addEventListener("keydown",';
		const capAt = game.search(
			/(?<![\w$.])addEventListener\("keydown",[\w$]+=>/,
		);
		expect(capAt).toBeGreaterThanOrEqual(0);
		const capCode = cut(game, capAt + capHead.length);
		expect(game.slice(capAt + capHead.length + capCode.length)).toMatch(
			/^,!0\)/,
		);
		const docHead = 'document.addEventListener("keydown",';
		const docAt = game.indexOf(docHead);
		expect(docAt).toBeGreaterThan(0);
		expect(game.indexOf(docHead, docAt + 1)).toBe(-1);
		const docCode = cut(game, docAt + docHead.length);
		const name = (re: RegExp) => re.exec(docCode)?.[1];
		const roles = {
			autoConfig: name(/"Escape"&&!([\w$]+)\.hidden/),
			setAutoConfig: name(/\.hidden\)\{([\w$]+)\(!1\)/),
			btnAuto: name(/\.hidden\)\{[\w$]+\(!1\),([\w$]+)\.focus\(\)/),
			drawerOpen: name(/"Escape"&&([\w$]+)\)\{/),
			setDrawer: name(/"Escape"&&[\w$]+\)\{([\w$]+)\(!1\)/),
			drawerToggle: name(/"Escape"&&[\w$]+\)\{[\w$]+\(!1\),([\w$]+)\.focus/),
			btnPlay: name(/!([\w$]+)\.disabled/),
			quick: name(/"q"&&([\w$]+)\.click/),
			clear: name(/"c"&&([\w$]+)\.click/),
			step: name(/"-"&&([\w$]+)\(-1\)/),
			document: "document",
		};
		for (const [role, id] of Object.entries(roles))
			expect(id, `the key listener names its ${role}`).toBeDefined();
		const ids = Object.values(roles) as string[];
		expect(new Set(ids).size).toBe(ids.length);
		const capture = new Function(`return (${capCode});`)() as (e: Key) => void;
		const counts = { play: 0, focused: 0, other: 0 };
		const body = {};
		const doc = { body, documentElement: {} };
		const stand: Record<keyof typeof roles, unknown> = {
			autoConfig: { hidden: true },
			setAutoConfig: () => counts.other++,
			btnAuto: { focus: () => counts.other++ },
			drawerOpen: false,
			setDrawer: () => counts.other++,
			drawerToggle: { focus: () => counts.other++ },
			btnPlay: { disabled: false, click: () => counts.play++ },
			quick: { click: () => counts.other++ },
			clear: { click: () => counts.other++ },
			step: () => counts.other++,
			document: doc,
		};
		const page = new Function(...ids, `return (${docCode});`)(
			...(Object.keys(roles) as (keyof typeof roles)[]).map((r) => stand[r]),
		) as (e: Key) => void;
		const focusedButton = {};
		const press = (key: string, repeat: boolean, on: "body" | "button") => {
			const e: Key = {
				key,
				repeat,
				target: on === "body" ? body : focusedButton,
				prevented: false,
				stopped: false,
				preventDefault() {
					this.prevented = true;
				},
				stopImmediatePropagation() {
					this.stopped = true;
				},
			};
			if (opts.capture !== false) capture(e);
			if (!e.stopped) page(e);
			if (on === "button" && key === "Enter" && !e.prevented) counts.focused++;
			return e;
		};
		/** One press held for `repeats` auto-repeated keydowns. */
		const hold = (key: string, repeats: number, on: "body" | "button") => {
			press(key, false, on);
			for (let i = 0; i < repeats; i++) press(key, true, on);
		};
		return { counts, press, hold };
	};
	it("a held Enter or Space on the page plays exactly one round; separate presses each play one", () => {
		for (const key of ["Enter", " "]) {
			const k = builtKeys();
			k.hold(key, 300, "body");
			expect(k.counts.play, `held ${JSON.stringify(key)}`).toBe(1);
			k.press(key, false, "body");
			k.press(key, false, "body");
			expect(k.counts.play).toBe(3);
			expect(k.counts.other).toBe(0);
		}
	});
	it("the page listener refuses a repeat on its own too, without the capture listener", () => {
		const k = builtKeys({ capture: false });
		k.hold("Enter", 300, "body");
		k.hold(" ", 300, "body");
		expect(k.counts.play).toBe(2);
	});
	it("a held Enter on a focused button (FIRE, Start, play) activates it once: repeats are prevented and reach no listener", () => {
		const k = builtKeys();
		k.hold("Enter", 300, "button");
		expect(k.counts.focused).toBe(1);
		const repeat = k.press("Enter", true, "button");
		expect([repeat.prevented, repeat.stopped]).toEqual([true, true]);
		// other keys and first presses pass untouched
		for (const [key, repeat] of [
			["Enter", false],
			[" ", false],
			["q", true],
			["-", true],
			["Escape", true],
		] as const) {
			const e = k.press(key, repeat, "button");
			expect([key, repeat, e.stopped]).toEqual([key, repeat, false]);
		}
	});
});
