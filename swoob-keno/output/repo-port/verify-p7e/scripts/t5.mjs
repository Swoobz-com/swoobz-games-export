// Task 5: stepper tap areas by elementFromPoint, bet field closed/open; bounding boxes old vs new
import fs from "node:fs";
import { launch, open, pick, sleep, OUT } from "./lib.mjs";
const VER = process.env.VER || "new";
const b = await launch();
const all = {};
const measure = (f) => f.evaluate(() => {
	const ext = (el) => {
		// sweep a 1px grid around the element and find the extent of points that hit it
		const r = el.getBoundingClientRect();
		let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9, n = 0;
		for (let x = Math.floor(r.left - 30); x <= Math.ceil(r.right + 30); x++) for (let y = Math.floor(r.top - 30); y <= Math.ceil(r.bottom + 30); y++) {
			const t = document.elementFromPoint(x + 0.5, y + 0.5);
			if (t === el || (t && el.contains(t))) { n++; if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y; }
		}
		// contiguity check on the center row/col
		const cx = Math.round(r.left + r.width / 2), cy = Math.round(r.top + r.height / 2);
		let runx = 0, bestx = 0; for (let x = minx; x <= maxx; x++) { const t = document.elementFromPoint(x + 0.5, cy + 0.5); if (t === el || el.contains(t)) { runx++; bestx = Math.max(bestx, runx); } else runx = 0; }
		let runy = 0, besty = 0; for (let y = miny; y <= maxy; y++) { const t = document.elementFromPoint(cx + 0.5, y + 0.5); if (t === el || el.contains(t)) { runy++; besty = Math.max(besty, runy); } else runy = 0; }
		return { box: [r.left, r.top, r.width, r.height].map((v) => +v.toFixed(2)), hitW: maxx - minx + 1, hitH: maxy - miny + 1, contigX: bestx, contigY: besty, area: n, hitBox: [minx, miny, maxx, maxy] };
	};
	const dec = document.getElementById("v2Dec"), inc = document.getElementById("v2Inc");
	const val = document.querySelector("#v2Bet .v2-bet-val");
	const vr = val.getBoundingClientRect();
	const hit = (x, y) => { const t = document.elementFromPoint(x, y); return t ? (t.id || t.className || t.tagName).toString().slice(0, 30) : null; };
	// all id'd elements in #v2 and a few classes: bounding boxes
	const boxes = {};
	for (const e of document.querySelectorAll("#v2, #v2 [id], .keno-betin, .keno-betnote, .v2-bet-val, .v2-bet-lbl")) {
		const r = e.getBoundingClientRect(); boxes[(e.id || e.className.toString().split(" ")[0] || e.tagName) + "|" + e.tagName] = [r.left, r.top, r.width, r.height].map((v) => +v.toFixed(2));
	}
	return { dec: ext(dec), inc: ext(inc), valBox: [vr.left, vr.top, vr.width, vr.height].map((v) => +v.toFixed(2)), valCenterHit: hit(vr.left + vr.width / 2, vr.top + vr.height / 2), valLeftEdgeHit: hit(vr.left + 1.5, vr.top + vr.height / 2), valRightEdgeHit: hit(vr.right - 1.5, vr.top + vr.height / 2), boxes, vw: innerWidth, vh: innerHeight, editing: !document.getElementById("kenoBetIn")?.hidden };
});
try {
	for (const [w, h] of [[360, 664], [375, 667], [390, 844]]) {
		const { p, f, errs } = await open(b, w, h);
		await pick(f);
		await sleep(400);
		const out = {};
		out.closed = await measure(f);
		await p.screenshot({ path: `${OUT}/t5-${VER}-closed-${w}x${h}.png` });
		// tap the BET value (real click at its centre) -> field opens
		await f.click("#v2Bet .v2-bet-val");
		await sleep(300);
		out.open = await measure(f);
		out.openAfterTap = out.open.editing;
		await p.screenshot({ path: `${OUT}/t5-${VER}-open-${w}x${h}.png` });
		// real click on a stepper while open: commits and steps? just record that Inc click works (bet changes)
		const before = await f.evaluate(() => document.querySelector("#v2Bet .v2-bet-val").textContent);
		await f.click("#v2Inc"); await sleep(250);
		out.afterInc = { before, after: await f.evaluate(() => document.querySelector("#v2Bet .v2-bet-val").textContent), editing: await f.evaluate(() => !document.getElementById("kenoBetIn").hidden) };
		await f.click("#v2Dec"); await sleep(250);
		out.afterDec = await f.evaluate(() => document.querySelector("#v2Bet .v2-bet-val").textContent);
		// tap BET value at its left/right edge region (near dec/inc) to see it still opens
		await f.evaluate(() => document.getElementById("kenoBetIn")?.blur()); await sleep(200);
		const vb = await f.evaluate(() => { const r = document.querySelector("#v2Bet .v2-bet-val").getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
		out.errs = errs;
		all[`${w}x${h}`] = out;
		await p.close();
	}
} finally { await b.close(); }
fs.writeFileSync(`${OUT}/t5-${VER}.json`, JSON.stringify(all, null, 1));
for (const [k, v] of Object.entries(all)) for (const st of ["closed", "open"]) console.log(VER, k, st, "dec", v[st].dec.hitW + "x" + v[st].dec.hitH, `contig ${v[st].dec.contigX}x${v[st].dec.contigY}`, "inc", v[st].inc.hitW + "x" + v[st].inc.hitH, `contig ${v[st].inc.contigX}x${v[st].inc.contigY}`, "valC", v[st].valCenterHit, "editing", v[st].editing, "errs", v.errs.length);
