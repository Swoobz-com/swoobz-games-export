// Task 3 clean: storage cleared per page; sizes 360x664 and 390x844. A host refusal is forced by wrapping the game's set-wager listener.
import fs from "node:fs";
import { launch, open, pick, chip, sleep, OUT } from "./lib.mjs";
const init = () => {
	try { localStorage.clear(); sessionStorage.clear(); } catch {}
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
const forceCommit = (f, text) => f.evaluate((text) => { const i = document.getElementById("kenoBetIn"), v = document.querySelector("#v2Bet .v2-bet-val"); i.hidden = false; v.setAttribute("data-edit", ""); i.value = text; i.focus(); i.blur(); }, text);
const snap = (f) => f.evaluate(() => { const n = document.getElementById("kenoBetNote"); return { roundState: document.documentElement.dataset.roundState, note: n.hidden ? "" : n.textContent, bet: document.querySelector("#v2Bet .v2-bet-val").textContent, asked: window.__asked.slice(-1) }; });
const out = {};
const b = await launch();
try {
	for (const [w, h] of [[390, 844], [360, 664]]) {
		// 1: a round draws (host's own answer: no refusal forced, the game itself refuses a change mid-round)
		{ const { p, f } = await open(b, w, h, { init }); await pick(f); await sleep(300);
			await f.evaluate(() => document.getElementById("v2Fire").click());
			await f.waitForFunction(() => document.documentElement.dataset.roundState === "drawing", { timeout: 20000 });
			await forceCommit(f, "5"); out[`${w}x${h} drawing (game's own refusal)`] = await snap(f); await p.close(); }
		// 2: after the round settled, idle: forced host refusal
		{ const { p, f } = await open(b, w, h, { init }); await pick(f); await sleep(300);
			await f.evaluate(() => document.getElementById("v2Fire").click());
			await f.waitForFunction(() => document.documentElement.dataset.roundState === "settled", { timeout: 60000 }); await sleep(3500);
			await f.evaluate(() => { window.__refuse = true; }); await forceCommit(f, "5"); out[`${w}x${h} settled, nothing running (forced refusal)`] = await snap(f);
			// and the game's own answer in settled: not forced
			await f.evaluate(() => { window.__refuse = false; }); await sleep(2600); await forceCommit(f, "4"); out[`${w}x${h} settled (game's own answer to 4)`] = await snap(f); await p.close(); }
		// 3: autoplay running
		{ const { p, f } = await open(b, w, h, { init }); await pick(f); await sleep(300);
			await f.evaluate(() => document.getElementById("auto").click()); await sleep(400); await chip(f, "autoRounds", "10"); await sleep(250); await chip(f, "autoLoss", "off"); await sleep(250);
			await f.evaluate(() => document.getElementById("lknAutoGo").click()); await sleep(2500);
			await forceCommit(f, "5"); out[`${w}x${h} autoplay running (game's own refusal)`] = await snap(f);
			await f.evaluate(() => document.getElementById("v2Fire").click()); await sleep(500); await p.close(); }
	}
} finally { await b.close(); }
fs.writeFileSync(`${OUT}/t6c-refusal-clean.json`, JSON.stringify(out, null, 1));
for (const [k, v] of Object.entries(out)) console.log(k.padEnd(52), JSON.stringify(v));
