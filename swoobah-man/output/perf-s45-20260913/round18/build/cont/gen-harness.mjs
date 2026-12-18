/* Generates ONE harness file per criterion from la-template.mjs (A1, A3, A4, A5, A6). */
import { readFileSync, writeFileSync } from 'node:fs';
const t = readFileSync(new URL('./la-template.mjs', import.meta.url), 'utf8');
const specs = {
  A1: { allowed: ['', 'nocache', 'cA1'], declared: [
    { clause: 'A1 fill-path attribution (stack name)', leaf: 's41DispLateFillOne', path: '' },
    { clause: 'A1 product eviction census', leaf: 'lateEvicted', path: 'window.SwoobahXLPlay.__castS41().dispCache.lateEvicted' }] },
  A3: { allowed: ['', 'cA3'], declared: [
    { clause: 'A3 fill-path attribution', leaf: 's41DispLateFillOne', path: '' },
    { clause: 'A3 reserve-path attribution', leaf: 's41DispLateReserve', path: '' },
    { clause: 'A3 product eviction census', leaf: 'lateEvicted', path: 'window.SwoobahXLPlay.__castS41().dispCache.lateEvicted' }] },
  A4: { allowed: ['', 'cA4', 'budgetup'], declared: [
    { clause: 'A4 record half (sheet walk)', leaf: '__sheets', path: 'window.SwoobahCastS41.__sheets' },
    { clause: 'A4 late half (settled late bitmaps)', leaf: 'dispLate', path: '' }] },
  A5: { allowed: ['', 'cA5'], declared: [
    { clause: 'A5 paint entry (control anchor)', leaf: '  function draw(ctx) {', path: 'window.SwoobahXLPlay.draw' }] },
  A6: { allowed: ['', 'cA6'], declared: [
    { clause: 'A6 paint entry (control anchor)', leaf: '  function draw(ctx) {', path: 'window.SwoobahXLPlay.draw' }] },
};
for (const [c, sp] of Object.entries(specs)) {
  const out = t.replace('__CRITERION__', c).replace('__ALLOWED__', JSON.stringify(sp.allowed)).replace('__DECLARED__', JSON.stringify(sp.declared));
  if (/__CRITERION__|__ALLOWED__|__DECLARED__/.test(out)) throw new Error('placeholder left in ' + c);
  writeFileSync(new URL(`./${c.toLowerCase()}c-r18.mjs`, import.meta.url), out);
  console.log('wrote', c.toLowerCase() + 'c-r18.mjs');
}
