# Goal: a live, spoiler-safe 2D Cosmere map that starts dark and lights up only with what the reader has read and worked out

## Why / who uses it
One reader who has finished the main Stormlight books through Wind and Truth, is partway into The Fires of December, and
has not reread anything. They like the 17th Shard reading-order graph and the r/Cosmere Guided Tour, and want them merged
into something interactive: start from a blank board, say what you have learned, watch paths and cross-book links appear,
and build up a chronicle of how the Cosmere works. They theorise actively and hate spoilers. They mostly listen on audio,
so locations are given by chapter, never page. They use a touchscreen laptop, a desktop and an iPhone.

## Words used here
- **Work:** a published Cosmere novel, novella, short story or graphic novel.
- **Progress:** per work: not started, reading (up to chapter N), or finished. Set only by the reader in the app.
- **Fact:** one thing to learn. Has a gate, a hint, a nudge, an answer, a place on the map, a type and sources.
- **Gate:** every work + chapter that must be reached before the fact may be known. A cross-book fact gates on all its works.
- **Locked:** gate not met. **Findable:** gate met, not found yet. **Found:** the reader has unlocked it.
- **Thread:** a connection between two facts, with its own gate, hint and answer.
- **Revision:** a later, separately gated update to a fact ("what we now know"), so a status can change by book.

## How it works
1. Blank dark map. First screen asks only: which books have you read? Large tiles, tap to set progress.
2. Findable facts glow faintly in the fog, showing only a vague hint and a chapter, in the style of the Guided Tour.
3. Three ways to light one: type what you know in your own words; tap the glow and climb hint, nudge, answer; or join two
   found facts with a thread.
4. A found fact lights its area, shows a short plain-language entry, and may make neighbouring findable facts glow.
5. The chronicle (side panel on laptop, sheet on phone) fills in from found facts: Shards, worldhoppers, how Investiture
   works in general, how it works on each world, places and peoples, open questions and the reader's own theories.
6. Reread mode: pick a book, get its findable and found facts in chapter order, including details that only mean something
   because of other books already finished.
7. A typed idea that matches nothing findable is kept as a theory pin. When progress later changes, the app invites a second
   look at old theories in general terms, never saying which one is right.

