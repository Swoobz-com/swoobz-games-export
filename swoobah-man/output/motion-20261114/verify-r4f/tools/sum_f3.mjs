import fs from 'node:fs';
const R = JSON.parse(fs.readFileSync('../data/f3.json', 'utf8'));
const f = (s) => `${s.act}|${s.ph}|bet ${s.bet}|bal ${s.bal}|sr ${s.sr}`;
for (const [k, c] of Object.entries(R)) {
  let line = k.padEnd(16);
  if (c.sw) line += ` SW: tabs ${c.sw.tabs.length} [${f(c.sw.s0)}] -Space-> on ${c.sw.s1.on}/aria ${c.sw.s1.aria} [${f(c.sw.s1)}] -Space-> on ${c.sw.s2.on} sr ${c.sw.s2.sr} | Enter toggles ${c.sw.enterToggles} | N toggles ${c.sw.nToggles} | spaceToggles ${c.sw.spaceToggles} noRound ${c.sw.noRound} balSame ${c.sw.balSame}\n`.replace(/^/, '');
  else line += ' SW: (base has no switch)\n';
  for (const kind of ['body', 'bd', 'go']) line += `${''.padEnd(16)} ${kind.padEnd(4)}: [${f(c[kind].s0)}] -Space-> [${f(c[kind].s1)}] started ${c[kind].started} tabs ${JSON.stringify(c[kind].tabs)}\n`;
  console.log(line.trimEnd());
}
