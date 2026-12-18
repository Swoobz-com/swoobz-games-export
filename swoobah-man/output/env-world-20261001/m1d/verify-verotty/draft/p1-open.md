## Evidence index (all under ENV/m1d/verify-verotty/)

- Tools (mine, copied from M1c and extended): tools/. The maker's tools in ENV/m1d/vv/ were not used as an instrument.
- Artifact hashes asserted at start and end: js/envworld.js md5 bec92b17259922372bfab3151071be05 (v7d); zones.json 6a6a251e; zone1/manifest.json 6af6c764; boardxl.html 486401e3; js/boardxl.js a22e946b; js/xlplay.js 546b89d6.
- Control build for every new check (must-fail control): v7c 2779e7d626fb8c09b074161b9c5362b2.

## Line 1. No limbo (MAJOR 1 of the M1c second opinion)

Method. A vm harness loads the REAL engine file (md5 asserted) with a mock DOM (Image, XHR, OffscreenCanvas with a Proxy 2d context, createImageBitmap) and private functions exposed by an in-memory source patch. A fault is injected at the entry of each load step. Terminal invariant per case: load() does not throw; the callback fires exactly once; (ready AND cb(true)) XOR (failed AND cb(false)); no unhandled rejection; no uncaught handler throw.

Steps covered: buildStatic (throws; getContext null; getContext throws; createImageBitmap throws; rejects), every plate waiter (go throws, fail throws, late and early plate), assembleZone, zoneTransientCheck, validateManifest, buildSprites (throw; cib rejects/throws; getContext null; on the 1st, 3rd and 5th sprite put), planZones, planAudit, deriveTransientWindow, lanternGuard (alpha removed / throws / MIN-MAX removed / not a function), createImageBitmap missing, JSON loader callbacks (manifest, zones.json), zones.json parse errors, each with 1, 2 and 3 zones (zone1 + ztest + ztest3).

Result, v7d: `ENGINE bec92b17 rows 264 fail 0 info-rows 9` (vv-run.faultvm.v7d.log, vv-faultvm.v7d.json).
Result, v7c control: `ENGINE 2779e7d6 rows 264 fail 105 info-rows 9` (vv-run.faultvm.v7c.log). The control fails as it must, e.g. `FAIL n1 t=zone1 buildStatic throws :: NOT TERMINAL (cbs=[] ready=false failed=null UNHANDLED:vv fault in buildStatic)`.

The 9 info rows are the same on v7c and v7d: a createImageBitmap promise that never settles (buildStatic or sprites) leaves the env neither ready nor failed. See finding m-2.
