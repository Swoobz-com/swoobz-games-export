/**
 * SWOOB KENO bet console additions for the Swoobz host. Built into
 * public/originals/keno/js/keno-console.js by build-presentation.mjs; game.js, v2.js and
 * look-n.js reach it through anchored edits.
 *
 *   speed      Normal, Turbo, Instant on the TURBO control (createPace). A change made while a
 *              round shows waits for that round's rearm, so autoplay picks it up next round.
 *   typed bet  tap the BET value, type an amount (parseStakeMicro, stakeRungFor). The amount
 *              becomes a bigint in micro units and lands on a ladder rung the host has open.
 *   rounds     a typed autoplay round count next to the presets (parseRounds).
 *   loss limit Off is a real choice (lossLimitMicro, lossLimitReached).
 *   the wheel  turns once on every fire (createWheelSpin), the same turn every time.
 *
 * Presentation only. Nothing here decides an outcome, a payout or a settle: speed only changes
 * how fast a result the host already returned is shown, and a typed bet asks the round machine
 * through the same checks as the - and + steppers (round-host.js setWager re-checks the ladder
 * and the host's limits; the host refuses any stake its table does not allow). Every timing is a
 * module constant, the same for every round, bet and result (RG-C5).
 */
import { WAGER_LADDER } from "./round-host.js";

/* ---------- typed bet ---------- */

export const MICRO_PER_UNIT = 1_000_000n;

/**
 * A typed amount as micro units (bigint), or null when it is not a plain amount. Accepts
 * "2", "2.5", "2.50", "2,50", ".5" and surrounding spaces; at most 7 whole digits and 6
 * decimals. No Number is involved, so no float ever touches the amount.
 */
export function parseStakeMicro(text) {
	if (typeof text !== "string") return null;
	const t = text.trim().replace(",", ".");
	const m = /^(\d{0,7})(?:\.(\d{0,6}))?$/.exec(t);
	if (!m) return null;
	const whole = m[1] ?? "";
	const frac = m[2] ?? "";
	if (whole === "" && frac === "") return null;
	return (
		BigInt(whole === "" ? "0" : whole) * MICRO_PER_UNIT +
		BigInt(frac.padEnd(6, "0"))
	);
}

/**
 * The rung a typed amount lands on, among the ladder rungs `isOpen` allows:
 *   below or at the lowest open rung  -> the lowest open rung   (how "min" or "exact")
 *   at or above the highest open rung -> the highest open rung  (how "max" or "exact")
 *   in between                        -> the highest open rung at or below it ("down" or "exact")
 * A bet is never set above what was typed unless the typed amount is under the lowest bet.
 * Null when no rung is open (the host has closed this card) or the amount is not a bigint.
 */
export function stakeRungFor(micro, ladder, isOpen) {
	if (typeof micro !== "bigint") return null;
	const open = [...ladder]
		.filter((rung) => typeof rung === "bigint" && isOpen(rung))
		.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
	if (open.length === 0) return null;
	const lo = open[0];
	const hi = open[open.length - 1];
	if (micro <= lo) return { stake: lo, how: micro === lo ? "exact" : "min" };
	if (micro >= hi) return { stake: hi, how: micro === hi ? "exact" : "max" };
	let stake = lo;
	for (const rung of open) if (rung <= micro) stake = rung;
	return { stake, how: stake === micro ? "exact" : "down" };
}

/** Micro units as the console prints them: two decimals, no grouping ("0.10", "100.00"). */
export function fmtMicro(micro) {
	const neg = micro < 0n;
	const a = neg ? -micro : micro;
	// the "/ 10_000n" floors the cents; that is exact here because every ladder rung is a whole number of cents (a multiple of 10_000n micro)
	return `${neg ? "-" : ""}${a / MICRO_PER_UNIT}.${((a % MICRO_PER_UNIT) / 10_000n).toString().padStart(2, "0")}`;
}

