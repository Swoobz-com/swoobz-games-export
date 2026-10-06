// Builds the LISTENING PAGE: audio-src/pilot/listen/index.html + listen/files/ (chosen opus files with AAC m4a fallbacks). Plain
// HTML/CSS/JS, no external assets, relative paths only, dark theme, phone friendly. Since the pilot GO (2026-10-06) it covers the
// WHOLE roster: 12 fighters, the 21 globals, the 5 announcer lines, all 13 music cues (+ the minimax docks comparison), 11 ambience loops.
//
//   node scripts/audio/listen.mjs [--out <dir>] [--max-mb 14]
//
// Per slot: the best OBJECTIVE candidate first plus up to 2 alternatives (same ranking as selection.json: lib/rank.mjs). A slot with
// NO passing candidate shows its single best REJECT, marked FAIL with the reason. If the page would pass the size budget it sheds,
// in order: m4a on alternatives, loop alternatives, SFX alternatives down to 1, m4a on SFX, m4a on loops.
import fs from 'node:fs';
import path from 'node:path';
import { AUDIO_SRC, PLAN, ROOT, ensureDir } from './lib/common.mjs';
import { readLedgerText } from './lib/ledger.mjs';
import { candidatesBySlot, rank } from './lib/rank.mjs';
import { ALLOCATION_CENTS, CAP_CENTS, parseLedger } from '../../src/audio/tooling/genBudget.ts';

const argv = process.argv.slice(2);
const outDir = argv.includes('--out') ? path.resolve(argv[argv.indexOf('--out') + 1]) : path.join(AUDIO_SRC, 'pilot', 'listen');
const MAX_MB = argv.includes('--max-mb') ? Number(argv[argv.indexOf('--max-mb') + 1]) : 14;
const MAX_BYTES = MAX_MB * 1024 * 1024;
const BUDGET = MAX_BYTES - 0.5 * 1024 * 1024; // room for the page itself

const plan = JSON.parse(fs.readFileSync(PLAN, 'utf8'));
const text = readLedgerText();
const parsed = parseLedger(text);
if (!parsed.ok) throw new Error(`ledger unreadable: ${parsed.reason}`);
const st = parsed.state;
const bySlot = candidatesBySlot(st.records);
const kit = (n) => JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'audio', 'prompts', `${n}.json`), 'utf8'));

const FIGHTERS = [
  ['sora-yari', 'SORA YARI', 'node 1, Kurohama docks: ringing iron on the yari'],
  ['oni-tetsubo', 'ONI TETSUBO', 'the crushing iron club (2 specials)'],
  ['thorn-warden', 'THORN WARDEN', 'node 3: living wood and roots (no specials)'],
  ['hollow-pale', 'HOLLOW PALE', 'node 4: floats on smoke, so no footsteps anywhere (3 specials)'],
  ['satoshi-odachi', 'SATOSHI ODACHI', 'node 5: an iai flash-cut and an odachi quake'],
  ['eclipse-ofuda', 'ECLIPSE OFUDA', 'node 6: talisman paper and a precise katana (2 specials)'],
  ['ir37-pink-tessen', 'IR-37 PINK TESSEN', 'node 7: war-fan snaps and petals, bright and airy (3 specials)'],
  ['ir56-lion-serpent', 'IR-56 LION-SERPENT', 'node 8: roar burst, tail strike, cleaver flash'],
  ['lady-kurotachi', 'LADY KUROTACHI', 'node 9: low, dense, metal crimson (differs from Pink Tessen) (2 specials)'],
  ['ir48-hex-paper-lord', 'IR-48 HEX PAPER LORD', 'node 10, the final boss: talisman paper, war-fan snap, burning paper, ritual resonance'],
  ['gargoyle-spear', 'GARGOYLE SPEAR', 'free roster: stone and wing movement (3 specials)'],
  ['lich-scythe', 'LICH SCYTHE', 'free roster: soulfire and stone break on the ground specials (3 specials)'],
];
const kits = { globals: kit('globals'), music: kit('music'), voice: kit('voice') };
for (const [f] of FIGHTERS) kits[f] = kit(f);