## Done when
| # | Criterion | Check that can fail | Evidence to show |
|---|---|---|---|
| 1 | A clean profile opens to a dark map and the book tiles. Each series has an "all finished" button; a book in progress asks for its chapter with a stepper; progress can be changed any time from one visible button. After that, one findable glow is centred with a one-line instruction, and a "show me one" button is always there. After ticking one book, a first fact can be lit within 3 taps, no typing, with a visible flash at its place on the map within 1 second. A fact lit by mistake can be undone | Scripted browser run on an empty profile, counting taps and timing the flash | Tap count, time, screenshot path |
| 2 | One pure module decides everything the interface may know. For every fact, thread and revision, across at least 1,000 random progress states plus every single-work state and every chapter boundary, nothing locked is returned: no text, hint, name, id, count or position | Property test whose expected answers are computed separately from the module; a deliberately broken gate must make it fail | Test output, and the output of the broken-gate run |
| 3 | Nothing locked reaches the page. For at least 12 progress profiles, visible text, text drawn on canvas, attributes, accessibility labels, page title, URL, console, search results and exported save contain no locked names or text. Raw data files are exempt, but have opaque names and ids | Browser scan against a per-work list of locked terms, written by an agent that did not build the interface. A term is excused only if a checking agent confirms it is introduced by that point. A separate agent also reads all rendered text for 3 profiles against the gates, for paraphrased leaks | Hits per profile (all 0), terms scanned and excused, paraphrased leaks (0) |
| 4 | Typing cannot be used to fish for spoilers. The matcher is given only findable and found facts, so locked facts cannot affect its answer. When nothing matches, there is one fixed reply, and the idea becomes a theory pin | Delete all locked facts from the data: the output for 40 locked probes and 10 nonsense probes must not change | Pass count |
| 5 | The interface never hints at how much is hidden: no totals, percentages, empty slots, locked rows or "N left" that count locked things. Unread works appear only as titles in the book list, which may group them by series. Their worlds, positions and links do not show. Layout never shifts to make room for locked things | Render the map, chronicle, reread mode, search and export for data sets that differ only in locked facts, threads and places: output must be identical | Test output |
| 6 | Typing in your own words works, including speech-to-text misspellings of names. The right findable fact is in the top 3 for at least 80 of 100 held-out phrases, and none of 30 off-topic phrases matches anything. Possible matches are offered by hint only, never by answer | An agent that never sees the aliases or matcher writes 100 practice phrases and 100 held-out ones, at least 30 of each with phonetic misspellings. The held-out set is not opened until the matcher is frozen | Both scores; misses by id only |
| 7 | Threads: two found facts can be joined. A valid, findable thread draws and explains itself. Every other pair gets the same neutral reply | Browser test of valid, invalid and locked pairs, with mouse and with touch | Test output, screenshot path |
| 8 | The chronicle is built only from found facts and changes over time: a section does not exist until its first fact is found, and a revision replaces the earlier status while keeping the history. After a progress change, the invitation to revisit theories has fixed wording and lists every open theory; no theory is ranked, highlighted or resolved by the app | Test walks one Shard-type and one character-type entry through at least 3 progress states. The theory screen must be identical whether or not a theory now matches a fact | Test output |
| 9 | The map is a real 2D map: star systems and worlds as places, works attached to them, facts around them, threads crossing between. It pans, zooms and has a reset-view button; found items can be searched. With everything found it is still readable: no overlapping labels at fit-all, 1x and 2x zoom; every world is labelled at fit-all; at 2x every fact is labelled or in a tappable cluster | Overlap script and a 3-second scripted pan on the full map at 1366x768, 1920x1080 and 390x844: median frame under 32 ms, 95th percentile under 50 ms. Every control and fact target at least 44 px | Numbers per size, 3 screenshot paths |
| 10 | Coverage is broad and not padded. Every published Cosmere work is in a list checked against at least 2 sources on the day. At least 250 facts and 80 threads; each novel at least 8 facts, each shorter work at least 2, unless the Decision log says by work title why not; at least 60 threads join different series. At least 80 facts have a chapter named by a source. Every canon item in the Guided Tour list (cosmere-map.tour.md) maps to a fact at that chapter, or is logged as unidentified (at most 10) | Data checker, plus a tour-coverage list. A fresh reviewer samples 40 facts and rejects duplicates and plot points that teach nothing about the wider Cosmere; at most 2 rejects | Counts by work, tour coverage n/n, reject count |
| 11 | Every fact is sourced and its gate is checked. Each has a source link, whether that was a fetched page or a search excerpt, the class confirmed-in-book, author-said or fan-theory, and a second-agent record agreeing on the claim and the earliest work and chapter, from a different source where one exists. A gate earlier than the end of a work needs a source naming that chapter; otherwise the gate is the end of the work and the hint says the place is approximate | Data checker rejects a missing source, class or second record. A third agent re-checks 30 random facts from scratch: at most 1 wrong claim and 0 gates that are too early | Checker output, re-check tally |
| 12 | Author-said and fan-theory items are off by default behind a plain warning, and labelled wherever shown. They obey gates too, and one that reveals unpublished-book material is left out | Test: default state shows none; switched on, each has its label | Test output |
| 13 | A book in progress works by chapter. The Fires of December is included with at least 5 facts gated at different chapters, and its entry says how firmly it ties into the wider Cosmere, revealed only as far as progress allows. If sources cannot support 5, include what they do support, show "early days" in the app, and log it by count | Test at 3 chapter positions in that book; checker confirms sources | Test output, fact count for the book |
| 14 | Reread mode lists a chosen book's facts in chapter order, marks which are found, and includes "now you can see it" details gated on later works. The Way of Kings has at least 12 of those | Test with "finished through Wind and Truth, nothing found" and with "only The Way of Kings finished" | Counts for both states |
| 15 | Work is never lost: reload, app update, export and import (file or copy-paste code) all keep progress, found facts, theories and view. A damaged import changes nothing and says so. Turning a book back to "not started" hides its facts again without deleting them. Reset asks first. The app works offline after the first visit, shows "update ready, reload" when there is a new version, and has a valid manifest and icons | Browser tests, including a committed save in the sample's format, a broken file, and a reload with the server stopped | Test output |
| 16 | Writing stays as good as the approved sample. No hint gives away or implies its answer, or could be swapped with another fact's hint. Entries are at most 80 words and explain any term they use | Script: no two hints are the same once title and chapter are removed; entry length. A fresh reviewer, given the sample as the bar, scores 40 random new facts: at most 3 fail | Script output, fail count |

