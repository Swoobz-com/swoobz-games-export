import { createRequire } from "node:module";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", userDataDir: await mkdtemp(join(tmpdir(), "vab-")), args: ["--no-sandbox"] });
try {
  const page = await browser.newPage(); const bad = [];
  page.on("requestfailed", r => bad.push("FAILED " + r.url().slice(-60))); page.on("response", r => { if (r.status() >= 400) bad.push(r.status() + " " + r.url().slice(-60)); });
  await page.goto("file:///C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/s17-betui/b1-world/audio-b1/AB.html", { waitUntil: "load" });
  await page.evaluate(() => { document.querySelectorAll("audio").forEach(a => { a.preload = "metadata"; a.load(); }); }); await sleep(6000);
  const r = await page.evaluate(() => [...document.querySelectorAll("audio")].map(a => ({ src: a.currentSrc.split("/").slice(-2).join("/"), ready: a.readyState, err: a.error ? a.error.code : null, dur: Math.round(a.duration * 10) / 10 })));
  console.log("audio players", r.length, "loaded (readyState>=1, no error)", r.filter(x => x.ready >= 1 && !x.err).length, "bad", JSON.stringify(r.filter(x => x.ready < 1 || x.err)), JSON.stringify(bad));
} finally { await browser.close(); }
