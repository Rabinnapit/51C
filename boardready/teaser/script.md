# Board Ready intro video: script, claims, shots and build (v1.3, 6 December 2026)

v1.3 (6 December 2026, with Board Ready 1.6.0): the chat bubble is "Ask Mentor" now (line L12a and its caption card
say so), and the whole cut was filmed again on 1.6.0. Same timeline, 119.2 s.

v1.2 (5 December 2026, with Board Ready 1.5.0): after the crosswalk, a new shot ("source", 4.8 s, line L07b) opens the
new number's link: acquisition.gov's RFO Part 6 comes up at FAR 6.103-1, under an address bar. Everything after it is
two bars later, so the film runs 119.2 s.

v1.1 (2 December 2026): the class shot also picks the organization (line L04b, 2.4 s longer), and the dollar
thresholds left the regulation shot (2.4 s shorter), so the film still runs 114.4 s. v1.0 was published on
29 November 2026 with Board Ready 1.4.0.

A 119-second introduction, made the same way as the B2B Exam Prep teaser (`<repo>/teaser/`): real screens of the app
(1.6.0) driven by a visible cursor (or taps), one narrator, captions, three title cards, and a procedural music bed
whose hits land on the cuts. There are two cuts of one film, on one timeline, with one sound mix and one captions file:

- **wide**, 1920 x 1080: the app in a 1280 x 720 window filmed at 2x, captions at the lower left.
- **tall**, 1080 x 1920: the app in a 360 x 560 window filmed at 3x, under a 240 px band that carries the caption, so
  nothing covers the app. A phone held upright plays this one (`meta.intro.tall`, `core/13-intro.js`).

**Audience.** Contracting officer candidates, and the people who decide what they study.

**Outputs.** `Board_Ready_Intro_1080p.mp4` (28 MB at most), `Board_Ready_Intro_Email_720p.mp4` (under 20 MB),
`Board_Ready_Intro_Phone_1080x1920.mp4` and `..._720x1280.mp4`. They are not in git. The copies the app plays are in
`../src/web/root/` (`intro.mp4`, `intro-tall.mp4`, their posters, `intro.vtt`), made by `build/webcopy.py`.

**Voice and music.** Edge neural "Andrew" (rate -5 %, pitch -3 Hz). The bed is B2B's "Day One" two semitones lower
(`build/music.py`), 100 BPM, so a bar is 2.4 s; the hits are at 14.4, 38.4, 76.8 and 108.0 s (the second one a bar
later than B2B's since v1.1, the last two two bars later since v1.2).

## Claims: what every number and promise rests on

Everything said or shown has to be true of the web edition. Check this list before any recut. The first draft said four
things that were not true, and they are listed so they do not come back.

| Said or shown | Rests on | Do not say |
|---|---|---|
| "More than 300 practice questions", "307 practice questions" | `CORB.DATA.questions` in the web edition: 307, of which 232 are from the source lists and 75 were written for practice (`sources[].src` starts with `ai-authored`) | that they "could come up" on a board |
| "Every answer has a label: official, or draft" | `answer_status`: 181 official, 126 AI draft, none without one | that every question has a citation (106 have none) |
| "10 steps, who does what, in what order" | `process.steps`: 1 to 9 run from application to appointment, 10 is transfers | "10 steps, from application to appointment" |
| "Scored on a practice rubric" | `rubric_board.rubric.note`: a generic study rubric; the 411th's own scoring sheet is the only one of record | "the board's rubric" |
| "306 items, a reason for every choice" | `mcq`: 306 in the web edition, and all four options of each have a `why`; the quiz shows them all | |
| "Your practice follows it" (the warrant class) | the class chip: questions for that class and the lower classes | |
| "Pick your organization, and the questions are tailored to your unit and location" | the organization picker (the top bar; on a phone, the foot of the menu), `units.json` and `core/04-data.js`: the question lists show that organization's own questions plus the ACC-wide set (213 of the web edition's 307), so 214 to 241 instead of 307; practice (the Quiz and the Arcade) leaves out the other organizations' local procedures (Korea's LCS & SOFA, Germany's ABG-75); the 411th CSB also leaves out grants and agreements. The app answers a choice with "Showing <the organization's full name>" | that every organization has many questions of its own (USACE Dallas and MICC HQ have one each, ACC-WRN two), or that the app knows each organization's local procedures |
| FAR 6.302-1 is now FAR 6.103-1 | `regulations.crosswalk`, verified | |
| "Follow a citation, and it opens right at that section of the regulation"; the RFO Part 6 page at 6.103-1 | `core/04-data.js` (`citeUrl`) and `tools/test_cites.js`: of the 2,680 different citations in the content, every FAR, DFARS, PGI and AFARS citation that `tools/far_anchors.py` or `tools/cite_links.py` found on its page opens at its own place there (a cited FAR paragraph is also marked), and a U.S. Code section opens its own page on Cornell LII. The shot opens the crosswalk's answer, FAR 6.103-1, live on acquisition.gov | "every citation" (a document cited by name, such as an Army regulation, may open its home page or nothing), or that every citation opens at the paragraph (only FAR paragraphs are marked) |
| "Eight games" | the Arcade's lobby | |
| "Answered from the app, on your device" | `core/11-buddy.js` has no network code (`tools/test_buddy.js` checks) | |
| "Your progress follows you", "New versions arrive by themselves", "No app store", "Free" | accounts (1.3.0), the service worker, the install page | |
| "Built by a 51C, for warrant board candidates" | the owner | "for the warrant board" (it reads as official) |

