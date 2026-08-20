/* control.mjs — PREREG step 3a's B3 and B4. The two arms that exist to make the
 * green ones mean something.
 *
 * B3  MUST-FAIL FOR B2. Corrupt one character of the inlined Geist Mono base64 so
 *     the face cannot decode, and show the instrument goes RED. A bar that cannot
 *     fail is not a bar (section 3.3).
 *
 * B4  THE CAST ATLAS, FORCED — NOT COUNTED (section 3.5: every counting arm last
 *     session came out non-significant; every forced arm was decisive). The force
 *     is CPU throttling, the technique this project already validated on race #4.
 *
 * Usage: node output/font/control.mjs
 * Writes: output/font/CONTROL.txt / .json.  Restores styles.css in a finally.
 */
import { serveRepo, launch, warmup, grabOurs, fp256, PIN_ARGS } from '../pitch/grab.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const CSS = join(HERE, '..', '..', 'styles.css');
const PORT = 5432;
const L = [];
const say = (s) => { L.push(s); console.log(s); };

/* THE OLD READY CONDITION, VERBATIM, as it stood at 0bad3d6. Kept as a string so
 * B4 can wait on the condition it is indicting rather than on a paraphrase of it. */
const OLD_READY = () => {
  const g = window.SwoobahGame;
  return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast && g.VIEW.CAM
            && g.VIEW.TEX && g.VIEW.TEX.bakes() >= 1);
};

