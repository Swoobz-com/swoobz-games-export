// For each phone width: force the keno frame through a range of heights inside the
// real route and record the overlaps between the brief's seven groups. Finds the
// shortest frame look N lays out with zero overlaps at that width.
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const req = createRequire(
	"C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json",
);
const puppeteer = req("puppeteer-core");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const WIDTHS = (process.argv[2] ?? "360,375,390,393,412,430").split(",").map(Number);
const HEIGHTS = [];
for (let h = 640; h <= 900; h += 10) HEIGHTS.push(h);
const GROUPS = {
	pennants: [".lkn-flag"],
	cells: ["#board .cell"],
	risk: ["#v2Risk"],
	chart: ["#v2Chart"],
	fire: ["#v2Fire"],
	fireRow: ["#v2Random", "#v2Clear"],
	betRow: ["#v2Auto", "#v2Bet", "#v2Turbo"],
	strip: ["#v2Strip"],
};
function overlaps(groups) {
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
	let n = 0;
	for (let a = 0; a < items.length; a++)
		for (let b = a + 1; b < items.length; b++) {
			const A = items[a];
			const B = items[b];
			if (A.g === B.g && A.g !== "fireRow" && A.g !== "betRow") continue;
			const ox = Math.min(A.r.right, B.r.right) - Math.max(A.r.left, B.r.left);
			const oy = Math.min(A.r.bottom, B.r.bottom) - Math.max(A.r.top, B.r.top);
			if (ox > 0.5 && oy > 0.5) {
				n++;
				const k = `${A.s} x ${B.s}`;
				pairs[k] = Math.max(pairs[k] ?? 0, Math.round(oy));
			}
		}
	const H = innerHeight;
	const outside = items.filter((it) => it.r.top < -1 || it.r.bottom > H + 1).length;
	return { n, pairs, outside };
}
const b = await puppeteer.launch({
	executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
	headless: true,
});
const res = {};
try {
	for (const w of WIDTHS) {
		const p = await b.newPage();
		await p.setViewport({ width: w, height: 932, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
		await p.goto("http://127.0.0.1:5495/casino/keno", { waitUntil: "domcontentloaded" });
		await p.waitForSelector("iframe", { timeout: 120000 });
		const f = await (await p.$("iframe")).contentFrame();
		await f.waitForFunction(() => window.__lkn && document.querySelector("#v2Fire"), { timeout: 120000 });
		await sleep(2500);
		res[w] = [];
		for (const h of HEIGHTS) {
			await p.evaluate((hh) => {
				document.querySelector("iframe").style.setProperty("height", `${hh}px`, "important");
			}, h);
			await sleep(700);
			const o = await f.evaluate(overlaps, GROUPS);
			res[w].push({ h, ...o });
		}
		const firstClean = res[w].find((r, i, all) => all.slice(i).every((x) => x.n === 0 && x.outside === 0));
		console.log(w, "min clean frame height:", firstClean?.h ?? "none <= 900", res[w].map((r) => `${r.h}:${r.n}`).join(" "));
		await p.close();
	}
} finally {
	writeFileSync("../sweep.json", JSON.stringify(res, null, 1));
	await b.close();
}
