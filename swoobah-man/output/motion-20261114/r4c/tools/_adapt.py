# r4c: one-off adaptation of the r4b probe copies (run once from this folder)
s = open('lib.mjs', encoding='utf-8').read()
s = s.replace("// r4b probes.", "// r4c copy of r4b/lib.mjs: PORT 5491, REAL_RISE (real P.cues() rises, no stand-in), waits for the injected sound module, saves to ../data/.\n// r4b probes.", 1)
s = s.replace("process.env.PORT || 5483", "process.env.PORT || 5491")
s = s.replace("from '../alive/lib.mjs'", "from '../../alive/lib.mjs'")
s = s.replace("export async function open(", """// r4c: the REAL counters. After each fake rAF (the page tick: update, paint, S.poll) diff P.cues() against the last frame.
export const REAL_RISE = () => {
  const P = window.SwoobahXLPlay, RISE = window.__RISE = [], HT = window.__HT = [];
  let prev = Object.assign({}, P.cues());
  window.__realRise = () => {
    const c = P.cues(), f = window.__AC ? window.__AC.frame : 0;
    for (const k in c) if (c[k] > prev[k]) RISE.push([f, k, c[k] - prev[k]]);
    prev = Object.assign({}, c);
    const h = P.__play().hunter; if (h) HT.push([f, h.stage, h.t, !!h.fake]);
  };
};
export async function open(""", 1)
s = s.replace("if (standin) await page.evaluate(CUE_STANDIN);", "if (sfxWait) await page.waitForFunction('window.SwoobahXLSfx && window.SwoobahXLSfx.poll', { timeout: 60000 });\n  if (standin) await page.evaluate(CUE_STANDIN); else await page.evaluate(REAL_RISE);")
s = s.replace("init = null, wait = true }", "init = null, wait = true, sfxWait = true }")
s = s.replace("window.__runRaf(16.667);\n    if (until", "window.__runRaf(16.667);\n    if (window.__realRise) window.__realRise();\n    if (until")
s = s.replace("fs.writeFileSync(OUT + name,", "fs.writeFileSync(OUT + '../data/' + name,")
open('lib.mjs', 'w', encoding='utf-8').write(s)

b = open('probe_b.mjs', encoding='utf-8').read()
b = b.replace("const p = await open(b, { manual: true, env: true, seed: SEEDS[scen] });", "const p = await open(b, { manual: true, env: ENV, seed: SEEDS[scen], standin: false });")
b = b.replace("const SEEDS =", "const ENV = process.env.ENV !== '0';\nconst SEEDS =", 1)
b = b.replace("window.__RISE.length = 0; window.__AC.frame = 0;", "window.__RISE.length = 0; window.__HT.length = 0; window.__AC.frame = 0;")
b = b.replace("const r = await p.evaluate(() => ({ log: window.__AC.log, rise: window.__RISE,", "const r = await p.evaluate(() => ({ log: window.__AC.log, rise: window.__RISE.map((e) => [e[0], e[1]]), mult: window.__RISE.filter((e) => e[2] > 1).length, ht: window.__HT,")
b = b.replace("riseCounts:", "multiRise: r.mult, riseCounts:")
b = b.replace("out['log_' + scen + '_' + bet] = r.log;", "out['log_' + scen + '_' + bet] = r.log; out['rise_' + scen + '_' + bet] = r.rise; out['ht_' + scen + '_' + bet] = r.ht;")
b = b.replace("save('probe_b_' + SEEDS.cash + '_' + SEEDS.bust + '.json', out);", "save('probe_b_' + (process.env.TAG || '') + (ENV ? 'env_' : 'def_') + SEEDS.cash + '_' + SEEDS.bust + '.json', out);")
b = b.replace("// (b) a round", "// r4c copy: REAL P.cues() (stand-in off), ENV=0 for the default page, TAG env for the file name.\n// (b) a round", 1)
open('probe_b.mjs', 'w', encoding='utf-8').write(b)

a = open('probe_a.mjs', encoding='utf-8').read()
a = a.replace("save('probe_a.json', res);", "save('probe_a' + (process.env.TAG || '') + '.json', res);")
open('probe_a.mjs', 'w', encoding='utf-8').write(a)
print('ok')
