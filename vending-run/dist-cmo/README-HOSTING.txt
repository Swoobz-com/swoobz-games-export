AUTOMAT · Swoobz Originals — static build (2026-09-03, originals HEAD bcce858)

This folder is a finished website. Nothing to install, nothing to build.
Upload the CONTENTS of this folder (index.html, assets/, skin/, room-templates/) to any static host:
  - Vercel / Netlify: drag the folder onto the dashboard ("deploy manually"), done.
  - GitHub Pages, Cloudflare Pages, S3, any web server: copy the files as-is.
It works from the domain root or from a subfolder (all paths are relative).
Fonts (Geist) load from Google Fonts, so the host needs internet access for visitors — every other asset is inside this folder.

Demo mode: balance starts at 1000.00 USDC, all money is simulated in the browser; nothing is stored or sent anywhere.
Open index.html through a web server (http://...), not by double-clicking the file — browsers block the game's assets on file://.
