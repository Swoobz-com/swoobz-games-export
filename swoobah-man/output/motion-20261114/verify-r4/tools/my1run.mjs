import puppeteer from "puppeteer-core";
import fs from "node:fs";
const [, , port, vp, env, dtS, seedS, flagS, tag] = process.argv;
const flags = (flagS || "").split(",");
const VP = { desktop: { width: 1600, height: 900, deviceScaleFactor: 1 }, phone: { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true } };
const LIB = fs.readFileSync(new URL("./my1page.js", import.meta.url), "utf8");
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, args: ["--no-sandbox", "--force-device-scale-factor=1"], protocolTimeout: 1800000 });
const p = await b.newPage(); const errs = [];
p.on("pageerror", (e) => errs.push(String(e))); p.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 120)); });
await p.evaluateOnNewDocument(LIB); await p.setViewport(VP[vp]);
await p.goto("http://127.0.0.1:" + port + "/boardxl.html" + (env === "1" ? "?env=new" : ""), { waitUntil: "networkidle0" });
await p.waitForFunction("window.BOARD_XL_READY===true && window.SwoobahXLPlay.__artReady().all===true", { timeout: 90000 });
if (env === "1") await p.waitForFunction("window.__envReady && window.__envReady()", { timeout: 90000 });
const out = { port, vp, env, dt: Number(dtS), flags, runs: {} };
for (const s of seedS.split(",").map(Number)) {
  const o = { cash: flags.includes("cash"), mut: flags.includes("mut") ? 500 : 0, fake: !flags.includes("real"), hold: flags.includes("hold") };
  const r = await p.evaluate((s, dt, o) => window.__M.run(s, dt, o), s, Number(dtS), o);
  out.runs[s] = r; console.log(JSON.stringify({ tag, s, n: r.n, settledAt: r.settledAt, caught: r.caught, cash: r.cash, hstage: r.hstage }));
}
out.errs = errs.slice(0, 10); fs.writeFileSync(new URL("../data/a1_" + tag + ".json", import.meta.url), JSON.stringify(out));
await b.close();
