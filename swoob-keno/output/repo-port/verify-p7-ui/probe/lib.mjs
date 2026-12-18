import { createRequire } from "node:module";
export const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const URL0 = process.env.KURL || "http://127.0.0.1:5495/casino/keno";
export const VPS = [[360,664],[375,667],[390,844],[412,915],[414,896],[430,932],[1440,900]];
export const launch = () => puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--no-sandbox"] });
export const pick = (f, l = [3, 7, 12, 20, 33]) => f.evaluate((a) => { for (const i of a) document.querySelectorAll("#board .cell")[i].click(); }, l);
export async function open(b, w, h, o = {}) {
	const mobile = o.mobile ?? w < 1024;
	const p = await b.newPage();
	await p.setViewport({ width: w, height: h, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
	if (o.rm) await p.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
	p.__errs = [];
	p.on("pageerror", (e) => p.__errs.push("pageerror " + String(e)));
	p.on("console", (m) => { if (m.type() === "error") p.__errs.push("console " + m.text()); });
	p.on("response", (r) => { if (r.status() >= 400) p.__errs.push("http" + r.status() + " " + r.url()); });
	await p.goto(URL0, { waitUntil: "load", timeout: 180000 });
	await p.waitForFunction(() => document.querySelector("iframe")?.contentDocument?.documentElement?.dataset.roundState === "idle", { timeout: 180000 });
	const el = await p.$("iframe");
	const f = await el.contentFrame();
	await f.waitForFunction(() => window.__lkn && document.querySelector("#v2Fire"), { timeout: 60000 });
	await f.evaluate(() => document.fonts.ready);
	await sleep(1000);
	return { p, f, el };
}
