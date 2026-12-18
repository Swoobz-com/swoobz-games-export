/**
 * SWOOB KENO round state machine, host edition. Built into public/originals/keno/js/round-host.js
 * by build-presentation.mjs in place of the frozen js/round.js, with the same exported API.
 *
 * The game never mints a seed and never computes a payout here. commit() asks the host page for
 * the round over the bridge (window.kenoHost, keno-host-bridge-source.ts) and shows what the host
 * returns: a USDC round the transport verified against its signed receipt, or a practice round
 * from the host's practice seeds. The frozen pay table only cross-checks the host's figures; a
 * disagreement is reported to the host as a diagnostic, never corrected here.
 *
 * phases: pick, draw, settled, pick ...
 */
import * as M from "./math.js";

export const TAG = `SWOOBKENO:${M.BOARD_SIZE}/${M.DRAW_COUNT}:classic`;
/** The display starts at zero until the host sends the balance it owns. */
export const INITIAL_BALANCE = 0n;
export const WAGER_LADDER = Object.freeze([
	100_000n,
	250_000n,
	500_000n,
	1_000_000n,
	2_000_000n,
	5_000_000n,
	10_000_000n,
	25_000_000n,
	50_000_000n,
	100_000_000n,
]);
export const MAX_HISTORY = 10;

const host = () => {
	const bridge = window.kenoHost;
	if (!bridge) throw new Error("keno host bridge is missing");
	return bridge;
};

const sameNumbers = (a, b) =>
	a.length === b.length && a.every((value, index) => value === b[index]);

/** Shape checks on the host's playback; money values stay exactly what the host sent. */
function readPlayback(playback, expected) {
	const drawn = playback.drawn;
	if (
		!Array.isArray(drawn) ||
		drawn.length !== M.DRAW_COUNT ||
		new Set(drawn).size !== M.DRAW_COUNT ||
		drawn.some((n) => !Number.isInteger(n) || n < 0 || n >= M.BOARD_SIZE)
	)
		throw new Error("host draw is malformed");
	if (
		playback.risk !== expected.risk ||
		!sameNumbers(playback.picks, expected.picks) ||
		BigInt(playback.stakeMicro) !== expected.wager
	)
		throw new Error("host round is not the round that was asked for");
	const hits = M.countHits(expected.picks, drawn);
	const multBps = BigInt(playback.multiplierBps);
	const payout = BigInt(playback.payoutMicro);
	const agrees =
		hits === playback.hits &&
		multBps === M.multiplierBps(expected.picks.length, hits, expected.risk) &&
		payout ===
			M.settlePayout(
				expected.wager,
				expected.picks.length,
				hits,
				expected.risk,
			);
	if (!agrees)
		host().diagnostic("frozen pay table disagrees with the host round");
	return {
		drawn: drawn.slice(),
		hits: playback.hits,
		multBps,
		payout,
		openingBalance: BigInt(playback.openingBalanceMicro),
		closingBalance: BigInt(playback.balanceMicro),
		sessionNonce: playback.nonce,
	};
}

