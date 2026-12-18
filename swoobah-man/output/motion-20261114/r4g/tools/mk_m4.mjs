/* writes ../data/xlsfx_m4.js = CA xlsfx.js with the switch/N skip removed from gesture() (mutation: the first gesture on the switch would unlock) */
import fs from 'node:fs';
const S = fs.readFileSync('C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man/js/xlsfx.js', 'utf8');
const A = "if (!e.isTrusted || (e.type === 'keydown' && /^n$/i.test(e.key)) || (t && t.closest && t.closest('#sfxbtn'))) return;";
if (!S.includes(A)) throw new Error('gesture line not found');
fs.writeFileSync('../data/xlsfx_m4.js', S.replace(A, 'if (!e.isTrusted) return;'));
console.log('written');
