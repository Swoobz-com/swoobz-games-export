/* which definition of "x-rayed" gives 150? */
import puppeteer from 'puppeteer-core';
const PORT = process.argv[2] || '5231';
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, args: ['--no-sandbox'] });
const p = await b.newPage();
await p.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 300));
console.log(await p.evaluate(() => {
  const G = window.SwoobahGame, M = window.SwoobahMaze, V = G.VIEW;
  const g = M.build();
  const isW = (c, r) => (r < 0 || r >= M.H || c < 0 || c >= M.W) ? false : M.isWall(g, c, r);
  const coins = [];
  for (let r = 0; r < M.H; r++) for (let c = 0; c < M.W; c++) {
    const k = M.key(c, r); if (g.orbs[k] || g.power[k]) coins.push([c, r]);
  }
  const nearest = ([c, r]) => { for (let q = r + 1; q < M.H; q++) { if (!isW(c, q)) continue;
      return (V.povY(q) - V.WALL) < V.cell(c, r).cy; } return false; };
  const any = ([c, r]) => { for (let q = r + 1; q < M.H; q++)
      if (isW(c, q) && (V.povY(q) - V.WALL) < V.cell(c, r).cy) return true; return false; };
  const anyStoneSouth = ([c, r]) => { for (let q = r + 1; q < M.H; q++) if (isW(c, q)) return true; return false; };
  const adj = ([c, r]) => isW(c, r + 1);
  const topEdge = ([c, r]) => { for (let q = r + 1; q < M.H; q++) { if (!isW(c, q)) continue;
      return (V.povY(q) - V.WALL) < V.povY(r + 1); } return false; };
  return {
    total: coins.length,
    'nearest stone only (_qa-xray)': coins.filter(nearest).length,
    'ANY stone in front': coins.filter(any).length,
    'any stone south at all': coins.filter(anyStoneSouth).length,
    'stone directly south': coins.filter(adj).length,
    'nearest, vs tile NEAR edge': coins.filter(topEdge).length,
  };
}));
await b.close();
