// R17 loop proof (orchestrator) — the entry pane trailer must LOOP (Tim's ask), not hold on the
// title card. Seeks near the end, waits past it, asserts currentTime wrapped and still playing.
// [RERECORD COPY — port-adjusted to 8393 (original hardcoded Tim's live 8178, off-limits for this
// session); original qa/r17-loop-proof.mjs is untouched.]
import puppeteer from 'puppeteer-core';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const URL = 'http://localhost:8393';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const errors = [], reqfails = [];
const b = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await b.newPage();
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('requestfailed', r => { const s = r.url() + ' :: ' + (r.failure() && r.failure().errorText); if (!/intro\.mp4 :: net::ERR_ABORTED/.test(s)) reqfails.push(s); });
await page.setViewport({ width: 1280, height: 900 });
await page.goto(URL, { waitUntil: 'domcontentloaded' });
await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
await page.goto(URL, { waitUntil: 'load' });
for (let i = 0; i < 60; i++) { const gone = await page.evaluate(() => { const d = document.getElementById('shoji-doors'); return !d || d.hidden; }); if (gone) break; await sleep(100); }
await sleep(500);
const pre = await page.evaluate(() => { const v = document.getElementById('entry-cine-video'); return v ? { loop: v.loop, t: v.currentTime, paused: v.paused, dur: v.duration } : null; });
// seek near the end and let it cross the boundary
await page.evaluate(() => { const v = document.getElementById('entry-cine-video'); if (v && v.duration) v.currentTime = v.duration - 0.6; });
await sleep(2500);
const post = await page.evaluate(() => { const v = document.getElementById('entry-cine-video'); return v ? { t: v.currentTime, paused: v.paused, ended: v.ended } : null; });
await page.screenshot({ path: 'qa/frames-r17/09-loop-wrapped.png' });
const looped = pre && post && pre.loop === true && post.ended === false && post.paused === false && post.t < 5;
console.log(JSON.stringify({ pre, post, looped, errors, reqfails }, null, 2));
await b.close();
