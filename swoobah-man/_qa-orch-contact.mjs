/* Tim: "the game doesn't function well and when a monster hits me i don't die."
 *
 * Two questions, and they are different:
 *   1. Does hunter contact DO anything at all? (§4 says stun, never death — but
 *      a stun that does not visibly happen is indistinguishable from a bug.)
 *   2. Does the game otherwise respond — input, dots, the ladder, the GATE? */
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, args: ['--no-sandbox'],
});
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
const errs = [];
p.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
await p.goto(`http://127.0.0.1:${process.argv[2] || '5188'}/`, { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 500));

const out = await p.evaluate(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  document.getElementById('cta').click();
  await sleep(400);
  const S = SwoobahGame.state();
  const T = window.SwoobahTables;
  /* stunFrames is on the GAME STATE, not on player — and contact during the
   * READY countdown does nothing because nothing is moving yet. Get into play
   * properly first, and eat some dots so the ladder is genuinely live. */
  let guard = 0;
  while (S.phase !== 'play' && guard++ < 600) SwoobahGame.tick(S);
  const dirsWarm = ['left','up','right','down'];
  for (let k = 0; k < 12; k++) { S.player.wantDir = dirsWarm[k % 4]; for (let i = 0; i < 14; i++) SwoobahGame.tick(S); }

  /* Walk the player ONTO a hunter deliberately and watch what changes. */
  const h = S.hunters[0];
  const before = {
    phase: S.phase, roundPhase: S.round.phase.kind,
    rung: S.round.rung, stunFrames: S.stunFrames,
    playerTile: [S.player.col, S.player.row],
  };
  // teleport the hunter onto the player's tile — the engine decides what happens
  h.col = S.player.col; h.row = S.player.row;
  h.x = S.player.x; h.y = S.player.y;
  let stunPeak = 0, contactFrame = -1, tileAtContact = null;
  for (let f = 0; f < 90; f++) {
    SwoobahGame.tick(S);
    if (S.stunFrames > stunPeak) { stunPeak = S.stunFrames; if (contactFrame < 0) { contactFrame = f; tileAtContact = [S.player.col, S.player.row]; } }
  }
  const stunKeys = ['stunFrames'];

  /* Does normal play still work? drive and count dots. */
  const rung0 = S.round.rung;
  const dirs = ['left', 'up', 'right', 'down'];
  for (let k = 0; k < 40; k++) {
    S.player.wantDir = dirs[k % 4];
    for (let i = 0; i < 12; i++) SwoobahGame.tick(S);
  }
  return {
    before, contactFrame,
    CONTACT_STUNNED: stunPeak > 0,
    stunPeakFrames: stunPeak,
    stunFramesRemaining: S.stunFrames,
    knockedBackTo: tileAtContact,
    deathOnContact: S.phase === 'dying' || S.phase === 'over',
    stillAlive: S.phase,
    rungClimbed: S.round.rung - rung0,
    roundPhase: S.round.phase.kind,
    tunables: T && T.TIMING ? Object.fromEntries(Object.entries(T.TIMING).filter(([k]) => /stun|knock|contact/i.test(k))) : null,
  };
});
await b.close();
console.log(JSON.stringify({ ...out, pageErrors: errs }, null, 1));
