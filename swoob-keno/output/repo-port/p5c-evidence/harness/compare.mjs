// node compare.mjs  -> sweep-table.md + identity-heights.json from before-sweep / after-sweep
import { readFileSync, writeFileSync } from "node:fs";
const B = JSON.parse(readFileSync("../before-sweep/sweep-before-sweep.json", "utf8"));
const A = JSON.parse(readFileSync("../after-sweep/sweep-after-sweep.json", "utf8"));
const okRow = (r) => r.clear != null && r.clear >= 8 && r.outside === 0 && Object.keys(r.pairs).filter((k) => !/lkn-flag x #lknS/.test(k)).length === 0;
const tagOnly = (r) => Object.entries(r.pairs).filter(([k]) => /lkn-flag x #lknS/.test(k));
let md = "";
const ident = {};
for (const w of Object.keys(B)) {
	const b = B[w];
	const a = A[w];
	const badB = b.filter((r) => !okRow(r)).map((r) => r.h);
	const badA = a.filter((r) => !okRow(r)).map((r) => r.h);
	md += `\n### width ${w}\n`;
	md += `before: clean at ${b.length - badB.length}/${b.length} heights; not clean: ${badB.length ? `${Math.min(...badB)}..${Math.max(...badB)} (${badB.length})` : "none"}\n`;
	md += `after: clean at ${a.length - badA.length}/${a.length} heights; not clean: ${badA.length ? badA.join(",") : "none"}\n`;
	const newer = [];
	for (let i = 0; i < a.length; i++) {
		for (const [k, v] of Object.entries(a[i].pairs)) if (v > (b[i].pairs[k] ?? 0)) newer.push(`${a[i].h}:${k}:${v}>${b[i].pairs[k] ?? 0}`);
	}
	md += `pairs larger after than before: ${newer.length ? newer.join(" ; ") : "none"}\n`;
	ident[w] = b.filter((r, i) => okRow(r) && a[i].boardTop === r.boardTop && a[i].tipMax === r.tipMax && a[i].row1 === r.row1).map((r) => r.h);
	const unchanged = b.filter((r) => okRow(r));
	const moved = unchanged.filter((r, _i) => { const ar = a.find((x) => x.h === r.h); return ar.boardTop !== r.boardTop || ar.tipMax !== r.tipMax || ar.row1 !== r.row1 || ar.topMin !== r.topMin; });
	md += `heights clean before: ${unchanged.length}; geometry (board top, row 1, pennant top/tip) different after at: ${moved.length ? moved.map((r) => r.h).join(",") : "none"}\n`;
	md += `\n| h | before n | before clear | after n | after clear | after tipMax | after row1 | after tags-only |\n|---|---|---|---|---|---|---|---|\n`;
	for (let i = 0; i < b.length; i += 4) {
		const x = b[i];
		const y = a[i];
		md += `| ${x.h} | ${x.n} | ${x.clear} | ${y.n} | ${y.clear} | ${y.tipMax} | ${y.row1} | ${tagOnly(y).map(([k, v]) => `${k.replace(/.*x /, "")}:${v}`).join(" ")} |\n`;
	}
}
writeFileSync("../sweep-table.md", md);
writeFileSync("../identity-heights.json", JSON.stringify(ident));
console.log(md.split("\n").filter((l) => !l.startsWith("|")).join("\n"));
