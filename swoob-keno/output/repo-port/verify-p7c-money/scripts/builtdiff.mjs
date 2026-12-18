// What changed in the shipped (minified) frozen-derived files between 4c84ccb3f and 00982d426, by statement segment.
import fs from "node:fs";
import path from "node:path";
const S = path.dirname(new URL(import.meta.url).pathname.slice(1));
const NEW = `${S}/rebuild/keno`, OLD = `${S}/old/app/platform/public/originals/keno`;
const walk = (d, b = "") => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => { const r = b ? `${b}/${e.name}` : e.name; return e.isDirectory() ? walk(`${d}/${e.name}`, r) : [r]; });
const a = walk(OLD), b = walk(NEW);
const changed = b.filter((f) => a.includes(f) && !fs.readFileSync(`${OLD}/${f}`).equals(fs.readFileSync(`${NEW}/${f}`)));
const out = { added: b.filter((f) => !a.includes(f)), removed: a.filter((f) => !b.includes(f)), changed, detail: {} };
for (const f of changed) {
	if (!/\.(js|css)$/.test(f) || f.endsWith("keno-console.js") || f.endsWith("keno-console.css")) continue;
	const seg = (t) => t.split(/(?<=[;{}])/);
	const o = seg(fs.readFileSync(`${OLD}/${f}`, "utf8")), n = seg(fs.readFileSync(`${NEW}/${f}`, "utf8"));
	const os = new Map(), ns = new Map(); for (const x of o) os.set(x, (os.get(x) ?? 0) + 1); for (const x of n) ns.set(x, (ns.get(x) ?? 0) + 1);
	out.detail[f] = { segmentsOld: o.length, segmentsNew: n.length, onlyOld: o.filter((x) => (ns.get(x) ?? 0) < os.get(x)).map((x) => x.slice(0, 260)), onlyNew: n.filter((x) => (os.get(x) ?? 0) < ns.get(x)).map((x) => x.slice(0, 260)) };
}
const EVID = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/verify-p7c-money";
fs.writeFileSync(`${EVID}/task4-built-diff.json`, JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
