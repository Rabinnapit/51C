# Board Ready — CORB Prep & Warrant Guide (411th CSB)

A study and board-support app for the Army Contracting Officer Review Board, as an installable web app and as
self-contained HTML files. It lives in the `boardready/` folder of the public repository **Rabinnapit/51C**
(https://github.com/Rabinnapit/51C) beside B2B Exam Prep, and GitHub Pages serves it at
**https://rabinnapit.github.io/51C/boardready/**.

| Where | Edition | For |
|---|---|---|
| `https://rabinnapit.github.io/51C/boardready/` | Candidate, web | Open it on a phone or computer: it offers to install itself as an app (Android, iPhone, Windows, Mac), works offline afterwards and updates itself when a newer build is published. An optional free account (the same one as B2B Exam Prep) keeps progress and notes on every device. Its Settings page offers the files below for download |

**The website is the way to hand the app out.** Send the link or the QR code once; every later release reaches people by
itself (the page checks `version.json`, the installed app updates in the background). The files below are for computers
that cannot reach the website.

**Accounts (v1.3.0), on the website and the installed app only.** Optional, and the same accounts as B2B Exam Prep: the
Supabase project 51C, whose address and publishable key are in `meta.sync` (never a secret key; `check_content.py`
refuses one). `core/10-account.js` and `css/views/account.css` are built into the web edition only. The single-file
editions carry no account code and no server address, and `build.py` fails if they do.

- **Signing in.** Sign in sits in the top bar, on the landing page and in Settings → Your account: an email address and
  a password, or Continue with Google. The two apps are served from the same website, so they share the sign-in in a
  browser (`localStorage` `b2b.account`): signed in to one means signed in to both, and signing out of one signs out of
  both. Board Ready keeps its own notes about what it last saved in `corb.sync`, apart from B2B's.
- **What is saved.** The profile (name, organization, warrant class, start date), all study progress and notes, the
  settings that are not secrets, and the Arcade's best scores: one row per account in the table `boardready_progress`
  (`supabase/migrations/20261128130000_boardready_progress_table.sql`; row-level security lets a reader read and write
  only their own row, and deleting the account deletes the row). **Never saved:** the board room passcode, a live board,
  the theme and the read-aloud voice.
- **When.** About 4 seconds after a real change (`CORB.store.stamp` moves `meta.updatedAt`; looking at a page, changing
  the theme or the text size does not), again when the connection returns, and a check when the app is opened or brought
  back to the front.
- **Two devices never overwrite each other.** A save is sent only if the account still holds the copy this device last
  saw (the request names that copy's `updated_at`). If another device saved in between, the two copies are combined
  record by record and saved again: questions seen, flashcard schedules (the card graded last), quiz runs, mock boards,
  bookmarks, notes (the newer copy of each), games (the best score), the study plan, the packet checklist.
  "Reset my progress" stands when it was made after the other device last changed.
- **Signing in on a device that already has other progress** asks once: Combine both (the default, also when the question
  is closed) or Use my account only. A device that was only looked around on is not asked.
- **Signing out** is for this device and leaves the progress on it. **Delete my account** (the account screen) removes the
  account and the progress saved in it for both apps; the progress on the device stays.
- **Tests.** `node tools/test_account.js` runs the real store and account code in simulated devices against a simulated
  account server (sign-up, sign-in, the conditional save, key order as the database stores it): more than 90 checks, also run by
  `check_content.py`. Run it after any change to `10-account.js` or to what `01-store.js` stamps.
- **Google's sign-in screen** names the app the Google client was made for (B2B Exam Prep), because both apps use that
  one client. Renaming it is done in the Google Cloud console of the account that owns it.

**The top bar at in-between widths (v1.3.0).** Sign in and Install app joined the bar, so it sheds in steps and a page
title is never cut: Search and Install app keep only their icons below 1280 px, and from 861 to 1139 px with the menu
open the organization picker, Text size, Day/night and the tour move into the side menu (the same four a phone has in
its drawer). The measurements are in the comment in `css/04-shell.css`.

**Ask Mentor, in every edition.** A chat bubble at the bottom right of the pages with the menu. The reader sees one
name, Mentor, on the bubble and on the Mentor page (the code keeps its old name: `core/11-buddy.js`, `CORB.buddy`,
`meta.buddy` holds the name and tagline). The reader asks in plain words and Mentor shows the passage that answers it,
with the label it carries on its own page and a button that opens that page. It is not an AI: it searches the app's
content on the device (no network code; a test checks), the same engine as B2B Exam Prep's Buddy.

- **Going deeper** is the reader's choice. Under each answer, in the editions that have
  `core/06b-connector-network.js` (not the offline one), the "Ask an AI" block ("Need more depth? Ask an AI:") opens
  Google AI Mode, ChatGPT or Claude in a new tab, in the reader's own account, with the question and the board's
  context filled in: no key, no setup, no copy and paste. Nothing is sent before a tap, and the block says so. The same
  block sits under every Explain answer and every critique on the Mentor page. "Open the Mentor page" carries the
  question there in every edition.
- The bubble hides where it would be in the way: during a quiz, flashcard, mock board or scenario run, in the board
  tools, and on the Mentor page. Answers that are lists stay lists, and an answer that had to be cut ends in "…" or
  says how many more items the page has.
- **Tests.** `node tools/test_buddy.js` asks everyday questions and checks which passage answers them; `check_content.py`
  runs it too. When a reader's question is answered badly, add it there, then fix the search or the content.

**Citation links (v1.5.0).** Every citation the app shows is found by `ui.citeRe()` (`core/03-ui.js`) and opened where
it cites by `CORB.data.citeUrl` (`core/04-data.js`): the FAR at its section's id on the RFO part page on acquisition.gov,
with a cited paragraph marked by a text fragment; DFARS, DFARS PGI and AFARS at the section's id on acquisition.gov, a
DoD RFO number the codified DFARS does not show yet on the DoD class deviations page, an Army RFO number at its page of
the combined AFARS PDF; the U.S. Code on Cornell LII (the House site's section links answer "Page Not Found"); the CFR
on eCFR; documents cited by name from `NAMED`. The ids come from two tools that read the pages:
`python tools/far_anchors.py` writes `src/data/far_anchors.json` and `python tools/cite_links.py` writes
`src/data/cite_links.json` (both cache what they fetch; `--refresh` reads the pages again). Run both after a content
merge or when acquisition.gov republishes a part. `node tools/test_cites.js` (also run by `check_content.py`) resolves
every citation in the content and pins the links of known ones; `--list` prints them all.

**The intro video (v1.2, with app 1.5.0), on the website only.** A 2-minute film plays above the install page the first time the
website is opened in a browser, with captions and a Skip button; later it is under Watch the intro on the first page,
in About and in Settings. A phone held upright plays a cut filmed at its size. The player is `core/13-intro.js`
(web edition only), the settings are `meta.intro`, and the files are in `src/web/root/` (copied next to the page; the
service worker leaves them to the browser). How it is made, and the list of what each claim in it rests on, is in
`teaser/script.md`: read that list before changing the film.

Self-contained HTML files for Contracting Officer Review Board preparation and board support, in three files:

| File | Edition | For |
|---|---|---|
| `dist/BoardReady-Candidate-Offline.html` | Candidate, offline | The one to share widely: the candidate edition without the Ask an AI links. Its own code makes no network requests (the build checks); Mentor answers only from the content inside it |
| `dist/BoardReady-Candidate.html` | Candidate | Candidates only: study and practice, with no board room, projector, content editor, role switch or passcode |
| `dist/BoardReady.html` | Full | Candidates, board members and facilitators |

Open any file in Edge or Chrome. No install, no network, no server. The files share progress when they are opened in the
same browser, because they store it in the same place.

**First open.** The landing page is the door on a first visit. After that the file opens straight on the dashboard, where
"Start here" gives the first steps in order. The first open also offers a short guided tour (8 stops for a candidate) that
points at the top-bar controls and the menu groups. The ? button, or the ? key, starts it again.

**Less on screen (v1.1.0).** Four first-time-user reviews drove a subtraction pass: answers in the question library start
hidden, a question card carries at most three badges, the dashboard hides its readiness ring and streak until there is
something to measure, the quiz, flashcards and mock board put Start first with their settings behind "Change settings", and
each page states privacy and keyboard help once instead of on every screen. Nothing was removed from the question bank.

**Owner, terms and the QR sheet (v1.2.1).** The app names its owner (SFC Rabin Napit) and shows short terms of use once
before first use (`core/08a-terms.js`, text in `meta.terms`; About and the side menu show them any time). The About page
and the web edition's install page carry a QR code for the website (`tools/make_handout.py` writes it into `meta.app_qr`
and prints `handout/Board_Ready_Install_Sheet.pdf`, a one-page sheet to post or hand out). About also lists what is new
in each version (`meta.whats_new`), and a single-file copy tells the reader where the newest version is. The manifest
gained shortcuts (long-press the icon: Quiz, Flashcards, Mock board, Library), small buttons grow on touch screens, and
top-bar tooltips open below the bar. New links: the FAR Companion, the searchable overhauled FAR and the FAI hub.

**Share it, what is inside, clearer terms (v1.2.2).** The website serves the install sheet itself
(`handout/Board_Ready_Install_Sheet.html`, copied into the web edition by `build.py`): Settings → Get the app → Share it
shows the QR code, the link, "Print the install sheet" and "Copy the link", and About → Get it on your phone has the same
buttons. About gained "What is inside" (every module with its count from the build, each a link). The terms now allow
facilitators to fix or add questions with the content editor and say what the optional AI connector sends, so their
version changed and everyone is asked once more; the first-use dialog closes only by agreeing (no close button, and it
comes back after Escape). The landing page footer names the owner and opens the terms. `check_content.py` fails the
build when the owner notice, the terms, the QR code, a current install sheet or this version's What's new entry is
missing, and READ ME FIRST names the owner and the website. The repository LICENSE now covers both apps.

**Thumb-sized targets (v1.2.3).** On touch screens (`pointer: coarse`) every button of every size, field, chip, tab,
switch, side-menu row, bottom-bar tab and rating key is at least 44 px tall (the top bar is 60 px, so they fit; segmented
controls grow to 46 px with 40 px segments inside their rim), and the small × marks that clear a search or close the tour
answer to a 44 px area around them. With a mouse nothing changes. The shared sizes live in `03-components.css` and
`04-shell.css`; a view that sizes a control itself repeats the 44 px in a short block at the end of its own stylesheet.

**On the web (v1.2.0).** The web edition is the candidate edition plus `core/09-pwa.js`: an install page on first open (one
button for the device: Chrome's install box on Android, Safari's three taps on an iPhone, the address-bar install on a
computer), a service worker that keeps the app working with no signal, a `version.json` check that offers a reload when a
newer build is live, and a "Get the app" section in Settings with the single-file copies and the Word packages. The same
release adds a side menu that collapses to a rail of icons, four text sizes, a theme that can follow the device, the
read-aloud engine shared with B2B Exam Prep (the device's natural voices, contracting pronunciation, rise-and-fall
delivery), a board date computed from the cadence, a "What changed" panel in the Regulation explorer, and the content
re-check of 29 October 2026 (`docs/PLAN-1.2.md`).

**Fairer quiz (v1.1.1).** The longest answer choice used to be the right one in 87 percent of quiz items, so picking the
longest choice could beat real knowledge. 255 quiz items were rewritten: wrong choices now carry specific, believable detail
and right answers lost their padding, so the longest choice is right in about a fifth of items, less often than a blind guess
(one in four). Questions, right answers and explanations keep their meaning, and `merge_content.py` now warns if the pattern
comes back.

**Warrant class.** The class chip in the top bar sets one class for the whole app; a page that needs it shows
"Warrant class: ... Change", which opens that same picker. The quiz, flashcards, mock board, question library, scenarios, readiness score and Arcade all show that class
plus the classes below it, weighted toward the chosen class. Search and the mentor still find other classes, after yours.
The library has a "Show all classes" button. The classes are Class I to IV: Korea has no Grants or Agreements officers, so
those tracks are not offered, and questions written only for them are left out of both files.

**Organization.** The organization picker (the top bar on a computer, the menu on a phone) sets whose questions you see.
For the 411th CSB, grants and agreements questions are now left out everywhere, not only in practice, because Korea has no
Grants or Agreements officers. The question library, flashcards, mock
board and readiness use that organization's list plus the ACC-wide set. The Quiz and every Arcade game use it by relevance:
general contracting questions from every organization's list, but no other organization's local procedures (409th ABG-75
questions outside the 409th, Korea questions outside the 411th). For the 411th CSB they also leave out grants, cooperative
agreements and other transactions. The Arcade home and the quiz summary name the organization. "All organizations" shows
everything.

**My notes.** Every question has a notes button, and a saved note shows under the answer. Notes live in the browser, which a
managed computer can clear at restart, so **Save notes** (in the top bar while a note is unsaved, in the notes window, or in
Settings → Your data) writes them into the HTML file itself. In Edge and Chrome the first save asks for the file: pick the
file the app was opened from and replace it, and later saves write straight to it. Where the browser blocks that, a copy with
the notes inside downloads instead. Opening that file brings the notes back even after the browser was cleared; a newer note
in the browser wins over the copy in the file. Anyone given that file can read the notes. A facilitator's "Save a new copy
of the app" never includes notes. The study-group notes that used to sit under some answers are gone. A reader signed in on
the website has their notes in the account instead, so Save notes and "Save to file" are not offered there.

**On a phone.** The top bar keeps the menu, search, the class chip and (on the website) the account button; the
organization picker, day/night and the tour sit in the menu. The bottom bar is Dashboard, Library, Cards, Quiz and Board.

## What is inside (29 October 2026 build)

| Module | Count | Origin |
|---|---|---|
| Board questions | 307 | 232 from the PAM list, CSV and study decks; 20 Korea scenarios; 55 Class III and IV questions written for warrant-class practice, all AI-authored ones independently reviewed. The 49 questions written only for Grants or Agreements officers (USAMRAA and ACC-Warren) are left out; `src/data` keeps them for source tracing |
| Official answers | 181 | PAM list and 411th study-group decks |
| AI-drafted answers | 126 | drafted where the repository had none, plus the Class III and IV set; independently reviewed, badged |
| Study primers | 27 | mentor-voice explainers, one per board topic |
| Quiz items | 306 | four options each with a reason per option, reviewed; one for every board question except Q0114, whose source answer carries a superseded certified cost or pricing data threshold. Answer choices are always shuffled, and option lengths are balanced so the longest choice is right only about a fifth of the time |
| Arcade games | 8 | Threshold Run (104 cards plus practice cards each run), Deadline Dash (98 playable deadline cards plus date cards each run), Drop Zone (261 board questions and the points in their answers), Cite Express (195 board questions and the citations their answers use), Fiscal Asteroids (72 statements plus 8 generated each run), Clause Catcher (67 clauses), RFO Warp (91 citation pairs), Boss Board (the quiz bank) |
| Group games | 2 | Board Jeopardy (6 x 5, in the Board room); You're the KO (4 branching cases, in Scenarios) |
| RFO crosswalk | 139 verified pairs | old-to-new citation map, live-verified on acquisition.gov and the DoD class deviations |
| Thresholds | 33 | current dollar values with cites, marked "verify" until C&P confirms |
| Glossary | 224 | terms and acronyms |
| Resources | 48 | links, each checked (the FAR Companion, RFO.pdf and the FAI hub added 29 Oct 2026) |
| Process guide | 10 steps | 411th workflow, Policy v12, reciprocity note, VCE guide |

Verification detail: `content/VERIFICATION.md`.

## Who it is for

| Role | What they get |
|---|---|
| Candidate | Process guide, question library, primers, flashcards (spaced repetition), quiz, scenarios, timed mock board with rubric self-scoring, mentor, the Arcade, readiness dashboard; practice follows the warrant class they choose |
| Board member | Board console: balanced question sets, hidden answers, notes, rubric scoring, session export; study-group projector mode and Board Jeopardy |
| Facilitator | Everything above plus the content editor and "save a new copy of the app" |

Board-room views sit behind a local passcode the facilitator sets in Settings. It is a curtain, not security.

## The Arcade

Practice → Arcade opens full screen inside the app with eight animated canvas games built on the same content, listed in this
order: Threshold Run (car race across the warrant-class lanes), Deadline Dash (runner through protest and claim deadline
gates), Drop Zone (steer a parachutist onto the landing strip that carries a point from the board question's own model
answer), Cite Express (throw the rail switch to the track whose signal shows the citation the model answer uses), Fiscal
Asteroids (shoot the Purpose / Time / Amount / No-violation asteroid), Clause Catcher (catch the right clause number), RFO
Warp (fly through the portal with the new citation), and Boss Board (a boss battle answered with real board questions).
Drop Zone and Cite Express play the question bank itself, so every board question with answer points or citations is in a
game. During a game the top bar has "← All games" (back to the game list) beside "← Board Ready" (back to the app).

**Pace settings**, chosen on the Arcade home screen (Recruit is the default):

| Setting | Speed | Lives | Reading pause |
|---|---|---|---|
| Recruit | slow motion | 5 | every new question waits until the player presses Go |
| Regular | a little slower than full speed | 4 | short pause, then the question starts by itself |
| Veteran | full speed | 3 | none |
| Elite | faster than full speed | 2 | none |

**Question levels** inside every game: a run starts with easy questions and moves to medium, then hard, after every five
correct answers. Harder levels never speed the game up; the game slows down so there is more time to think.

**Warrant class**: the Arcade uses the same warrant setting as Quiz, Flashcards and Mock board (Settings → Profile, or the
picker on the Arcade home screen). A Class III candidate gets mostly Class III questions plus Class I and II fundamentals;
All classes mixes everything. No question repeats until the whole set for that class has been played, and missed questions
come back in later runs.

Scores are kept per pace setting and stay in the browser. Every miss is explained on the results screen. Board Jeopardy,
the study-group game, is in the Board room. The contract for adding games is `docs/ARCADE_CONTRACT.md`; games live in
`src/arcade/js/games/`.

## Distribute it

The simplest way is the website: https://rabinnapit.github.io/51C/boardready/ installs as an app and keeps itself current.
Print the install sheet (one Letter page with the QR code and the iPhone and Android steps) from Settings → Get the app →
Share it on the website, or from `handout/Board_Ready_Install_Sheet.html`, for a study group, a notice board or a new
candidate; the QR code alone is `handout/board-ready-qr.png` for slides and email. Where the network blocks the website,
use the files. Army email blocks .html attachments, so email the Word packages in
`dist/docx/` instead (the website's Settings page offers the same files).

1. Email "1 - READ ME FIRST - How to install Board Ready.docx" with the code document for the edition you need from `dist/docx/`: "4 - BoardReady-Candidate-Offline.html.docx" to share with candidates, "3 - BoardReady-Candidate.html.docx" for the candidate edition with the Ask an AI buttons, "2 - BoardReady.html.docx" for the full version. Inside the Army network the .html file itself can be shared on Teams or SharePoint; recipients click it and choose Open or Save.
2. Recipients follow READ ME FIRST: open the code document in Word, then File → Save As → Plain Text, type the file name with the quotation marks ("BoardReady-Candidate.html" or "BoardReady.html"), and choose UTF-8. That document lists the exact file size to expect.
3. They double-click the file. The first time, it offers the guided tour. Progress is kept in that browser (when the network allows browser storage) and can always be exported to a file from Settings → Data. Notes can also be saved into the HTML file itself with Save notes.
4. To move progress between devices with the files: Settings → Export progress file, then Import on the other device. On the website an account does this by itself.

## Content labels

Every answer shows a badge. Do not remove the badges.

| Badge | Meaning |
|---|---|
| Official answer | From the PAM Warrant Board Q&A list or a 411th study-group deck |
| AI draft · verify | Drafted by AI where the repository had no answer; reviewed, but confirm before relying on it |
| Open · write your own | No answer in the repository and no draft |
| Verify locally | Organization-specific; confirm with your policy office |
| Korea · confirm with C&P | Depends on a 411th/USFK procedure or SOP |
| RFO cites | Citations were updated to Revolutionary FAR Overhaul numbering (crosswalk shown) |
| Cite unverified | A citation could not be confirmed on acquisition.gov; the old cite was kept |

Thresholds in Regulation explorer are marked "verify" until the policy office confirms them.

## Update content (facilitator)

**In the app**: role Facilitator → Content editor. Edit or add questions, then "Save a new copy of the app".
A new dated HTML file downloads with the edits embedded. Redistribute it in place of the old file.

**From the spreadsheet** (rebuild): put the updated PAM export at `CORB2/Warrant Board Study Group - Question and Answer List.xlsx`, then

```bash
python tools/build_bank.py
python tools/merge_content.py
python tools/check_content.py
python tools/build.py
python tools/make_docx.py
python tools/publish_site.py
```

`build_bank.py` and `merge_content.py` look for the source lists in `corb/` and `CORB2/` beside the CORB folder (any parent of
the app that has them, or `CORB_SOURCES`). Dated content changes that are not in the source lists (the October 2026 re-check,
for example) live in `tools/content_patches.py`; `merge_content.py` applies them on every merge, and `python
tools/content_patches.py` applies them to `src/data` directly. `check_content.py` validates the data, the quiz bank, the owner notice, the terms, the QR code, the install sheet, the
What's new entry and every script before a build; GitHub Actions runs it first. `make_handout.py` (segno) remakes the QR
code and the install sheet: run it when `site_url` or the sheet's text changes and commit `handout/` (the PDF stays out of git). `publish_site.py` assembles `docs/boardready/` for GitHub Pages; the
workflow in `.github/workflows/pages.yml` runs all of this on every push to `main`, so nothing built is committed.

`build_bank.py` merges the xlsx, the legacy CSV and the study decks into `src/data/questions.json` and writes a change log to `content/bank_changelog.md`.
`merge_content.py` folds the agent-authored content in `content/out/` (drafts, primers, glossary, process, regulations, games, rubric, resources) into `src/data/*.json`.
`merge_content.py` also splits out any source-list question the fuzzy merge folded into another one, and regenerates `content/SOURCE_COVERAGE.md`, which traces every row of both source lists to its question and answer.
`merge_content.py` also checks that quiz answers do not give themselves away by length: it prints a WARNING (kept in `content/merge_report.md`) for any quiz item whose right answer is more than 30 percent and 15 characters longer than every other option, and when the right answer is the longest option in more than 35 percent of quiz items. Keep it near a quarter by making wrong options as specific as the right one.
`build.py` inlines everything, the Arcade included, into the three single-file editions and the web edition (`dist/web/`: `index.html`, `manifest.webmanifest`, `sw.js`, icons, `version.json` and the files as downloads) and refuses to build if any external resource sneaks in. It leaves out questions tagged only for Grants or Agreements officers (and their quiz items) and the study-group notes; `src/data` keeps both. The candidate edition leaves out `board.js`, `projector.js`, `jeopardy.js` and `editor.js` and sets `meta.edition` to `candidate`.
`make_docx.py` packages both files as Word documents for email, checks that the text comes back out exactly, and writes the READ ME FIRST instructions with the expected file sizes.

Rename the app by editing `app_name` in `src/data/meta.json` and rebuilding. The owner, copyright and terms text are `owner`, `copyright` and `terms` there (change `terms.version` and everyone accepts the new terms on their next open); `whats_new` is the About page's version list; `site_url` is the website (run `tools/make_handout.py` again if it changes). Change the next board date in the same file. The developer and maintainer name and email, shown on the About page and in the sidebar, are under `maintainer` in the same file.

## Development

```
src/index.html        template with placeholders; build.py expands it
src/css/              tokens → base → components → shell → views/*.css
src/js/core/          namespace, store, router, ui, data, speech, connector, scoring
src/js/views/         one file per view (registers itself)
src/data/*.json       content modules (inlined at build time)
src/arcade/           the Arcade: shell (js/app.js, js/core/engine.js), one file per game in js/games/, css/
src/web/              web edition only: sw.js (service worker), icons/ and favicon.svg (tools/make_icons.py)
handout/              the QR code and the one-page install sheet (tools/make_handout.py); the PDF is printed here, not committed
js/core/08a-terms.js  owner notice and terms of use (meta.terms), shown once before first use
js/core/09-pwa.js     web edition only: install page, service worker registration, update bar
js/core/10-account.js web edition only: optional accounts shared with B2B Exam Prep (sign-in, saving, combining two devices)
js/core/12-voices.js  web edition only: the app voices (four Piper voices, downloaded once, shared with B2B Exam Prep)
../supabase/          the account backend both apps use: migrations/ (tables and their rules) and functions/ (signup, delete-account)
tools/                build_bank.py, merge_content.py, content_patches.py, check_content.py, build.py, make_docx.py, publish_site.py, make_icons.py, make_handout.py, check_ladder.py, fetch_fonts.py, qa_browser.js, test_account.js
docs/CONTRACT.md      the build contract every module follows
```

Local preview: `python -m http.server 8766 --directory src` then open `http://localhost:8766/index.dev.html`. The web edition:
`python tools/publish_site.py` then `python -m http.server 8795 --directory ../docs/boardready` (the service worker registers on localhost).
To try accounts locally, serve the whole site folder the way GitHub Pages does, on a port the sign-up service accepts
(8790, 8791 or 8792): build B2B Exam Prep too (`python tools/build.py` in the repository root), then
`python -m http.server 8791 --directory ../docs` and open `http://localhost:8791/boardready/`; `http://localhost:8791/` is
B2B Exam Prep on the same origin, so the shared sign-in can be checked. A registered service worker hides a fresh build:
unregister it and clear the site's caches between builds.

## Mentor and "Ask an AI"

Mentor answers from the app's own content in every edition (`core/06-connector.js`, retrieval, no model). There is no
AI setting and no key. In the full, candidate and web editions, `core/06b-connector-network.js` adds one "Ask an AI"
block under Mentor's answers: Google AI Mode (`https://www.google.com/search?udm=50&q=`), ChatGPT
(`https://chatgpt.com/?q=`) and Claude (`https://claude.ai/new?q=`), each opened in a new tab in the reader's own
account with the prompt filled in. Explain sends the question with the board's context (warrant board, RFO numbering
since 1 February 2026, name the FAR, DFARS or AFARS cite); Critique asks the AI to grade the reader's answer against
the question, the board rubric and the app's study answer. Each prompt stays under 1,800 characters and a cut text ends
in "…". On Android the ChatGPT and Claude buttons go through `/51C/ask-ai.html` (served from the repository's
`src/web/root/`), a hand-off page outside both installed apps, so they open in the same in-app tab with an X as Google
does instead of in the ChatGPT or Claude app; the AI and the prompt travel in the address's `#` part, which never
reaches the web server.

The offline candidate edition leaves 06b out, shows no such links and says Mentor answers from the app only; `build.py`
refuses to build it if a network call or a link to those sites remains. The old AI connector (an endpoint and key in
Settings) is gone: each load deletes any key or endpoint a reader saved with it (`core/01-store.js`).

## Sources

PAM Warrant Board Q&A list (January 2026 extract), legacy WarrantQA CSV, 411th CSB study-group decks (April to July 2026),
Army Warranting Program Policy v12 (March 2026), 411th CSB Warrant Process Workflow (July 2026),
ACC Contracting Note 26-03 (May 2026), VCE-Warrants User Guide (February 2025), and, as of 14 September 2026, acquisition.gov, the DoD class deviations on acq.osd.mil, the AFARS effective 31 August 2026 with Appendix GG Revision 30, the eCFR and the U.S. Code.
Re-checked 29 October 2026 (`docs/PLAN-1.2.md`): acquisition.gov/far-overhaul and the DPCAP class deviations page; the Army policy and AFARS on PAM were not re-checked (CAC needed).