/**
 * Whether a typed bet may reach round.setWager() (game.js asks this for every swoob:set-wager): the
 * amount is a bigint, the round is in its pick phase, no round is showing (busy) and no autoplay run is
 * active. The last one matters in the gap between two autoplay rounds, when the phase is pick and
 * busy is false but the run goes on: the bet of a run does not change under it.
 */
export function wagerRequestOpen({ micro, busy, autoplayActive, phase }) {
	return (
		typeof micro === "bigint" && !busy && !autoplayActive && phase === "pick"
	);
}

/* ---------- autoplay: typed round count, loss limit Off ---------- */

/** The typed round count runs from 1 to 500: five times the largest preset, and still a run a player can watch end. */
export const AUTO_ROUNDS_MIN = 1;
export const AUTO_ROUNDS_MAX = 500;
/** How many digits the field takes: room for 1000 or 5000, so those reach the clamp to AUTO_ROUNDS_MAX and its note instead of being cut short. */
export const AUTO_ROUNDS_DIGITS = 6;

/**
 * A typed round count: whole digits only. Null for empty, zero or anything that is not digits;
 * above AUTO_ROUNDS_MAX it is held at AUTO_ROUNDS_MAX.
 */
export function parseRounds(text) {
	const t = String(text ?? "").trim();
	if (!new RegExp(`^\\d{1,${AUTO_ROUNDS_DIGITS}}$`).test(t)) return null;
	const n = Number.parseInt(t, 10);
	if (n < AUTO_ROUNDS_MIN) return null;
	return Math.min(n, AUTO_ROUNDS_MAX);
}

/** The loss limit select's value for "no loss limit". */
export const LOSS_OFF = "off";

/**
 * The run's loss limit in micro units from the select's value and the bet:
 *   "off"          -> null       (the player chose no loss limit)
 *   "1".."9999"    -> wager x n  (bigint)
 *   anything else  -> undefined  (nothing chosen: autoplay does not start)
 */
export function lossLimitMicro(setting, wager) {
	if (setting === LOSS_OFF) return null;
	if (typeof setting !== "string" || !/^[1-9]\d{0,3}$/.test(setting))
		return undefined;
	if (typeof wager !== "bigint" || wager <= 0n) return undefined;
	return wager * BigInt(setting);
}

/** True when a set loss limit is reached; never for Off (null). */
export function lossLimitReached(limit, wagered, returned) {
	return typeof limit === "bigint" && wagered - returned >= limit;
}

/* ---------- speed ---------- */

export const PACES = Object.freeze(["normal", "turbo", "instant"]);
export const PACE_LABEL = Object.freeze({
	normal: "Normal",
	turbo: "Turbo",
	instant: "Instant",
});
/** Instant keeps Turbo's ceremony and only fires the ten balls as one volley (html.instant in keno-console.css). */
const PACE_CLASSES = Object.freeze({
	normal: Object.freeze({ turbo: false, instant: false }),
	turbo: Object.freeze({ turbo: true, instant: false }),
	instant: Object.freeze({ turbo: true, instant: true }),
});
/** In an instant round these landing cues sound once each per round (game.js cueAt). */
export const INSTANT_ONE_CUE = Object.freeze(["HIT", "DRAWN", "CHEST", "SINK"]);

export const nextPace = (pace) =>
	PACES[(PACES.indexOf(pace) + 1) % PACES.length];

/**
 * The speed on `root` (html): its classes turbo / instant are the speed in force, read by the
 * game's cadence once per round. data-keno-pace is the speed in force, data-keno-pace-next the
 * one the player chose. While a round shows (busy) a choice waits for settle().
 */
export function createPace(root) {
	let inForce = "normal";
	let chosen = "normal";
	const apply = () => {
		inForce = chosen;
		const c = PACE_CLASSES[inForce];
		root.classList.toggle("turbo", c.turbo);
		root.classList.toggle("instant", c.instant);
		root.dataset.kenoPace = inForce;
		root.dataset.kenoPaceNext = chosen;
	};
	apply();
	return {
		chosen: () => chosen,
		inForce: () => inForce,
		/** Next speed in the cycle. True when it applied at once, false when it waits for settle(). */
		cycle(busy) {
			chosen = nextPace(chosen);
			root.dataset.kenoPaceNext = chosen;
			if (busy) return false;
			apply();
			return true;
		},
		/** At a round's rearm: the chosen speed takes effect. */
		settle() {
			if (chosen !== inForce) apply();
		},
	};
}

