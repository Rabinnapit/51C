# Battle Staff Prep

A study app for the Army **Battle Staff NCO Course** (BSNCOC): https://rabinnapit.github.io/51C/battlestaff/

Unofficial. Not endorsed by the Army or the NCO Leadership Center of Excellence. Written from public doctrine. It holds no
course test items, no CUI and nothing about any student. Never add any of those here: this repository is public.

## What is inside

| Page | What it does |
|---|---|
| Home | Days to class, today's tasks, and 28 lessons drawn as unit symbols: yellow not started, red weak, green in progress, blue secured |
| Study plan | Spreads lessons, checks, drills and practice products over your study days until class starts. When time is short it keeps what is graded most and names what it leaves out |
| Course days | Only with a class file: what happens each day, what is due, what to read for each course lesson |
| Learn | 28 lessons that follow the four course modules |
| Flashcards | Spaced repetition: cards you miss come back sooner |
| Practice | Quick 10, one lesson, weak areas, a timed 50-question recall exam, or a placement check that lets you skip lessons you know |
| Graded events | The five assessments: short answer, essay, graphics and overlays, COA sketch (one attack, one defense), and plans, orders and attachments. You score your own work against a model that shows what earns each line |
| Labs | 108 graphics, 45 unit symbols and 30 equipment, installation and activity symbols; symbol builder, orders, MDMP products, process order, risk matrix, planning timeline, decision matrix |
| Library | What changed in doctrine, publications and editions, where sources disagree, a cheat sheet to print, glossary, sources |

Progress stays in each reader's browser. Setup can copy it or save it as a file, bring it in on another device without losing
anything on either side, and show the steps to save the site as an app. On iPhone the saved app keeps its own record, so save it
before studying.

You score your own writing and drawing. The app shows which words of your answer match each scoring line, and a tick with no
matching word does not count, but it cannot judge an answer. The placement check asks two questions per lesson, so a lucky guess can skip a lesson; put it back on the Plan page.

Readers can report a wrong answer from any question. Reports arrive as public GitHub issues.

## Update the study content

Everything the reader studies is in `site/data/`. On GitHub: open the file, press the pencil, edit, commit to `main`.
The site updates in a few minutes and shows the change the next time the page is opened online.

| File | One entry looks like |
|---|---|
| `lessons.json` | `title`, `why`, `points` (heading, text), optional `steps`, `table`, `table2` and `table3`, `traps` (common mistakes), `graded`, `refs` |
| `questions.json` | `q` the question, `o` four options with **the right one first** (the app shuffles them; keep the right one from always being the longest), `w` why, `r` reference, `l` the lesson id. The app shuffles the options, so never write "the first choice" in `w` |
| `cards.json` | `f` front, `b` back, `l` the lesson id |
| `written.json` | `p` the prompt, `r` the scoring lines, `m` a model answer, `e` for each scoring line, the exact words of the model that earn it, `x` a full example (essays only), `mins`, `ev` the graded event, `o` the drawing a COA statement goes with |
| `drills.json` | The practice scenario, annexes, order lines to sort (with the reason), process steps, and each graphic's name, shape and meaning |
| `overlays.json` | The orders and checklists for the four drawing drills |
| `library.json` | `changes`, `pubs` (number, title, edition, 1 if the edition is confirmed, why it matters), `conflicts`, `packing`, `glossary`, `sources`, and `checked`, the date shown to readers |

Three files are drawings made by a program: `graphics.json`, `units.json`, `models.json`. Leave those alone. If you change an
order in `overlays.json`, its drawing in `models.json` no longer matches.

When a publication changes: fix the lesson, question and card that use it, add a row to `changes`, update its line in
`pubs`, and set `checked` to today. Give a new question or card an id nobody else has. Keep existing ids as they are:
each reader's scores are stored against them.

A mistake such as a missing comma stops the publish and leaves the live site as it was. The Actions tab says which check
failed.

## Class files: keep schedules out of this repository

A training schedule, welcome letter or MOI belongs to the class, not to a public site. Never commit one here, and never copy
its names, phone numbers or room numbers into `site/data/`.

Instead, turn it into a class file and add it on the Setup page. It stays in that browser, adds the Course days page and
replaces the packing list. When a new schedule comes out, add the new file over the old one. The shape:

```json
{ "kind": "bsprep-class", "v": 1, "label": "Class 000-00", "when": "months and year", "status": "a warning to show, optional",
  "days": [ { "n": 1, "title": "Course overview", "blocks": [["Topic", 2, "lesson id, optional"]],
              "brief": "student brief topic", "open": ["what opens"], "due": ["what is due"], "test": ["what is graded"], "prep": ["the night before"] } ],
  "hours": [["Topic", 25]], "events": { "sar": "how it ran", "sae": "", "go": "", "coa": "", "poa": "" },
  "ready": [["k_id", "What to bring", "Where that comes from"]], "notes": [["Heading", "Text"]],
  "sheets": [ { "c": "lesson number", "t": "title", "h": 2, "l": ["lesson ids in this app"], "goal": "what you must be able to do",
                "read": [["FM 5-0 (Nov 2024)", "paragraphs"]], "p": 12, "m": 20, "hand": "handouts", "note": "a tip" } ],
  "sheetsFrom": "where the sheets came from", "editions": [["FM 5-0", "edition cited", "current edition"]] }
```

`days` count from 1 with no gaps. Everything after `days` is optional. An AI such as Claude can write one from a schedule.

## Test it

```bash
node battlestaff/tests/unit.mjs      # content, plan and saving: no packages needed
npm i --no-save playwright axe-core && npx playwright install chromium
node battlestaff/tests/e2e.mjs       # every page in a real browser, phone and computer, offline too
ENGINE=webkit node battlestaff/tests/e2e.mjs   # the same in the engine iPhones use (npx playwright install webkit first)
```

To open it on your own computer: `python -m http.server -d battlestaff/site`, then http://localhost:8000. Opening
`index.html` straight from a folder does not work, because the page loads its content from separate files.

## How it works

Plain HTML, CSS and JavaScript modules. No build step, no framework, no request to any other site. `sw.js` keeps a saved
copy for days with no signal; the network always goes first. A copy of the page can start from a set class date with
`<meta name="class-start" content="YYYY-MM-DD">`; otherwise it plans six weeks ahead until the reader sets one.

## Credits

- Unit symbols: [milsymbol](https://github.com/spatialillusions/milsymbol) 3.0.4 by Måns Beckman, MIT License (in `site/vendor/`).
- Tactical graphics and model overlays were drawn with the US Army C5ISR Center's
  [mil-sym-ts](https://github.com/missioncommand/mil-sym-ts) renderer, Apache License 2.0. Check details in FM 1-02.2.
- Typeface: Public Sans, SIL Open Font License (`site/fonts/OFL.txt`).
- The study text is covered by this repository's LICENSE.
