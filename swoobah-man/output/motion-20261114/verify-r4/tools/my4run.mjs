import puppeteer from "puppeteer-core";
import fs from "node:fs";
const [, , port, vp, env, dtS, tag, wag] = process.argv;
const DT = Number(dtS), VP = { desktop: { width: 1600, height: 900, deviceScaleFactor: 1 }, phone: { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true } };
const LIB = fs.readFileSync(new URL("./my4page.js", import.meta.url), "utf8");
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, args: ["--no-sandbox", "--force-device-scale-factor=1"] });
const p = await b.newPage(); const errs = [];
p.on("pageerror", (e) => errs.push(String(e))); p.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 120)); });
await p.evaluateOnNewDocument(LIB); await p.setViewport(VP[vp]);
let amt = "";
async function load() {
  await p.goto("http://127.0.0.1:" + port + "/boardxl.html" + (env === "1" ? "?env=new" : ""), { waitUntil: "networkidle0" });
  await p.waitForFunction("window.BOARD_XL_READY===true && window.SwoobahXLPlay.__artReady().all===true", { timeout: 90000 });
  if (env === "1") await p.waitForFunction("window.__envReady && window.__envReady()", { timeout: 90000 });
  if (port !== "5484") await p.waitForFunction("window.SwoobahXLSfx && window.SwoobahXLSfx.poll", { timeout: 60000 });
  const bet = wag === "hi" ? "#bet-up" : wag === "lo" ? "#bet-down" : null;
  if (bet) for (let i = 0; i < 25; i++) await p.click(bet);
  amt = await p.evaluate(() => (document.querySelector(".amt") || {}).textContent);
  await p.evaluate(() => { const S = window.SwoobahXLSfx; if (S) S.__ctx(new AudioContext()); });
}
const CELLS = [[9, 23], [50, 11], [28, 23]];
const cases = [["A", 137, CELLS[0]], ["B", 137, CELLS[0]], ["A", 60, CELLS[1]], ["B", 200, CELLS[2]]];
const out = { port, vp, env, DT, cells: CELLS, cases: [] };
for (const [sc, dot, cell] of cases) {
  const res = [];
  for (const fk of [true, false, true]) { await load(); res.push(await p.evaluate((fk, sc, dot, cell, DT) => window.__A4.run(fk, sc, dot, cell, DT, 150), fk, sc, dot, cell, DT)); }
  out.cases.push({ sc, dot, cell, F: res[0], R: res[1], F2: res[2] });
}
out.amt = amt; out.errs = errs.slice(0, 10); fs.writeFileSync(new URL("../data/a4_" + tag + ".json", import.meta.url), JSON.stringify(out));
console.log(tag, "done", out.cases.length, "amt", amt, "errs", errs.length); await b.close();
