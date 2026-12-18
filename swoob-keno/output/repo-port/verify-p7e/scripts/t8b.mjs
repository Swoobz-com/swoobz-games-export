// Task 8: reduced motion (OS flag + CALM button, before and during a run) and a hidden tab. env: URL0
import fs from "node:fs";
import { puppeteer, open, pick, chip, sleep, OUT } from "./lib.mjs";
const init = () => { try { localStorage.clear(); } catch {} };
const rec = (f) => f.evaluate(() => {
	const S = (window.__W = { fr: [], ev: [], auto: false });
	const fire = document.getElementById("v2Fire");
	addEventListener("swoob:ui", (e) => { const d = e.detail || {}; const t = performance.now(); if (d.type === "state") { if (!!d.auto !== S.auto) S.ev.push([t, d.auto ? "auto-on" : "auto-off"]); S.auto = !!d.auto; return; } S.ev.push([t, d.type]); });
	const tick = (now) => { const r = getComputedStyle(fire, "::after").rotate; const anims = document.getAnimations().filter((x) => x.effect && x.effect.pseudoElement === "::after").length; const css = getComputedStyle(fire, "::after").animationName; S.fr.push([+now.toFixed(1), r && r !== "none" ? parseFloat(r) : 0, anims, css, document.hidden ? 1 : 0]); requestAnimationFrame(tick); };
	requestAnimationFrame(tick);
});
const auto10 = async (f, n = 10) => { await f.evaluate(() => document.getElementById("auto").click()); await sleep(400); await chip(f, "autoRounds", String(n)); await sleep(250); await chip(f, "autoLoss", "off"); await sleep(250); await f.evaluate(() => document.getElementById("lknAutoGo").click()); };
const waitOff = async (f, ms = 120000) => { const lim = Date.now() + ms; while (Date.now() < lim) { await sleep(600); if (await f.evaluate(() => window.__W.ev.some((e) => e[1] === "auto-off"))) return true; } return false; };
const summarize = (fr, ev) => { const on = ev.find((e) => e[1] === "auto-on"), off = ev.find((e) => e[1] === "auto-off"); const run = fr.filter((r) => on && r[0] >= on[0] && (!off || r[0] <= off[0])); return { frames: fr.length, runFrames: run.length, maxRotateAbs: Math.max(0, ...fr.map((r) => Math.abs(r[1]))), framesWithRotate: fr.filter((r) => r[1] !== 0).length, maxPseudoAnims: Math.max(0, ...fr.map((r) => r[2])), cssAnimNames: [...new Set(fr.map((r) => r[3]))], rounds: ev.filter((e) => e[1] === "round-start").length }; };
const out = {};
const URL0 = process.env.URL0 || "http://127.0.0.1:5511/";
const exe = "C:/Program Files/Google/Chrome/Application/chrome.exe";
// 1) OS reduced motion
{
	const b = await puppeteer.launch({ executablePath: exe, headless: "new", args: ["--no-sandbox", "--force-prefers-reduced-motion"] });
	try {
		const { p, f, errs } = await open(b, 390, 844, { init, url: URL0 });
		await pick(f);
		out.os_flag = await f.evaluate(() => ({ mq: matchMedia("(prefers-reduced-motion: reduce)").matches, dataRm: document.documentElement.dataset.rm }));
		await rec(f); await auto10(f, 10); out.os_done = await waitOff(f); await sleep(1500);
		const { fr, ev } = await f.evaluate(() => ({ fr: window.__W.fr, ev: window.__W.ev }));
		out.os = { ...summarize(fr, ev), errs };
		// single shot too
		await f.evaluate(() => { window.__W.fr.length = 0; window.__W.ev.length = 0; document.getElementById("v2Fire").click(); }); await sleep(3500);
		const s2 = await f.evaluate(() => ({ fr: window.__W.fr, ev: window.__W.ev }));
		out.os_single = summarize(s2.fr, s2.ev);
		await p.close();
	} finally { await b.close(); }
}
// 2) CALM button (data-rm=1) before a run, and toggled during a run; 3) hidden tab
{
	const b = await puppeteer.launch({ executablePath: exe, headless: "new", args: ["--no-sandbox"] });
	try {
		{
			const { p, f, errs } = await open(b, 390, 844, { init, url: URL0 });
			await pick(f);
			await f.evaluate(() => { const d = document.getElementById("rustig"); d.click(); });
			await sleep(400);
			out.calm_state = await f.evaluate(() => ({ dataRm: document.documentElement.dataset.rm, pressed: document.getElementById("rustig").getAttribute("aria-pressed") }));
			await rec(f); await auto10(f, 10); out.calm_done = await waitOff(f); await sleep(1500);
			const { fr, ev } = await f.evaluate(() => ({ fr: window.__W.fr, ev: window.__W.ev }));
			out.calm_before_run = { ...summarize(fr, ev), errs };
			await p.close();
		}
		{
			const { p, f, errs } = await open(b, 390, 844, { init, url: URL0 });
			await pick(f); await rec(f); await auto10(f, 10);
			await sleep(3500);
			await f.evaluate(() => { document.getElementById("rustig").click(); window.__W.mark = performance.now(); });
			await sleep(400);
			out.calm_mid_state = await f.evaluate(() => ({ dataRm: document.documentElement.dataset.rm }));
			out.calm_mid_done = await waitOff(f); await sleep(1500);
			const { fr, ev, mark } = await f.evaluate(() => ({ fr: window.__W.fr, ev: window.__W.ev, mark: window.__W.mark }));
			const off = ev.find((e) => e[1] === "auto-off");
			const after = fr.filter((r) => r[0] >= mark + 150 && off && r[0] <= off[0]);
			out.calm_toggled_mid_run = { errs, framesAfterToggleDuringRun: after.length, rotatingFrames: after.filter((r, i) => i > 0 && Math.abs(r[1] - after[i - 1][1]) > 0.05).length, maxPseudoAnimsAfter: Math.max(0, ...after.map((r) => r[2])) };
			await p.close();
		}
		// 3) hidden tab: first a real second page, then the property override
		{
			const { p, f, errs } = await open(b, 390, 844, { init, url: URL0 });
			await pick(f); await rec(f); await auto10(f, 25);
			await sleep(3500);
			const p2 = await b.newPage(); await p2.goto("about:blank"); await p2.bringToFront(); await sleep(600);
			out.hidden_real = await f.evaluate(() => ({ hidden: document.hidden, vis: document.visibilityState }));
			if (!out.hidden_real.hidden) {
				await f.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" }); document.dispatchEvent(new Event("visibilitychange")); window.__W.hiddenAt = performance.now(); });
				out.hidden_mode = "property override (the headless tab does not report hidden)";
			} else { await f.evaluate(() => { window.__W.hiddenAt = performance.now(); }); out.hidden_mode = "real second tab in front"; }
			const t0 = Date.now(); let off = false;
			while (Date.now() - t0 < 60000) { await sleep(500); off = await f.evaluate(() => window.__W.ev.some((e) => e[1] === "auto-off")); if (off) break; }
			out.hidden_run_ended = off;
			await sleep(3000);
			const { fr, ev, hiddenAt } = await f.evaluate(() => ({ fr: window.__W.fr, ev: window.__W.ev, hiddenAt: window.__W.hiddenAt }));
			const offE = ev.find((e) => e[1] === "auto-off");
			const tail = fr.filter((r) => offE && r[0] >= offE[0] + 2500);
			out.hidden = { runEndedAfterMs: offE ? Math.round(offE[0] - hiddenAt) : null, rotationInLastFrames: tail.length > 3 ? Math.max(...tail.map((r) => r[1])) - Math.min(...tail.map((r) => r[1])) : null, tailFrames: tail.length, pseudoAnimsAtEnd: fr[fr.length - 1]?.[2], finalAngleMod45: fr[fr.length - 1] ? (fr[fr.length - 1][1] % 45) : null, framesSeen: fr.length, errs, roundsPlayed: ev.filter((e) => e[1] === "round-start").length };
			await p2.close(); await p.close();
		}
	} finally { await b.close(); }
}
fs.writeFileSync(`${OUT}/t8b-rm-hidden.json`, JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
