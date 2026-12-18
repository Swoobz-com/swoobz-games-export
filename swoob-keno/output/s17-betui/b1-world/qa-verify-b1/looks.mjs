// verotty: every look on one tree: 404s, console errors, page errors, fonts, screenshot. node looks.mjs <port> <outDir>
import { createRequire } from "node:module";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const [port, outDir] = process.argv.slice(2);
const sleep = ms => new Promise(r => setTimeout(r, ms));
await mkdir(outDir, { recursive: true });
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", protocolTimeout: 300000, userDataDir: await mkdtemp(join(tmpdir(), "vlk-")), args: ["--no-sandbox"] });
const out = {}; const P = "http://127.0.0.1:" + port;
try {
  for (const vpn of ["phone", "desk"]) for (const look of ["", "n", "a", "b", "c", "d", "off", "zzz"]) {
    const page = await browser.newPage();
    await page.setViewport(vpn === "phone" ? { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { width: 1440, height: 900, deviceScaleFactor: 1 });
    const errs = [], bad = [], urls = [];
    await page.evaluateOnNewDocument(() => { try { localStorage.clear(); } catch { /* none */ } });
    page.on("pageerror", e => errs.push("pageerror " + String(e).slice(0, 160)));
    page.on("console", m => { if (m.type() === "error") errs.push("console " + m.text().slice(0, 160)); });
    page.on("response", r => { urls.push(r.url().replace(P, "")); if (r.status() >= 400) bad.push(r.status() + " " + r.url().replace(P, "")); });
    page.on("requestfailed", r => { const u = r.url(); if (!u.startsWith("data:")) bad.push("FAILED " + u.replace(P, "").slice(0, 120)); });
    const key = vpn + ":" + (look === "" ? "default" : look);
    try {
      await page.goto(P + "/" + (look === "" ? "" : "?look=" + look), { waitUntil: "networkidle0", timeout: 60000 });
      await sleep(2500);
      const st = await page.evaluate(() => ({ look: document.documentElement.dataset.look || null, cells: document.querySelectorAll("#board .cell").length, v2: !!window.__v2, fonts: [...document.fonts].filter(f => f.status === "loaded").map(f => f.family + " " + f.weight) }));
      await page.screenshot({ path: join(outDir, key.replace(":", "_") + ".png") });
      out[key] = { st, errs, bad: bad.filter(b => !/googleapis|gstatic/.test(b)), extBad: bad.filter(b => /googleapis|gstatic/.test(b)), ext: urls.filter(u => /^https?:/.test(u)).length, nReq: urls.length };
    } catch (e) { out[key] = { error: String(e).slice(0, 200), errs, bad }; }
    await page.close();
  }
} finally { await browser.close(); }
await writeFile(join(outDir, "looks.json"), JSON.stringify(out, null, 1));
for (const [k, v] of Object.entries(out)) console.log(k.padEnd(14), JSON.stringify({ look: v.st && v.st.look, cells: v.st && v.st.cells, v2: v.st && v.st.v2, errs: (v.errs || []).length, bad: (v.bad || []).length, ext: v.ext, fonts: v.st && v.st.fonts.length, nReq: v.nReq, error: v.error }));
for (const [k, v] of Object.entries(out)) { if ((v.errs && v.errs.length) || (v.bad && v.bad.length)) console.log("  !!", k, JSON.stringify({ errs: v.errs.slice(0, 3), bad: v.bad.slice(0, 5) })); }
