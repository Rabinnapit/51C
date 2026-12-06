"""Dated content patches applied on top of the merged content.

  python tools/content_patches.py      patches src/data/*.json in place (no source spreadsheet needed)

tools/merge_content.py also calls apply() just before it writes src/data, so a future merge from the source lists and
content/out keeps these changes: they live in one place, here, instead of in both content/out and src/data.
Each patch is dated and names its source. Add new patches at the end of PATCHES; never edit an applied one.
"""
import json
import sys
from pathlib import Path

APP = Path(__file__).resolve().parents[1]
DATA = APP / "src" / "data"


def _by(items, key, value):
    for it in items:
        if it.get(key) == value:
            return it
    return None


def _ensure(items, key, value, record):
    """Append record unless an item with the same key already exists; return the item."""
    it = _by(items, key, value)
    if it is None:
        items.append(record)
        return record
    return it


# ---------------------------------------------------------------- 29 October 2026
def patch_2026_10_29(mods):
    """Re-check of the official sources on 29 Oct 2026 (docs/PLAN-1.2.md): FAR overhaul rulemaking status, DoD class
    deviations, CAS thresholds now in force, the Army 8(a) competition memo, Department of War and WarU naming."""
    regs = mods.get("regulations")
    if isinstance(regs, dict):
        ups = regs.setdefault("updates", [])
        for u in [
            {"id": "rfo-status-2026-10", "date": "2026-10-29", "title": "Where the FAR overhaul stands", "status": "verify",
             "text": "The RFO numbering has governed FAR, DFARS and AFARS practice since 1 February 2026 through class deviations (Army Warranting Program Policy v12). Formal rulemaking is under way: the FAR Council published its first proposed rules on 23 June 2026 (20 parts) and a second batch on 18 September 2026 (Parts 8, 9, 12, 13, 14, 15, 16, 17, 27, 28, 35, 36, 38, 44, 47 and 51 with their Part 52 clauses; comments closed 19 October 2026). No final rule had been published by 29 October 2026, so the deviation text still governs and the citations in this app stand. Part 19 (small business) is expected in a later batch.",
             "url": "https://www.acquisition.gov/far-overhaul",
             "source": "acquisition.gov/far-overhaul (page updated 26 Oct 2026); the Federal Register notices as reported by Wiley Rein, Nextgov and Washington Technology, September 2026. Secondary reports: confirm against the Federal Register before quoting a date in the board."},
            {"id": "dod-deviations-2026-10", "date": "2026-10-29", "title": "DoD class deviations since the September check", "status": "verify",
             "text": "2026-O0025 Revision 3 (3 September 2026) implements RFO FAR Part 40, information security and supply-chain security, in the DFARS. 2024-O0006 Revision 2 (7 October 2026) revises the prohibition on Russian fossil fuel business operations. Nothing new on warrants, justification and approval tiers, protests, claims or debriefings.",
             "url": "https://www.acq.osd.mil/dpap/dars/class_deviations.html",
             "source": "DPCAP class deviations page, read 29 Oct 2026"},
            {"id": "cas-in-force-2026-10", "date": "2026-10-01", "title": "CAS thresholds now in force", "status": "verified",
             "text": "Since 1 October 2026 the Cost Accounting Standards applicability threshold is $35 million and full coverage starts at $100 million (CAS Board final rule, 91 FR 56056; DFARS 230.201-70 per Class Deviation 2026-O0006 Rev. 1). The old $7.5 million trigger exemption no longer exists.",
             "url": "https://www.federalregister.gov/documents/2026/09/01/2026-17901/increase-of-monetary-thresholds-and-other-matters-related-to-cost-accounting-standards-program",
             "source": "91 FR 56056 (published 1 Sep 2026, effective 1 Oct 2026), read in September"},
            {"id": "army-8a-competition-2026-04", "date": "2026-04-07", "title": "Army preference for competition in the 8(a) program", "status": "verify",
             "text": "An ASA(ALT) memorandum signed by the Deputy Assistant Secretary of the Army (Procurement) on 7 April 2026 directs Army contracting activities to use competitive procedures as the preference over 8(a) sole source to the maximum extent practicable. Emergency acquisitions under FAR Part 18 are not barred, and small business sole-source and set-aside awards above $20 million go to a senior-level review. Statutory sole-source authority for Alaska Native Corporations, tribes and Native Hawaiian Organizations is unchanged. Added to the small-business primer; confirm the memo on PAM before citing it.",
             "url": "", "source": "Schwabe, Williamson & Wyatt summary of the memorandum (secondary source); the memo itself is on PAM"},
        ]:
            _ensure(ups, "id", u["id"], u)
        th = _by(regs.get("thresholds") or [], "id", "cas_applicability")
        if th:
            th["value"] = "$35,000,000 (since 1 Oct 2026)"
            th["applies"] = "governmentwide (statute); contracts and subcontracts awarded on or after 1 Oct 2026 (before that: $2,500,000, TINA-linked)"
            if "Update 29 Oct 2026" not in (th.get("notes") or ""):   # run again on patched data, it must not add the line twice
                th["notes"] = (th.get("notes") or "") + " Update 29 Oct 2026: the rule is now in force; the board answer is the single $35 million applicability threshold."
        th = _by(regs.get("thresholds") or [], "id", "cas_trigger_exemption")
        if th:
            th["value"] = "Eliminated 1 Oct 2026 (was $7,500,000)"
            th["applies"] = "no longer in force: removed by 91 FR 56056 effective 1 Oct 2026; the single $35 million applicability threshold replaced it"
            if "Update 29 Oct 2026" not in (th.get("notes") or ""):
                th["notes"] = (th.get("notes") or "") + " Update 29 Oct 2026: eliminated; keep only as history."
        regs["verified_on"] = "2026-10-29"
        notes = regs.get("notes")
        note = "29 Oct 2026: acquisition.gov/far-overhaul and the DPCAP class deviations page re-checked; thresholds unchanged apart from the CAS rows; the PAM-hosted Army policy and AFARS not re-checked (CAC needed)."
        if note in (notes if isinstance(notes, list) else [notes or ""]) or (isinstance(notes, str) and note in notes):
            pass
        elif isinstance(notes, list):
            notes.append(note)
        elif isinstance(notes, str):
            regs["notes"] = (notes + " " if notes else "") + note
        else:
            regs["notes"] = note

    gl = mods.get("glossary")
    if isinstance(gl, list):
        _ensure(gl, "term", "DoW", {"term": "DoW", "expansion": "Department of War",
            "definition": "The name the Department of Defense has used since the September 2025 executive order that allowed 'Department of War' as its secondary title: the Secretary of War, the Office of the Assistant Secretary of War, and DPCAP memos issued in that name. Statutes (title 10), the DFARS title and most regulation text still say 'Department of Defense' and 'DoD', so both names are correct in a board answer; say which document you are quoting.",
            "domain": "General Contracting", "cite": "DoW rollout memo for the RFO class deviations, 19 Dec 2025 (acq.osd.mil)"})
        _ensure(gl, "term", "WarU", {"term": "WarU", "expansion": "Warfighting Acquisition University (formerly DAU)",
            "definition": "The current name of the Defense Acquisition University: waru.edu replaces dau.edu, and ACQuipedia, the contracting certification courses (CON 1100V to CON 7300V) and the FAR overhaul training live there. Older decks and policy memos still say DAU.",
            "domain": "General Contracting", "cite": "waru.edu"})
        _ensure(gl, "term", "8(a) competition preference", {"term": "8(a) competition preference", "expansion": "ASA(ALT) memorandum of 7 April 2026",
            "definition": "Army policy signed by the DASA(P): Army contracting activities using the SBA 8(a) Business Development Program use competitive procedures as the preference over sole source to the maximum extent practicable. Emergency acquisitions under FAR Part 18 are not barred, and small business sole-source and set-aside awards above $20 million go to a senior-level review. The statutory sole-source authority of Alaska Native Corporations, tribes and Native Hawaiian Organizations is unchanged. Confirm the memo on PAM before citing it.",
            "domain": "Small Business & Socioeconomic", "cite": "ASA(ALT) memorandum, 7 Apr 2026 (secondary source: Schwabe summary); verify on PAM"})

    pr = mods.get("primers")
    if isinstance(pr, list):
        sb = _by(pr, "id", "small-business")
        if sb and not _by(sb.get("sections") or [], "heading", "Army preference for competition in 8(a) (April 2026)"):
            sb.setdefault("sections", []).append({"heading": "Army preference for competition in 8(a) (April 2026)",
                "body": "On 7 April 2026 the Assistant Secretary of the Army (Acquisition, Logistics and Technology) issued a memorandum, signed by the Deputy Assistant Secretary of the Army (Procurement), directing Army contracting activities that use the SBA 8(a) program to use competitive procedures as the preference over sole source procedures to the maximum extent practicable. Two points matter in the board room: the memo does not bar sole-source awards under the emergency authorities of FAR Part 18, and it sends small business sole-source and set-aside awards above $20 million to a senior-level review. It cannot change the statute, so the unlimited sole-source authority Congress gave Alaska Native Corporations, tribes and Native Hawaiian Organizations stays. If a board member asks how you would place an 8(a) requirement, start with competition among 8(a) firms and explain what would justify sole source. The summary here is from a law-firm report of the memo; read the memo on PAM before you quote a figure."})
            sb.setdefault("board_angles", []).append("Since April 2026 the Army prefers competitive 8(a) procedures; an 8(a) sole source needs a reason, and awards above $20 million get a senior-level review (confirm the memo on PAM).")
        wp = _by(pr, "id", "warrant-program")
        if wp and not _by(wp.get("sections") or [], "heading", "Where the FAR overhaul stands (October 2026)"):
            wp.setdefault("sections", []).append({"heading": "Where the FAR overhaul stands (October 2026)",
                "body": "Cite RFO numbering: the Army Warranting Program Policy v12 made the overhauled FAR, DFARS and AFARS effective in Army practice on 1 February 2026, through class deviations. The FAR Council is now writing the same text into the FAR itself: proposed rules for 20 parts were published on 23 June 2026 and a second batch (Parts 8, 9, 12, 13, 14, 15, 16, 17, 27, 28, 35, 36, 38, 44, 47 and 51, with their Part 52 clauses) on 18 September 2026, each with a 30-day comment period. No final rule had been published by 29 October 2026, so the deviation text still governs. A board member who asks 'is the RFO final?' wants to hear exactly that: in effect by deviation, in formal rulemaking, not yet final. Check acquisition.gov/far-overhaul for the current state before your board."})

    rs = mods.get("resources")
    if isinstance(rs, list):
        for r in rs:
            t = r.get("title") or ""
            if t.startswith("DAU (WARU) home"):
                r["title"] = "WarU (Warfighting Acquisition University, formerly DAU) home - dau.edu redirects to waru.edu"
            elif t.startswith("DAU (WARU) ACQuipedia"):
                r["title"] = "WarU ACQuipedia - defense acquisition encyclopedia (formerly DAU)"

    meta = mods.get("meta")
    if isinstance(meta, dict):
        meta["content_verified_on"] = "2026-10-29"
        meta.setdefault("board_rule", {"week": 2, "weekday": 3})
        src = meta.setdefault("sources", [])
        line = "Re-check of 29 October 2026: acquisition.gov/far-overhaul and the DPCAP class deviations page; the Army policy and AFARS on PAM were not re-checked (CAC needed)"
        if line not in src:
            src.append(line)


