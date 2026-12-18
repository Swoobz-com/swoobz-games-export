/* lenv.mjs <e1 json> : env page lantern draws (3-arg lighter draws whose call stack is envworld.js:199x), per step. Prints, per scenario, the alpha list of the
 * first step that holds new-round paints and the next steps, plus the old-round caught-hold alphas, as a ratio against the step 6 steps later. */
import fs from 'node:fs';
const D = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
for (const [name, s] of Object.entries(D)) {
  const rows = s.rows.filter((r) => r.tk && r.tk.pd.length);
  const c0 = rows[0].tk.pd[0].cm;
  const first = rows.findIndex((r) => r.tk.pd.some((q) => q.cm > c0));
  const mean = (r) => { const a = r.tk.lenv; return a.length ? a.reduce((x, y) => x + y, 0) / a.length : null; };
  const f = (x) => (x === null ? 'none' : x.toFixed(4));
  const oldHold = rows.slice(Math.max(0, first - 4), first).map((r) => f(mean(r)));
  const newer = rows.slice(first, first + 8).map((r) => f(mean(r)));
  const later = rows.slice(first + 12, first + 14).map((r) => f(mean(r)));
  console.log(name, 'lantern draws per step (first new-round step', first, ') n=', rows[first].tk.lenv.length, '| mean alpha: 4 steps before', oldHold.join(' '), '| first 8 new-round steps', newer.join(' '), '| steps +12,+13', later.join(' '));
}
