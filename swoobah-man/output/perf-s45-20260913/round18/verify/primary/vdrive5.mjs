/* verotty r18 primary driver. Sequential, one server+Chrome at a time, strict ports, LF HEAD tree in-repo removed in finally. */
import { spawnSync, spawn, execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
const NL = String.fromCharCode(10);
const ROOT = resolve("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man");
const V = join(ROOT, "output/perf-s45-20260913/round18/verify/primary");
const HEADDIR = join(V, "head-tree-vero");
const LOGF = join(V, "VLOG.txt");
const HEAD_MD5 = "18650781923c1e7ad875167239c99625", R18_MD5 = "1f21c299cc69fc0069374903de22be67";
const md5 = (b) => createHash("md5").update(b).digest("hex");
const utc = () => new Date().toISOString().slice(0, 19) + "Z";
const log = (s) => { const l = utc() + "  " + s; appendFileSync(LOGF, l + NL); console.log(l); };
const ps = (c) => { try { return execSync("powershell -NoProfile -Command " + JSON.stringify(c), { encoding: "utf8" }).trim(); } catch { return "?"; } };
const box = () => "cpu=" + ps("(Get-CimInstance Win32_Processor | Measure-Object -Property LoadPercentage -Average).Average") + "% chrome.exe=" + ps("(Get-Process chrome -ErrorAction SilentlyContinue | Measure-Object).Count");
let port = Number(process.env.VPORT0 || 5861);
function makeHead() {
  if (existsSync(HEADDIR)) throw new Error("head dir exists");
  mkdirSync(HEADDIR, { recursive: true });
  const tar = HEADDIR + ".tar";
  const g = spawnSync("git", ["-c", "core.autocrlf=false", "-c", "core.eol=lf", "archive", "--format=tar", "-o", tar, "HEAD:swoobah-man"], { cwd: resolve(ROOT, ".."), encoding: "utf8" });
  if (g.status !== 0) throw new Error("archive " + g.stderr);
  const t = spawnSync("C:/Windows/System32/tar.exe", ["-xf", tar, "-C", HEADDIR], { encoding: "utf8" }); rmSync(tar, { force: true });
  if (t.status !== 0) throw new Error("tar " + t.stderr);
  const j = spawnSync("cmd.exe", ["/c", "mklink", "/J", join(HEADDIR, "node_modules"), resolve(ROOT, "..", "node_modules")], { encoding: "utf8" });
  if (j.status !== 0) throw new Error("junction " + j.stdout + j.stderr);
  const m = md5(readFileSync(join(HEADDIR, "js/xlplay.js"))); if (m !== HEAD_MD5) throw new Error("head md5 " + m);
  return m;
}
function removeHead() {
  if (!existsSync(HEADDIR)) return;
  const jn = join(HEADDIR, "node_modules");
  if (existsSync(jn)) spawnSync("cmd.exe", ["/c", "rmdir", jn], { encoding: "utf8" });
  if (existsSync(jn)) throw new Error("junction still there, refusing rm");
  rmSync(HEADDIR, { recursive: true, force: true });
}
async function startServer(game, p) {
  const srv = spawn(process.execPath, ["serve.mjs", String(p)], { cwd: game, stdio: "ignore" });
  for (let i = 0; i < 300; i++) { try { if ((await fetch("http://127.0.0.1:" + p + "/boardxl.html")).ok) return srv; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  srv.kill(); throw new Error("server not up " + p);
}
const served = async (p) => md5(Buffer.from(await (await fetch("http://127.0.0.1:" + p + "/js/xlplay.js", { cache: "no-store" })).arrayBuffer()));
const KEEP = new RegExp("^(---|  FAIL|N-A|PRESENT|nomask-control|all-cells|late-cells|phone|s41 cam|s38 cam|GREEN|RED|FAIL|S44 served|S44 display|SYMBOL|[{])");
function run(tag, script, args, env, timeoutMs) {
  const out = join(V, "out", tag); mkdirSync(out, { recursive: true });
  const b = box(); const t0 = Date.now();
  const r = spawnSync(process.execPath, [join(V, script), ...args], { cwd: ROOT, env: { ...process.env, ...env, VOUT: env.VOUT || out }, encoding: "utf8", maxBuffer: 256 * 1024 * 1024, timeout: timeoutMs || 900000 });
  writeFileSync(join(out, "stdout.txt"), (r.stdout || "") + NL + "--- stderr ---" + NL + (r.stderr || "") + NL + "EXIT=" + r.status + " SIGNAL=" + r.signal + NL);
  const secs = ((Date.now() - t0) / 1000).toFixed(0);
  const inv = (r.status === null || r.signal) ? " INVALID(timeout/signal)" : "";
  log("RUN " + tag + " script=" + script + " args=[" + args.join(" ") + "] ctl=" + (env.VCONTROL || "") + " tree=" + (env.VGAME === HEADDIR ? "HEAD" : "r18") + " vmd5=" + env.VMD5 + " exit=" + r.status + inv + " secs=" + secs + " box-before=[" + b + "]");
  const keep = (r.stdout || "").split(NL).map((l) => l.replace(String.fromCharCode(13), "")).filter((l) => KEEP.test(l));
  for (const l of keep) log("   | " + l.slice(0, 900));
  if (r.status !== 0 && !keep.length) log("   | tail " + ((r.stderr || "") + (r.stdout || "")).slice(-700).split(NL).join(" "));
  return r;
}
async function s44(tag, tree, args) {
  const game = tree === "head" ? HEADDIR : ROOT; const vmd5 = tree === "head" ? HEAD_MD5 : R18_MD5; const p = port++;
  let srv; try { srv = await startServer(game, p); const sm = await served(p); if (sm !== vmd5) throw new Error("served " + sm);
    log("SERVED " + tag + " port " + p + " md5 " + sm + " asserted");
    run(tag, "probe-s44-vero.mjs", args, { PORT_XL: String(p), VMD5: vmd5, VOUT: join(V, "out", tag) + "/", VGAME: game }, 600000);
  } finally { if (srv) srv.kill(); }
}
function dispagree(tag, tree, args, script) {
  const game = tree === "head" ? HEADDIR : ROOT; const vmd5 = tree === "head" ? HEAD_MD5 : R18_MD5; const p = port++;
  return run(tag, script || "probe-dispagree-vero.mjs", ["--port", String(p), "--out", join(V, "out", tag), ...args], { VGAME: game, VMD5: vmd5 }, 900000);
}
function layer(tag, script, tree, env) {
  const game = tree === "head" ? HEADDIR : ROOT; const vmd5 = tree === "head" ? HEAD_MD5 : R18_MD5; const p = port++;
  return run(tag, script, [], { VGAME: game, VMD5: vmd5, VPORT: String(p), VTAG: tag, ...env }, 900000);
}
const jobs = (process.argv[2] || "").split(",").filter(Boolean);
const STOP = Date.parse("2026-09-23T03:18:00Z");
try {
  const t0 = Date.now(); const m = makeHead();
  log("HEAD LF tree in-repo " + HEADDIR + " md5 " + m + " asserted (" + ((Date.now() - t0) / 1000).toFixed(0) + " s); r18 local md5 " + md5(readFileSync(join(ROOT, "js/xlplay.js"))));
  for (const j of jobs) {
    if (Date.now() > STOP) { log("BOX SPENT - stopping before " + j); break; }
    if (j === "dH") dispagree("dispagree-head-main", "head", []);
    if (j === "sH") await s44("s44-head-main", "head", []);
    if (j === "dR") dispagree("dispagree-r18-main", "r18", []);
    if (j === "dR2") dispagree("dispagree-r18-main2", "r18", []);
    if (j === "sR") await s44("s44-r18-main", "r18", []);
    if (j === "dNM") dispagree("dispagree-r18-nomask", "r18", ["--control=nomask"]);
    if (j === "dMO") dispagree("dispagree-r18-maskonly", "r18", ["--control=nomask"], "probe-dispagree-maskonly.mjs");
    if (j === "dHmis") dispagree("dispagree-head-misdecl", "head", ["--require-symbol=window.__vero18Misdeclared", "--casts", "s41"]);
    if (j === "sHmis") await s44("s44-head-misdecl", "head", ["--require-symbol=window.__vero18Misdeclared"]);
    if (j === "sRns") await s44("s44-r18-noservice", "r18", ["--control=noservice"]);
    if (j.startsWith("R1r")) layer("R1-r18-" + j, "r1-vero-x.mjs", "r18", {});
    if (j.startsWith("R1h")) layer("R1-headforced-" + j, "r1-vero-x.mjs", "head", { VFORCE: "1" });
    if (j === "R1c") layer("R1-r18-cR1", "r1-vero-x.mjs", "r18", { VCONTROL: "cR1" });
    if (j === "A2s") layer("A2-r18-split", "a2c-vero.mjs", "r18", { VCONTROL: "split" });
    if (j === "A2n") layer("A2-r18-splitnocache", "a2c-vero.mjs", "r18", { VCONTROL: "splitnocache" });
    if (j === "A2h") layer("A2-head-absence", "a2c-vero.mjs", "head", {});
    if (j === "A2c") layer("A2-r18-cA2", "a2c-vero.mjs", "r18", { VCONTROL: "cA2" });
    if (j === "ATr") layer("R1ATTRIB-r18", "r1-attrib.mjs", "r18", {});
    if (j === "ATh") layer("R1ATTRIB-head", "r1-attrib.mjs", "head", {});
    if (j === "A4h") layer("A4-head-main", "a4c-vero.mjs", "head", {});
    if (j === "A4r") layer("A4-r18-main", "a4c-vero.mjs", "r18", {});
    if (j === "A4h2") layer("A4-head-main2", "a4c-vero.mjs", "head", {});
    if (j === "A4r2") layer("A4-r18-main2", "a4c-vero.mjs", "r18", {});
    if (j === "I5") layer("item5-control", "item5-vero.mjs", "r18", {});
    if (j.startsWith("A7r")) layer("A7-r18-" + j, "a7c-vero.mjs", "r18", {});
    if (j === "A7h") layer("A7-head", "a7c-vero.mjs", "head", {});
    if (j === "A7x") layer("A7-r13-mustfail", "a7c-vero.mjs", "r18", { VXLPLAY: "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/optimization/_xlplay-r13-backup.js", VMD5: "a3ede3a5d6ca78d48c2cb6d6d68e81be" });
    if (j === "dNS") dispagree("dispagree-r18-noservice", "r18", ["--control=noservice", "--casts", "s41"]);
    if (j === "dBW") dispagree("dispagree-r18-brokenwarm", "r18", ["--control=brokenwarm", "--casts", "s41"]);
    if (j === "dRmis") dispagree("dispagree-r18-misdecl", "r18", ["--require-symbol=window.__vero18Misdeclared", "--casts", "s38"]);
    if (j === "sRmis") await s44("s44-r18-misdecl", "r18", ["--require-symbol=window.__vero18Misdeclared"]);
    { const m = /^(A1|A5|A6)-(head|r18)-(main|nocache|cA1|cA5|cA6)-?(p[0-9])?$/.exec(j);
      if (m) { const file = m[1].toLowerCase() + "c-vero.mjs"; const ctl = m[3] === "main" ? "" : m[3]; layer(j, file, m[2], ctl ? { VCONTROL: ctl } : {}); } }
    if (j === "A2cr") layer("A2-r18-cA2rim", "a2c-vero.mjs", "r18", { VCONTROL: "cA2rim" });
  }
} finally { removeHead(); log("HEAD tree removed in finally (exists after: " + existsSync(HEADDIR) + ")"); }
