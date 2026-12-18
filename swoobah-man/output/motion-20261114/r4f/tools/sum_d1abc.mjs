import fs from 'node:fs';
const R = JSON.parse(fs.readFileSync(new URL('../data/new/d1abc.json', import.meta.url)));
const s = (x) => `made ${x.made} st ${JSON.stringify(x.states)} osc+buf ${x.osc + x.buf} plays ${JSON.stringify(x.plays)} on ${x.on} aria ${x.pressed}`;
for (const E of ['def', 'env']) {
  const a = R.a[E]; console.log(`a ${E}: before[${s(a.before)}] afterRound[${s(a.afterRound)}] frames ${a.frames} last ${a.lastPhase} rises ${a.rises} | control real gesture [${s(a.controlAfterRealGesture)}] errs ${a.errs.length} pe ${a.pe.length}`);
  const b = R.b[E]; console.log(`b ${E}: before[${s(b.before)}] gestures[${s(b.afterGestures)}] afterRound[${s(b.afterRound)}] frames ${b.frames} rises ${b.risesSeen} errs ${b.errs.length} pe ${b.pe.length}`);
  const bc = R.b['ctl_' + E]; console.log(`b control(stored on) ${E}: [${s(bc.afterRound)}] frames ${bc.frames}`);
  for (const how of ['click', 'keyN']) { const c = R.c[how + '_' + E]; console.log(`c ${how} ${E}: start[${s(c.start)}] off[${s(c.afterOff)}] on[${s(c.afterOn)}] play[${s(c.afterPlay)}] errs ${c.errs.length} pe ${c.pe.length}`); }
}
const c = R.c.tap_phone_env; console.log(`c tap phone env: start[${s(c.start)}] off[${s(c.afterOff)}] on[${s(c.afterOn)}] play[${s(c.afterPlay)}] errs ${c.errs.length} pe ${c.pe.length}`);
