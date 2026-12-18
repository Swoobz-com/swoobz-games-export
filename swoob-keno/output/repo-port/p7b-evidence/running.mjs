import fs from "node:fs";
import { launch, open, pick, sleep } from "./lib.mjs";
// node running.mjs <tag> : starts autoplay (25 rounds, loss Off) at 4 sizes and measures the running AUTO plate text.
// Method: screenshot the plate (device pixels), take the pixels inside the text's line box, split them into glyph pixels
// (within 45 of the text colour) and background pixels (more than 200 away from it), then contrast = WCAG ratio between
// the text colour and each background pixel. Reported: the median background and the darkest 5 % of it (the worst case for dark text).
const tag = process.argv[2] || "now";
const SIZES = [[360, 664], [375, 667], [390, 844], [1440, 900]];
const lum = (r, g, b) => {
	const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
	return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const b = await launch();
for (const [w, h] of SIZES) {
	const { p, f, el } = await open(b, w, h);
	await pick(f);
	await f.evaluate(() => document.getElementById("auto").click());
	await sleep(400);
	await f.evaluate(() => {
		const c = (sel, v) => [...document.querySelectorAll(`.lkn-chips[data-for="${sel}"] .lkn-chip`)].find((x) => x.dataset.v === v)?.click();
		c("autoRounds", "25");
		c("autoLoss", "off");
	});
	await sleep(300);
	await f.evaluate(() => document.getElementById("lknAutoGo").click());
	await sleep(2500);
	if (process.env.BEFORE) {
		// emulate the shipped rule from before round 7b: light text on the light plate
		await f.evaluate(() => {
			const s = document.createElement("style");
			const sel = 'html[data-look="n"][data-lkn-auto]:not(#nza):not(#nzb):not(#nzc):not(#kza) #v2 #v2Auto[aria-disabled="true"]';
			s.textContent = `${sel}{color:#f4fbfc !important} ${sel}::before{background:#f4fbfc !important}`;
			document.head.append(s);
		});
		await sleep(200);
	}
	const info = await f.evaluate(() => {
		const a = document.getElementById("v2Auto");
		const cs = getComputedStyle(a);
		const range = document.createRange();
		range.selectNodeContents(a);
		const rects = [...range.getClientRects()].map((r) => ({ x: r.x, y: r.y, w: r.width, h: r.height }));
		const r = a.getBoundingClientRect();
		return { text: a.textContent, color: cs.color, fill: cs.webkitTextFillColor, opacity: cs.opacity, filter: cs.filter, plate: { x: r.x, y: r.y, w: r.width, h: r.height }, rects, dpr: devicePixelRatio };
	});
	const fr = await el.boundingBox();
	const c = { x: fr.x + info.plate.x - 2, y: fr.y + info.plate.y - 2, width: info.plate.w + 4, height: info.plate.h + 4 };
	await p.screenshot({ path: `shots/${tag}-running-${w}x${h}-plate.png`, clip: c, captureBeyondViewport: true });
	const A = fs.readFileSync(`shots/${tag}-running-${w}x${h}-plate.png`).toString("base64");
	const k = info.dpr;
	const reg = info.rects.filter((r) => r.w > 4).map((r) => ({ x: Math.round((r.x - (info.plate.x - 2)) * k), y: Math.round((r.y - (info.plate.y - 2)) * k), w: Math.round(r.w * k), h: Math.round(r.h * k) }));
	const page2 = await b.newPage();
	await page2.goto("about:blank");
	const px = await page2.evaluate(async (A, reg) => {
		const im = await new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = "data:image/png;base64," + A; });
		const cv = document.createElement("canvas"); cv.width = im.width; cv.height = im.height;
		const x = cv.getContext("2d"); x.drawImage(im, 0, 0);
		const out = [];
		for (const r of reg) {
			const d = x.getImageData(Math.max(0, r.x), Math.max(0, r.y), Math.max(1, Math.min(r.w, im.width - r.x)), Math.max(1, Math.min(r.h, im.height - r.y))).data;
			for (let q = 0; q < d.length; q += 4) out.push([d[q], d[q + 1], d[q + 2]]);
		}
		return out;
	}, A, reg);
	await page2.close();
	const tcol = (info.fill.match(/\d+/g) || []).slice(0, 3).map(Number);
	const lt = lum(tcol[0], tcol[1], tcol[2]);
	const dist = ([r, g, bl]) => Math.abs(r - tcol[0]) + Math.abs(g - tcol[1]) + Math.abs(bl - tcol[2]);
	const glyph = px.filter((q) => dist(q) < 45).length;
	const bg = px.filter((q) => dist(q) > 200).map(([r, g, bl]) => ratio(lt, lum(r, g, bl))).sort((m, n) => m - n);
	const at = (q) => (bg.length ? +bg[Math.min(bg.length - 1, Math.floor(bg.length * q))].toFixed(2) : null);
	console.log(`${w}x${h}`, JSON.stringify({ text: info.text, color: info.color, fill: info.fill, opacity: info.opacity, filter: info.filter, glyphPx: glyph, bgPx: bg.length, contrastWorst5pct: at(0.05), contrastMedian: at(0.5) }));
	await p.close();
}
await b.close();
