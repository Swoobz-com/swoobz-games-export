'use strict';
const puppeteer = require('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules/puppeteer-core');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', '--disable-setuid-sandbox', '--force-color-profile=srgb', '--hide-scrollbars', '--mute-audio'] });
  const page = await browser.newPage();
  await page.evaluateOnNewDocument(() => { try { localStorage.clear(); } catch (e) {} });
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
  await page.goto('http://127.0.0.1:8311/', { waitUntil: 'load' });
  await wait(700);
  const rr = await page.evaluate(() => {
    const r = document.querySelectorAll('.legend-row')[2].getBoundingClientRect();
    const pips = document.getElementById('pips');
    return { y: r.y, bottom: r.bottom, innerHeight: window.innerHeight, pipsHTML: pips ? pips.innerHTML.length : -1, mini: document.getElementById('mini-text').textContent };
  });
  console.log('with matching flags', rr);
  await browser.close();
})();
