// qa-hype-match: ONE real VERSUS CPU match against YOUR OWN dev server, to see the hype pass fire (Tim 2026-10-12). Real headful Chrome,
// trusted clicks (scripts/lib/syncDriver.mjs runSession). Prints every announcer / hype cue the engine scheduled, in order, with its time
// relative to the pick, and writes the whole log as JSON.
//
//   node scripts/qa-hype-match.mjs --port 5365 [--fighter "SORA YARI"] [--out <file.json>]
//
// Exit 0: the pick's name callout, ROUND ONE, FIGHT and at least two different hit files were scheduled. 1: one of them was not. 2: could not run.
import fs from 'node:fs';
import { launchBrowser, parseArgs, runSession } from './lib/syncDriver.mjs';

const args = parseArgs(process.argv.slice(2), { port: '5365', fighter: 'SORA YARI', out: null, exchanges: '14' });
let browser;
try {
  browser = await launchBrowser();
  const s = await runSession(browser, { port: Number(args.port), fighterName: args.fighter, maxExchanges: Number(args.exchanges), calibrate: false, log: () => undefined });
  const log = [...s.cueLog].sort((a, b) => a.intendedPerf - b.intendedPerf);
  const pick = log.find((e) => /\/confirm#/.test(e.cueId));
  const t0 = pick ? pick.intendedPerf : log[0]?.intendedPerf ?? 0;
  const interesting = log.filter((e) => e.kind === 'voice' || /hype|confirm|name|pickTick|commitChime|roundBanner|fightBanner/.test(`${e.cueId} ${e.voice}`) || e.kind === 'contact');
  for (const e of interesting) console.log(`${String(Math.round(e.intendedPerf - t0)).padStart(7)} ms  ${e.kind.padEnd(8)} ${e.cueId.padEnd(34)} ${e.disposition.padEnd(10)} ${e.via.padEnd(6)} ${e.voice}`);
  const hits = new Set(log.filter((e) => e.kind === 'contact' && /universal|hype\/hit/.test(e.voice)).map((e) => e.voice));
  const has = (re) => log.some((e) => re.test(e.voice) && e.disposition !== 'no-asset');
  const checks = {
    nameOnPick: has(/hype\/name-/),
    pickSlam: has(/hype\/pickSlam-/),
    roundOne: has(/hype\/round1-/),
    fight: has(/hype\/fight-/),
    hitsRotate: hits.size >= 2,
  };
  console.log(`\nexchanges ${s.exchanges.length}, cues ${log.length}, distinct hit files ${hits.size}: ${[...hits].join(', ')}`);
  console.log(JSON.stringify(checks));
  if (args.out) fs.writeFileSync(args.out, JSON.stringify({ checks, exchanges: s.exchanges.length, pageErrors: s.pageErrors ?? [], cueLog: log }, null, 1));
  await browser.close();
  process.exit(Object.values(checks).every(Boolean) ? 0 : 1);
} catch (e) {
  console.error(`could not run: ${e && e.message}`);
  try {
    await browser?.close();
  } catch {
    // ignore
  }
  process.exit(2);
}
