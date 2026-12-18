// S9 frames for the orchestrator (preview-s8/_frames_v9/): lid at the cap's max opening on the tightest desktop + phone layout
// (annotated clearance), the reduced-motion landing at 0/100/180/300 ms (hit + drawn-not-picked side by side), a phone shot from
// the left-edge origin (first flight frame + mid-flight), the perf overlay with a result block.
// Run from swoob-keno/:  node _s9-frames.mjs
import { createRequire } from 'node:module';
const puppeteer = createRequire(new URL('../package.json', import.meta.url))('puppeteer-core');
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const OUT = 'preview-s8/_frames_v9'; await mkdir(OUT, { recursive: true });
const profile = await mkdtemp(join(tmpdir(), 'swoob-keno-f9-'));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: profile, protocolTimeout: 180000, args: ['--no-sandbox'] });
const URL0 = pathToFileURL(process.cwd() + '/preview-s8/keno-s8-motions.html').href;
const DESK = { width: 1440, height: 900, deviceScaleFactor: 2 }, P360 = { width: 360, height: 780, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, P393 = { width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const open = async (vp, q = '') => { const p = await browser.newPage(); await p.setViewport(vp); await p.goto(URL0 + q, { waitUntil: 'load' }); await sleep(1500); return p; };
const notes = [];
try {
  // 1 · lid at the cap's max opening (the cap's last new frame), annotated with the worst-pose boxes of the binding pair
  for (const [name, vp] of [['desktop40_115', DESK], ['phone360', P360]]) {
    const p = await open(vp);
    const info = await p.evaluate(() => {
      const r = window.S8.lidReport(), s = r.steps.filter(x => x.step === r.step)[0], a = s.at, T = a.tile;
      window.__s8.placeBoat(T); window.S8draw.probeChest(T, false, s.worstFrame);   // picked + hit: raft, numeral and boat off, badge on, like a real hit
      document.getAnimations().forEach(x => x.cancel());                        // rest pose drawn; the dashed lines carry the worst poses
      const ov = document.createElement('div'); ov.style.cssText = 'position:fixed;inset:0;z-index:50;pointer-events:none;font:600 11px/1.2 ui-monospace,monospace';
      const line = (y, x0, x1, col, lab, below) => { const l = document.createElement('div'); l.style.cssText = `position:absolute;left:${x0}px;width:${x1 - x0}px;top:${y}px;border-top:1px dashed ${col}`; ov.appendChild(l);
        const t = document.createElement('div'); t.textContent = lab; t.style.cssText = `position:absolute;left:${x1 + 4}px;top:${below ? y + 1 : y - 13}px;color:${col};background:rgba(0,0,0,.65);padding:0 3px;white-space:nowrap`; ov.appendChild(t); };
      line(a.C[1], a.C[0], a.C[2], '#ff5a4a', 'lid top f' + s.worstFrame + ' at highest bob + rock', true);
      line(a.B[3], a.B[0], a.B[2], '#5ae0ff', a.nb + ' bottom at lowest float', false);
      const tag = document.createElement('div'); tag.textContent = r.layout + ' · cap ' + r.step + (r.failBelowC ? ' (floor, FAILS L1)' : '') + ' · min ' + r.min + ' px (need 6) · A ' + r.steps[0].min + ' / B ' + r.steps[1].min + ' / C ' + r.steps[2].min;
      tag.style.cssText = 'position:absolute;left:8px;bottom:8px;color:#fff;background:rgba(0,0,0,.75);padding:4px 6px'; ov.appendChild(tag);
      document.body.appendChild(ov);
      const rc = window.S8.cells[T].getBoundingClientRect();
      return { T, f: s.worstFrame, min: r.min, step: r.step, clip: (() => { const x = Math.max(0, rc.left - rc.width * 1.3), y = Math.max(0, rc.top - rc.height * 1.9); return { x, y, width: Math.min(innerWidth - x, rc.width * 3.6 + 160), height: Math.min(innerHeight - y, rc.height * 3.1) }; })() };
    });
    await p.screenshot({ path: `${OUT}/lid_${name}_full.png` });
    await p.screenshot({ path: `${OUT}/lid_${name}_zoom.png`, clip: { ...info.clip, scale: 3 } });
    notes.push(`lid_${name}: tile ${info.T} chest at f${info.f} (rest pose drawn; dashed lines = worst poses), cap ${info.step}, min ${info.min} px`);
    await p.close();
  }
  // 2 · reduced-motion landing, r14: a hit tile time series t = -16 (the frame before the landing) / 0 / 40 / 100 / 180 / 300, tile 20 = hit
  // (boat -> chest group crossfade), tile 21 = drawn, not picked (ring); the chest stack is prebuilt as at a commit
  for (const t of [-16, 0, 40, 100, 180, 300]) {
    const p = await open(DESK, '?rm=1');
    const clip = await p.evaluate(t => {
      const c = window.S8.cells[20]; window.__s8.placeBoat(20); window.S8draw.probeChest(20, false); c.classList.remove('hit'); (c._chestEls || []).forEach(e => e.classList.add('off'));
      if (t >= 0) { window.S8draw.probeLanding(20, true, t); window.S8draw.probeLanding(21, false, t); }
      const a = window.S8.cells[20].getBoundingClientRect(), b = window.S8.cells[21].getBoundingClientRect();
      const tag = document.createElement('div'); tag.textContent = 'RUSTIG · t = L ' + (t < 0 ? '- 16 ms (before)' : '+ ' + t + ' ms') + ' · 20 = treffer, 21 = getrokken niet gekozen';
      tag.style.cssText = `position:fixed;z-index:50;left:${a.left}px;top:${a.top - a.height * 1.25}px;color:#fff;background:rgba(0,0,0,.7);font:600 10px ui-monospace,monospace;padding:2px 4px`; document.body.appendChild(tag);
      return { x: a.left - a.width * 0.5, y: a.top - a.height * 1.3, width: (b.right - a.left) + a.width, height: a.height * 2.6 };
    }, t);
    await new Promise(r => setTimeout(r, 300));
    await p.screenshot({ path: `${OUT}/rm_landing_t${t < 0 ? 'm016' : String(t).padStart(3, '0')}.png`, clip: { ...clip, scale: 3 } });
    await p.close();
  }
  notes.push('rm_landing_tm016/000/040/100/180/300: t -16 = before the landing; then probeLanding holds every animation of the two tiles at t (glows + the group crossfade boat -> chest; ring)');
  // 3 · phone shot from the left-edge origin: first flight frame and mid-flight (the shell's own animation held)
  {
    const p = await open(P393);
    await p.evaluate(() => { [3, 12, 19, 26, 35].forEach(n => window.__s8.placeBoat(n));
      new MutationObserver((ms, mo) => ms.forEach(m => m.addedNodes.forEach(n => { if (n.classList && n.classList.contains('shell') && !window.__shell) { window.__shell = n; n.getAnimations()[0].pause(); n.getAnimations()[0].currentTime = 0; } }))).observe(document.getElementById('fx'), { childList: true }); });
    await sleep(700);
    await p.evaluate(() => { window.S8draw.run({ draw: [2, 5, 20, 9, 23, 3, 17, 11, 8, 40] }); });
    await p.waitForFunction(() => !!window.__shell, { timeout: 5000 });
    await p.screenshot({ path: `${OUT}/phone393_shot_first_frame.png` });
    await p.evaluate(() => { window.__shell.getAnimations()[0].currentTime = 160; });
    await p.screenshot({ path: `${OUT}/phone393_shot_mid_flight.png` });
    const o = await p.evaluate(() => window.S8rig.origin());
    notes.push('phone393_shot_*: origin ' + JSON.stringify(o.origin) + ' (first shell held at 0 ms, then at 160 of 320 ms; target tile 2)');
    await p.evaluate(() => window.__shell.getAnimations()[0].play());
    await sleep(6000); await p.close();
  }
  // 4 · perf overlay with a result block (phone 393, steps 1, 3 and 5; EMULATED, headless)
  {
    const p = await open(P393, '?perf=1');
    const tapCell = async n => { const r = await p.evaluate(n => { const b = window.S8.cells[n].getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, n); await p.touchscreen.tap(r.x, r.y); };
    await p.evaluate(() => { document.getElementById('pf-dev').value = 'headless Chrome (emulatie 393x852)'; document.getElementById('pf-save').value = 'ja'; document.getElementById('pf-bat').value = '100'; });
    await p.click('[data-step="0"]'); for (const n of [4, 9, 15, 22, 31]) { await tapCell(n); await sleep(1000); } await p.click('#pf-stop');
    await p.click('[data-step="2"]'); await p.tap('#quick'); await sleep(2000); await p.click('#pf-stop');
    await p.click('[data-step="4"]'); await p.tap('#play'); await sleep(8500); await p.click('#pf-stop');
    await sleep(300);
    await p.screenshot({ path: `${OUT}/perf_overlay_result.png` });
    const txt = await p.evaluate(() => window.S8perf.text(1));
    await writeFile(`${OUT}/perf_overlay_result.txt`, txt);
    notes.push('perf_overlay_result: emulated headless run 1 (steps 1, 3, 5); text block in perf_overlay_result.txt');
    await p.close();
  }
  // 5 · r10 board shots with the fixed numeral scale (after the water-mask relayout), desktop 40 @1.15 and phone 393
  for (const [name, vp] of [['desktop40_115', DESK], ['phone393', P393]]) {
    const p = await open(vp); await sleep(600);
    const t = await p.evaluate(() => ({ tfs: document.getElementById('board').style.getPropertyValue('--tfs'), real: (window.S8.cells[1].getBoundingClientRect().width / 352).toFixed(5) }));
    await p.screenshot({ path: `${OUT}/board_numerals_fixed_${name}.png` });
    notes.push(`board_numerals_fixed_${name}: --tfs ${t.tfs} = tile width / 352 ${t.real} (font ${(176 * parseFloat(t.tfs)).toFixed(2)} px)`);
    await p.close();
  }
} finally { await browser.close(); await rm(profile, { recursive: true, force: true }); }
await writeFile(`${OUT}/NOTES.txt`, notes.join('\n') + '\n');
notes.forEach(n => console.log(n));
