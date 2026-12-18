// Task 1: "Bet kept" on the real built page. env: URL0, TAG, SIZES ("390x844,360x664")
import fs from "node:fs";
import { launch, open, pick, sleep, OUT } from "./lib.mjs";
const TAG = process.env.TAG || "new";
const SIZES = (process.env.SIZES || "390x844,360x664").split(",").map((s) => s.split("x").map(Number));
const SPEEDS = (process.env.SPEEDS || "normal,turbo,instant").split(",");
const init = () => { try { localStorage.clear(); } catch {} };
const instrument = (f) => f.evaluate(() => {
	const S = (window.__K = { ev: [], note: [], setw: [], states: [] });
	addEventListener("swoob:ui", (e) => { const d = e.detail || {}; const t = Math.round(performance.now()); if (d.type === "state") { const k = [d.canStep, d.busy, d.auto, d.wager].join("/"); if (S.states[S.states.length - 1]?.[1] !== k) S.states.push([t, k]); } else S.ev.push([t, d.type, d.wager ?? null]); });
	addEventListener("swoob:set-wager", (e) => S.setw.push([Math.round(performance.now()), String(e.detail?.micro)]), true);
	const n = document.getElementById("kenoBetNote");
	let last = null;
	const log = () => { const k = n.hidden ? "" : n.textContent; if (k !== last) { S.note.push([Math.round(performance.now()), k]); last = k; } };
	new MutationObserver(log).observe(n, { childList: true, characterData: true, subtree: true, attributes: true });
	log();
});
const setSpeed = async (f, speed) => {
	const taps = speed === "instant" ? 2 : speed === "turbo" ? 1 : 0;
	for (let i = 0; i < taps; i++) { await f.evaluate(() => document.querySelector(".keno-pace").closest("button").click()); await sleep(250); }
	return f.evaluate(() => { const b = document.querySelector(".keno-pace").closest("button"); return (b.getAttribute("aria-label") || "") + "|" + b.textContent.trim(); });
};
const results = [];
const save = () => fs.writeFileSync(`${OUT}/t1-bet-kept-${TAG}.json`, JSON.stringify(results, null, 1));
const b = await launch();
try {
	for (const [w, h] of SIZES) for (const speed of SPEEDS) for (const opener of ["mouse", "touch"]) for (const variant of ["plain", "typed5"]) {
		const { p, f, errs } = await open(b, w, h, { init });
		await pick(f); await sleep(300);
		const pace = await setSpeed(f, speed);
		await instrument(f);
		const betBefore = await f.evaluate(() => document.querySelector("#v2Bet .v2-bet-val").textContent.trim());
		if (opener === "mouse") await f.click("#v2Bet .v2-bet-val"); else await f.tap("#v2Bet .v2-bet-val");
		await sleep(250);
		if (variant === "typed5") { await f.evaluate(() => document.getElementById("kenoBetIn").select()); await p.keyboard.type("5"); }
		const pre = await f.evaluate(() => ({ editing: !document.getElementById("kenoBetIn").hidden, val: document.getElementById("kenoBetIn").value }));
		const t0 = await f.evaluate(() => performance.now());
		if (opener === "mouse") await f.click("#v2Fire"); else await f.tap("#v2Fire");
		await sleep(3300);
		await f.waitForFunction(() => ["settled", "idle"].includes(document.documentElement.dataset.roundState), { timeout: 60000 }).catch(() => {});
		await sleep(600);
		const r = await f.evaluate(() => ({ ...window.__K, bet: document.querySelector("#v2Bet .v2-bet-val").textContent.trim(), editing: !document.getElementById("kenoBetIn").hidden, noteNow: document.getElementById("kenoBetNote").hidden ? "" : document.getElementById("kenoBetNote").textContent, state: document.documentElement.dataset.roundState }));
		const kept = r.note.findIndex((n) => /^Bet kept at /.test(n[1]));
		const keptAt = kept >= 0 ? r.note[kept] : null, keptEnd = kept >= 0 ? r.note[kept + 1] : null;
		const rs = r.ev.filter((e) => e[1] === "round-start");
		const out = { w, h, speed, pace, opener, variant, betBefore, pre, keptText: keptAt?.[1] ?? null, appearsMs: keptAt ? Math.round(keptAt[0] - t0) : null, staysMs: keptAt && keptEnd ? keptEnd[0] - keptAt[0] : null, noteLog: r.note.map((n) => [Math.round(n[0] - t0), n[1]]), roundStarts: rs.length, roundStartWagers: rs.map((e) => e[2]), setWagerRequests: r.setw, wagerStates: [...new Set(r.states.map((s) => s[1].split("/")[3]))], betAfter: r.bet, fieldOpenAfter: r.editing, noteAtEnd: r.noteNow, finalState: r.state, errs };
		results.push(out); save();
		const ok = keptAt && /Bet kept at 1\.00/.test(keptAt[1]) && out.staysMs >= 2300 && out.staysMs <= 2500 && rs.length === 1 && out.setWagerRequests.length === 0 && out.betAfter === betBefore && out.wagerStates.length === 1 && out.wagerStates[0] === "1000000" && errs.length === 0;
		console.log(ok ? "OK  " : "BAD ", w + "x" + h, speed, opener, variant, "| pre", JSON.stringify(pre), "| kept", JSON.stringify(out.keptText), "at", out.appearsMs, "stays", out.staysMs, "| starts", rs.length, "wagers", JSON.stringify(out.roundStartWagers), "| setw", out.setWagerRequests.length, "| bet", betBefore, "->", out.betAfter, "| errs", errs.length);
		await p.close();
	}
} finally { await b.close(); }
