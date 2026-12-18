import json, os, sys
seq = json.load(open(sys.argv[1]))
out = sys.argv[2]
html = r'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>SWOOBAH MAN · SOUND AUDITION (r4b)</title>
<style>
  :root { color-scheme: dark; }
  body { margin: 0; background: #08070b; color: #d8d6e0; font: 14px/1.5 ui-monospace, "Cascadia Mono", Menlo, Consolas, monospace; }
  main { max-width: 760px; margin: 0 auto; padding: 24px 16px 48px; }
  h1 { font-size: 15px; letter-spacing: .16em; margin: 0 0 4px; }
  p { color: #b9b4c8; margin: 0 0 14px; }
  .k { font-size: 11px; letter-spacing: .14em; color: #6c6880; margin: 22px 0 8px; }
  .row { display: flex; align-items: center; gap: 12px; padding: 6px 0; border-bottom: 1px solid #1a1722; }
  .row span { color: #8f8aa3; font-size: 12.5px; }
  button { font: inherit; letter-spacing: .1em; color: #d8d6e0; background: #16131d; border: 1px solid #2e2a3a;
    border-radius: 4px; padding: 0 14px; min-height: 44px; min-width: 150px; cursor: pointer; text-align: left; }
  button:active { transform: scale(.96); }
  button:focus-visible { outline: 2px solid #00f0ff; outline-offset: 2px; }
  #sw[aria-pressed=false] { color: #6c6880; text-decoration: line-through; }
  #now { color: #ffd166; min-height: 1.5em; }
</style>
</head>
<body>
<main>
  <h1>SWOOBAH MAN · SOUND AUDITION</h1>
  <p>Every sound is synthesised live by <code>xlsfx.js</code> next to this page, a byte copy of the file the game loads. Nobody who built it could hear it: judge it on a phone speaker and on headphones, at the volume you would play at.</p>
  <div class="row"><button id="sw" type="button" aria-pressed="true">SOUND</button><span>on/off, the same switch as the game (N key there)</span></div>
  <div id="now" aria-live="polite"></div>
  <div class="k">ONE CUE</div>
  <div id="cues"></div>
  <div class="k">IN CONTEXT</div>
  <div class="row"><button type="button" id="dots">DOTS 8/S</button><span>the dot tick at 8 per second for 5 s: does it tire the ear?</span></div>
  <div class="row"><button type="button" id="cash">ROUND · CASH</button><span>a real bot round (15 s): commit, dots, a fake warden, rope, cash-out</span></div>
  <div class="row"><button type="button" id="catch">ROUND · CATCH</button><span>a real bot round (18 s): strikes, rope, the lunge, the catch, then silence</span></div>
</main>
<script src="xlsfx.js"></script>
<script>
(function () {
  var X = window.SwoobahXLSfx, SEQ = __SEQ__, timers = [];
  var CUES = [
    ['playStart', 'ROUND START', 'commit: a lantern hatch and an open fifth, once'],
    ['playDot', 'DOT', 'one pellet; four near-identical pitches in a fixed cycle'],
    ['playPower', 'POWER PELLET', 'a lava breath swelling up, no chime'],
    ['playRopeDrop', 'ROPE DROP', 'hemp sliding down, then a wooden knock'],
    ['playRopeLive', 'ROPE LIVE', 'one brass lantern bell'],
    ['playCashout', 'CASH-OUT', 'the only bloom; identical for every amount'],
    ['playStrike', 'GHOST STRIKE', 'a padded body blow, no sting'],
    ['playStep', 'WARDEN STEP', 'stone footfall; identical for a fake and a real approach'],
    ['playSearch', 'WARDEN SEARCH', 'a low held breath while he looks'],
    ['playLunge', 'WARDEN LUNGE', 'one air rush'],
    ['playCatch', 'CATCH', 'one impact, a hard stop, then silence'],
    ['playWithdraw', 'WARDEN WITHDRAW', 'the air settling; no relief motif']];
  var sw = document.getElementById('sw'), now = document.getElementById('now');
  function stop() { while (timers.length) clearTimeout(timers.pop()); now.textContent = ''; }
  function play(name, label) { if (!X.on()) return; X.unlock(); X[name](); now.textContent = label; }
  function run(list, label) {
    stop(); if (!X.on()) return; X.unlock(); now.textContent = label;
    list.forEach(function (e) { timers.push(setTimeout(function () { if (X.on()) X[e[1]](); }, e[0] * 1000)); });
    timers.push(setTimeout(function () { now.textContent = ''; }, list[list.length - 1][0] * 1000 + 1200));
  }
  var box = document.getElementById('cues');
  CUES.forEach(function (c) {
    var r = document.createElement('div'), b = document.createElement('button'), s = document.createElement('span');
    r.className = 'row'; b.type = 'button'; b.textContent = c[1]; s.textContent = c[2];
    b.addEventListener('click', function () { play(c[0], c[1]); });
    r.appendChild(b); r.appendChild(s); box.appendChild(r);
  });
  var dots = []; for (var i = 0; i < 40; i++) dots.push([i * 0.125, 'playDot']);
  document.getElementById('dots').addEventListener('click', function () { run(dots, 'DOTS 8/S'); });
  document.getElementById('cash').addEventListener('click', function () { run(SEQ.cash, 'ROUND · CASH'); });
  document.getElementById('catch').addEventListener('click', function () { run(SEQ.catch, 'ROUND · CATCH'); });
  sw.setAttribute('aria-pressed', String(X.on()));
  sw.addEventListener('click', function () { var on = X.toggle(); sw.setAttribute('aria-pressed', String(on)); if (!on) stop(); });
})();
</script>
</body>
</html>
'''
html = html.replace('__SEQ__', json.dumps(seq, separators=(',', ':')))
open(out, 'w', encoding='utf-8', newline='\n').write(html)
print(len(html.encode()))