function titleFor(s) {
  const [head, ...rest] = s.slotId.split('/');
  if (s.category === 'fighter') {
    const k = kits[s.fighterId];
    const e = rest.length === 1 ? k.slots[rest[0]] : k.specials[rest.join('/')];
    const label = e?.specialLabel ? `${e.specialLabel}: ${rest[1]}` : rest[0];
    return { title: label, sub: e?.action ?? '', need: s.variants };
  }
  if (s.category === 'global') return { title: rest[0], sub: kits.globals.slots[rest[0]]?.action ?? '', need: s.variants };
  if (head === 'voice') return { title: rest[0].toUpperCase(), sub: kits.voice.lines[rest[0]]?.text ?? '', need: 1 };
  if (head === 'music') return { title: rest[0] === 'menu' ? 'menu / STANDOFF motif' : rest[0].replace('arena-', ''), sub: kits.music.cues[rest[0]]?.mood ?? '', need: 1 };
  return { title: rest[0].replace('arena-', ''), sub: kits.music.ambience[rest[0]]?.scene ?? '', need: 1 };
}

const ARENA_ORDER = ['docks', 'torii', 'bamboo', 'snowfang', 'kawa', 'shrine', 'pagoda', 'gorge', 'moat', 'sanctum'];
const orderIn = (list, key) => (s) => {
  const i = list.indexOf(key(s));
  return i < 0 ? 99 : i;
};
const musicOrder = ['menu', 'select', 'map', ...ARENA_ORDER.map((a) => `arena-${a}`)];
const ambOrder = ['map', ...ARENA_ORDER.map((a) => `arena-${a}`)];
const slotIdx = (s) => plan.slots.indexOf(s);
const groups = [];
for (const [fid, name, blurb] of FIGHTERS) groups.push({ id: fid, title: name, blurb, slots: plan.slots.filter((s) => s.fighterId === fid).sort((a, b) => slotIdx(a) - slotIdx(b)) });
groups.push({ id: 'globals', title: 'The 21 globals', blurb: 'UI, banners, stingers, KO / clash / shield layers. Victory, payout, banners and flawless are ONE fixed sound each (RG-C5).', slots: plan.slots.filter((s) => s.category === 'global') });
groups.push({ id: 'voice', title: 'Announcer (5 lines)', blurb: 'One low, firm voice (Brian). Zero-parameter lines, no numbers. FLAWLESS was regenerated without the [slow] tag.', slots: plan.slots.filter((s) => s.category === 'announcer') });
groups.push({ id: 'music', title: 'Music (13 cues)', blurb: 'One falling four-note motif (D C A G) opens every arrangement. Sanctum is the final-boss arrangement: heavier by instrumentation, same tempo band, same loudness. The docks card also carries the minimax comparison.', slots: plan.slots.filter((s) => s.category === 'music').sort((a, b) => orderIn(musicOrder, (x) => x.slot)(a) - orderIn(musicOrder, (x) => x.slot)(b)) });
groups.push({ id: 'ambience', title: 'Ambience (11 loops)', blurb: 'The map plus the ten arenas. 2 s crossfaded loop seam.', slots: plan.slots.filter((s) => s.category === 'ambience').sort((a, b) => orderIn(ambOrder, (x) => x.slot)(a) - orderIn(ambOrder, (x) => x.slot)(b)) });

