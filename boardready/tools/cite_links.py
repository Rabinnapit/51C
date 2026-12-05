"""Point every DFARS, DFARS PGI and AFARS citation in the content at its exact section on acquisition.gov, and check
the addresses of the other sources the app links to.

  python tools/cite_links.py              read the acquisition.gov part pages the content cites (each once, then from
                                          the cache), write src/data/cite_links.json and print a report
  python tools/cite_links.py --refresh    read the pages again (do this when the DFARS, PGI or AFARS is revised)
  python tools/cite_links.py --cache DIR  keep the pages in DIR (default: <system temp>/boardready-supp-cache; never
                                          inside this repository)

The FAR has its own tool (tools/far_anchors.py -> src/data/far_anchors.json), because FAR citations use RFO numbering
and open the RFO pages. The DFARS, its PGI and the AFARS open their part pages on acquisition.gov
(https://www.acquisition.gov/dfars/part-225-foreign-acquisition and so on), which carry an id on every part, subpart
and section: DFARS_225.7002-1, DFARS_SUBPART_225.70, DFARS_PGI_201.106, AFARS_5101.105-3, but also AFARS_5101.108_1.
The ids are not regular enough to work out, so each section is found by the number in its heading, as far_anchors.py
does, and the id it really has is written down.

src/data/cite_links.json:
  dfars, pgi, afars: {"slug": {part number: the part page's address on acquisition.gov after /dfars/, /dfarspgi/ or
                       /afars/}, "id": {cited number ("225.7002-1", "Subpart 225.70", "Part 225"): the page's id},
                       "missing": [cited numbers no heading has]}
                     A missing DFARS number is a number from the DoD RFO class deviations, which the codified DFARS on
                     acquisition.gov does not show yet: the app opens that part's deviation (regulations.json) instead.
                     A missing AFARS number opens its part page. The AFARS on acquisition.gov is the one in effect
                     11 July 2025; the AFARS with the RFO changes is the combined PDF in regulations.json.
  afars_appendix:    {"GG": "appendix-gg-table-contents", ...}
  usc_chapter:       {"41/21": "https://www.law.cornell.edu/uscode/text/41/subtitle-I/division-B/chapter-21", ...}
                     for "41 U.S.C. chapter 21"; a section is https://www.law.cornell.edu/uscode/text/41/1902 and
                     needs no table.

Standard library only (urllib, re).
"""
import argparse, json, re, sys, tempfile, time, urllib.error, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "src" / "data"
OUT = DATA / "cite_links.json"
SITE = "https://www.acquisition.gov"
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36"
PAUSE = 1.5
FW = {   # framework: (index page, prefix of part links on it, what a part link looks like)
    "dfars": ("/dfars", "/dfars/", re.compile(r"^part-(2\d\d)-")),
    "pgi": ("/dfarspgi", "/dfarspgi/", re.compile(r"^pgi-part-(2\d\d)-")),
    "afars": ("/afars", "/afars/", re.compile(r"^part-(51\d\d)-")),
}
SS = chr(0xA7)
# the supplements in the app's citation pattern (src/js/core/03-ui.js CITE_RE), with "RFO " allowed in front
SUPP_RE = re.compile(r"(?<![A-Za-z0-9_])(?:RFO\s+)?(DFARS\s+PGI|AFARS\s+PGI|PGI|DFARS|AFARS)\s+((?:[Pp]art\s+|[Ss]ubpart\s+)?)"
                     r"([0-9]{1,4})(?:\.([0-9]{1,4}))?((?:-[0-9]{1,4})*)")
APPX_RE = re.compile(r"AFARS\s+Appendix\s+([A-Z]{2})\b")
USC_CH_RE = re.compile(r"(?<![0-9])([0-9]{1,2})\s+U\.?S\.?C\.?\s+[Cc]hapter\s+([0-9]{1,3})")
ART_RE = re.compile(r"<article\b[^>]*?\bid=\"([^\"]+)\"[^>]*>\s*<h([1-6])\b[^>]*>(.*?)</h\2>", re.S)
TAG = re.compile(r"<[^>]+>")
WS = re.compile(r"\s+")


def strings(obj):
    if isinstance(obj, str):
        yield obj
    elif isinstance(obj, list):
        for x in obj:
            yield from strings(x)
    elif isinstance(obj, dict):
        for v in obj.values():
            yield from strings(v)