export function createRound(opts = {}) {
	const risk0 = opts.risk === undefined ? M.DEFAULT_RISK : opts.risk;
	M.assertRisk(risk0);
	const state = {
		phase: "pick",
		balance: INITIAL_BALANCE,
		wager: WAGER_LADDER.includes(opts.wager) ? opts.wager : WAGER_LADDER[3],
		risk: risk0,
		picks: [],
		nonce: 0,
		clientSeed: "",
		serverSeedHex: null,
		serverSeedHashHex: null,
		outcome: null,
		history: [],
	};
	let connected = false;
	let pending = null;
	const listeners = new Set();
	const snapshot = () => ({
		...state,
		picks: state.picks.slice(),
		history: state.history.slice(),
	});
	let lastRow = "";
	const reportRow = () => {
		const row = `${state.risk}:${state.picks.length}`;
		if (row === lastRow) return;
		lastRow = row;
		host().row(state.risk, state.picks.length);
	};
	/** The host's stake limits for this card; it is lowered to the highest open rung, never raised. */
	const fitWager = () => {
		if (state.phase !== "pick" || state.picks.length === 0) return;
		if (host().wagerOpen(state.risk, state.picks.length, state.wager)) return;
		let best = null;
		for (const rung of WAGER_LADDER)
			if (
				rung < state.wager &&
				host().wagerOpen(state.risk, state.picks.length, rung)
			)
				best = rung;
		if (best !== null) state.wager = best;
	};
	const emit = () => {
		fitWager();
		reportRow();
		const view = snapshot();
		for (const fn of listeners) fn(view);
	};

	const api = {
		subscribe(fn) {
			listeners.add(fn);
			fn(snapshot());
			return () => listeners.delete(fn);
		},
		get() {
			return snapshot();
		},
		async ready() {
			const first = await host().ready();
			state.balance = first;
			connected = true;
			host().onBalance((balance) => {
				if (state.phase !== "pick") return;
				state.balance = balance;
				emit();
			});
			host().onLimits(() => emit());
			emit();
		},

		togglePick(n) {
			if (state.phase !== "pick") return false;
			if (!Number.isInteger(n) || n < 0 || n >= M.BOARD_SIZE) return false;
			const i = state.picks.indexOf(n);
			if (i >= 0) state.picks.splice(i, 1);
			else if (state.picks.length < M.MAX_PICKS) state.picks.push(n);
			else return false;
			emit();
			return true;
		},
		setPicks(arr) {
			if (state.phase !== "pick") return false;
			M.assertPickSet(arr);
			state.picks = arr.slice();
			emit();
			return true;
		},
		clearPicks() {
			if (state.phase !== "pick") return false;
			state.picks = [];
			emit();
			return true;
		},
		/** Presentation only: WHICH numbers are picked cannot move EV. */
		quickPick(count, rng = Math.random) {
			if (state.phase !== "pick") return false;
			M.assertPicks(count);
			const pool = Array.from({ length: M.BOARD_SIZE }, (_, i) => i);
			for (let i = pool.length - 1; i > 0; i--) {
				const j = Math.floor(rng() * (i + 1));
				[pool[i], pool[j]] = [pool[j], pool[i]];
			}
			state.picks = pool.slice(0, count).sort((a, b) => a - b);
			emit();
			return true;
		},
		setWager(micro) {
			if (state.phase !== "pick") return false;
			if (typeof micro !== "bigint" || !WAGER_LADDER.includes(micro))
				return false;
			if (
				state.picks.length > 0 &&
				!host().wagerOpen(state.risk, state.picks.length, micro)
			)
				return false;
			state.wager = micro;
			emit();
			return true;
		},
		setRisk(risk) {
			M.assertRisk(risk);
			if (state.phase !== "pick") return false;
			state.risk = risk;
			emit();
			return true;
		},
		/** The host's session client makes every client seed; the game has none to set. */
		setClientSeed() {
			return false;
		},

		canCommit() {
			return (
				connected &&
				state.phase === "pick" &&
				state.picks.length >= M.MIN_PICKS &&
				state.wager > 0n &&
				state.wager <= state.balance &&
				host().wagerOpen(state.risk, state.picks.length, state.wager)
			);
		},

		/** Debit for display, then ask the host for the round. A refusal restores the card. */
		async commit() {
			if (!api.canCommit()) throw new Error("cannot commit");
			M.assertPickSet(state.picks);
			state.phase = "draw";
			const balanceBefore = state.balance;
			state.balance -= state.wager;
			const picks = state.picks.slice().sort((a, b) => a - b);
			const expected = { risk: state.risk, picks, wager: state.wager };
			let shown;
			try {
				const playback = await host().requestRound(
					expected.risk,
					picks,
					expected.wager,
				);
				shown = readPlayback(playback, expected);
			} catch (error) {
				state.phase = "pick";
				state.balance = balanceBefore;
				emit();
				throw error;
			}
			state.balance = shown.openingBalance;
			pending = shown;
			state.outcome = Object.freeze({
				nonce: state.nonce,
				sessionNonce: shown.sessionNonce,
				clientSeed: "",
				serverSeedHex: null,
				serverSeedHashHex: null,
				roundKeyHex: null,
				tag: TAG,
				boardSize: M.BOARD_SIZE,
				count: M.DRAW_COUNT,
				picks,
				drawn: shown.drawn,
				hits: shown.hits,
				risk: expected.risk,
				multBps: shown.multBps,
				wager: expected.wager,
				payout: shown.payout,
				settled: false,
			});
			emit();
			return state.outcome;
		},

		/** Credit exactly once, with the balance the host reported for this round. */
		async settle() {
			if (state.phase !== "draw" || !state.outcome)
				throw new Error("nothing to settle");
			state.phase = "settled";
			state.balance = pending.closingBalance;
			pending = null;
			state.outcome = Object.freeze({ ...state.outcome, settled: true });
			state.history.unshift(state.outcome);
			if (state.history.length > MAX_HISTORY)
				state.history.length = MAX_HISTORY;
			state.nonce += 1;
			emit();
			return state.outcome;
		},

		/** Back to picking; keeps picks. The host hears that the round finished showing. */
		next() {
			if (state.phase !== "settled") return false;
			state.phase = "pick";
			state.outcome = null;
			emit();
			host().revealed();
			return true;
		},
	};
	return api;
}

/** Fill the Fair Check sheet (#receipt) with the host's checked view, as label and value lines. */
export async function renderFairCheck(node) {
	if (!node) return;
	node.textContent = "Checking...";
	try {
		const view = await host().fairCheck();
		node.textContent = view.lines
			.map((line) => `${line.label.padEnd(13)}${line.value}`)
			.join("\n");
	} catch {
		node.textContent =
			"The fairness check could not load. Close this sheet and open it again.";
	}
}
