// node shot.mjs <port> <outDir> <w:h,w:h,...>  fresh page per frame, iframe forced to h, iframe screenshot at DPR2
import { mkdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [port, outDir, list] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--no-sandbox"] });
const sums = {};
try {
	for (const wh of list.split(",")) {
		const [w, h] = wh.split(":").map(Number);
		const p = await b.newPage();
		await p.setViewport({ width: w, height: 1000, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
		await p.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
		await p.setCacheEnabled(false);
		await p.goto(`http://127.0.0.1:${port}/?mode=practice`, { waitUntil: "load" });
		await p.waitForFunction(() => document.querySelector("iframe")?.contentDocument?.documentElement.dataset.roundState === "idle", { timeout: 60000 });
		await p.evaluate((hh) => {
			const e = document.querySelector("iframe");
			e.style.setProperty("height", `${hh}px`, "important");
			e.style.setProperty("flex", "none", "important");
		}, h);
		const el = await p.$("iframe");
		const f = await el.contentFrame();
		await f.waitForFunction(() => window.__lkn && document.querySelector("#v2Fire"), { timeout: 60000 });
		await f.evaluate(() => document.fonts.ready);
		await sleep(2200);
		const buf = await el.screenshot({ type: "png" });
		writeFileSync(`${outDir}/${w}x${h}.png`, buf);
		sums[`${w}x${h}`] = createHash("sha256").update(buf).digest("hex").slice(0, 16);
		await p.close();
	}
} finally {
	writeFileSync(`${outDir}/sums.json`, JSON.stringify(sums, null, 1));
	await b.close();
}
console.log(JSON.stringify(sums));
