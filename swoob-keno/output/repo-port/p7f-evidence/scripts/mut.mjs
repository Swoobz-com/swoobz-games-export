// mutant runner for round 7f: one textual mutation of the BUILT game.js per run in a scratch copy, run the
// keno-console suite there, restore. node mut.mjs muts.json
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
const P = "C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/4c455da7-964b-480d-a1df-2b4243622478/scratchpad/p7f";
const BASE = P + "/mutbase/app/platform";
const OUT = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/p7f-evidence";
const FILES = { game: "public/originals/keno/js/game.js" };
const which = process.argv[2];
const muts = JSON.parse(fs.readFileSync(path.join(P, which), "utf8"));
const run = () => {
	const r = spawnSync(process.execPath, ["node_modules/vitest/vitest.mjs", "run", "lib/casino/keno/keno-console.test.ts"], { cwd: BASE, encoding: "utf8", timeout: 240000 });
	const txt = (r.stdout || "") + (r.stderr || "");
	const m = /Tests\s+(?:(\d+) failed \| )?(\d+) passed/.exec(txt);
	const failed = [...new Set([...txt.matchAll(/FAIL\s+lib\/casino\/keno\/keno-console\.test\.ts > (.*)$/gm)].map((x) => x[1].slice(0, 200)))];
	return { code: r.status, failedCount: m && m[1] ? Number(m[1]) : 0, passed: m ? Number(m[2]) : null, failed };
};
const results = [{ id: "BASE", desc: "unmutated scratch copy", verdict: "", ...run() }];
results[0].verdict = results[0].code === 0 ? "PASS" : "FAIL";
console.log("BASE", JSON.stringify(results[0]));
for (const m of muts) {
	const f = path.join(BASE, FILES[m.file]);
	const orig = fs.readFileSync(f, "utf8");
	const n = orig.split(m.from).length - 1;
	let res;
	if (n !== 1) res = { code: -1, failed: [`found ${n} occurrences`] };
	else {
		fs.writeFileSync(f, orig.replace(m.from, m.to));
		try { res = run(); } finally { fs.writeFileSync(f, orig); }
	}
	const verdict = res.code === -1 ? "NOT-APPLIED" : res.code === 0 ? "SURVIVED" : "KILLED";
	results.push({ id: m.id, desc: m.desc, verdict, ...res });
	console.log(verdict.padEnd(11), m.id, "|", m.desc, "|", `failed ${res.failedCount ?? "-"} passed ${res.passed ?? "-"}`, JSON.stringify(res.failed));
}
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(`${OUT}/mutants-item4-results.json`, JSON.stringify(results, null, 1));
