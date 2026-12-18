# fal.ai spend — zone-1 plates (plateotty, claude-fable-5-1, 2026-10-01)

Cap for this task: $2.00. Pricing checked with get_pricing before the first call (fal-ai/nano-banana/edit = $0.0398 / image).
Model choice: nano-banana/edit (image-to-image with the painted F-B + F-A crops as the style reference) — the cheapest edit model
that takes a reference; nano-banana-pro ($0.15) was not needed for a 90 px prop. No Higgsfield, no Tripo.

| # | model | request id | images | cost | prompt change | result |
|---|---|---|---|---|---|---|
| 0 | upload (fn1_ref.png, F-B + F-A crops at 4x on black) | signed PUT, HTTP 200 | - | $0.00 | - | reference for both calls |
| 1 | fal-ai/nano-banana/edit | 01a0f953-2f98-7203-90ca-c38627fa9216 | 2 (seed 20261001) | $0.0796 | STYLE-LOCK (STYLE-FORMULA §4 verbatim) + STYLE-REFERENCE §8.11 block, "three mushrooms" | REJECTED: both candidates have caps 0.57–0.92 of the group height (painted family 0.08–0.23); cand 1 has a ground disc |
| 2 | fal-ai/nano-banana/edit | 01a0f959-a1af-7643-9a47-ae3c46f34cd6 | 2 (seed 20261002) | $0.0796 | ONE constraint changed: cap/stem proportion ("caps no wider than 1/5 of the group height, stems 3–5x longer than the cap") | image[0] ACCEPTED (7 caps, median cap/height 0.12, max 0.34); image[1] rejected (median 0.24, ground disc larger) |

Total: **$0.1592** of $2.00. Nothing else was spent. Both source PNGs are kept in `fn1_candidates/` is NOT shipped; the accepted
one is `fn1_source.png` here.

Jev (TypeSafe System One, jev-latest) choice over the four candidates, anonymised A–D with measured ratios only, asked twice
with reversed option order: pick C (= round-2 image[0]) at 0.59 / 0.68, confidence 0.45 / 0.57; noul "does the evidence
alone decide" 0.40 / 0.39. Log: `jev_fn1.json` (scratch copy) — the number says the ratios favour C but do not dominate; I
agree with C visually (long dotted stems, small caps, same bloom). The cut proceeded on C.