def patch_2026_10_29_links(mods):
    """Three official overhaul resources B2B Exam Prep verified on 29 Oct 2026 (links re-checked live here the same day)."""
    rs = mods.get("resources")
    if not isinstance(rs, list):
        return
    for r in [
        {"title": "FAR Companion - the non-regulatory buying guides that go with the overhauled FAR (acquisition.gov PDF)", "url": "https://www.acquisition.gov/sites/default/files/page_file_uploads/far-companion.pdf", "kind": "reference", "access": "public",
         "note": "Practice guidance, not regulation: useful for the 'how would you approach it' half of a board answer. Cite the FAR, not the Companion."},
        {"title": "The overhauled FAR as one searchable PDF (RFO.pdf, acquisition.gov)", "url": "https://www.acquisition.gov/sites/default/files/page_file_uploads/RFO.pdf", "kind": "regulation", "access": "public",
         "note": "About 8 MB. Search it for a new citation number when the part pages are slow; the per-part deviation guides stay the authoritative text."},
        {"title": "FAI FAR Overhaul hub - training and resources for the acquisition workforce", "url": "https://www.fai.gov/node/40180", "kind": "training", "access": "public",
         "note": "The Federal Acquisition Institute's overhaul page: part-by-part training, crosswalks and recorded sessions."},
    ]:
        _ensure(rs, "url", r["url"], r)


