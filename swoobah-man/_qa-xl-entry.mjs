/* THE ENTRY GATE — the default route lands on the XL board, and the retired
 * WARDEN page is reachable from no default path.
 *
 *   node _qa-xl-entry.mjs                    the gate
 *   node _qa-xl-entry.mjs --control=<name>   one must-fail control
 *
 * ── WHY THIS FILE EXISTS ──────────────────────────────────────────────────
 * The 2026-08-27 audit found `js/round.js` publishing the round's own outcome
 * on the PUBLIC state at COMMIT — `:79` the death dot, `:85` the server seed,
 * `:86` the raw draw, and `:83` a commitment truncated to 128 bits. That page
 * was `index.html`, and `serve.mjs:32` resolves `/` to `/index.html`, so THE
 * LEAKING BUILD WAS THE DEFAULT ENTRY POINT. Tim's ruling (2026-08-28) was
 * RETIRE, not repair: the game is `boardxl.html`, the old build is parked at
 * `legacy-warden.html`, and `js/round.js` is deliberately untouched.
 *
 * A retirement that lives only in a filename is a convention, and conventions
 * drift. This gate makes it a measured property.
 *
 * ── THE ONE THING THAT MAKES THIS GATE MEAN ANYTHING ──────────────────────
 * E3 walks the default entry's public state and finds no leak. On its own that
 * sentence is worthless: a walker that looks in the wrong place, or for the
 * wrong key, or at the wrong moment, ALSO finds no leak — and reports the same
 * green. This project has shipped that defect twice (a derived residual that
 * made an RTP battery algebraically blind; a gate reading the outcome record
 * instead of the ledger).
 *
 * So the leak detector is proven live against a page that IS leaking, every
 * run, as CONTROL `detector`: the same function, pointed at
 * `legacy-warden.html`, MUST come back with all three fields. If it comes back
 * clean there, E3's green means nothing and this gate fails loudly instead of
 * passing quietly. That is the point of the file.
 */

