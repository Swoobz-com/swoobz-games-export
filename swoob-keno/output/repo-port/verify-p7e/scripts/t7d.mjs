import { launch, open, pick, sleep } from "./lib.mjs";
const b = await launch();
try {
	const { p, f } = await open(b, 390, 844);
	await pick(f); await sleep(300);
	await f.evaluate(() => {
		window.__E = [];
		const i = document.getElementById("kenoBetIn");
		const desc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "hidden");
		Object.defineProperty(i, "hidden", { configurable: true, get() { return desc.get.call(this); }, set(v) { window.__E.push(["hidden=" + v, new Error().stack.split("\n").slice(2, 7).join(" | ")]); desc.set.call(this, v); } });
		addEventListener("swoob:set-wager", (e) => window.__E.push(["set-wager", JSON.stringify(e.detail)]), true);
		const n = document.getElementById("kenoBetNote");
		new MutationObserver(() => window.__E.push(["note", n.textContent, n.hidden])).observe(n, { childList: true, characterData: true, subtree: true, attributes: true });
		addEventListener("swoob:ui", (e) => { const d = e.detail || {}; window.__E.push(["ui:" + d.type, d.type === "state" ? `canStep=${d.canStep} wager=${d.wager}` : ""]); }, true);
	});
	await f.click("#v2Bet .v2-bet-val"); await sleep(250);
	await p.keyboard.type("5");
	await f.click("#v2Fire");
	await sleep(1200);
	for (const e of await f.evaluate(() => window.__E)) console.log(JSON.stringify(e));
} finally { await b.close(); }
