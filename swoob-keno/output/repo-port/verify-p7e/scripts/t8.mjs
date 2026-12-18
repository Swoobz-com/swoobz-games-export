// Task 8: the FIRE wheel. env: SPEED (normal|turbo|instant) SIZE (WxH) SCEN (auto|stop|shots|all) ROUNDS URL0 TAG
import fs from "node:fs";
import { launch, open, pick, chip, sleep, OUT } from "./lib.mjs";
const SPEED = process.env.SPEED || "normal", [W, H] = (process.env.SIZE || "390x844").split("x").map(Number);
const SCEN = (process.env.SCEN || "all").split(","), ROUNDS = Number(process.env.ROUNDS || 10), TAG = process.env.TAG || "new";
const REDUCED = process.env.REDUCED === "1";
const init = () => { try { localStorage.clear(); } catch {} };
const recorder = (f) => f.evaluate(() => {
	const S = (window.__W = { fr: [], ev: [], auto: false, run: false });
	const fire = document.getElementById("v2Fire");
	addEventListener("swoob:ui", (e) => { const d = e.detail || {}; const t = performance.now(); if (d.type === "state") { if (!!d.auto !== S.auto) S.ev.push([t, d.auto ? "auto-on" : "auto-off"]); S.auto = !!d.auto; return; } S.ev.push([t, d.type]); });
	const rot = () => { const r = getComputedStyle(fire, "::after").rotate; return r && r !== "none" ? parseFloat(r) : 0; };
	const tick = (now) => {
		const r = fire.getBoundingClientRect(); let hit = 0;
		for (const [a, b] of [[0.5, 0.5], [0.25, 0.5], [0.75, 0.5], [0.5, 0.25], [0.5, 0.75]]) { const t = document.elementFromPoint(r.left + r.width * a, r.top + r.height * b); if (t === fire || fire.contains(t)) hit++; }
		const anims = document.getAnimations().filter((x) => x.effect && x.effect.pseudoElement === "::after" && x.playState === "running").length;
		S.fr.push([+now.toFixed(2), +rot().toFixed(3), hit, fire.disabled ? 1 : 0, fire.getAttribute("aria-disabled") === "true" ? 1 : 0, S.auto ? 1 : 0, anims, document.hidden ? 1 : 0]);
		requestAnimationFrame(tick);
	};
	requestAnimationFrame(tick);
});
const start = async (b, { reduced = false } = {}) => {
	const o = await open(b, W, H, { init });
	if (reduced) { /* handled by caller */ }
	await pick(o.f);
	const taps = SPEED === "instant" ? 2 : SPEED === "turbo" ? 1 : 0;
	for (let i = 0; i < taps; i++) { await o.f.evaluate(() => document.querySelector(".keno-pace").closest("button").click()); await sleep(250); }
	await recorder(o.f);
	return o;
};
const goAuto = async (f, n) => {
	await f.evaluate(() => document.getElementById("auto").click()); await sleep(400);
	if ([10, 25, 50, 100].includes(n)) await chip(f, "autoRounds", String(n));
	await sleep(250); await chip(f, "autoLoss", "off"); await sleep(250);
	await f.evaluate(() => document.getElementById("lknAutoGo").click());
};
const data = (f) => f.evaluate(() => ({ fr: window.__W.fr, ev: window.__W.ev }));
const shot = async (p, f, name) => { const r = await f.evaluate(() => { const b = document.getElementById("v2Fire").getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; }); const fr = await (await p.$("iframe")).boundingBox(); await p.screenshot({ path: `${OUT}/${name}.png`, clip: { x: fr.x + r[0] - 20, y: fr.y + r[1] - 20, width: r[2] + 40, height: r[3] + 40 } }); return r; };
const b = await launch();
const out = { SPEED, W, H, TAG, ROUNDS, scen: {} };
try {
	if (SCEN.includes("all") || SCEN.includes("auto")) {
		const { p, f, errs } = await start(b);
		await sleep(600);
		await shot(p, f, `t8-${TAG}-${SPEED}-${W}x${H}-rest0`);
		await goAuto(f, ROUNDS);
		const lim = Date.now() + ROUNDS * 9000 + 30000;
		while (Date.now() < lim) { await sleep(700); const s = await f.evaluate(() => window.__W.ev.filter((e) => e[1] === "auto-off").length); if (s > 0) break; }
		await sleep(2500);
		const d = await data(f); out.scen.auto = { ...d, errs, rounds: d.ev.filter((e) => e[1] === "round-start").length };
		await shot(p, f, `t8-${TAG}-${SPEED}-${W}x${H}-rest-after-auto`);
		await p.close();
	}
	if (SCEN.includes("all") || SCEN.includes("stop")) {
		const { p, f, errs } = await start(b);
		await goAuto(f, 25);
		// STOP after the 4th round starts
		for (let i = 0; i < 400; i++) { await sleep(60); const n = await f.evaluate(() => window.__W.ev.filter((e) => e[1] === "round-start").length); if (n >= 4) break; }
		await sleep(150);
		const tStop = await f.evaluate(() => performance.now());
		await f.click("#v2Fire"); // a real tap on FIRE (STOP while a run is on)
		const lim = Date.now() + 30000;
		while (Date.now() < lim) { await sleep(500); const s = await f.evaluate(() => window.__W.ev.filter((e) => e[1] === "auto-off").length); if (s > 0) break; }
		await sleep(2500);
		const d = await data(f); out.scen.stop = { ...d, tStop, errs };
		await shot(p, f, `t8-${TAG}-${SPEED}-${W}x${H}-rest-after-stop`);
		await p.close();
	}
	if (SCEN.includes("all") || SCEN.includes("shots")) {
		const { p, f, errs } = await start(b);
		await sleep(500);
		const tA = await f.evaluate(() => performance.now());
		await f.evaluate(() => document.getElementById("v2Fire").click()); // single shot
		await f.waitForFunction(() => window.__W.ev.some((e) => e[1] === "round-start") && ["settled", "idle"].includes(document.documentElement.dataset.roundState) && !document.getElementById("v2Fire").disabled, { timeout: 60000 }).catch(() => {});
		await sleep(2500);
		const tB = await f.evaluate(() => performance.now());
		// three fast manual shots (200 ms apart; the game may refuse a tap while a round runs: that is recorded)
		const taps = [];
		for (let i = 0; i < 3; i++) { taps.push(await f.evaluate(() => { const t = performance.now(); const fi = document.getElementById("v2Fire"); const dis = fi.disabled; fi.click(); return [t, dis]; })); await sleep(i === 2 ? 100 : 200); }
		await f.waitForFunction(() => ["settled", "idle"].includes(document.documentElement.dataset.roundState) && !document.getElementById("v2Fire").disabled, { timeout: 60000 }).catch(() => {});
		await sleep(2500);
		const d = await data(f); out.scen.shots = { ...d, tA, tB, taps, errs };
		await shot(p, f, `t8-${TAG}-${SPEED}-${W}x${H}-rest-after-shots`);
		await p.close();
	}
} finally { await b.close(); }
fs.writeFileSync(`${OUT}/t8-${TAG}-${SPEED}-${W}x${H}.json`, JSON.stringify(out));
console.log("saved", TAG, SPEED, W, H, Object.keys(out.scen).join(","), Object.entries(out.scen).map(([k, v]) => `${k}:${v.fr.length}fr/${v.errs.length}err`).join(" "));
