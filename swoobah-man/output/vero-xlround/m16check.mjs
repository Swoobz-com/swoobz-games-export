import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
new Function(readFileSync('js/xlmath.js','utf8')).call(globalThis);
const X = globalThis.SwoobahXL;
const load = (src) => { const r = { SwoobahXL: X }; new Function('window', src)(r); return r.SwoobahXLRound; };
const SHA = (b) => createHash('sha256').update(Buffer.from(b)).digest();
for (const [name, path] of [['CLEAN','js/xlround.js'],['M16','output/vero-xlround/mut-M16.js']]) {
  const src = readFileSync(path,'utf8');
  const m = load(src); m.__installSyncDigest(SHA);
  const seed = new Uint8Array(32); seed[0]=7;
  const st = m.makeState(); st.fakeBusts=false;
  m.commitSyncWithSeed(st, seed, new Uint8Array(8));
  // what SHOULD draw i be?
  const want = (i) => { const d = SHA(m.prfInput(seed, m.TAG_DOT, i)); return (((d[0]<<24)|(d[1]<<16)|(d[2]<<8)|d[3])>>>0); };
  // drive 400 dots, recording the rung path
  const path2=[]; let g=0;
  while (st.phase.kind!=='settled' && g++<400) { const v=m.eatDot(st); if(v==='ignored'||v==='stall') break; path2.push(v+st.rung); }
  console.log(name, 'dots', st.dotsEaten, 'cursor', m.tapeCursor(st, m.TAG_DOT), 'hash', createHash('sha256').update(path2.join()).digest('hex').slice(0,16));
  // and directly: is stored draw 300 the real SHA draw 300?
  const st2 = m.makeState(); st2.fakeBusts=false; m.commitSyncWithSeed(st2, seed, new Uint8Array(8));
  for (let k=0;k<299;k++) { const v=m.eatDot(st2); if(v==='ignored'||v==='bust'||v==='cap') break; }
  console.log('   at cursor', m.tapeCursor(st2, m.TAG_DOT), 'phase', st2.phase.kind);
}