The end card says: owned and built by SFC Rabin Napit; a training aid, not official guidance; not endorsed by the Army
or the DoW. No other person is named anywhere.

## Narration

| at | id | line |
|----|----|------|
| 0:00 | L01 | Your warrant board is coming, and there is a lot to study. |
| 0:06 | L02 | Working through a spreadsheet is no way to get ready. There is a better way. |
| 0:15 | L03 | This is Board Ready. Prepare the packet. Master the board. |
| 0:20 | L04 | Pick your warrant class once, and your practice follows it. |
| 0:24 | L04b | Pick your organization, and the questions are tailored to your unit and location. |
| 0:29 | L05 | More than three hundred practice questions. Every answer has a label that says how far to trust it: official, or draft. |
| 0:39 | L06 | The warrant process, step by step, with the packet checklist. |
| 0:46 | L07 | The FAR overhaul moved the numbers. Look up the old citation, and get the new one. |
| 0:53 | L07b | Follow a citation, and it opens right at that section of the regulation. |
| 0:58 | L08 | Flashcards that bring back what you miss. |
| 1:03 | L09 | A quiz that explains every choice, right or wrong. |
| 1:10 | L10 | Then say it out loud: a timed mock board, scored on a practice rubric. |
| 1:17 | L11 | Then the Arcade: eight games on the same content. In Threshold Run, you race into the lane of the class that can sign. |
| 1:27 | L12 | Ask Mentor. — What goes in the warrant packet? — Answered from the app, on your device. |
| 1:34 | L13 | Sign in, and your progress follows you. |
| 1:39 | L14 | On your phone, your laptop, or your tablet. New versions arrive by themselves. No app store. Free. |
| 1:49 | L15 | Built by a 51C, for warrant board candidates. Board Ready. Sign with authority. |

The voice says FAR as a word, so its line is spelled "far". The written captions use the app's spelling.
`webcopy.py` stops if a line was reworded and its caption was not.

## Shots (every cut is on a bar line)