def framework(word):
    w = WS.sub(" ", word).upper()
    return {"DFARS": "dfars", "PGI": "pgi", "DFARS PGI": "pgi", "AFARS": "afars", "AFARS PGI": "afars"}[w]


def cite_key(word, part, sub, dashes):
    """('Subpart ', '225', '70', '') -> 'Subpart 225.70'; a number with two digits or fewer after the dot is a subpart
    (DFARS 204.73, AFARS 5107.91), three or more a section (225.7002-1, 252.225-7001)."""
    word = word.strip().lower()
    if len(part) < 3:
        return None                     # "DFARS 15": a slip in the content, no supplement part has fewer digits
    if sub is None:
        return f"Part {int(part)}" if word in ("part", "") else None
    if word == "subpart" or (len(sub) <= 2 and not dashes):
        return f"Subpart {part}.{sub}" if not dashes else None
    return f"{part}.{sub}{dashes}"


def collect():
    found = {"dfars": {}, "pgi": {}, "afars": {}}
    appx, chapters = set(), set()
    for f in sorted(DATA.glob("*.json")):
        if f.name in ("far_anchors.json", OUT.name):
            continue
        for s in strings(json.loads(f.read_text(encoding="utf-8"))):
            for m in SUPP_RE.finditer(s):
                key = cite_key(m.group(2), m.group(3), m.group(4), m.group(5))
                fw = framework(m.group(1))
                if fw == "pgi" and len(m.group(3)) == 4:
                    fw = "afars"                # "PGI 5101.290" is the AFARS's own PGI, which the AFARS pages carry
                if key:
                    found[fw][key] = found[fw].get(key, 0) + 1
            appx.update(APPX_RE.findall(s))
            chapters.update(f"{t}/{c}" for t, c in USC_CH_RE.findall(s))
    return found, appx, chapters


class Reader:
    def __init__(self, cache, refresh):
        self.cache, self.refresh, self.next = cache, refresh, 0.0

    def get(self, url):
        name = re.sub(r"[^A-Za-z0-9.-]+", "_", url.split("://", 1)[1])[:150] + ".html"
        f = self.cache / name
        if f.exists() and not self.refresh:
            return f.read_text(encoding="utf-8", errors="replace")
        wait = self.next - time.time()
        if wait > 0:
            time.sleep(wait)
        req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "text/html,*/*;q=0.8", "Accept-Language": "en-US,en;q=0.9"})
        for attempt in range(3):
            try:
                with urllib.request.urlopen(req, timeout=120) as r:
                    text = r.read().decode(r.headers.get_content_charset() or "utf-8", errors="replace")
                break
            except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
                if attempt == 2 or (isinstance(e, urllib.error.HTTPError) and e.code < 500):
                    raise
                time.sleep(5 * (attempt + 1))
            finally:
                self.next = time.time() + PAUSE
        self.cache.mkdir(parents=True, exist_ok=True)
        f.write_text(text, encoding="utf-8")
        return text


def heading_number(text):
    """'225.7002-1 Restrictions.' -> '225.7002-1'; 'Subpart 225.70 - AUTHORIZATION' -> 'Subpart 225.70';
    'PGI 201.106 Information' -> '201.106'; 'SUBPART PGI 201.1' -> 'Subpart 201.1'; 'PART 225 - FOREIGN' -> 'Part 225'."""
    t = WS.sub(" ", TAG.sub(" ", text)).replace("&nbsp;", " ").strip()
    t = re.sub(r"^(?:DFARS |AFARS )?(?:PGI )?", "", t)
    m = re.match(r"(?i)(sub)?part\s+(?:PGI\s+)?([0-9]{3,4}(?:\.[0-9]{1,4})?)", t)
    if m:
        return ("Subpart " if m.group(1) else "Part ") + m.group(2) if (m.group(1) or "." not in m.group(2)) else None
    m = re.match(r"(?:PGI\s+)?([0-9]{3,4})\.([0-9]{1,4})((?:-[0-9]{1,4})*)\b", t)
    if not m:
        return None
    if len(m.group(2)) <= 2 and not m.group(3):     # the PGI heads a subpart "PGI 201.1 -PURPOSE, AUTHORITY"
        return f"Subpart {m.group(1)}.{m.group(2)}"
    return f"{m.group(1)}.{m.group(2)}{m.group(3)}"


