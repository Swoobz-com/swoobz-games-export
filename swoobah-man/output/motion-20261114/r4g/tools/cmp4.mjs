/* compare two d4 runs frame by frame up to the reveal frame (first row where the warden stage differs); thief position is NOT a channel.
 * node cmp4.mjs <tagA> <tagB> [all]   -> one summary line (+ detail of the first difference)  */
import zlib from 'node:zlib';
import fs from 'node:fs';
const D = new URL('../data/d4/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const load = (t) => JSON.parse(zlib.gunzipSync(fs.readFileSync(D + t + '.json.gz')));
const [, , ta, tb, all] = process.argv; const A = load(ta), B = load(tb);
const n = Math.min(A.rows.length, B.rows.length);
let reveal = n; for (let i = 0; i < n; i++) if (A.rows[i].st !== B.rows[i].st) { reveal = i; break; }
const lim = all ? n : reveal;
const chan = { dom: (r) => r.dom, cs: (r) => r.cs, title: (r) => r.ti, cues: (r) => JSON.stringify(r.cu), audio: (r) => [r.ac, r.osc, r.buf, r.on].join(), phase: (r) => r.ph, eat: (r) => r.eat };
const first = {}; for (const c of Object.keys(chan)) for (let i = 0; i < lim; i++) if (chan[c](A.rows[i]) !== chan[c](B.rows[i])) { first[c] = i; break; }
const plays = (X, f0) => X.pl.map((e) => [e[0] - f0 + 1, e[1]]).filter((e) => e[0] < lim);
const pa = JSON.stringify(plays(A, A.f0)), pb = JSON.stringify(plays(B, B.f0));
if (pa !== pb) first.plays = 'differs';
const chunks = (s) => s.split(/(?<=>)(?=<)/);
let detail = '';
const key = Object.keys(first).find((k) => k === 'dom' || k === 'title');
if (first.dom !== undefined) { const i = first.dom, a = chunks(A.uniq[A.rows[i].dom]), b2 = chunks(B.uniq[B.rows[i].dom]); const ds = []; for (let j = 0; j < Math.max(a.length, b2.length) && ds.length < 4; j++) if (a[j] !== b2[j]) ds.push([a[j], b2[j]]); detail = ' DOMDIFF@' + i + ' ' + JSON.stringify(ds).slice(0, 700); }
if (first.title !== undefined) detail += ' TITLE ' + JSON.stringify([A.rows[first.title].ti, B.rows[first.title].ti]);
const sa = plays(A, A.f0).length;
console.log(`${ta} vs ${tb}: reveal ${reveal} compared ${lim} rows (fake ${A.info && A.info.fake}/${B.info && B.info.fake}) playsPre ${sa}/${plays(B, B.f0).length} firstDiff ${JSON.stringify(first)} ${Object.keys(first).length ? 'DIFF' : 'EQUAL'}${detail}`);
