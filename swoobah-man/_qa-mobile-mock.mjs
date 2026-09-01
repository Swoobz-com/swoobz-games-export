/* PORTRAIT MOCK — three touch-control treatments on the REAL board.
 *
 *   node _qa-mobile-mock.mjs            (needs `node serve.mjs 5188` running)
 *
 * Not a gate and not a build: it injects CSS + an overlay into the LIVE page in
 * a throwaway browser tab and photographs the result. No project file changes.
 * The point is to decide the control grammar from real captures rather than from
 * prose — `mobile-portrait-ui` says judge on REAL rendered captures, because
 * headless lies and a mock on a broken layout lies twice.
 *
 * All three variants ALSO apply the portrait layout the skill asks for, because
 * bolting controls onto the current layout would be measuring the wrong thing:
 *   · board FULL-BLEED, flush to both edges
 *   · dev keyboard legend hidden (a phone has no keyboard)
 *   · slim text-only money strip at the bottom, no boxed wells
 *   · controls FLOAT over the scene — no panel plank
 */

import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = 'http://127.0.0.1:' + (process.argv[2] || '5188') + '/boardxl.html';
const OUT = 'output/rope-preview/';

/* The portrait layout every variant sits on. Presentation only, injected. */
const LAYOUT = `
  /* display:flex + flex:1 on #stage was still parking the board a third of
   * the way down and splitting the screen with a black gap. Let it flow. */
  #stage { padding: 0 !important; display: block !important; flex: 0 0 auto !important; }
  .wrap, body { display: block !important; }
  canvas { border-radius: 0 !important; box-shadow: none !important; width: 100vw !important; height: auto !important; margin: 0 !important; display: block !important; }
  header { padding: 10px 12px !important; }
  header .sub, header .stats { display: none !important; }
  footer { position: fixed !important; left: 0; right: 0; bottom: 0; z-index: 40;
           background: linear-gradient(180deg, rgba(11,10,14,0) 0%, rgba(11,10,14,.86) 38%, rgba(11,10,14,.97) 100%) !important;
           border: 0 !important; padding: 0 !important; }
  /* The WHOLE old footer goes, not just the dev legend: the first mock left the
   * old HUD bleeding through behind the new one and Tim had to look past it. */
  footer > * { display: none !important; }
`;

/* Each variant is the SAME money strip + a different control treatment. */
const STRIP = `
  <div id="mk-strip">
    <div><b>BALANCE</b><span>1000.00</span></div>
    <div><b>METER</b><span>0.000x</span></div>
    <div><b>WORTH</b><span>0.00</span></div>
  </div>`;

const CSS_COMMON = `
  #mk { position: fixed; inset: 0; z-index: 60; pointer-events: none;
        font: 500 12px/1.2 "Geist", ui-sans-serif, system-ui, sans-serif; color: #e9edf5; }
  #mk-strip { position: absolute; left: 0; right: 0; bottom: 0; height: 46px;
              display: flex; align-items: center; justify-content: space-around;
              background: linear-gradient(180deg, rgba(11,10,14,.0), rgba(11,10,14,.92) 60%); }
  #mk-strip div { display: flex; flex-direction: column; align-items: center; gap: 2px; }
  #mk-strip b { font-size: 9px; letter-spacing: .12em; color: #8b93a7; font-weight: 500; }
  #mk-strip span { font-size: 14px; color: #ffd166; font-variant-numeric: tabular-nums; }
  .mk-round { position: absolute; border-radius: 50%; display: grid; place-items: center;
              background: rgba(18,16,22,.62); border: 1px solid rgba(255,255,255,.16);
              backdrop-filter: blur(3px); color: #e9edf5; }
`;

