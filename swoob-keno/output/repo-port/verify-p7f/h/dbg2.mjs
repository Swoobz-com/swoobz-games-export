import { launch, open, pick, sleep } from "./lib.mjs";
const b = await launch();
try {
	const { p, f, el } = await open(b, 390, 844);
	await pick(f);
	console.log(JSON.stringify(await f.evaluate(() => {
		const d = (id) => { const e = document.getElementById(id); if (!e) return null; const cs = getComputedStyle(e); return { tag: e.tagName, type: e.type, disabled: e.disabled, tab: e.tabIndex, vis: cs.visibility, disp: cs.display, pe: cs.pointerEvents, w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height, parent: e.parentElement?.id, fireEq: e === document.getElementById("v2Fire") }; };
		return { play: d("play"), auto: d("auto"), v2Fire: d("v2Fire"), go: d("lknAutoGo"), bet: !!document.querySelector("#v2Bet .v2-bet-val"), betval: document.querySelector("#v2Bet .v2-bet-val")?.outerHTML.slice(0, 160), fireInPlay: document.getElementById("play")?.contains(document.getElementById("v2Fire")) , playInFire: document.getElementById("v2Fire")?.contains(document.getElementById("play")) };
	})));
} finally { await b.close(); }
