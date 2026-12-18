// node pix.mjs png x y w h : contrast of the lightest text-like pixels vs the plate fill (median) in a region (image px)
import { readFileSync } from "node:fs";
import { launch } from "./lib.mjs";
const [png, x, y, w, h] = process.argv.slice(2);
const b = await launch(); const p = await b.newPage();
const url = "data:image/png;base64," + readFileSync(png).toString("base64");
await p.setContent("<canvas id=c></canvas>");
const r = await p.evaluate(async (u, x, y, w, h) => {
	const img = new Image(); img.src = u; await img.decode();
	const c = document.getElementById("c"); c.width = img.width; c.height = img.height; const g = c.getContext("2d"); g.drawImage(img, 0, 0);
	const d = g.getImageData(+x, +y, +w, +h).data, px = [];
	for (let i = 0; i < d.length; i += 4) px.push([d[i], d[i + 1], d[i + 2]]);
	const L = (q) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(q[0]) + 0.7152 * f(q[1]) + 0.0722 * f(q[2]); };
	const ls = px.map(L).sort((a, b) => a - b); const med = ls[Math.floor(ls.length / 2)], hi = ls[Math.floor(ls.length * 0.99)], lo = ls[Math.floor(ls.length * 0.01)];
	const cr = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
	return { median: med, p99: hi, p1: lo, medianVsP99: cr(med, hi), medianVsP1: cr(med, lo), n: px.length };
}, url, x, y, w, h);
console.log(png.split("/").pop(), JSON.stringify(r));
await b.close();
