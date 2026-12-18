// Renders the SWOOBAH MAN wordmark (the exact .wordmark CSS + inline Geist Mono @font-face from styles.css)
// on black at 1920x1080 as the logo-of-record reference. The game has no logo image file.
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const here = path.dirname(fileURLToPath(import.meta.url));
const css = 'file:///' + path.resolve(here, '..', 'styles.css').split(path.sep).join('/');
const out = process.argv[2] || path.resolve(here, 'refs/src/swoobah-man-wordmark-on-black-1920x1080.png');
const b = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--allow-file-access-from-files'] });
const p = await b.newPage();
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
await p.setContent(`<html><head><link rel="stylesheet" href="${css}"><style>
html,body{margin:0;background:#000;width:1920px;height:1080px;overflow:hidden}
body::before,body::after{display:none}
.w{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:#000}
.wordmark{font-family:"Geist Mono",ui-monospace,monospace;font-size:170px;letter-spacing:0.18em;font-weight:600;color:#e8ecf1;white-space:nowrap}
.wordmark span{color:#ffe7d6;margin-left:0.35em}
</style></head><body><div class="w"><div class="wordmark">SWOOBAH<span>MAN</span></div></div></body></html>`, { waitUntil: 'networkidle0' });
await p.evaluate(() => document.fonts.ready);
await new Promise(r => setTimeout(r, 800));
const fontOk = await p.evaluate(() => document.fonts.check('100px "Geist Mono"'));
await p.screenshot({ path: out });
await b.close();
console.log('wordmark written', out, 'Geist Mono loaded:', fontOk);
