// Task 6: refusal note wording in the built page. A "host refusal" is forced by wrapping the game's own swoob:set-wager listener (a flag makes it ignore the request)
import fs from "node:fs";
import { launch, open, pick, chip, sleep, OUT } from "./lib.mjs";
const b = await launch();
const out = {};
const init = () => {
	const orig = EventTarget.prototype.addEventListener;
	window.__refuse = false; window.__asked = [];
	EventTarget.prototype.addEventListener = function (type, fn, opts) {
		if (this === window && type === "swoob:set-wager" && typeof fn === "function") {
			const wrapped = function (e) { window.__asked.push([e.detail?.micro?.toString(), window.__refuse, document.documentElement.dataset.roundState]); if (window.__refuse) return; return fn.call(this, e); };
			return orig.call(this, type, wrapped, opts);
		}
		return orig.call(this, type, fn, opts);
	};
};
const state = (f) => f.evaluate(() => ({ roundState: document.documentElement.dataset.roundState, note: document.getElementById("kenoBetNote").textContent, noteHidden: document.getElementById("kenoBetNote").hidden, betShown: document.querySelector("#v2Bet .v2-bet-val").textContent, asked: window.__asked.slice(-2) }));
const forceCommit = (f, text) => f.evaluate((text) => {
	const i = document.getElementById("kenoBetIn"), v = document.querySelector("#v2Bet .v2-bet-val");
	i.hidden = false; v.setAttribute("data-edit", ""); i.value = text; i.focus();
	i.blur(); // blur -> commit() of the built console
}, text);
const fresh = async () => { const o = await open(b, 390, 844, { init }); await pick(o.f); await sleep(300); return o; };
try {
	// A: idle, the game refuses for its own reasons (limits)
	{ const { p, f } = await fresh(); await f.evaluate(() => { window.__refuse = true; }); await forceCommit(f, "5"); out.A_idle_refused = await state(f); await p.close(); }
	// A2: idle, the refusal works as a real veto of a legal bet (control): without refusal the note is empty and bet is set
	{ const { p, f } = await fresh(); await forceCommit(f, "5"); out.A2_idle_control_accepted = await state(f); await p.close(); }
	// B: a round on screen (drawing, then settled)
	{ const { p, f } = await fresh(); await f.evaluate(() => document.getElementById("v2Fire").click());
		for (let i = 0; i < 60; i++) { await sleep(150); const rs = await f.evaluate(() => document.documentElement.dataset.roundState); if (rs === "drawing") break; }
		await forceCommit(f, "5"); out.B_drawing = await state(f);
		await sleep(2800);
		for (let i = 0; i < 80; i++) { const rs = await f.evaluate(() => document.documentElement.dataset.roundState); if (rs !== "drawing") break; await sleep(250); }
		await sleep(2600); // let the first note clear
		out.B_afterDrawing_roundState = await f.evaluate(() => document.documentElement.dataset.roundState);
		await forceCommit(f, "4"); out.B_settledOrIdle = await state(f);
		// then the host-limit refusal after the round (settled/idle)
		await sleep(2600);
		await f.evaluate(() => { window.__refuse = true; }); await forceCommit(f, "3"); out.B2_after_round_host_refusal = await state(f);
		await p.close(); }
	// D: autoplay running
	{ const { p, f } = await fresh(); await f.evaluate(() => document.getElementById("auto").click()); await sleep(400); await chip(f, "autoRounds", "10"); await sleep(250);
		await f.evaluate(() => document.getElementById("lknAutoGo").click()); await sleep(2500);
		await forceCommit(f, "5"); out.D_auto = await state(f); out.D_autoState = await f.evaluate(() => document.getElementById("autoState")?.textContent);
		await f.evaluate(() => document.getElementById("v2Fire").click()); await sleep(500); await p.close(); }
	// E: after autoplay stopped and idle again: host refusal -> neutral
	{ const { p, f } = await fresh(); await f.evaluate(() => document.getElementById("auto").click()); await sleep(400); await chip(f, "autoRounds", "10"); await sleep(250);
		await f.evaluate(() => document.getElementById("lknAutoGo").click()); await sleep(1500);
		await f.evaluate(() => document.getElementById("v2Fire").click()); // STOP
		for (let i = 0; i < 80; i++) { const rs = await f.evaluate(() => [document.documentElement.dataset.roundState, document.getElementById("autoState")?.hidden]); await sleep(300); if (rs[0] === "settled" || rs[0] === "idle") { if (i > 3) break; } }
		await sleep(3000);
		await f.evaluate(() => { window.__refuse = true; }); await forceCommit(f, "5"); out.E_after_stop_refusal = await state(f); await p.close(); }
} finally { await b.close(); }
fs.writeFileSync(`${OUT}/t6-refusal.json`, JSON.stringify(out, null, 1));
for (const [k, v] of Object.entries(out)) console.log(k, JSON.stringify(v));