import { createServer } from 'node:http';
import { readFileSync, existsSync, writeFileSync, unlinkSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer-core';

const ARGS = process.argv.slice(2);
const CONTROL = (ARGS.find((a) => a.startsWith('--control=')) || '').split('=')[1] || '';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const DOOR = 'index.html';
const BOARD = 'boardxl.html';
const LEGACY = 'legacy-warden.html';

/* Each control is a REAL defect served to the real browser, and each NAMES the
 * assertion it must break. A control that breaks nothing is not a harmless
 * control — it is a gate with no teeth, and it is reported as a failure. */
const CONTROLS = {
  /* THE POSITIVE CONTROL. Not a defect in the shipped tree at all: it points
   * the leak detector at the page that genuinely leaks. It must FIND the leak.
   * Inverted polarity on purpose — see `expectDetectorFinds` below. */
  detector: {
    breaks: 'DETECTOR',
    note: 'the leak detector, aimed at the retired page that really does leak',
  },
  /* The regression this whole ruling exists to prevent: someone points the
   * default route back at the leaking build. */
  legacydefault: {
    breaks: 'E1,E2,E3',
    note: 'the default route serves the retired WARDEN page again',
    route: LEGACY,
  },
  /* The door stops redirecting — it renders as a dead end instead of landing
   * the player on the board. */
  deaddoor: {
    breaks: 'E2,E6',
    note: 'the door no longer forwards to the board (over http AND from disk)',
    rewrite: (src) => src
      .split("location.replace('boardxl.html');").join("/* removed */")
      .split('<meta http-equiv="refresh" content="0; url=boardxl.html">').join(''),
  },
};

if (CONTROL && !CONTROLS[CONTROL]) {
  console.error(`unknown control "${CONTROL}" — have: ${Object.keys(CONTROLS).join(', ')}`);
  process.exit(2);
}
const CTL = CONTROL ? CONTROLS[CONTROL] : null;

/* ── reporting ───────────────────────────────────────────────────────────── */
let passed = 0, failed = 0;
const redSet = [];
const PLANNED = ['E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'DETECTOR'];
const ran = new Set();

function ok(id, msg, cond, evidence, wouldGoRedIf) {
  ran.add(id);
  if (cond) { passed += 1; console.log(`  PASS  ${id.padEnd(9)} ${msg}\n          ${evidence}`); }
  else {
    failed += 1; redSet.push(id);
    console.log(`  FAIL  ${id.padEnd(9)} ${msg}\n          ${evidence}`);
    if (wouldGoRedIf) console.log(`          would go red if: ${wouldGoRedIf}`);
  }
}

/* ── the server ──────────────────────────────────────────────────────────── */
const PORT = 5720 + (process.pid % 170);
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.png': 'image/png', '.json': 'application/json', '.webm': 'video/webm',
};
let mutationApplied = false;
const CONTROL_DOOR = 'index.__control.html';   /* only ever exists mid-control-run */
let controlDoorWritten = false;
/* `process.exit()` does NOT unwind the stack, so the finally block below never
 * runs on a control run — which left index.__control.html in the tree the first
 * time. An 'exit' handler DOES fire, and unlinkSync is synchronous, so it can
 * still do its work there. A gate that litters the repo it guards is not a gate
 * anyone will keep running. */
process.on('exit', () => {
  if (controlDoorWritten) { try { unlinkSync(join(process.cwd(), CONTROL_DOOR)); } catch {} }
});

const server = createServer((q, r) => {
  try {
    let rel = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^[/\\]+/, '') || DOOR;
    /* `legacydefault` re-points the DEFAULT ROUTE ONLY. An explicit
     * /index.html must keep resolving to the real door, or the control would
     * be testing two things at once and E1's red would be unattributable. */
    if (CTL && CTL.route && (q.url === '/' || q.url === '')) { rel = CTL.route; mutationApplied = true; }
    const p = join(process.cwd(), rel);
    let body = readFileSync(p);
    if (CTL && CTL.rewrite && rel.replace(/\\/g, '/') === DOOR) {
      const src = body.toString('utf8');
      const out = CTL.rewrite(src);
      if (out === src) throw new Error(`control ${CONTROL}: anchor not found in ${DOOR}`);
      body = Buffer.from(out, 'utf8'); mutationApplied = true;
    }
    r.writeHead(200, { 'Content-Type': MIME[extname(rel)] || 'application/octet-stream', 'cache-control': 'no-store' });
    r.end(body);
  } catch { r.writeHead(404); r.end('not found'); }
});

/* ── THE LEAK DETECTOR ────────────────────────────────────────────────────
 * ONE function, used twice: against the default entry (must find NOTHING) and
 * against the retired page (must find EVERYTHING). Two call sites, one body —
 * so it is impossible for the negative result to be green because the detector
 * is broken while the positive result quietly agrees with it.
 *
 * It walks the live public state to depth 6 and reports any key that could
 * reproduce the draw before settle. It does NOT trust a key name alone:
 * `serverSeedHex: null` is the CORRECT published shape on the XL board, so a
 * null/empty value is not a leak and is not counted as one. */
const DETECT = `(async function () {
  var LEAK_KEYS = ['survived', 'serverSeedHex', 'uNum'];
  var R = window.SwoobahXLRound || window.SwoobahRound;
  if (!R) return { error: 'no round module on this page' };

  var s = R.makeState();
  var res = R.commit(s);
  if (res && typeof res.then === 'function') { await res; }

  var phaseNow = (s.phase && s.phase.kind) ? s.phase.kind : s.phase;
  var found = [], seen = new Set();
  (function walk(o, path, d) {
    if (d > 6 || o === null || typeof o !== 'object' || seen.has(o)) return;
    seen.add(o);
    for (var k in o) {
      var v;
      try { v = o[k]; } catch (e) { continue; }
      if (typeof v === 'function') continue;
      if (LEAK_KEYS.indexOf(k) >= 0) {
        var empty = (v === null || v === undefined || v === '' || v === 0 || v === '0');
        if (!empty) found.push({ path: path + '.' + k, value: String(v).slice(0, 24) });
      }
      walk(v, path + '.' + k, d + 1);
    }
  })(s, 'state', 0);

  return {
    phase: phaseNow,
    found: found,
    keys: Object.keys(s).join(','),
    module: window.SwoobahXLRound ? 'XL' : 'legacy',
  };
})()`;

