import { createRequire } from "node:module";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--no-sandbox"] });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await page.goto("http://127.0.0.1:5481/?mode=practice&demo=1", { waitUntil: "load" });
  await page.waitForFunction(() => { const f = document.querySelector("iframe"); const d = f.contentDocument.documentElement; return d.dataset.roundState === "idle"; }, { timeout: 45000 });
  await sleep(1500);
  const frame = page.frames().find((f) => f !== page.mainFrame());
  await frame.evaluate(() => { window.__in = []; addEventListener("message", (e) => window.__in.push(JSON.stringify(e.data).slice(0, 200))); });
  const send = (msg) => frame.evaluate((m) => parent.postMessage(m, parent.location.origin), msg);
  const results = async () => (await frame.evaluate(() => window.__in.slice())).filter((x) => /round-result/.test(x));
  const base = { type: "keno:round", risk: "classic", picks: "1,2,3", stakeMicro: "1000000" };
  await send({ ...base, id: "11", payoutMicro: "999999999" }); await sleep(900);
  console.log("extra payoutMicro ->", JSON.stringify(await results()));
  await send({ ...base, id: "12", balanceMicro: "999999999999" }); await sleep(900);
  console.log("extra balanceMicro ->", JSON.stringify(await results()));
  await send({ ...base, id: "13", stakeMicro: "0" }); await sleep(600);
  await send({ ...base, id: "14", picks: "1,1,2" }); await sleep(900);
  console.log("zero stake / dup picks ->", JSON.stringify(await results()));
  await send({ ...base, id: "15" }); await sleep(1500);
  const ok = await results();
  console.log("clean request ->", ok.length, ok[0] ? ok[0].slice(0, 170) : "none");
} finally { await browser.close(); }
