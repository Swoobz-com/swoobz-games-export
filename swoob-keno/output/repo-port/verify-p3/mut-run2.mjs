/**
 * P3 item 6, round 2 — mutations that are NOT arithmetically equivalent on the ladder.
 * MUT-D (ceil) turned out to be a no-op because every rung x top cell is a multiple of 10_000,
 * so these two change the quoted maximum for real.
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
const CATALOG = path.join(CWD, "lib", "originals", "session", "session-v3-game-catalog.server.ts");
const BACKUP = `${CATALOG}.orig2`;
const VITEST = "C:\\Users\\Erstr\\swoobz-keno\\app\\platform\\node_modules\\.bin\\vitest.CMD";
const SUITES = [
	"lib/originals/session/session-v3-game-catalog.payout-policy.test.ts",
	"lib/originals/session/session-v3-game-catalog.server.test.ts",
	"lib/originals/keno-game-contract.test.ts",
	"lib/originals/keno-game-contract.params-read.test.ts",
	"lib/casino/keno/keno-math.test.ts",
	"lib/casino/keno/keno-draw.test.ts",
];

copyFileSync(CATALOG, BACKUP);
const ORIGINAL = readFileSync(CATALOG, "utf8");
const restore = () => writeFileSync(CATALOG, ORIGINAL);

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
	console.log(`${label}: exit ${r.status}  tests failed=${failed?.[1] ?? 0}`);
	for (const n of text.split("\n").filter((l) => /×/.test(l)).slice(0, 8))
		console.log(`    ${n.trim()}`);
	return r.status;
}

function mutate(label, apply, description) {
	restore();
	const ls = readFileSync(CATALOG, "utf8").split("\n");
	apply(ls);
	writeFileSync(CATALOG, ls.join("\n"));
	const diff = spawnSync("C:\\Program Files\\Git\\usr\\bin\\diff.exe", ["-u", BACKUP, CATALOG], {
		encoding: "utf8",
	});
	writeFileSync(path.join(OUT, `${label}.diff`), `# ${description}\n${diff.stdout ?? ""}`);
	console.log(`\n--- ${label}: ${description} ---`);
	const s = runSuites(label);
	restore();
	return s;
}

const LINE = "return (stakeMicro * kenoGameContract.maxMultiplierBps(params)) / 10_000n;";

// MUT-E: the quoted maximum is HALVED (under-quotes the cap exposure).
mutate(
	"mut-e",
	(ls) => {
		const i = ls.findIndex((l) => l.includes(LINE));
		if (i < 0) throw new Error("exactMaximum line not found");
		ls[i] = "\t\t\treturn (stakeMicro * kenoGameContract.maxMultiplierBps(params)) / 20_000n;";
	},
	"keno exactMaximum halved: under-quotes the maximum the cap must back",
);

// MUT-F: the ladder-stake assertion is dropped from exactMaximum.
mutate(
	"mut-f",
	(ls) => {
		const i = ls.findIndex(
			(l, k) => l.includes("assertKenoLadderStake(stakeMicro);") && k > 190,
		);
		if (i < 0) throw new Error("assertKenoLadderStake line in the keno registration not found");
		ls.splice(i, 1);
	},
	"keno exactMaximum no longer asserts a ladder stake",
);

// MUT-G: the quoted maximum uses the ROW EDGE row instead of the picked row (wrong pick count).
mutate(
	"mut-g",
	(ls) => {
		const i = ls.findIndex((l) => l.includes(LINE));
		if (i < 0) throw new Error("exactMaximum line not found");
		ls[i] = "\t\t\treturn (stakeMicro * 10_000n) / 10_000n;";
	},
	"keno exactMaximum quotes 1.0x as the maximum (no headroom at all)",
);

restore();
console.log(`\nrestored byte-identical: ${readFileSync(CATALOG, "utf8") === ORIGINAL}`);