def page_ids(html_text):
    """{heading number: id of the first article headed so}"""
    out = {}
    for ident, _, head in ART_RE.findall(html_text):
        n = heading_number(head)
        if n and n not in out:
            out[n] = ident
    return out


DEV_PAGE = "https://www.acq.osd.mil/dpap/dars/dfars_far_overhaul_class_deviations.html"


def dev_part(key):
    """The DFARS part whose RFO deviation holds a number: '215.202-71' -> '215', '252.215-7992' -> '215'."""
    m = re.search(r"([0-9]{3})\.([0-9]{3})", key)
    if m and m.group(1) == "252":
        return m.group(2)
    m = re.search(r"([0-9]{3})", key)
    return m.group(1) if m else None


def afars_pdf_pages(cache, numbers, appendices):
    """{"url": the combined AFARS PDF, "page": {number or "Appendix GG": page}} for the numbers and appendices whose
    heading (the number at the start of a line) is in the PDF."""
    regs = json.loads((DATA / "regulations.json").read_text(encoding="utf-8"))
    url = next((f.get("url") for f in regs.get("frameworks", []) if f.get("id") == "afars"), None)
    keep = (json.loads(OUT.read_text(encoding="utf-8")).get("afars_pdf") if OUT.exists() else None) or {}
    if not url or not url.lower().endswith(".pdf"):
        return keep
    pdf = cache / ("afars-" + url.rsplit("/", 1)[1])
    try:
        from pypdf import PdfReader
        if not pdf.exists():
            from playwright.sync_api import sync_playwright
            with sync_playwright() as p:
                br = p.chromium.launch(channel="msedge", headless=True)
                ctx = br.new_context()
                r = ctx.request.get(url, timeout=180000, headers={"Accept": "application/pdf,*/*"})
                body = r.body()
                br.close()
            if r.status != 200 or body[:4] != b"%PDF":
                raise RuntimeError(f"the AFARS PDF answered {r.status}")
            cache.mkdir(parents=True, exist_ok=True)
            pdf.write_bytes(body)
        pages = [p.extract_text() or "" for p in PdfReader(str(pdf)).pages]
    except Exception as e:  # noqa: BLE001 - optional step
        print(f"AFARS PDF pages skipped ({e}); keeping {len(keep.get('page', {}))} from the last run")
        return keep
    # each part opens with a table of contents whose lines also start with the numbers; a line with a dot leader
    # ("5101.402 Contracting officers. ........ 3") or one whose leader wrapped to the next line is that table, not the heading
    lines = [t.splitlines() for t in pages]

    def heading_on(i, pat):
        ls = lines[i]
        for j, ln in enumerate(ls):
            if pat.match(ln) and not re.search(r"\.{4,}", ln) and not (j + 1 < len(ls) and re.match(r"\s*\.{4,}", ls[j + 1])):
                return True
        return False

    found, not_found = {}, []
    for k in numbers + [f"Appendix {a}" for a in appendices]:
        num = k.replace("Subpart ", "")
        if num.startswith("Appendix"):
            pat = re.compile(r"(?i)\s*" + re.escape(num) + r"\b")
        else:
            pat = re.compile(r"\s*(?:Subpart\s+)?" + re.escape(num) + r"(?![0-9.-])")
        i = next((i for i in range(len(pages)) if heading_on(i, pat)), None)
        if i is None:
            not_found.append(k)
        else:
            found[k] = i + 1
    print(f"AFARS PDF ({len(pages)} pages): {len(found)} of {len(numbers) + len(appendices)} headings found; "
          f"not found (they open the PDF's first page): {not_found}")
    return {"url": url, "page": found}


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--cache", type=Path, default=Path(tempfile.gettempdir()) / "boardready-supp-cache")
    ap.add_argument("--refresh", action="store_true")
    args = ap.parse_args()
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(errors="replace")
    rd = Reader(args.cache, args.refresh)
    found, appx, chapters = collect()
    out = {}
    for fw, (index, prefix, part_re) in FW.items():
        idx = rd.get(SITE + index)
        slugs = {}
        for href in re.findall(r'href="' + re.escape(prefix) + r'([^"#?]+)"', idx):
            m = part_re.match(href)
            if m:
                slugs.setdefault(str(int(m.group(1))), href)
        cites = found[fw]
        parts = sorted({re.search(r"([0-9]{3,4})", k).group(1) for k in cites}, key=int)
        ids, missing, nopage = {}, [], []
        for p in parts:
            slug = slugs.get(str(int(p)))
            mine = [k for k in cites if re.search(r"([0-9]{3,4})", k).group(1) == p]
            if not slug:
                nopage += mine
                continue
            have = page_ids(rd.get(SITE + prefix + slug))
            for k in mine:
                if k in have:
                    ids[k] = have[k]
                else:
                    missing.append(k)
        out[fw] = {"slug": slugs, "id": dict(sorted(ids.items())), "missing": sorted(missing + nopage)}
        print(f"{fw.upper():<6} {len(cites):>4} cited numbers in {len(parts)} parts: {len(ids)} found on acquisition.gov, "
              f"{len(missing)} not on their part page, {len(nopage)} in a part acquisition.gov does not have")
        for k in sorted(missing + nopage, key=lambda s: [int(x) if x.isdigit() else x for x in re.split(r"([0-9]+)", s)]):
            print(f"         not there: {k}  ({cites[k]}x)")

    idx = rd.get(SITE + "/afars")
    out["afars_appendix"] = {m.upper(): f"appendix-{m.lower()}-table-contents" for m in sorted(appx)
                             if f'/afars/appendix-{m.lower()}-table-contents"' in idx}
    print("AFARS appendices cited:", sorted(appx), "found:", sorted(out["afars_appendix"]))

    # the U.S. Code chapters cited ("41 U.S.C. chapter 21"): Cornell's address for each, found by walking the title's
    # table of contents (subtitles, divisions and parts sit between the title and the chapter)
    usc = {}
    for tc in sorted(chapters):
        title, ch = tc.split("/")
        base = f"/uscode/text/{title}"
        todo, seen, hit = [base], set(), None
        while todo and not hit and len(seen) < 40:
            path = todo.pop(0)
            if path in seen:
                continue
            seen.add(path)
            page = rd.get("https://www.law.cornell.edu" + path)
            for h in sorted(set(re.findall(r'href="(' + re.escape(path) + r'/[^"#?]+)"', page))):
                last = h.rsplit("/", 1)[1]
                if last == f"chapter-{ch}":
                    hit = h
                    break
                if re.fullmatch(r"(subtitle|division|part|subchapter)-\w+", last) and "chapter-" not in h:
                    todo.append(h)
        if hit:
            usc[tc] = "https://www.law.cornell.edu" + hit
        print(f"U.S.C. {title} chapter {ch}: {usc.get(tc, 'NOT FOUND')}")
    out["usc_chapter"] = usc

    # a DFARS or PGI number the codified pages do not have comes from the DoD RFO class deviations: it opens the DoD
    # page that lists them, scrolled to its part's deviation by a text fragment ("Defense FAR Supplement (DFARS) Part
    # 215", "(PGI) 215"). A clause (252.215-7992) belongs to the part in its middle (215).
    dev = WS.sub(" ", TAG.sub(" ", rd.get(DEV_PAGE))).replace("&nbsp;", " ")
    out["deviation"] = {}
    for fw, phrase in (("dfars", "Defense FAR Supplement (DFARS) Part {}"), ("pgi", "Procedures, Guidance, and Information (PGI) {}")):
        parts = sorted({dev_part(k) for k in out[fw]["missing"]} - {None}, key=int)
        have = [p for p in parts if re.search(re.escape(phrase.format(p)) + r"(?![0-9])", dev)]
        out["deviation"][fw] = have
        print(f"{fw.upper()} numbers from the RFO deviations: parts {parts}; on the DoD page: {have}; "
              f"not there (they open the page's top): {sorted(set(parts) - set(have), key=int)}")

    # an AFARS number acquisition.gov does not have (its AFARS is the one in effect 11 July 2025): the page of the
    # combined AFARS with the RFO changes (regulations.json) where its heading is. The PDF is read through Edge, since
    # its server refuses scripts; without Playwright and pypdf this step keeps the pages from the last run.
    out["afars_pdf"] = afars_pdf_pages(args.cache, sorted(set(out["afars"]["missing"])), sorted(appx))

    text = json.dumps(out, ensure_ascii=False, separators=(",", ":"))
    OUT.write_text(text + "\n", encoding="utf-8")
    print(f"Wrote {OUT.relative_to(ROOT).as_posix()}: {len(text) / 1024:.1f} KB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
