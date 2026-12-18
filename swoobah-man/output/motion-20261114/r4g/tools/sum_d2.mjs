import fs from 'node:fs';
const R = JSON.parse(fs.readFileSync(new URL('../data/d2.json', import.meta.url)));
const c = (x) => `${x.on}/${x.aria}/${x.ls}${x.match ? '' : ' MISMATCH'}`;
for (const [k, v] of Object.entries(R)) {
  if (k.startsWith('persist')) console.log(k, 'fresh', c(v.fresh), '| off', c(v.off), '| reload', c(v.offAfterReload), '| on', c(v.on), '| reload', c(v.onAfterReload), '| errs', v.errs.length, v.pe.length);
  else if (k.startsWith('blocked')) console.log(k, 'throws', v.storageThrows, '| fresh', c(v.fresh), '| clickOff', c(v.afterClickOff), '| N on', c(v.afterNOn), '| off+reload', c(v.afterToggleOffThenReload), '| errs', JSON.stringify(v.errs), 'pe', v.pe.length, 'msgs', v.allMsgs);
  else console.log(k, JSON.stringify(v));
}
