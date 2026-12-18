import { createRequire } from "node:module";
export const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const URL0 = process.env.URL0 || "http://127.0.0.1:5510/";
export const OUT = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/p7f-evidence";
export const SIZES = [[360, 664], [375, 667], [390, 844], [412, 915], [430, 932], [1440, 900]];
export async function launch() {
	return puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--no-sandbox"] });
}
/** open page; iframe inner height = h (page is 40px taller on mobile for the host bar) */
export async function open(b, w, h, { mobile = w < 1024, url = URL0, init = null } = {}) {
	const p = await b.newPage();
	if (init) await p.evaluateOnNewDocument(init);
	await p.setViewport({ width: w, height: h + (mobile ? 40 : 0), deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
	const errs = [];
	p.on("pageerror", (e) => errs.push("pageerror: " + e.message));
	p.on("console", (m) => { if (m.type() === "error") errs.push("console.error: " + m.text()); });
	await p.goto(url, { waitUntil: "load", timeout: 120000 });
	await p.waitForFunction(() => document.querySelector("iframe")?.contentDocument?.documentElement?.dataset.roundState === "idle", { timeout: 120000 });
	const el = await p.$("iframe");
	const f = await el.contentFrame();
	await f.waitForFunction(() => window.__lkn && document.querySelector("#v2Fire"), { timeout: 60000 });
	await f.evaluate(() => document.fonts.ready);
	await sleep(1200);
	return { p, f, el, errs };
}
export const pick = (f, list = [3, 7, 12, 20, 33]) => f.evaluate((l) => { for (const i of l) document.querySelectorAll("#board .cell")[i].click(); }, list);
export const chip = (f, g, v) => f.evaluate((g, v) => [...document.querySelectorAll(`.lkn-chips[data-for="${g}"] .lkn-chip`)].find((x) => x.dataset.v === v).click(), g, v);
export const lum = (r, g, b) => { const k = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * k(r) + 0.7152 * k(g) + 0.0722 * k(b); };
export const cr = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
