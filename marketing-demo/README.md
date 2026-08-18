# STANDOFF — playable demo for Vercel

A hosted, playable build of **STANDOFF** for showing people. Anyone can open the link and play; no
install, no login, no download.

---

## Deploy it in one go

You need [Node.js](https://nodejs.org) installed. From the project folder, run:

```bash
node marketing-demo/build-demo.mjs
```

That creates **`marketing-demo/out/`** — that folder *is* the website. Then either:

**Drag and drop** — go to <https://vercel.com/new>, drag the `out` folder onto the page. Done.

**Or from the terminal:**

```bash
cd marketing-demo/out
vercel deploy --prod
```

To see it locally before you publish anything:

```bash
node marketing-demo/preview.mjs      # then open http://localhost:5346
```

That preview runs it exactly the way Vercel will — same file serving, no shortcuts — so if it works
there it will work live.

**⛔ Opening `out/index.html` by double-clicking it does NOT work — it renders a blank page.** Vite
emits root-absolute paths (`/assets/index-*.js`), which under `file://` resolve to the drive root,
and the entry is a `type="module" crossorigin` script, which the browser blocks from a `file://`
origin (`origin 'null'`) regardless of the path. Measured in real Chrome: `#root` has 0 children and
the console carries two `blocked by CORS policy` errors. Use `preview.mjs`, or deploy it. Making
double-click work is possible but is a real change — relative `base` plus a classic (non-module)
bundle — not a config tweak.

---

## Before you publish — read this bit

**⚠ Check the size against your Vercel plan.** The demo is **178 MB**, nearly all of it fighter
animation video. Vercel caps how large a single deployment can be and the cap depends on your plan.
If the upload is rejected for size, don't work around it — tell the dev team. There are two known
ways to make it smaller (re-compressing the video, or shipping fewer fighters) and both are quick,
but they're a code change, not something to improvise at deploy time.

**There is no real money in this.** Every player starts with a **$1,000 practice balance** and there
is one button to reset it. Nothing connects to a payment system of any kind. It is safe to hand the
link to anyone.

**Do not describe it as a gambling product or quote a payout percentage** in any copy without
checking with the dev team first. The numbers on screen are real and calculated, and they should not
be paraphrased from memory.

---

## What's in the demo

| | |
|---|---|
| **Versus CPU** | A quick fight against the computer — three difficulty levels. Best thing to show first. |
| **Conquest** | The 10-stage campaign. Beat a boss and that boss becomes playable. This is the progression story. |
| **Vs Friend** | **Not in this demo.** See below. |

**How the game works, in one line:** both fighters secretly pick **Strike**, **Throw** or **Block** —
Strike beats Throw, Throw beats Block, Block beats Strike — and the winner lands a hit.

**Vs Friend is deliberately removed.** Real-time play between two people needs a live server holding
the two players together. Vercel hosts files, not a live server, so the mode could only ever fail
here. Rather than leave a button that spins forever in front of an audience, it's hidden. Everything
else is the full game. If you need to demo two-player, the dev team needs to host it differently —
ask, don't work around it.

---

## On a phone

**It works, but only in landscape** — turn the phone sideways. Held upright you get a "rotate your
device" screen. That is on purpose, not a bug: the fight needs a wide screen to be readable, and the
game safely pauses itself while the phone is upright rather than playing on without you.

The first screen loads in about **1.5 MB**, which is fast anywhere. Starting a fight then loads that
fighter's animations, around **25–30 MB**. On wifi that's seconds. **On mobile data it is a real
download** — if you're demoing at a venue, load it once on the venue wifi beforehand and leave the
tab open.

---

## Handy to know

- **Add `?dev=1` to the URL** and the campaign map gains buttons that unlock every stage and fighter
  instantly. Very useful for showing the full roster without playing for an hour. It does not touch
  money. **Don't put that URL in public material** — it lets anyone skip the progression.
- **Progress saves in the browser** it was played in, so your demo device keeps its unlocks.
- **Every redeploy gets its own URL**, so an old link keeps working after you publish a new build.
  Share the production link, not a preview one, if you want it to stay current.

---

## If something looks wrong

Take a screenshot, note the browser and whether it was phone or desktop, and send it to the dev
team — don't edit anything in `out/`. That folder is regenerated from scratch every build, so any
change made there is silently thrown away on the next one.

---

### For the dev team

`build-demo.mjs` differs from `npm run build` in three ways, each asserted at the end of the build
rather than assumed:

1. `VITE_STANDOFF_NO_RELAY=1` drops the VS FRIEND panel at build time. Verified by grepping the
   bundle for the panel's copy, with a positive control against `FightExperience.tsx` so a renamed
   string can't turn the check vacuous. The relay, transport and their 21 tests are untouched —
   moving to a Node host is a rebuild *without* the flag, not a revert. (`/fr-ws` still appears in
   the bundle: `fightProvider.ts` imports `WsTransport` at module scope, so ~1 kB of unreachable
   code remains. Unreachability is the property that matters, and it's what gets asserted.)
2. It prunes 29 dead two-fighter-prototype assets (78 MB) from the **copy**; `public/` is never
   touched. A full mobile playthrough of the pruned build returned **0 non-2xx responses**, which is
   the evidence they were dead.
3. It writes `vercel.json` into the deploy root. The SPA rewrite deliberately excludes any path
   containing a dot, mirroring `staticServer.ts`: a catch-all would turn a missing `.webm` into a
   200 `text/html` inside a `<video>`, which fails silently.

Measured on the demo build (emulated Pixel 7, cold cache): boot **1.49 MB** / 3.3 s, full match
**28.88 MB**, 0 non-2xx. Re-measure any time with
`node scripts/qa-mobile-payload.mjs --port 5346`.
