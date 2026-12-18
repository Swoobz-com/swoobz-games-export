import { createRequire } from "node:module";
export const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const URL0 = process.env.URL0 || "http://127.0.0.1:5631/";
export const OUT = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/verify-p7f";
export const launch = () => puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--no-sandbox"] });
export async function open(b, w, h, init = null) {
	const p = await b.newPage();
	if (init) await p.evaluateOnNewDocument(init);
	await p.setViewport({ width: w, height: h, deviceScaleFactor: 2, isMobile: w < 1024, hasTouch: w < 1024 });
	const errs = [];
	p.on("pageerror", (e) => errs.push("pageerror: " + e.message));
	p.on("console", (m) => { if (m.type() === "error") errs.push("console.error: " + m.text()); });
	await p.goto(URL0, { waitUntil: "load", timeout: 120000 });
	const el = await p.$("iframe"); const f = await el.contentFrame();
	await f.waitForFunction(() => window.__lkn && document.querySelector("#v2Fire") && document.documentElement.dataset.roundState === "idle", { timeout: 90000 });
	await f.evaluate(() => document.fonts.ready); await sleep(1500);
	return { p, f, el, errs };
}
export const pick = (f, list = [3, 7, 12, 20, 33]) => f.evaluate((l) => { for (const i of l) document.querySelectorAll("#board .cell")[i].click(); }, list);