| t | clip | screen |
|---|------|--------|
| 0:00 | c_open | "300+ PRACTICE QUESTIONS. / One warrant board." |
| 0:05 | home | the first page, pulling back; Start studying; the dashboard's first steps |
| 0:14 | c_title | HIT · "Board Ready / Prepare the packet. Master the board. Sign with authority." |
| 0:19 | setup | on the flashcards: the class chip, Class II, and "10 new cards · Class II"; then the organization picker, its list, 411th CSB · Korea, and the app's "Showing 411th Contracting Support Brigade (Korea)". A select's open list is drawn by the system, outside the page, so the film draws it from the select's own options: on a computer the list under the top bar's picker, on a phone (the picker at the foot of the menu) the dialog with a radio button per organization. The shot starts on All organizations and ends on the 411th, which every later shot shows |
| 0:28 | library | search "berry", the Berry Amendment question (Q0045), its label, answer and citations |
| 0:38 | process | HIT · the steps; the packet checklist, two items ticked |
| 0:45 | regs | Where did it go? FAR 6.302-1 → FAR 6.103-1 |
| 0:53 | source | the answer's new number, FAR 6.103-1, is a link: the pointer opens it and the page it opens comes up under an address bar (acquisition.gov's RFO Part 6, scrolled by the browser to 6.103-1 and clear of the site's fixed header). The page is filmed live in its own window at the app's size, before the shot starts, so its load time is not in the film |
| 0:58 | cards | Q0003: the question, the flip, a grade, the next card |
| 1:02 | quiz | what an indefinite-quantity award must obligate; the right choice; a reason for every choice |
| 1:10 | mock | Q0130 (allowable and allocable costs); the clock; the model answer; a score on the rubric |
| 1:17 | arcade | HIT · the lobby; Threshold Run, a $92K action: from lane II into lane I, the gate opens. In the tall cut, the action and the four classes are also written large under the game, read live from the game |
| 1:26 | buddy | the Ask Mentor bubble; the question typed; the packet as a numbered list |
| 1:34 | signin | Sign in, and the account screen |
| 1:38 | phone | "On your phone. On your laptop. On your tablet." / "New versions arrive by themselves." / "Free. No app store." with a phone showing the dashboard, a flashcard and the Arcade |
| 1:48 | c_end | HIT · Board Ready, "Sign with authority.", the QR code of the app's address; fade out |

## Build (in `build/`; Edge, ffmpeg and `pip install playwright edge-tts pillow soundfile scipy` needed)

0. `python tools/build.py && python tools/publish_site.py ../docs/boardready` (in `boardready/`). To keep building the
   app while filming, copy `docs/boardready` somewhere and film the copy: `TEASER_DOCS=<its parent folder>`.
1. `python narration.py ../narration lines`, then `missing` until every line exists: the voice service often answers
   "NoAudioReceived". `missing` also records any line whose words changed.
2. `python cards.py all` renders the title cards and captions of both cuts, `python music.py` the bed.
3. `python capture.py ../frames_smoke 1` and `python capture.py ../frames_tall_smoke 1 tall` film quick trials;
   `python sheet.py <dir> all` makes a sheet per shot to look at. Then film `python capture.py ../frames 2` and
   `python capture.py ../frames_tall 3 tall`. Two captures at once need different ports (`TEASER_PORT`).
   - Film the whole cut whenever the app changed: a few shots on their own still get the right class, but shots from
     different builds can disagree.
   - The film's clock always says 9 a.m., so the greeting is always "Good morning".
   - What comes up at random is fixed by a seed per shot, set at the click. `python capture.py <dir> 1 wide seeds`
     lists what other seeds bring, with lengths: a phone screen holds little.
   - Never use Playwright clicks or hovers: they wait on an animation clock that this script has replaced.
4. `python assemble.py` (wide, and the sound mix), then `python assemble.py tall`. `--finish` keeps finished clips.
5. `python verify.py wide` and `python verify.py tall`: a frame every 2 s, the narration against the shots, the
   loudness, and any frozen or black stretch. Look at the sheets.
6. `python webcopy.py all` writes the copies the app plays into `../src/web/root/`; then build the app again.

Heavy products (frames, clips, cards, audio, MP3s, MP4s, logs) stay out of git (`.gitignore`).
