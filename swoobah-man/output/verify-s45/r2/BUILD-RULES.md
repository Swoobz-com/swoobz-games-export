# BUILD RULES for every S45 r2 fix (all builders)
- Folder: C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man. Git root one level up. Do NOT commit; the orchestrator commits per item. Do NOT touch files outside your item's file list.
- Read output/verify-s45/r2/AGREED-LIST.md (your item), then FABLE-CHECK-OF-ASTRA.md and ASTRA-REVIEW-S45.md for the exact lines and mechanisms.
- PIXEL LAW: the s38 pinned dump md5 must stay 3162599807729f39773c3412faac84f4. Prove it: `node serve.mjs <your port> &` then `node tools/s41/_probe-s41.mjs dump s38 <tag>` (read the tool's header for its port/usage first), compare the printed md5; kill your server after. Use a port in 5192-5199 that is free (netstat).
- LINE ENDINGS: files are LF. Never use a text-mode Python write; after editing run `file <path>` or `grep -c $'\r' <path>` and it must be 0.
- Keep edits minimal and local; no style rewrites; keep the existing comment style (each S45 block explains WHY).
- NO timing runs (no histogram.mjs, no _qa-xl-play.mjs); cheap gates only (node --check, _probe-s44, _probe-ticks, _qa-blink, _qa-lavabounce) and only one at a time.
- Finish with: what changed (file:lines), which proofs you ran with their exact output lines, the s38 md5, and anything you could not prove.
