// Task 7 root cause: order of swoob:ui events around FIRE with the field open
import fs from "node:fs";
import { launch, open, pick, sleep, OUT } from "./lib.mjs";
const b = await launch();
try {
	const { p, f } = await open(b, 390, 844);
	await pick(f); await sleep(300);
	await f.evaluate(() => {
		window.__E = [];
		const n = document.getElementById("kenoBetNote"), i = document.getElementById("kenoBetIn");
		for (const t of ["swoob:ui","swoob:set-wager","pointerdown","mousedown","click","focusout"])  addEventListener(t, (e) => { const d = e.detail || {}; window.__E.push([Math.round(performance.now()), d.type || t + ":" + (e.target.id||e.target.tagName) + (d.micro?":"+d.micro:""), d.type === "state" ? `canStep=${d.canStep} busy=${d.busy} auto=${d.auto}` : "", `field=${!i.hidden}`, `note=${n.textContent}`]); }, true);
		// bubble-phase listener AFTER the console's own: shows the result of its handling
		addEventListener("swoob:ui", (e) => { const d = e.detail || {}; window.__E.push([Math.round(performance.now()), "after:" + d.type, "", `field=${!i.hidden}`, `note=${n.textContent}`]); });
	});
	await f.click("#v2Bet .v2-bet-val"); await sleep(250);
	await p.keyboard.type("5");
	await f.click("#v2Fire");
	await sleep(1500);
	const E = await f.evaluate(() => window.__E);
	for (const e of E) console.log(JSON.stringify(e));
} finally { await b.close(); }

