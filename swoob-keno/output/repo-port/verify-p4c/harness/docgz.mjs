import zlib from "node:zlib";
import { createRequire } from "node:module";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const [port, mode] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--no-sandbox"] });
try {
  const page = await browser.newPage();
  await page.goto("http://127.0.0.1:" + port + "/?mode=" + mode, { waitUntil: "load" });
  await page.waitForSelector("iframe");
  const doc = await page.evaluate(() => document.querySelector("iframe").getAttribute("srcdoc"));
  const b = Buffer.from(doc, "utf8");
  console.log(port, mode, "document raw", b.length, "gz6", zlib.gzipSync(b, { level: 6 }).length, "gz9", zlib.gzipSync(b, { level: 9 }).length);
} finally { await browser.close(); }
