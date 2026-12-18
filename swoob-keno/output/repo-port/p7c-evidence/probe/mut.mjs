import { execFileSync as X } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
const [, , P, SRC, OUT] = process.argv;
const K = path.join(P, "lib/casino/keno");
const T = path.join(K, "p7cmut-tmp");
const ROOT = path.join(T, "root");
fs.rmSync(T, { recursive: true, force: true });
fs.mkdirSync(path.join(T, "presentation"), { recursive: true });
const FILES = ["build-presentation.mjs", "presentation/keno-console.js",
  "presentation/round-host.js", "presentation/keno-console.css"];
const pristine = {};
for (const f of FILES) pristine[f] = fs.readFileSync(path.join(K, f), "utf8");
const cwd = "process.cwd()";
const sub = 'join(process.cwd(), "lib/casino/keno/p7cmut-tmp/root")';
const test = fs.readFileSync(path.join(K, "keno-console.test.ts"), "utf8");
const hits = test.split(cwd).length - 1;
console.log("cwd anchors in test copy:", hits);
if (hits < 3) throw new Error("cwd anchors " + hits);
const TEST = "lib/casino/keno/p7cmut-tmp/kc.mut.test.ts";
fs.writeFileSync(path.join(P, TEST), test.replaceAll(cwd, sub));
const apply = (edits) => {
  for (const f of FILES) fs.writeFileSync(path.join(T, f), pristine[f]);
  for (const [i, a, b] of edits ?? []) {
    const p = path.join(T, FILES[i]);
    const s = fs.readFileSync(p, "utf8");
    const n = s.split(a).length - 1;
    if (n !== 1) throw new Error("anchor count " + n + ": " + a);
    fs.writeFileSync(p, s.replace(a, () => b));
  }
};
const run = (id) => {
  const sc = path.join(ROOT, "lib/casino/keno/presentation");
  fs.mkdirSync(sc, { recursive: true });
  fs.copyFileSync(path.join(T, FILES[1]), path.join(sc, "keno-console.js"));
  const env = { ...process.env, SOURCE_DIR: SRC,
    KENO_BUILD_OUT: path.join(ROOT, "public/originals/keno"),
    KENO_DOC_OUT: path.join(T, "doc.ts") };
  try {
    X(process.execPath, [path.join(T, FILES[0])], { env, stdio: "pipe" });
  } catch (e) {
    const why = String(e.stderr).split("\n").find((l) => /Error/.test(l));
    return { id, status: "BUILD FAILED: " + why };
  }
  // the shipped document (item 9's test reads the loss select from it), from this mutant's own build
  fs.mkdirSync(path.join(ROOT, "components/casino/keno"), { recursive: true });
  fs.copyFileSync(path.join(T, "doc.ts"), path.join(ROOT, "components/casino/keno/keno-document.ts"));
  const json = path.join(OUT, "mut-" + id + ".json");
  fs.rmSync(json, { force: true });
  let exit = 0;
  const vt = path.join(P, "node_modules/vitest/vitest.mjs");
  const args = [vt, "run", TEST, "--reporter=json", "--outputFile=" + json];
  try {
    X(process.execPath, args, { cwd: P, stdio: "pipe" });
  } catch (e) {
    exit = e.status;
  }
  if (!fs.existsSync(json)) return { id, exit, status: "INVALID (no report)" };
  const r = JSON.parse(fs.readFileSync(json, "utf8"));
  if (!r.numTotalTests) return { id, exit, status: "INVALID (0 tests)" };
  const failed = r.testResults.flatMap((t) => t.assertionResults)
    .filter((a) => a.status === "failed").map((a) => a.title);
  return { id, exit, total: r.numTotalTests, passed: r.numPassedTests, failed };
};
const M = [
  ["B0-baseline", null],
  ["C1-control-roundhost", [[2, "state.wager = micro;", "state.wager = micro + 1n;"]]],
  ["M1-ladder-includes-off", [[2, " || !WAGER_LADDER.includes(micro)", ""]]],
  ["C2-control-console", [[1, 'BigInt(frac.padEnd(6, "0"))', 'BigInt(frac.padEnd(6, "0")) + 1n']]],
  ["M2-autoplay-term-off", [[1, "!busy && !autoplayActive && phase", "!busy && phase"]]],
  ["M3-busy-term-off", [[1, '"bigint" && !busy && !autoplayActive', '"bigint" && !autoplayActive']]],
  ["M4-phase-term-off", [[1, '!autoplayActive && phase === "pick"', "!autoplayActive"]]],
  ["M5-maxlength-3", [[1, "input.maxLength = AUTO_ROUNDS_DIGITS;", "input.maxLength = 3;"]]],
  ["M6-old-choose", [
    [1, "roundsSel.value = value;", "const mid = roundsSel.value; roundsSel.value = value;"],
    [1, "if (roundsSel.value !== before)", "if (mid !== value)"]]],
  ["M7-Number-in-source", [[1, 'BigInt(whole === "" ? "0" : whole)', 'BigInt(Number(whole === "" ? "0" : whole))']]],
  ["M8-Math.round-in-source", [[1, "return wager * BigInt(setting);", "return wager * BigInt(Math.round(setting));"]]],
  ["C0-control-buildscript", [[0, "if (round.setWager(micro)) {", "if (round.setWager(micro + 1n)) {"]]],
  ["M9-gamejs-skips-guard", [[0,
    "if (!wagerRequestOpen({ micro, busy, autoplayActive: autoplay.active, phase: round.get().phase })) return;",
    "if (typeof micro !== 'bigint') return;"]]],
  ["M10-gamejs-autoplay-false", [[0, "autoplayActive: autoplay.active, phase", "autoplayActive: false, phase"]]],
  ["M14-guard-result-ignored", [[0,
    "if (!wagerRequestOpen({ micro, busy, autoplayActive: autoplay.active, phase: round.get().phase })) return;",
    "wagerRequestOpen({ micro, busy, autoplayActive: autoplay.active, phase: round.get().phase });"]]],
  ["M11-cap-5000", [[1, "export const AUTO_ROUNDS_MAX = 500;", "export const AUTO_ROUNDS_MAX = 5000;"]]],
  ["M12-start-plural", [[0, "Start ${rounds} Round${rounds === 1 ? '' : 's'}", "Start ${rounds} Rounds"]]],
  ["M15-trunc-unary-plus", [[1, "return wager * BigInt(setting);",
    "return wager * BigInt(Math.trunc(+setting));"]]],
  ["M16-float-stake-floor", [[1, 'BigInt(whole === "" ? "0" : whole) * MICRO_PER_UNIT',
    'BigInt(Math.floor(+(whole || "0") * 1e6))']]],
  ["M16b-float-stake-floor-brief", [[1, 'BigInt(whole === "" ? "0" : whole) * MICRO_PER_UNIT',
    "BigInt(Math.floor(+whole * 1e6))"]]],
  ["M13-gamejs-busy-false", [[0, "{ micro, busy, autoplayActive", "{ micro, busy: false, autoplayActive"]]],
];
const res = [];
try {
  for (const [id, edits] of M.filter(([i]) => !process.env.ONLY || i[0] === "B" || process.env.ONLY.split(",").includes(i))) {
    let r;
    try { apply(edits); r = run(id); } catch (e) { r = { id, status: "HARNESS: " + e.message }; }
    res.push(r);
    console.log(JSON.stringify(r));
    if (id === "B0-baseline" && !(r.total > 0 && r.failed.length === 0))
      throw new Error("baseline not green");
  }
} finally {
  fs.writeFileSync(path.join(OUT, "mutants.json"), JSON.stringify(res, null, 1));
  fs.rmSync(T, { recursive: true, force: true });
  console.log("scratch removed:", !fs.existsSync(T));
}