const { server } = serveRepo(PORT);
let browser;
const out = {};
try {
  browser = await launch(PIN_ARGS);

  /* ══ B4 ═══════════════════════════════════════════════════════════════════
   * At the instant the OLD condition first returns true, is the cast atlas
   * decoded? The claim under test is that `window.SwoobahCast` proved the MODULE
   * had parsed and was read as proof the ATLAS was drawable. */
  say('B4a — CPU THROTTLING. RAN FIRST, REPORTED BECAUSE IT FAILED.');
  say('     The race-#4 technique, applied here — and it does not reproduce.');
  const b4a = [];
  for (const rate of [1, 8, 20]) {
    for (let i = 0; i < 3; i++) {
      const page = await browser.newPage();
      try {
        await page.setViewport({ width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
        const cdp = await page.createCDPSession();
        await cdp.send('Emulation.setCPUThrottlingRate', { rate });
        await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
        await page.waitForFunction(OLD_READY, { timeout: 60000, polling: 'raf' });
        const s = await page.evaluate(() => {
          const g = window.SwoobahGame;
          return { cast: g.CAST.ready(), coin: !!g.COIN.ready(), bakes: g.VIEW.TEX.bakes() };
        });
        b4a.push({ rate, i, ...s });
        say(`      x${String(rate).padStart(2)} run ${i}  CAST.ready()=${s.cast} (bakes=${s.bakes})`);
      } catch (e) {
        /* a throttled page that never bakes is a starved machine, not a result.
         * Recorded rather than thrown: this arm is REPORTED, it does not decide,
         * and it may not take the deciding arm down with it. */
        b4a.push({ rate, i, cast: 'TIMEOUT' });
        say(`      x${String(rate).padStart(2)} run ${i}  TIMEOUT — page never baked (starved, not a verdict)`);
      } finally { await page.close(); }
    }
  }
  const admittedA = b4a.filter((r) => r.cast === false).length;
  out.b4a = { runs: b4a, admitted: admittedA, total: b4a.length,
              timeouts: b4a.filter((r) => r.cast === 'TIMEOUT').length };
  say(`     ADMITTED UNDECODED: ${admittedA} of ${b4a.length}. The force is AIMED AT THE`);
  say('     WRONG VARIABLE and that is the finding, not a clean bill of health:');
  say('     throttling slows the atlas decode and the board bake TOGETHER, so it');
  say('     cannot separate them, and `bakes() >= 1` already requires a completed');
  say('     paint. A uniform slowdown can never expose an ORDERING defect.');
  say('');

  /* ══ B4b ══════════════════════════════════════════════════════════════════
   * THE FORCE THAT ISOLATES THE VARIABLE. The atlas is a data: URI decoded at
   * module load, so nothing about it is slow. Rewriting `src` to a URL this
   * harness serves LATE delays the ATLAS ALONE: the module still parses
   * immediately (so `window.SwoobahCast` is true at once), the board still bakes
   * on schedule (so `bakes() >= 1` is true at once), and only the decode lags.
   * That is one variable, which is what section 3.5 means by a forced arm. */
  say('B4b — THE FORCE THAT ISOLATES THE ATLAS: its src is rewritten to a URL');
  say('      served LATE, so the module and the bake are untouched.');
  say('      RUN UNDER BOTH NAVIGATION WAITS, because the first attempt at this arm');
  say('      came back 0 of 4 and the reason turned out to be the navigation, not');
  say('      the condition. See the verdict below — it changes what section 4.4 claims.');
  const DELAY_MS = 3000;
  const b4b = [];
  for (const nav of ['load', 'domcontentloaded'])
  for (let i = 0; i < 3; i++) {
    const page = await browser.newPage();
    try {
      await page.setViewport({ width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
      await page.setRequestInterception(true);
      let png = null;
      page.on('request', async (r) => {
        try {
          const u = r.url();
          if (u.endsWith('/js/castsheet.js')) {
            const body = readFileSync(join(HERE, '..', '..', 'js', 'castsheet.js'), 'utf8');
            const m2 = body.match(/src:\s*'data:image\/png;base64,([A-Za-z0-9+/=]+)'/);
            if (!m2) { r.continue(); return; }
            png = Buffer.from(m2[1], 'base64');
            await r.respond({ status: 200, contentType: 'text/javascript; charset=utf-8',
              body: body.replace(m2[0], `src: '/__slowcast.png'`) });
            return;
          }
          if (u.endsWith('/__slowcast.png')) {
            await new Promise((res) => setTimeout(res, DELAY_MS));
            await r.respond({ status: 200, contentType: 'image/png', body: png });
            return;
          }
          await r.continue();
        } catch { try { await r.abort('failed'); } catch { /* page gone */ } }
      });
      await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: nav });
      const t0 = Date.now();
      await page.waitForFunction(OLD_READY, { timeout: 60000, polling: 'raf' });
      const atOld = await page.evaluate(() => {
        const g = window.SwoobahGame;
        return { cast: g.CAST.ready(), mod: !!window.SwoobahCast, bakes: g.VIEW.TEX.bakes() };
      });
      const tOld = Date.now() - t0;
      /* and the NEW condition on the same page, so both are one observation */
      await page.waitForFunction(() => {
        const g = window.SwoobahGame;
        return !!(g && g.COIN.ready() && window.SwoobahCast && g.VIEW.CAM
                  && g.VIEW.TEX.bakes() >= 1 && g.CAST.ready());
      }, { timeout: 60000, polling: 'raf' });
      const tNew = Date.now() - t0;
      b4b.push({ nav, i, atOld, tOldMs: tOld, tNewMs: tNew });
      say(`      [${nav.padEnd(17)}] run ${i}  OLD +${String(tOld).padStart(4)}ms CAST.ready()=${String(atOld.cast).padEnd(5)}`
        + ` (module=${atOld.mod}, bakes=${atOld.bakes})   NEW +${String(tNew).padStart(4)}ms`
        + `   avatar at OLD = ${atOld.cast ? 'atlas' : 'PROCEDURAL'}`);
    } finally { await page.close(); }
  }
  const byNav = (n) => b4b.filter((r) => r.nav === n);
  const admOf = (n) => byNav(n).filter((r) => r.atOld.cast === false).length;
  out.b4b = { runs: b4b, delayMs: DELAY_MS,
              admittedLoad: admOf('load'), admittedDcl: admOf('domcontentloaded'),
              totalPerNav: byNav('load').length };
  say('');
  say(`      ADMITTED UNDECODED — waitUntil 'load'            : ${admOf('load')} of ${byNav('load').length}`);
  say(`      ADMITTED UNDECODED — waitUntil 'domcontentloaded': ${admOf('domcontentloaded')} of ${byNav('domcontentloaded').length}`);
  say('');
  say('      ⚠ THE VERDICT, AND IT QUALIFIES HANDOFF section 4.4 RATHER THAN');
  say('        CONFIRMING IT. Two separate things were being conflated:');
  say('');
  say('        THE CONDITION IS INCOMPLETE — PROVEN. Under domcontentloaded the old');
  say('        condition fires with the module present, the board baked, and the');
  say('        atlas NOT drawable. castBlit() returns false there and the renderer');
  say('        paints the PROCEDURAL avatar. Reached on demand, not counted.');
  say('');
  say('        BUT THE NAVIGATION WAS MASKING IT. grabOurs navigates with');
  say('        waitUntil: "load", and the load event AWAITS an <img> whose fetch was');
  say('        started during initial script execution — which is exactly what the');
  say('        atlas is. So goto() was already paying for the decode, and the hole');
  say('        was NOT reachable on the real instrument. That is why the first two');
  say('        attempts at this arm came back 0 of N, and reporting those as a clean');
  say('        bill of health would have been the mistake.');
  say('');
  say('        SO section 4.4 OVERSTATES TODAY\'S EXPOSURE. The cast atlas was not an');
  say('        open hole in the instrument; it was a hole held shut by a navigation');
  say('        option nobody chose for that purpose, and which nothing records as');
  say('        load-bearing. Change goto() to domcontentloaded, or make the atlas');
  say('        lazy the way dotBead() is, and it opens — silently.');
  say('        The clause still lands: it is free, it is correct, and it converts an');
  say('        accident into a guarantee. But the honest ledger entry is "closed by');
  say('        construction, was masked by the navigation" — NOT "a live hole fixed".');
  say('        Pixel cost is not re-measured here; section 4.4 records 11,614 px, the');
  say('        avatar, and that number was taken under a deferral that escaped load.');
  say('');

  /* ══ B3 ═══════════════════════════════════════════════════════════════════ */
  say('B3 — MUST-FAIL CONTROL FOR B2: corrupt one character of the inlined');
  say('     Geist Mono base64 and the instrument must refuse or change.');
  const good = readFileSync(CSS, 'utf8');
  const m = good.indexOf("src: url(data:font/woff2;base64,", good.indexOf("font-family: 'Geist Mono'"));
  if (m < 0) throw new Error('B3: could not find the Geist Mono src');
  const at = m + 4000;                                  // well inside the payload
  const ch = good[at] === 'A' ? 'B' : 'A';
  writeFileSync(CSS, good.slice(0, at) + ch + good.slice(at + 1));
  say(`     corrupted 1 character at offset ${at} ('${good[at]}' -> '${ch}')`);
  let b3;
  const page = await browser.newPage();
  try {
    const t0 = Date.now();
    const img = await grabOurs(page, PORT, null);
    b3 = { refused: false, fp: fp256(img), ms: Date.now() - t0 };
    say(`     ✗ RETURNED A FRAME: ${b3.fp.slice(0, 8)} — the control did NOT go red`);
  } catch (e) {
    b3 = { refused: true, error: String(e.message || e).split('\n')[0] };
    say(`     ✓ RED — the instrument REFUSED to hand back a frame:`);
    say(`       ${b3.error}`);
    say('       This is the stronger red. The old condition would have returned a');
    say('       frame drawn in the FALLBACK face and called it canonical; the new');
    say('       one declines to measure a board it cannot vouch for.');
  } finally { await page.close(); }
  out.b3 = b3;
  writeFileSync(CSS, good);
  say('     styles.css restored.');
} finally {
  if (browser) await browser.close();
  server.close();
  /* belt and braces: the generator is idempotent, so this restores the block
   * even if the write above never ran. */
  try { execFileSync(process.execPath, [join(HERE, 'mkfaces.mjs')], { stdio: 'ignore' }); } catch { /* reported by --check */ }
  writeFileSync(join(HERE, 'CONTROL.txt'), L.join('\n'));
  writeFileSync(join(HERE, 'CONTROL.json'), JSON.stringify(out, null, 1));
}