def patch_2026_12_05_usc(mods):
    """The House U.S. Code site answers "Page Not Found" for every section link since November 2026 (a reader hit it
    on 10 U.S.C. 3374). The two resources that still pointed there open Cornell's LII instead; both pages were read
    live on 5 Dec 2026 (titles: section 4021 "Research projects: transactions other than contracts and grants",
    section 4022 "Authority of the Department of Defense to carry out certain prototype projects")."""
    rs = mods.get("resources")
    if not isinstance(rs, list):
        return
    titles = {"4021": "Research projects: transactions other than contracts and grants",
              "4022": "Authority of the Department of Defense to carry out certain prototype projects"}
    for it in rs:
        u = str(it.get("url", ""))
        if "uscode.house.gov" not in u:
            continue
        m = __import__("re").search(r"title(\d+)-section(\w+)", u)
        if not m:
            continue
        t, s = m.group(1), m.group(2)
        it["url"] = f"https://www.law.cornell.edu/uscode/text/{t}/{s.lower()}"
        it["title"] = f"{t} U.S.C. {s} - {titles.get(s, str(it.get('title', '')).split(' - ', 1)[-1].replace(' (uscode.house.gov)', ''))} (Cornell LII)"
        lead = str(it.get("note", "")).split(".")[0].strip()
        it["note"] = (lead + ". " if lead else "") + "Opens Cornell's Legal Information Institute; the House U.S. Code site's section links answer \"Page Not Found\" since November 2026."
        it["status"] = "ok"
        it["checked_on"] = "2026-12-05"


