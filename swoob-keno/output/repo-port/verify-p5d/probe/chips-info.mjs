import { createRequire } from "node:module";
import { writeFileSync, mkdirSync } from "node:fs";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const OUT = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/verify-p5d/probe/";
mkdirSync(OUT + "shots", { recursive: true });
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, args: ["--mute-audio"] });
const res = { chips: {}, notes: {}, console: [] };
async function tapSel(page, sel) {
  for (let i = 0; i < 10; i++) {
    const hit = await page.evaluate((s) => { const f = document.querySelector("iframe"); const ir = f.getBoundingClientRect(); const e = f.contentDocument.querySelector(s); const r = e.getBoundingClientRect(); const x = ir.left + r.left + r.width / 2, y = ir.top + r.top + r.height / 2; return { x, y, ok: document.elementFromPoint(x, y) === f && y < innerHeight - 90 && y > 70 }; }, sel);
    if (hit.ok) { await page.touchscreen.tap(hit.x, hit.y); return true; }
    await page.evaluate((s) => { const f = document.querySelector("iframe"); const ir = f.getBoundingClientRect(); const e = f.contentDocument.querySelector(s).getBoundingClientRect(); const y = ir.top + e.top + e.height / 2; scrollBy(0, y > innerHeight - 90 ? 70 : -70); }, sel); await sleep(250);
  }
  return false;
}
try {
  const page = await b.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  page.on("console", (m) => { if (m.type() === "error") res.console.push(m.text().slice(0, 200)); });
  page.on("pageerror", (e) => res.console.push("pageerror " + String(e).slice(0, 200)));
  await page.goto("http://127.0.0.1:5482/casino/keno", { waitUntil: "domcontentloaded", timeout: 180000 });
  await page.waitForSelector("iframe", { timeout: 120000 });
  const frame = await (await page.$("iframe")).contentFrame();
  await frame.waitForFunction(() => window.__lkn && document.querySelector("#v2Fire") && document.querySelectorAll("#board .cell").length >= 40, { timeout: 120000 });
  await sleep(2500);
  for (const risk of ["classic", "low", "medium", "high"]) {
    const ok = await tapSel(page, `#v2Risk [data-risk="${risk}"]`);
    await sleep(700);
    res.chips[risk] = await frame.evaluate((r) => ({ tapped: document.querySelector(`#v2Risk [data-risk="${r}"]`).getAttribute("aria-checked"), chip: document.querySelector(".lkn-rtp")?.textContent ?? null, payNote: document.getElementById("payNote")?.textContent ?? null }), risk);
    res.chips[risk].tapOk = ok;
    await tapSel(page, '#openInfo'); await sleep(900); res.chips[risk].info = await frame.evaluate(() => { const n = document.getElementById('payNote'); const d = document.getElementById('dInfo'); const r = n.getBoundingClientRect(); return { open: d.classList.contains('open'), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), fs: getComputedStyle(n).fontSize, text: n.textContent }; }); await page.screenshot({ path: OUT + 'shots/info-' + risk + '.png' }); await tapSel(page, '#dInfo .close'); await sleep(600);
    const chipEl = await frame.$(".lkn-rtp"); const bb0 = chipEl ? await chipEl.boundingBox() : null; res.chips[risk].box = bb0; res.chips[risk].disp = await frame.evaluate(() => { const e = document.querySelector(".lkn-rtp"); if (!e) return null; const c = getComputedStyle(e); return { display: c.display, vis: c.visibility, op: c.opacity, fs: c.fontSize, w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height }; });
    if (bb0) { const bb = bb0; const fr = await (await page.$("iframe")).boundingBox(); await page.screenshot({ path: OUT + `shots/chipbox-${risk}.png`, clip: { x: Math.max(0, fr.x), y: Math.max(0, fr.y + bb.y - 40), width: 390, height: bb.height + 80 } }).catch((e) => (res.chips[risk].shotErr = String(e).slice(0, 80))); }
  }
  writeFileSync(OUT + "chips-info-p5dv.json", JSON.stringify(res, null, 1));
  console.log(JSON.stringify(res.chips));
} finally { await b.close(); }
