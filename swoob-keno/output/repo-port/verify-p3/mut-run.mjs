/**
 * P3 item 6 — policy mutations in the scratch mirror. Each mutation is applied by line-index
 * surgery (the tree is CRLF), the pin test is run, the diff and the log are kept, then the
 * file is restored. Nothing in C:\Users\Erstr\swoobz-keno is touched.
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

os.setPriority(0, 10);

const SCRATCH =
	"C:\\Users\\Erstr\\AppData\\Local\\Temp\\claude\\C--Users-Erstr-OneDrive-Bureaublad-swoobz-games-export\\4c455da7-964b-480d-a1df-2b4243622478\\scratchpad\\vp3\\mutrepo";
const OUT =
	"C:\\Users\\Erstr\\OneDrive\\Bureaublad\\swoobz-games-export\\swoobz-games-export\\swoob-keno\\output\\repo-port\\verify-p3";
const CWD = path.join(SCRATCH, "app", "platform");
const CATALOG = path.join(
	CWD,
	"lib",
	"originals",
	"session",
	"session-v3-game-catalog.server.ts",
);
const BACKUP = `${CATALOG}.orig`;
const VITEST = path.join(
	"C:\\Users\\Erstr\\swoobz-keno\\app\\platform\\node_modules\\.bin\\vitest.CMD",
);
const SUITES = [
	"lib/originals/session/session-v3-game-catalog.payout-policy.test.ts",
	"lib/originals/session/session-v3-game-catalog.server.test.ts",
	"lib/originals/keno-game-contract.test.ts",
];

copyFileSync(CATALOG, BACKUP);
const ORIGINAL = readFileSync(CATALOG, "utf8");
const lines = () => readFileSync(CATALOG, "utf8").split("\n");

function restore() {
	writeFileSync(CATALOG, ORIGINAL);
}

function runSuites(label) {
	const r = spawnSync(VITEST, ["run", "--reporter=basic", ...SUITES], {
		cwd: CWD,
		shell: true,
		encoding: "utf8",
		env: { ...process.env },
		maxBuffer: 64 * 1024 * 1024,
	});
	const text = `${r.stdout ?? ""}\n${r.stderr ?? ""}`;
	writeFileSync(path.join(OUT, `${label}.log`), text);
	const failed = /(\d+) failed/.exec(text);
	const passed = /(\d+) passed/.exec(text);
	console.log(
		`${label}: exit ${r.status}  tests failed=${failed?.[1] ?? 0} passed=${passed?.[1] ?? "?"}`,
	);
	const names = text
		.split("\n")
		.filter((l) => /×|✗|FAIL/.test(l))
		.slice(0, 12);
	for (const n of names) console.log(`    ${n.trim()}`);
	return { exit: r.status, failed: Number(failed?.[1] ?? 0) };
}

function mutate(label, apply, description) {
	restore();
	const ls = lines();
	apply(ls);
	writeFileSync(CATALOG, ls.join("\n"));
	const diff = spawnSync(
		"C:\\Program Files\\Git\\usr\\bin\\diff.exe",
		["-u", BACKUP, CATALOG],
		{ encoding: "utf8" },
	);
	writeFileSync(
		path.join(OUT, `${label}.diff`),
		`# ${description}\n${diff.stdout ?? ""}`,
	);
	console.log(`\n--- ${label}: ${description} ---`);
	const out = runSuites(label);
	restore();
	return out;
}

// Baseline on the UNMUTATED mirror.
console.log("=== BASELINE (mirror, no mutation) ===");
const base = runSuites("mut-baseline");
if (base.exit !== 0)
	console.log("!! baseline is not green; mutation results are not attributable");

// MUT-A: bonanza gains payoutPolicy "refuse".
mutate(
	"mut-a",
	(ls) => {
		const i = ls.findIndex((l) => l.includes('gameCode: "bonanza",'));
		if (i < 0) throw new Error("bonanza game object not found");
		ls.splice(i + 1, 0, '\t\tpayoutPolicy: "refuse",');
	},
	'bonanza gains payoutPolicy: "refuse"',
);

// MUT-B: pulse-auto gains payoutPolicy "refuse".
mutate(
	"mut-b",
	(ls) => {
		const i = ls.findIndex((l) => l.trim() === "registered(pulseAutoV2GameContract),");
		if (i < 0) throw new Error("pulse-auto registration not found");
		ls[i] = '\tregistered(pulseAutoV2GameContract, { payoutPolicy: "refuse" }),';
	},
	'pulse-auto gains payoutPolicy: "refuse"',
);

// MUT-C: keno LOSES its "refuse" policy (the dangerous direction: it would be clamped).
mutate(
	"mut-c",
	(ls) => {
		const i = ls.findIndex((l) => l.includes('payoutPolicy: "refuse"'));
		if (i < 0) throw new Error("keno payoutPolicy not found");
		ls.splice(i, 1);
	},
	"keno loses payoutPolicy refuse (would be clamped)",
);

// MUT-D (beyond the brief): the keno quoted maximum rounds UP instead of flooring.
mutate(
	"mut-d",
	(ls) => {
		const i = ls.findIndex((l) =>
			l.includes("return (stakeMicro * kenoGameContract.maxMultiplierBps(params)) / 10_000n;"),
		);
		if (i < 0) throw new Error("exactMaximum line not found");
		ls[i] =
			"\t\t\treturn (stakeMicro * kenoGameContract.maxMultiplierBps(params) + 9_999n) / 10_000n;";
	},
	"keno exactMaximum rounds UP (ceil) instead of flooring",
);

restore();
const after = readFileSync(CATALOG, "utf8");
console.log(
	`\nrestored byte-identical: ${after === ORIGINAL}  (worktree untouched by construction)`,
);