/**
 * The speed control's face: a caption with three pips (one filled per speed up to the chosen one,
 * so Normal reads 1 of 3, Instant 3 of 3) and the chosen speed. Its accessible name and its
 * tooltip both follow the chosen speed and also sit on the hidden legacy TURBO button, so no
 * element keeps describing a speed that is no longer the one chosen.
 */
export function paceFace(button, root = document.documentElement) {
	const chosen = root.dataset.kenoPaceNext || "normal";
	button.setAttribute("aria-pressed", String(chosen !== "normal"));
	if (button.dataset.pace === chosen) return;
	button.dataset.pace = chosen;
	const level = PACES.indexOf(chosen) + 1;
	const pips = PACES.map(
		(_, i) => `<i class="keno-pip"${i < level ? " data-on" : ""}></i>`,
	).join("");
	button.innerHTML = `<span class="keno-pace"><small>Speed</small><span class="keno-pips" aria-hidden="true">${pips}</span><b>${PACE_LABEL[chosen]}</b></span>`;
	const name = `Speed ${PACE_LABEL[chosen]}, ${level} of ${PACES.length}. Tap for ${PACE_LABEL[nextPace(chosen)]}. Same odds.`;
	button.setAttribute("aria-label", name);
	button.title = name;
	const legacy = button.ownerDocument?.getElementById("turbo");
	if (legacy && legacy !== button) legacy.title = name;
}

const PACE_NOTE = Object.freeze({
	normal: "Normal speed",
	turbo: "Turbo: a quicker show, same odds. Tap again for Instant.",
	instant: "Instant: all 10 balls at once, same odds",
});
/** The one line the console shows after a speed tap. */
export function paceNote(root = document.documentElement) {
	const chosen = root.dataset.kenoPaceNext || "normal";
	const inForce = root.dataset.kenoPace || "normal";
	if (chosen === inForce) return PACE_NOTE[chosen];
	return `${PACE_LABEL[chosen]} from the next round, same odds${chosen === "turbo" ? ". Tap again for Instant." : ""}`;
}

/* ---------- the wheel ---------- */

/** One full turn of the FIRE wheel per fire: the same duration and curve for every round. */
export const WHEEL_SPIN_MS = 640;

/**
 * Turns the wheel once per call. data-spin alternates a / b so the CSS animation restarts on
 * every fire (two keyframe names with the same turn); data-spins counts the turns asked for.
 * Under reduced motion the CSS shows no turn; the count still records the fire.
 */
export function createWheelSpin(el) {
	let n = 0;
	el.style.setProperty("--keno-wheel-spin-ms", `${WHEEL_SPIN_MS}ms`);
	return {
		spin() {
			n += 1;
			el.dataset.spin = n % 2 === 1 ? "a" : "b";
			el.dataset.spins = String(n);
			return n;
		},
		count: () => n,
	};
}

/* ---------- install: the live console ---------- */

const mk = (doc, tag, cls, text) => {
	const n = doc.createElement(tag);
	if (cls) n.className = cls;
	if (text != null) n.textContent = text;
	return n;
};

/** The one place a layout measurement (CSS pixels, never an amount) is rounded. */
const pixelRound = (cssPixels) => Math.round(cssPixels);

/**
 * Wires the console into look N's DOM. `host` is the bridge (window.kenoHost): wagerOpen(risk,
 * picks, micro) says which rungs the host's limits leave open. Returns handles for tests.
 */
