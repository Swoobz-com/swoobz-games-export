/**
 * P7 probe: mutation testing of the SHIPPED keno console money logic, entirely inside an
 * UNTRACKED folder. Nothing tracked is ever written.
 *
 *   node mutate.mjs <repo root> <out dir>
 *
 * Copies public/originals/keno/js/{keno-console,round-host,math}.js into
 * app/platform/.p7mut/js/, copies lib/casino/keno/keno-console.test.ts into
 * app/platform/.p7mut/keno-console.mut.test.ts with BUILT pointed at the copy, then for each
 * mutant rewrites the copy, runs vitest on the copied test and records the failing test names.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const repo = process.argv[2];
const out = process.argv[3];
const platform = path.join(repo, "app/platform");
const mut = path.join(platform, ".p7mut");
const built = path.join(platform, "public/originals/keno/js");
const NODE_DIR = "C:/Users/Erstr/tools/node-v24.22.1-win-x64";

const SRC = ["keno-console.js", "round-host.js", "math.js"];
fs.rmSync(mut, { recursive: true, force: true });
fs.mkdirSync(path.join(mut, "js"), { recursive: true });
for (const f of SRC)
	fs.copyFileSync(path.join(built, f), path.join(mut, "js", f));
const pristine = Object.fromEntries(
	SRC.map((f) => [f, fs.readFileSync(path.join(mut, "js", f), "utf8")]),
);

const testSrc = fs.readFileSync(
	path.join(platform, "lib/casino/keno/keno-console.test.ts"),
	"utf8",
);
const needle = 'const BUILT = join(process.cwd(), "public/originals/keno/js");';
if (!testSrc.includes(needle)) throw new Error("test BUILT anchor not found");
// The test copy must sit under lib/ so vitest's include patterns pick it up; it is a NEW
// untracked folder, removed at the end, and no tracked file is written.
const testDir = path.join(platform, "lib/casino/keno/p7mut-tmp");
fs.rmSync(testDir, { recursive: true, force: true });
fs.mkdirSync(testDir, { recursive: true });
const testRel = "lib/casino/keno/p7mut-tmp/keno-console.mut.test.ts";
fs.writeFileSync(
	path.join(platform, testRel),
	testSrc.replace(needle, 'const BUILT = join(process.cwd(), ".p7mut/js");'),
);

/** [id, file, before, after, what it breaks] — anchors are the exact minified shipped text */
const RUNG =
	'if(e<=p)return{stake:p,how:e===p?"exact":"min"};if(e>=C)return{stake:C,how:e===C?"exact":"max"};let a=p;for(const h of u)h<=e&&(a=h);return{stake:a,how:a===e?"exact":"down"}';
