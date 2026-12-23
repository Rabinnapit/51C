# B2B Exam Prep

**From day one to certified.** A plain-language guide for brand-new Army 51C contracting NCOs and 1102 contract
specialists working toward the **DoW Contracting Professional certification** (Back-to-Basics): a dated plan, the rules,
every course, lessons, practice exams, flashcards, games, a glossary and a FAR reference, in one file that works offline.

Unofficial training aid. Not endorsed by the U.S. Army, the Department of War or the Warfighting Acquisition University
(WarU, formerly DAU). Content checked 28 October 2026.

## Board Ready, in the same repository

`boardready/` holds **Board Ready**, the study and board-support app for the Army Contracting Officer Review Board (the
warrant board that comes after certification). It is built by the same workflow and served at
https://rabinnapit.github.io/51C/boardready/ (installable, offline, self-updating, with the same optional accounts as
this app); see `boardready/docs/README.md`.
The two apps share one code base (`CONTRACT.md`) and will be fused into one career-long guide later.

## Battle Staff Prep, in the same repository

`battlestaff/` holds **Battle Staff Prep**, an unofficial study app for the Army Battle Staff NCO Course: a day-by-day
plan, 18 lessons, flashcards, questions, timed writing practice, overlay and COA sketch drills, and orders drills. The
same workflow publishes it at https://rabinnapit.github.io/51C/battlestaff/. It works offline after the first open. All of
its study content is plain JSON; `battlestaff/README.md` says how to change it. Unlike the other two apps it has no build
step and does not share their code.

## Owner and license

B2B Exam Prep is owned by **SFC Rabin Napit** (© 2026 Rabin Napit, all rights reserved). This repository is public so the
app can be hosted free; that does not make it open source: see [LICENSE](LICENSE). The app asks every reader to accept
its short terms of use before first use (free for personal study and for sharing unchanged; no copying, changing,
rehosting or selling without written permission). The terms text is `terms` in `src/data/meta.json`; changing its
`version` makes everyone accept the new terms on their next open.

## What is inside (version 0.30.0)

