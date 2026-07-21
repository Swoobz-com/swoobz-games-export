import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT = 'frames-g4/';
mkdirSync(OUT, { recursive: true });
const URL = 'http://127.0.0.1:8178';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// fresh profile — no userDataDir given, so puppeteer spins up a brand-new temp profile (no localStorage)
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });

const page = await browser.newPage();
page.on('console', (m) => console.log('  [console]', m.type(), m.text()));
page.on('pageerror', (e) => console.log('  [pageerror]', e.message));
await page.setViewport({ width: 1180, height: 780, deviceScaleFactor: 1.5 });

// ---- (a) fresh load: how-to modal auto-opens once (G4.5) ----
await page.goto(URL, { waitUntil: 'load' });
await sleep(600);
const helpHidden = await page.evaluate(() => document.getElementById('help-modal').hidden);
const seenHelpAfterLoad = await page.evaluate(() => { try { return localStorage.getItem('mr_seen_help'); } catch (e) { return 'ERR'; } });
const activeIsClose = await page.evaluate(() => document.activeElement && document.activeElement.id);
console.log('(a) help-modal hidden=', helpHidden, '| mr_seen_help=', seenHelpAfterLoad, '| focused=', activeIsClose);
await page.screenshot({ path: OUT + 'a-help-autoopen.png' });

await page.click('#help-close');
await sleep(200);

// ---- (b) WTA lobby: OP coachmark (G4.3) + formatted pot/stakes ----
await page.click('#mode-wta');
await sleep(500);
const coachHidden = await page.evaluate(() => document.getElementById('lobby-coachmark').hidden);
const coachText = await page.evaluate(() => document.getElementById('lobby-coachmark').textContent);
const potText = await page.evaluate(() => document.getElementById('lobby-pot').textContent);
const chip0 = await page.evaluate(() => document.querySelector('.stake-chip').textContent);
const seenOp = await page.evaluate(() => { try { return localStorage.getItem('mr_seen_op'); } catch (e) { return 'ERR'; } });
console.log('(b) coachmark hidden=', coachHidden, '| text=', JSON.stringify(coachText), '| pot=', JSON.stringify(potText), '| chip0=', JSON.stringify(chip0), '| mr_seen_op=', seenOp);
await page.screenshot({ path: OUT + 'b-wta-lobby-coachmark.png' });

// reopening the lobby again must NOT re-show the coachmark (one-time)
await page.click('#mode-solo');
await sleep(200);
await page.click('#mode-wta');
await sleep(300);
const coachHiddenAgain = await page.evaluate(() => document.getElementById('lobby-coachmark').hidden);
console.log('(b2) coachmark hidden on 2nd lobby open (should be true)=', coachHiddenAgain);

// ---- (c) play a SOLO round to bust/cash, then read the sidebar descent-log line ----
await page.click('#mode-solo');   // allowed from 'lobby' phase
await sleep(300);
await page.click('#btn-action');  // START RUN
let done = false;
for (let i = 0; i < 500 && !done; i++) {
  await sleep(90);
  const s = await page.evaluate(() => (document.getElementById('turn-status') || {}).textContent || '');
  // the authoritative "round has actually settled" signal is the banner becoming visible — endRound()
  // (and therefore updateDescentLog) has run synchronously by the time showBanner() unhides it. Waiting
  // on status/button TEXT alone is unreliable: 'you banked it' already appears during the winbeat hold,
  // before endRound fires.
  const bannerHidden = await page.evaluate(() => document.getElementById('banner').hidden);
  if (bannerHidden && /YOUR TURN/i.test(s)) {
    const box = await (await page.$('#maze')).boundingBox();
    await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5);
  } else if (!bannerHidden) {
    done = true;
  }
}
await sleep(300);
const bannerKicker = await page.evaluate(() => document.getElementById('banner-kicker').textContent);
const depthLogText = await page.evaluate(() => document.getElementById('depth-log').textContent);
const lsDump = await page.evaluate(() => { try { return { d: localStorage.getItem('mr_deepest'), b: localStorage.getItem('mr_bestx'), s: localStorage.getItem('mr_streak') }; } catch (e) { return 'ERR'; } });
console.log('(c) banner=', JSON.stringify(bannerKicker), '| depth-log text=', JSON.stringify(depthLogText), '| localStorage=', JSON.stringify(lsDump));
await page.screenshot({ path: OUT + 'c-descent-log-full.png' });
const rail = await page.$('#rail'); const rb = await rail.boundingBox();
await page.screenshot({ path: OUT + 'c-descent-log-rail-crop.png', clip: rb });

// ---- (c2) one more round, this time cashing out on purpose once depth >= 1 — exercises mr_deepest /
// mr_bestx (the bust above only ever touched mr_streak) and the 'NEW DEEPEST DESCENT' kicker ----
await page.click('#btn-again');
await sleep(300);
let done2 = false;
for (let round = 0; round < 4 && !done2; round++) {
  for (let i = 0; i < 400 && !done2; i++) {
    await sleep(90);
    const t = await page.evaluate(() => (document.getElementById('btn-action') || {}).textContent || '');
    const s = await page.evaluate(() => (document.getElementById('turn-status') || {}).textContent || '');
    const bannerHidden = await page.evaluate(() => document.getElementById('banner').hidden);
    if (!bannerHidden) { done2 = true; break; }
    if (/^CASH OUT/i.test(t)) { await page.click('#btn-action'); continue; }
    if (bannerHidden && /YOUR TURN/i.test(s)) {
      const box = await (await page.$('#maze')).boundingBox();
      await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5);
    }
  }
  if (!done2) { await page.click('#btn-again'); await sleep(300); }   // busted again — retry
}
const kind2 = await page.evaluate(() => document.getElementById('banner-kicker').textContent);
const recHidden2 = await page.evaluate(() => document.getElementById('banner-record').hidden);
const depthLogText2 = await page.evaluate(() => document.getElementById('depth-log').textContent);
const lsDump2 = await page.evaluate(() => { try { return { d: localStorage.getItem('mr_deepest'), b: localStorage.getItem('mr_bestx'), s: localStorage.getItem('mr_streak') }; } catch (e) { return 'ERR'; } });
console.log('(c2) banner=', JSON.stringify(kind2), '| record-kicker hidden=', recHidden2, '| depth-log=', JSON.stringify(depthLogText2), '| localStorage=', JSON.stringify(lsDump2));
await page.screenshot({ path: OUT + 'c2-win-record-banner.png' });

await page.click('#btn-again').catch(() => {});
await sleep(200);

// ---- (d) reload (mr_seen_help now set → no auto-open) and Tab to the help button ----
await page.reload({ waitUntil: 'load' });
await sleep(500);
let activeId = '';
for (let i = 0; i < 8 && activeId !== 'btn-help'; i++) {
  await page.keyboard.press('Tab');
  await sleep(120);
  activeId = await page.evaluate(() => document.activeElement && document.activeElement.id);
}
const outlineInfo = await page.evaluate(() => {
  const el = document.activeElement;
  const cs = getComputedStyle(el);
  return { id: el.id, outlineWidth: cs.outlineWidth, outlineColor: cs.outlineColor, outlineStyle: cs.outlineStyle };
});
console.log('(d) focused after tabbing=', JSON.stringify(outlineInfo));
await page.screenshot({ path: OUT + 'd-focus-visible.png' });

await browser.close();
console.log('ALL G4 CAPTURES DONE');
