# Swoobz Vending — Vercel deploy folder

This folder is the complete, deployable game. Pure static: no build step, no dependencies,
no external network requests at runtime.

## Contents

```
index.html      entry point (favicon is an inline SVG data URI — no icon file needed)
styles.css      all styling (referenced as styles.css?v=4)
js/audio.js     WebAudio SFX, synthesized in code — no audio files (js/audio.js?v=2)
js/machine.js   game logic, shelves/legend/reveal/collection (js/machine.js?v=3)
vercel.json     static config: cleanUrls, cache + security headers
DEPLOY.md       this file
```

Nothing else is required. Verified: zero `url(...)` references in the CSS, zero image/audio/font
files, no `fetch`/`import`/`require` in the JS, fonts are system stacks only (`system-ui` /
`ui-monospace`). The only `http://` string in the whole site is the SVG namespace in the favicon.

## Deploy

Framework preset: **Other**. Build command: **none**. Output directory: **root of this folder**.

CLI, from inside `vercel-export/`:

```bash
npx vercel        # preview deploy
npx vercel --prod # production deploy
```

Dashboard: drag this folder onto vercel.com/new, or point a Git repo at it and set the
**Root Directory** to `vercel-export`. Leave build/install commands empty — there is no
`package.json` on purpose, so Vercel treats it as a static site instead of guessing a framework.

## Local check before deploying

```bash
npx serve .          # or: python -m http.server 8080
```

Open the root URL. Expect the machine to render, keypad A + 1/2/3 + OK to vend, and a clean console.

## Notes

- **Cache busting is manual.** `index.html` pins `styles.css?v=4`, `js/audio.js?v=2`,
  `js/machine.js?v=3`. If you edit a CSS/JS file, bump its `?v=` in `index.html` — otherwise
  returning players can hold a stale copy for up to an hour (the header set here).
- **Dev hooks** (`window.__sv`, `window.__svState`) only attach when the URL has `?dev=1`. They are
  inert on a normal visit; delete the block at the end of `js/machine.js` if you want them gone.
- **State is `localStorage`**, per browser and per origin. A player's collection does not follow them
  to another device, and moving to a new domain starts them empty.
- **No framing restrictions** are set, so the game can be embedded in an iframe by the Swoobz lobby.
  Add `X-Frame-Options`/`frame-ancestors` to `vercel.json` if you ever want to block that.
- **Not copied here** (intentionally — a public deploy should not serve them): `qa/` (Playwright QA
  drivers, reports, captured frames), `HANDOFF.md`, `README.md`, `server.log`. They stay in the
  project root.
