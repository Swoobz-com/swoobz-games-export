import { createRequire } from "node:module";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [port, w, hs, fresh = "0"] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--no-sandbox"] });
async function open() {
	const p = await b.newPage();
	await p.setViewport({ width: +w, height: 1000, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
	await p.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
	await p.goto(`http://127.0.0.1:${port}/?mode=practice`, { waitUntil: "load" });
	await p.waitForFunction(() => document.querySelector("iframe")?.contentDocument?.documentElement.dataset.roundState === "idle", { timeout: 60000 });
	const f = await (await p.$("iframe")).contentFrame();
	await f.waitForFunction(() => window.__lkn && document.querySelector("#v2Fire"), { timeout: 60000 });
	await sleep(1500);
	return [p, f];
}
let [p, f] = await open();
for (const h of hs.split(",").map(Number)) {
	if (fresh === "1") { await p.close(); [p, f] = await open(); }
	await p.evaluate((hh) => { const e = document.querySelector("iframe"); e.style.setProperty("height", hh + "px", "important"); e.style.setProperty("flex", "none", "important"); }, h);
	await sleep(700);
	const o = await f.evaluate(() => {
		const q = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.top * 10) / 10, Math.round(r.bottom * 10) / 10]; };
		const cells = [...document.querySelectorAll("#board .cell")].map((e) => e.getBoundingClientRect());
		const rows = [...new Set(cells.map((c) => Math.round(c.top)))];
		const bs = document.getElementById("board").style;
		return { H: innerHeight, plate: q("#v2Plate"), flags: q(".lkn-flags"), shore: q(".lkn-shore"), stageWrap: q(".stage-wrap"), board: q("#board"), rows, cellH: cells[0].height, risk: q("#v2Risk"), chart: q("#v2Chart"), fire: q("#v2Fire"), rnd: q("#v2Random"), auto: q("#v2Auto"), bet: q("#v2Bet"), strip: q("#v2Strip"), lift: bs.getPropertyValue("--board-lift"), pin: bs.getPropertyValue("--board-pin"), geo: window.__lkn.geo && { fw: window.__lkn.geo.fw, fh: window.__lkn.geo.fh } };
	});
	console.log(h, JSON.stringify(o));
}
await b.close();
