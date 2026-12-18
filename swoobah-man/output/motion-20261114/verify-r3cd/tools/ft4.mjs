// ft4: frame times from document start. usage: node ft4.mjs LABEL W H DPR MOBILE CPU ROUNDS PORT ENV(0|1)
import puppeteer from "puppeteer-core";
import fs from "node:fs";
import { INSTALL } from "file:///C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/motion-20261114/alive/lib.mjs";
const [, , label, w, h, dpr, mobile, cpu, rounds, port, env] = process.argv;
const OUTDIR = new URL("../data/", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 900000, args: ["--no-sandbox", "--force-device-scale-factor=1"] });
const p = await b.newPage();
const errs = [];
p.on("pageerror", (e) => errs.push("pageerror: " + e));
p.on("console", (m) => { if (m.type() === "error") errs.push("console: " + m.text()); });
await p.evaluateOnNewDocument((envWanted) => {
  window.__F = []; window.__tReady = 0; window.__envWanted = envWanted; let last = 0;
  const tagf = () => { const P = window.SwoobahXLPlay; if (!P || !P.__play) return "load"; try { const pl = P.__play(); if (pl.hunter) return "warden-" + pl.hunter.stage; if (pl.tik || pl.clockMs - pl.hitAtMs < 1250) return "ghost-strike"; if (pl.clockMs - pl.celebrateAtMs < 1250) return "celebrate"; const st = P.roundState().phase.kind; if (st === "runup" || st === "game") return "run"; if (st === "settled") return "settled"; return "idle"; } catch (e) { return "?"; } };
  const ready = () => { try { return window.BOARD_XL_READY === true && window.SwoobahXLPlay.__artReady().all === true && (!window.__envWanted || (window.__envReady && window.__envReady())); } catch (e) { return false; } };
  const f = (ts) => { if (!window.__tReady && ready()) window.__tReady = ts; if (window.__botOn && window.__bot) { try { window.__bot.decide(); } catch (e) {} } if (last) window.__F.push([ts, ts - last, tagf()]); last = ts; if (!window.__stop) requestAnimationFrame(f); };
  requestAnimationFrame(f);
}, env === "1");
await p.setViewport({ width: +w, height: +h, deviceScaleFactor: +dpr, isMobile: mobile === "1", hasTouch: mobile === "1" });
const cdp = await p.createCDPSession();
if (+cpu > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: +cpu });
const BASE = "http://127.0.0.1:" + port + "/boardxl.html" + (env === "1" ? "?env=new" : "");
await p.goto(BASE, { waitUntil: "domcontentloaded", timeout: 300000 });
await p.waitForFunction("window.__tReady > 0", { timeout: 300000, polling: 100 });
await p.evaluate(INSTALL);
await p.evaluate(() => {
  window.__botOn = true;
  const R = window.SwoobahXLRound, P = window.SwoobahXLPlay; let next = null; const o = crypto.getRandomValues.bind(crypto);
  const sb = (n) => { const s = new Uint8Array(32); s[31] = n & 255; s[30] = (n >> 8) & 255; return s; };
  crypto.getRandomValues = (a) => { if (next !== null && a.length === 32) { a.set(sb(next)); next = null; return a; } return o(a); };
  window.__seedNext = (n) => { next = n; R.setFakeBusts(P.roundState(), true); };
});
// idle window: first playable frame to 6 s, nothing is touched
await p.waitForFunction("performance.now() > window.__tReady + 6500", { timeout: 120000, polling: 200 });
const click = async (sel) => { const bb = await (await p.$(sel)).boundingBox(); await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); };
const SEEDS = (process.env.SEEDS || "8,23").split(",").map(Number);
for (let r = 0; r < +rounds; r++) {
  await p.evaluate((m, c, s) => { window.__bot.mode = m; window.__bot.cashAfterDots = c; window.__seedNext(s); }, "cash", 0, SEEDS[r % SEEDS.length]);
  await click("#go");
  const t0 = Date.now();
  while (Date.now() - t0 < 120000) { await sleep(500); const s = await p.evaluate(() => window.SwoobahXLPlay.roundState().phase.kind); if (s === "settled") break; }
  await sleep(2500);
}
const S = await p.evaluate(() => { window.__stop = true; return { F: window.__F, tReady: window.__tReady, cvw: document.getElementById("screen").width }; });
fs.writeFileSync(OUTDIR + "ft4_" + label + ".json", JSON.stringify({ label, url: BASE, cpu: +cpu, w: +w, h: +h, dpr: +dpr, mobile: mobile === "1", tReady: S.tReady, F: S.F.map((x) => [+(x[0] - S.tReady).toFixed(1), +x[1].toFixed(1), x[2]]), errs }));
console.log(label, BASE, "frames", S.F.length, "errs", errs.length, JSON.stringify(errs.slice(0, 2)));
await b.close();
