const puppeteer = require('puppeteer-core');
(async () => {
  for (const variant of ['flag', 'flag-noviewport']) {
    const args = ['--no-first-run', '--force-device-scale-factor=3'];
    const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: variant === 'flag' ? args : args.concat(['--window-size=390,844']), defaultViewport: variant === 'flag' ? { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true } : null });
    const page = await browser.newPage(); await page.goto('http://127.0.0.1:5460/boardxl.html');
    const cdp = await page.target().createCDPSession(); let got = null;
    cdp.on('Page.screencastFrame', async (f) => { if (!got) { got = f.metadata; require('fs').writeFileSync('sc-' + variant + '.jpg', Buffer.from(f.data, 'base64')); } await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }); });
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 80, maxWidth: 1170, maxHeight: 2532 });
    await new Promise((r) => setTimeout(r, 1500));
    const buf = await page.evaluate(() => [window.innerWidth, window.devicePixelRatio]);
    console.log(variant, JSON.stringify(got), JSON.stringify(buf));
    await browser.close();
  }
})();
