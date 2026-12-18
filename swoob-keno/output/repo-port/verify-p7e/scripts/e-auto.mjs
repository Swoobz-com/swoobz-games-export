// Claim 8: autoplay at a chosen speed. env: SPEED=normal|turbo|instant ROUNDS=n W/H LABEL OUTFILE
import fs from "node:fs";
import { launch, open, pick, chip, sleep, OUT } from "./lib.mjs";
const SPEED = process.env.SPEED || "instant";
const ROUNDS = Number(process.env.ROUNDS || 25);
const [W, H] = (process.env.SIZE || "390x844").split("x").map(Number);
const LABEL = process.env.LABEL || `${SPEED}-${ROUNDS}-${W}x${H}`;
const init = () => {
	if (window.__inst) return;
	window.__inst = true;
	const pend = new Map();
	const st = { setN: 0, fired: 0, cleared: 0 };
	window.__timers = { pend, st };
	const oST = window.setTimeout.bind(window), oCT = window.clearTimeout.bind(window), oSI = window.setInterval.bind(window), oCI = window.clearInterval.bind(window);
	window.setTimeout = function (fn, ms, ...a) { if (typeof fn !== "function") return oST(fn, ms, ...a); st.setN++; let id; const w = function (...x) { pend.delete(id); st.fired++; return fn.apply(this, x); }; id = oST(w, ms, ...a); pend.set(id, ms); return id; };
	window.clearTimeout = function (id) { if (pend.delete(id)) st.cleared++; return oCT(id); };
	window.setInterval = function (fn, ms, ...a) { const id = oSI(fn, ms, ...a); pend.set(id, "iv"); return id; };
	window.clearInterval = function (id) { pend.delete(id); return oCI(id); };
};
const b = await launch();
const errs = [];
try {
	const { p, f, el } = await open(b, W, H, { init });
	p.on("pageerror", (e) => errs.push("pageerror: " + e.message));
	p.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") errs.push(m.type() + ": " + m.text()); });
	const cdp = await p.createCDPSession();
	await pick(f);
	const taps = SPEED === "instant" ? 2 : SPEED === "turbo" ? 1 : 0;
	for (let i = 0; i < taps; i++) { await f.evaluate(() => document.querySelector(".keno-pace").closest("button").click()); await sleep(250); }
	await f.evaluate((SP) => {
		const S = (window.__S = { ev: [], frames: 0, auto: false, phase: "", viol: [], faces: {}, labels: {}, wheelN: 0, wheelDone: 0, wheelCut: [], samples: [], dtMax: 0, dtOver50: 0, last: null, cssAnimAtStart: [] });
		const WMS = 640;
		addEventListener("swoob:ui", (e) => {
			const d = e.detail || {}; const t = performance.now();
			if (d.type === "state") { S.auto = !!d.auto; S.phase = d.phase; S.last = { auto: d.auto, played: d.autoPlayed, planned: d.autoPlanned, busy: d.busy, wager: d.wager }; return; }
			if (d.type === "round-start") {
				const run = document.getAnimations().filter((a) => { const n = a.animationName || a.transitionProperty || ""; const tm = a.effect?.getComputedTiming?.(); return a.playState === "running" && !/keno-wheel/.test(n) && tm && Number.isFinite(tm.iterations) && tm.endTime !== Infinity; }).map((a) => (a.animationName || "") + ":" + Math.round(a.effect.getComputedTiming().endTime - a.currentTime));
				S.cssAnimAtStart.push(run.length);
			}
			if (["round-start", "settle", "count-end", "rearm"].includes(d.type)) S.ev.push([t, d.type, d.payout ?? null, d.hits ?? null, d.wager ?? null]);
			else S.ev.push([t, d.type]);
			if (d.type === "rearm") S.samples.push({ t, rounds: S.ev.filter((x) => x[1] === "rearm").length, timers: window.__timers.pend.size, tset: window.__timers.st.setN, anims: document.getAnimations().length, nodes: document.getElementsByTagName("*").length });
		});
		const fire = document.getElementById("v2Fire");
		const Wm = new Map();
		let prev = performance.now();
		const tick = (now) => {
			S.frames++;
			const dt = now - prev; prev = now; if (dt > S.dtMax) S.dtMax = dt; if (dt > 50) S.dtOver50++;
			const r = fire.getBoundingClientRect();
			let hit = 0;
			for (const [a, b] of [[0.5, 0.5], [0.25, 0.5], [0.75, 0.5], [0.5, 0.25], [0.5, 0.75]]) { const t = document.elementFromPoint(r.left + r.width * a, r.top + r.height * b); if (t === fire || fire.contains(t)) hit++; }
			const ad = fire.getAttribute("aria-disabled"), face = fire.dataset.face;
			const key = `${S.auto ? "AUTO" : "idle"}|face=${face}|ad=${ad}|dis=${fire.disabled}|hit=${hit}`;
			S.faces[key] = (S.faces[key] || 0) + 1;
			if (S.auto) { const lb = (fire.getAttribute("aria-label") || "").slice(0, 40); S.labels[lb] = (S.labels[lb] || 0) + 1; if (hit < 5 || ad === "true" || fire.disabled) S.viol.push([Math.round(now), key, S.phase]); }
			// wheel animations
			const seen = new Set();
			for (const a of document.getAnimations()) { if (!/keno-wheel/.test(a.animationName || "")) continue; seen.add(a); let rec = Wm.get(a); if (!rec) { rec = { start: now, last: 0 }; Wm.set(a, rec); S.wheelN++; } rec.last = a.currentTime || rec.last; }
			for (const [a, rec] of Wm) if (!seen.has(a)) { Wm.delete(a); if (rec.last >= WMS - 40) S.wheelDone++; else S.wheelCut.push([Math.round(rec.start), Math.round(rec.last)]); }
			requestAnimationFrame(tick);
		};
		requestAnimationFrame(tick);
	}, SPEED);
	const heap = [];
	const gcHeap = async (tag) => { await cdp.send("HeapProfiler.collectGarbage"); const m = await p.metrics(); heap.push({ tag, heapMB: +(m.JSHeapUsedSize / 1048576).toFixed(2), nodes: m.Nodes, listeners: m.JSEventListeners }); };
	await gcHeap("start");
	const t0 = Date.now();
	await f.evaluate(() => document.getElementById("auto").click()); await sleep(400);
	if ([10, 25, 50, 100].includes(ROUNDS)) await chip(f, "autoRounds", String(ROUNDS));
	else { await f.focus("#kenoRoundsIn"); await p.keyboard.type(String(ROUNDS)); await p.keyboard.press("Enter"); await sleep(200); }
	await sleep(250);
	if (/loss limit/i.test(await f.evaluate(() => document.getElementById("lknAutoGo").textContent))) { await chip(f, "autoLoss", "25"); await sleep(250); }
	const goText = await f.evaluate(() => document.getElementById("lknAutoGo").textContent);
	await f.evaluate(() => document.getElementById("lknAutoGo").click());
	let nextGc = 25;
	const limit = Date.now() + ROUNDS * 4000 + 90000;
	let done = false;
	while (Date.now() < limit) {
		await sleep(700);
		const s = await f.evaluate(() => ({ n: window.__S.ev.filter((x) => x[1] === "rearm").length, auto: window.__S.auto, started: window.__S.ev.some((x) => x[1] === "round-start") }));
		if (s.n >= nextGc && ROUNDS >= 50) { await gcHeap("at" + s.n); nextGc += 25; }
		if (s.started && !s.auto && s.n >= ROUNDS) { done = true; break; }
		if (s.started && !s.auto && Date.now() - t0 > 10000 && s.n < ROUNDS) { await sleep(1500); const s2 = await f.evaluate(() => window.__S.auto); if (!s2) { done = false; break; } }
	}
	await sleep(1500);
	await gcHeap("end");
	if (process.env.IDLE) for (const k of [10, 20, 30]) { await sleep(10000); await gcHeap("idle+" + k + "s"); }
	const S = await f.evaluate(() => { const s = window.__S; return { ...s, timersEnd: window.__timers.pend.size, timerPendTypes: [...window.__timers.pend.values()].slice(0, 20), tstats: window.__timers.st }; });
	await p.screenshot({ path: `${OUT}/auto-${LABEL}-end.png` });
	const result = { LABEL, SPEED, ROUNDS, W, H, goText, done, secs: (Date.now() - t0) / 1000, S, heap, errs };
	fs.writeFileSync(process.env.OUTFILE || `${OUT}/e-${LABEL}.json`, JSON.stringify(result));
	console.log("saved", LABEL, "done", done, "events", S.ev.length, "frames", S.frames);
} finally { await b.close(); }