function build(opts) {
  const used = [];
  const out = [];
  for (const g of groups) {
    const gOut = { id: g.id, title: g.title, blurb: g.blurb, slots: [] };
    for (const s of g.slots) {
      const all = bySlot.get(s.slotId) ?? [];
      if (!all.length) continue;
      const normal = all.filter((x) => !x.minimax);
      const isLoop = s.kind === 'music' || s.kind === 'ambience';
      let chosen = rank(normal, 1 + (isLoop ? opts.loopAlt : opts.altCount));
      const t = titleFor(s);
      const entry = { slotId: s.slotId, title: t.title, sub: t.sub, need: t.need, total: normal.length, passing: normal.filter((x) => x.pass).length, cls: s.cls, kind: s.kind, cands: [] };
      if (s.slotId === 'music/arena-docks') chosen = [...chosen.slice(0, 2), ...all.filter((x) => x.minimax).slice(0, 1)];
      chosen.forEach((c, i) => {
        const base = `${s.slotId.replace(/[^A-Za-z0-9]+/g, '_')}_c${c.cand}r${c.round}${c.minimax ? 'mm' : ''}`;
        const wantM4a = isLoop ? opts.loopM4a : i === 0 ? opts.bestM4a : opts.altM4a;
        const files = {};
        for (const [ext, key, want] of [['opus', 'opus', true], ['m4a', 'm4a', wantM4a]]) {
          if (!want) continue;
          const src = path.join(ROOT, c.files[key]);
          const name = `${base}.${ext}`;
          files[ext] = `files/${name}`;
          used.push({ src, name, bytes: fs.statSync(src).size });
        }
        entry.cands.push({ ...c, label: c.minimax ? 'minimax comparison' : i === 0 ? 'best objective' : `alternative ${i}`, files, score: undefined, rawSha256: undefined, outSha256: undefined, outBytes: undefined, requestId: undefined });
      });
      gOut.slots.push(entry);
    }
    out.push(gOut);
  }
  return { out, used, bytes: used.reduce((a, f) => a + f.bytes, 0) };
}
const steps = [
  { altCount: 2, loopAlt: 1, altM4a: true, bestM4a: true, loopM4a: true },
  { altCount: 2, loopAlt: 1, altM4a: false, bestM4a: true, loopM4a: true },
  { altCount: 2, loopAlt: 0, altM4a: false, bestM4a: true, loopM4a: true },
  { altCount: 1, loopAlt: 0, altM4a: false, bestM4a: true, loopM4a: true },
  { altCount: 1, loopAlt: 0, altM4a: false, bestM4a: false, loopM4a: true },
  { altCount: 1, loopAlt: 0, altM4a: false, bestM4a: false, loopM4a: false },
];
let si = 0;
let opts = steps[si];
let built = build(opts);
while (built.bytes > BUDGET && si < steps.length - 1) {
  opts = steps[++si];
  built = build(opts);
}
if (built.bytes > MAX_BYTES) throw new Error(`listening page would be ${(built.bytes / 1048576).toFixed(1)} MB, over the ${MAX_MB} MB limit`);

fs.rmSync(outDir, { recursive: true, force: true });
ensureDir(path.join(outDir, 'files'));
const seen = new Set();
for (const f of built.used) {
  if (seen.has(f.name)) continue;
  seen.add(f.name);
  fs.copyFileSync(f.src, path.join(outDir, 'files', f.name));
}