export function installKenoConsole({
	doc = document,
	win = window,
	host = win.kenoHost,
} = {}) {
	const $ = (id) => doc.getElementById(id);
	const root = doc.documentElement;
	const usdc = () => root.dataset.kenoCurrency === "USDC";
	const S = {
		picks: 0,
		risk: "classic",
		wager: WAGER_LADDER[3],
		canStep: false,
		auto: false,
	};
	const out = {};

	/* the autoplay card's footnote has a short form for phones, where the card has no room for three lines (keno-console.css) */
	const law = $("runLaw");
	if (law && !law.querySelector(".keno-law-s")) {
		const long = mk(doc, "span", "keno-law-l", law.textContent);
		const short = mk(
			doc,
			"span",
			"keno-law-s",
			"Speed and autoplay never change the odds.",
		);
		law.textContent = "";
		law.append(long, short);
	}

	/* the wheel: one turn on every fire (round-start comes once per FIRE press, manual or autoplay) */
	const fire = $("v2Fire");
	if (fire) {
		const wheel = createWheelSpin(fire);
		out.wheel = wheel;
		win.addEventListener("swoob:ui", (e) => {
			if (e.detail?.type === "round-start") wheel.spin();
		});
	}

	/* the typed bet sheet */
	const autoCfg = $("autoConfig");
	const betVal = doc.querySelector("#v2Bet .v2-bet-val");
	if (autoCfg && betVal) {
		const sheet = mk(doc, "div", "auto-config keno-betcfg");
		sheet.id = "kenoBetCfg";
		sheet.hidden = true;
		sheet.setAttribute("role", "dialog");
		sheet.setAttribute("aria-labelledby", "kenoBetT");
		const title = mk(doc, "h2", "lkn-autotitle", "Bet");
		title.id = "kenoBetT";
		const body = mk(doc, "div", "lkn-autobody");
		const field = mk(doc, "label", "keno-field");
		const cap = mk(doc, "span", "keno-field-t", "Type your bet");
		const input = mk(doc, "input", "keno-input");
		input.id = "kenoBetIn";
		input.type = "text";
		input.inputMode = "decimal";
		input.autocomplete = "off";
		input.spellcheck = false;
		input.maxLength = 12;
		input.setAttribute("enterkeyhint", "done");
		input.setAttribute("aria-describedby", "kenoBetRange kenoBetNote");
		const unit = mk(doc, "span", "keno-field-u");
		field.append(cap, input, unit);
		const range = mk(doc, "p", "keno-hint");
		range.id = "kenoBetRange";
		const note = mk(doc, "p", "keno-note");
		note.id = "kenoBetNote";
		note.setAttribute("aria-live", "polite");
		body.append(field, range, note);
		const row = mk(doc, "div", "lkn-autorow");
		const close = mk(doc, "button", "lkn-autoclose", "Close");
		close.type = "button";
		const go = mk(doc, "button", "lkn-autogo", "Set bet");
		go.type = "button";
		row.append(close, go);
		sheet.append(title, body, row);
		autoCfg.after(sheet);

		betVal.setAttribute("role", "button");
		betVal.tabIndex = 0;
		const labelBet = () =>
			betVal.setAttribute(
				"aria-label",
				`Bet ${fmtMicro(S.wager)}. Tap to type a bet.`,
			);
		labelBet();

		const openRung = (rung) =>
			S.picks === 0 || !host || host.wagerOpen(S.risk, S.picks, rung);
		const showRange = () => {
			const lo = stakeRungFor(0n, WAGER_LADDER, openRung);
			const hi = stakeRungFor(1n << 62n, WAGER_LADDER, openRung);
			range.textContent =
				lo && hi
					? `From ${fmtMicro(lo.stake)} to ${fmtMicro(hi.stake)}. Other amounts round down to a bet step.`
					: "No bet is open on this card right now.";
		};
		const place = () => {
			const plate = doc.querySelector("#v2 .v2-plate");
			const top = plate ? pixelRound(plate.getBoundingClientRect().bottom) : 0;
			sheet.style.setProperty("--keno-bet-t", `${Math.max(8, top + 4)}px`);
		};
		const isOpen = () => !sheet.hidden;
		const openSheet = () => {
			if (!S.canStep || isOpen()) return;
			if (!autoCfg.hidden) $("auto")?.click();
			unit.textContent = usdc() ? "USDC" : "credits";
			input.value = fmtMicro(S.wager);
			note.textContent = "";
			showRange();
			place();
			sheet.hidden = false;
			input.focus({ preventScroll: true });
			input.select();
			input.scrollIntoView?.({ block: "nearest" });
		};
		const closeSheet = (focusBack) => {
			if (!isOpen()) return;
			if (sheet.contains(doc.activeElement)) doc.activeElement.blur();
			sheet.hidden = true;
			if (focusBack) betVal.focus({ preventScroll: true });
		};
		/** Parse, land on an open rung, ask the game. Returns what happened, for the note and for tests. */
		const commit = (keyboard = false) => {
			const micro = parseStakeMicro(input.value);
			if (micro === null) {
				input.value = fmtMicro(S.wager);
				note.textContent = `Type an amount like 2.50. The bet stays ${fmtMicro(S.wager)}.`;
				input.select();
				return "invalid";
			}
			const r = stakeRungFor(micro, WAGER_LADDER, openRung);
			if (!r) {
				input.value = fmtMicro(S.wager);
				note.textContent = "No bet is open on this card right now.";
				return "none";
			}
			if (r.stake !== S.wager)
				win.dispatchEvent(
					new win.CustomEvent("swoob:set-wager", {
						detail: { micro: r.stake },
					}),
				);
			if (S.wager !== r.stake) {
				input.value = fmtMicro(S.wager);
				note.textContent = "You can change the bet between rounds.";
				return "refused";
			}
			input.value = fmtMicro(r.stake);
			if (r.how === "exact") {
				closeSheet(keyboard);
				return "set";
			}
			note.textContent =
				r.how === "min"
					? `The lowest bet is ${fmtMicro(r.stake)}. Bet set to ${fmtMicro(r.stake)}.`
					: r.how === "max"
						? `The highest bet here is ${fmtMicro(r.stake)}. Bet set to ${fmtMicro(r.stake)}.`
						: `Bets go in steps. Bet set to ${fmtMicro(r.stake)}.`;
			return r.how;
		};
		betVal.addEventListener("click", openSheet);
		betVal.addEventListener("keydown", (e) => {
			if (e.key === "Enter" || e.key === " ") {
				e.preventDefault();
				openSheet();
			}
		});
		// focus goes back to BET after a keyboard close only; a tap closes without a focus ring
		go.addEventListener("click", (e) => commit(e.detail === 0));
		close.addEventListener("click", (e) => closeSheet(e.detail === 0));
		input.addEventListener("keydown", (e) => {
			if (e.key === "Enter") {
				e.preventDefault();
				commit(true);
			}
		});
		sheet.addEventListener("keydown", (e) => {
			if (e.key === "Escape") {
				e.stopPropagation();
				closeSheet(true);
			}
		});
		new win.MutationObserver(() => {
			if (!autoCfg.hidden) closeSheet(false);
		}).observe(autoCfg, { attributes: true, attributeFilter: ["hidden"] });
		win.addEventListener("resize", () => {
			if (isOpen()) place();
		});
		win.addEventListener("swoob:ui", (e) => {
			const d = e.detail || {};
			if (d.type === "round-start") closeSheet(false);
			if (d.type !== "state") return;
			S.picks = Array.isArray(d.picks) ? d.picks.length : 0;
			S.risk = d.risk || S.risk;
			S.wager = typeof d.wager === "string" ? BigInt(d.wager) : S.wager;
			S.canStep = !!d.canStep;
			S.auto = !!d.auto;
			labelBet();
			betVal.setAttribute("aria-disabled", String(!S.canStep));
			if (!S.canStep) closeSheet(false);
			else if (isOpen()) showRange();
		});
		out.bet = { sheet, input, open: openSheet, commit, close: closeSheet };
	}

	/* the typed round count, on the Rounds caption row (one row, so the card needs no extra height) */
	const roundsSel = $("autoRounds");
	const roundsGroup = doc.querySelector('.lkn-chips[data-for="autoRounds"]');
	if (roundsSel && roundsGroup) {
		const field = mk(doc, "label", "keno-field keno-rounds");
		const cap = mk(doc, "span", "keno-field-t", "Or type a number of rounds");
		const input = mk(doc, "input", "keno-input");
		input.id = "kenoRoundsIn";
		input.type = "text";
		input.inputMode = "numeric";
		input.pattern = "[0-9]*";
		input.maxLength = AUTO_ROUNDS_DIGITS;
		input.autocomplete = "off";
		input.placeholder = `${AUTO_ROUNDS_MIN} to ${AUTO_ROUNDS_MAX}`;
		input.setAttribute("enterkeyhint", "done");
		input.setAttribute(
			"aria-label",
			`Rounds, ${AUTO_ROUNDS_MIN} to ${AUTO_ROUNDS_MAX}`,
		);
		input.setAttribute("aria-describedby", "kenoRoundsNote");
		const unit = mk(doc, "span", "keno-field-u", "rounds");
		const note = mk(doc, "span", "keno-note");
		note.id = "kenoRoundsNote";
		note.setAttribute("aria-live", "polite");
		field.append(cap, input, unit, note);
		// the note takes the unit's place, so a message never adds a row
		const setNote = (text) => {
			note.textContent = text;
			field.toggleAttribute("data-note", text !== "");
		};
		// one wrapper holds the radiogroup and the field, so the field sits on the caption row without joining the group
		const wrap = mk(doc, "div", "keno-roundsrow");
		roundsGroup.replaceWith(wrap);
		wrap.append(roundsGroup, field);
		const presets = new Set(
			[...roundsSel.options]
				.filter((o) => !o.dataset.custom)
				.map((o) => o.value),
		);
		const choose = (value) => {
			const before = roundsSel.value;
			for (const o of [...roundsSel.options])
				if (o.dataset.custom && o.value !== value) o.remove();
			if (![...roundsSel.options].some((o) => o.value === value)) {
				const o = doc.createElement("option");
				o.value = value;
				o.textContent = value;
				o.dataset.custom = "1";
				roundsSel.append(o);
			}
			roundsSel.value = value;
			// Dropping the selected custom option moves the select by itself, with no event. Compare with the
			// value from before any of that, so the card (Start label, hint, chips) hears about every net change.
			if (roundsSel.value !== before)
				roundsSel.dispatchEvent(new win.Event("change", { bubbles: true }));
		};
		const mark = () => {
			const typed = input.value !== "" && roundsSel.value === input.value;
			field.toggleAttribute("data-on", typed);
		};
		/** Apply the field: digits only, 1 to 500. Returns the round count set, or null. */
		const apply = () => {
			const raw = input.value;
			const digits = raw.replace(/\D/g, "");
			setNote(digits !== raw ? "Whole rounds only." : "");
			const n = parseRounds(digits);
			if (n === null) {
				input.value = digits.replace(/^0+/, "");
				if (roundsSel.value !== "0" && !presets.has(input.value)) choose("0");
				mark();
				return null;
			}
			if (n === AUTO_ROUNDS_MAX && digits.replace(/^0+/, "") !== String(n))
				setNote(`${AUTO_ROUNDS_MAX} rounds is the most.`);
			input.value = String(n);
			choose(String(n));
			mark();
			return n;
		};
		input.addEventListener("input", apply);
		input.addEventListener("keydown", (e) => {
			if (e.key === "Enter") {
				e.preventDefault();
				input.blur();
			}
		});
		input.addEventListener("focus", () =>
			input.scrollIntoView?.({ block: "nearest" }),
		);
		roundsSel.addEventListener("change", () => {
			if (roundsSel.value !== input.value) {
				input.value = "";
				setNote("");
			}
			mark();
		});
		win.addEventListener("swoob:ui", (e) => {
			if (e.detail?.type !== "state") return;
			input.disabled = roundsSel.disabled;
			if (roundsSel.value !== input.value && doc.activeElement !== input) {
				input.value = "";
				setNote("");
			}
			mark();
		});
		out.rounds = { input, apply };
	}
	return out;
}
