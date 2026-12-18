# Keno payload, real Next dev app (127.0.0.1:5495, HTTP/1.1), cold, cache off, DPR 3 touch, keno-origin (/originals/keno/) only

wire = loadingFinished.encodedDataLength (headers included); body = encoded body bytes (gzip where served gzip); decoded = body after gzip.

## 360x780
requests 69 | body 914093 B | headers 147707 B | wire 1061800 B | decoded 1441970 B | encodings gzip,-

| kind | n | body | wire | decoded |
|---|---|---|---|---|
| css | 5 | 50892 | 61683 | 278522 |
| js | 24 | 155079 | 207030 | 455326 |
| art | 38 | 661094 | 741809 | 661094 |
| font | 2 | 47028 | 51278 | 47028 |

Top 10 by body:

| asset | enc | body | wire | headers |
|---|---|---|---|---|
| art-b1/phone/art/s11/backdrop/phone-s11.webp | - | 106990 | 109117 | 2127 |
| art-b1/phone/art-s17/nautilus/nau-backdrop-phone.webp | - | 61162 | 63287 | 2125 |
| runtime/spine-canvas-4.3.13/spine-canvas.min.js | gzip | 57160 | 59337 | 2177 |
| art-b1/phone/art/s13/rig/swoob_rig_v2_s13.webp | - | 50106 | 52231 | 2125 |
| art-b1/phone/art/s8/crop/raft_a_break_strip.webp | - | 45758 | 47883 | 2125 |
| art-b1/kit/art-s17/nautilus/nau-fire-wheel.webp | - | 44404 | 46529 | 2125 |
| art-b1/phone/art/s8/crop/raft_b_break_strip.webp | - | 42138 | 44263 | 2125 |
| art-b1/phone/art/s8/crop/raft_c_break_strip.webp | - | 41594 | 43719 | 2125 |
| fonts/b1/rubik-wght-b1.woff2 | - | 36304 | 38429 | 2125 |
| art-b1/kit/art-s17/nautilus/nau-risk-rail.webp | - | 31314 | 33439 | 2125 |

## 390x844
requests 69 | body 914098 B | headers 147702 B | wire 1061800 B | decoded 1441970 B | encodings gzip,-

| kind | n | body | wire | decoded |
|---|---|---|---|---|
| css | 5 | 50892 | 61683 | 278522 |
| art | 38 | 661094 | 741809 | 661094 |
| font | 2 | 47028 | 51278 | 47028 |
| js | 24 | 155084 | 207030 | 455326 |

Top 10 by body:

| asset | enc | body | wire | headers |
|---|---|---|---|---|
| art-b1/phone/art/s11/backdrop/phone-s11.webp | - | 106990 | 109117 | 2127 |
| art-b1/phone/art-s17/nautilus/nau-backdrop-phone.webp | - | 61162 | 63287 | 2125 |
| runtime/spine-canvas-4.3.13/spine-canvas.min.js | gzip | 57160 | 59337 | 2177 |
| art-b1/phone/art/s13/rig/swoob_rig_v2_s13.webp | - | 50106 | 52231 | 2125 |
| art-b1/phone/art/s8/crop/raft_a_break_strip.webp | - | 45758 | 47883 | 2125 |
| art-b1/kit/art-s17/nautilus/nau-fire-wheel.webp | - | 44404 | 46529 | 2125 |
| art-b1/phone/art/s8/crop/raft_b_break_strip.webp | - | 42138 | 44263 | 2125 |
| art-b1/phone/art/s8/crop/raft_c_break_strip.webp | - | 41594 | 43719 | 2125 |
| fonts/b1/rubik-wght-b1.woff2 | - | 36304 | 38429 | 2125 |
| art-b1/kit/art-s17/nautilus/nau-risk-rail.webp | - | 31314 | 33439 | 2125 |

