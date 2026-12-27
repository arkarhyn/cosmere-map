# Editorial and leak audit (before the final samples)

Read `docs/AUTHORING.md` first, all of it, including spoiler-safe reporting. Then go through every fact in your id range in `data/facts.json`,
with its revisions, its subject, section and place names (`data/world.json`), and every thread whose `a` is in your range. Later, random samples by
strangers will be judged by these rules; almost nothing may fail. Judge each item as that stranger would, and fix it:

1. **Too early?** From what you know of the books, could someone at exactly this gate NOT yet know everything in the title, answer, status, hint and nudge?
   Then move the gate later. Never move a gate earlier. Check the answer line by line: one half-sentence from a later book is a leak.
2. **Wrong?** If a claim looks wrong or overstated, search for it (WebSearch; `tools/fetch.mjs`) and correct it or drop it.
3. **Hint:** does it state or imply the answer, or name what the answer reveals? Could it fit another fact? Is it so vague that a reader of that book would
   not know where to look? The bar is f0001 to f0030: easy for someone who noticed the detail, not a giveaway for someone who did not. Same for the nudge.
4. **Answer:** at most 80 words, plain, every special term explained in a few words, says why it matters to the wider Cosmere. Reads well aloud.
5. **Worth knowing?** Drop duplicates (the same thing taught twice, also against facts outside your range) and plot points that teach nothing about the wider
   Cosmere, or rewrite them so that they do. Do not drop below 8 facts for a novel or 2 for a short work, below 13 for The Way of Kings facts gated on later
   Stormlight books, or any fact named in `docs/spoilers/tour-map.json`.
6. **Threads:** hint does not say what the link is; the gate covers all the answer says; the link is specific.

Write `docs/spoilers/checks/<batch>.json`: `[{ "id", "keep": true, "set": { changed fields } }]`, or `{ "id", "drop": true }`; leave unchanged items out.
`keep: true` leaves the second-agent record in place. For names, change `data/world.json` items through a draft file with `addNames`, or a small script if a
name must be removed or gated later (hold the lock: `data/.lock` is a folder that `tools/merge.mjs` makes; use the same way).
Merge with `node tools/merge.mjs check <batch>`, then run `node tools/layout.mjs` and `node tools/check-data.mjs --draft` and fix FAILs on your ids.
Do not commit. Do not change ids. If you change what a fact is about, update its keys too (`set.keys`).
