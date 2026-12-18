// Slop/humanizer QA: extract every user-visible DOM string across the main
// states + the computed font of every text node, then scan for slop tells.
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new' });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
await page.goto(process.env.URL || 'http://localhost:5283', { waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 2000));

const grab = () => page.evaluate(() => {
  const out = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    const t = n.textContent.trim();
    if (!t) continue;
    const el = n.parentElement;
    if (!el || el.closest('style,script')) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    out.push({ t, font: cs.fontFamily.split(',')[0].replace(/"/g, ''), size: cs.fontSize });
  }
  return out;
});

const clickText = async (txt) => {
  const ok = await page.evaluate((txt) => {
    const els = [...document.querySelectorAll('button,summary')];
    const el = els.find(e => e.textContent.trim() === txt) || els.find(e => e.textContent.includes(txt));
    if (el) { el.click(); return true; }
    return false;
  }, txt);
  return ok;
};

const states = {};
states.ready = await grab();
await clickText('?') || await page.evaluate(() => document.querySelector('[aria-label="How it works"]')?.click());
await new Promise(r => setTimeout(r, 500));
states.help = await grab();
await page.keyboard.press('Escape');
await new Promise(r => setTimeout(r, 400));
// vend with cutscene off for speed: toggle if on
await page.evaluate(() => { const b=[...document.querySelectorAll('button')].find(e=>/CUTSCENE/.test(e.textContent)&&/ON/.test(e.textContent)); b?.click(); });
await new Promise(r => setTimeout(r, 300));
await page.evaluate(() => { const b=[...document.querySelectorAll('button')].find(e=>/^VEND/.test(e.textContent.trim())); b?.click(); });
await new Promise(r => setTimeout(r, 4500));
await page.evaluate(() => { const s=document.querySelector('summary'); s?.click(); });
await new Promise(r => setTimeout(r, 600));
states.settled = await grab();

const seen = new Set();
const all = [];
for (const [state, items] of Object.entries(states))
  for (const it of items) { const k = state + '|' + it.t; if (!seen.has(k)) { seen.add(k); all.push({ state, ...it }); } }

// slop scan
const tells = [
  [/—|–/, 'em/en dash'],
  [/[\u2018\u2019\u201C\u201D]/, 'curly quote'],
  [/\b(seamless|unleash|elevate|stunning|vibrant|immersive|journey|epic|delve|crucial|pivotal|showcase|testament|landscape|boasts?)\b/i, 'AI slop word'],
  [/!{1}/, 'exclamation'],
  [/\b(simply|just|very|really|amazing|exciting)\b/i, 'filler/hype'],
];
const flags = [];
for (const it of all)
  for (const [re, label] of tells)
    if (re.test(it.t)) flags.push({ ...it, tell: label });

const fonts = {};
for (const it of all) fonts[it.font] = (fonts[it.font] || 0) + 1;

console.log('=== FONT CENSUS ==='); console.log(JSON.stringify(fonts, null, 1));
console.log('=== FLAGS ===');
if (!flags.length) console.log('NONE');
for (const f of flags) console.log(`[${f.state}] (${f.tell}) [${f.font} ${f.size}] "${f.t}"`);
console.log('=== ALL STRINGS (prose >30 chars) ===');
for (const it of all) if (it.t.length > 30) console.log(`[${it.state}] [${it.font} ${it.size}] ${it.t}`);
console.log('=== NON-GEIST TEXT ===');
for (const it of all) if (!/^(Geist|Geist Mono)$/.test(it.font)) console.log(`[${it.state}] [${it.font} ${it.size}] "${it.t.slice(0,80)}"`);

await browser.close();
