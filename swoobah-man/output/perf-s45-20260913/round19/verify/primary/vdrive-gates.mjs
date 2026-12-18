/* VEROTTY R19 primary gate driver: own probe copies (md5 == shipped), one server at a time, strict port, HEAD LF archive in-repo removed in finally. */
import { spawnSync, spawn } from "node:child_process";
import { mkdirSync, writeFileSync, existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, V, vlog, md5File, md5, makeHeadTree, removeHeadTree, cpuLoad, chromeCount, HEAD_LF_MD5 } from "./vlib.mjs";
const runs = (process.argv[2] || "").split(",").filter(Boolean);
const OUT = join(V, "out-gates"); mkdirSync(OUT, { recursive: true });
const HEAD = join(V, "head-tree-gates-" + Date.now());
const R19 = md5File(join(ROOT, "js/xlplay.js"));
let port = 5960 + Math.floor(Math.random() * 30);
let headMade = false;
const NL = String.fromCharCode(10);
async function startServer(dir, p) {
  const srv = spawn(process.execPath, ["serve.mjs", String(p)], { cwd: dir, stdio: "ignore" });
  for (let i = 0; i < 80; i++) { try { if ((await fetch("http://127.0.0.1:" + p + "/boardxl.html")).ok) return srv; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  srv.kill(); throw new Error("server did not come up " + p);
}
try {
  for (const run of runs) {
    const [what, ctlRaw] = run.split(":"); const ctl = ctlRaw || "";
    const onHead = what.indexOf("head") >= 0;
    if (onHead && !headMade) { const m = makeHeadTree(HEAD); headMade = true; vlog("HEAD LF tree " + HEAD.slice(ROOT.length + 1) + " md5 " + m); }
    const game = onHead ? HEAD : ROOT, mm = onHead ? HEAD_LF_MD5 : R19;
    const tag = what + "-" + (ctl || "main") + "-" + Date.now(); const out = join(OUT, tag); mkdirSync(out, { recursive: true });
    const cpu = cpuLoad(), cc = chromeCount(); port += 1; const t0 = Date.now();
    let res;
    if (what === "r19" || what === "head") {
      const casts = ctl === "both" ? "s41,s38" : "s41";
      const args = [join(V, "probe-dispagree-vero.mjs"), "--port", String(port), "--casts", casts, "--out", out];
      if (ctl === "require") args.push("--require-symbol=window.__vero19Misdeclared"); else if (ctl && ctl !== "both") args.push("--control=" + ctl);
      res = spawnSync(process.execPath, args, { cwd: ROOT, env: { ...process.env, VGAME: game, VMD5: mm }, encoding: "utf8", timeout: 900000 });
    } else if (what === "s44r19" || what === "s44head") {
      const srv = await startServer(game, port);
      try {
        const sm = md5(Buffer.from(await (await fetch("http://127.0.0.1:" + port + "/js/xlplay.js", { cache: "no-store" })).arrayBuffer()));
        if (sm !== mm) throw new Error("served " + sm + " != " + mm);
        const args = [join(V, "probe-s44-vero.mjs")]; if (ctl === "require") args.push("--require-symbol=window.__vero19Misdeclared"); else if (ctl) args.push("--control=" + ctl);
        res = spawnSync(process.execPath, args, { cwd: game, env: { ...process.env, PORT_XL: String(port), VOUT: out + "/", VMD5: mm }, encoding: "utf8", timeout: 900000 });
      } finally { srv.kill(); }
    } else if (what === "a7") {
      const [c, settle] = ctl.split("@");
      res = spawnSync(process.execPath, [join(V, "a7c-vero.mjs")], { cwd: ROOT, env: { ...process.env, VGAME: game, VMD5: mm, VPORT: String(port), VOUT: out, VTAG: tag, VCONTROL: c || "", VSETTLE_MS: settle || "10000", VTHR: "4" }, encoding: "utf8", timeout: 600000 });
    }
    const secs = ((Date.now() - t0) / 1000).toFixed(0);
    writeFileSync(join(out, "stdout.txt"), (res.stdout || "") + NL + "--- stderr ---" + NL + (res.stderr || ""));
    const lines = (res.stdout || "").split(NL).map((l) => l.trim());
    const keep = lines.filter((l) => /^(---|FAIL|N-A|WAIT-EXPIRED|nomask|lateshift-control|record-key arm:|record budget|all-cells:|late-cells:|phone arm:|phone resident rim|RED - |GREEN|INVALID|U1|S44 display|PRESENT|[{]"criterion)/.test(l)).map((l) => l.length > 700 ? l.slice(0, 700) + "..." : l);
    vlog("GATE " + what + ":" + (ctl || "main") + " tree=" + (onHead ? "LF-HEAD" : "r19") + " md5=" + mm + " exit=" + res.status + " signal=" + res.signal + " " + secs + "s cpu=" + cpu + "% chrome.exe-before=" + cc + " out=" + tag);
    for (const l of keep) vlog("   | " + l);
    const launches = lines.filter((l) => l.startsWith("LAUNCH")).map((l) => { try { const j = JSON.parse(l.slice(7)); return j.viewport + ":cpu" + j.cpuLoad + "/chrome" + j.chromeExeBeforeLaunch + "/flags" + j.chromeFlagsOk + "/served" + String(j.servedMd5AssertedThisLaunch).slice(0, 8); } catch { return "?"; } });
    if (launches.length) vlog("   | launches: " + launches.join(" "));
    try { const f = readdirSync(out).find((n) => n.endsWith(".json")); if (f) { const j = JSON.parse(readFileSync(join(out, f), "utf8")); if (j.launches) vlog("   | Hz per launch: " + j.launches.map((q) => q.viewport + "=" + (q.displayRefresh ? q.displayRefresh.hz : "n/a")).join(" ")); if (j.displayRefresh) vlog("   | Hz " + j.displayRefresh.hz + " cpu " + j.cpuLoad + " chrome " + j.chromeExeBeforeLaunch); } } catch (e) { vlog("   | (no json " + e.message + ")"); }
  }
} finally { if (headMade) { removeHeadTree(HEAD); vlog("HEAD LF tree removed (exists after: " + existsSync(HEAD) + ")"); } }
