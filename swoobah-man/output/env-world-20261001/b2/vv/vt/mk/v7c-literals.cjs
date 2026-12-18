/* 7c/7d: numeric literals in code (comments and strings stripped) new in v7 vs v6, with the lines that use them; plus Math.random / Date.now / performance.now / game-value reads */
const fs = require('fs'), path = require('path'); const L = { WT: 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man' };
const ENV = path.join(__dirname, '..', '..', '..', '..');
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/\/\/[^\n]*/g, '').replace(/'(?:\.|[^'\\n])*'/g, "''");
const v6 = strip(fs.readFileSync(path.join(ENV, 'zone1/engine/source-snapshot/envworld.v6-9ddd9ab0.js'), 'utf8'));
const v7raw = fs.readFileSync(L.WT + '/js/envworld.js', 'utf8'), v7 = strip(v7raw);
const lits = (s) => { const m = new Map(); s.split('\n').forEach((ln, i) => { (ln.match(/(?<![\w.])\d+(?:\.\d+)?(?:e-?\d+)?(?![\w])/g) || []).forEach((n) => { if (!m.has(n)) m.set(n, []); m.get(n).push(i + 1); }); }); return m; };
const a = lits(v6), b = lits(v7);
const fresh = [...b.keys()].filter((k) => !a.has(k)).map((k) => ({ lit: k, lines: b.get(k).slice(0, 4), src: b.get(k).slice(0, 2).map((n) => v7.split('\n')[n - 1].trim().slice(0, 170)) }));
const risky = (s, re) => s.split('\n').map((l, i) => [i + 1, l]).filter(([, l]) => re.test(l)).map(([i, l]) => i + ': ' + l.trim().slice(0, 140));
const out = { newLiterals: fresh, mathRandom: { v6: risky(v6, /Math\.random/).length, v7: risky(v7, /Math\.random/) }, wallClock: { v6: risky(v6, /Date\.now|performance\.now/).length, v7: risky(v7, /Date\.now|performance\.now/) },
  gameStateReads: { v7: risky(v7, /\bP\.|SwoobahXLPlay|eatenMask|roundState|banner|score|win|balance|streak/) } };
fs.writeFileSync(path.join(__dirname, '..', '..', 'v7c-literals-v7b-vs-v6.json'), JSON.stringify(out, null, 1));
console.log('new literals', fresh.length); fresh.forEach((f) => console.log(f.lit, f.lines.join(','), '|', f.src[0]));
console.log('random v6', out.mathRandom.v6, 'v7', out.mathRandom.v7.length, '| wallclock v6', out.wallClock.v6, 'v7', out.wallClock.v7.length); console.log(out.wallClock.v7.join('\n')); console.log('game reads', out.gameStateReads.v7.join('\n'));
