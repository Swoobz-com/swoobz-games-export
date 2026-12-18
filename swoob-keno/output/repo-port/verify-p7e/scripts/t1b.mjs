// Task 1b: autoplay Start with field open, lock lifts with no round, two rounds in a row, FIRE with no picks
import fs from "node:fs";
import { launch, open, pick, chip, sleep, OUT } from "./lib.mjs";
const init = () => { try { localStorage.clear(); } catch {} };
const instrument = (f) => f.evaluate(() => {
	const S = (window.__K = { ev: [], note: [], setw: [], states: [] });
	addEventListener("swoob:ui", (e) => { const d = e.detail || {}; const t = Math.round(performance.now()); if (d.type === "state") { const k = [d.canStep, d.busy, d.auto, d.wager].join("/"); if (S.states[S.states.length - 1]?.[1] !== k) S.states.push([t, k]); } else S.ev.push([t, d.type]); });
	addEventListener("swoob:set-wager", (e) => S.setw.push([Math.round(performance.now()), String(e.detail?.micro)]), true);
	const n = document.getElementById("kenoBetNote"); let last = null;
	const log = () => { const k = n.hidden ? "" : n.textContent; if (k !== last) { S.note.push([Math.round(performance.now()), k]); last = k; } };
	new MutationObserver(log).observe(n, { childList: true, characterData: true, subtree: true, attributes: true }); log();
});
const setSpeed = async (f, speed) => { const taps = speed === "instant" ? 2 : speed === "turbo" ? 1 : 0; for (let i = 0; i < taps; i++) { await f.evaluate(() => document.querySelector(".keno-pace").closest("button").click()); await sleep(250); } };
const openField = (f) => f.evaluate(() => document.querySelector("#v2Bet .v2-bet-val").click());
const dump = (f) => f.evaluate(() => ({ note: window.__K.note, ev: window.__K.ev.map((e) => e[1]), setw: window.__K.setw, states: window.__K.states.map((s) => s[1]), noteNow: document.getElementById("kenoBetNote").hidden ? "" : document.getElementById("kenoBetNote").textContent, editing: !document.getElementById("kenoBetIn").hidden, rs: document.documentElement.dataset.roundState }));
const keptCount = (d) => d.note.filter((n) => /^Bet kept/.test(n[1])).length;
const res = {};
const b = await launch();
try {
	for (const speed of ["normal", "turbo", "instant"]) {
		// A. two rounds in a row
		{
			const { p, f, errs } = await open(b, 390, 844, { init }); await pick(f); await setSpeed(f, speed); await instrument(f); await sleep(300);
			await openField(f); await sleep(200); await f.evaluate(() => document.getElementById("v2Fire").click());
			await f.waitForFunction(() => window.__K.ev.some((e) => e[1] === "round-start"), { timeout: 20000 });
			await f.waitForFunction(() => ["settled", "idle"].includes(document.documentElement.dataset.roundState) && !document.getElementById("v2Fire").disabled, { timeout: 60000 }).catch(() => {});
			await sleep(2800); // note has cleared
			const d1 = await dump(f);
			await f.click("#v2Fire"); // second round, field closed
			await f.waitForFunction(() => window.__K.ev.filter((e) => e[1] === "round-start").length >= 2, { timeout: 20000 }).catch(() => {});
			await sleep(3200);
			const d2 = await dump(f);
			// third: immediately after settle while the note might still show (fresh field-open then fire, then fire again within 2400ms)
			res[`A-two-rounds-${speed}`] = { keptAfterFirst: keptCount(d1), noteAfterFirst: d1.noteNow, keptAfterSecond: keptCount(d2), roundStarts: d2.ev.filter((e) => e === "round-start").length, noteLog: d2.note, setw: d2.setw, errs };
			await p.close();
		}
		// A2. field open, fire, then fire again while the first note is still up (within 2.4 s)
		{
			const { p, f, errs } = await open(b, 390, 844, { init }); await pick(f); await setSpeed(f, speed); await instrument(f); await sleep(300);
			await openField(f); await sleep(200); await f.evaluate(() => document.getElementById("v2Fire").click());
			await f.waitForFunction(() => ["settled", "idle"].includes(document.documentElement.dataset.roundState) && window.__K.ev.some((e) => e[1] === "round-start") && !document.getElementById("v2Fire").disabled, { timeout: 60000 }).catch(() => {});
			const t = await f.evaluate(() => performance.now());
			await f.evaluate(() => document.getElementById("v2Fire").click());
			await sleep(3500);
			const d = await dump(f);
			res[`A2-fire-again-while-note-up-${speed}`] = { tSecondFire: Math.round(t), keptCount: keptCount(d), roundStarts: d.ev.filter((e) => e === "round-start").length, noteLog: d.note.map((n) => [Math.round(n[0] - t), n[1]]), errs };
			await p.close();
		}
		// B. autoplay Start with the field open (3 rounds)
		{
			const { p, f, errs } = await open(b, 390, 844, { init }); await pick(f); await setSpeed(f, speed);
			await f.evaluate(() => document.getElementById("auto").click()); await sleep(500);
			await chip(f, "autoRounds", "10"); await sleep(250); await chip(f, "autoLoss", "off"); await sleep(250);
			await instrument(f);
			// open the field programmatically (the panel covers the bet value for a real pointer), type 5, press Start programmatically
			await f.evaluate(() => { const i = document.getElementById("kenoBetIn"); document.querySelector("#v2Bet .v2-bet-val").click(); });
			await sleep(200); await f.evaluate(() => document.getElementById("kenoBetIn").select()); await p.keyboard.type("5");
			const pre = await f.evaluate(() => ({ editing: !document.getElementById("kenoBetIn").hidden, val: document.getElementById("kenoBetIn").value }));
			await f.evaluate(() => document.getElementById("lknAutoGo").click());
			await sleep(4000);
			const mid = await dump(f);
			await f.evaluate(() => { const fi = document.getElementById("v2Fire"); fi.click(); }); // STOP
			await f.waitForFunction(() => window.__K.states.some((s) => /\/false\//.test(s)) , { timeout: 60000 }).catch(() => {});
			const lim = Date.now() + 90000; while (Date.now() < lim) { await sleep(800); const a = await f.evaluate(() => /\/true\//.test(window.__K.states[window.__K.states.length - 1] || "")); if (!a) break; }
			await sleep(3000);
			const d = await dump(f);
			res[`B-autoplay-start-field-open-${speed}`] = { pre, keptCount: keptCount(d), noteLog: d.note, roundStarts: d.ev.filter((e) => e === "round-start").length, setw: d.setw, wagerStates: [...new Set(d.states.map((s) => s.split("/")[3]))], errs };
			await p.close();
		}
		// C. lock lifts with no round (synthetic state events through the real listener) then a normal FIRE with the field closed
		{
			const { p, f, errs } = await open(b, 390, 844, { init }); await pick(f); await setSpeed(f, speed); await instrument(f); await sleep(300);
			await openField(f); await sleep(200);
			await f.evaluate(() => {
				const last = window.__lastState;
				const mk = (canStep) => dispatchEvent(new CustomEvent("swoob:ui", { detail: { type: "state", canStep, picks: [3, 7, 12, 20, 33], risk: "classic", wager: "1000000", busy: false, auto: false } }));
				mk(false); mk(true);
			});
			await sleep(300);
			const afterLock = await dump(f);
			await sleep(2800);
			await f.evaluate(() => document.getElementById("v2Fire").click());
			await f.waitForFunction(() => window.__K.ev.some((e) => e[1] === "round-start"), { timeout: 20000 }).catch(() => {});
			await sleep(3000);
			const d = await dump(f);
			res[`C-lock-lifts-no-round-${speed}`] = { afterLock: { editing: afterLock.editing, noteNow: afterLock.noteNow, noteLog: afterLock.note }, keptCountAfterNextFire: keptCount(d), noteLog: d.note, roundStarts: d.ev.filter((e) => e === "round-start").length, errs };
			await p.close();
		}
	}
	// D. FIRE with zero picks and the field open (real game refusal)
	{
		const { p, f, errs } = await open(b, 390, 844, { init }); await instrument(f); await sleep(300);
		await openField(f); await sleep(200); await f.evaluate(() => document.getElementById("v2Fire").click()); await sleep(3000);
		const d = await dump(f);
		res["D-fire-zero-picks-field-open"] = { editing: d.editing, noteLog: d.note, ev: d.ev, states: d.states, errs };
		// then pick and fire with field closed: no stale note
		await pick(f); await sleep(300); await f.evaluate(() => document.getElementById("v2Fire").click()); await sleep(3500);
		const d2 = await dump(f);
		res["D-fire-zero-picks-field-open"].afterPickThenFire = { keptCount: keptCount(d2), noteLog: d2.note, roundStarts: d2.ev.filter((e) => e === "round-start").length };
		await p.close();
	}
} finally { await b.close(); fs.writeFileSync(`${OUT}/t1b-bet-kept-extras.json`, JSON.stringify(res, null, 1)); }
for (const [k, v] of Object.entries(res)) console.log(k, JSON.stringify(v).slice(0, 700));
