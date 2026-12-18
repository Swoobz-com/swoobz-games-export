// Claim 2: AUTO plate ink contrast against the real painted background (two screenshots: with ink, with ink made transparent)
import fs from "node:fs";
import { launch, open, pick, chip, sleep, SIZES, OUT } from "./lib.mjs";
const only = process.env.SZ ? process.env.SZ.split(",") : null;
const b = await launch();
const all = [];
const decodeFn = async (A, B) => {
	const dec = async (s) => { const im = new Image(); im.src = "data:image/png;base64," + s; await im.decode(); const c = new OffscreenCanvas(im.width, im.height); const x = c.getContext("2d"); x.drawImage(im, 0, 0); return x.getImageData(0, 0, im.width, im.height).data; };
	const a = await dec(A), bg = await dec(B);
	const k = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
	const L = (d, i) => 0.2126 * k(d[i]) + 0.7152 * k(d[i + 1]) + 0.0722 * k(d[i + 2]);
	const diffs = [];
	for (let i = 0; i < a.length; i += 4) { const d = Math.abs(a[i] - bg[i]) + Math.abs(a[i + 1] - bg[i + 1]) + Math.abs(a[i + 2] - bg[i + 2]); if (d > 120) diffs.push([d, i]); }
	diffs.sort((x, y) => y[0] - x[0]);
	const core = diffs.slice(0, Math.max(1, Math.floor(diffs.length * 0.5)));
	const crs = core.map(([, i]) => { const l1 = L(a, i), l2 = L(bg, i); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); }).sort((x, y) => x - y);
	const q = (p) => crs.length ? +crs[Math.min(crs.length - 1, Math.floor(crs.length * p))].toFixed(2) : null;
	const full = diffs.map(([, i]) => { const l1 = L(a, i), l2 = L(bg, i); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); }).sort((x, y) => x - y);
	return { inkPx: diffs.length, corePx: core.length, coreMin: q(0), coreP5: q(0.05), coreMedian: q(0.5), allP5: full.length ? +full[Math.floor(full.length * 0.05)].toFixed(2) : null, allMin: full.length ? +full[0].toFixed(2) : null };
};
try {
	for (const [w, h] of SIZES) {
		if (only && !only.includes(`${w}x${h}`)) continue;
		const { p, f, el, errs } = await open(b, w, h);
		const p2 = p;
		const info = () => f.evaluate(() => { const a = document.getElementById("v2Auto"); const r = a.getBoundingClientRect(); const cs = getComputedStyle(a); return { text: a.innerText.replace(/\n/g, " | "), cls: a.className, dis: a.getAttribute("aria-disabled"), pressed: a.getAttribute("aria-pressed"), exp: a.getAttribute("aria-expanded"), box: [r.x, r.y, r.width, r.height], color: cs.color, shadow: cs.textShadow, bgimg: cs.backgroundImage.slice(0, 60), dpr: devicePixelRatio }; });
		const meas = async (n) => {
			const i = await info();
			const fr = await el.boundingBox();
			const clip = { x: fr.x + i.box[0], y: fr.y + i.box[1], width: i.box[2], height: i.box[3] };
			const A = (await p.screenshot({ clip, encoding: "base64", captureBeyondViewport: false }));
			fs.writeFileSync(`${OUT}/plate-${w}x${h}-${n}-ink.png`, Buffer.from(A, "base64"));
			const hide = () => f.evaluate(() => { const a = document.getElementById("v2Auto"); window.__sv = []; for (const e of [a, ...a.querySelectorAll("*")]) { window.__sv.push([e, e.getAttribute("style")]); for (const [k, v] of [["color", "transparent"], ["text-shadow", "none"], ["-webkit-text-stroke", "0"], ["filter", "none"], ["fill", "transparent"], ["stroke", "transparent"]]) e.style.setProperty(k, v, "important"); if (e.tagName === "IMG") e.style.setProperty("visibility", "hidden", "important"); } });
			const unhide = () => f.evaluate(() => { for (const [e, s] of window.__sv) { if (s === null) e.removeAttribute("style"); else e.setAttribute("style", s); } });
			await hide();
			await sleep(60);
			const B = (await p.screenshot({ clip, encoding: "base64", captureBeyondViewport: false }));
			fs.writeFileSync(`${OUT}/plate-${w}x${h}-${n}-bg.png`, Buffer.from(B, "base64"));
			await unhide();
			const m = await p.evaluate(decodeFn, A, B);
			all.push({ size: `${w}x${h}`, state: n, text: i.text, cls: i.cls, color: i.color, shadow: i.shadow, ...m });
		};
		await pick(f);
		await sleep(300);
		await meas("idle");
		await f.evaluate(() => document.getElementById("auto").click()); await sleep(500);
		await meas("card-open");
		await chip(f, "autoRounds", "25"); await sleep(300);
		await meas("armed-open");
		await f.evaluate(() => document.getElementById("auto").click()); await sleep(700);
		await meas("armed-closed");
		await f.evaluate(() => document.getElementById("auto").click()); await sleep(500);
		await f.evaluate(() => document.getElementById("lknAutoGo").click());
		await sleep(2500);
		await meas("running");
		await sleep(1500);
		await meas("running2");
		// stop the run
		await f.evaluate(() => document.getElementById("v2Fire").click()); await sleep(500);
		console.log("done", w, h, JSON.stringify(errs));
		await p.close();
	}
} finally { await b.close(); }
fs.writeFileSync(`${OUT}/b-plate.json`, JSON.stringify(all, null, 1));
for (const r of all) console.log(`${r.size} ${r.state.padEnd(12)} "${r.text}" cls=[${r.cls}] ink=${r.corePx}px min=${r.coreMin} p5=${r.coreP5} med=${r.coreMedian} allP5=${r.allP5} allMin=${r.allMin} color=${r.color}`);


