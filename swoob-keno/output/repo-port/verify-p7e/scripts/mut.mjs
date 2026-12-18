// mutant runner: applies one textual mutation to a file in mutbase, runs the keno-console suite, restores the file.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
const BASE = "C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/4c455da7-964b-480d-a1df-2b4243622478/scratchpad/verify-7e/mutbase/app/platform";
const OUT = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/verify-p7e";
const GAME = "public/originals/keno/js/game.js";
const SRC = "lib/casino/keno/presentation/keno-console.js";
const BUILT = "public/originals/keno/js/keno-console.js";
const TEST = process.env.TEST || "lib/casino/keno/keno-console.test.ts";
const which = process.argv[2];
const muts = JSON.parse(fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname.slice(1)), which), "utf8").replace(/^\uFEFF/, ""));
const SOURCE = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/s17-betui/b1-world/tree";
const NEW = BASE.replace("mutbase", "new");
const REBUILD = process.env.REBUILD === "1";
const rebuild = () => {
	const r = spawnSync(process.execPath, ["lib/casino/keno/build-presentation.mjs"], { cwd: BASE, encoding: "utf8", env: { ...process.env, SOURCE_DIR: SOURCE, KENO_BUILD_OUT: BASE + "/public/originals/keno", KENO_DOC_OUT: BASE + "/components/casino/keno/keno-document.ts" } });
	return r.status === 0 ? "" : "BUILD FAILED: " + ((r.stderr || "") + (r.stdout || "")).slice(0, 200);
};
const restoreOutputs = () => { for (const d of ["public/originals/keno", "components/casino/keno"]) spawnSync("robocopy", [NEW + "/" + d, BASE + "/" + d, "/MIR", "/NFL", "/NDL", "/NJH", "/NJS", "/NP"], { encoding: "utf8" }); };
const run = () => {
	if (REBUILD) { const e = rebuild(); if (e) return { code: 99, failedCount: -1, passed: null, failedNames: [e] }; }
	const r = spawnSync(process.execPath, ["node_modules/vitest/vitest.mjs", "run", TEST], { cwd: BASE, encoding: "utf8", timeout: 180000 });
	const txt = (r.stdout || "") + (r.stderr || "");
	const m = /Tests\s+(?:(\d+) failed \| )?(\d+) passed/.exec(txt);
	const failed = [...txt.matchAll(/^\s*(?:Ã—|FAIL)\s+(.*)$/gm)].map((x) => x[1].slice(0, 140));
	return { code: r.status, failedCount: m && m[1] ? Number(m[1]) : (r.status === 0 ? 0 : -1), passed: m ? Number(m[2]) : null, failedNames: [...new Set(failed)].slice(0, 4) };
};
const results = [];
for (const m of muts) {
	const files = m.edits.map((e) => path.join(BASE, e.file === "game" ? GAME : e.file === "src" ? SRC : e.file === "built" ? BUILT : e.file));
	const orig = files.map((f) => fs.readFileSync(f, "utf8"));
	let applied = true, note = "";
	const cache = new Map();
	m.edits.forEach((e, i) => {
		const f = files[i];
		let t = cache.has(f) ? cache.get(f) : orig[i];
		const n = t.split(e.from).length - 1;
		if (n !== (e.count ?? 1)) { applied = false; note += `edit ${i}: found ${n} occurrences of ${JSON.stringify(e.from.slice(0, 60))}; `; return; }
		t = t.split(e.from).join(e.to);
		cache.set(f, t);
	});
	let res = { skipped: true };
	if (applied) {
		for (const [f, t] of cache) fs.writeFileSync(f, t);
		try { res = run(); } finally { files.forEach((f, i) => fs.writeFileSync(f, orig[i])); if (REBUILD) restoreOutputs(); }
	}
	const verdict = !applied ? "NOT-APPLIED" : res.code === 0 ? "SURVIVED" : res.code === 99 ? "BUILD-FAIL" : "KILLED";
	results.push({ id: m.id, desc: m.desc, verdict, note, ...res });
	console.log(verdict.padEnd(11), m.id, "|", m.desc, "|", res.skipped ? note : `failed ${res.failedCount} first: ${JSON.stringify(res.failedNames[0] || "")}`);
}
fs.writeFileSync(`${OUT}/${which.replace(/\.json$/, "")}${REBUILD ? "-rebuild" : ""}-results.json`, JSON.stringify(results, null, 1));


