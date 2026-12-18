// Claim 5: speed pill
import fs from "node:fs";
import { launch, open, pick, sleep, SIZES, OUT } from "./lib.mjs";
const only = process.env.SZ ? process.env.SZ.split(",") : null;
const b = await launch();
const all = {};
try {
	for (const [w, h] of SIZES) {
		if (only && !only.includes(`${w}x${h}`)) continue;
		const { p, f, el, errs } = await open(b, w, h);
		await pick(f);
		const read = () => f.evaluate(() => {
			const pace = document.querySelector(".keno-pace");
			const btn = pace.closest("button");
			const bb = btn.getBoundingClientRect();
			const kids = [...pace.children].map((c) => { const r = c.getBoundingClientRect(); const cs = getComputedStyle(c); const rg = document.createRange(); rg.selectNodeContents(c); const tr = [...rg.getClientRects()].filter((x) => x.width > 1); return { cls: c.className, text: c.textContent, fs: cs.fontSize, box: [r.left, r.top, r.width, r.height].map((v) => +v.toFixed(1)), overflow: cs.overflow, sw: c.scrollWidth, cw: c.clientWidth, textOutside: tr.some((t) => t.left < bb.left - 0.5 || t.right > bb.right + 0.5 || t.top < bb.top - 0.5 || t.bottom > bb.bottom + 0.5), textLines: tr.length }; });
			const all = [...pace.querySelectorAll("*")].map((e) => e.getBoundingClientRect());
			const A = document.getElementById("autoState");
			const bcs = getComputedStyle(btn);
			// is each text rect hit-testable as the pill (not covered)?
			const covered = [];
			for (const c of pace.children) { const rg = document.createRange(); rg.selectNodeContents(c); for (const r of rg.getClientRects()) { if (r.width < 2) continue; const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (!(t === btn || btn.contains(t))) covered.push(c.className + "->" + (t?.id || t?.className)); } }
			const r = document.documentElement;
			return { id: btn.id, label: btn.getAttribute("aria-label"), title: btn.title, pressed: btn.getAttribute("aria-pressed"), dpace: btn.dataset.pace, btnBox: [bb.left, bb.top, bb.width, bb.height].map((v) => +v.toFixed(1)), btnSW: [btn.scrollWidth, btn.clientWidth, btn.scrollHeight, btn.clientHeight], btnOverflow: bcs.overflow, kids, covered, innerOverflowsBtn: all.some((a) => a.left < bb.left - 0.5 || a.right > bb.right + 0.5 || a.top < bb.top - 0.5 || a.bottom > bb.bottom + 0.5), autoState: { text: A?.textContent, hidden: A?.hidden, kind: A?.dataset.kind, visible: A ? getComputedStyle(A).display !== "none" && A.getBoundingClientRect().width > 0 : null }, html: { next: r.dataset.kenoPaceNext, inForce: r.dataset.kenoPace, cls: r.className }, vw: innerWidth };
		});
		const click = () => f.evaluate(() => document.querySelector(".keno-pace").closest("button").click());
		const states = [];
		states.push({ step: "initial", ...(await read()) });
		for (const s of ["tap1", "tap2", "tap3", "tap4"]) {
			// use a real pointer click on the button
			const bx = await f.evaluate(() => { const r = document.querySelector(".keno-pace").closest("button").getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
			const fr = await el.boundingBox();
			await p.mouse.click(fr.x + bx[0], fr.y + bx[1]);
			await sleep(450);
			states.push({ step: s, ...(await read()) });
			const bb = states[states.length - 1].btnBox;
			await p.screenshot({ path: `${OUT}/pill-${w}x${h}-${s}.png`, clip: { x: fr.x + bb[0] - 6, y: fr.y + bb[1] - 6, width: bb[2] + 12, height: bb[3] + 12 } });
		}
		all[`${w}x${h}`] = { states, errs };
		console.log("done", w, h);
		await p.close();
	}
} finally { await b.close(); }
fs.writeFileSync(`${OUT}/c-pill.json`, JSON.stringify(all, null, 1));
for (const [sz, o] of Object.entries(all)) {
	console.log("== " + sz);
	for (const s of o.states) console.log(s.step.padEnd(8), `next=${s.html.next} force=${s.html.inForce} dpace=${s.dpace} pressed=${s.pressed} label="${s.label}" faces=[${s.kids.map((k) => k.text + "(" + k.fs + (k.textOutside ? " OUT" : "") + ")").join(" / ")}] btn=${s.btnBox.slice(2)} inner>btn=${s.innerOverflowsBtn} sw=${s.btnSW} cov=${s.covered.length} autoState="${s.autoState.text}" hidden=${s.autoState.hidden} vis=${s.autoState.visible}`);
	console.log("errs", JSON.stringify(o.errs));
}
