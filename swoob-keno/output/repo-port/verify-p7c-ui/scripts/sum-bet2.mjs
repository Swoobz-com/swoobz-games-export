import fs from "node:fs";
const OUT = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/verify-p7c-ui";
const j = JSON.parse(fs.readFileSync(`${OUT}/d-bet.json`, "utf8"));
const lad = ["0.10", "0.25", "0.50", "1.00", "2.00", "5.00", "10.00", "25.00", "50.00", "100.00"];
for (const [sz, o] of Object.entries(j)) {
	let bad = 0, n = 0; const badl = [];
	let cur = "1.00";
	for (const t of o.typed) {
		n++;
		const shown = t.shown;
		const exp = t.expect === null || t.expect === undefined ? cur : (Number(t.expect) / 1e6).toFixed(2);
		// expectFor already handled cur for non-null; recompute for invalid: unchanged
		const wasInvalid = /Type an amount/.test(t.note);
		const want = wasInvalid ? cur : exp;
		if (!lad.includes(shown) || shown !== want) { bad++; badl.push(`${JSON.stringify(t.typed)} shown ${shown} want ${want}`); }
		if (t.editing) { bad++; badl.push("still editing after " + JSON.stringify(t.typed)); }
		cur = shown;
	}
	const p = o.paths;
	console.log(sz, `typed ${n}, mismatches ${bad}`, badl.slice(0, 4).join(" | "));
	console.log("  paths: blurTab", p.blurTab.shown, "blurTap", p.blurTap.shown, "5+plus", p.typed5ThenPlus.shown, "5+minus", p.typed5ThenMinus.shown, "esc77 pre/post", p.escape77.pre.shown, p.escape77.post.shown, "editing post", p.escape77.post.editing, "emptyEnter", p.emptyEnter.shown, p.emptyEnter.note, "| note 2000/2900ms:", JSON.stringify(p.noteAt2000), JSON.stringify(p.noteAt2900));
	console.log("  field font", o.editGeo.font, "same place", JSON.stringify(o.editGeo.input) === JSON.stringify(o.editGeo.betVal), "size", o.editGeo.w + "x" + o.editGeo.h, "onTop", o.editGeo.onTop, "kbd inView", o.kbd.inView, "kbd onTop", o.kbd.onTop, "kbdBox", JSON.stringify(o.kbd.inputBox));
	const worst = {}; for (const [k, v] of Object.entries(o.notes)) for (const c of ["FIRE", "AUTO", "SPEED", "BALANCE", "CHARTPLATE"]) { const g = v.vs[c]; if (g) { worst[c] = Math.min(worst[c] ?? 1e9, g.gap); if (g.overlapPx2 > 0) worst[c + "_overlapPx2"] = Math.max(worst[c + "_overlapPx2"] ?? 0, g.overlapPx2); } }
	console.log("  note min gaps (px; negative = boxes overlap):", JSON.stringify(worst), "kbd note chartplate", JSON.stringify(o.kbdNote.vs.CHARTPLATE), "chartTextGap", o.kbdNote.chartTextGap, "FIRE", JSON.stringify(o.kbdNote.vs.FIRE));
}