const MUTANTS = [
	[
		"C1-control",
		"keno-console.js",
		'BigInt(u===""?"0":u)*M+BigInt(p.padEnd(6,"0"))',
		'1n+BigInt(u===""?"0":u)*M+BigInt(p.padEnd(6,"0"))',
		"MUST-FAIL CONTROL: a 1-micro drift in the parsed amount",
	],
	[
		"C2-control-ladder",
		"round-host.js",
		"Object.freeze([100000n,",
		"Object.freeze([99999n,",
		"MUST-FAIL CONTROL: the lowest ladder rung moved by 1 micro",
	],
	[
		"M1-no-max",
		"keno-console.js",
		'if(e>=C)return{stake:C,how:e===C?"exact":"max"};',
		'if(e>=C)return{stake:e,how:"exact"};',
		"the highest-rung ceiling is gone: a typed amount above the table is taken verbatim",
	],
	[
		"M2-no-snap",
		"keno-console.js",
		'let a=p;for(const h of u)h<=e&&(a=h);return{stake:a,how:a===e?"exact":"down"}',
		'return{stake:e,how:"exact"}',
		"no snap to a step: any amount between two rungs is taken verbatim",
	],
	[
		"M3-round-up",
		"keno-console.js",
		'let a=p;for(const h of u)h<=e&&(a=h);return{stake:a,how:a===e?"exact":"down"}',
		'let a=C;for(const h of [...u].reverse())h>=e&&(a=h);return{stake:a,how:a===e?"exact":"down"}',
		"rounds UP to the next step instead of down (a bet above what was typed)",
	],
	[
		"M4-no-min",
		"keno-console.js",
		'if(e<=p)return{stake:p,how:e===p?"exact":"min"};',
		'if(e<=p)return{stake:e,how:"exact"};',
		"the lowest-rung floor is gone: 0 or 0.01 is taken verbatim",
	],
	[
		"M5-float-parse",
		"keno-console.js",
		'BigInt(u===""?"0":u)*M+BigInt(p.padEnd(6,"0"))',
		"BigInt(Math.round(Number(t)*1e6))",
		"the amount is parsed through IEEE 754 (Number + Math.round) instead of bigint",
	],
	[
		"M6-no-clamp-at-all",
		"keno-console.js",
		RUNG,
		'return{stake:e,how:"exact"}',
		"every clamp gone: the typed amount is the stake, on or off the ladder",
	],
	[
		"M7-ladder-guard-off",
		"round-host.js",
		'typeof t!="bigint"||!w.includes(t)||',
		'typeof t!="bigint"||',
		"the round machine stops re-checking the ladder: an off-ladder stake would be accepted",
	],
	[
		"M8-loss-off-by-one",
		"keno-console.js",
		'return typeof e=="bigint"&&t-n>=e',
		'return typeof e=="bigint"&&t-n>e',
		"the loss limit stops one micro late",
	],
	[
		"M9-unset-becomes-off",
		"keno-console.js",
		"function ee(e,t){if(e===K)return null;",
		"function ee(e,t){if(e===K)return null;return null;",
		"an UNSET loss limit becomes Off: autoplay would start with no limit at all",
	],
	[
		"M10-rounds-unbounded",
		"keno-console.js",
		"return n<F?null:Math.min(n,R)",
		"return n<F?null:n",
		"the 500-round cap is gone: a typed count runs unbounded",
	],
	[
		"M11-loss-limit-float",
		"keno-console.js",
		"return t*BigInt(e)}",
		"return BigInt(Math.round(Number(t)*Number(e)))}",
		"the loss limit is computed through IEEE 754",
	],
	[
		"M12-instant-cue-stack",
		"keno-console.js",
		'const z=Object.freeze(["normal","turbo","instant"])',
		'const z=Object.freeze(["normal","instant","turbo"])',
		"the speed cycle order changes (Normal > Instant > Turbo)",
	],
	[
		"M13-instant-drops-turbo",
		"keno-console.js",
		'instant:Object.freeze({turbo:!0,instant:!0})',
		'instant:Object.freeze({turbo:!1,instant:!0})',
		"Instant no longer keeps Turbo's ceremony timings",
	],
	[
		"M14-pace-applies-mid-round",
		"keno-console.js",
		"cycle(p){return n=q(n),e.dataset.kenoPaceNext=n,p?!1:(u(),!0)}",
		"cycle(p){return n=q(n),e.dataset.kenoPaceNext=n,u(),!0}",
		"a speed tap applies in the MIDDLE of a round instead of at its rearm",
	],
	[
		"M15-wheel-scales",
		"keno-console.js",
		'e.style.setProperty("--keno-wheel-spin-ms",`${Q}ms`)',
		'e.style.setProperty("--keno-wheel-spin-ms",`${Q}ms`),e.style.setProperty("--x","1")',
		"a second custom property is written on the wheel (shape probe for the one-constant test)",
	],
];

