import { launch, open, pick, sleep } from "./lib.mjs";
// the AUTO plate's text colour in idle (no picks), idle with picks, and with the card open
const b = await launch();
const { p, f } = await open(b, 390, 844);
const read = (tag) =>
	f.evaluate((tag) => {
		const a = document.getElementById("v2Auto");
		const cs = getComputedStyle(a);
		return { tag, text: a.textContent, color: cs.color, filter: cs.filter, opacity: cs.opacity, ariaDisabled: a.getAttribute("aria-disabled"), htmlAuto: document.documentElement.hasAttribute("data-lkn-auto"), phase: document.documentElement.dataset.lknPhase };
	}, tag);
console.log(JSON.stringify(await read("idle, no picks")));
await pick(f);
await sleep(300);
console.log(JSON.stringify(await read("idle, picks")));
await f.evaluate(() => document.getElementById("auto").click());
await sleep(500);
console.log(JSON.stringify(await read("card open")));
await b.close();
