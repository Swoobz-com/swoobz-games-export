import fs from "node:fs";
const OUT = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/verify-p7c-ui";
const j = JSON.parse(fs.readFileSync(process.argv[2] || `${OUT}/d-bet.json`, "utf8"));
for (const [sz, o] of Object.entries(j)) {
	console.log("=== " + sz, "ladder", o.ladder.map((x) => Number(x) / 1e6).join(","));
	console.log("idle", JSON.stringify(o.idleGeo));
	console.log("edit", JSON.stringify(o.editGeo));
	const bad = o.typed.filter((t) => !t.ok || !t.onLadder || t.editing);
	console.log("typed n=", o.typed.length, "bad=", bad.length, JSON.stringify(bad));
	console.log("typed compact:", o.typed.map((t) => `${JSON.stringify(t.typed)}=>${Number(t.wager) / 1e6}${t.ok ? "" : "!!"}[${t.note}]`).join(" ; "));
	for (const [k, v] of Object.entries(o.paths)) console.log("path", k, JSON.stringify(v));
	for (const [k, v] of Object.entries(o.notes)) console.log("note", k, JSON.stringify({ shown: v.shown, text: v.text, font: v.font, pe: v.pe, inView: v.inView, box: v.box, vs: Object.fromEntries(Object.entries(v.vs).map(([a, b]) => [a, b ? `${b.gap}/${b.overlapPx2}` : null])), chartTextGap: v.chartTextGap, hit: v.hit }));
	console.log("kbd", JSON.stringify(o.kbd));
	console.log("kbdNote", JSON.stringify({ shown: o.kbdNote.shown, text: o.kbdNote.text, box: o.kbdNote.box, inView: o.kbdNote.inView, vs: Object.fromEntries(Object.entries(o.kbdNote.vs).map(([a, b]) => [a, b ? `${b.gap}/${b.overlapPx2}` : null])), chartTextGap: o.kbdNote.chartTextGap, hit: o.kbdNote.hit }));
	console.log("locks", JSON.stringify(o.locks));
	console.log("errs", JSON.stringify(o.errs));
}
