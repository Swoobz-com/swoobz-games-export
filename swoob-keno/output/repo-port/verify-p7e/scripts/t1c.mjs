// Task 1b: autoplay Start with field open, lock lifts with no round, two rounds in a row, FIRE with no picks
import fs from "node:fs";
import { launch, open, pick, chip, sleep, OUT } from "./lib.mjs";
const init = () => { try { localStorage.clear(); } catch {} };
const instrument = (f) => f.evaluate(() => {
	const S = (window.__K = { ev: [], note: [], setw: [], states: [] });
	addEventListener("swoob:ui", (e) => { const d = e.detail || {}; const t = Math.round(performance.now()); if (d.type === "state") { window.__last = JSON.parse(JSON.stringify(d)); const k = [d.canStep, d.busy, d.auto, d.wager].join("/"); if (S.states[S.states.length - 1]?.[1] !== k) S.states.push([t, k]); } else S.ev.push([t, d.type]); });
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
		// C. lock lifts with no round (synthetic state events through the real listener) then a normal FIRE with the field closed
		{
			const { p, f, errs } = await open(b, 390, 844, { init }); await pick(f); await setSpeed(f, speed); await instrument(f); await f.evaluate(() => { const c = document.querySelectorAll("#board .cell")[33]; c.click(); c.click(); }); await sleep(400);
			await openField(f); await sleep(200);
			await f.evaluate(() => {
				const mk = (canStep) => dispatchEvent(new CustomEvent("swoob:ui", { detail: { ...window.__last, canStep } }));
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
	} finally { await b.close(); fs.writeFileSync(`${OUT}/t1c-lock-lifts.json`, JSON.stringify(res, null, 1)); }
for (const [k, v] of Object.entries(res)) console.log(k, JSON.stringify(v).slice(0, 700));


