// Items 1 and 2 on the real built page (Instant). Item 2: a 10 s Enter hold on the page body and on a focused FIRE plays
// exactly one round; three separate presses play three. Item 1: typed, preset and injected round counts never start a run
// of more than 100 rounds.
import fs from "node:fs";
import { launch, open, pick, chip, sleep, OUT } from "./lib.mjs";
// the key counter is installed before any page script, so it sees every keydown, repeats included, before the game's
// own window capture listener stops a repeat
const init = () => { try { localStorage.clear(); } catch {} window.__K = { keys: 0, repeats: 0 }; addEventListener("keydown", (e) => { if (e.key === "Enter") { window.__K.keys++; if (e.repeat) window.__K.repeats++; } }, true); };
const b = await launch();
const res = {};
const file = `${OUT}/keys-and-rounds-390x844.json`;
const save = () => fs.writeFileSync(file, JSON.stringify(res, null, 1));
try {
	const { p, f, el, errs } = await open(b, 390, 844, { init });
	await f.evaluate(() => {
		const S = (window.__R = { ev: [], auto: false, keys: 0, repeats: 0 });
		addEventListener("swoob:ui", (e) => { const d = e.detail || {}; if (d.type === "state") { S.auto = !!d.auto; S.planned = d.autoPlanned; return; } S.ev.push({ t: performance.now(), type: d.type }); });
		// counted before the game's own capture listener sees it: registered first, on the window, in the capture phase
		addEventListener("keydown", (e) => { if (e.key === "Enter") { S.keys++; if (e.repeat) S.repeats++; } }, true);
	});
	await pick(f);
	for (let i = 0; i < 2; i++) { await f.evaluate(() => document.querySelector(".keno-pace").closest("button").click()); await sleep(300); }
	res.pace = await f.evaluate(() => document.documentElement.dataset.kenoPaceNext || document.documentElement.className);
	const starts = () => f.evaluate(() => window.__R.ev.filter((x) => x.type === "round-start").length);
	const idle = async () => { const end = Date.now() + 30000; while (Date.now() < end) { const s = await f.evaluate(() => ({ st: document.documentElement.dataset.roundState, auto: window.__R.auto })); if (s.st === "idle" && !s.auto) break; await sleep(100); } await sleep(400); };
	const cdp = await p.createCDPSession();
	const key = (type, autoRepeat = false) => cdp.send("Input.dispatchKeyEvent", { type, key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13, text: type === "keyDown" ? "\r" : undefined, unmodifiedText: type === "keyDown" ? "\r" : undefined, autoRepeat });
	/** hold Enter for ms: one keydown, then OS-style repeats every 33 ms after a 500 ms delay, then keyup */
	const hold = async (ms) => { const t0 = Date.now(); await key("keyDown"); await sleep(500); while (Date.now() - t0 < ms) { await key("keyDown", true); await sleep(33); } await key("keyUp"); };
	const focusBody = async () => { await el.focus(); await f.evaluate(() => { document.activeElement?.blur?.(); document.body.focus(); }); };
	const keyStats = () => f.evaluate(() => ({ keys: window.__K.keys, repeats: window.__K.repeats, active: document.activeElement?.id || document.activeElement?.tagName, afterGame: window.__R.repeats }));
	// hold on the body
	await idle(); await focusBody();
	let s0 = await starts(); const k0 = await keyStats();
	await hold(10000); await idle();
	let k1 = await keyStats();
	res.holdBody = { roundsStarted: (await starts()) - s0, keydowns: k1.keys - k0.keys, repeats: k1.repeats - k0.repeats, repeatsPastGameListener: k1.afterGame - k0.afterGame, focus: k0.active };
	console.log("hold body", JSON.stringify(res.holdBody)); save();
	// hold with FIRE focused
	await f.evaluate(() => document.getElementById("v2Fire").focus());
	s0 = await starts(); const k2 = await keyStats();
	await hold(10000); await idle();
	k1 = await keyStats();
	res.holdFire = { roundsStarted: (await starts()) - s0, keydowns: k1.keys - k2.keys, repeats: k1.repeats - k2.repeats, repeatsPastGameListener: k1.afterGame - k2.afterGame, focus: k2.active };
	console.log("hold fire", JSON.stringify(res.holdFire)); save();
	// three separate presses on the body
	await focusBody(); s0 = await starts();
	for (let i = 0; i < 3; i++) { await key("keyDown"); await sleep(60); await key("keyUp"); await idle(); }
	res.separatePresses = { presses: 3, roundsStarted: (await starts()) - s0 };
	console.log("presses", JSON.stringify(res.separatePresses)); save();
	// a held Enter on Start in the autoplay card: one run, not started and stopped by the repeats
	await f.evaluate(() => document.getElementById("auto").click()); await sleep(400);
	await f.evaluate(() => { const i = document.getElementById("kenoRoundsIn"); i.value = "3"; i.dispatchEvent(new Event("input", { bubbles: true })); }); await sleep(200);
	await f.evaluate(() => document.getElementById("lknAutoGo").focus());
	s0 = await starts();
	await hold(6000); await idle();
	res.holdStart = { roundsStarted: (await starts()) - s0, status: await f.evaluate(() => document.getElementById("status")?.textContent || "") };
	console.log("hold start", JSON.stringify(res.holdStart)); save();
	// item 1: typed counts
	await f.evaluate(() => { const c = document.getElementById("autoConfig"); if (c.hidden) document.getElementById("auto").click(); }); await sleep(400);
	res.typed = [];
	for (const v of ["5000", "500", "101", "100", "0100", "99"]) {
		res.typed.push(await f.evaluate((v) => { const i = document.getElementById("kenoRoundsIn"); i.value = v; i.dispatchEvent(new Event("input", { bubbles: true })); return { typed: v, field: i.value, select: document.getElementById("autoRounds").value, note: document.getElementById("kenoRoundsNote").textContent, start: document.getElementById("lknAutoGo").textContent, placeholder: i.placeholder, aria: i.getAttribute("aria-label") }; }, v));
	}
	res.presets = await f.evaluate(() => ({ options: [...document.getElementById("autoRounds").options].map((o) => o.value), chips: [...document.querySelectorAll('.lkn-chips[data-for="autoRounds"] .lkn-chip')].map((c) => c.dataset.v) }));
	res.storage = await f.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return o; });
	console.log("typed", JSON.stringify(res.typed.map((x) => [x.typed, x.field, x.select, x.note])), "presets", JSON.stringify(res.presets)); save();
	// item 1: a preset of 100, and an injected select value of 5000, each started for real: the run's planned count
	const runPlanned = async (setup) => {
		await f.evaluate(() => { const c = document.getElementById("autoConfig"); if (c.hidden) document.getElementById("auto").click(); }); await sleep(300);
		await f.evaluate(setup); await sleep(250);
		const label = await f.evaluate(() => document.getElementById("auto").textContent);
		await f.evaluate(() => document.getElementById("lknAutoGo").click());
		const end = Date.now() + 20000; let st = null;
		while (Date.now() < end) { st = await f.evaluate(() => ({ auto: window.__R.auto, planned: window.__R.planned, play: document.getElementById("play").innerHTML })); if (st.auto && st.planned) break; await sleep(100); }
		await sleep(600);
		const mid = await f.evaluate(() => ({ planned: window.__R.planned, play: document.getElementById("play").innerHTML }));
		await f.evaluate(() => document.getElementById("v2Fire").click()); await idle();
		return { autoLabel: label, plannedSeen: mid.planned, playLabel: mid.play };
	};
	res.preset100 = await runPlanned(() => { const s = document.getElementById("autoRounds"); s.value = "100"; s.dispatchEvent(new Event("change", { bubbles: true })); });
	console.log("preset100", JSON.stringify(res.preset100)); save();
	res.injected5000 = await runPlanned(() => { const s = document.getElementById("autoRounds"); const o = document.createElement("option"); o.value = "5000"; o.textContent = "5000"; s.append(o); s.value = "5000"; s.dispatchEvent(new Event("change", { bubbles: true })); });
	console.log("injected5000", JSON.stringify(res.injected5000)); save();
	res.typed500run = await runPlanned(() => { const i = document.getElementById("kenoRoundsIn"); i.value = "500"; i.dispatchEvent(new Event("input", { bubbles: true })); });
	console.log("typed500run", JSON.stringify(res.typed500run));
	res.errs = errs; save();
	console.log("errs", errs.length, errs.slice(0, 3));
} finally { await b.close(); }
