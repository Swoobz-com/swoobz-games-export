/* layout-B with the TUNNEL-DOT rule corrected to match the shipped board.
 * The shipped row 9 is '     ..................     ' — open across, bare only
 * in the MOUTHS (isTunnel(): col <= 4 || col >= W-5), dotted through the middle.
 * My brief wrongly said "carrying no dots", which handed both designers a free
 * full-width highway and is why they each burned their budget fighting it. */
import B from './layout-B.mjs';
const { W, H, TUNNEL_ROWS } = B;
const rows = B.LAYOUT.map((s) => s.split(''));
for (const r of TUNNEL_ROWS) {
  for (let c = 0; c < W; c++) {
    const mouth = c <= 4 || c >= W - 5;
    if (!mouth && rows[r][c] === ' ') rows[r][c] = '.';
  }
}
export default { ...B, LAYOUT: rows.map((a) => a.join('')) };