import re as _re

# Names that changed, as B2B Exam Prep already writes them (owner's request, 6 Dec 2026). Official titles keep the
# name they were issued under (the DoD Source Selection Procedures, DoD FMR, DoDI, DoDAAC, 2018 and 2024 deviations,
# statute and clause titles); a quotation from a statute keeps its words.
_KEEP = [
    r"DoD Source Selection Procedures", r"DoD SSP", r"DoD Other Transactions Guide", r"DoD OT Guide",
    r"DoD Grants? and Agreements?(?: Regulations?)?", r"DoD 5500\.07-R", r"DoD Government Charge Card Guidebook",
    r"DoD GPC Guidebook", r"DoD IG", r"DoD Inspector General", r"DoD FMR", r"DoD Financial Management Regulation",
    r"DoD Enterprise Software Initiative", r"DoD ESI", r"DoD Assessment", r"DoD Standard for Contracting Officer",
    r"DoD Officials", r"DoD Components?", r"DoD Class Deviation 20(?:18|24)", r"DPC memo", r"-DPC\b",
    r"USD\(AT&L\)", r"Authority of the Department of Defense to carry out certain prototype projects",
    r"Exercise of authority by Secretary of Defense", r"solicitation of sources by the Department of Defense",
    r"subcontract for the Department of Defense", r"the study decks still say FPDS-NG",
    r'The answer said "Issue draft PWS on FBO"', r"Older decks and policy memos still say DAU", r"\(formerly DAU\)", r"formerly DAU", r"DAU renamed",
]
_RULES = [
    # WarU, formerly DAU
    (r"the DAU \(WARU\) contracting courses", "the WarU contracting courses"),
    (r"\bDAU courses\b", "WarU (formerly DAU) courses"),
    (r"\bDAU Tests\b", "WarU tests"), (r"\bDAU coursework\b", "WarU coursework"),
    (r"\(DAU, etc\.\)", "(WarU, etc.)"), (r"point them to DAU\.", "point them to WarU."),
    (r" Audit flag: per AGENT_BRIEF, DAU/WARU naming is unverified and should read 'DAU \(WARU\) Acquipedia'\.", ""),
    (r", which per the agent brief should read 'DAU \(WARU\) Acquipedia' until the naming is confirmed", " (WarU, formerly DAU)"),
    # ACWS, not PD2 (the Army retired PD2 for ACWS)
    (r"that is replacing PD2 and PADDS", "that replaced PD2 and is replacing PADDS"),
    (r"\ba PD2 Modification / Close out action", "an ACWS modification / closeout action"),
    (r"\bPD2\b", "ACWS"),
    # FPDS: the FAR still names it; only the old NG suffix and FPDS.gov are gone
    (r"\(now SAM\.gov contract data, formerly FPDS-NG\)", "(now the contract award data in SAM.gov, formerly searched on FPDS.gov)"),
    (r"\(CAR's\)", "(CARs)"), (r"\bFPDS-NG\b", "FPDS"),
    # FAPIIS: since 17 Nov 2026 the FAR says responsibility/qualification (R/Q) records, created in SAM.gov
    (r"report termination information to the Federal Awardee Performance and Integrity Information System",
     "report termination information to the responsibility/qualification (R/Q) records in SAM.gov (formerly FAPIIS)"),
    (r"I report it in CPARS and FAPIIS\.", "I report it in CPARS and in the R/Q records in SAM.gov (formerly FAPIIS)."),
    (r"CPARS/FAPIIS reporting", "CPARS and SAM.gov R/Q reporting"),
    (r"information available through FAPIIS", "information available through the R/Q records in SAM.gov (formerly FAPIIS)"),
    (r"negative information included in FAPIIS", "negative information in those records"),
    (r"report it to FAPIIS", "report it in the R/Q records in SAM.gov (formerly FAPIIS)"),
    (r"FAPIIS reporting of terminations", "R/Q record reporting (formerly FAPIIS) of terminations"),
    (r"\(FAPIIS termination reporting;", "(R/Q record termination reporting, formerly FAPIIS;"),
    (r"final-decision language and FAPIIS", "final-decision language and an R/Q record in SAM.gov"),
    (r"in the FAPIIS module of CPARS", "in the R/Q records in SAM.gov (formerly the FAPIIS module of CPARS)"),
    (r"Within 3 calendar days FAPIIS must show", "Within 3 calendar days the R/Q records in SAM.gov (formerly FAPIIS) must show"),
    (r"FAPIIS entries within 3 calendar days", "R/Q record entries in SAM.gov within 3 calendar days"),
    (r"FAPIIS within 3 calendar days", "R/Q records within 3 calendar days"),
    (r"^FAPIIS, together with", "The R/Q records in SAM.gov (formerly FAPIIS), together with"),
    (r"FAPIIS carries termination history", "The R/Q records in SAM.gov (formerly FAPIIS) carry termination history"),
    (r"\); FAPIIS\b", "); the R/Q records in SAM.gov (formerly FAPIIS)"),
    (r"before FAPIIS information becomes publicly available", "before R/Q record information in SAM.gov becomes publicly available"),
    (r"non-public segment of FAPIIS", "non-public segment of the R/Q records in SAM.gov"),
    (r"\bFAPIIS has two segments", "The R/Q records in SAM.gov (formerly FAPIIS) have two segments"),
    (r"pulls SAM, FAPIIS, and other data", "pulls SAM.gov registration, R/Q (formerly FAPIIS) and other data"),
    (r"the KO reviews FAPIIS", "the KO reviews the R/Q records in SAM.gov (formerly FAPIIS)"),
    (r"exclusions, FAPIIS, and \(since", "exclusions, the responsibility/qualification (R/Q) records (called FAPIIS until November 2026), and (since"),
    (r"report the action to FAPIIS", "post the action in the R/Q records in SAM.gov (formerly FAPIIS)"),
    (r"\(including FAPIIS\)", "(including the R/Q records in SAM.gov, formerly FAPIIS)"),
    (r"Check FAPIIS for", "Check the R/Q records in SAM.gov (formerly FAPIIS) for"),
    (r"SAM, exclusions, FAPIIS, performance", "SAM, exclusions, R/Q records, performance"),
    (r"reported in CPARS and FAPIIS", "reported in CPARS and the R/Q records in SAM.gov"),
    (r"9\.104-6 FAPIIS \(above SAT\)", "9.104-6 R/Q records in SAM.gov, formerly FAPIIS (above SAT)"),
    (r"written notice content, FAPIIS reporting", "written notice content, R/Q record reporting"),
    # retired systems and sites
    (r"\bEPLS Listing\b", "SAM exclusions listing"),
    (r"CPARS and PPIRS-type records", "CPARS (which absorbed PPIRS)"),
    (r"posted at FedBizOpps \(https://www\.fbo\.gov\)", "posted on SAM.gov (https://sam.gov), the governmentwide point of entry"),
    (r"Issue draft PWS on FBO\b", "Issue the draft PWS on SAM.gov"),
    (r"posted on beta\.sam\.gov", "posted on SAM.gov"),
    (r"Separately worth a content pass: the answer says \"Issue the draft PWS on SAM\.gov\", and FBO \(FedBizOpps\) was retired into SAM\.gov / the GPE\. That is a substance fix, not a citation fix, so it was left alone here\.",
     "The answer said \"Issue draft PWS on FBO\"; FBO (FedBizOpps) was retired into SAM.gov, the GPE, and the 6 Dec 2026 names pass changed it to SAM.gov."),
    # Truthful Cost or Pricing Data, formerly the Truth in Negotiations Act
    (r"Truth in Negotiations Act \(TINA\)", "Truthful Cost or Pricing Data (TINA)"),
    (r"\bThe Truth in Negotiations Act\b", "The Truthful Cost or Pricing Data statute (TINA)"),
    (r"\bTruth in Negotiations Act\b", "Truthful Cost or Pricing Data statute (TINA)"),
    # offices and titles
    (r"\bDPC\b", "DPCAP"),
    (r"\bCO\b", "KO"),
    (r"(?<!the policy's term: )Acquisition, Technology and Logistics \(AT&L\) position",
     "acquisition-coded position (the policy's term: Acquisition, Technology and Logistics (AT&L) position)"),
    (r"\bAT&L[- ]designated position", "acquisition-coded (AT&L-designated) position"),
    (r"\bdesignated AT&L position", "designated acquisition-coded (AT&L) position"),
    (r"\bAT&L (position|designation)", r"acquisition-coded (AT&L) \1"),
    # commercial products and commercial services (the FAR's terms since December 2021)
    (r"\bCommercial Items\b", "Commercial Products and Services"),
    (r"\bcommercial items, services or mature product lines", "commercial products and services, or mature product lines"),
    (r"\bcommercial items and routine services", "commercial products and routine services"),
    (r"\bcommercial items\b", "commercial products and services"),
    (r"\bCommercial items\b", "Commercial products and services"),
    (r"\bCommercial Item\b", "Commercial product or service"),
    (r"\b(the|brand-name) commercial item\b", r"\1 commercial product"),
    (r"\bcommercial item\b", "commercial product or service"),
    # Department of War (the secondary name since September 2025; the app's own wording uses it, as B2B does)
    (r"OSD recently implemented", "DoW recently implemented"), (r"\bOSD (tracks?)\b", r"DoW \1"),
    (r"does OSD track", "does DoW track"),
    (r"above \$500 million OSD", "above $500 million USD(A&S) or USD(R&E)"),
    (r"the Army SPE and OSD", "the Army SPE and USD(A&S) or USD(R&E)"),
    (r"OSD's DFARS RFO class deviation index", "DPCAP's DFARS RFO class deviation index"),
    (r"\bSecDef\b", "SecWar"),
    (r"Secretary of Defense", "Secretary of War"),
    (r"Department of Defense", "Department of War"),
    (r"\bDoD\b", "DoW"),
]
_KEEP_RE = _re.compile("|".join("(?:%s)" % k for k in _KEEP))
_RULES_RE = [(_re.compile(p, _re.M), r) for p, r in _RULES]
_SKIP_KEYS = {"url", "id", "tags", "href", "sources", "term"}
_SKIP_TERMS = {"DoW", "DoD", "CO", "FAPIIS", "R/Q records", "WarU", "ACQuipedia"}   # entries that name the old term on purpose


