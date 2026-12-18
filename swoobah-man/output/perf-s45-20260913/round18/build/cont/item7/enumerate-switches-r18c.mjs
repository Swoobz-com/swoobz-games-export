/* Round 18 continuation, item 7: FULL product-side switch enumeration, js/xlplay.js LF HEAD vs r18.
 * Not a name-list grep: every URL-param read site, every non-standard root./window. property, every key
 * of the public root.SwoobahXLPlay object (with its arity = can it take a value), and every storage key
 * is enumerated on BOTH trees, diffed, and ruled row by row. */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const ROOT = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export';
const head = execFileSync('git', ['-c', 'core.autocrlf=false', '-c', 'core.eol=lf', 'show', 'HEAD:swoobah-man/js/xlplay.js'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26 });
const r18 = readFileSync(ROOT + '/swoobah-man/js/xlplay.js', 'utf8');
const md5 = (s) => createHash('md5').update(s).digest('hex');
if (md5(head) !== '18650781923c1e7ad875167239c99625') throw new Error('HEAD LF md5 ' + md5(head));
const STD = new Set(['document', 'location', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestIdleCallback', 'cancelIdleCallback', 'createImageBitmap', 'devicePixelRatio', 'innerWidth', 'innerHeight', 'addEventListener', 'removeEventListener', 'console', 'Image', 'navigator', 'matchMedia', 'getComputedStyle', 'FontFace', 'fonts', 'Promise', 'Math', 'OffscreenCanvas', 'HTMLCanvasElement', 'CanvasRenderingContext2D', 'screen', 'visualViewport', 'Date', 'JSON', 'Float32Array', 'Uint8Array', 'Map', 'Set', 'WeakMap', 'crypto', 'fetch', 'AudioContext', 'webkitAudioContext', 'dispatchEvent', 'CustomEvent', 'Event', 'Symbol', 'Object', 'Array', 'Number', 'String', 'isFinite', 'parseFloat', 'parseInt']);
function enumerate(src) {
  const out = { url: new Map(), rootProps: new Map(), exports: new Map(), storage: new Map() };
  const lines = src.split('\n');
  lines.forEach((l, i) => {
    for (const m of l.matchAll(/\[\?&\]([A-Za-z0-9_-]+)/g)) out.url.set(m[1], (out.url.get(m[1]) || []).concat(i + 1));
    for (const m of l.matchAll(/(?:search|touchQuery|q)\s*\.\s*(?:indexOf|includes|match)\(\s*['"]([^'"]+)['"]/g)) out.url.set('literal:' + m[1], (out.url.get('literal:' + m[1]) || []).concat(i + 1));
    for (const m of l.matchAll(/\b(?:root|window)\.([A-Za-z_$][A-Za-z0-9_$]*)/g)) if (!STD.has(m[1])) out.rootProps.set(m[1], (out.rootProps.get(m[1]) || []).concat(i + 1));
    for (const m of l.matchAll(/(?:localStorage|sessionStorage)\.(?:getItem|setItem)\(\s*['"]([^'"]+)/g)) out.storage.set(m[1], (out.storage.get(m[1]) || []).concat(i + 1));
  });
  const at = src.indexOf('  root.SwoobahXLPlay = {');
  const end = src.indexOf('\n  };', at);
  const block = src.slice(at, end);
  const base = src.slice(0, at).split('\n').length;
  block.split('\n').forEach((l, k) => {
    const m = l.match(/^    ([A-Za-z_$][A-Za-z0-9_$]*)\s*:\s*(function\s*\(([^)]*)\))?/);
    if (m) out.exports.set(m[1], { line: base + k, arity: m[2] ? (m[3].trim() ? m[3].split(',').length : 0) : 'value', params: m[3] || '' });
  });
  return out;
}
const H = enumerate(head), R = enumerate(r18);
const RULE = {
  'export:__s41DispOff': 'ADDED vs HEAD (S45 series, pre-dates r17). Value-taking setter that forces the direct kernel path; nothing in the game calls it; its only consumer is the agreement gate direct arm (tools/s45/_probe-dispagree.mjs) and it is the symbol whose absence makes HEAD an N-A row. NOT ruled by BRIEF-R18 item 7 (which names only shotsync and __s41DispScratch). RETAINED UNCHANGED - removing it deletes the product-path cached-vs-direct gate. FLAGGED OPEN for the verifier/Tim: same class as MINOR 4 (gate-only export).',
  'url:shotsync': 'SHIPPED FEATURE OF RECORD (BRIEF-R18 item 7, Tim ruling d): inside the URL block that is character-identical to HEAD; stays, unchanged.',
  'export:__s41DispScratch': 'REMOVED gate-only export (BRIEF-R18 item 7 / MINOR 4): the reference kernel is injected by the harness via evaluateOnNewDocument (window.__s45Kernel); product grep 0.',
  'export:__s41DispRimScratch': 'REMOVED gate-only export with __s41DispScratch (same ruling); product grep 0.',
};
const rows = []; const red = [];
function diff(kind, hm, rm, fmt) {
  const names = [...new Set([...hm.keys(), ...rm.keys()])].sort();
  for (const n of names) {
    const h = hm.has(n), r = rm.has(n);
    const status = h && r ? 'UNCHANGED-NAME' : r ? 'ADDED' : 'REMOVED';
    let ruling = RULE[kind + ':' + n];
    if (!ruling) {
      if (status === 'UNCHANGED-NAME') ruling = 'PRE-EXISTING on LF HEAD (same name' + (kind === 'export' ? ', arity HEAD ' + hm.get(n).arity + ' / r18 ' + rm.get(n).arity : '') + '): not a round-18 switch.';
      else if (status === 'REMOVED') ruling = 'REMOVED vs HEAD: a deletion cannot add a switch.';
      else { ruling = 'UNRULED ADDITION vs LF HEAD'; red.push(kind + ':' + n); }
    }
    if (kind === 'export' && status === 'UNCHANGED-NAME' && String(hm.get(n).arity) !== String(rm.get(n).arity)) { ruling += ' ARITY CHANGED: ' + hm.get(n).params + ' -> ' + rm.get(n).params; red.push('arity:' + n); }
    rows.push({ kind, name: n, head: h ? fmt(hm.get(n)) : '-', r18: r ? fmt(rm.get(n)) : '-', status, ruling });
  }
}
diff('url', H.url, R.url, (v) => 'lines ' + v.join(','));
diff('rootProp', H.rootProps, R.rootProps, (v) => v.length + ' refs');
diff('export', H.exports, R.exports, (v) => ':' + v.line + ' arity ' + v.arity);
diff('storage', H.storage, R.storage, (v) => 'lines ' + v.join(','));
const closed = ['demandstick', 'dispstrip', 'dispnomask', 'dispready', 'dispforcewant', '__s41DispScratch', '__s41DispRimScratch', 'harness-mutant'];
const closedCounts = Object.fromEntries(closed.map((n) => [n, r18.split(n).length - 1]));
for (const [n, c] of Object.entries(closedCounts)) if (c) red.push('closed:' + n + '=' + c);
const anchor = 'var q = root.location && root.location.search;';
const blk = (s) => s.slice(s.indexOf(anchor) - 300, s.indexOf(anchor) + 1200);
const report = { headMd5: md5(head), r18Md5: md5(r18), counts: { url: [H.url.size, R.url.size], rootProps: [H.rootProps.size, R.rootProps.size], exports: [H.exports.size, R.exports.size], storage: [H.storage.size, R.storage.size] }, urlBlockCharacterIdentical1500: blk(head) === blk(r18), closedCounts, rows, unruled: red, verdict: red.length ? 'RED' : 'GREEN' };
writeFileSync(new URL('./product-switch-enumeration-r18c.json', import.meta.url), JSON.stringify(report, null, 2));
const txt = [`ITEM 7 FULL PRODUCT-SIDE SWITCH ENUMERATION  LF HEAD ${report.headMd5}  vs  r18 ${report.r18Md5}`, `counts [HEAD, r18]: ${JSON.stringify(report.counts)}; URL parse block (1500 chars around the search read) character-identical: ${report.urlBlockCharacterIdentical1500}; closed-name grep on r18: ${JSON.stringify(closedCounts)}`, 'kind | name | HEAD | r18 | status | ruling'];
for (const r of rows) txt.push(`${r.kind} | ${r.name} | ${r.head} | ${r.r18} | ${r.status} | ${r.ruling}`);
txt.push('UNRULED/RED: ' + (red.length ? red.join(', ') : 'none') + '  VERDICT ' + report.verdict);
writeFileSync(new URL('./product-switch-enumeration-r18c.txt', import.meta.url), txt.join('\n') + '\n');
console.log(txt.join('\n'));
