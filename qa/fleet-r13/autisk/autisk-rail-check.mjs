// Confirms whether the rivals rail clips content at 1366x768 (rail-list overflow vs visible height).
import puppeteer from 'puppeteer-core';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await b.newPage();
await page.setViewport({ width: 1366, height: 768, deviceScaleFactor: 1 });
await page.goto('http://localhost:8303', { waitUntil: 'load' });
await sleep(2700);
await page.keyboard.press('Escape');
await sleep(700);
const startBtn = await page.$('#btn-action');
await startBtn.click();
await sleep(1800);
const info = await page.evaluate(() => {
  const list = document.querySelector('.rail-list');
  const rail = document.querySelector('.rail');
  const items = list ? Array.from(list.children).map(li => ({ text: li.textContent.trim(), top: li.getBoundingClientRect().top, bottom: li.getBoundingClientRect().bottom })) : [];
  return {
    itemCount: items.length,
    items,
    listClientHeight: list && list.clientHeight,
    listScrollHeight: list && list.scrollHeight,
    listIsScrollable: list && (list.scrollHeight > list.clientHeight),
    railClientHeight: rail && rail.clientHeight,
    railScrollHeight: rail && rail.scrollHeight,
    railOverflowClips: rail && (rail.scrollHeight > rail.clientHeight),
    viewportHeight: window.innerHeight,
  };
});
console.log(JSON.stringify(info, null, 2));
await b.close();
