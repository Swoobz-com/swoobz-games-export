// v4cancel.mjs: strict "no PNG request after an early cancel" + "exactly one fallback otherwise". node v4cancel.mjs <json...>
import fs from 'node:fs';
const rows = []; for (const f of process.argv.slice(2)) rows.push(...JSON.parse(fs.readFileSync(f, 'utf8')));
const CANCEL = ['cancelNull', 'cancelKeep', 'removeAttr', 'removeUpper'], EARLY = ['sync', 'micro', 'flight', 'warmsync', 'warmmicro'];
let n = 0, viol = 0, fbN = 0, fbBad = 0; const v = [];
for (const o of rows) {
  if (!o.spec || o.spec.arm !== 'wrap') continue; const s = o.spec, failing = ['404', 'corrupt', 'zero'].includes(s.tierState);
  if (CANCEL.includes(s.action) && EARLY.includes(s.trigger)) { n++; const dotPng = o.srv.filter((x) => x.startsWith('p:dot')).length; if (dotPng > 0 || o.stats.fallback.length > 0) { viol++; v.push([s.tier, s.tierState, s.trigger, s.action, 'png', dotPng, 'fb', o.stats.fallback.length].join('/')); } }
  if (s.action === 'none' && s.handlers === 'before' && !['dispatch', 'dispatchb', 'warmdispatch', 'poll'].includes(s.trigger)) { fbN++; const want = failing ? 1 : 0; const pngDot = o.srv.filter((x) => x.startsWith('p:dot')).length; if (o.stats.fallback.length !== want || o.warns !== want || pngDot !== want) { fbBad++; v.push('FB ' + [s.tier, s.tierState, s.trigger].join('/') + ' fb ' + o.stats.fallback.length + ' warns ' + o.warns + ' png ' + pngDot); } }
}
console.log('early-cancel scenarios ' + n + ' violating (PNG request or fallback after cancel) ' + viol + ' | plain-action scenarios (fallback count) ' + fbN + ' bad ' + fbBad); for (const x of v.slice(0, 20)) console.log(' ! ' + x);