def _rename(s):
    keep = []
    def hold(m):
        keep.append(m.group(0))
        return "\x00%d\x00" % (len(keep) - 1)
    t = _KEEP_RE.sub(hold, s)
    for rx, rep in _RULES_RE:
        t = rx.sub(rep, t)
    return _re.sub("\x00(\\d+)\x00", lambda m: keep[int(m.group(1))], t)


def _walk(o):
    if isinstance(o, dict):
        if o.get("term") in _SKIP_TERMS:
            return
        for k in list(o):
            if k in _SKIP_KEYS:
                continue
            v = o[k]
            if isinstance(v, str):
                o[k] = _rename(v)
            else:
                _walk(v)
    elif isinstance(o, list):
        for i, v in enumerate(o):
            if isinstance(v, str):
                o[i] = _rename(v)
            else:
                _walk(v)


def patch_2026_12_06_terms(mods):
    """Current names, as B2B Exam Prep writes them (owner's request, 6 Dec 2026): WarU (formerly DAU), ACWS (PD2
    retired), SAM.gov (FedBizOpps, beta.sam.gov, EPLS), CPARS (PPIRS), the R/Q records in SAM.gov (FAPIIS; FAR Council,
    "FAR Updates to Align with Integrity Records Transition to SAM.gov", 18 Nov 2026, read live 6 Dec 2026), Truthful
    Cost or Pricing Data (TINA), DPCAP (DPC), KO (the Army's abbreviation), acquisition-coded (AT&L) positions,
    commercial products and services (the FAR's terms since December 2021) and the Department of War (DoW) in the app's
    own wording. FPDS stays where the FAR names it (RFO FAR 4.301); only "FPDS-NG" goes. PADDS stays: ACC Contracting
    Note 26-03 (May 2026) still has the PADDS profile step."""
    for name in ("questions", "mcq", "games", "glossary", "primers", "process", "regulations", "resources", "rubric_board", "units"):
        if name in mods:
            _walk(mods[name])
    g = mods.get("glossary")
    if isinstance(g, list):
        it = _by(g, "term", "DAU (WARU) Acquipedia")
        if it:
            it.update({"term": "ACQuipedia", "expansion": "WarU's acquisition encyclopedia (formerly DAU Acquipedia)",
                       "definition": "WarU's online reference articles on acquisition topics at waru.edu (dau.edu addresses redirect there). Useful for board prep on fiscal law, contract types, and source selection basics, but always cite the FAR, DFARS, or statute at the board.",
                       "cite": "waru.edu ACQuipedia"})
        it = _by(g, "term", "FAPIIS")
        if it:
            it["definition"] = ("The former name of the responsibility and integrity records a KO reviews before an award above the SAT: "
                                "terminations for default or cause, defective pricing determinations, nonresponsibility determinations and administrative agreements. "
                                "Since 17 November 2026 the FAR calls them the responsibility/qualification (R/Q) records, and Government users create them in SAM.gov, no longer in CPARS.gov. "
                                "Older slides and questions still say FAPIIS: it is the same thing.")
        it = _by(g, "term", "DoW")
        if it:
            it["definition"] = ("The Department of Defense's secondary name since the September 2025 executive order, and the name this app uses, as the Secretary of War, WarU and DPCAP memos do. "
                                "Statutes (title 10), the DFARS title and documents issued earlier still say 'Department of Defense' and 'DoD', and titles such as the DoD Source Selection Procedures keep their names, "
                                "so both are correct in a board answer; say which document you are quoting.")
        _ensure(g, "term", "R/Q records", {"term": "R/Q records", "expansion": "Responsibility/qualification records in SAM.gov (formerly FAPIIS)",
            "definition": "The integrity records a KO reviews before an award above the SAT and weighs in the responsibility determination: terminations for default or cause, defective pricing determinations, nonresponsibility determinations and administrative agreements. Since 17 November 2026 Government users create them in SAM.gov; the KO posts a covered action within 3 calendar days. Older material calls them FAPIIS.",
            "domain": "Responsibility & Exclusions", "cite": "RFO FAR 9.104-6; RFO FAR subpart 42.11"})
        _ensure(g, "term", "DoD", {"term": "DoD", "expansion": "Department of Defense (now also the Department of War, DoW)",
            "definition": "The department's statutory name. Since September 2025 it also uses Department of War (DoW), which this app uses. Statutes, the DFARS and documents issued under the old name still say DoD.",
            "domain": "General Contracting", "cite": ""})
        _ensure(g, "term", "CO", {"term": "CO", "expansion": "Contracting Officer",
            "definition": "How the FAR and other agencies abbreviate contracting officer. The Army writes KO, and so does this app.",
            "domain": "Authority, Ethics & Leadership", "cite": "RFO FAR 2.101"})
    regs = mods.get("regulations")
    if isinstance(regs, dict):
        _ensure(regs.setdefault("updates", []), "id", "rq-records-2026-11", {
            "id": "rq-records-2026-11", "date": "2026-11-17", "title": "FAPIIS name retired: integrity records are created in SAM.gov", "status": "verified",
            "text": "From 17 November 2026 Government users create integrity records in SAM.gov and no longer in CPARS.gov. The FAR Council changed the model deviation text in FAR Part 9 and subpart 42.11 to match: the KO still reviews the records before an award above the SAT and weighs them in the responsibility determination, but the FAR now calls them the responsibility/qualification (R/Q) records in SAM.gov, not FAPIIS. Each agency adopts the change in its own deviation, so DoW's wording may follow later. Older slides and questions that say FAPIIS mean the same records.",
            "url": "https://www.acquisition.gov/content/far-updates-align-integrity-records-transition-sam.gov",
            "source": "FAR Council, FAR Updates to Align with Integrity Records Transition to SAM.gov (18 Nov 2026), read live 6 Dec 2026"})


