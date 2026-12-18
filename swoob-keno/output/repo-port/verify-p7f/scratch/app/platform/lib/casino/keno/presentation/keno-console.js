/**
 * SWOOB KENO bet console additions for the Swoobz host. Built into
 * public/originals/keno/js/keno-console.js by build-presentation.mjs; game.js, v2.js and
 * look-n.js reach it through anchored edits.
 *
 *   speed      Normal, Turbo, Instant on the TURBO control (createPace). A change made while a
 *              round shows waits for that round's rearm, so autoplay picks it up next round.
 *   typed bet  tap the BET value: it turns into a field in the bar, in place (no sheet); type an
 *              amount (parseStakeMicro, stakeRungFor), Enter, leaving the field or a stepper sets it,
 *              Escape keeps the last bet. The amount
 *              becomes a bigint in micro units and lands on a ladder rung the host has open.
 *   rounds     a typed autoplay round count next to the presets (parseRounds).
 *   loss limit Off is a real choice (lossLimitMicro, lossLimitReached).
 *   the wheel  one turn on every single fire, a steady turn through an autoplay run (createWheelSpin).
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

/** How long the one line over the bet bar ("Rounded down to 5.00") stays before it clears: the same for every note. */
export const BET_NOTE_MS = 2400;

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

/**
 * A run is 1 to 100 rounds (owner ruling in chat, 2026-11-11): the typed field holds a higher number at 100, and the
 * built autoplay loop in game.js holds any count it is handed at 100 too, so no path runs more.
 */
export const AUTO_ROUNDS_MIN = 1;
export const AUTO_ROUNDS_MAX = 100;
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
 * so Normal reads 1 of 3, Instant 3 of 3), the chosen speed, and under it what the next tap gives
 * ("next: Instant"), so Instant is named before anyone reaches it. Its accessible name and its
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
	button.innerHTML = `<span class="keno-pace"><small>Speed</small><span class="keno-pips" aria-hidden="true">${pips}</span><b>${PACE_LABEL[chosen]}</b><span class="keno-next">next: ${PACE_LABEL[nextPace(chosen)]}</span></span>`;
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

/** One full turn of the FIRE wheel per single fire: the same duration and curve for every round. */
export const WHEEL_SPIN_MS = 640;
/** While an autoplay run is active the wheel turns at one steady pace: one turn in this many ms. */
export const WHEEL_RUN_TURN_MS = 900;
/**
 * The wheel comes to rest at a whole turn only. The art (nau-fire-wheel.webp) has ten handles but is not ten-fold
 * symmetric, so a rest at another multiple of 36 degrees looks slightly different from the untouched wheel; a whole
 * turn is pixel-identical to it.
 */
export const WHEEL_REST_DEG = 360;
/** The run speeds up over a quarter turn, ending at the run's pace (end slope 2: 2 x 90 / 450 = 360 / 900 degrees per ms). */
const WHEEL_SPINUP_MS = 450;
const WHEEL_SPINUP_DEG = 90;
/**
 * When a run ends (or STOP is tapped) the wheel coasts at least half a turn, to the next whole turn: 180 to 540 degrees.
 * COAST_EASE starts at slope 1.5 with no deceleration yet (speed falls as 1 - t squared, never below zero), and the
 * coast lasts 1.5 x distance / pace, so it leaves at exactly the run's pace: no speed jump, no backward frame.
 * Its length depends only on the wheel's angle, never on a bet or a result (RG-C5); it is under WHEEL_COAST_MAX_MS.
 */
const WHEEL_COAST_MIN_DEG = 180;
const COAST_START_SLOPE = 1.5;
const COAST_EASE = "cubic-bezier(0.333333, 0.5, 0.666667, 1)";
/** The longest coast from the run's pace: 540 degrees at 1.5 x 900 / 360 ms a degree. A STOP in the speed-up adds the rest of it (under 450 ms). */
export const WHEEL_COAST_MAX_MS =
	((WHEEL_COAST_MIN_DEG + 360) * COAST_START_SLOPE * WHEEL_RUN_TURN_MS) / 360;
