// node sweep.mjs <port> <label> <hFrom> <hTo> <step> [widths csv] [shotHeights csv]
// Loads the KenoScene harness on a tall viewport, forces the iframe to each height (like the p5b sweep),
// and records: pennant-to-row-1 clearance, pairwise overlaps of the main blocks, anything outside the frame.
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
const req = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json");
const puppeteer = req("puppeteer-core");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [port, label, hFrom, hTo, step, widthsCsv = "360,390,430", shotCsv = ""] = process.argv.slice(2);
const WIDTHS = widthsCsv.split(",").map(Number);
const SHOTS = new Set(shotCsv.split(",").filter(Boolean).map(Number));
const GROUPS = {
	pennants: [".lkn-flag"],
	cells: ["#board .cell"],
	risk: ["#v2Risk"],
	chart: ["#v2Chart"],
	fire: ["#v2Fire"],
	fireRow: ["#v2Random", "#v2Clear"],
	betRow: ["#v2Auto", "#v2Bet", "#v2Turbo"],
	strip: ["#v2Strip"],
	plate: ["#v2Plate"],
	tags: ["#lknSafe", "#lknSeal"],
};
function measure(groups) {
	const items = [];
	for (const [g, sels] of Object.entries(groups))
		for (const s of sels)
			for (const e of document.querySelectorAll(s)) {
				const r = e.getBoundingClientRect();
				const cs = getComputedStyle(e);
				if (!(r.width > 0 && r.height > 0) || cs.visibility === "hidden" || Number(cs.opacity) < 0.05) continue;
				items.push({ g, s, r });
			}
	const pairs = {};
	let tagPlate = 0;
	let n = 0;
	for (let a = 0; a < items.length; a++)
		for (let b = a + 1; b < items.length; b++) {
			const A = items[a];
			const B = items[b];
			if (A.g === B.g && A.g !== "fireRow" && A.g !== "betRow") continue;
			if ((A.g === "plate" && B.g === "tags") || (A.g === "tags" && B.g === "plate")) { tagPlate = Math.max(tagPlate, Math.round(Math.min(A.r.bottom, B.r.bottom) - Math.max(A.r.top, B.r.top))); continue; } // p5d: only the tags may hang into the display-only plate (by design); pennants vs plate counts
			const ox = Math.min(A.r.right, B.r.right) - Math.max(A.r.left, B.r.left);
			const oy = Math.min(A.r.bottom, B.r.bottom) - Math.max(A.r.top, B.r.top);
			if (ox > 0.5 && oy > 0.5) {
				n++;
				const k = `${A.s} x ${B.s}`;
				pairs[k] = Math.max(pairs[k] ?? 0, Math.round(oy));
			}
		}
	const H = innerHeight;
	const W = innerWidth;
	const outside = items.filter((it) => it.r.top < -1 || it.r.bottom > H + 1 || it.r.left < -1 || it.r.right > W + 1).map((it) => it.s);
	const fl = items.filter((i) => i.g === "pennants");
	const ce = items.filter((i) => i.g === "cells");
	const tipMax = fl.length ? Math.max(...fl.map((i) => i.r.bottom)) : null;
	const topMin = fl.length ? Math.min(...fl.map((i) => i.r.top)) : null;
	const row1 = ce.length ? Math.min(...ce.map((i) => i.r.top)) : null;
	const bd = document.getElementById("board")?.getBoundingClientRect();
	const nums = [...document.querySelectorAll(".lkn-flag b")].map((e) => parseFloat(getComputedStyle(e).fontSize));
	return { tagPlate, numPx: nums.length ? +Math.min(...nums).toFixed(2) : null, rowGap: document.getElementById("board")?.style.rowGap || "", n, pairs, outside: outside.length, outsideWho: [...new Set(outside)], clear: tipMax != null && row1 != null ? +(row1 - tipMax).toFixed(1) : null, tipMax: tipMax == null ? null : +tipMax.toFixed(1), topMin: topMin == null ? null : +topMin.toFixed(1), row1: row1 == null ? null : +row1.toFixed(1), boardTop: bd ? +bd.top.toFixed(1) : null, nFlags: fl.length, iH: H, iW: W };
}
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--no-sandbox"] });
const res = {};
const outDir = `../sweep/${label}`;
mkdirSync(outDir, { recursive: true });
try {
	for (const w of WIDTHS) {
		const p = await b.newPage();
		await p.setViewport({ width: w, height: 1000, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
		await p.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
		await p.setCacheEnabled(false);
		await p.goto(`http://127.0.0.1:${port}/?mode=practice`, { waitUntil: "load" });
		await p.waitForFunction(() => { const d = document.querySelector("iframe")?.contentDocument?.documentElement; return d && d.dataset.roundState === "idle"; }, { timeout: 60000 });
		const fh = await p.$("iframe");
		const f = await fh.contentFrame();
		await f.waitForFunction(() => window.__lkn && document.querySelector("#v2Fire"), { timeout: 60000 });
		await sleep(1500);
		res[w] = [];
		for (let h = Number(hFrom); h <= Number(hTo); h += Number(step)) {
			await p.evaluate((hh) => {
				const el = document.querySelector("iframe");
				el.style.setProperty("height", `${hh}px`, "important");
				el.style.setProperty("flex", "none", "important");
			}, h);
			await sleep(500);
			await f.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
			await sleep(150);
			const o = await f.evaluate(measure, GROUPS);
			res[w].push({ h, ...o });
			if (SHOTS.has(h)) await fh.screenshot({ path: `${outDir}/frame-${w}x${h}.png` });
		}
		const bad = res[w].filter((r) => r.n > 0 || r.outside > 0 || (r.clear != null && r.clear < 8));
		console.log(w, "bad heights:", bad.length, "/", res[w].length, bad.length ? `max bad h=${Math.max(...bad.map((r) => r.h))}` : "");
		await p.close();
	}
} finally {
	writeFileSync(`../sweep/${label}/sweep-${label}.json`, JSON.stringify(res, null, 1));
	await b.close();
}
