// node run-all.mjs strip|boot : starts its own servers on 5490 (mount) and 5491 (reference), runs, kills them.
import { spawn, execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const EV = path.dirname(HERE);
const what = process.argv[2];
const kids = [];
const start = (script, port) => new Promise((ok, bad) => {
  const c = spawn(process.execPath, [path.join(HERE, script), String(port)], { cwd: HERE, stdio: ["ignore", "pipe", "pipe"] });
  kids.push(c);
  console.log("started", script, port, "pid", c.pid);
  c.stdout.on("data", (d) => { if (/on\s*\d+|server on/.test(String(d))) ok(); });
  c.on("exit", (code) => bad(new Error(`${script} exited ${code}`)));
  setTimeout(() => bad(new Error("server start timeout")), 15000);
});
const run = (args) => execFileSync(process.execPath, args, { cwd: HERE, stdio: "inherit" });
try {
  await start("serve2.mjs", 5490);
  if (what === "strip") {
    await start("serveref.mjs", 5491);
    run(["strip2.mjs", "http://127.0.0.1:5491/", "ref", path.join(EV, "strip-ref.json"), path.join(EV, "strips")]);
    run(["strip2.mjs", "http://127.0.0.1:5490/?mode=practice", "practice", path.join(EV, "strip-practice.json"), path.join(EV, "strips")]);
    run(["strip2.mjs", "http://127.0.0.1:5490/?mode=usdc", "usdc", path.join(EV, "strip-usdc.json"), path.join(EV, "strips")]);
  } else if (what === "exp") {
    const SEL = 'html[data-look="n"]:not([data-keno-currency="USDC"]):not(#nza):not(#nzb) #v2 #v2Strip';
    const MQ = "@media (max-width: 375px) and (orientation: portrait) and (max-height: 764px)";
    const V = {
      A: [11, ".03em", 15, 6], B: [11, ".02em", 15, 8], C: [11, ".02em", 14, 8], D: [10.5, ".02em", 14, 8], E: [11, ".02em", 14.5, 8],
    };
    for (const [k, [em, ls, b, gap]] of Object.entries(V)) {
      const css = `${MQ} { ${SEL} em { font-size: ${em}px !important; letter-spacing: ${ls} !important; } ${SEL} b { font-size: ${b}px !important; } ${SEL} > span { column-gap: ${gap}px !important; } }`;
      console.log("variant", k, css);
      run(["strip2.mjs", "http://127.0.0.1:5490/?mode=practice", "exp" + k, path.join(process.env.TMPOUT, `exp-${k}.json`), process.env.TMPOUT, css]);
    }
  } else {
    for (const vp of ["phone", "desktop"]) run(["bootloop.mjs", "5490", vp, "8", "practice", path.join(EV, `boot-${vp}-practice.json`)]);
  }
} finally {
  for (const c of kids) { try { c.kill(); console.log("killed own pid", c.pid); } catch {} }
}
