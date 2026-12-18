import { createRequire } from "node:module";
export const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const URL0 = "http://127.0.0.1:5495/casino/keno";
export async function launch() {
	return puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--no-sandbox", ...(process.env.AUTOPLAY_AUDIO ? ["--autoplay-policy=no-user-gesture-required"] : [])] });
}
/** Open the route at w x h; returns { p, f, el } (page, iframe frame, iframe handle). */
export async function open(b, w, h, { rm = false, mobile = w < 1024, url = URL0 } = {}) {
	const p = await b.newPage();
	await p.setViewport({ width: w, height: h, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
	if (rm) await p.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
	await p.goto(url, { waitUntil: "load", timeout: 180000 });
	await p.waitForFunction(() => document.querySelector("iframe")?.contentDocument?.documentElement?.dataset.roundState === "idle", { timeout: 180000 });
	const el = await p.$("iframe");
	const f = await el.contentFrame();
	await f.waitForFunction(() => window.__lkn && document.querySelector("#v2Fire"), { timeout: 60000 });
	await f.evaluate(() => document.fonts.ready);
	await sleep(1200);
	return { p, f, el };
}
export const pick = (f, list = [3, 7, 12, 20, 33]) => f.evaluate((l) => { for (const i of l) document.querySelectorAll("#board .cell")[i].click(); }, list);
