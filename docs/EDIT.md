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

## Pass 3: gate auditors by id range (batches `g1` to `g4`), after the edit
Review round 1 found 2 of 30 gates too early (see `round1/claims.notes.md`); the limit is 0. So for EVERY fact, revision and thread in the range:
1. List each separate thing that title, hint, nudge, answer and status say. For each one ask: in which book and chapter does a careful reader LEARN this, not
   just see a clue for it? A name, an identity, a motive, a term, a rule of magic each count.
2. The gate must be at or after the last of them, and must contain every work that is needed for any of them. Being told outright in a later book means that later
   book, unless readers of the earlier one can truly be sure.
3. A chapter gate stays only if a page you or an earlier checker really read places the LAST of those things at or before that chapter. Otherwise gate it at
   the end of that work ("end", `approx: true`, and the hint says the place is approximate). "I think so" is not enough. Exception: keep a chapter gate that
   is at least five chapters later than the reveal as far as anyone can tell.
4. If a single detail forces a much later gate, prefer cutting the detail from the text and keeping the earlier gate.
Never move a gate earlier. Keep at least 100 facts with a named chapter in the whole set, 5 different chapter positions for The Fires of December and 12 The
Way of Kings facts gated on later Stormlight books. Names of places and subjects (`data/world.json`) need the same check: a name must be known at its own gate.
5. `node tools/check-data.mjs --names` lists facts whose subject or chronicle section has no name yet at the fact's gate. Fix each in your range: add a neutral,
   safe name entry with a gate that this fact's gate covers (it must give nothing away), or move the subject to a fitting section. Names later in the list win.

## Pass 4: replace what the critics reject (batches `p1` to `p3`)
`tmp/fix<n>.json` lists facts with what two whole-set critics said. First read every title and answer in `data/facts.json`.
- `do: replace`: drop it and write a NEW fact, or rework it completely, so that it teaches something about worlds, magic, Shards, travellers between worlds,
  the history of the Cosmere, or how one book bears on another, that no other fact teaches. The same work is the first choice; if that work stays at or above its
  minimum (8 per novel, 2 per short work) and nothing distinct and sourced is left in it, use another work that has more to give. New facts: ids from the
  range you were given, with sources, keys (3 to 6 groups, casual synonyms, names as weight 3), honest gate, hint, nudge, answer of 25 to 80 words, terms explained.
  A fact whose id is in `docs/spoilers/tour-map.json` may only go if another fact truly covers that line at that chapter (move the mapping); else rework it.
  Threads of a dropped fact: move them if still true and gated right, else drop them (at least 80 book threads, 60 across series, must remain: write new ones
  where the new facts invite them).
- `do: sharpen`: keep the fact, and make its wider meaning the point: title and first sentence say what it shows about the Cosmere beyond this plot; still
  sourced, still within its gate, still clear. If two facts overlap, give each its own distinct half.
- At least 252 book facts in total must remain. No padding: if nothing honest is left to say, report the work title.
- A changed claim needs its old `second` replaced: leave `second` out of new and re-claimed facts and list their ids, so that another agent checks them.

## Pass 5: one card per fact (blocks `b1` to `b5`)
Why: outside reviewers, given 40 random facts, still reject some as mere plot (limit 2) and fail some for writing (limit 3). Whole-set skims miss them. So take the facts of your block
one at a time, slowly, and write a card for each in `tmp/cards-<block>.json`:
`{id, wider, said, hint_tells, hint_only_here, terms, clear, verdict: "fine"|"fixed"|"drop"}`
- `wider`: in one line, what this teaches about the wider Cosmere: how a magic or its source works, a Shard, spirits or other realms, a world's peoples and history, a traveller between
  worlds, or how one book bears on another. A plot point, death, betrayal, romance or local politics is not one.
- `said`: does the answer itself say that, plainly, in a sentence a casual reader gets? If not, rewrite the answer so that the wider point is its first or last sentence, and the title
  points there too. Only what the fact's sources support and its gate allows; the scene shrinks to what is needed. If there is no honest wider point: `drop`.
- `hint_tells`: could someone who has NOT got the answer read it off the hint or nudge, or half of it? Then point at the scene, object or question instead. The hint says where to look,
  never what is found.
- `hint_only_here`: would the hint also fit another fact of the same book? Then name the one detail that tells them apart.
- `terms`: each special word in title and answer, and whether the text says in a few plain words what it is. The books' everyday words for people and places need none. Add the few words.
- `clear`: read it aloud once. One idea per sentence, no pronoun without a clear owner, no clipped or tangled clause.
Limits: answer 25 to 80 words, hint up to 25, nudge up to 35. No forward-looking clause ("later", "will", "not yet"), no new claim without a page, no `keys` or gate changes (a gate may move
later). `f0001` to `f0030` are the approved sample: change them only for a real fault. The critics' notes are in `tmp/critic-D.json` and `tmp/critic-E.json`.

## Pass 5 check: the second agent (blocks `c1` to `c4`, saved as `d51` to `d54`)
150 facts were reworded in pass 5 without new pages. For each id in `tmp/check-<block>.json` compare the text now (`data/facts.json`) with the one before (`tmp/before-pass5.json`):
1. Claims: does the new text say anything the old one did not, or say it more strongly? If so it needs a source: the fact's own, a page in `tmp/pages`, `node tools/fetch.mjs <url>`, or a web search.
   Not confirmed: cut it or soften it back. Never leave a guess, also not a likely one.
2. Gate: could a reader at exactly this gate know every part of it (Pass 3 rules)? A general statement about the wider Cosmere is often known only from a later or another book. If in doubt, cut it;
   or move the gate later, never earlier.
3. Hint and nudge: read them without the answer first. Do they tell it, or half of it? Would they fit another fact of that book?
4. Answer: 25 to 80 words, special words explained, every sentence clear at one reading, the wider point stated plainly and not as a stock phrase tacked on the end.

## Pass 6: evidence sweep (blocks `g61` to `g66`)
An outside checker could not confirm 2 of 30 claims and 5 of 30 chapter gates. So every fact gets its evidence looked at again. For each id in `tmp/sweep-<block>.json`:
1. Gate. A gate earlier than the end of a work needs a page or search excerpt YOU saw in this pass that places this content at or before that chapter. The guided tour's chapter (docs/spoilers/tour-map.json)
   counts as naming the chapter. Not seen: move that part of the gate to `end` and mark the place approximate the way docs/DATA.md says. Never move a gate earlier. `at` may stay if the content
   is known to be about there; it must not be later than the gate. Same for the gates of `revisions`. Threads and places that hang on the fact must still pass the checker.
2. Claim. Each part of title and answer needs a page or excerpt you saw. A part without one: cut it, or say it more weakly if that is what the evidence says. Keep the wider point, 25 to 80 words, plain sentences.
   If the main claim itself has no support: propose a drop, do not merge it.
3. Record in `second` what you saw (docs/DATA.md), and add a better source to `sources` where you found one.
Evidence: the fact's sources, cached pages in `tmp/pages`, `node tools/fetch.mjs <url>`, WebSearch. Search-result excerpts of coppermind.net, wob.coppermind.net and 17thshard.com are allowed as evidence
(`via: search`); opening those sites is not, in any way. Never use dragonsteelbooks.com, dragonsteelnexus.com, polygon.com, se7en.ws, grokipedia.com, kurt-anderson.com, reddit.com or copies of book text. Never work around a refusal.
No `keys` changes, no hint or nudge changes unless a gate or claim change makes them wrong.
