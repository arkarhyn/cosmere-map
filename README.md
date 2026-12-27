# Cosmere map

> **Spoiler warning for this repository.** The website only shows what you have read. The files here do not: everything in `data/` and
> `docs/spoilers/` can spoil any of the books. If you are still reading, use the site and stay out of those folders.

An unofficial, fan-made star map of Brandon Sanderson's Cosmere. It starts dark. Tick the books you have read, and the spots where there is something
to notice begin to glow, each with a hint. Say what you worked out in your own words, or tap "I knew that", and it lights up. Join two lit stars to draw
a thread between books. The chronicle keeps what you found, and changes as your reading does.

- Nothing you have not reached is shown, counted or hinted at. The page never says how much is left.
- Works for a book you are in the middle of: set the chapter.
- Reread mode lists, in chapter order, what to watch for in a book you have finished.
- Words from outside the books (things the author said, fan theories) are off until you switch them on, and labelled.
- Your progress stays in your browser. No account, no tracking. Copy or download it from the Save tab to move it.
- Works offline after the first visit, and can be added to a home screen.

## How it is built

Plain HTML, CSS and JavaScript. No build step, no packages.

| File | What it does |
|---|---|
| `gate.js` | The only code that sees the raw data. Everything else gets what the reader may know |
| `matcher.js`, `words.js` | Finds the fact behind a typed or dictated idea |
| `map.js`, `chronicle.js`, `find.js`, `store.js`, `app.js` | Map, chronicle, search, saves, and the page around them |
| `sw.js` | Offline copy. `node tools/stamp.mjs` updates its version before a release |
| `data/` | Facts, threads, names, clue words (**spoilers**). Format: `docs/DATA.md` |

```
node tools/serve.mjs 8137      # open http://localhost:8137
node --test tests/*.test.mjs   # spoiler gate, matcher
node tools/check-data.mjs      # sources, second checks, counts
node tools/verify.mjs          # everything, one line per criterion (needs Chrome, about 15 minutes)
```

The checks print ids and counts only, so they are safe to run while you are still reading.

## Credits

All entries are written in our own words, from the books and from public pages linked in each fact's `sources`. The list of what to watch for owes much to
the Guided Tour to the Cosmere on Reddit; the list of works was checked against the author's site and the 17th Shard reading order. The Cosmere and its
books belong to Brandon Sanderson and Dragonsteel. This project is not connected with or endorsed by them.
