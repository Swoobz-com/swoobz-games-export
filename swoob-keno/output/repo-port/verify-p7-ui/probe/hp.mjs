// helpers for player-side probes: real taps (touch on phones, mouse on desktop) after bringing the target into view
import { sleep } from "./lib.mjs";
export const mk = (p, f, w) => {
	const vh = () => p.evaluate(() => innerHeight);
	const tapSel = async (sel, nth = 0) => {
		const e = (await f.$$(sel))[nth]; let bb = await e.boundingBox(); const H = await vh();
		if (bb.y + bb.height / 2 > H - 90 || bb.y < 70) { await p.evaluate((d) => scrollBy(0, d), Math.round(bb.y + bb.height / 2 - H / 2)); await sleep(350); bb = await e.boundingBox(); }
		const x = bb.x + bb.width / 2, y = bb.y + bb.height / 2;
		if (w < 1024) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y);
		await sleep(120); return bb;
	};
	const txt = (sel) => f.evaluate((s) => { const e = document.querySelector(s); return e ? e.innerText.replace(/\s+/g, " ").trim() : null; }, sel);
	const idle = () => f.waitForFunction(() => document.documentElement.dataset.roundState === "idle" && !document.documentElement.hasAttribute("data-lkn-auto"), { timeout: 180000, polling: 100 });
	return { tapSel, txt, idle, vh };
};