| Area | What the reader gets |
|---|---|
| Home | A four-step onboarding (who you are: 51C, 1102 or mentor; your start date and goal; the look and a voice are optional), then one thing to do next, the next dated step, quick tiles and where you stand. |
| My plan | One page for the whole way to certified, in three tabs. **This week** and **All weeks**: the 6-month path to pass CON 3990V: 26 dated weeks (starting on the reader's start date, stretching for longer goals), each with a goal, lessons, a FAR reading, flashcards and a 10-question check, plus monthly timed checkpoints with target scores and two full simulations before exam week. Also the Class material check (every claim in the B2B class materials against the RFO FAR) and Test-taker tips (what people who took the exam say to know). **Steps and dates**: a dated checklist from week one to certified, with a timeline from start to the 36-month deadline; exports to Outlook (.ics) and prints. It shows one goal date, the same one as Home. The old Exam path address (`#/path`) lands here. |
| Certification 101 | The requirements (5 courses, 1 exam, 12 months), the course order, AITAS sign-up steps, the exam explained with pictures (the 11-step exam journey from the official roadmap and flowchart, the fine-print rules, retakes, the 36-month clock), tips from the WarU exam team, the official 150-question blueprint, an experience checklist with the WarU OJT tool, continuous learning points, the career path, credentials, reciprocity, 26 FAQs and dated sources. |
| Official documents | 26 DoW and WarU documents (exam FAQ, roadmap, flowchart, CON 7300V memo, Career Field Model, Competency Model, CL and reciprocity guidance, DoDI 5000.66 and the background memos), each linked to the official copy; 16 have a simple picture version, and 8 of them (27 pages) are stored in the file and open offline. |
| Courses | 19 courses: the five required (CON 1100V, 1200V, 1300V, 7300V, 1400V), the five online modules required before CON 1300V, exam and prep (CON 3910, 3900V, 3990V) and recommended courses for 51Cs. Each with format, length, prerequisites, what you learn, how to prepare and how to do well, plus "My status". |
| Lessons | 35 plain-English lessons organized like the exam (Guiding Principles, Pre-Award, Award, Post-Award, plus on-the-job topics such as contingency contracting for 51Cs), each opening with pictures you can play (each part lights up and is read aloud) and, for the dollar rules, Try it tools that answer for any amount, then an example, a memory aid, common mistakes, RFO citations and "Check yourself" questions. |
| How-to guides | 13 step-by-step checklists: first week, registering in AITAS, scheduling the exam, applying for certification, a simplified buy, price reasonableness, market research, unauthorized commitments, modifications, options, closeout, finding things in the FAR, and protests. |
| Practice test | 395 exam-style questions, every answer explained with a citation: 218 written for the guide, 143 from the B2B class practice exam checked against the RFO (each says whether it changed and why), and 34 on topics past test takers reported. Quick 10, practice by exam area, the class exam, missed-question review, and a timed exam simulator weighted like CON 3990V. Answer options are balanced, so the longest one is not a giveaway. |
| Flashcards | 14 decks with spaced repetition: FAR part titles (the 20 on the exam and all 53), acronyms, key terms, key numbers, deadlines, courses, certification facts, roles, contract types, and from the B2B class: the Jeopardy review, UCF sections, common forms and PIID letters. |
| Look and voice | Settings & help → Display: day or night (or match the device), six colour themes each with a day and a night look (Pine, Navy, Desert, Maroon, Slate, Black and gold), text size, motion, read-aloud voice and tone. The first visit asks for these in a four-step onboarding after who you are and your dates. |
| Arcade | A daily range card (three five-minute missions and a streak), a weekly 40-target qualification table scored like the Army rifle standard, seasonal range skins, a twelve-chapter campaign, a "Check this phone" 3D test, and seven games on the guide's own content, with four paces (Recruit to Elite), XP and ranks, sound and optional music, and a study list after every run: **Range Day** (the qualification range in real 3D: the tower reads a glossary clue, three plywood targets pop up carrying terms, you fire an M4A1 at the right one; physically based materials, an HDR sun, bloom, brass, splinters and bullet holes, drawn by three.js bundled in the file; scored Expert, Sharpshooter or Marksman like a rifle table), **Contract Quest** (RPG battles through the four exam areas and the Exam Citadel, all bank questions; the realm bosses are the four things that end careers, the Unauthorized Commitment, the Bid Bust, the Audit and the Protest, each with its own question family and a second-phase attack), **Supply Line** (a story convoy in real 3D: five checkpoints along the contract life cycle as real places, from dawn at the Ops Center to night at the FOB; crates for right answers, challenge coins for clean runs), **Fire Mission** (artillery in real 3D: an M777-style howitzer across a valley; thresholds, deadlines, forms, J&A approvals, contract types), **Qual Range** (the 2D pop-up range for the glossary's exam terms, scored Expert to Marksman), **Part Patrol** (space shooter in real 3D over a planet: FAR parts, UCF sections, PIID letters, boss fights on bank questions) and **Dispatch** (a floodlit sorting yard in real 3D: life-cycle phases, dollar thresholds, UCF parts, contract-type families). Works with a mouse, a keyboard or a touch screen, and on a phone held upright. The lobby opens with the campaign, **Your first year as a 51C**: chapters briefed by a drawn Contracting Master Gunner, three missions each (a range table, a convoy stop, a boss fight) on the month's lessons; all twelve chapters are open: the four exam areas, the review and the exam, then the first year on the job. The Master Gunner also reacts to answers in a bubble during play. Above the campaign sits **today's range card** (three five-minute missions picked for the date; a closed card a day builds a streak, repairable once a week), **this week's qualification table** (every answer fires one of 40 targets; 23 Marksman, 30 Sharpshooter, 36 Expert) and the **season** (fiscal-year quarters with range skins: Desert, Korea winter, Forest, High summer). Home shows the card and the badge. The four quick drills (FAR Part Match, Which phase?, Threshold check, Who carries the risk?) stay at the bottom of the lobby. |
| Look it up | Glossary of 254 terms (any acronym in the guide can be tapped for its meaning), FAR & key numbers (how to read a citation, all 53 RFO part titles, 44 old-to-new numbers, thresholds and deadlines, what changed lately) and 45 official links. |
| For everyone | Optional **accounts** on the website and the installed app (an email address and a password, or Continue with Google) that save progress to pick up on any phone or computer; **Buddy**, a chat bubble on every page that answers questions from the guide on the device (not an AI; one tap sends the question to Google AI Mode, ChatGPT or Claude in the reader's own account for more depth); a guided tour (the ? button), an About page with the developer and maintainer and a feedback button, a side menu that collapses to icons, read-aloud on every lesson, card and question with four downloadable App voices (US and UK, a woman and a man; Piper neural voices run on the device, offline after a one-time download from the owner's GitHub page) or the device's own voices (natural ones first), a Lively tone that rises on questions, settles at the end of a sentence and pauses after a heading, and contracting pronunciation; four text sizes; day mode by default with night and follow-my-device; search with `/`; works on phones; no network needed; progress can be saved inside the file itself. |

