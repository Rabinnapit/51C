# Confirm locally before wide release

These items carry a "Verify locally" note in the guide or rest on secondary sources. The maintainer (or the official
WarU material, when it arrives) should confirm or correct them.

| # | Item | Where it appears | Why it needs checking |
|---|---|---|---|
| 1 | How Army members submit the certification request (CAMP, who approves) | FAQ "How do I apply for the certification once I am done?"; how-to "Apply for your certification"; plan step "Apply for your certification" | Maintainer confirmed 29 Oct 2026: the request goes through CAMP by personnel authorized in CAMP. Who exactly, and the approval time, are in the RFI (`content/RFI-2026-10-29.md`) |
| 2 | Whether AATC (the 51C MOS course) counts toward any CON course | FAQ "Does the 51C course at TAAS count for any certification course?" | Answered 30 Oct 2026: USAASC's NCO career planning page says AATC gives the WarU course equivalencies, leaving experience, CON 3900V or 3910 and the exam. Each Soldier should still confirm on their WarU transcript |
| 3 | AITAS screens and approval routing | Certification 101, Sign up; how-to "Register for a WarU course (Army)" | From USAASC FAQ snippets; routing differs by organization |
| 4 | Your brigade or unit goal (often 6 months) and what it covers | Home setup; My plan; FAQ "Do I have to finish in 6 months?" | Maintainer confirmed 29 Oct 2026: 6 months in most contracting support brigades. Whether it is published policy is in the RFI |
| 5 | What happens to 51Cs who miss the 36-month deadline | FAQ "What if I miss the 36-month deadline?" | Maintainer confirmed 29 Oct 2026: usually an exception to policy. Its length and approver are in the RFI |
| 6 | Subcontracting plan threshold over $900,000 ($2 million construction) | FAR & key numbers | Confirmed 28 Nov 2026: read in the RFO text of FAR Part 19 on acquisition.gov |
| 7 | Subcontract flow-down figures for certified cost or pricing data in DoW's Part 215 deviation | Lesson "Cost analysis, certified data and cost principles" | The deviation's figures differ in places from the $10 million prime threshold |
| 8 | DAU to WarU rename date (7 November 2025) | What changed lately; FAQ "DAU or WarU?" | Date from press coverage of the announcement |
| 9 | Job systems and roles for new members (PIEE, ACWS, GFEBS and others) | Lesson "The systems you will use"; how-to "Your first week checklist"; plan step "Set up your accounts" | Differs by office. Maintainer confirmed 29 Oct 2026: a role takes 2 to 3 weeks depending on the Soldier's request and the local system administrator |
| 10 | How position coding and the IDP are shown | Plan steps "Confirm your position is coded for contracting" and "Write your Individual Development Plan (IDP)" | Differs by organization |
| 11 | New-51C onboarding programs | Plan step "Ask about new-51C onboarding in your command" | Maintainer confirmed 29 Oct 2026: MICC's program is Next Generation Acquisition Professional (NGAP); other brigades run their own, not published |
| 12 | Contingency procedures, FOO and paying agent limits | Lesson "Contingency contracting basics (for 51Cs)" | Differs by theater and command |
| 13 | Overseas GPC above the micro-purchase threshold | Not taught (left out on purpose) | Board Ready found the $25,000 DFARS 213.301 authority displaced by the RFO deviation; confirm with the GPC program before adding it |
| 14 | Applying FAR Part 19 outside the United States | Question T022; Class material check "Small business overseas"; week 6 | The RFO says COs may apply Part 19 overseas (19.000(b)(1)(ii)); DoW or Army may limit that by deviation or policy |
| 15 | DFARS rule on debriefing follow-up questions (2 and 5 business days) | Class material check "Debriefings"; week 16 note | Confirmed 28 Nov 2026 in DoW's current deviation text: DFARS 215.301-71 (the Day 4 slide's 215.506-70 is the older number). Written into the check and the week note |
| 16 | Automated contract closeout criteria (FFP up to $500K) | Class material check "Automated contract closeout" | Confirmed 28 Nov 2026 in DoW's current PGI: 204.308-170 (the slide's 204.804-3 is the older number). Firm-fixed-price line items only, not over $500,000, none of eleven listed clauses |
| 17 | Exam pool size (about 600) and about 10 unscored questions | Class material check "Exam format" | From the Day 1 slide; not in the official exam FAQ |
| 18 | Contracting Study Guide V9 (19 May 2025) | Exam path, Class material check, Your class files | The maintainer supplied a readable copy on 29 Oct 2026; it predates the RFO, so its FAR numbers are old. Checked against the guide; see `content/AUDIT-2026-10-29.md` |
| 19 | DFARS section numbers | Lessons 9, 23, 27, 33; FAR & key numbers old-to-new table | Since 28 Nov 2026 the guide cites DoW's DFARS RFO class deviation text (237.872, 215.202-71, 215.103-72, 215.301-71, 225.771). acquisition.gov's codified DFARS still shows the older numbers (237.172, 215.371-2, 215.101-2-70, 215.506-70, 225.371). If WarU's exam material uses the older ones, say so in the lessons |
| 20 | DoW adoption of the 17 Nov 2026 integrity-records text (R/Q records in SAM.gov, no more "FAPIIS") | Lesson 23; glossary SAM; What changed lately | The FAR Council changed its model text and expects each agency to follow in its own deviation; DoW's had not been posted on 28 Nov 2026 |

When an item is confirmed, update the content, remove the `verify` note if it no longer applies, and add an entry to
`updates.json`.
