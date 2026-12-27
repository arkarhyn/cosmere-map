# Full edit (after review round 1 failed: 9 of 40 rejected as repeats or plot, 10 of 40 on writing)

Read `docs/AUTHORING.md`, `docs/AUDIT.md`, and `docs/reviews/round1/` (what strangers rejected and why). The bar is f0001 to f0030.

## Pass 1: one editor, whole set (batch `d1`)
Read every title and answer together, sorted by subject and by world, not by book. For every pair or group that teaches essentially the same thing, even when
the book, the angle or the wording differs: keep the best one (prefer f0001 to f0030, facts in `docs/spoilers/tour-map.json`, facts with threads, the
earliest gate), and drop the others. If a dropped one has a detail worth keeping that is safe at the kept one's gate, put it in the kept answer; if it is only
known later, make it a revision of the kept fact (with source and `second` copied from the dropped one) or leave it out. Point threads of a dropped fact to
the kept one if still true there and the gate still covers it, else drop them. Also drop, or rewrite to its wider meaning, every plot point that teaches
nothing about worlds, magic, Shards, travellers between worlds, history, or how one book bears on another.
Limits: at least 250 book facts, 80 book threads, 60 of them across series, 8 facts per novel, 2 per short work, 16 facts with a named chapter lost at most,
12 The Way of Kings facts gated on later Stormlight books, 5 at different chapters of The Fires of December. If a work would fall below its minimum, rewrite the
weakest fact so that it teaches something different that its sources support.

## Pass 2: four editors by id range (batches `w1` to `w4`)
Edit EVERY fact in the range, not only the ones that look bad. Read each line as a stranger who will score it:
- hint: points to where to look and what to notice, as a question or nudge that makes the reader curious; never contains the answer, a synonym of it, or a
  yes/no question whose answer is the fact. Test: could someone who did NOT notice the detail write down the answer from the hint alone? Then rewrite it.
- hint fits only this fact: name the scene, person, object or place (safe at this gate).
- answer: 25 to 80 words, plain sentences, no stacked clauses, first sentence says the fact, last says why it matters. Every invented or special term gets a
  few words of explanation, even if another entry explains it. No doubled words, no vague "this", correct grammar, reads well aloud.
- the same for revisions and for the hints and answers of threads whose `a` is in the range.
Never add a claim the sources do not support, never move a gate earlier, never let an answer say more than its gate allows.
Then reread all of your rewritten items once more, cold, against this list, and fix what still fails.

Write `docs/spoilers/checks/<batch>.json` with `keep: true` and `set`, merge, run `node tools/layout.mjs` and `node tools/check-data.mjs` (strict; data OK).
Do not commit. Leave keys alone unless the subject changed. Report ids and counts only.