## For the reader's review (not in the table)
- Does lighting a fact feel good? Are hints vague enough, and nudges useful?
- Does the look match the approved sample?
- Pinch zoom and home-screen install on a real iPhone.

## Must not change
- The sample's approved look and interaction, once Status records approval. Extend it, do not redesign it; layout may change to meet criterion 9.
- No accounts, analytics, paid services or AI calls from the page. Plain static files, no build step.

## Out of scope
- Non-Cosmere books. Unreleased books and previews. Plot summaries. Character art or cover images from others.
- Quizzes, streaks, scores, daily goals.
- Automatic sync between devices: each device has its own save, moved by export and import.

## Decisions already made
- Settled 2026-12-27: this done list is approved. A finished book's facts start as glows to find, never lit on their own.
  Unread books show as titles in the book list.
- Repo `arkarhyn/cosmere-map`, public, at `E:\Study\Cosmere`. GitHub Pages from main. Same plain-JavaScript shape as
  `E:\Study\FlightDeck` (index.html, app.js, sw.js, tests, tools).
- Dark star-chart look. SVG or canvas, whichever meets criterion 9.
- The data files are full of spoilers by design; the interface guards them. README says so in its first lines.
- Read `~/.claude/learning-design.md` before the screens.
- **Sources.** Do not fetch, script or browse coppermind.net, wob.coppermind.net or 17thshard.com with an agent: their
  robots rules exclude AI crawlers and the wiki text is licensed no-derivatives. Links to them are fine, as "read more",
  with a spoiler warning. Where a site refuses a fetch, use another source; never work around a block.
  Usable: search-result excerpts, Wikipedia, faq.brandonsanderson.com and brandonsanderson.com, publisher pages, reviews
  and articles, and other sites that allow fetching (check robots.txt first). The 17thshard/reading-order data file on
  GitHub is MIT licensed: reuse with its licence notice.
- All text is written fresh in plain words. No copied wiki text and no book quotes. Credit the Guided Tour and reading-order.
- Agents run on `model: sonnet`, briefed fresh, in batches by series. Each returns data files, not prose.

## Spoiler-safe run (applies to the build itself)
The reader watches the build chat, so lore must never appear in anything it displays.
- Replies, commit messages, branch and file names, test names, to-do items, agent descriptions and briefs, final reports,
  Status and the Decision log use neutral fact ids (like `f0142`), work titles and counts only.
- The main thread does not write, print, diff or search lore. Sonnet agents do that, straight into data files.
- Every test and tool prints ids and counts, never values, including when it fails.
- A lore problem that needs explaining goes in `docs/spoilers/notes.md`; the chat says only that it is there.
- Screenshots opened in the chat or offered for review use only The Way of Kings, Words of Radiance and Warbreaker as finished.
- The README warns readers not to open `data/` or `docs/spoilers/`.

## Assumptions
- "Finished Wind and Truth" does not mean every other work is read. The app asks; nothing is pre-ticked.
- Titles of unread books are not spoilers. Anything beyond the title is.
- Finishing a book makes its facts findable, not found.

## Stop and ask only if
- Status does not record the sample as approved.
- Something needs money, credentials or personal data, or two lines of this file contradict each other.
- Allowed sources cannot support criterion 10's numbers: report counts by work instead of padding or guessing.