const results = [];
// BASELINE: the pristine copies must pass, or every "killed" below is meaningless.
{
	let log = "";
	let code = 0;
	try {
		log = execFileSync(path.join(NODE_DIR, "npx.cmd"), ["vitest", "run", testRel], {
			cwd: platform,
			encoding: "utf8",
			stdio: ["ignore", "pipe", "pipe"], shell: true,
			env: { ...process.env, PATH: `${NODE_DIR};${process.env.PATH}` },
		});
	} catch (e) {
		code = e.status ?? 1;
		log = `${e.stdout ?? ""}${e.stderr ?? ""}`;
	}
	fs.writeFileSync(path.join(out, "mut-B0-baseline.log"), log);
	const clean = log.replace(/\u001b\[[0-9;]*m/g, "");
	const counts = /Tests\s+(?:(\d+) failed \| )?(\d+) passed/.exec(clean);
	console.log(`B0-baseline: exit ${code}, ${counts?.[2] ?? 0} passed, ${counts?.[1] ?? 0} failed`);
	results.push({
		id: "B0-baseline",
		why: "the unmutated copies in .p7mut run green through the copied test",
		status: code === 0 && Number(counts?.[2] ?? 0) > 0 ? "green" : "HARNESS BROKEN",
		nFailed: counts?.[1] ?? "0",
		nPassed: counts?.[2] ?? "0",
		failed: [],
	});
	if (code !== 0 || Number(counts?.[2] ?? 0) === 0)
		throw new Error("baseline is not green: fix the harness before reading any mutant");
}
for (const [id, file, before, after, why] of MUTANTS) {
	for (const f of SRC)
		fs.writeFileSync(path.join(mut, "js", f), pristine[f]);
	const text = pristine[file];
	let next;
	if (before instanceof RegExp) {
		const hits = [...text.matchAll(new RegExp(before.source, "g"))];
		if (hits.length !== 1) {
			results.push({ id, why, status: `SKIPPED (anchor matched ${hits.length}x)`, failed: [] });
			continue;
		}
		next = text.replace(before, after);
	} else {
		const n = text.split(before).length - 1;
		if (n !== 1) {
			results.push({ id, why, status: `SKIPPED (anchor matched ${n}x)`, failed: [] });
			continue;
		}
		next = text.split(before).join(after);
	}
	if (next === text) {
		results.push({ id, why, status: "SKIPPED (no change)", failed: [] });
		continue;
	}
	fs.writeFileSync(path.join(mut, "js", file), next);
	let log = "";
	let code = 0;
	try {
		log = execFileSync(
			path.join(NODE_DIR, "npx.cmd"),
			["vitest", "run", testRel],
			{ cwd: platform, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], shell: true, env: { ...process.env, PATH: `${NODE_DIR};${process.env.PATH}` } },
		);
	} catch (e) {
		code = e.status ?? 1;
		log = `${e.stdout ?? ""}${e.stderr ?? ""}`;
	}
	fs.writeFileSync(path.join(out, `mut-${id}.log`), log);
	const clean = log.replace(/\u001b\[[0-9;]*m/g, "");
	// A run that did not execute the suite is NOT a kill.
	const counts = /Tests\s+(?:(\d+) failed \| )?(\d+) passed/.exec(clean);
	const ran = counts !== null && Number(counts[2] ?? 0) + Number(counts[1] ?? 0) > 0;
	const failed = [...clean.matchAll(/(?:^|\n)\s*(?:×|✗)\s+(.+?)(?:\s+\d+ms)?\s*$/gm)]
		.map((m) => m[1].trim().replace(/^lib\/[^ ]+ > /, ""))
		.filter((s) => s.length < 220);
	const status = !ran
		? `INVALID (suite did not run, exit ${code})`
		: code === 0
			? "SURVIVED"
			: "killed";
	results.push({
		id,
		why,
		status,
		nFailed: counts?.[1] ?? "0",
		nPassed: counts?.[2] ?? "0",
		failed: [...new Set(failed)].slice(0, 10),
	});
	console.log(`${id}: ${status} (${counts?.[1] ?? 0} failed / ${counts?.[2] ?? 0} passed)`);
}
fs.rmSync(testDir, { recursive: true, force: true });

for (const f of SRC) fs.writeFileSync(path.join(mut, "js", f), pristine[f]);

console.log("\n| mutant | what it breaks | verdict | failed tests |");
console.log("|---|---|---|---|");
for (const r of results)
	console.log(
		`| ${r.id} | ${r.why} | ${r.status}${r.nFailed ? ` (${r.nFailed} failed / ${r.nPassed} passed)` : ""} | ${r.failed.join("; ") || "-"} |`,
	);
fs.writeFileSync(path.join(out, "mutants.json"), `${JSON.stringify(results, null, 2)}\n`);
