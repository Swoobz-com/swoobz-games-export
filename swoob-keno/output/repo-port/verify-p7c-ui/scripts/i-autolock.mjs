// Claim 6 locks during autoplay: the field cannot open at any moment of a run (including gaps); an open field closes at start without changing the bet
import fs from "node:fs";
import { launch, open, pick, chip, sleep, OUT } from "./lib.mjs";
const b = await launch();
const res = {};
try {
	const { p, f, el, errs } = await open(b, 390, 844);
	await pick(f);
	for (let i = 0; i < 2; i++) { await f.evaluate(() => document.querySelector(".keno-pace").closest("button").click()); await sleep(250); }
	await f.evaluate(() => { window.__A = { ev: [], auto: false, wager: null, opened: 0, tries: 0, openedAt: [] }; addEventListener("swoob:ui", (e) => { const d = e.detail || {}; if (d.type === "state") { window.__A.auto = !!d.auto; window.__A.wager = d.wager; } if (["round-start", "rearm"].includes(d.type)) window.__A.ev.push([Math.round(performance.now()), d.type]); }); });
	await f.evaluate(() => document.getElementById("auto").click()); await sleep(400);
	await chip(f, "autoRounds", "25"); await sleep(200);
	await f.evaluate(() => document.getElementById("auto").click()); await sleep(500); // close the card
	// open the field, type 20, do not commit
	const fr = await el.boundingBox();
	const c = await f.evaluate(() => { const r = document.querySelector("#v2Bet .v2-bet-val").getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
	await p.mouse.click(fr.x + c[0], fr.y + c[1]); await sleep(200);
	await p.keyboard.down("Control"); await p.keyboard.press("a"); await p.keyboard.up("Control"); await p.keyboard.type("20"); await sleep(100);
	res.before = await f.evaluate(() => ({ editing: !document.getElementById("kenoBetIn").hidden, shown: document.getElementById("v2BetV").textContent, wager: window.__A.wager }));
	// start autoplay directly through the FIRE button (no blur first)
	await f.evaluate(() => document.getElementById("v2Fire").click());
	await sleep(120);
	res.afterStart = await f.evaluate(() => ({ editing: !document.getElementById("kenoBetIn").hidden, shown: document.getElementById("v2BetV").textContent, wager: window.__A.wager, auto: window.__A.auto, note: document.getElementById("kenoBetNote").textContent }));
	// hammer the BET value with real clicks every ~40 ms for the whole run
	const t0 = Date.now();
	let tries = 0, opened = 0; const openedAt = [];
	while (Date.now() - t0 < 60000) {
		const s = await f.evaluate(() => ({ auto: window.__A.auto }));
		if (!s.auto && tries > 20) break;
		await p.mouse.click(fr.x + c[0], fr.y + c[1]);
		tries++;
		const ed = await f.evaluate(() => !document.getElementById("kenoBetIn").hidden);
		if (ed) { opened++; openedAt.push(await f.evaluate(() => ({ auto: window.__A.auto, wager: window.__A.wager }))); await p.keyboard.press("Escape"); }
		await sleep(30);
	}
	res.hammer = { tries, opened, openedAt: openedAt.slice(0, 5), durationMs: Date.now() - t0 };
	res.end = await f.evaluate(() => ({ auto: window.__A.auto, wager: window.__A.wager, shown: document.getElementById("v2BetV").textContent, rounds: window.__A.ev.filter((e) => e[1] === "round-start").length }));
	res.errs = errs;
} finally { await b.close(); }
fs.writeFileSync(`${OUT}/i-autolock.json`, JSON.stringify(res, null, 1));
console.log(JSON.stringify(res));