const SHOT_EASE = "cubic-bezier(0.3, 0.1, 0.2, 1)"; // from rest: the same curve as the CSS turn
const MOVING_EASE = "cubic-bezier(0.25, 0.5, 0.5, 1)"; // already turning: starts at speed, eases out
const SPINUP_EASE = "cubic-bezier(0.5, 0, 0.75, 0.5)"; // eases in, ends at speed

/** The next whole turn at or after `deg` (deg >= 0); `deg - r` is an exact whole multiple, so the rest is exact too. */
const nextRest = (deg) => {
	const r = deg % WHEEL_REST_DEG;
	return r === 0 ? deg : deg - r + WHEEL_REST_DEG;
};
/** A coast of `deg` degrees in ms (a fraction is fine for an animation): it leaves at the run's pace (see COAST_EASE). */
const coastMs = (deg) => (deg * COAST_START_SLOPE * WHEEL_RUN_TURN_MS) / 360;

/**
 * The FIRE wheel (look N paints it as #v2Fire::after).
 *   spin()  a fire: one turn. A fire while the wheel still turns carries on from where the wheel is
 *           (one more turn, starting at speed) instead of snapping back to zero. During a run it
 *           only counts: the run's turning goes on.
 *   run()   an autoplay run started: the wheel speeds up over a quarter turn and then turns at one
 *           steady pace (WHEEL_RUN_TURN_MS a turn) with no standstill between rounds.
 *   stop()  the run ended or STOP was tapped: the wheel coasts to rest at a whole turn, leaving at the run's pace.
 * Every motion ends at a whole turn and is then dropped, so the wheel at rest is the untouched wheel.
 * The motion is the `rotate` of the pseudo-element through the Web Animations API (compositor, no
 * layout). Every duration and curve is a module constant, the same for every round, bet and
 * result (RG-C5). Reduced motion (the OS setting, or CALM: html[data-rm="1"]) gets no motion at all, also when it
 * turns on while the wheel turns.
 * A browser that cannot animate a pseudo-element falls back to the CSS turns: data-spin a / b
 * (one turn, restarted by the flip) and "run" (a steady turn while a run is active).
 * data-spins counts the fires either way.
 */
