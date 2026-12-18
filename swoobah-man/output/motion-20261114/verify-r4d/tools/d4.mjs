/* D4 run: one live round, fake or real warden, one input action at f0+8, per-frame DOM/title/cue/sound rows.
 * node d4.mjs <nat|forced> <env0|1> <vp> <flag> <action> <tag> [mut]
 *   nat:    seeds F1=19 (fake) F2=15 (fake) R=1 (real) over a REAL click on PLAY; f0 = first frame with a warden stage
 *   forced: seed 19, same bot, __forceBuster(fake|real, 137, script A|B) once 12 dots are eaten (identical state, only the flag differs)
 *   flags: nat F1 F2 R | forced FA RA FB RB    actions: none up down play space help sfx    mut: title|attr|class (must-fail control)
 * Real mouse/keyboard input, virtual clock, CSS animations frozen. -> ../data/d4/<tag>.json.gz */
import zlib from 'node:zlib';
import fs from 'node:fs';
import { launch, open, realClick, DATA } from './lib4d.mjs';
const [, , mode, envS, vp, flag, act, tag, mut] = process.argv; const env = envS === '1';
const SEED = { F1: 19, F2: 15, R: 1, FA: 19, RA: 19, FB: 19, RB: 19 }[flag];
const b = await launch(); const p = await open(b, { virtual: true, freeze: true, env, vp });
await p.evaluate((s) => __seed(s), SEED);
await realClick(p, '#go');
const row = () => p.evaluate(() => __st());
const rows = []; let f0 = -1, info = null, actRes = null, fired = false;
const phone = vp.startsWith('p');
async function action() {
  const sel = { up: '#bet-up', down: '#bet-down', play: '#go', sfx: '#sfxbtn', help: '#helpbtn' }[act];
  if (act === 'space') { await p.keyboard.press('Space'); return 'space'; }
  if (act === 'help' && !phone) { await p.evaluate(() => document.getElementById('helpbtn').click()); return 'help: JS click (the ? button is display:none on desktop)'; }
  const h = await p.$(sel); const bb = await h.boundingBox(); const cx = bb.x + bb.width / 2, cy = bb.y + bb.height / 2;
  const hit = await p.evaluate((x, y) => { const t = document.elementFromPoint(x, y); return t ? t.tagName + '#' + t.id : 'null'; }, cx, cy);
  await p.mouse.click(cx, cy); return 'click ' + sel + ' hit ' + hit;
}
for (let i = 0; i < 4000; i++) {
  const r = await row();
  if (mode === 'forced' && !fired && r.eat >= 12 && !r.st) {
    fired = true; await p.evaluate((fake, sc) => SwoobahXLPlay.__forceBuster(fake, 137, sc), flag[0] === 'F', flag[1]);
    info = await p.evaluate(() => { const h = SwoobahXLPlay.__play().hunter; return { fake: h.__sealedFake, sc: h.script, dot: h.dot, ap: h.approachMs, eat: SwoobahXLPlay.__play().eatCalls }; });
    continue;   // the forced warden exists from the next row; f0 is that row
  }
  if (f0 < 0 && r.st) { f0 = r.f; info = info || await p.evaluate(() => { const h = SwoobahXLPlay.__play().hunter; return { fake: h.__sealedFake, sc: h.script, dot: h.dot, ap: h.approachMs }; }); }
  if (f0 >= 0) {
    const k = r.f - f0; rows.push(r);
    if (k === 8 && act !== 'none') actRes = await action();
    if (k === 12 && mut) await p.evaluate((m) => { if (m === 'title') document.title += '!'; if (m === 'attr') document.getElementById('bet-up').setAttribute('data-x', '1'); if (m === 'class') document.getElementById('go').classList.add('zz'); }, mut);
    if (k >= 150) break;
  }
  if (r.ph === 'settled' && f0 < 0 && i > 3000) break;
}
const uniq = await p.evaluate((hs) => { const o = {}; for (const h of hs) o[h] = __uniq[h]; return o; }, [...new Set(rows.flatMap((r) => [r.dom, r.cs]))]);
const pl = await p.evaluate(() => __pl);
const errs = p.__msgs.filter((m) => !/favicon/.test(m[2])).concat(p.__errs);
fs.mkdirSync(DATA + 'd4', { recursive: true });
fs.writeFileSync(DATA + 'd4/' + tag + '.json.gz', zlib.gzipSync(JSON.stringify({ mode, env, vp, flag, act, mut: mut || null, f0, info, actRes, rows, uniq, pl, errs })));
console.log(tag, 'f0', f0, JSON.stringify(info), 'rows', rows.length, 'uniqDom', new Set(rows.map((r) => r.dom)).size, 'act', actRes, 'errs', errs.length);
await b.close();
