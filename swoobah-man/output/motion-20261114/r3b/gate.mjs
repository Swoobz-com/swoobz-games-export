// node gate.mjs : breathBusy gating (idle page, no frame loop), SPACE blocked while busy, keyboard focus ring
import { launch, open, rect, shot, dir } from './lib.mjs';
import fs from 'node:fs';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await launch(); const p = await open(b, { manual: false });
const st = () => p.evaluate(() => ({ phase: window.SwoobahXLPlay.roundState().phase.kind, go: document.getElementById('go').textContent, dis: document.getElementById('go').disabled, up: document.getElementById('bet-up').disabled }));
const out = {};
out.start = await st();
await p.evaluate(() => { window.__breath = true; window.SwoobahXLPlay.repaint(); });
await sleep(30); out.breathOn = await st();
await p.keyboard.press('Space'); await sleep(60); out.afterSpaceWhileBusy = await st();
await p.evaluate(() => { window.__breath = false; });          // no repaint call: the page must find out itself
await sleep(150); out.breathOff = await st();
const D = dir('focus');
await p.mouse.click(5, 5);
for (let i = 0; i < 6; i++) { await p.keyboard.press('Tab'); const id = await p.evaluate(() => document.activeElement && document.activeElement.id); if (id === 'bet-up') break; }
await sleep(250);
await shot(p, D + 'focus_bet_up.png', await rect(p, '.bet', 6));
out.focused = await p.evaluate(() => [document.activeElement.id, getComputedStyle(document.activeElement).outlineStyle, getComputedStyle(document.activeElement).outlineColor]);
out.errs = p.__errs;
fs.writeFileSync(new URL('gate.json', import.meta.url), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out));
await b.close();
