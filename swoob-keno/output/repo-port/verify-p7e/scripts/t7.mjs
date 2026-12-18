// Task 7: FIRE with the bet field open. mouse click, touch tap, programmatic click, and keyboard-less variants
import fs from "node:fs";
import { launch, open, pick, sleep, OUT } from "./lib.mjs";
const VER = process.env.VER || "new";
const b = await launch();
const all = {};
const instrument = (f) => f.evaluate(() => {
	const S = (window.__T7 = { ev: [], note: [], wagers: [] });
	addEventListener("swoob:ui", (e) => { const d = e.detail || {}; if (d.type === "state") { const last = S.wagers[S.wagers.length - 1]; if (last !== d.wager) S.wagers.push(d.wager); } else S.ev.push([Math.round(performance.now()), d.type, d.wager ?? null]); });
	const n = document.getElementById("kenoBetNote");
	const log = () => S.note.push([Math.round(performance.now()), n.textContent, n.hidden]);
	new MutationObserver(log).observe(n, { childList: true, characterData: true, subtree: true, attributes: true });
	S.noteNow = () => ({ t: Math.round(performance.now()), text: n.textContent, hidden: n.hidden });
});
try {
	for (const [w, h] of [[390, 844], [360, 664]]) {
		for (const variant of ["mouse-typed5", "touch-typed5", "prog-typed5", "mouse-samevalue", "mouse-typed5-turbo"]) {
			const { p, f, errs } = await open(b, w, h);
			await pick(f); await sleep(300);
			if (/turbo/.test(variant)) { await f.evaluate(() => document.querySelector(".keno-pace").closest("button").click()); await sleep(250); }
			await instrument(f);
			const wagerBefore = await f.evaluate(() => document.querySelector("#v2Bet .v2-bet-val").textContent);
			await f.click("#v2Bet .v2-bet-val"); await sleep(250);
			if (/typed5/.test(variant)) { await f.evaluate(() => { const i = document.getElementById("kenoBetIn"); i.select(); }); await p.keyboard.type("5"); }
			const pre = await f.evaluate(() => ({ editing: !document.getElementById("kenoBetIn").hidden, val: document.getElementById("kenoBetIn").value, note: document.getElementById("kenoBetNote").textContent }));
			const t0 = Date.now();
			if (/^mouse/.test(variant)) await f.click("#v2Fire");
			else if (/^touch/.test(variant)) await f.tap("#v2Fire");
			else await f.evaluate(() => document.getElementById("v2Fire").click());
			// sample the note every 100ms for 3.2 s
			const samples = [];
			for (let i = 0; i < 34; i++) { samples.push(await f.evaluate(() => { const n = document.getElementById("kenoBetNote"); return [Math.round(performance.now()), n.textContent, n.hidden, !document.getElementById("kenoBetIn").hidden]; })); await sleep(100); }
			// wait for the round to end
			await f.waitForFunction(() => ["settled", "idle"].includes(document.documentElement.dataset.roundState) && window.__T7.ev.some((e) => e[1] === "round-start"), { timeout: 60000 }).catch(() => {});
			await sleep(1500);
			const res = await f.evaluate(() => ({ ev: window.__T7.ev, noteLog: window.__T7.note, wagers: window.__T7.wagers, betText: document.querySelector("#v2Bet .v2-bet-val").textContent, editing: !document.getElementById("kenoBetIn").hidden, noteNow: window.__T7.noteNow(), roundState: document.documentElement.dataset.roundState }));
			const kept = samples.filter((s) => /kept/i.test(s[1]));
			const out = { variant, wagerBefore, pre, wagerEventsSeen: res.wagers, roundStartWager: res.ev.filter((e) => e[1] === "round-start"), betAfter: res.betText, fieldOpenAfter: res.editing, noteSamplesWithKept: kept.length, firstKept: kept[0]?.[1], keptFromMs: kept.length ? kept[0][0] - samples[0][0] : null, keptSpanMs: kept.length ? kept[kept.length - 1][0] - kept[0][0] + 100 : null, noteAtEnd: res.noteNow, fieldOpenDuringSamples: samples.some((s) => s[3]), noteLog: res.noteLog || res.noteLog, errs };
			out.noteLog = res.noteLog;
			all[`${w}x${h}-${variant}`] = out;
			console.log(VER, w + "x" + h, variant, "| before", wagerBefore, "| pre", JSON.stringify(pre), "| wagers", JSON.stringify(res.wagers), "| round-start wager", JSON.stringify(res.ev.filter((e) => e[1] === "round-start").map((e) => e[2])), "| bet after", res.betText, "| kept samples", kept.length, JSON.stringify(kept[0]?.[1]), "span", out.keptSpanMs, "| fieldOpenDuring", out.fieldOpenDuringSamples);
			if (variant === "mouse-typed5" && w === 390) await p.screenshot({ path: `${OUT}/t7-${VER}-after-fire.png` });
			await p.close();
		}
	}
} finally { await b.close(); }
fs.writeFileSync(`${OUT}/t7-${VER}.json`, JSON.stringify(all, null, 1));
