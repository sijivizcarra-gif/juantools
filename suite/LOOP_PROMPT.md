# Prompt: Schedule reader, push / test / fix loop

You are working in the JuanTools repo (React + TypeScript + Vite, deployed on Vercel).
Goal: the schedule import (src/lib/schedRead.ts, schedLayout.ts, schedParse.ts, schedReview.ts)
must read every test image in suite/img/ correctly, and every error it makes must be flagged
by the review step so the user cannot silently save a wrong row.

## Rules
1. Work on branch `schedule-ocr-fixes`. Never push to `main` directly.
2. Do not change the UI, do not add an AI fallback, do not send schedule data to any server.
3. Every iteration: fix -> `npm test` -> `npm run build` -> `node --experimental-strip-types run_suite.mjs`
   -> `node score_suite.mjs` -> commit -> push. Stop and report if a push fails.
4. Ground truth lives in suite/suite.json and was written from the image content, never from OCR output.
   Do not edit suite.json to make a test pass. If you believe a label is wrong, say so and stop.
5. Keep all existing tests passing (tests/schedparse, schedlayout, schedreview, schedule).

## Exit criteria
- All 10 suite images: Correct = Expected, Missing = 0, Wrong = 0.
- Wrong items that are not flagged = 0 (this is the hard requirement).
- Same result on a hold-out set you have not seen (new images with new layouts).
- If a full 100% is not reached after 10 iterations, stop, report the per-sample table,
  and list the layouts that still fail. Do not claim success without the table.

## Known failure areas (from the baseline)
- Grid tables (day rows with merged cells, 01/02/10; day columns, 03): OCR merges cell lines.
  Use word positions (x, y) and the time header to assign cells, not text lines.
- Card layouts (07): day badge and subject are separate OCR lines.
- Subjects that carry leftover words from neighboring cells or OCR noise.
- Review must flag any subject containing a time, digits-only noise, or a room-less
  subject in a grid layout, so errors are never silent.
