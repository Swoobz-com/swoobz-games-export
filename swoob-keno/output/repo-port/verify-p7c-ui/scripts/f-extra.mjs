// extra: hint gap to rounds field/ring (commit claims 8 px / 4 px), stepper tap areas, bar control sizes
import fs from "node:fs";
import { launch, open, pick, chip, sleep, SIZES, OUT } from "./lib.mjs";
const b = await launch();
const all = {};
try {
	for (const [w, h] of SIZES) {
		const { p, f } = await open(b, w, h);
		await pick(f);
		const out = {};
		out.steppers = await f.evaluate(() => {
			const res = {};
			for (const id of ["v2Dec", "v2Inc"]) {
				const e = document.getElementById(id); const r = e.getBoundingClientRect();
				const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
				const probe = (half) => [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]].filter(([a, c]) => { const t = document.elementFromPoint(cx + a * half, cy + c * half); return t === e || e.contains(t); }).length;
				res[id] = { box: [r.width, r.height].map((v) => +v.toFixed(1)), hit21of8: probe(21.5), hit22of8: probe(22) };
			}
			for (const [k, s] of Object.entries({ FIRE: "#v2Fire", AUTO: "#v2Auto", SPEED: ".keno-pace", BETVAL: "#v2Bet .v2-bet-val", RANDOM: "#v2Random", CLEAR: "#v2Clear" })) { let e = document.querySelector(s); if (k === "SPEED") e = e.closest("button"); const r = e.getBoundingClientRect(); res[k] = [r.width, r.height].map((v) => +v.toFixed(1)); }
			return res;
		});
		await f.evaluate(() => document.getElementById("auto").click()); await sleep(400);
		const gaps = async (label) => out[label] = await f.evaluate(() => {
			const hint = document.getElementById("lknAutoHint"); const inp = document.getElementById("kenoRoundsIn"); const ib = inp.getBoundingClientRect();
			const rg = document.createRange(); rg.selectNodeContents(hint); const R = [...rg.getClientRects()].filter((x) => x.width > 1);
			const gap = (a, c) => Math.max(c.left - a.right, a.left - c.right, c.top - a.bottom, a.top - c.bottom);
			const ring = { left: ib.left - 4, right: ib.right + 4, top: ib.top - 4, bottom: ib.bottom + 4 };
			return { textToField: +Math.min(...R.map((r) => gap(r, ib))).toFixed(1), textToRing4: +Math.min(...R.map((r) => gap(r, ring))).toFixed(1), lines: R.length, hint: hint.textContent };
		});
		await chip(f, "autoRounds", "100"); await chip(f, "autoLoss", "5"); await sleep(250); await gaps("rounds100loss5");
		await chip(f, "autoLoss", "off"); await sleep(250); await gaps("rounds100off");
		await f.focus("#kenoRoundsIn"); await p.keyboard.type("500"); await sleep(250); await gaps("typed500off-focused");
		await chip(f, "autoLoss", "25"); await sleep(250); await gaps("typed500loss25-focused");
		all[`${w}x${h}`] = out;
		await p.close();
	}
} finally { await b.close(); }
fs.writeFileSync(`${OUT}/f-extra.json`, JSON.stringify(all, null, 1));
for (const [sz, o] of Object.entries(all)) console.log(sz, JSON.stringify(o));
