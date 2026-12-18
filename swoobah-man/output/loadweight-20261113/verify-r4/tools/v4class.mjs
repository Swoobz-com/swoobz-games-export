// v4class.mjs: classify every wrap-vs-plain divergence. node v4class.mjs [--list=OTHER] <json...>
import fs from 'node:fs'; import { verdict } from './v4cmp.mjs';
const lst = (process.argv.find((x) => x.startsWith('--list=')) || '').slice(7); const files = process.argv.slice(2).filter((x) => !x.startsWith('--'));
const rows = []; for (const f of files) rows.push(...JSON.parse(fs.readFileSync(f, 'utf8')));
const key = (s) => [s.tier, s.trigger, s.action, s.handlers].join('|'); const plain = new Map();
for (const o of rows) if (o.spec && o.spec.arm === 'plain') plain.set(key(o.spec), o);
const BYP = ['removeProto', 'removeNS', 'removeNode'], EV = ['dispatch', 'dispatchb', 'warmdispatch', 'poll'];
const tally = {}; let n = 0, clean = 0; const listed = [];
const typ = (c) => c.map((x) => x.split('@')[0]).join(',');
for (const o of rows) {
  if (!o.spec || o.spec.arm !== 'wrap') continue; n++; const p = plain.get(key(o.spec)), d = verdict(o, p); if (!d.length) { clean++; continue; }
  const s = o.spec, fail = ['404', 'corrupt', 'zero'].includes(s.tierState), tg = s.tier + (fail ? ' fail' : ' good'); let cls = 'OTHER';
  const only = (re) => d.every((x) => re.test(x));
  if (BYP.includes(s.action)) cls = 'BYPASS';
  else if (s.action === 'protoDescr' && only(/^probes/)) cls = 'PROTODESCR(held own removeAttribute, by design)';
  else if (s.action === 'tripleSplit' && s.tierState === 'slow' && only(/^calls/)) cls = 'SLOW-ARTIFACT(plain PNG not delayed)';
  else if (fail && EV.includes(s.trigger) && only(/^calls/)) cls = 'FAIL+EVENT-TRIGGER(first event is the tier error, plain has load)';
  else if (!fail && s.tier !== 'ship' && EV.includes(s.trigger) && only(/^calls/) && typ(o.calls) === typ(p.calls) && o.fin.src.replace(/^blob:/, 'p:') === p.fin.src) cls = 'SD-SRC-AT-CALL(same calls/final, src attr at call time)';
  const k = tg + ' ' + cls; tally[k] = (tally[k] || 0) + 1; if (cls.startsWith(lst) && lst) listed.push(' - ' + [s.tier, s.tierState, s.trigger, s.action, s.handlers].join('/') + ' :: ' + d.join(' ;; ').slice(0, 300));
}
console.log('WRAP ' + n + ' CLEAN ' + clean + ' DIVERGENT ' + (n - clean)); for (const k of Object.keys(tally).sort()) console.log('  ' + tally[k] + ' x ' + k); for (const l of listed.slice(0, 40)) console.log(l);
