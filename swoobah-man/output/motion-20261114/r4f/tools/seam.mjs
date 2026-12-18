/* Does a context made WITHOUT a gesture run under the older harness launch config (alive/lib.mjs: no autoplay flag)?
 * If it runs, the __ctx test seam keeps playing every cue under r4f (live() is true); if not, cues drop after WAKE_MS. */
import pp from 'puppeteer-core';
for (const args of [['--no-sandbox', '--force-device-scale-factor=1'], ['--no-sandbox', '--autoplay-policy=user-gesture-required']]) {
  const b = await pp.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args });
  const p = await b.newPage(); await p.goto('http://127.0.0.1:5491/boardxl.html', { waitUntil: 'domcontentloaded' });
  const s = await p.evaluate(async () => { const c = new AudioContext(); const a = c.state; await new Promise((r) => setTimeout(r, 300)); return [a, c.state]; });
  console.log(args.join(' '), '-> state at once / after 300 ms:', s.join(' / '));
  await b.close();
}
