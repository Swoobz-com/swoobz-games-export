// Item 2 on the built page. env URL0, TAG, HOLD_MS. Counts real round requests at the host (keno:round messages).
import fs from "node:fs";
import { launch, open, pick, sleep, OUT } from "./lib.mjs";
const TAG = process.env.TAG || "new";
const HOLD = Number(process.env.HOLD_MS || 3500);
const init = () => {
	try { localStorage.clear(); } catch {}
	window.__K = { down: 0, repeats: 0 };
	addEventListener("keydown", (e) => { window.__K.down++; if (e.repeat) window.__K.repeats++; }, true);
};
const b = await launch();
const res = { tag: TAG, holdMs: HOLD, cases: [] };
try {
	const { p, f, el, errs } = await open(b, 390, 844, init);
	await pick(f);
	for (let i = 0; i < 2; i++) { await f.evaluate(() => document.querySelector(".keno-pace").closest("button").click()); await sleep(300); }
	res.pace = await f.evaluate(() => document.documentElement.className);
	const rounds = () => p.evaluate(() => window.__H.rounds.length);
	// settled = the host saw no new round request for 2.5 s and the frame is idle or settled (Instant: round 0.5 s + gap 0.15 s)
	const idle = async () => { let last = -1, since = Date.now(); const end = Date.now() + 90000; while (Date.now() < end) { const n = await rounds(); const st = await f.evaluate(() => document.documentElement.dataset.roundState); if (n !== last) { last = n; since = Date.now(); } else if (Date.now() - since > 2500 && (st === "idle" || st === "settled")) return; await sleep(150); } };
	const cdp = await p.createCDPSession();
	const KEYS = { Enter: { key: "Enter", code: "Enter", vk: 13, text: "\r" }, Space: { key: " ", code: "Space", vk: 32, text: " " } };
	const kev = (name, type, autoRepeat = false) => { const k = KEYS[name]; return cdp.send("Input.dispatchKeyEvent", { type, key: k.key, code: k.code, windowsVirtualKeyCode: k.vk, nativeVirtualKeyCode: k.vk, text: type === "keyDown" ? k.text : undefined, unmodifiedText: type === "keyDown" ? k.text : undefined, autoRepeat }); };
	const hold = async (name, ms) => { const t0 = Date.now(); await kev(name, "keyDown"); await sleep(500); while (Date.now() - t0 < ms) { await kev(name, "keyDown", true); await sleep(33); } await kev(name, "keyUp"); };
	const press = async (name) => { await kev(name, "keyDown"); await sleep(60); await kev(name, "keyUp"); };
	const focusOn = async (sel) => { await el.focus(); await f.evaluate((sel) => { document.activeElement?.blur?.(); if (sel === "body") document.body.focus(); else document.querySelector(sel).focus(); }, sel); return f.evaluate(() => document.activeElement?.id || document.activeElement?.tagName); };
	const kstat = () => f.evaluate(() => ({ down: window.__K.down, repeats: window.__K.repeats }));
	const cardClose = async () => { await f.evaluate(() => { const c = document.getElementById("autoConfig"); if (c && !c.hidden) document.getElementById("auto").click(); }); await sleep(400); };
	const cardOpen = async (n) => { await f.evaluate(() => { const c = document.getElementById("autoConfig"); if (c.hidden) document.getElementById("auto").click(); }); await sleep(400); if (n) { await f.evaluate((n) => { const i = document.getElementById("kenoRoundsIn"); i.value = String(n); i.dispatchEvent(new Event("input", { bubbles: true })); }, n); await sleep(200); } };
	const log = (c) => { res.cases.push(c); console.log(JSON.stringify(c)); };
	async function holdCase(label, sel, name, pre) {
		await idle(); if (pre) await pre(); const active = await focusOn(sel);
		const r0 = await rounds(), k0 = await kstat();
		await hold(name, HOLD); await idle();
		const r1 = await rounds(), k1 = await kstat();
		log({ label, focus: active, key: name, rounds: r1 - r0, keydowns: k1.down - k0.down, repeats: k1.repeats - k0.repeats });
	}
	async function pressCase(label, sel, name, n) {
		await idle(); const active = await focusOn(sel); const r0 = await rounds();
		for (let i = 0; i < n; i++) { await press(name); await idle(); await focusOn(sel); }
		log({ label, focus: active, key: name, presses: n, rounds: (await rounds()) - r0 });
	}
	for (const name of ["Enter", "Space"]) {
		await holdCase(`hold ${name} on body`, "body", name);
		await holdCase(`hold ${name} on FIRE`, "#v2Fire", name);
	}
	// Start in the autoplay card: one run of 3 rounds, not started/stopped by repeats
	for (const name of ["Enter", "Space"]) {
		await holdCase(`hold ${name} on Start (3 rounds)`, "#lknAutoGo", name, () => cardOpen(3));
		await cardClose();
	}
	for (const name of ["Enter", "Space"]) {
		await pressCase(`3 separate presses ${name} on body`, "body", name, 3);
		await pressCase(`3 separate presses ${name} on FIRE`, "#v2Fire", name, 3);
	}
	// keyboard STOP: start a 20 round run, then ONE press on body stops it; also FIRE focused
	for (const [name, sel] of [["Enter", "body"], ["Space", "body"], ["Enter", "#v2Fire"], ["Space", "#v2Fire"]]) {
		await idle(); await cardOpen(20);
		const r0 = await rounds();
		await f.evaluate(() => document.getElementById("lknAutoGo").click()); await sleep(1800);
		await focusOn(sel); const mid = (await rounds()) - r0; await press(name); await idle();
		const status = await f.evaluate(() => document.getElementById("status")?.textContent || "");
		log({ label: `keyboard STOP by one ${name} press on ${sel}`, roundsBeforePress: mid, roundsAfter: (await rounds()) - r0, status: status.slice(0, 60) });
	}
	// mouse held on FIRE for 3 s: one round (no repeat path); touch held likewise
	await idle(); { const box = await f.evaluate(() => { const r = document.getElementById("v2Fire").getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }); const fb = await el.boundingBox(); const x = fb.x + box.x, y = fb.y + box.y; const r0 = await rounds();
		await p.mouse.move(x, y); await p.mouse.down(); await sleep(3000); await p.mouse.up(); await idle(); log({ label: "mouse held 3 s on FIRE", rounds: (await rounds()) - r0 });
		const r1 = await rounds(); await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] }); await sleep(3000); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await idle(); log({ label: "touch held 3 s on FIRE", rounds: (await rounds()) - r1 }); }
	// Escape still closes the card
	await cardOpen(); await focusOn("body");
	await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 }); await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 }); await sleep(300);
	res.escapeClosesCard = await f.evaluate(() => document.getElementById("autoConfig").hidden); console.log("escape closes card:", res.escapeClosesCard);
	// typed rounds field: first Enter confirms (blur), a held Enter confirms once and plays nothing
	await cardOpen();
	await f.evaluate(() => { const i = document.getElementById("kenoRoundsIn"); i.focus(); i.value = "42"; i.dispatchEvent(new Event("input", { bubbles: true })); }); await sleep(150);
	let rA = await rounds(); await press("Enter"); await sleep(250);
	res.roundsFieldEnter = { focusAfter: await f.evaluate(() => document.activeElement?.id || document.activeElement?.tagName), value: await f.evaluate(() => document.getElementById("kenoRoundsIn").value), select: await f.evaluate(() => document.getElementById("autoRounds").value), roundsStarted: (await rounds()) - rA };
	console.log("rounds field Enter", JSON.stringify(res.roundsFieldEnter));
	await f.evaluate(() => document.getElementById("kenoRoundsIn").focus()); rA = await rounds(); await hold("Enter", 1500);
	res.roundsFieldHold = { roundsStarted: (await rounds()) - rA, value: await f.evaluate(() => document.getElementById("kenoRoundsIn").value), focus: await f.evaluate(() => document.activeElement?.id || document.activeElement?.tagName) }; console.log("rounds field hold", JSON.stringify(res.roundsFieldHold));
	await cardClose();
	// typed bet: open the BET value by Enter, type 2.5, ONE Enter commits to 2.50 and plays no round; a held Enter in the field commits once
	await idle(); await focusOn("#v2Bet .v2-bet-val"); rA = await rounds();
	await press("Enter"); await sleep(300);
	const opened = await f.evaluate(() => ({ hidden: document.getElementById("kenoBetIn").hidden, focus: document.activeElement?.id }));
	await f.evaluate(() => { const i = document.getElementById("kenoBetIn"); i.value = "2.5"; i.dispatchEvent(new Event("input", { bubbles: true })); }); await sleep(150);
	await press("Enter"); await sleep(400);
	res.betEnter = { opened, betAfter: await f.evaluate(() => document.getElementById("v2BetV").textContent), fieldHiddenAfter: await f.evaluate(() => document.getElementById("kenoBetIn").hidden), roundsStarted: (await rounds()) - rA }; console.log("bet field", JSON.stringify(res.betEnter));
	await focusOn("#v2Bet .v2-bet-val"); rA = await rounds(); await hold("Enter", 1500); await sleep(300);
	res.betHold = { roundsStarted: (await rounds()) - rA, fieldHiddenAfter: await f.evaluate(() => document.getElementById("kenoBetIn").hidden) }; console.log("bet hold on BET value", JSON.stringify(res.betHold));
	res.errs = errs; console.log("errs", errs.length, errs.slice(0, 3));
	res.diag = await p.evaluate(() => window.__H.diag); res.totalRounds = await rounds();
	fs.writeFileSync(`${OUT}/keys-${TAG}.json`, JSON.stringify(res, null, 1));
} finally { await b.close(); }
