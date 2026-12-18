// Renders the STANDOFF title wordmark (the exact .fr-logo CSS from src/ui/fight.css) on black at
// 1920x1080, as the logo-of-record reference for the trailer. The game has no logo image file: the
// title is CSS gradient text in Anton, so this is the only honest way to get it as a picture.
import puppeteer from 'puppeteer-core';
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const out = process.argv[2] || 'trailer/refs/standoff-wordmark-on-black-1920x1080.png';
const b = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
await p.setContent(`<html><head>
<link href="https://fonts.googleapis.com/css2?family=Anton&display=swap" rel="stylesheet">
<style>
html,body{margin:0;background:#000;width:1920px;height:1080px;overflow:hidden}
.w{position:absolute;inset:0;display:flex;align-items:center;justify-content:center}
.fr-logo{font-family:'Anton',sans-serif;font-weight:900;letter-spacing:0.03em;line-height:0.92;text-transform:uppercase;
  transform:skew(-5deg);background:linear-gradient(180deg,#bff7ff 0%,#29e6ff 42%,#0ea5e9 78%,#0b5f8f 100%);
  -webkit-background-clip:text;background-clip:text;color:transparent;font-size:380px;
  filter:drop-shadow(0 0 8px rgba(7,8,12,.95)) drop-shadow(0 0 8px rgba(7,8,12,.9)) drop-shadow(0 6px 10px rgba(0,0,0,.7))}
</style></head><body><div class="w"><div class="fr-logo">STANDOFF</div></div></body></html>`, { waitUntil: 'networkidle0' });
await p.evaluate(() => document.fonts.ready);
await new Promise((r) => setTimeout(r, 800));
const fontOk = await p.evaluate(() => document.fonts.check("100px 'Anton'"));
await p.screenshot({ path: out });
await b.close();
console.log('wordmark written', out, 'Anton loaded:', fontOk);
