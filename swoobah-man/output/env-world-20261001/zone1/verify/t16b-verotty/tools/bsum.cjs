/* summarise a bload json: node bsum.cjs <file> [labels-regex] */
const fs = require('fs'); const f = process.argv[2]; const d = JSON.parse(fs.readFileSync(f)); const re = new RegExp(process.argv[3] || '^(PRE_b|E0|E0b|E\d+|R(1|5|10|15|20|25|26|27|28|30|40|60|80|100|105|120|140))$');
console.log('hold', JSON.stringify(d.holdState), 'afterRelease', JSON.stringify(d.afterRelease), 'E0b_stale', d.E0b_stale, 'nonOk', JSON.stringify(d.nonOk));
const K = ['all', 'zone', 'S15', 'FN1', 'FB', 'P10', 'P03', 'E1', 'bank', 'steam', 'SN1'];
const lants = Object.keys(d.rows[2].dPrev).filter((k) => /^lant/.test(k));
console.log('label | clock amp mt | S15dy S15rot fnTip capMax | dPrev (n>2/max/mean) ' + K.join(' ') + ' lantMax');
for (const r of d.rows) { if (!re.test(r.label)) continue;
  const g = (k, src) => (src || r.dPrev)[k] || '-';
  let lm = 0; for (const k of lants) { const p = (r.dPrev[k] || '0/0/0').split('/'); lm = Math.max(lm, +p[1]); }
  const p = r.pose || {};
  console.log(r.label.padEnd(8), '|', p.clock, p.amp, p.mt, '|', p.S15dy && +p.S15dy.toFixed(4), p.S15rot && +p.S15rot.toFixed(4), +(p.fnTipMax || 0).toFixed(3), +(p.capMax || 0).toFixed(3), '|', K.map((k) => k + ':' + g(k)).join(' '), 'lantMax', lm);
}
console.log('--- vs PRE (n>2/max/mean) ---');
for (const r of d.rows) { if (!/^(E0|E0b|E1|E10|R(10|30|60|105|140))$/.test(r.label)) continue; console.log(r.label.padEnd(6), ['all', 'zone', 'S15', 'FN1', 'FB', 'P10', 'P03', 'steam', 'SN1', 'bank'].map((k) => k + ':' + ((r.vsPRE || {})[k] || '-')).join(' ')); }
console.log('swap boxes PRE->E0b', JSON.stringify(d.swapBoxes_PRE_E0b)); console.log('swap boxes PRE->E0', JSON.stringify((d.swapBoxes_PRE_E0 || []).slice(0, 6))); console.log('noise PRE vs PRE_b', JSON.stringify(d.noise_PRE_PREb));
