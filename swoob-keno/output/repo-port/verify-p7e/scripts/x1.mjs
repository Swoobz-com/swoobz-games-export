// explore: which real actions toggle canStep without a round, and does mousedown on FIRE/Start steal focus
import { launch, open, pick, sleep } from "./lib.mjs";
const b = await launch();
try {
	const { p, f, errs } = await open(b, 390, 844);
	await pick(f); await sleep(300);
	await f.evaluate(() => {
		const S = (window.__X = { st: [], ev: [] });
		addEventListener("swoob:ui", (e) => { const d = e.detail || {}; const t = Math.round(performance.now()); if (d.type === "state") { const k = [d.canStep, d.busy, d.auto, d.wager].join("/"); if (S.st[S.st.length - 1]?.[1] !== k) S.st.push([t, k]); } else S.ev.push([t, d.type]); });
		const fire = document.getElementById("v2Fire");
		for (const n of ["pointerdown", "mousedown", "touchstart", "focus", "blur"]) fire.addEventListener(n, (e) => S.ev.push([Math.round(performance.now()), "FIRE." + n + (e.defaultPrevented ? "(prevented)" : "")]), true);
	});
	const snap = async (label) => console.log(label, JSON.stringify(await f.evaluate(() => ({ st: window.__X.st.slice(-4), ev: window.__X.ev.slice(-6), editing: !document.getElementById("kenoBetIn").hidden, active: document.activeElement?.id || document.activeElement?.className, note: document.getElementById("kenoBetNote").textContent, auto: document.getElementById("auto")?.outerHTML.slice(0, 120) }))));
	await snap("start");
	await f.click("#v2Bet .v2-bet-val"); await sleep(200);
	await snap("field open");
	await f.click("#auto"); await sleep(500);
	await snap("after click #auto");
	console.log("auto panel go exists", await f.evaluate(() => !!document.getElementById("lknAutoGo")), "bet visible", await f.evaluate(() => { const r = document.querySelector("#v2Bet .v2-bet-val").getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return t?.id || t?.className; }));
	console.log("errs", errs);
	await p.close();
} finally { await b.close(); }
