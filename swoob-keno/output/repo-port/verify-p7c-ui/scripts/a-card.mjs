// Claims 1, 3, 4: autoplay card hints, hit tests, scroll, tap areas, font, "1 rounds"
import fs from "node:fs";
import { launch, open, pick, chip, sleep, SIZES, OUT } from "./lib.mjs";
const only = process.env.SZ ? process.env.SZ.split(",") : null;
const shot = process.env.SHOT === "1";
const b = await launch();
const all = {};
try {
	for (const [w, h] of SIZES) {
		if (only && !only.includes(`${w}x${h}`)) continue;
		const { p, f, errs } = await open(b, w, h);
		const type = async (t) => {
			await f.focus("#kenoRoundsIn");
			await p.keyboard.down("Control"); await p.keyboard.press("a"); await p.keyboard.up("Control");
			await p.keyboard.press("Backspace");
			if (t) await p.keyboard.type(t);
			await sleep(250);
		};
		const blur = () => f.evaluate(() => document.activeElement?.blur());
		const measure = () => f.evaluate(() => {
			const hint = document.getElementById("lknAutoHint");
			const cfg = document.getElementById("autoConfig");
			const inp = document.getElementById("kenoRoundsIn");
			const rects = (e) => { const r = document.createRange(); r.selectNodeContents(e); return [...r.getClientRects()].filter((x) => x.width > 1 && x.height > 1); };
			const R = rects(hint);
			const cb = cfg.getBoundingClientRect();
			const vis = getComputedStyle(cfg);
			const covered = [];
			let samples = 0, bad = 0;
			for (const r of R) {
				// sample a 5x3 grid inside each line rect (inset 15%)
				for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
					const x = r.left + r.width * (0.1 + 0.8 * i / 4), y = r.top + r.height * (0.25 + 0.5 * j / 2);
					samples++;
					const t = document.elementFromPoint(x, y);
					if (!(t === hint || hint.contains(t))) { bad++; if (covered.length < 4) covered.push(`${t?.tagName}#${t?.id || ""}.${(t?.className || "").toString().slice(0, 30)}@${x.toFixed(0)},${y.toFixed(0)}`); }
				}
			}
			const outOfCard = R.some((r) => r.left < cb.left - 0.5 || r.right > cb.right + 0.5 || r.top < cb.top - 0.5 || r.bottom > cb.bottom + 0.5);
			const outOfView = R.some((r) => r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight);
			// geometric overlap with the field + 4px ring and with other card boxes
			const ib = inp.getBoundingClientRect();
			const ring = { left: ib.left - 4, right: ib.right + 4, top: ib.top - 4, bottom: ib.bottom + 4 };
			const ov = (a, c) => !(a.right <= c.left || c.right <= a.left || a.bottom <= c.top || c.bottom <= a.top);
			const overlapField = R.some((r) => ov(r, ring));
			const scrolls = [cfg, ...cfg.querySelectorAll("*")].filter((e) => { const o = getComputedStyle(e).overflowY; return e.scrollHeight - e.clientHeight > 1 && /auto|scroll/.test(o); }).map((e) => `${e.id || e.className}:${e.scrollHeight}/${e.clientHeight}:${getComputedStyle(e).overflowY}`);
			const more = cfg.hasAttribute("data-more");
			const moreEl = cfg.querySelector(".lkn-automore");
			const moreVis = moreEl ? getComputedStyle(moreEl).display + "/" + getComputedStyle(moreEl).opacity : null;
			return { hint: hint.textContent, lines: R.length, samples, bad, covered, outOfCard, outOfView, overlapField, scrolls, more, moreVis, cardBox: [cb.left, cb.top, cb.width, cb.height].map((v) => +v.toFixed(1)), open: !cfg.hidden && vis.display !== "none", cfgOverflow: vis.overflowY, inputFont: getComputedStyle(inp).fontSize, inputVal: inp.value, unit: document.querySelector(".keno-field-u").textContent };
		});
		const targets = () => f.evaluate(() => {
			const cfg = document.getElementById("autoConfig");
			const sel = "button, input, select, label.check, [role=radio]";
			const els = [...cfg.querySelectorAll(sel)].map((e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { e, r, cs }; }).filter(({ r, cs }) => r.width > 1 && r.height > 1 && cs.visibility !== "hidden" && cs.display !== "none" && cs.opacity !== "0");
			return els.map(({ e, r, cs }) => ({ id: e.id || ((e.closest(".lkn-chips")?.dataset.for || "") + ":" + (e.dataset.v ?? e.className)), w: +r.width.toFixed(1), h: +r.height.toFixed(1), fs: cs.fontSize, inView: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth, hit: (() => { const pts = [[.5, .5], [.2, .5], [.8, .5], [.5, .2], [.5, .8]]; return pts.filter(([a, c]) => { const t = document.elementFromPoint(r.left + r.width * a, r.top + r.height * c); return t === e || e.contains(t) || (t && t.closest && t.closest("label") === e.closest("label") && e.closest("label")); }).length; })() }));
		});
		const out = {};
		const S = async (n) => {
			await sleep(200);
			out[n] = await measure();
			if (shot) await p.screenshot({ path: `${OUT}/card-${w}x${h}-${n.split(" ")[0]}.png` });
		};
		const card = () => f.evaluate(() => document.getElementById("auto").click());
		await card(); await sleep(400);
		await S("V01 no-picks");
		await card(); await sleep(300);
		await pick(f);
		await card(); await sleep(400);
		await S("V02 picks,default(off loss, no rounds)");
		await chip(f, "autoRounds", "25"); await S("V03 25 rounds, loss OFF");
		await chip(f, "autoRounds", "100"); await S("V05 100 rounds, loss OFF");
		await type("1"); await S("V06 typed 1, loss OFF, field focused");
		await blur(); await S("V06b typed 1, loss OFF, blurred");
		await type("500"); await S("V07 typed 500, loss OFF");
		await type("501"); await S("V08 typed 501, loss OFF");
		await chip(f, "autoLoss", "5"); await S("V09 typed 501, loss 5");
		await type("1"); await S("V10 typed 1, loss 5");
		await blur(); await S("V10b typed 1, loss 5 blurred");
		for (const lv of ["1", "10", "25"]) { await chip(f, "autoLoss", lv); await S(`V11-${lv} typed 1, loss ${lv}`); }
		await type("500"); await S("V12 typed 500 loss 25");
		await chip(f, "autoRounds", "100"); await blur(); await S("V13 100, loss 25, unfocused");
		await chip(f, "autoLoss", "off"); await S("V14 100, loss off");
		await type("12abc"); await S("V15 typed 12abc");
		await type("5000"); await S("V16 typed 5000");
		await type("1"); await blur(); await chip(f, "autoLoss", "5");
		out.targetsTyped1 = await targets();
		await chip(f, "autoRounds", "100"); await blur(); await sleep(200);
		out.targets100 = await targets();
		// whole-DOM "1 rounds" scan with typed 1
		await type("1"); await blur(); await sleep(200);
		out.oneRounds = await f.evaluate(() => {
			const hits = [];
			const txt = document.body.innerText;
			for (const m of txt.matchAll(/\b1\s+rounds\b/gi)) hits.push("innerText:" + m[0]);
			for (const e of document.querySelectorAll("*")) for (const a of e.getAttributeNames()) { const v = e.getAttribute(a); if (/\b1\s+rounds\b/i.test(v)) hits.push(`attr ${e.id || e.tagName}.${a}=${v}`); }
			const u = document.querySelector(".keno-field-u"); const i = document.getElementById("kenoRoundsIn");
			// reading order text of the label (what a screen reader's browse mode gets)
			const lab = i.closest("label");
			const ur = u.getBoundingClientRect(), ir = i.getBoundingClientRect();
			return { hits, labelText: lab.innerText, labelTextContent: lab.textContent, unitAria: u.getAttribute("aria-hidden"), unitDisplay: getComputedStyle(u).display, unitRect: [ur.left, ur.top, ur.width, ur.height].map((v) => +v.toFixed(0)), inputRect: [ir.left, ir.top, ir.width, ir.height].map((v) => +v.toFixed(0)), inputVal: i.value };
		});
		if (shot) { await card(); await sleep(300); await card(); await sleep(400); await p.screenshot({ path: `${OUT}/card-${w}x${h}-typed1.png` }); }
		out.errs = errs;
		all[`${w}x${h}`] = out;
		console.log(`done ${w}x${h}`);
		await p.close();
	}
} finally { await b.close(); }
fs.writeFileSync(process.env.OUTFILE || `${OUT}/a-card.json`, JSON.stringify(all, null, 1));