const money = (m) => `$${(Number(m) / 1e6).toFixed(2)}`;
const allSlots = groups.flatMap((g) => g.slots);
const meta = {
  spentUsd: money(st.totalMicro),
  capUsd: `$${CAP_CENTS / 100}`,
  byCat: Object.fromEntries(Object.entries(st.byCategoryMicro).map(([k, v]) => [k, { usd: money(v), allocUsd: `$${(ALLOCATION_CENTS[k] + st.deltaCents[k]) / 100}` }])),
  generated: st.records.filter((r) => r.kind === 'candidate').length,
  passing: [...bySlot.values()].flat().filter((x) => x.pass).length,
  slotsShort: allSlots.filter((s) => (bySlot.get(s.slotId) ?? []).filter((x) => !x.minimax && x.pass).length < (s.kind === 'voice' ? 1 : s.variants)).length,
  slots: allSlots.length,
  files: seen.size,
  bytes: built.bytes,
  opts,
};
const safe = JSON.stringify({ meta, groups: built.out }).replace(/</g, '\\u003c');

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>STANDOFF listening page</title>
<style>
:root{--bg:#0e1013;--panel:#171a1f;--line:#2a2f37;--text:#e8eaed;--dim:#9aa3ad;--accent:#e0b44c;--ok:#5cc08a;--bad:#e5645a;--warn:#e0a24c;--btn:#2a3038;--btnh:#38404a}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--text);font:15px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
header{padding:16px 16px 8px;max-width:980px;margin:0 auto}
h1{font-size:20px;margin:0 0 6px;letter-spacing:.02em}
h2{font-size:17px;margin:28px 0 4px;color:var(--accent);scroll-margin-top:56px}
h3{font-size:15px;margin:0}
p{margin:6px 0}
.dim{color:var(--dim)}
.box{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:12px 14px;margin:10px 0}
.box b{color:var(--accent)}
.box p{margin:5px 0}
summary{cursor:pointer;font-size:13px;margin-top:4px}
nav{position:sticky;top:0;z-index:5;background:rgba(14,16,19,.94);backdrop-filter:blur(6px);border-bottom:1px solid var(--line);padding:8px 12px;display:flex;gap:8px;overflow-x:auto;white-space:nowrap}
nav a{color:var(--text);text-decoration:none;background:var(--btn);border-radius:16px;padding:6px 12px;font-size:13px}
main{max-width:980px;margin:0 auto;padding:0 16px 80px}
.slot{background:var(--panel);border:1px solid var(--line);border-radius:10px;margin:10px 0;padding:10px 12px}
.slot .sub{color:var(--dim);font-size:13px;margin-top:2px}
.slot .count{float:right;font-size:12px;color:var(--dim)}
.slot .count.short{color:var(--warn)}
.cand{display:flex;gap:12px;align-items:center;border-top:1px solid var(--line);padding:9px 0;margin-top:9px}
.cand:first-of-type{border-top:0;margin-top:6px}
.play{flex:0 0 auto;width:48px;height:48px;border-radius:50%;border:0;background:var(--btn);color:var(--text);font-size:18px;cursor:pointer;touch-action:manipulation}
.play:hover{background:var(--btnh)}
.play[aria-pressed=true]{background:var(--accent);color:#161616}
.info{min-width:0;flex:1}
.lbl{font-weight:600}
.lbl.best{color:var(--ok)}
.lbl.fail{color:var(--bad)}
.met{font-size:13px;color:var(--dim);font-variant-numeric:tabular-nums}
.tag{display:inline-block;font-size:11px;border-radius:4px;padding:1px 6px;margin:3px 4px 0 0;background:#2f2a1b;color:var(--warn)}
.tag.loop{background:#1d2b36;color:#7fb8e0}
.reason{font-size:12px;color:var(--bad);margin-top:3px;word-break:break-word}
footer{max-width:980px;margin:0 auto;padding:0 16px 40px;color:var(--dim);font-size:13px}
</style>
</head>
<body>
<header>
<h1>STANDOFF: listening page</h1>
<div class="box" id="intro"></div>
</header>
<nav id="nav"></nav>
<main id="main"></main>
<footer id="foot"></footer>
<script id="data" type="application/json">${safe}</script>
<script>
(function(){
var D=JSON.parse(document.getElementById('data').textContent);
var M=D.meta;
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
document.getElementById('intro').innerHTML=
 '<p><b>What this is.</b> The generated sound pass for the whole roster after the pilot GO: 12 fighters (every state plus their special takes), 21 globals, 5 announcer lines, 13 music cues, 11 ambience loops. Per slot: best measured candidate first, then up to 2 alternatives. The ear checks are yours: no speech or music in the SFX, does the material read, does the sanctum feel like the final boss, does the announcer work, the docks A/B.</p>'+
 '<p><b>Spend.</b> '+esc(M.spentUsd)+' of the '+esc(M.capUsd)+' cap. '+M.passing+' of '+M.generated+' candidates pass the measured checks; '+M.slotsShort+' of '+M.slots+' slots still have fewer passing takes than variants needed.</p>'+
 '<details><summary class="dim">How to read the numbers</summary><p class="dim">LUFS-M is the loudest 400 ms, LUFS-I the whole file. A class loudness target is a <i>maximum</i>: a peaky sound is limited by at most 6 dB, then stops short and is tagged <span class="tag">crest-limited</span> with how far under it landed; the mix can lift it later. Loops use the browser loop flag here, so a tiny gap at the seam can be the player; the game loops sample-accurately. Opus plays first, AAC is the fallback where it was kept.</p></details>';
var nav=document.getElementById('nav'),main=document.getElementById('main');
var cur=null,curBtn=null;
var audio=new Audio();audio.preload='none';
var canOpus=!!audio.canPlayType&&(/probably|maybe/.test(audio.canPlayType('audio/ogg; codecs=opus')||'')||/probably|maybe/.test(audio.canPlayType('audio/webm; codecs=opus')||''));
function stop(){try{audio.pause()}catch(e){};audio.loop=false;if(curBtn){curBtn.setAttribute('aria-pressed','false');curBtn.textContent='\\u25B6'}cur=null;curBtn=null}
audio.addEventListener('ended',function(){if(!audio.loop)stop()});
function play(c,btn){
 if(cur===c){stop();return}
 stop();
 var order=canOpus?['opus','m4a']:['m4a','opus'];var urls=order.map(function(k){return c.files[k]}).filter(Boolean);
 var i=0;
 function tryNext(){if(i>=urls.length){stop();btn.textContent='!';return}audio.src=urls[i++];audio.loop=!!c.loop;var p=audio.play();if(p&&p.catch)p.catch(tryNext)}
 audio.onerror=tryNext;
 cur=c;curBtn=btn;btn.setAttribute('aria-pressed','true');btn.textContent='\\u25A0';tryNext();
}
function fmtMetric(c){
 var a=[];
 if(c.lufs!=null)a.push((c.metricKind==='M'?'LUFS-M ':'LUFS-I ')+c.lufs+' (target '+(c.metricKind==='M'?'max ':'')+c.target+')');
 if(c.tp!=null)a.push(c.tp+' dBTP');
 a.push(c.loop?(c.durMs/1000).toFixed(1)+' s loop':c.durMs+' ms');
 if(c.bpm)a.push(c.bpm+' BPM'+(c.bars?', '+c.bars+' bars':''));
 if(c.syncMs!=null&&!c.loop)a.push('sync '+c.syncMs+' ms ('+c.syncKind+')');
 return a.join(' \\u00B7 ');
}
D.groups.forEach(function(g){
 var a=document.createElement('a');a.href='#'+g.id;a.textContent=g.title.replace(/ \\(.*\\)/,'');nav.appendChild(a);
 var h=document.createElement('h2');h.id=g.id;h.textContent=g.title;main.appendChild(h);
 var p=document.createElement('p');p.className='dim';p.textContent=g.blurb;main.appendChild(p);
 g.slots.forEach(function(s){
  var el=document.createElement('div');el.className='slot';
  var short=s.passing<s.need;
  el.innerHTML='<span class="count'+(short?' short':'')+'">'+s.passing+' of '+s.total+' pass'+(short?' (need '+s.need+')':'')+'</span><h3>'+esc(s.title)+'</h3><div class="sub">'+esc(s.sub)+'</div>';
  s.cands.forEach(function(c){
   var row=document.createElement('div');row.className='cand';
   var b=document.createElement('button');b.className='play';b.type='button';b.setAttribute('aria-pressed','false');b.setAttribute('aria-label','play '+s.title+' '+c.label);b.textContent='\\u25B6';
   b.addEventListener('click',function(){play(c,b)});
   var info=document.createElement('div');info.className='info';
   var lbl=document.createElement('div');lbl.className='lbl'+(c.pass?(c.label==='best objective'?' best':''):' fail');
   lbl.textContent=(c.pass?c.label:'FAIL \\u00B7 '+c.label)+' \\u00B7 c'+c.cand+(c.round?' r'+c.round:'');
   var met=document.createElement('div');met.className='met';met.textContent=fmtMetric(c);
   info.appendChild(lbl);info.appendChild(met);
   if(c.loop){var t=document.createElement('span');t.className='tag loop';t.textContent='plays looped';info.appendChild(t)}
   c.tags.forEach(function(x){var t=document.createElement('span');t.className='tag';t.textContent=x;info.appendChild(t)});
   if(!c.pass){var r=document.createElement('div');r.className='reason';r.textContent=c.reason;info.appendChild(r)}
   row.appendChild(b);row.appendChild(info);el.appendChild(row);
  });
  main.appendChild(el);
 });
});
document.getElementById('foot').innerHTML='<p>'+M.files+' audio files, '+(M.bytes/1048576).toFixed(1)+' MB. Generated by scripts/audio/listen.mjs from the ledger.</p>';
})();
</script>
</body>
</html>
`;
fs.writeFileSync(path.join(outDir, 'index.html'), html);
const total = [...seen].reduce((a, n) => a + fs.statSync(path.join(outDir, 'files', n)).size, 0) + fs.statSync(path.join(outDir, 'index.html')).size;
console.log(`wrote ${path.relative(ROOT, path.join(outDir, 'index.html'))}: ${seen.size} audio files + index.html, ${(total / 1048576).toFixed(2)} MB total (options ${JSON.stringify(opts)})`);
console.log(`slots ${meta.slots}, short of variants: ${meta.slotsShort}; candidates generated ${meta.generated}, passing ${meta.passing}`);
if (total > MAX_BYTES) {
  console.error(`OVER ${MAX_MB} MB`);
  process.exit(1);
}
