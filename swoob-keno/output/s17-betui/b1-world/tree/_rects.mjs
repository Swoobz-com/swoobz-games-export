/* Live layout geometry for backdrop registration.
 *   node _rects.mjs [port=5333]
 * Writes art/r3/live-rects.json for the three production viewports. */
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';

const puppeteer = createRequire(new URL('../package.json', import.meta.url))('puppeteer-core');
const port = process.argv[2] || 5333;
const output = new URL('./art/r3/live-rects.json', import.meta.url);
const views = [
  { name: 'desktop-1440x900', width: 1440, height: 900, dpr: 1, mobile: false },
  { name: 'pixel7-412x915', width: 412, height: 915, dpr: 2.625, mobile: true },
  { name: 'iphone14pro-390x844', width: 390, height: 844, dpr: 3, mobile: true, safe: 34 },
];

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: 'new',
  args: ['--no-sandbox'],
});

const results = {};
try {
  for (const view of views) {
    const page = await browser.newPage();
    await page.setViewport({ width: view.width, height: view.height, deviceScaleFactor: view.dpr, isMobile: view.mobile, hasTouch: view.mobile });
    await page.goto(`http://localhost:${port}/`, { waitUntil: 'networkidle0' });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'networkidle0' });
    if (view.safe) await page.evaluate(safe => document.documentElement.style.setProperty('--safe-b', `${safe}px`), view.safe);
    await page.evaluate(() => document.fonts.ready);

    results[view.name] = await page.evaluate(() => {
      const rect = node => {
        const r = node.getBoundingClientRect();
        return { x: +r.x.toFixed(2), y: +r.y.toFixed(2), width: +r.width.toFixed(2), height: +r.height.toFixed(2), right: +r.right.toFixed(2), bottom: +r.bottom.toFixed(2) };
      };
      const visible = node => {
        const style = getComputedStyle(node);
        const r = node.getBoundingClientRect();
        return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0 && r.width > 0 && r.height > 0;
      };
      const intersects = (a, b) => a.x < b.right && a.right > b.x && a.y < b.bottom && a.bottom > b.y;
      const squareAt = (corner, obstacles) => {
        const max = Math.min(innerWidth, innerHeight);
        let size = 0;
        for (let candidate = 1; candidate <= max; candidate++) {
          const box = {
            x: corner.includes('right') ? innerWidth - candidate : 0,
            y: corner.includes('bottom') ? innerHeight - candidate : 0,
            width: candidate,
            height: candidate,
          };
          box.right = box.x + candidate;
          box.bottom = box.y + candidate;
          if (obstacles.some(obstacle => intersects(box, obstacle))) break;
          size = candidate;
        }
        const x = corner.includes('right') ? innerWidth - size : 0;
        const y = corner.includes('bottom') ? innerHeight - size : 0;
        return { x, y, width: size, height: size, right: x + size, bottom: y + size };
      };

      const board = document.querySelector('#board');
      const cellNodes = [...document.querySelectorAll('.cell')];
      const cells = cellNodes.map((node, index) => ({ number: index + 1, ...rect(node) }));
      const plaque = rect(document.querySelector('.action-plaque'));
      const drawerTab = rect(document.querySelector('#layoutDrawerToggle'));
      const obstacleNodes = ['.marquee', '.stage-wrap', '.bottom-zone', '#layoutDrawerToggle']
        .map(selector => document.querySelector(selector))
        .filter(node => node && visible(node));
      const obstacles = obstacleNodes.map(rect);
      const columns = getComputedStyle(board).gridTemplateColumns.split(' ').length;
      const horizontalGap = cells.length > 1 ? +(cells[1].x - cells[0].right).toFixed(2) : 0;
      const verticalGap = cells.length > columns ? +(cells[columns].y - cells[0].bottom).toFixed(2) : 0;

      return {
        viewport: { width: innerWidth, height: innerHeight, dpr: devicePixelRatio },
        board: rect(board),
        cellSize: { width: cells[0].width, height: cells[0].height, horizontalGap, verticalGap, columns, rows: Math.ceil(cells.length / columns) },
        cells,
        plaque,
        drawerTab,
        cornerFreeBlocks: {
          topLeft: squareAt('top-left', obstacles),
          topRight: squareAt('top-right', obstacles),
          bottomLeft: squareAt('bottom-left', obstacles),
          bottomRight: squareAt('bottom-right', obstacles),
        },
      };
    });
    await page.close();
  }
} finally {
  await browser.close();
}

await mkdir(new URL('./art/r3/', import.meta.url), { recursive: true });
await writeFile(output, `${JSON.stringify({ generatedAt: new Date().toISOString(), viewports: results }, null, 2)}\n`);
console.log(`rects -> ${output.pathname}`);
for (const [name, data] of Object.entries(results)) {
  console.log(name, JSON.stringify({ board: data.board, cellSize: data.cellSize, plaque: data.plaque, corners: data.cornerFreeBlocks }));
}
