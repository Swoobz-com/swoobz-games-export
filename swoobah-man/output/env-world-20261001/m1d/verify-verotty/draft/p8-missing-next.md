
## MISSING (not run, said plainly)

- The browser (Puppeteer) run of the 169-case manifest matrix (+ my 30 extra) on v7d: not run, time budget. Replaced by the full-load vm differential (199 rows, 0 newly accepted) which exercises validateManifest, loadZone and assembleZone on the same manifests; pixels of accepted manifests are covered by the 38-pin runs on zone 1 and the caps page run.
- A v6 byte-per-frame count: v6 cannot run in the vm harness (single-zone architecture); v6 is covered by the static scan only.
- Phone real-page fault matrix: the fault pages ran at the desktop viewport (the load path has no viewport branch); the phone viewport is covered for zone 1 pixels (38/38), the default URL, and the lantern guard.
- Real devices (Safari canvas-memory limits, the open phone memory budget): not testable here, and an open user decision, not a defect.

## NEXT
Hand v7d on. Put m-1 (cap `zones.json` zones), m-2 (load watchdog, or reword the header sentence to "throws and rejections"), m-3 (an event needs a manifest `box`) in the B2 backlog; the INFO items need no action now.
