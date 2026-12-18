// run the maker's gate functions (copied verbatim from the test file) on each float mutant of the source, independent of the test's anchor swaps
import fs from "node:fs";
import { createRequire } from "node:module";
const PLATFORM = "C:/Users/Erstr/swoobz-keno/app/platform";
const require = createRequire(PLATFORM + "/package.json");
const fromVitest = createRequire(require.resolve("vitest/package.json"));
const fromVite = createRequire(fromVitest.resolve("vite/package.json"));
const esbuild = fromVite("esbuild");
const test = fs.readFileSync(PLATFORM + "/lib/casino/keno/keno-console.test.ts", "utf8");
const a = test.indexOf("function codeOnly("), b = test.indexOf('describe("keno-console.js source');
const js = esbuild.transformSync(test.slice(a, b) + "\nexport { codeOnly, floatUse, moneyFloatUse, moneyArithmetic };", { loader: "ts", format: "esm" }).code;
const mod = await import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));
const src = fs.readFileSync(PLATFORM + "/lib/casino/keno/presentation/keno-console.js", "utf8");
const V = "C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/4c455da7-964b-480d-a1df-2b4243622478/scratchpad/verify-7e";
const muts = JSON.parse(fs.readFileSync(`${V}/h/${process.argv[2] || "f.json"}`, "utf8"));
const run = (s) => ({ floatUse: mod.floatUse(s), moneyFloatUse: mod.moneyFloatUse(s), moneyArithmetic: mod.moneyArithmetic(s) });
console.log("baseline", JSON.stringify(run(src)));
const rows = [];
for (const m of muts) {
	let s = src; let ok = true;
	for (const e of m.edits) { const n = s.split(e.from).length - 1; if (n !== 1) { ok = false; break; } s = s.replace(e.from, () => e.to); }
	if (!ok) { rows.push({ id: m.id, applied: false }); continue; }
	let r; try { r = run(s); } catch (e) { r = { threw: String(e.message).slice(0, 80) }; }
	const flagged = !!(r.threw || r.floatUse?.length || r.moneyFloatUse?.length || r.moneyArithmetic?.length);
	rows.push({ id: m.id, desc: m.desc, gateFlags: flagged, ...r });
	console.log((flagged ? "FLAGGED " : "MISSED  ").padEnd(9), m.id.padEnd(4), m.desc.slice(0, 80).padEnd(82), JSON.stringify({ f: r.floatUse, m: r.moneyFloatUse, a: r.moneyArithmetic }));
}
fs.writeFileSync("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/verify-p7e/task4-gate-standalone.json", JSON.stringify(rows, null, 1));