const VARIANTS = {
  /* D · TIM'S LAYOUT (2026-08-30). The slot grammar puts the money strip at the
   *     BOTTOM, and that is right for a slot: the thumb only visits SPIN now and
   *     then. This is a WALKING game — the thumb sits on the direction control
   *     for the whole round, so anything under it is hidden by a hand for the
   *     entire time it matters. So the rule inverts: RARE controls (bet, PLAY,
   *     money) go TOP where the meter already lives; the thumb zone carries ONLY
   *     the thing the thumb is for. */
  topbet: {
    label: 'D - bet + money at the TOP, only the pad below',
    css: `
      #mk-top { position: absolute; left: 0; right: 0; top: 44px;
                background: linear-gradient(180deg, rgba(11,10,14,.94), rgba(11,10,14,.72) 70%, rgba(11,10,14,0));
                padding: 10px 14px 18px; pointer-events: auto; }
      #mk-money { display: flex; justify-content: space-between; margin-bottom: 12px; }
      #mk-money div { display: flex; flex-direction: column; gap: 2px; }
      #mk-money b { font-size: 9px; letter-spacing: .12em; color: #8b93a7; font-weight: 500; }
      #mk-money span { font-size: 15px; color: #ffd166; font-variant-numeric: tabular-nums; }
      #mk-bet { display: flex; align-items: center; gap: 10px; }
      #mk-bet .st { width: 44px; height: 44px; border-radius: 12px; font-size: 20px;
                    background: rgba(255,255,255,.07); border: 1px solid rgba(255,255,255,.16);
                    display: grid; place-items: center; color: #e9edf5; }
      #mk-bet .amt { flex: 1; text-align: center; font-size: 17px; color: #ffd166;
                     font-variant-numeric: tabular-nums; }
      #mk-bet .go { height: 44px; padding: 0 22px; border-radius: 12px; font-size: 13px;
                    letter-spacing: .12em; color: #061417; background: #7ef7ff;
                    display: grid; place-items: center; font-weight: 600; }
      #mk-pad { position: absolute; left: 50%; transform: translateX(-50%); bottom: 40px;
                width: 210px; height: 210px; pointer-events: auto; }
      #mk-pad .arm { position: absolute; width: 70px; height: 70px; border-radius: 18px;
                     background: rgba(18,16,22,.5); border: 1px solid rgba(255,255,255,.13);
                     display: grid; place-items: center; font-size: 22px; color: #cfd6e4; }
      #mk-pad .up{left:70px;top:0} #mk-pad .dn{left:70px;top:140px}
      #mk-pad .lf{left:0;top:70px} #mk-pad .rt{left:140px;top:70px}
      #mk-hint { position: absolute; left: 0; right: 0; bottom: 262px; text-align: center;
                 font-size: 11px; letter-spacing: .1em; color: rgba(233,237,245,.45); }
      #mk-strip { display: none; }
    `,
    html: `
      <div id="mk-top">
        <div id="mk-money">
          <div><b>BALANCE</b><span>1000.00</span></div>
          <div><b>METER</b><span>0.000x</span></div>
          <div><b>WORTH</b><span>0.00</span></div>
        </div>
        <div id="mk-bet">
          <div class="st">&#8722;</div><div class="amt">10.00</div><div class="st">+</div>
          <div class="go">PLAY</div>
        </div>
      </div>
      <div id="mk-hint">SWIPE TO TURN</div>
      <div id="mk-pad">
        <div class="arm up">&#9650;</div><div class="arm lf">&#9664;</div>
        <div class="arm rt">&#9654;</div><div class="arm dn">&#9660;</div>
      </div>`,
  },

  /* A · SWIPE + a floating thumb-pad. The pad is the affordance; the swipe is
   *     the fast path. Four 62px arms = 62 CSS px each, above the 44 floor. */
  swipepad: {
    label: 'A · swipe + floating pad',
    css: `
      #mk-pad { position: absolute; left: 50%; transform: translateX(-50%); bottom: 74px;
                width: 186px; height: 186px; pointer-events: auto; }
      #mk-pad .arm { position: absolute; width: 62px; height: 62px; border-radius: 16px;
                     background: rgba(18,16,22,.55); border: 1px solid rgba(255,255,255,.14);
                     display: grid; place-items: center; font-size: 20px; color: #cfd6e4; }
      #mk-pad .up{left:62px;top:0} #mk-pad .dn{left:62px;top:124px}
      #mk-pad .lf{left:0;top:62px} #mk-pad .rt{left:124px;top:62px}
      #mk-hint { position: absolute; left: 0; right: 0; bottom: 272px; text-align: center;
                 font-size: 11px; letter-spacing: .1em; color: rgba(233,237,245,.5); }
      #mk-play { right: 16px; bottom: 132px; width: 72px; height: 72px; font-size: 12px;
                 letter-spacing: .1em; color: #7ef7ff; border-color: rgba(126,247,255,.5); }
    `,
    html: `
      <div id="mk-hint">SWIPE TO TURN</div>
      <div id="mk-pad">
        <div class="arm up">&#9650;</div><div class="arm lf">&#9664;</div>
        <div class="arm rt">&#9654;</div><div class="arm dn">&#9660;</div>
      </div>
      <div class="mk-round" id="mk-play">PLAY</div>`,
  },

  /* B · HOLD-AND-DRAG THUMBSTICK — Tim's first idea, drawn honestly: a stick
   *     that appears where the thumb lands. Shown mid-drag so the "hold" is
   *     visible, which is exactly the part this game's movement never uses. */
  stick: {
    label: 'B · hold-and-drag stick',
    css: `
      #mk-stick { position: absolute; left: 92px; bottom: 128px; width: 150px; height: 150px;
                  border-radius: 50%; border: 2px solid rgba(255,255,255,.16);
                  background: radial-gradient(circle, rgba(18,16,22,.55), rgba(18,16,22,.28)); }
      #mk-knob { position: absolute; left: 96px; bottom: 190px; width: 66px; height: 66px;
                 border-radius: 50%; background: rgba(233,237,245,.82);
                 box-shadow: 0 6px 22px rgba(0,0,0,.55); }
      #mk-play { right: 16px; bottom: 132px; width: 82px; height: 82px; font-size: 13px;
                 letter-spacing: .1em; color: #7ef7ff; border-color: rgba(126,247,255,.5); }
    `,
    html: `<div id="mk-stick"></div><div id="mk-knob"></div>
           <div class="mk-round" id="mk-play">PLAY</div>`,
  },

  /* C · BIG BUTTONS — Tim's second idea. Four large arms hugging the bottom,
   *     each 88px, the most reliable target and the most screen it costs. */
  bigbuttons: {
    label: 'C · big buttons',
    css: `
      #mk-big { position: absolute; left: 0; right: 0; bottom: 58px; height: 200px; }
      #mk-big .arm { position: absolute; width: 88px; height: 88px; border-radius: 22px;
                     background: rgba(18,16,22,.6); border: 1px solid rgba(255,255,255,.18);
                     display: grid; place-items: center; font-size: 28px; color: #e9edf5; }
      #mk-big .up{left:calc(50% - 44px);top:0} #mk-big .dn{left:calc(50% - 44px);top:106px}
      #mk-big .lf{left:calc(50% - 148px);top:53px} #mk-big .rt{left:calc(50% + 60px);top:53px}
      #mk-play { right: 14px; bottom: 62px; width: 76px; height: 76px; font-size: 12px;
                 letter-spacing: .1em; color: #7ef7ff; border-color: rgba(126,247,255,.5); }
    `,
    html: `
      <div id="mk-big">
        <div class="arm up">&#9650;</div><div class="arm lf">&#9664;</div>
        <div class="arm rt">&#9654;</div><div class="arm dn">&#9660;</div>
      </div>
      <div class="mk-round" id="mk-play">PLAY</div>`,
  },
};

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
try {
  for (const [key, v] of Object.entries(VARIANTS)) {
    const p = await browser.newPage();
    await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
    await p.goto(BASE, { waitUntil: 'load' });
    await p.waitForFunction('window.BOARD_XL_READY === true', { timeout: 30000 }).catch(() => {});
    await new Promise((r) => setTimeout(r, 700));
    await p.evaluate(`(function(){
      const s = document.createElement('style');
      s.textContent = ${JSON.stringify(LAYOUT + CSS_COMMON + v.css)};
      document.head.appendChild(s);
      const d = document.createElement('div');
      d.id = 'mk';
      d.innerHTML = ${JSON.stringify(v.html + STRIP)};
      document.body.appendChild(d);
      window.dispatchEvent(new Event('resize'));
    })()`);
    await new Promise((r) => setTimeout(r, 500));
    await p.screenshot({ path: `${OUT}MOCK-${key}.png` });
    console.log(`  wrote ${OUT}MOCK-${key}.png   ${v.label}`);
    await p.close();
  }
} finally {
  await browser.close().catch(() => {});
}