## How people get it: three ways

1. **The app (best): https://rabinnapit.github.io/51C/.** The first visit in a browser opens on the two-minute intro
   video (`src/web/root/intro.mp4`, and `intro-tall.mp4` for a phone held upright, both made by `teaser/`): it starts muted with its words under the picture, "Sound on"
   plays it with the voice, and Skip or the end of the video goes on to the install page. It never plays in the installed
   app or the offline file and only once per device; "Watch the intro" in About and Settings & help (and on Home until the plan is built) replays it.
   People scan the QR code with the phone's Camera app
   (print `handout/B2B_Exam_Prep_Install_Sheet.pdf`, or show the code on the guide's About page). The code carries
   `?install=1`, so the page that opens is always the app's install page with one button for that phone, even on a
   phone that chose "Not now" before. Android, Chrome: **Install app**, Chrome's own install box, one tap. Samsung
   Internet and the other Android browsers: **Install app** hands the page to Chrome, because the package they build
   themselves is blocked by Google Play Protect on Android 14 and later ("built for an older version of Android";
   re-checked 30 October 2026: [Samsung support issue 123](https://github.com/SamsungInternet/support/issues/123) has
   been open since April 2026 with no fix, and Progressier routes Samsung Internet users to Chrome for the same reason).
   The short list that appears on the way (Chrome, or the browser you are in) is Chromium's own rule for any hand-off
   from one browser to another (`ExternalNavigationHandler.isInsecureIntentToOtherBrowser`, in Samsung Internet since
   2024) and cannot be skipped from a web page, so the install page says "choose Chrome"; a reader who picks Samsung
   Internet instead comes back to `?install=chrome`, where the page explains the list rather than looping. The only
   route to a single tap on a Samsung phone that keeps Samsung Internet would be a Google Play listing (a Trusted Web
   Activity wrapper), not built. iPhone and iPad: Share, Add to Home Screen, Add, the only way Apple allows (in Safari,
   and since iOS 16.4 in Chrome and the other iPhone browsers); browsers inside other apps get **Open in Safari**. It
   is free, needs no app store and no account, and works offline after the first open. **When you change the content
   on GitHub, everyone gets the new version the next time they open it** with an internet connection, and a bar offers
   a reload if a newer version came out while they had it open. Progress stays on each person's device.
2. **The single file.** `B2B-Exam-Prep.html` (download it from the website's Help page, or build it locally into `dist/`).
   Put it on Teams or SharePoint, or a thumb drive. It works with no network. A copy keeps the date it was built, so a
   file someone saved last month will not update itself; its Help page links to the website for the newest version.
3. **Army email.** Email blocks `.html` attachments, so send the two Word documents instead (READ ME FIRST + the code
   document). They are on the website's Help page, or in `dist/docx/` after a local build.

Test whether `github.io` opens on your NIPR computer. If it does, use the website for everyone. If not, use the file.

## On GitHub

The guide lives in the public repository **Rabinnapit/51C** (https://github.com/Rabinnapit/51C), on a GitHub account
kept apart from the maintainer's personal one. Commits here use that account's private noreply address (set in this
repository's own git config). `.gitignore` leaves out the built files (`docs/`, `dist/`), which GitHub rebuilds, and
any PDF or Office documents you keep here for reference, so official course material never goes public by accident.

One-time setup (already described here so it can be repeated):

1. The repository must be **Public** (free GitHub Pages needs it; everything in the guide is public information).
2. In the repository: **Settings, Pages, Build and deployment, Source: GitHub Actions.** Ignore the workflows GitHub
   suggests; this repository brings its own.
3. Connect this folder and send it up:

   ```bash
   git remote add origin https://Rabinnapit@github.com/Rabinnapit/51C.git
   git push -u origin main
   ```

   The user name in the address makes Git Credential Manager sign in as **Rabinnapit**, separately from any other GitHub
   account on this computer. When its sign-in window opens, sign in with that account.
4. Open the **Actions** tab. "Build and publish B2B Exam Prep" runs now and after every future change. A green check means
   the app is live at https://rabinnapit.github.io/51C/. A red X on the very first run usually means step 2 was not
   done yet: do it, open the run and click **Re-run all jobs**.

## App voices (optional)

Settings & help → Display → Read aloud → Voice lists four App voices: Amber and Joe (US), Cori and Leo (UK). They are
[Piper](https://github.com/rhasspy/piper) neural voices that run on the device with ONNX Runtime Web inside a worker.
The first choice downloads the speech engine (about 31 MB) and that voice (about 63 MB) from the owner's second
GitHub Pages site, https://github.com/Rabinnapit/51C-voices (plain static files, served for $0), and keeps them in the
browser's Cache Storage; after that the voice works offline, on the website and in the installed app. Nothing the reader
listens to leaves the device. Why they exist: on Android, Chrome ignores the voice chosen from the phone's own list and
always uses the system default, so accent and gender could not be changed any other way. The phone's own voices stay in
the list (Apple's Enhanced and Premium voices are still the best choice on an iPhone). The offline NIPR file cannot
download anything and keeps using the computer's voices. Licences are in the voices repository's README and in About.

## Accounts (optional)

Readers tap **Sign in** in the top bar (website and installed app only) to continue with their Google account, or to
create an account with their name, an email address and a password, or to sign in. Their progress then saves to the
account a few seconds after each change and comes back on any device where they sign in, and Home greets them by first
name.

- **Where:** the Supabase project **51C** (ref `efnoeusptnedvlaiomaa`, region us-east-1, free plan), kept apart from the
  owner's other Supabase projects. `src/data/meta.json` → `sync` holds its address and the *publishable* key, which is
  meant to be public; the database rules, not the key, protect the data.
- **What is stored:** each account's name, email address and one `progress` row with the app's state; for a Google sign-in,
  Supabase also keeps the identity Google shares (name, email address, profile picture link, Google account ID). Each
  signed-in reader can read and write only their own row (row-level security); signed-out visitors cannot read the
  table at all.
- **Board Ready uses the same accounts** (since its 1.3.0). The two apps are served from the same website, so they share
  the sign-in in a browser: `localStorage` `b2b.account` `{name, email, uid, access, refresh, exp, lastSync, lastLocal}`.
  Signed in to one means signed in to both, and signing out of one signs out of both. Board Ready's progress is its own
  row in its own table, `boardready_progress` (same rules; `supabase/migrations/20261128130000_boardready_progress_table.sql`),
  and it never reads or writes `progress`. Deleting an account deletes both rows. **Keep the key `b2b.account` and its
  shape stable, or change both apps together**; `lastSync` and `lastLocal` are this app's own and Board Ready only
  carries them over. Details: `boardready/docs/README.md` (Accounts) and `boardready/docs/CONTRACT.md`.
- **Sign-up:** the `signup` function creates accounts that work at once (no confirmation email: the free plan sends only
  a few an hour) and stores the name. `delete-account` deletes the caller's own account and its progress in both apps.
- **Google sign-in** is on (`src/data/meta.json` → `sync.google`): the sign-in and sign-up pop-ups start with
  "Continue with Google". The app sends the reader to Supabase's `/auth/v1/authorize?provider=google` with `redirect_to`
  set to the page's own address; Supabase sends them to Google and back, and the session arrives after `#` in the
  address, where `src/js/core/10-account.js` picks it up, saves the first sync and greets the reader by the name on
  their Google account. A Google account with the same email address as an existing email-and-password account is the
  same reader (Supabase links identities with the same verified email address). It was set up by hand, by the owner, in
  two dashboards; the only secret (the Google client secret) lives in those dashboards, never in the app or this
  repository:
  1. Supabase dashboard → project 51C → Authentication → URL Configuration: Site URL `https://rabinnapit.github.io/51C/`;
     redirect URLs `https://rabinnapit.github.io/51C/**`, `http://localhost:8791/**` (the built site served locally)
     and `http://localhost:8790/**` (the source served locally).
  2. Google Cloud Console, signed in as the owner (rabinnapit700@gmail.com): project **B2B Exam Prep** (ID
     `b2b-exam-prep-51c`, no billing account); Google Auth Platform (the OAuth consent screen): External, app name
     B2B Exam Prep, the owner's support email, authorized domains `rabinnapit.github.io` and `supabase.co`, published
     (in production: only the basic sign-in scopes are used, so no Google verification is needed); an OAuth client of
     type Web application named "B2B Exam Prep web" with the authorized JavaScript origins
     `https://rabinnapit.github.io` and `http://localhost:8791` and the authorized redirect URI
     `https://efnoeusptnedvlaiomaa.supabase.co/auth/v1/callback`.
  3. Supabase → Authentication → Sign In / Providers → Google: enabled, with that client's ID and secret pasted in.
  To switch Google off again, set `sync.google` to false, build and publish; readers who signed in with Google stay
  signed in on their devices until they sign out.
  - **The name on Google's screen.** Google shows "to continue to efnoeusptnedvlaiomaa.supabase.co" until the app's
    *branding* (name and logo) passes Google's brand review. Groundwork done on 30 October 2026: the site has public
    `terms.html` and `privacy.html` (written by `tools/build.py` from `meta.terms`), the Branding page links to them,
    `https://rabinnapit.github.io/51C/` is a verified Search Console property of rabinnapit700@gmail.com (the
    verification file lives in `src/web/root/` and is copied to the site root: keep it), and the 120-pixel logo is
    `src/web/icons/logo-120.png`, uploaded on the Branding page and saved. The first "Verify branding" run (30 Oct
    2026, about 06:40 Korea time) came back with one issue: the home page site "is not registered to you: verify
    ownership, then wait 24 hours". Ownership was verified minutes earlier, so the next step is simply to open
    Google Cloud → Google Auth Platform → Branding → the "Information and summary" (i) button → Verification status →
    View issues → "I have fixed the issues" → Proceed, a day or more later. Google did not object to the Supabase
    domain in the authorized domains. Sign-in keeps working while branding is unverified; Google just shows the
    Supabase host name instead of the app's name and logo. Supabase's custom auth domain (about $10 a month) would
    put the owner's own domain there too; the $0 plan skips it. (Should the Google client ever be reset, Supabase holds a Client
  Secret you can replace there; nothing in the repository changes.)
- **Password reset** is built in but stays off (`sync.reset` false) because the app sends no email by design. Turning it
  on would need only `sync.reset` true, a build and a publish (the Site URL and redirect URLs above are already set),
  but then Supabase would send reset emails from its shared free sender, which allows only a few an hour.
- **Free-plan note:** Supabase pauses a free project after about a week with no activity. `.github/workflows/keepalive.yml`
  pings it every third day (free; GitHub turns scheduled workflows off after 60 days without a push, and any push turns
  them on again). If accounts ever stop working after a quiet spell, open the project in the dashboard and choose
  Restore. The guide keeps working on each device meanwhile. There is no email password reset by design (no email to
  maintain): a reader who forgets a password continues with Google or creates a new account, or the owner sets a new
  password in the dashboard.
- **Managing users:** Supabase dashboard → project 51C → Authentication → Users (deleting a user deletes their progress).
- **Sources:** `supabase/migrations/` (the table and its rules), `supabase/functions/signup/` and
  `supabase/functions/delete-account/`.

## The QR code and install sheet

`python tools/make_handout.py` (needs `pip install segno`; Microsoft Edge prints the PDF) reads `site_url` from
`src/data/meta.json` and writes `handout/b2b-exam-prep-qr.svg` and `.png`, the printable
`handout/B2B_Exam_Prep_Install_Sheet.html` and its PDF (PDFs stay off GitHub; print it from this computer), and the code
the About page draws (`app_qr` in `meta.json`). The code carries `site_url` + `?install=1`, so a scan always lands on the
install page (after the intro video on a first visit). The sheet's counts (lessons, questions, games) come from the
content. Run it again when the address changes or the counts do: the code points at the address, and the address always
serves the newest version.

The workflow checks the content, builds the website, the offline file and the Word email package, and publishes them.
If a check fails, the old site stays up and the Actions tab says what is wrong.

## Update the content

Content is plain text in `src/data/*.json`, not inside the code. Typical updates:

| What changed | File to edit |
|---|---|
| A FAR or DFARS rule, number or threshold | `far.json` (numbers, deadlines, old-to-new), plus the lesson that teaches it in `lessons-*.json` and any question in `quiz-*.json` |
| News readers should see | `updates.json` (newest first; it also shows on Home) |
| A course or the certification rules | `courses.json`, `cert.json`, `plan.json` |
| A new practice question or a fix to one | `quiz-*.json` (exactly one option has `"correct": true`; every option has a `"why"`) |
| A term | `glossary.json` |
| A link | `links.json` |
| Version number, maintainer, disclaimer | `meta.json` |

Then commit to GitHub (GitHub Desktop: Commit, then Push; or edit the file directly on github.com and click Commit
changes). The site rebuilds itself in about two minutes. Easiest of all: open this folder with Claude and ask, for
example, "The SAT changed to $X on <date>; update B2B Exam Prep", then push.

Before relying on a change, run the checks locally if you can:

```bash
python tools/check_content.py
```

```bash
python tools/build.py
```

```bash
python tools/make_docx.py
```

`check_content.py` catches broken links between files, duplicate ids and questions without exactly one right answer.
`build.py` writes `dist/B2B-Exam-Prep.html` (offline), `dist/B2B-Exam-Prep-Preview.html` (claude.ai preview) and `docs/` (the
website). `make_docx.py` (needs `pip install python-docx`) writes the Word email package. Local preview: run
`python -m http.server 8790 --directory src` and open `http://localhost:8790/index.dev.html`.

## From test version to app

1. **Now (0.30):** ready for everyone. Readers use Settings & help, then "Send feedback" or "Report a problem" (see `TESTERS.md`).
2. **Website:** GitHub Pages as above. It is already a Progressive Web App: installable on Android, iPhone, Windows and Mac,
   works offline, updates itself.
3. **App stores, later:** the same website can be wrapped for Google Play and the Apple App Store (for example with
   PWABuilder or Capacitor) without rewriting it. Government phones often cannot install store apps, so the installable
   website will likely stay the main way in.

## Fusing with Board Ready

B2B Exam Prep is built on Board Ready's architecture on purpose: the same build approach (src to one HTML), the same core API
(`window.CORB`), compatible data shapes (glossary, quiz items, resources) and a matching design system. The plan for
merging them into one career-long guide is in `CONTRACT.md`.

## Files

```
src/            the app: index.html template, css/, js/core/, js/views/, js/arcade/ (Arcade engine and games), data/*.json (content), web/ (icons, service worker)
tools/          check_content.py, build.py, make_docx.py, fetch_fonts.py, make_icons.py
content/        SOURCES.md (what was checked, where, when), VERIFY.md (items to confirm locally),
                CLASS-MATERIAL-CHECK.md (the B2B class materials checked against the RFO FAR)
.github/        the GitHub Pages workflow
docs/, dist/    built output (not committed; rebuilt by the workflow)
CONTRACT.md     architecture, data formats, content rules and the Board Ready fusion plan
TESTERS.md      a ready-to-send note for test users and what to look for
CHANGELOG.md    what changed in each version
```

Maintainer: SFC Rabin Napit. Fonts: Archivo, Manrope, JetBrains Mono (SIL Open Font License).
