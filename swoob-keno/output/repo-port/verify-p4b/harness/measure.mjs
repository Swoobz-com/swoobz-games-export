import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const [vpName, mode, demo = "0", base = "http://127.0.0.1:5481", tag = ""] = process.argv.slice(2);
const OUT = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/verify-p4b";
const VIEWS = {
  phone: { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  desktop: { width: 1440, height: 900, deviceScaleFactor: 1 },
};
const UA_PHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const name = `${vpName}-${mode}${demo === "1" ? "-demo" : ""}${tag}`;
const AUDIO = /\.(?:wav|opus|m4a|ogg|mp3)(?:\?|$)|\/audio-b1\//;
const reqs = new Map();
const consoleMsgs = [];
const pageErrors = [];
const failed = [];
let gestureAt = null;
const t0 = Date.now();
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "verify-p4-"));
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", userDataDir: profile, protocolTimeout: 300000, args: ["--no-sandbox"] });
const pid = browser.process()?.pid;
console.log("chrome pid", pid);
const result = { name, vpName, mode, demo, base, chromePid: pid };
try {
  const page = await browser.newPage();
  await page.setViewport(VIEWS[vpName]);
  if (vpName === "phone") await page.setUserAgent(UA_PHONE);
  await page.setCacheEnabled(false);
  await page.evaluateOnNewDocument(() => {
    window.__msgs = [];
    addEventListener("message", (e) => { try { window.__msgs.push({ t: e.data && e.data.type, origin: e.origin, ts: Math.round(performance.now()) }); } catch (_) {} });
  });
  const cdp = await page.createCDPSession();
  await cdp.send("Network.enable");
  cdp.on("Network.requestWillBeSent", (e) => { reqs.set(e.requestId, { url: e.request.url, t: Date.now() - t0, afterGesture: gestureAt !== null, init: e.initiator ? { type: e.initiator.type, url: e.initiator.url, line: e.initiator.lineNumber, stack: ((e.initiator.stack && e.initiator.stack.callFrames) || []).slice(0, 3).map((f) => f.url.split("/").pop() + ":" + f.lineNumber) } : null }); });
  cdp.on("Network.responseReceived", (e) => { const r = reqs.get(e.requestId); if (r) Object.assign(r, { status: e.response.status, mime: e.response.mimeType, cache: e.response.fromDiskCache || false }); });
  cdp.on("Network.loadingFinished", (e) => { const r = reqs.get(e.requestId); if (r) r.encoded = e.encodedDataLength; });
  cdp.on("Network.loadingFailed", (e) => { const r = reqs.get(e.requestId); failed.push({ url: r ? r.url : e.requestId, err: e.errorText }); });
  page.on("console", (m) => consoleMsgs.push({ type: m.type(), text: m.text().slice(0, 240) }));
  page.on("pageerror", (e) => pageErrors.push(String(e).slice(0, 240)));
  await page.goto(`${base}/?mode=${mode}&demo=${demo}`, { waitUntil: "load", timeout: 60000 });
  await page.waitForFunction(() => { const f = document.querySelector("iframe"); const d = f && f.contentDocument && f.contentDocument.documentElement; return d && d.dataset.roundState === "idle" && /^(spine|procedural|procedural-fallback)$/.test(d.dataset.rig || ""); }, { timeout: 45000 });
  result.readyMs = Date.now() - t0;
  let lastCount = -1;
  for (let i = 0; i < 40; i++) { await sleep(500); if (reqs.size === lastCount && i > 5) break; lastCount = reqs.size; }
  result.quietAfterMs = Date.now() - t0;
  const srcdoc = await page.evaluate(() => document.querySelector("iframe").srcdoc);
  result.srcdocBytes = Buffer.byteLength(srcdoc); result.srcdocGz9 = zlib.gzipSync(Buffer.from(srcdoc), { level: 9 }).length; result.srcdocGz6 = zlib.gzipSync(Buffer.from(srcdoc), { level: 6 }).length;
  result.frameSandboxAttr = await page.evaluate(() => document.querySelector("iframe").getAttribute("sandbox"));
  result.frameAllow = await page.evaluate(() => document.querySelector("iframe").getAttribute("allow"));
  await page.screenshot({ path: `${OUT}/s-${name}-1-before.png` });
  result.firstLoadReqs = [...reqs.values()].map((r) => ({ ...r }));
  const frame = page.frames().find((f) => f !== page.mainFrame());
  const press = async (sel) => { const h = await frame.$(sel); if (!h) throw new Error("missing " + sel); if (vpName === "phone") await h.tap(); else await h.click(); await sleep(120); };
  const text = (sel) => frame.$eval(sel, (e) => e.innerText).catch(() => null);
  const hostMsgs = () => page.evaluate(() => window.__msgs.map((m) => m.t));
  gestureAt = Date.now() - t0;
  for (const n of [2, 7, 13, 19, 26, 31, 38]) await press(`#board .cell[data-index="${n}"]`);
  await sleep(700);
  await page.screenshot({ path: `${OUT}/s-${name}-2-picked.png` });
  result.beforeFire = { line: await text("#v2Line"), fire: await text("#v2Fire") };
  await press("#v2Fire");
  const tFire = Date.now();
  await sleep(2500);
  await page.screenshot({ path: `${OUT}/s-${name}-3-draw.png` });
  await page.waitForFunction(() => window.__msgs.some((m) => m.t === "keno:revealed"), { timeout: 90000 });
  result.settleMs = Date.now() - tFire;
  await sleep(600);
  await page.screenshot({ path: `${OUT}/s-${name}-4-settled.png` });
  result.afterSettle = { line: await text("#v2Line"), strip: await text("#v2Strip"), state: await frame.evaluate(() => document.documentElement.dataset.roundState) };
  await press("#lknSeal");
  await sleep(1200);
  result.fairText = await text("#receipt");
  await page.screenshot({ path: `${OUT}/s-${name}-5-fair.png` });
  result.hostMsgTypes = await hostMsgs();
  const closeDrawer = async () => { await frame.evaluate(() => { const d = document.querySelector("section.drawer.open") || document.querySelector("section.drawer[aria-hidden=false]"); const b = d && d.querySelector(".close"); if (b) b.click(); }); await sleep(500); };
  await closeDrawer();
  await press("#v2Help"); await sleep(900);
  result.infoText = await frame.evaluate(() => (document.getElementById("dInfo") || document.body).innerText.slice(0, 4000));
  await page.screenshot({ path: `${OUT}/s-${name}-6-info.png` });
  await closeDrawer();
  await sleep(200);
  result.historyText = null;
  await closeDrawer();
  result.wording = await frame.evaluate(() => {
    const txt = document.documentElement.innerText + " " + document.documentElement.textContent;
    const attrs = [...document.querySelectorAll("[title],[aria-label],[alt]")].map((e) => (e.getAttribute("title") || "") + " | " + (e.getAttribute("aria-label") || "") + " | " + (e.getAttribute("alt") || ""));
    const re = /demo|credits?/i;
    return { textHits: [...new Set((txt.match(/.{0,50}(?:demo|credits?).{0,50}/gi) || []))], attrHits: attrs.filter((a) => re.test(a)), currencyAttr: document.documentElement.dataset.kenoCurrency };
  });
  result.hostStatus = await page.evaluate(() => { const s = document.querySelector("[role=status]"); return s ? s.textContent : null; });
  result.allReqs = [...reqs.values()].map((r) => ({ ...r }));
  result.consoleMsgs = consoleMsgs;
  result.pageErrors = pageErrors;
  result.failed = failed;
} catch (e) {
  result.fatal = String(e && e.stack ? e.stack : e).slice(0, 1200);
  result.consoleMsgs = consoleMsgs; result.pageErrors = pageErrors; result.failed = failed;
  result.allReqs = [...reqs.values()].map((r) => ({ ...r }));
} finally {
  try { await browser.close(); } catch (_) {}
  fs.rmSync(profile, { recursive: true, force: true });
}
fs.writeFileSync(`${OUT}/c3-${name}.json`, JSON.stringify(result, null, 1));
const keno = (r) => /\/originals\/keno\//.test(r.url);
const pre = (result.firstLoadReqs || []).filter(keno);
const sum = (a, k) => a.reduce((s, r) => s + (r[k] || 0), 0);
console.log(name, "fatal:", result.fatal ? result.fatal.split("\n")[0] : "none", "| first-load keno responses", pre.length, "encoded(with headers)", sum(pre, "encoded"), "| nonOK", pre.filter((r) => r.status !== 200).length, "| audio pre-gesture", pre.filter((r) => AUDIO.test(r.url)).length, "| console", (result.consoleMsgs || []).filter((m) => m.type === "error").length, "errs");
