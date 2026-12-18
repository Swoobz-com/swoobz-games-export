// Task 6 clean: storage cleared per page. After a finished round (state "settled", nothing running) a host-limit refusal: which words?
import fs from "node:fs";
import { launch, open, pick, chip, sleep, OUT } from "./lib.mjs";
const b = await launch();
const out = {};
const init = () => {
	try { localStorage.clear(); sessionStorage.clear(); } catch {}
	const orig = EventTarget.prototype.addEventListener;
	window.__refuse = false; window.__asked = []; window.__last = null;
	EventTarget.prototype.addEventListener = function (type, fn, opts) {
		if (this === window && type === "swoob:set-wager" && typeof fn === "function") {
			const wrapped = function (e) { window.__asked.push([e.detail?.micro?.toString(), window.__refuse, document.documentElement.dataset.roundState]); if (window.__refuse) return; return fn.call(this, e); };
			return orig.call(this, type, wrapped, opts);
		}
		return orig.call(this, type, fn, opts);
	};
};
const forceCommit = (f, text) => f.evaluate((text) => { const i = document.getElementById("kenoBetIn"), v = document.querySelector("#v2Bet .v2-bet-val"); i.hidden = false; v.setAttribute("data-edit", ""); i.value = text; i.focus(); i.blur(); }, text);
const snap = (f) => f.evaluate(() => { const n = document.getElementById("kenoBetNote"); const fire = document.getElementById("v2Fire"); return { roundState: document.documentElement.dataset.roundState, note: n.textContent, noteHidden: n.hidden, fireDisabled: fire.disabled, fireAria: fire.getAttribute("aria-disabled"), decDisabled: document.getElementById("v2Dec").disabled, autoStateHidden: document.getElementById("autoState")?.hidden, asked: window.__asked.slice(-1), lastState: window.__last }; });
try {
	const { p, f } = await open(b, 390, 844, { init });
	await pick(f); await sleep(300);
	await f.evaluate(() => addEventListener("swoob:ui", (e) => { const d = e.detail || {}; if (d.type === "state") window.__last = { busy: d.busy, auto: d.auto, canStep: d.canStep, phase: d.phase }; }));
	await f.evaluate(() => document.getElementById("v2Fire").click());
	await f.waitForFunction(() => document.documentElement.dataset.roundState === "settled", { timeout: 60000 });
	const tl = [];
	for (let i = 0; i < 24; i++) { tl.push(await f.evaluate(() => [Math.round(performance.now()), document.documentElement.dataset.roundState, window.__last?.busy, window.__last?.canStep, document.getElementById("v2Fire").disabled])); await sleep(500); }
	out.timeline = tl;
	await f.evaluate(() => { window.__refuse = true; });
	await forceCommit(f, "5");
	out.hostRefusalAfterRound = await snap(f);
	await p.close();
} finally { await b.close(); }
fs.writeFileSync(`${OUT}/t6b-refusal-after-round.json`, JSON.stringify(out, null, 1));
console.log(JSON.stringify(out.timeline.filter((_, i) => i % 3 === 0)));
console.log(JSON.stringify(out.hostRefusalAfterRound));
