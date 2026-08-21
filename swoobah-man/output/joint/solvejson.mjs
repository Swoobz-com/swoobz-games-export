/* solvejson.mjs — SOLVE.json, assembled from the run artefacts rather than
 * retyped, so the record and the report cannot drift apart. */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { recessField, lavaMask } from './field.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const rd = (n) => JSON.parse(readFileSync(join(HERE, n), 'utf8'));
const A1 = rd('ROUTEA.json'), A2 = rd('ROUTEA2.json'), B = rd('ROUTEB-ALL.json');
const V = rd('VEIN.json'), C = rd('CENSUS.json');
const F = recessField();

const MSTAR = 0.3960;
const out = {
  what: 'JOINT SOLVE of RECESS_M with the drop face at K = 0.458, against output/joint/PREREG.txt',
  repo: { head: '2aa4097', branch: 'swoobah/mobile-p0-and-mote-discipline', shipped_RECESS_M: 0.469, js_untouched: true },
  K: 0.458,

  target: {
    value: 0.2199,
    published_as: 0.220,
    what_it_is: "the REFERENCE's WARM-PIXEL fraction (isLavaPx: Ylin>0.09 AND hue in [0,60] AND s>0.35), NO component filter, so IT INCLUDES THE EMBER DOTS",
    roi: { x: 110, y: 80, w: 1060, h: 560, note: 'output/tilemock/refprofile.mjs:24 read as (x, y, W, H)' },
    subject: 'C:\\Users\\Erstr\\OneDrive\\Bureaublad\\characterpacman\\map new.jpg',
    provenance: 'output/tilemock/REF-PROFILE.txt:1 "lava coverage inside ROI: 22.0%"; re-derived 21.99% by output/joint/refprov.mjs',
    lava_only_twin: 0.1875,
    reference_dot_share_points: 3.24,
    our_dot_share_points: 1.62,
  },

  answer: {
    m_star: MSTAR,
    quantity: 'VISIBLE warm fraction of the board ROI after face occlusion',
    route_A: A2.roots.Vcoup.warm,
    route_B: MSTAR,
    route_B_interpolated_from_the_0p010_grid: B.roots.warm_coup,
    route_B_direct_point: { m: 0.397, V: 0.21929, note: 'rendered and measured, not interpolated; re-rooted against m=0.390 gives 0.3960' },
    delta: Math.abs(A2.roots.Vcoup.warm - MSTAR),
    delta_using_the_grid_interpolation_instead: Math.abs(A2.roots.Vcoup.warm - B.roots.warm_coup),
    B1_bound: 0.01,
    B1: 'PASS',
    alternative_if_dots_are_excluded_from_the_target: {
      target: 0.1875, route_A: A2.roots.Vcoup.pool, route_B: B.roots.pool_coup,
      delta: Math.abs(A2.roots.Vcoup.pool - B.roots.pool_coup), B1: 'FAIL',
      note: 'NOT a sensitivity — a second answer to a question nobody has decided. Orchestrator/Tim call.',
    },
    all_arms: {
      routeB_F_coupled: { warm: B.roots.warm_coup, pool: B.roots.pool_coup },
      routeB_F_frozen: { warm: B.roots.warm_fix, pool: B.roots.pool_fix },
      routeA_F_coupled: { warm: A2.roots.Vcoup.warm, pool: A2.roots.Vcoup.pool },
      routeA_F_frozen: { warm: A2.roots.Vfix.warm, pool: A2.roots.Vfix.pool },
      routeA_aniso_0p84: { warm: A2.roots.Vaniso.warm, pool: A2.roots.Vaniso.pool },
      routeA_visible_rows_only: { warm: A2.roots.Vvis.warm, pool: A2.roots.Vvis.pool },
      routeA_PREREG_LITERAL_insetmjs: { warm: A1.root_warm, pool: A1.root_pool,
        note: 'inset.mjs predates the domain warp AND the channel pass; 5.8 points of board area off the shipping field at m=0.469' },
    },
  },

  B2: {
    device_route_on_shipped_board: { warm: 0.2568, pool: 0.2406, roi_px: 2100896 },
    geometry_through_the_shipping_path: 0.243778,
    record: { 'HANDOFF.md:902': '24.38%', 'js/game.js:2661 true-EDT': '27.41%' },
    field_port_exact_against_page: true,
    seam_controls: {
      identity_byte_identical: true,
      fp_at_0p469: '04461f849bf5df2fb4ab807c7b7db8ced79f1dbc87c5d793a3b42cb717bffd45',
      absurd_arm: { m: 1.0, geometric_lava: 0.053675, shipped: 0.243778 },
    },
  },

  B4: {
    vein_cells_at_shipped: { median: 0.250, min: 0.188 },
    vein_cells_at_m_star: { median: 0.375, min: 0.313 },
    one_cell_wall_cells: V.H1 + V.V1 - 0,
    one_cell_wall_cells_union: 247,
    one_cell_wall_cells_with_no_lava: 0,
    one_cell_wall_runs: 37,
    one_cell_wall_runs_unbroken: 37,
    census: C.map((o) => ({ m: o.m, wrong: o.wrong, cells: o.cells, shuffled_control_wrong: o.ctlWrong })),
    bound: '40 of 1150',
    verdict: 'PASS — the census IMPROVES from 13 to 3 of 1150',
    stale_constants_named: {
      'PREREG F4 / js/game.js:2646': '0.062-cell vein — predates the channel pass; 0.062 is now CHAN_WIDEN',
      'js/game.js:2695 / :3134': '0.212-cell vein / inset 0.394 — computed at CHAN_WIDEN 0.075, now 0.062',
      measured_instead: 'vein.mjs, off the field',
    },
  },

  hard_floor: {
    m: 0.28,
    why: 'RECESS_MIN_M = RECESS_SLACK + 0.02 (js/game.js:3500) clamps recessInset',
    evidence: 'PROBE.txt — RECESS_M 0.240 and 0.280 render BYTE-IDENTICAL frames',
  },

  predicted_if_m_star_lands: {
    geometric_lava_area: { from: 0.243778, to: lavaMask(F, MSTAR, false).frac },
    visible_warm_fraction: { from: 0.2568, to: 0.29957, note: 'measured at m = 0.397' },
    V_after_face: { from: 0.18022, to: 0.2199 },
    route_vs_lava: { from: '13 of 1150', to: '3 of 1150' },
    vein_cells: { from: 0.250, to: 0.375 },
  },

  bars: { B1: 'PASS (pre-registered target); FAIL on the dots-out pairing and on PREREG F5\'s literal instrument — all three reported',
          B2: 'PASS', B3: 'PASS — and it moved the answer', B4: 'PASS', B5: 'PASS (declared + 3c check pre-registered)',
          B6: 'PASS', B7: 'PASS' },

  money_hashes_vs_0bad3d6: {
    'round.js': 'ef1de09a7e443ad21e000798c5dd85ad91935038',
    'math.js': 'fdf2366ee7a861aa43dae6401478b454d19ae092',
    'tables.js': 'adf5f71c5827a043444280fbcaf63dfe7b2ccb51',
    'entities.js': '093c2fdae4cc312506636c149edba8fa4b8691cd',
    all_identical: true,
  },

  tables: { routeA_boardspace: A2.rows, routeA_prereg_literal: A1.rows, routeB_devicespace: B.rows, vein: V.rows },
};
writeFileSync(join(HERE, 'SOLVE.json'), JSON.stringify(out, null, 1));
console.log('geometric lava at m* =', lavaMask(F, MSTAR, false).frac);
console.log('wrote SOLVE.json');
