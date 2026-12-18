// Control for the touch-scroll check at 390x844: a swipe on the demo band (host DOM)
// vs a swipe on the game frame. Tells whether the gesture tool works and whether
// the frame chains a touch scroll to the page.
import { createRequire } from "node:module";

const req = createRequire(
	"C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json",
);
const puppeteer = req("puppeteer-core");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({
	executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
	headless: true,
});
try {
	for (const target of ["band", "frame", "frame-touchscreen"]) {
		const p = await b.newPage();
		await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
		await p.goto("http://127.0.0.1:5495/casino/keno", { waitUntil: "domcontentloaded" });
		await p.waitForSelector("iframe", { timeout: 120000 });
		const f = await (await p.$("iframe")).contentFrame();
		await f.waitForFunction(() => window.__lkn && document.querySelector("#v2Fire"), { timeout: 120000 });
		await sleep(2500);
		const pt = await p.evaluate((t) => {
			const e = t === "band" ? document.querySelector('[data-testid="originals-demo-band"] p') : document.querySelector("iframe");
			const r = e.getBoundingClientRect();
			return { x: Math.round(r.left + r.width / 2), y: Math.round(t === "band" ? r.top + r.height / 2 : r.top + 300) };
		}, target);
		if (target === "frame-touchscreen") {
			await p.touchscreen.touchStart(pt.x, pt.y);
			for (let i = 1; i <= 10; i++) await p.touchscreen.touchMove(pt.x, pt.y - i * 25);
			await p.touchscreen.touchEnd();
		} else {
			const cdp = await p.createCDPSession();
			await cdp.send("Input.synthesizeScrollGesture", { x: pt.x, y: pt.y, yDistance: -250, gestureSourceType: "touch", speed: 800 });
		}
		await sleep(800);
		const y = await p.evaluate(() => Math.round(window.scrollY));
		console.log(target, JSON.stringify(pt), "scrollY after swipe:", y);
		await p.close();
	}
} finally {
	await b.close();
}
