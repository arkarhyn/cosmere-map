# How to write and check map content

For the agents that fill `data/`. Read `docs/DATA.md` (format) first, then open `data/facts.json`, `data/threads.json`, `data/world.json`
and `data/keys.json`: the 30 facts `f0001` to `f0030` and the threads there were approved by the reader. They are the bar for hints, nudges, answers and tone.

## Who it is for
A reader who hates spoilers, theorises, and rereads on audio. A fact teaches something about the wider Cosmere: Shards, worldhoppers,
how Investiture works in general or on one world, places and peoples, objects and organisations that cross worlds, open questions.
Not plot points, character arcs or trivia. Test: would someone who loves the hidden connections between the books be glad to spot this?

## Spoiler-safe reporting (hard rule)
The reader watches the chat. Your final reply, any agent description, and anything a script prints may contain only ids, work titles
and counts. No names of characters, places, magic or events. Lore goes only into files under `docs/spoilers/` or `data/`.
A lore problem goes into `docs/spoilers/notes.md` (append) and the reply says only "see notes".

## Sources
- Never fetch, browse or script coppermind.net, wob.coppermind.net or 17thshard.com. Reddit is closed too. Links to them are fine as a source URL
  when a WebSearch excerpt (`"via": "search"`) of that page supports the claim.
- Fetch only with `node tools/fetch.mjs <url> [...]` run in the repo root. It obeys robots rules and saves text to `tmp/pages/`; read or grep that file.
  If it refuses or fails, use another source. Never work around it, never use curl, a browser or another fetcher.
- WebSearch (load with ToolSearch `select:WebSearch`) excerpts count. Search with the chapter: "<book> chapter 32 reread", "<book> chapter 32 summary annotations".
  Good ones: brandonsanderson.com annotations (by chapter), Wikipedia, search excerpts of Reactor/Tor.com rereads (by chapter), Goodreads, study guides, reviews.
- Never open or use an unauthorised copy of a book (PDF hosts, "read online free" sites, text dumps). If a result looks like one, skip it.
- What you remember is a lead, not a source. A fact no source supports is left out.
- A chapter gate needs a source that names that chapter (`names_chapter: true`). Otherwise use `"end"` for that work, `at.ch: "end"`, `approx: true`.
- When unsure how early something is known, gate it later. A cross-book fact gates on every work it needs (all must be met).
- Write everything fresh in plain words. No copied wiki text, no book quotes, no close paraphrase of a source sentence.
- Nothing from unpublished books, previews or drafts. Author-said items that reveal such material are left out.

## Writing
- The hint is a Guided Tour line: vague, points at something on the page, does not state or imply the answer, and could not be swapped with another fact's hint.
  It names nothing the reader has not met by then, and never tells that something is a disguise, a link or from elsewhere if that IS the answer.
  Someone who has read the book but missed the detail should think "hm, what was that?".
- The nudge narrows it down (who is there, what to look at) and still does not give the answer.
- The answer: at most 80 words, plain, defines every special term it uses in a few words, says why it matters beyond this one book.
- It may use only what the gate allows. If a term or name is revealed later than the gate, do not use it: put it in a revision with its own gate.
- `title` is a plain label of what was found. No long dashes (– or —) anywhere. No page numbers.
- Subjects, places, sections and systems have gated names: the name shown at a gate must already be known by then. Reuse what exists in
  `data/world.json`; to give an existing one a later name use `addNames`; to add a later status to an existing fact use `addRevisions`.
  Beware that putting two facts under one subject tells the reader they are about the same thing: only do that when the later fact's gate allows it.

## Draft file
`docs/spoilers/drafts/<batch>.json`:
`{ works: [...], systems: [...], places: [...], sections: [...], subjects: [...], facts: [...], keys: {...}, threads: [...], addRevisions: { "<factId>": [...] }, addNames: { "<id>": [{ gate, text }] } }`
`tour: { "<line>": "<factId>" }` ties Guided Tour lines (see `docs/spoilers/tour-map.json`: the line's work and chapter) to facts; use `null` only for one you truly cannot identify.
A tour line names its chapter, so a fact tied to it through `tour` needs no other source naming that chapter. It still needs a real source link for the claim itself.
Leave out what you do not use. No x, y, hue. No `second`. Use only ids from your range. Existing works need no entry.
Afterwards run `node tools/merge.mjs draft <batch>`, `node tools/layout.mjs`, `node tools/check-data.mjs --draft`, and fix every FAIL that belongs to your ids.
Fix by editing your draft and merging again. Never merge another batch's draft: it would undo later corrections. Before adding a subject, look for an existing one about the same thing. Never edit someone else's items, tools, tests or app code. Never commit.

## Check file (second agent)
You did not write these. For each fact, revision and thread, look for the claim and its earliest work and chapter yourself, in a source other than the
writer's if one exists. Be adversarial, above all about gates that are too EARLY, names used before they are known, and hints that give the answer away.
Write `docs/spoilers/checks/<batch>.json`: `[{ id, ok, claim, gate, url, only?, set?, drop? }]`
- `claim`, `gate`: true only when you found support. `url` is your own source. `only: true` if no source other than the writer's exists.
- If something is wrong and fixable, put corrected fields in `set` (for example `{ "gate": {...}, "at": {...}, "approx": true, "hint": "..." }`), and mark true for the corrected version.
- If the claim cannot be supported, `drop: true`. If only the chapter cannot be supported, set the gate to the end of the work.
Then run `node tools/merge.mjs check <batch>`, `node tools/layout.mjs`, and `node tools/check-data.mjs --draft`.

More for second checkers:
- Assume errors exist. Search for each claim yourself, with a source other than the writer's where one exists; do not just reopen theirs.
- Author annotations often explain things the chapter itself does not reveal yet. The gate follows what a careful READER can know from the book
  at that point, not what the annotation adds. If the answer needs the later reveal, gate it there and keep `at` where the clue is.
- Every name shown (places, subjects, sections, systems the facts use) must be known by its own gate. Two facts under one subject must not reveal
  a link too early. A name may have two entries with the same text and different gates when either book is enough.
- Hints and nudges must not give the answer away; no two hints could be swapped; no answer uses something revealed later than its gate.
- A `status` or revision added to an older fact is checked like a fact: record it under the revision id, and re-confirm the fact it hangs on.
- Name and chapter-list fixes go in `docs/spoilers/drafts/<batch>fix.json` (draft format), merged with `node tools/merge.mjs draft <batch>fix`.
- Confirm the chapter lists of the works in your batch (count, order, interludes).
- Do not commit. Other checkers work on other batches at the same time.
