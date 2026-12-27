# Data format

All text lives in `data/`. The interface code contains no lore. Every tool prints ids and counts, never values.

## Gates
A gate is an object `{ "<workId>": "<position>" }`. A position is one entry of that work's `chapters` list, or `"end"`.
It is met when the reader has reached that position (inclusive) in EVERY work listed.
Any text or name that reveals something must sit behind a gate at least as late as the point where the books reveal it.
When unsure how early something is revealed, gate it later. `"end"` needs `"approx": true` on a fact when the exact chapter is unknown.

## data/world.json
- `works`: `{ id: "w01", title, series, chapters: ["prologue","1",...,"I-1",...,"epilogue"] }` in reading order inside the book.
- `places`: `{ id: "p01", kind: "world"|"realm"|"region", gate, x, y, works: ["w01"], names: [{ gate, text }] }`.
  A place's `gate` may be a list of gates when any one of several books is enough to know the place. One world is always one place.
  Names are ordered earliest first; the last one whose gate is met is shown. If none is met the app says "Unnamed world".
- `sections`: chronicle sections `{ id: "s01", order, names: [{ gate, text }] }`.
- `subjects`: chronicle entries `{ id: "e01", section: "s01", names: [{ gate, text }] }`. Several facts may share one subject.

- `systems`: star systems `{ id: "y01", names: [{ gate, text }] }`. A place may carry `system: "y01"`. The system is shown only once its name's gate is met.
- Each work also has `kind`: novel, novella, short, graphic or essays. Positions like `"2-1"` mean part 2, chapter 1 (books that restart numbering).

## data/facts.json: array of
- `id`: `"f0001"`...
- `gate`: earliest point where a careful reader could KNOW this, on all works needed.
- `at`: `{ work, ch }` where to look in the text (`ch` may be `"end"`). `approx`: true if the place is approximate.
- `place`: place id. The place's gate must be no later than the fact's gate.
- `subject`: subject id.
- `kind`: `shard` | `person` | `magic` | `place` | `open`
- `title`: max 7 words, shown only once found.
- `hint`: max 25 words. Guided Tour style: vague, points at something in the text, names nothing that gives it away.
  It must not state or imply the answer, and must not fit any other fact.
- `nudge`: max 35 words. Narrows it down (who is present, what to look at), still not the answer.
- `answer`: max 80 words, plain language, explains any term it uses, says why it matters to the wider Cosmere.
- `status`: optional, max 8 words: the state of the subject as known at this gate.
- `revisions`: optional `[{ id: "r0001", gate, status, text }]`, each gate strictly later than the fact's own gate;
  `status` max 8 words, `text` max 60 words.
  A revision also carries `sources` and `second`, like a fact.
- `class`: `book` | `author` | `theory`. Author-said and theory items are hidden until the reader switches them on.
- `sources`: `[{ url, via: "fetched"|"search", names_chapter: true|false }]`
- `second`: written by a different agent: `{ ok: true, claim: true, gate: true, url }`, from a different source than the writer's where one exists; if none exists, add `only: true`.

## data/threads.json: array of
`{ id: "t0001", a: "f0001", b: "f0002", gate, title (max 8 words), hint (max 25 words), answer (max 70 words), class, sources, second }`
The gate must cover both facts' gates. The hint is shown only when both facts are found; it must not say what the link is.

## data/keys.json: how typed ideas find a fact
`{ "f0001": [ { "w": 3, "any": ["word", "two words"] }, ... ] }`. Each group is one idea; `any` lists ways to say it
(synonyms, everyday wording). `w`: 3 = a distinctive name or term, 2 = a strong idea word, 1 = a supporting word.
3 to 7 groups per fact. Do not list misspellings: the matcher handles those.
Keys never use a word from later than the fact's gate.

## Drafts and checks (docs/spoilers/)
Agents write `docs/spoilers/drafts/<batch>.json` and `docs/spoilers/checks/<batch>.json`; `tools/merge.mjs` puts them into `data/`.
Map positions (x, y) are never written by hand: `tools/layout.mjs` gives each new place and fact a fixed spot.
`docs/spoilers/tour-map.json` ties each line of the Guided Tour list to a fact.

`early: true` on a work marks a new book whose facts could not be tied to 5 chapters yet: the Books screen says "Early days" there.