## Decision log (filled in during the run)
- 2026-12-27, sample: plain SVG map; every fact has a fixed x, y in the data, so nothing shifts when others are locked.
- Sample: a gate needs every work it lists, so a Words of Radiance fact also needs The Way of Kings finished. The format
  cannot say "either book". Decide in the full run whether it should.
- Sample approved 2026-12-27 as built. On hints, the reader found them easy but good enough, and not a giveaway to someone who
  does not already know what is happening. Keep that level: the sample's hints are the bar for criterion 16. Look, flash,
  card, and choosing from up to three hints after typing all stay as they are.
- Sample: with a card open, that star's own map label hides; the card carries the title.

- 2026-12-27, full run: "either book" gates stay unsupported. Every work in a gate must be met, so an item is at worst late, never early.
- Picture-book and card-release short works (Elsecaller, King Lopen, Wandersail, The Girl Who Looked Up, The Dog and the Dragon,
  A Demon Ethnography) count as published works and are in the list.
- Series on the book list: The Stormlight Archive, Mistborn, Elantris, Other novels, Other short works. "Different series" for threads uses
  these groups, which undercounts links between stand-alone books.
- A card names the extra books a fact needs only when they are later in the series or from another one.
- The Guided Tour list counts as a source naming a chapter; the claim itself still needs its own source link.
- `tools/fetch.mjs` enforces the source rules in code: blocked sites, robots.txt (ours and AI crawler rules), no disguise.

- Fewer facts: King Lopen the First of Alethkar (0). Two agents looked separately and found nothing sourced that teaches about the wider Cosmere.
- Fewer facts: The Girl Who Looked Up (1). Two agents looked separately; a second one would be padding.
- Fewer facts: The Dog and the Dragon (1). Several agents looked; the second fact had no page that supports it and was dropped.
- Fewer facts: Allomancer Jak and the Pits of Eltania (1). A further search found no second distinct point that a readable page supports.
- Fewer facts: Wandersail (1). A further look found nothing sourced and distinct beyond what other entries already teach.
- Early days: The Fires of December (9 facts, 2 chapters). Few pages we may read name its chapters: the publisher site forbids automated
  reading and the press extract refused us, so those were not used, nor copies of them. The other facts wait for the end of the book.
- Map: "1x" is one map unit per pixel, "2x" is two. Stars closer than a fingertip are gathered into a numbered cluster of what is
  already visible to the reader. With more than 12 threads drawn, only the picked star's threads stay bright.
- Places may have "either book" gates (names stay gated one by one), so one world shared by two books is one place.
- Whole map laid out again once before release, tall rather than wide, so every world can be named on a phone.

- Typing: the first held-out set was opened after a freeze (commit ac084ec) and failed: 78/100, 1 of 30 off-topic. It is now practice material
  (tests/phrases.opened1.json). Clue words are being widened, the matcher frozen again, and a new agent writes a new held-out set, opened once.- Typing, second and third held-out sets: the second scored 92/100 with 0 of 30 off-topic, but content changed afterwards (facts replaced), so it was
  retired to practice (tests/phrases.opened2.json). Keywords of changed facts were widened on new practice phrases, everything frozen again, and a third set
  by a new blind writer was scored once: 90/100, 0 of 30 off-topic. That is the set in tests/phrases.heldout.json. About 24,000 everyday words count as weak evidence.
- Review rounds, all kept in docs/reviews/: round 1 failed on all three samples; round 2 failed on coverage (4 of 40), and one claim had been recorded true without
  confirmation, so "could not confirm" counts as a failure since then; round 3 failed on writing (4 real faults of 40, plus 31 from a mistake in the brief).
  Each time the whole set was gone through for the same faults before a new sample was drawn.
- Spoilers: besides 16 screens searched for locked terms, tools/minleak.mjs shows every text at the smallest progress that unlocks it (now part of criterion 3), and
  every text was read once as its earliest possible reader. That found about 100 texts with a forward-looking clause no word list can catch; all reworded.
