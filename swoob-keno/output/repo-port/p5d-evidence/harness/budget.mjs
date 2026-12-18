// node budget.mjs <port> <w:h,...>
// For each phone width and frame height, measures the short-frame fit inputs on the NATURAL layout
// (the board's fit styles are lifted for one synchronous read, then put back) and the fitted result.
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
const req = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json");
const puppeteer = req("puppeteer-core");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [port, list = "360:664,375:664,390:708,393:716,412:779,430:796", out = "budget.json"] = process.argv.slice(2);
function budget() {
	const HOOK = { W: 1536, pw: 138.2, ys: [373, 431, 476, 505, 521, 524, 503, 475, 435, 370] };
	const board = document.getElementById("board");
	const wrap = board.closest(".stage-wrap");
	const keep = [board.style.rowGap, wrap.style.translate];
	board.style.removeProperty("row-gap");
	wrap.style.removeProperty("translate");
	const cells = board.querySelectorAll(".cell");
	const cols = Number(getComputedStyle(board).getPropertyValue("--cols")) || 8;
	const r1 = cells[0].getBoundingClientRect(), r2 = cells[cols].getBoundingClientRect(), bb = board.getBoundingClientRect();
	const rail = document.getElementById("v2Risk").getBoundingClientRect(), plate = document.getElementById("v2Plate").getBoundingClientRect();
	board.style.rowGap = keep[0];
	wrap.style.translate = keep[1];
	const vw = innerWidth, s = vw / HOOK.W, fw0 = HOOK.pw * s, hang = (fw0 * 415) / 300 * (1 - 1 / 415);
	const hooks = HOOK.ys.map((y, i) => [(i + 0.5) * 153.6 * s, y * s]);
	const need = Math.max(...hooks.map((h) => h[1])) + hang + 8 - r1.top;
	const gaps = Math.ceil(cells.length / cols) - 1, gap0 = r2.top - r1.bottom, ch = r1.height;
	const tight = (f) => Math.max(0, gap0 - Math.min(gap0, f * ch)) * gaps;
	const tagTop = Math.round(plate.bottom - 6);
	const center = hooks.filter(([x]) => Math.abs(x - vw / 2) - fw0 / 2 < 116 && Math.abs(x - vw / 2) + fw0 / 2 > 4);
	const fl = [...document.querySelectorAll(".lkn-flag")].map((e) => e.getBoundingClientRect());
	const nums = [...document.querySelectorAll(".lkn-flag b")].map((e) => parseFloat(getComputedStyle(e).fontSize));
	const c1 = [...cells].map((c) => c.getBoundingClientRect().top);
	return {
		vw, H: innerHeight, need: +need.toFixed(1), r1top: +r1.top.toFixed(1), ch: +ch.toFixed(1), gap0: +gap0.toFixed(1), gaps,
		tight25: +tight(0.25).toFixed(1), tight10: +tight(0.1).toFixed(1), tight0: +tight(0).toFixed(1),
		railRoom: +(rail.top - bb.bottom).toFixed(1), plateTop: +plate.top.toFixed(1), plateBottom: +plate.bottom.toFixed(1), plateL: +plate.left.toFixed(1), plateR: +plate.right.toFixed(1),
		upRoom34: +Math.min(...center.map(([, y]) => y - (tagTop + 34 + 3))).toFixed(1),
		hang: +hang.toFixed(1), fw0: +fw0.toFixed(2), kMin11: +(11 / (fw0 * 0.5)).toFixed(3), shrink11: +(hang * (1 - 11 / (fw0 * 0.5))).toFixed(1),
		fitted: { clear: +(Math.min(...c1) - Math.max(...fl.map((r) => r.bottom))).toFixed(1), numPx: +Math.min(...nums).toFixed(2), flagW: +(fl[0].right - fl[0].left).toFixed(1), flagTop: +Math.min(...fl.map((r) => r.top)).toFixed(1), rowGap: board.style.rowGap, tr: wrap.style.translate },
	};
}
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--no-sandbox"] });
const res = [];
try {
	const byW = new Map();
	for (const it of list.split(",")) { const [w, h] = it.split(":").map(Number); byW.set(w, [...(byW.get(w) ?? []), h]); }
	for (const [w, hs] of byW) {
		const p = await b.newPage();
		await p.setViewport({ width: w, height: 1000, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
		await p.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
		await p.goto(`http://127.0.0.1:${port}/?mode=practice`, { waitUntil: "load" });
		await p.waitForFunction(() => { const d = document.querySelector("iframe")?.contentDocument?.documentElement; return d && d.dataset.roundState === "idle"; }, { timeout: 60000 });
		const f = await (await p.$("iframe")).contentFrame();
		await f.waitForFunction(() => window.__lkn && document.querySelector("#v2Fire"), { timeout: 60000 });
		await sleep(1500);
		for (const h of hs) {
			await p.evaluate((hh) => { const el = document.querySelector("iframe"); el.style.setProperty("height", `${hh}px`, "important"); el.style.setProperty("flex", "none", "important"); }, h);
			await sleep(600);
			await f.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
			await sleep(150);
			const o = await f.evaluate(budget);
			res.push({ w, h, ...o });
			console.log(JSON.stringify({ w, h, ...o }));
		}
		await p.close();
	}
} finally {
	writeFileSync(out, JSON.stringify(res, null, 1));
	await b.close();
}