PATCHES = [patch_2026_10_29, patch_2026_10_29_links, patch_2026_12_05_usc, patch_2026_12_06_terms]


def apply(mods):
    """mods: {module name: object}. Each patch edits in place and skips what it already did."""
    for fn in PATCHES:
        fn(mods)
    return mods


if __name__ == "__main__":
    names = ["regulations", "glossary", "primers", "resources", "meta", "questions", "mcq", "games", "process", "rubric_board", "units"]
    mods = {}
    for n in names:
        p = DATA / f"{n}.json"
        if p.exists():
            mods[n] = json.loads(p.read_text(encoding="utf-8"))
    before = {n: json.dumps(o, sort_keys=True) for n, o in mods.items()}
    apply(mods)
    for n, obj in mods.items():
        if json.dumps(obj, sort_keys=True) == before[n]:
            continue   # unchanged: keep the file byte for byte (units.json has its own layout)
        p = DATA / f"{n}.json"
        raw = p.read_bytes()
        crlf = b"\r\n" in raw
        indent = 2 if n == "meta" else 1
        text = json.dumps(obj, ensure_ascii=False, indent=indent) + ("\n" if raw.endswith(b"\n") else "")
        if crlf:
            text = text.replace("\n", "\r\n")
        p.write_text(text, encoding="utf-8", newline="")
        print(f"patched src/data/{n}.json")
    sys.exit(0)