- Four facts of the approved sample (f0002, f0005, f0027, f0030) were reworded in a few words for the same reason.
- Guided Tour: 34 of 38 lines map to a fact confirmed in the books, 1 is unidentified, 3 (lines 40, 48, 76) rest only on the author's word or a reader theory. Those three are
  in the "Outside the books" layer and marked not canon after an independent ruling. The data checker rejects a tour line served only by such a fact.
- Sources: a machine-written encyclopedia, a repost of a refused article and a page copying book text are blocked in tools/fetch.mjs, and nothing cites them. The publisher's
  shop site forbids automated reading in its terms; four facts cite pages of it opened before that was noticed, none since. Its convention site allows reading in robots.txt but asks automated
  visitors for an identification ours does not send; f0200, f0641, f0737 and t0530 cite pages opened before that was noticed, and it is blocked since.
- Tabs: Reread, Find and Save share the Chronicle panel. The "Outside the books" switch sits on the Books screen. A place label names at most two books.
- Not yet possible: ticking only Arcanum Unbounded or only A Demon Ethnography lights nothing, since their facts need another book; the app says so.
- Review round 4 failed on coverage (4 of 40) and writing (7 of 40): the texts often left the wider point unsaid. Every fact got its own card, 150 were reworded and all of
  those checked by a second agent. Round 5 passed on coverage and writing and failed on claims: 2 claims and 5 gates not confirmed, none found wrong. So the evidence of every
  other fact was looked at again. A chapter nobody could see named became the end of the book, and a detail nobody could see supported was cut.
- A single status ("So far: ...") no longer shows on a card. Only entries that change later have one, so the label itself said that more was to come. Now a status appears
  with the first change, next to the earlier one. The tests for criterion 5 were tightened to catch this. This is the one place where a card differs from the approved sample.
- Threads resting on the author's word join only when "Outside the books" is on. Three threads were dropped when their facts no longer supported a link.
- Before the first push the unpublished history is rewritten once so that the public repo carries no real name or private email.
- Review round 6: coverage passed (2 of 40), leak readers 0 on three profiles, writing failed (5 of 40, limit 3), claims failed (29 of 30 confirmed, but one later
  stage of an entry came too early and one gate was not confirmed). Tallies in docs/reviews/round6.
- Whole-set exam after round 6: the same questions were put to every fact instead of a sample. First pass 32 of 246 failed on writing and 9 of 276 on coverage; after
  the repairs a new judge, blind to the first, failed 5 of 246. Those 5 took the judge's own replacement text. A new random sample follows with new reviewers.
- Later stages: all 43 had their gate checked from scratch; 10 now unlock later, 7 were cut back.
- f0016 and f0022 belong to the approved sample. The coverage judge would drop both; they keep their point because the reader approved them.
- f0311 and f0455 now make another point but keep their typing keys, because those are frozen by the held-out test. The other facts with a new point got new keys.
- khanlist.com carried a copy of another site's article: blocked, and nothing cites it.
- Review round 7: coverage 2 of 40, writing 3 of 40 and leaks 0 passed; claims failed because 3 claims and 2 gates could not be confirmed (none was wrong). Every
  fact without an outside confirmation (231) then got the claims exam; what nobody could see in a page or excerpt was cut or gated later.
- Review round 8: claims 30 of 30 with no gate too early, coverage 1 of 40, leaks 0; writing failed 7 of 40, every fault about a hint. All 246 hints got a pass of their
  own (101 sharpened); a judge of the whole set then failed 5 of 246, repaired with the judge's text.
- Eight cited fan pages turned out to be copies of the wiki that is closed to agents (found by the round 8 claims reviewer). They were removed from the cache, a page that
  says it copies the wiki is now refused by tools/fetch.mjs, and the 108 records citing them got other sources, were cut, or were gated to the end of the book.
- A second record that repeats a page of the first sources is split mechanically; where one page is all there is, it is marked as the only one.
- Typing keys: 127 facts had clearly changed since the first freeze, so their keys were compared with the text and refreshed, frozen again, and a new agent wrote
  a fourth held-out set, scored once: 87 of 100, 0 of 30 off-topic. When rebuilt facts change keys again, a new set is written again, never tuned on.