/* ── run ─────────────────────────────────────────────────────────────────── */
let browser;
try {
  if (!existsSync(CHROME)) throw new Error(`Chrome is not at ${CHROME} — a skip would be green-by-absence`);
  await new Promise((res) => server.listen(PORT, res));
  const BASE = `http://127.0.0.1:${PORT}`;

  console.log(`\n  THE ENTRY GATE  ·  ${BASE}  ·  ${CONTROL ? `CONTROL "${CONTROL}" — ${CTL.note}` : 'the shipped tree'}\n`);

  browser = await puppeteer.launch({
    executablePath: CHROME, headless: true,
    args: ['--no-sandbox', '--force-device-scale-factor=1'],
  });

  /* ═══ E1 · the bytes at the default route ═══════════════════════════════ */
  const rootBody = await (await fetch(`${BASE}/`)).text();
  /* A SUBSTRING MATCH ON THE FILENAME IS THE WRONG CHECK, and this gate proved
   * it on its own first run: the door NAMES js/round.js in the comment that
   * explains why it was retired, so a naive /js\/round\.js/ went red on a
   * perfectly correct door. What makes a page the legacy game is not mentioning
   * the module — it is LOADING it. Match the script tag, not the prose. */
  const LEGACY_SCRIPT = /<script[^>]+src\s*=\s*["'][^"']*js\/(round|game|ui)\.js/i;
  const servesLegacyModules = LEGACY_SCRIPT.test(rootBody);
  const pointsAtBoard = rootBody.indexOf(BOARD) >= 0;
  ok('E1', 'the default route serves the DOOR — it points at the board and loads no legacy module',
     pointsAtBoard && !servesLegacyModules,
     `mentions ${BOARD}: ${pointsAtBoard} · loads js/round.js or js/game.js: ${servesLegacyModules} · ${rootBody.length} bytes`,
     'the default route serving the retired WARDEN build again — which is exactly what it did until 2026-08-28, and is CONTROL "legacydefault"');

  /* ═══ E2 · where a real browser actually ends up ════════════════════════ */
  const page = await browser.newPage();
  const badStatus = [];
  page.on('response', (r) => { if (r.status() >= 400 && !/favicon/i.test(r.url())) badStatus.push(r.status() + ' ' + r.url()); });
  await page.goto(`${BASE}/`, { waitUntil: 'load' });
  /* the redirect is a meta-refresh + location.replace; give the navigation a
   * moment to actually commit rather than asserting on the door's own frame */
  await new Promise((r) => setTimeout(r, 600));
  const landed = await page.evaluate(`({
    url: location.pathname,
    xl: !!window.SwoobahXLRound,
    legacy: !!window.SwoobahRound,
    board: !!window.SwoobahBoardXL,
  })`);
  ok('E2', 'a real browser opening the default route ends on the XL BOARD, with no legacy round module in the page',
     landed.url.endsWith('/' + BOARD) && landed.xl && landed.board && !landed.legacy,
     `landed on ${landed.url} · SwoobahXLRound ${landed.xl} · SwoobahBoardXL ${landed.board} · legacy SwoobahRound ${landed.legacy}`,
     'the door failing to forward (CONTROL "deaddoor"), or forwarding to the retired page (CONTROL "legacydefault")');

  /* ═══ E3 · the leak detector on the default entry ═══════════════════════ */
  const live = await page.evaluate(DETECT);
  ok('E3', 'on the page a player actually reaches, NOTHING that reproduces the draw is public mid-round',
     !live.error && live.module === 'XL' && live.found.length === 0,
     live.error ? `ERROR: ${live.error}`
       : `module ${live.module} · phase ${live.phase} · ${live.found.length} leaked field(s)` +
         (live.found.length ? ' -> ' + live.found.map((f) => f.path + '=' + f.value).join(', ') : '') +
         ` · walked keys [${live.keys}]`,
     'the death dot, the server seed or the raw draw becoming readable before settle — and it is only a real check because CONTROL "detector" proves this same walker FINDS all three on the retired page');

  /* ═══ DETECTOR · the positive control, run EVERY time ═══════════════════
   * Not gated behind --control: a detector proven only when someone remembers
   * to ask is a detector that rots between runs. */
  const lp = await browser.newPage();
  await lp.goto(`${BASE}/${LEGACY}`, { waitUntil: 'load' });
  const leaked = await lp.evaluate(DETECT);
  const names = (leaked.found || []).map((f) => f.path.split('.').pop());
  const sawAllThree = ['survived', 'serverSeedHex', 'uNum'].every((k) => names.indexOf(k) >= 0);
  ok('DETECTOR', 'THE TEETH: the same walker, aimed at the retired page, FINDS the leak — all three fields, mid-round',
     !leaked.error && leaked.module === 'legacy' && sawAllThree,
     leaked.error ? `ERROR: ${leaked.error}`
       : `module ${leaked.module} · phase ${leaked.phase} · found ${leaked.found.length}: ` +
         leaked.found.map((f) => f.path + '=' + f.value).join(', '),
     'the walker looking in the wrong place, at the wrong depth, or after settle — in which case E3\'s green is green-by-blindness and means nothing. This is the assertion that makes E3 evidence rather than decoration.');
  await lp.close();

  /* ═══ E4 · the record is preserved, and labelled ════════════════════════ */
  const legacyOnDisk = existsSync(LEGACY) ? readFileSync(LEGACY, 'utf8') : '';
  const labelled = /RETIRED 2026-08-28/.test(legacyOnDisk) && /LEAKS ITS OWN OUTCOME/.test(legacyOnDisk);
  ok('E4', 'the retired build is kept on disk AND carries its own warning — retired, not deleted, and not silently dangerous',
     legacyOnDisk.length > 0 && labelled,
     `${LEGACY} ${legacyOnDisk.length} bytes · carries the RETIRED notice: ${labelled}`,
     'the page being deleted (the record of a certified build is lost) or the notice being dropped (the next reader finds a plausible-looking game with no sign it leaks)');

  /* ═══ E5 · no OTHER default-ish path reaches it ═════════════════════════ */
  const probes = ['/', '/index.html'];
  const results = [];
  for (const path of probes) {
    const body = await (await fetch(BASE + path)).text();
    results.push(`${path} -> ${LEGACY_SCRIPT.test(body) ? 'LEGACY' : 'door/board'}`);
  }
  const anyLegacy = results.some((r) => r.endsWith('LEGACY'));
  ok('E5', 'every conventional entry path resolves away from the retired build',
     !anyLegacy, results.join(' · '),
     'any of the conventional paths LOADING js/round.js again (a <script src>, not a mention of it)');

  /* ═══ E6 · THE PATH A HUMAN ACTUALLY USES ══════════════════════
   * HANDOFF says "open it by double-clicking" — that is `file://`, not `http://`,
   * and E1-E5 all ran over the server. The two are not the same environment: a
   * `fetch()` of the map JSON would be blocked under file:// while passing every
   * http assertion above. (It is not fetched — `js/boardxl-map.js` is a plain
   * <script> — but "it is not fetched" is a claim, and this is the measurement.)
   * A door that only forwards over http would send every double-click straight
   * back to the retired build's old habits. */
  const fp = await browser.newPage();
  const fileErrs = [];
  fp.on('pageerror', (e) => fileErrs.push(String(e).slice(0, 120)));
  /* A CONTROL THAT CANNOT REACH AN ASSERTION LEAVES THAT ASSERTION UNPROVEN.
   * Every other control here works by mutating the bytes the SERVER hands out —
   * and E6 deliberately bypasses the server, so `deaddoor` could not touch it.
   * When a rewriting control is active we therefore materialise the mutated door
   * as a SIBLING of the real one (the relative forward only resolves next to
   * boardxl.html) and point file:// at that. Nothing is written on an ordinary
   * run, and the finally block removes it either way. */
  let filePath = join(process.cwd(), DOOR);
  if (CTL && CTL.rewrite) {
    filePath = join(process.cwd(), CONTROL_DOOR);
    writeFileSync(filePath, CTL.rewrite(readFileSync(join(process.cwd(), DOOR), 'utf8')), 'utf8');
    controlDoorWritten = true;
  }
  const fileUrl = pathToFileURL(filePath).href;
  await fp.goto(fileUrl, { waitUntil: 'load' });
  await new Promise((r) => setTimeout(r, 800));
  const viaFile = await fp.evaluate(`({
    path: location.pathname,
    xl: !!window.SwoobahXLRound,
    board: !!window.SwoobahBoardXL,
    legacy: !!window.SwoobahRound,
  })`);
  ok('E6', 'double-clicking the door (file://, no server at all) also lands on the XL board, with the board module live',
     /boardxl\.html$/.test(viaFile.path) && viaFile.xl && viaFile.board && !viaFile.legacy && fileErrs.length === 0,
     `from ${fileUrl}
          landed on ${viaFile.path} · SwoobahXLRound ${viaFile.xl} · SwoobahBoardXL ${viaFile.board} · legacy ${viaFile.legacy} · page errors ${fileErrs.length}` +
       (fileErrs.length ? ' -> ' + fileErrs.join(' | ') : ''),
     'the forward working over http but not file:// (a relative meta-refresh that resolves wrong, or the board needing a fetch() that file:// forbids) — which would leave every double-click on a page that goes nowhere');
  await fp.close();

  /* ═══ housekeeping ═════════════════════════════════════════════════════ */
  if (badStatus.length) {
    failed += 1; redSet.push('E0');
    console.log(`  FAIL  E0        no failed requests on the default entry\n          ${badStatus.join(' · ')}`);
  }

  /* ── the verdict ───────────────────────────────────────────────────────── */
  const missing = PLANNED.filter((id) => !ran.has(id));
  console.log(`\n  ${ran.size} of ${PLANNED.length} planned assertions ran · ${passed} passed · ${failed} failed`);
  if (missing.length) console.log(`  NOT RUN: ${missing.join(', ')} — a run that skipped an assertion is not a green run.`);

  if (CONTROL) {
    if (!mutationApplied && CTL.route === undefined && CTL.rewrite === undefined) {
      /* the `detector` control injects nothing — it is the positive control and
       * is expected to leave the tree alone */
    } else if (!mutationApplied) {
      console.log(`\n  CONTROL "${CONTROL}" NEVER APPLIED — the anchor did not match. The control proves nothing.`);
      process.exit(1);
    }
    const expected = CTL.breaks.split(',');
    if (CONTROL === 'detector') {
      console.log(`\n  CONTROL "detector" is the POSITIVE control: it runs on every ordinary run too (see DETECTOR above).`);
      process.exit(failed === 0 ? 0 : 1);
    }
    const hit = expected.filter((e) => redSet.includes(e));
    const red = failed > 0 && hit.length > 0;
    console.log(`\n  CONTROL "${CONTROL}" — ${red ? 'RED as required' : 'DID NOT GO RED — THE GATE HAS NO TEETH HERE'}` +
                `\n  red set: [${redSet.join(',')}] · aimed at: [${expected.join(',')}] · hit: [${hit.join(',')}]`);
    process.exit(red ? 0 : 1);
  }

  console.log(failed === 0 && missing.length === 0 ? '\n  all green\n' : '\n  NOT GREEN\n');
  process.exit(failed === 0 && missing.length === 0 ? 0 : 1);
} catch (e) {
  console.error('\n  GATE ERROR:', e && e.stack || e);
  process.exit(1);
} finally {
  if (browser) await browser.close().catch(() => {});
  if (controlDoorWritten) { try { unlinkSync(join(process.cwd(), CONTROL_DOOR)); } catch {} }
  server.close();
}
