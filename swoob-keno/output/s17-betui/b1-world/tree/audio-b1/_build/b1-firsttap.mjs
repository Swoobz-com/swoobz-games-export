// B1 first-tap sampler: N fresh browsers (cold profile, cache off, iPhone 390x844 + UA), load, wait for network idle + 2 s, ONE touch tap
// on a tile; record the first tap's PRESS / BREAK / LAND statuses and when the context ran and the first files arrived.
// usage: KENO_PORT=5455 node b1-firsttap.mjs <label> <N> <out.json>
import * as H from '../../_s10-game-harness.mjs';
import { writeFile } from 'node:fs/promises';
const [LABEL, N = 5, OUT] = process.argv.slice(2);
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const out = [];
for (let i = 0; i < +N; i++) {
  const { browser, close } = await H.launch('b1-ft');
  try {
    const page = await browser.newPage(); await page.setUserAgent(UA); await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
    await page.evaluateOnNewDocument(() => { window.__poll = []; const f = () => { const A = window.KenoAudio; if (A) { const s = A.state(); const k = s.ctx + '|' + s.data; if (!window.__poll.length || window.__poll[window.__poll.length - 1].k !== k) window.__poll.push({ t: Math.round(performance.now()), k }); } setTimeout(f, 5); }; f(); });
    const cdp = await page.createCDPSession(); await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await page.goto(H.gameUrl(H.SEEDS.lastHit), { waitUntil: 'networkidle0', timeout: 60000 });
    await page.waitForFunction(() => document.documentElement.dataset.roundState === 'idle', { timeout: 30000 });
    await H.sleep(2000);
    await page.tap('#board .cell[data-index="2"]'); await H.sleep(1500);
    const r = await page.evaluate(() => { const L = KenoAudio.log(); const g = L.find(x => x.cue === 'GESTURE'); return { gestureAt: g && Math.round(g.at), cues: L.filter(x => ['PRESS', 'BREAK', 'LAND'].includes(x.cue)).slice(0, 3).map(x => ({ cue: x.cue, status: x.status, firedAfterGestureMs: Math.round(x.at - (g ? g.at : 0)) })), poll: window.__poll }; });
    r.runningAfterGestureMs = (() => { const p = r.poll.find(x => x.k.startsWith('running') && x.t >= r.gestureAt - 1); return p ? p.t - r.gestureAt : null; })();
    out.push(r); console.log(LABEL, i, JSON.stringify(r.cues.map(c => c.cue + ':' + c.status)), 'ctx running +' + r.runningAfterGestureMs + ' ms');
  } finally { await close(); }
}
if (OUT) await writeFile(OUT, JSON.stringify({ label: LABEL, runs: out }, null, 1));
