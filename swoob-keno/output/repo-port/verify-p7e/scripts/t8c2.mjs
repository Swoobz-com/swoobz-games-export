// Task 2: reduced motion switched on mid-run (CALM button and OS media feature) and mid-STOP-coast; hidden-tab separately in t8b
import fs from "node:fs";
import { open, launch, pick, chip, sleep, OUT } from "./lib.mjs";
const init = () => { try { localStorage.clear(); } catch {} };
const rec = (f) => f.evaluate(() => {
	const S = (window.__W = { fr: [], ev: [], auto: false });
	const fire = document.getElementById("v2Fire");
	addEventListener("swoob:ui", (e) => { const d = e.detail || {}; const t = performance.now(); if (d.type === "state") { if (!!d.auto !== S.auto) S.ev.push([t, d.auto ? "auto-on" : "auto-off"]); S.auto = !!d.auto; return; } S.ev.push([t, d.type]); });
	const tick = (now) => { const r = getComputedStyle(fire, "::after").rotate; const anims = document.getAnimations().filter((x) => x.effect && x.effect.pseudoElement === "::after" && x.playState === "running").length; const css = getComputedStyle(fire, "::after").animationName; S.fr.push([+now.toFixed(1), r && r !== "none" ? parseFloat(r) : 0, anims, css]); requestAnimationFrame(tick); };
	requestAnimationFrame(tick);
});
const goAuto = async (f, n) => { await f.evaluate(() => document.getElementById("auto").click()); await sleep(400); await chip(f, "autoRounds", String(n)); await sleep(250); await chip(f, "autoLoss", "off"); await sleep(250); await f.evaluate(() => document.getElementById("lknAutoGo").click()); };
const waitOff = async (f, ms = 120000) => { const lim = Date.now() + ms; while (Date.now() < lim) { await sleep(600); if (await f.evaluate(() => window.__W.ev.some((e) => e[1] === "auto-off"))) return true; } return false; };
const res = {};
const b = await launch();
try {
	for (const speed of ["normal", "turbo", "instant"]) for (const how of (process.env.HOWS || "calm,os").split(",")) for (const when of ["mid-run", "mid-coast"]) {
		const { p, f, errs } = await open(b, 390, 844, { init });
		await pick(f);
		const taps = speed === "instant" ? 2 : speed === "turbo" ? 1 : 0;
		for (let i = 0; i < taps; i++) { await f.evaluate(() => document.querySelector(".keno-pace").closest("button").click()); await sleep(250); }
		await rec(f);
		await goAuto(f, 10);
		let mark;
		if (when === "mid-run") await sleep(3500);
		else { await sleep(2500); await f.click("#v2Fire"); /* STOP: wheel coasts */ await sleep(250); }
		const before = await f.evaluate(() => { const fr = window.__W.fr; return fr[fr.length - 1][1]; });
		if (how === "calm") await f.evaluate(() => { window.__W.mark = performance.now(); document.documentElement.dataset.rm = "1"; });
		else { await f.evaluate(() => { window.__W.mark = performance.now(); }); await p.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]); }
		await sleep(400);
		const st = await f.evaluate(() => ({ dataRm: document.documentElement.dataset.rm ?? null, mq: matchMedia("(prefers-reduced-motion: reduce)").matches }));
		const done = await waitOff(f); await sleep(2000);
		const { fr, ev, mark: m } = await f.evaluate(() => ({ fr: window.__W.fr, ev: window.__W.ev, mark: window.__W.mark }));
		const after = fr.filter((r) => r[0] >= m + 150);
		const moving = after.filter((r, i) => i > 0 && Math.abs(r[1] - after[i - 1][1]) > 0.05).length;
		const fin = fr[fr.length - 1][1];
		const rounds = ev.filter((e) => e[1] === "round-start").length;
		const key = `${speed}-${how}-${when}`;
		res[key] = { st, angleAtToggle: +before.toFixed(2), framesAfter150ms: after.length, framesRotating: moving, maxPseudoAnimsAfter: Math.max(0, ...after.map((r) => r[2])), finalAngle: +fin.toFixed(2), runEnded: done, roundsPlayed: rounds, errs };
		console.log(key, JSON.stringify(res[key]));
		fs.writeFileSync(`${OUT}/t8c-reduced-motion-midrun-${process.env.HOWS || "all"}.json`, JSON.stringify(res, null, 1));
		await p.close();
	}
} finally { await b.close(); }