export function createWheelSpin(el) {
	let n = 0;
	let running = false;
	let live = []; // [{ anim, from, to }], later entries take over from earlier ones
	const win = el.ownerDocument?.defaultView;
	const root = el.ownerDocument?.documentElement;
	const waapi =
		typeof el.animate === "function" &&
		typeof win?.KeyframeEffect === "function" &&
		"pseudoElement" in win.KeyframeEffect.prototype;
	el.style.setProperty("--keno-wheel-spin-ms", `${WHEEL_SPIN_MS}ms`);
	el.style.setProperty("--keno-wheel-run-ms", `${WHEEL_RUN_TURN_MS}ms`);
	const still = () =>
		root?.dataset.rm === "1" ||
		!!win?.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
	/** The wheel's angle now, read from the animations' own progress (0 to 360). */
	const angle = () => {
		let deg = 0;
		for (const s of live) {
			const p = s.anim.effect?.getComputedTiming?.().progress;
			if (typeof p === "number") deg = s.from + (s.to - s.from) * p;
		}
		return ((deg % 360) + 360) % 360;
	};
	const moving = () => live.some((s) => s.anim.playState === "running");
	let spinup = null; // the run's speed-up segment while a run that started from rest has it
	const make = ({ from, to, ms, ease, delay = 0, loop = false }, start) => {
		const anim = el.animate(
			[{ rotate: `${from}deg` }, { rotate: `${to}deg` }],
			{
				pseudoElement: "::after",
				duration: ms,
				easing: ease,
				delay,
				iterations: loop ? Infinity : 1,
				fill: loop ? "none" : "forwards",
			},
		);
		if (typeof start === "number") anim.startTime = start;
		return { from, to, anim };
	};
	const halt = () => {
		for (const s of live) s.anim.cancel();
		live = [];
		spinup = null;
	};
	// the last motion ends on a whole turn; dropping it then leaves the wheel with no rotate at all, exactly the untouched wheel
	const settle = () => {
		const last = live.at(-1);
		if (last && last.to % WHEEL_REST_DEG === 0)
			last.anim.onfinish = () => {
				if (live.at(-1) === last) halt();
			};
	};
	const play = (segments) => {
		for (const s of live) s.anim.cancel();
		// `from` is the angle at the timeline's current time (the frame on screen); starting the new motion at that same
		// time keeps it moving on the very next frame instead of holding one frame while the animation waits to start
		const now = el.ownerDocument?.timeline?.currentTime;
		live = segments.map((s) => make(s, now));
		spinup = null;
		settle();
	};
	// reduced motion switched on mid-turn (the OS setting, or CALM: html[data-rm]) stops the wheel at once, at rest
	const calm = () => {
		if (still()) halt();
	};
	win
		?.matchMedia?.("(prefers-reduced-motion: reduce)")
		?.addEventListener?.("change", calm);
	if (root && typeof win?.MutationObserver === "function")
		new win.MutationObserver(calm).observe(root, {
			attributes: true,
			attributeFilter: ["data-rm"],
		});
	return {
		spin() {
			n += 1;
			el.dataset.spins = String(n);
			if (running) return n;
			if (!waapi) {
				el.dataset.spin = n % 2 === 1 ? "a" : "b";
				return n;
			}
			if (still()) {
				halt();
				return n;
			}
			const from = angle();
			const turning = moving();
			const to = nextRest(from + 360);
			el.dataset.wheel = "turn";
			// from rest this is one turn in WHEEL_SPIN_MS; from a turning wheel it is up to two turns, at the same start speed
			play([
				{
					from,
					to,
					ms: (WHEEL_SPIN_MS * (to - from)) / 360,
					ease: turning ? MOVING_EASE : SHOT_EASE,
				},
			]);
			return n;
		},
		run() {
			if (running) return;
			running = true;
			if (!waapi) {
				el.dataset.spin = "run";
				return;
			}
			if (still()) {
				halt();
				return;
			}
			const from = angle();
			el.dataset.wheel = "run";
			// already turning: straight into the steady pace; from rest: a quarter turn to reach it
			const lead = moving() ? 0 : WHEEL_SPINUP_DEG;
			play([
				...(lead
					? [
							{
								from,
								to: from + lead,
								ms: WHEEL_SPINUP_MS,
								ease: SPINUP_EASE,
							},
						]
					: []),
				{
					from: from + lead,
					to: from + lead + 360,
					ms: WHEEL_RUN_TURN_MS,
					ease: "linear",
					delay: lead ? WHEEL_SPINUP_MS : 0,
					loop: true,
				},
			]);
			if (lead) spinup = live[0];
		},
		stop() {
			if (!running) return;
			running = false;
			if (!waapi) {
				if (el.dataset.spin === "run") delete el.dataset.spin;
				return;
			}
			// nothing turns (reduced motion stopped the run's turning): the wheel already rests at 0 degrees, there is nothing to coast
			if (still() || !moving()) {
				halt();
				return;
			}
			el.dataset.wheel = "coast";
			// STOP during the speed-up: the speed-up runs to its end (where it reaches the run's pace) and the coast takes over
			// there, so the wheel never jumps to the pace early
			const up = spinup;
			if (up && up.anim.playState === "running" && live[0] === up) {
				for (const s of live.slice(1)) s.anim.cancel();
				const to = nextRest(up.to + WHEEL_COAST_MIN_DEG);
				live = [
					up,
					make(
						{
							from: up.to,
							to,
							ms: coastMs(to - up.to),
							ease: COAST_EASE,
							delay: WHEEL_SPINUP_MS,
						},
						up.anim.startTime,
					),
				];
				spinup = null;
				settle();
				return;
			}
			const from = angle();
			const to = nextRest(from + WHEEL_COAST_MIN_DEG);
			play([{ from, to, ms: coastMs(to - from), ease: COAST_EASE }]);
		},
		running: () => running,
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
	const S = {
		picks: 0,
		risk: "classic",
		wager: WAGER_LADDER[3],
		canStep: false,
		auto: false,
		busy: false,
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

	/* the loss limit starts as Off (owner ruling, 2026-11-10). A select left with no valid choice falls back to Off, never to a limit. */
	const lossSel = $("autoLoss");
	if (
		lossSel &&
		lossLimitMicro(lossSel.value, MICRO_PER_UNIT) === undefined &&
		[...lossSel.options].some((o) => o.value === LOSS_OFF)
	) {
		lossSel.value = LOSS_OFF;
		lossSel.dispatchEvent(new win.Event("change", { bubbles: true }));
	}

	/* the wheel: one turn on every single fire; during an autoplay run it keeps turning until the run ends or STOP is tapped (owner ruling, 2026-11-10) */
	const fire = $("v2Fire");
	if (fire) {
		const wheel = createWheelSpin(fire);
		out.wheel = wheel;
		let autoOn = false;
		win.addEventListener("swoob:ui", (e) => {
			const d = e.detail || {};
			if (d.type === "round-start") {
				// a round inside a run: the run's turning goes on (and picks up again if a refused STOP tap eased it out)
				if (autoOn && !wheel.running()) wheel.run();
				wheel.spin();
			} else if (d.type === "state" && !!d.auto !== autoOn) {
				autoOn = !!d.auto;
				if (autoOn) wheel.run();
				else wheel.stop();
			}
		});
		// STOP: FIRE during a run clicks the game's #play, which stops the run before its next round, so the wheel eases out now.
		// Read in the capture phase, before the game's own listener changes the run, and like game.js a click that follows
		// its own press is not a second tap (the press that STARTS a run must not stop the wheel on its click).
		const play = $("play");
		if (play) {
			let pressed = false;
			win.addEventListener(
				"pointerdown",
				(e) => {
					if (!play.contains(e.target) || play.disabled) return;
					pressed = true;
					if (autoOn) wheel.stop();
				},
				true,
			);
			win.addEventListener(
				"click",
				(e) => {
					if (!play.contains(e.target)) return;
					const afterPress = pressed && e.detail > 0;
					pressed = false;
					if (!afterPress && autoOn && !play.disabled) wheel.stop();
				},
				true,
			);
		}
	}

	/* the typed bet: the BET value in the bet bar turns into a field in place (no sheet) */
	const bar = $("v2Bet");
	const betVal = doc.querySelector("#v2Bet .v2-bet-val");
	if (bar && betVal) {
		const input = mk(doc, "input", "keno-betin");
		input.id = "kenoBetIn";
		input.type = "text";
		input.inputMode = "decimal";
		input.autocomplete = "off";
		input.spellcheck = false;
		input.maxLength = 12;
		input.hidden = true;
		input.setAttribute("enterkeyhint", "done");
		input.setAttribute("aria-label", "Bet amount");
		input.setAttribute("aria-describedby", "kenoBetNote");
		betVal.append(input);
		// one short line over the bar's top rim: the range while typing, then what happened; it clears by itself
		const note = mk(doc, "p", "keno-betnote");
		note.id = "kenoBetNote";
		note.setAttribute("role", "status");
		note.setAttribute("aria-live", "polite");
		note.hidden = true;
		bar.append(note);
		let noteTimer = 0;
		const say = (text, stay = false) => {
			win.clearTimeout(noteTimer);
			note.textContent = text;
			note.hidden = text === "";
			if (text !== "" && !stay)
				noteTimer = win.setTimeout(() => say(""), BET_NOTE_MS);
		};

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
		const range = () => {
			const lo = stakeRungFor(0n, WAGER_LADDER, openRung);
			const hi = stakeRungFor(1n << 62n, WAGER_LADDER, openRung);
			return lo && hi
				? `${fmtMicro(lo.stake)} to ${fmtMicro(hi.stake)}`
				: "No bet open right now";
		};
		const editing = () => !input.hidden;
		/** The steppers locked while the field was open. The game sends that lock just before round-start, so FIRE finds the field already closed. */
		let lockedOpen = false;
		const close = () => {
			input.hidden = true;
			betVal.removeAttribute("data-edit");
			if (doc.activeElement === input) input.blur();
		};
		const open = () => {
			if (!S.canStep || editing()) return;
			input.value = fmtMicro(S.wager);
			input.hidden = false;
			betVal.setAttribute("data-edit", "");
			say(range(), true);
			input.focus({ preventScroll: true });
			input.select();
		};
		/**
		 * A round is in progress or an autoplay run is active: what the console heard, or a draw the game marks on <html>
		 * right now. "settled" alone is not a round in progress: the page keeps it after a finished round with nothing running.
		 */
		const roundOn = () =>
			S.busy || S.auto || doc.documentElement.dataset.roundState === "drawing";
		/** Escape, a lock or a round start: the last bet stays, nothing is asked. */
		const cancel = () => {
			if (!editing()) return;
			close();
			say("");
		};
		/** The amount the last commit read from the field, in micro units (bigint), or null: for tests, which pin it exactly. */
		let lastTyped = null;
		/** Parse, land on an open rung, ask the game, close. Returns what happened, for the note and for tests. */
		const commit = () => {
			if (!editing()) return "closed";
			const typed = input.value;
			close();
			const micro = parseStakeMicro(typed);
			lastTyped = micro;
			if (micro === null) {
				say("Type an amount like 2.50");
				return "invalid";
			}
			const r = stakeRungFor(micro, WAGER_LADDER, openRung);
			if (!r) {
				say("No bet open right now");
				return "none";
			}
			if (r.stake !== S.wager)
				win.dispatchEvent(
					new win.CustomEvent("swoob:set-wager", {
						detail: { micro: r.stake },
					}),
				);
			if (S.wager !== r.stake) {
				say(
					roundOn()
						? "Change it between rounds"
						: "That bet is not open right now",
				);
				return "refused";
			}
			say(
				r.how === "exact"
					? ""
					: r.how === "min"
						? `Lowest bet is ${fmtMicro(r.stake)}`
						: r.how === "max"
							? `Highest here is ${fmtMicro(r.stake)}`
							: `Rounded down to ${fmtMicro(r.stake)}`,
			);
			return r.how === "exact" ? "set" : r.how;
		};
		betVal.addEventListener("click", (e) => {
			if (e.target !== input) open();
		});
		betVal.addEventListener("keydown", (e) => {
			if (e.target === input) return;
			if (e.key === "Enter" || e.key === " ") {
				e.preventDefault();
				open();
			}
		});
		input.addEventListener("keydown", (e) => {
			if (e.key === "Enter") {
				e.preventDefault();
				commit();
				betVal.focus({ preventScroll: true });
			} else if (e.key === "Escape") {
				e.preventDefault();
				e.stopPropagation();
				cancel();
				betVal.focus({ preventScroll: true });
			}
		});
		input.addEventListener("blur", () => {
			if (editing()) commit();
		});
		// a stepper tap commits the typed amount first, so the step starts from it
		for (const id of ["v2Dec", "v2Inc"])
			$(id)?.addEventListener("pointerdown", () => commit(), true);
		win.addEventListener("swoob:ui", (e) => {
			const d = e.detail || {};
			// FIRE with the field open: the round plays at the bet in force, and the line says so. The game locks the
			// steppers (a state with canStep false) just before round-start, so the field may already be closed by then.
			if (d.type === "round-start") {
				const wasOpen = editing() || lockedOpen;
				lockedOpen = false;
				if (wasOpen) {
					close();
					say(`Bet kept at ${fmtMicro(S.wager)}`);
				}
			}
			if (d.type !== "state") return;
			S.picks = Array.isArray(d.picks) ? d.picks.length : 0;
			S.risk = d.risk || S.risk;
			S.wager = typeof d.wager === "string" ? BigInt(d.wager) : S.wager;
			S.canStep = !!d.canStep;
			S.auto = !!d.auto;
			S.busy = !!d.busy;
			labelBet();
			betVal.setAttribute("aria-disabled", String(!S.canStep));
			if (S.canStep) lockedOpen = false;
			else {
				if (editing()) lockedOpen = true;
				cancel();
			}
		});
		out.bet = {
			input,
			note,
			open,
			commit,
			cancel,
			editing,
			typed: () => lastTyped,
		};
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
		// the unit next to the field reads "round" for one round; screen readers hear it with the field
		input.setAttribute("aria-describedby", "kenoRoundsUnit kenoRoundsNote");
		const unit = mk(doc, "span", "keno-field-u", "rounds");
		unit.id = "kenoRoundsUnit";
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
			unit.textContent = input.value === "1" ? "round" : "rounds";
		};
		/** Apply the field: digits only, 1 to AUTO_ROUNDS_MAX. Returns the round count set, or null. */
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