- Review round 9: typing, writing (2 of 40) and leaks (0) passed; coverage (3 of 40) and gates (1 unclear) failed. A judge read all facts for coverage: 16 failed and
  were mended, rebuilt or dropped. Every gate, stage and thread was audited: 14 records moved later or lost a detail. Numbers from one summary site that counts
  prologue and interludes were checked against the books' own numbering: none was wrong.
- A fact may be dropped when nothing distinct can honestly be said; counts stay above every minimum, and no trivia is added to replace it.

- Round 10: coverage 1 of 40, leaks 0/0/0 passed; writing 6 of 40, claims 2 gates unclear, typing 78 of 100 failed. The typing scorer had a fault: off-topic lines
  written as objects were never really tested, so the "0 of 30" noted for round 9 meant nothing. The scorer now refuses a line without text.
- The matcher works in two steps now: first whether the phrase is about these books at all (how much of it the best card explains), then which cards. Its weights were
  fitted on opened phrase sets and 400 new off-topic lines (`tests/phrases.offtopic.json`), of which 12 still get an offer. A bare name still finds its fact.
- "The hint says the place is approximate" (criterion 11): the app says it next to the hint, for all 123 such facts. Before, only 36 hints had the sentence.
- All facts not yet seen by a claims reviewer got the same exam in batches; so did the writing of all facts, twice for changed ones. What nobody could see was cut.
- f0249 rested on an identification made only outside the books. It is rebuilt on what the book shows, since the Guided Tour names its chapter.
- f0016 and f0022 belong to the approved sample; some judges would drop or doubt them. They stay, since the reader approved the sample.
- Rounds 12 to 14: the first full verification gave 14 of 16. Short phrases close to a card's own title were met with silence on the page, and a sampled fact had changed after its review.
  The matcher now counts a short phrase that a card's title fully explains, and asks for more evidence before it takes a phrase to be about the books. The seventh blind set failed (97 of 100,
  but 1 of 30 off-topic); the eighth, written and frozen afterwards, passed.
- All 83 threads were read against what their facts say now: 31 tightened, one gate moved later. All facts and stages were read for passing states told as current though the finished book
  overtakes them: 41 reworded and seen by a second checker. Round 13 failed on claims (2 of 30 could not be confirmed); both were mended and a new sample was drawn.
- A leak reader's doubt that a judge cannot settle is treated as a leak: the gate moves later (f0862) or the sentence goes (f0351).
- Criterion 1, "after ticking one book": tested with the first Stormlight book. 13 of 36 works light something when ticked alone; with the offered tap for "the ones before it", 34 of 36.
  Arcanum Unbounded's essays (w35) and A Demon Ethnography (w36) light nothing alone, since every fact in them builds on another book. Lighting them would need earlier gates, so they stay.
- An outside verifier ran the whole command (16 of 16 PASS) and named places where a check is narrower than the text above: unlit map attributes are not scanned for non-empty profiles
  (the verifier scanned them: 0 hits), links are not measured for 44 px, and saved tallies cannot prove that a reviewer was independent.

## Status (filled in during the run)
- Sample: built 2026-12-27, 30 facts, 10 threads, 3 works. Approval: APPROVED by the reader 2026-12-27, no changes asked for.
- Full run, 2026-12-27: 272 facts, 83 threads, 36 works, on branch `full-run`. `node tools/verify.mjs` checks all 16 criteria.
- Current tallies in `docs/reviews/`, earlier rounds in `docs/reviews/round1` to `round13`. Coverage 2 of 40 rejected (limit 2), writing 3 of 40 failed (limit 3, all mended since),
  claims 30 of 30 true and 30 of 30 gates not too early, leaks 0/0/0 on the final text, typing 89 of 100 in the top 3 and 0 of 30 off-topic, scored once after the freeze.
  Coverage and writing passed exactly at their limits; claims and typing each failed one round before.
- Verification: 16 of 16 PASS on 2026-12-27. A few sentences changed after that run were read again by the leak readers and the whole verification was repeated.
- Not proven by a tool: pinch zoom and home-screen install on a real iPhone.
