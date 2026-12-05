"""Build B2B Exam Prep.

  python tools/build.py

Writes:
  dist/B2B-Exam-Prep.html           offline edition: one self-contained file with no network code. This is the copy to put on
                                Teams or SharePoint, email inside a Word document (tools/make_docx.py) or open from a thumb drive.
  dist/B2B-Exam-Prep-Preview.html   preview edition for a claude.ai artifact: no outer <html> tags, no downloads, no printing.
  docs/index.html               web edition for GitHub Pages: the same app plus "install as an app" and an update notice.
  docs/B2B-Exam-Prep.html           a copy of the offline edition that the website offers for download
  docs/manifest.webmanifest, docs/sw.js, docs/icons/, docs/version.json, docs/.nojekyll, docs/terms.html, docs/privacy.html
  src/index.dev.html            multi-file page for development (python -m http.server 8790 --directory src)

Content lives in src/data/*.json. A file named <module>-<part>.json is joined into <module>, in file-name order
(lists are concatenated, objects are merged), so lessons-1-principles.json and lessons-2-preaward.json become `lessons`.
Official document pages in src/official/*.webp (tools/render_official.py) are embedded as the `pages` module.

Checks: no external script, style, font or image references; one embeddedState block; the boot block is the last
script; the offline and preview editions contain no fetch, XMLHttpRequest or service worker code; size budget.
Run tools/check_content.py first to validate the content itself.
"""
import base64, json, os, re, sys, shutil, hashlib, datetime, html as htmlmod
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src"
DIST = ROOT / "dist"
DOCS = ROOT / "docs"
SIZE_BUDGET = 5 * 1024 * 1024   # three.js adds about 0.65 MB to every edition

template = (SRC / "index.html").read_text(encoding="utf-8")
css_files = sorted((SRC / "css").glob("*.css")) + sorted((SRC / "css" / "views").glob("*.css"))
core_files = sorted((SRC / "js" / "core").glob("*.js"))
view_files = sorted((SRC / "js" / "views").glob("*.js"))
# the Arcade engine, shell and games load after the views; the arcade view mounts them when it renders
arcade_files = sorted((SRC / "js" / "arcade").glob("*.js")) + sorted((SRC / "js" / "arcade" / "games").glob("*.js"))
# bundled libraries (three.js for the real-3D games) load just before the arcade; MIT licenses sit beside them
vendor_files = sorted((SRC / "js" / "vendor").glob("*.js"))
WEB_ONLY_CORE = {"09-pwa.js", "10-account.js", "12-voices.js", "13-intro.js"}   # install, updates, optional accounts, cloud voices and the intro video: web edition only


def js_safe(s: str) -> str:
    return s.replace("</script", "<\\/script")


def dumps_lines(obj, depth=0) -> str:
    """Compact JSON, one array element (or top-level key) per line, so no line runs to megabytes.
    Word cannot hold a multi-megabyte paragraph, and the file travels by email inside a Word document."""
    if isinstance(obj, list) and depth < 4 and obj:
        return "[\n" + ",\n".join(dumps_lines(x, depth + 1) for x in obj) + "\n]"
    if isinstance(obj, dict) and depth < 3 and obj:
        return "{\n" + ",\n".join(json.dumps(k, ensure_ascii=False) + ":" + dumps_lines(v, depth + 1) for k, v in obj.items()) + "\n}"
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"))


def load_modules():
    mods = {}
    for f in sorted((SRC / "data").glob("*.json")):
        name = f.stem.split("-")[0]
        obj = json.loads(f.read_text(encoding="utf-8"))
        if name not in mods:
            mods[name] = obj
        elif isinstance(mods[name], list) and isinstance(obj, list):
            mods[name] = mods[name] + obj
        elif isinstance(mods[name], dict) and isinstance(obj, dict):
            mods[name] = {**mods[name], **obj}
        else:
            raise SystemExit(f"cannot join {f.name} into {name}: one is a list and the other an object")
    return mods


def load_pages():
    """Official document pages (src/official/<doc id>-<page>.webp, made by tools/render_official.py) as base64,
    cut into short lines so the Word email package never holds a giant paragraph: {doc id: [[line, ...], ...]}."""
    found = {}
    for f in (SRC / "official").glob("*.webp"):
        m = re.fullmatch(r"(.+)-(\d+)", f.stem)
        if m:
            found.setdefault(m.group(1), {})[int(m.group(2))] = f
    pages = {}
    for doc_id in sorted(found):
        nums = sorted(found[doc_id])
        if nums != list(range(1, len(nums) + 1)):
            raise SystemExit(f"src/official/{doc_id}: pages {nums} are not numbered 1..{len(nums)}")
        pages[doc_id] = []
        for n in nums:
            b64 = base64.b64encode(found[doc_id][n].read_bytes()).decode("ascii")
            pages[doc_id].append([b64[i:i + PAGE_LINE] for i in range(0, len(b64), PAGE_LINE)])
    return pages


PAGE_LINE = 8000
MODS = load_modules()
PAGES = load_pages()
META = MODS["meta"]
NOW = datetime.datetime.now()
META["built_on"] = NOW.strftime("%Y-%m-%d %H:%M")
# On GitHub Actions the website address is known: https://<owner>.github.io/<repo>/
repo = os.environ.get("GITHUB_REPOSITORY", "")
if repo and "/" in repo and not META.get("site_url"):
    owner, name = repo.split("/", 1)
    META["site_url"] = f"https://{owner.lower()}.github.io/{name}/"
# The build id says what the reader gets, not when it was built, so the time of the build stays out of the hash. Every
# push to main rebuilds this guide, and a push that changes only Board Ready (same site, same workflow) used to give the
# guide a new id, so it offered "a newer version" with nothing new in it.
HASHED = dict(MODS, meta={k: v for k, v in META.items() if k != "built_on"})
CONTENT_HASH = hashlib.sha256(json.dumps(HASHED, sort_keys=True, ensure_ascii=False).encode("utf-8")
                              + json.dumps(PAGES, sort_keys=True).encode("ascii")
                              + b"".join(f.read_bytes() for f in core_files + view_files + vendor_files + arcade_files + css_files)).hexdigest()[:10]
META["build_id"] = CONTENT_HASH
APP_FILE = re.sub(r"[^\w-]+", "-", META.get("app_name", "B2B Exam Prep")).strip("-") or "B2B-Exam-Prep"


def data_js(edition: str) -> str:
    parts = ["window.CORB_DATA = window.CORB_DATA || {};"]
    for name, obj in MODS.items():
        if name == "meta":
            obj = dict(META, edition=edition)
        parts.append(f"window.CORB_DATA[{json.dumps(name)}] = {dumps_lines(obj)};")
    parts.append(f"window.CORB_DATA[\"pages\"] = {dumps_lines(PAGES)};")
    return js_safe("\n".join(parts))


BOOT = """/* BOOT-LAST-BLOCK: must stay the final script block; it snapshots the page for "save my progress into this file" */
window.PRISTINE_HTML = "<!DOCTYPE html>\\n" + document.documentElement.outerHTML;
window.CORB.boot();
"""


def favicon_tag():
    svg = (SRC / "web" / "favicon.svg").read_text(encoding="utf-8")
    from urllib.parse import quote
    return f'<link rel="icon" href="data:image/svg+xml,{quote(svg)}">'


def assemble(edition: str, dev: bool = False) -> str:
    cores = [f for f in core_files if edition == "web" or f.name not in WEB_ONLY_CORE]
    if dev:
        v = "?v=" + CONTENT_HASH    # the dev page re-reads every file after each build instead of a cached copy
        styles = "\n".join(f'<link rel="stylesheet" href="css/{f.relative_to(SRC / "css").as_posix()}{v}">' for f in css_files)
        (SRC / "data" / "_bundle.js").write_text(data_js(edition), encoding="utf-8")
        data = f'<script src="data/_bundle.js{v}"></script>'
        core = "\n".join(f'<script src="js/core/{f.name}{v}"></script>' for f in cores)
        views = "\n".join(f'<script src="js/views/{f.name}{v}"></script>' for f in view_files)
        views += "\n" + "\n".join(f'<script src="{f.relative_to(SRC).as_posix()}{v}"></script>' for f in vendor_files + arcade_files)
    else:
        styles = "\n".join(f'<style data-src="{f.name}">\n{f.read_text(encoding="utf-8")}\n</style>' for f in css_files)
        data = f'<script data-src="data">\n{data_js(edition)}\n</script>'
        core = "\n".join(f'<script data-src="{f.name}">\n{js_safe(f.read_text(encoding="utf-8"))}\n</script>' for f in cores)
        views = "\n".join(f'<script data-src="{f.name}">\n{js_safe(f.read_text(encoding="utf-8"))}\n</script>' for f in view_files + vendor_files + arcade_files)
    webhead = ""
    if edition == "web":
        webhead = ('<link rel="manifest" href="manifest.webmanifest">\n'
                   '<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">\n'
                   '<meta name="apple-mobile-web-app-capable" content="yes">\n'
                   '<meta name="mobile-web-app-capable" content="yes">\n'
                   '<meta name="apple-mobile-web-app-title" content="' + META.get("short_name", "B2B Prep") + '">')
    if edition == "preview":
        webhead = '<meta name="claude:viewport-fit-sides" content="cover">'
    html = (template.replace("<!--@icon-->", favicon_tag()).replace("<!--@webhead-->", webhead)
            .replace("<!--@styles-->", styles).replace("<!--@data-->", data).replace("<!--@core-->", core)
            .replace("<!--@views-->", views).replace("<!--@boot-->", f'<script data-src="boot">\n{BOOT}\n</script>'))
    if edition == "preview":
        # an artifact page is wrapped in its own document skeleton at publish time
        html = re.sub(r"<!DOCTYPE html>\s*", "", html, count=1)
        html = re.sub(r"<html[^>]*>\s*<head>\s*", "", html, count=1)
        html = html.replace("</head>\n<body>\n", "", 1)
        html = re.sub(r"\s*</body>\s*</html>\s*$", "\n", html)
        # the <title> must sit in the first 8 KB: move title and description above the charset/viewport metas
        m = re.search(r"<title>.*?</title>", html)
        if m:
            html = m.group(0) + "\n" + html.replace(m.group(0), "", 1)
    return html


def check(html: str, edition: str):
    problems = []
    for m in re.finditer(r"<(script|link|img|iframe|source|audio|video)[^>]+(src|href)=\"(https?:)?//[^\"]+\"", html):
        problems.append("external resource: " + m.group(0)[:120])
    if re.search(r"@import\s+url\(\s*['\"]?https?:", html) or re.search(r"url\(\s*['\"]?https?://", html):
        problems.append("external url() in CSS")
    if "<!--@" in html:
        problems.append("unexpanded template placeholder")
    if html.count('<script id="embeddedState" type="application/json">') != 1:
        problems.append("embeddedState block missing or duplicated")
    last = html.rfind("<script")
    if "BOOT-LAST-BLOCK" not in html[last:]:
        problems.append("boot block is not the last script block")
    if edition in ("offline", "preview"):
        # three.js carries fetch() inside loaders the app never calls (no model or texture files exist); the app's own code stays network-free
        app_html = re.sub(r'<script data-src="three\.min\.js">.*?</script>', "", html, flags=re.S)
        for needle in ("fetch(", "XMLHttpRequest", "sendBeacon", "new WebSocket", "serviceWorker.register"):
            if needle in app_html:
                problems.append(f"{edition}: '{needle}' found; network code belongs in core/09-pwa.js (web edition only)")
    if edition == "preview" and "<title>" not in html[:8192]:
        problems.append("preview: <title> is not in the first 8 KB")
    # a control character in the page (a shell that turned "\b" in a regex into a backspace, say) breaks the Word
    # email package, which refuses non-XML characters, and usually a regex too
    ctl = re.search(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", html)
    if ctl:
        problems.append(f"{edition}: control character {ctl.group()!r} near: {html[max(0, ctl.start() - 60):ctl.start()]!r}")
    if len(html.encode("utf-8")) > SIZE_BUDGET:
        problems.append(f"size {len(html.encode('utf-8'))/1024/1024:.2f} MB is over the {SIZE_BUDGET/1024/1024:.0f} MB budget")
    return problems



SITE_CSS = (":root{color-scheme:light}body{margin:0;font:17px/1.55 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;background:#f3f5f1;color:#1b2420}"
            "main{max-width:44rem;margin:0 auto;padding:28px 20px 60px}header{display:flex;align-items:center;gap:12px;margin-bottom:22px}"
            "header img{width:44px;height:44px;border-radius:10px}header a{color:#1f5e46;text-decoration:none;font-weight:700;font-size:1.05rem}"
            "h1{font-size:1.9rem;line-height:1.2;margin:.2em 0 .5em;color:#1f5e46}h2{font-size:1.2rem;margin:1.4em 0 .4em;color:#1f5e46}"
            "ol,ul{padding-left:1.3em}li{margin:.5em 0}a{color:#1f5e46}.muted{color:#5b665f;font-size:.95rem}"
            "footer{margin-top:36px;border-top:1px solid #d7ddd8;padding-top:14px;font-size:.92rem;color:#5b665f}")


def site_page(title: str, body: str) -> str:
    """A plain public page next to the app (terms.html, privacy.html): the app's colours, system fonts, no scripts."""
    name = META.get("app_name", "B2B Exam Prep")
    esc = htmlmod.escape
    parts = ["<!doctype html>", "<html lang='en'>", "<head>", "<meta charset='utf-8'>",
             "<meta name='viewport' content='width=device-width, initial-scale=1'>",
             "<title>" + esc(title) + " · " + esc(name) + "</title>",
             "<link rel='icon' href='icons/icon-32.png'>", "<style>" + SITE_CSS + "</style>", "</head>", "<body>", "<main>",
             "<header><img src='icons/icon-192.png' alt=''><a href='./'>" + esc(name) + "</a></header>",
             body,
             "<footer><p>" + esc(META.get("copyright", "")) + " · <a href='./'>Open " + esc(name) + "</a> · "
             "<a href='terms.html'>Terms of use</a> · <a href='privacy.html'>Privacy</a></p></footer>",
             "</main>", "</body>", "</html>", ""]
    return "\n".join(parts)


def write_site_pages():
    """terms.html and privacy.html, generated from meta.terms so the website and the app always say the same thing
    (Google's sign-in screen review asks for public links to both). Also copies any file in src/web/root/ (such as a
    Search Console verification file) to the root of the site."""
    t = META.get("terms") or {}
    name = META.get("app_name", "B2B Exam Prep")
    email = (META.get("maintainer") or {}).get("email", "")
    esc = htmlmod.escape

    def rich(text: str) -> str:
        out = esc(str(text).replace("{email}", email))
        out = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", out)
        if email:
            out = out.replace(esc(email), "<a href='mailto:" + esc(email) + "'>" + esc(email) + "</a>")
        return out

    points = t.get("points") or []
    terms_body = "\n".join(
        ["<h1>" + esc(t.get("title", "Terms of use")) + "</h1>"]
        + (["<p>" + rich(t["intro"]) + "</p>"] if t.get("intro") else [])
        + ["<ol>"] + ["<li>" + rich(p) + "</li>" for p in points] + ["</ol>"]
        + ["<p class='muted'>Version " + esc(str(t.get("version", ""))) + ". The app shows these terms on first use and again whenever they change.</p>"])
    privacy_point = next((str(p) for p in points if "privacy" in str(p).lower()), "")
    privacy_point = re.sub(r"^\*\*[^*]+\*\*\s*", "", privacy_point)
    privacy_body = "\n".join(
        ["<h1>Privacy</h1>",
         "<p><strong>" + esc(name) + " does no tracking.</strong> No ads, no analytics, no tracking cookies. "
         "Your study progress lives on your own phone or computer unless you choose to create an account.</p>"]
        + (["<h2>Accounts</h2>", "<p>" + rich(privacy_point) + "</p>"] if privacy_point else [])
        + ["<h2>What an account stores</h2>", "<ul>",
           "<li>Your name, your email address and your study progress, kept by Supabase (the account service) in the United States.</li>",
           "<li>If you sign in with Google: the name, email address and profile picture link that Google shares with the account service, "
           "and your Google account ID, so Google can recognise you next time.</li>",
           "<li>Nothing else. The app never sees your password; Supabase stores only a scrambled form of it.</li>", "</ul>",
           "<h2>Delete your account</h2>",
           "<p>In the app, open your account from the top bar and choose <strong>Delete my account</strong>. The account and the "
           "progress saved in it are deleted for good; the progress on your device stays.</p>",
           "<h2>Questions</h2>",
           "<p>Email the owner at <a href='mailto:" + esc(email) + "'>" + esc(email) + "</a>. The full "
           "<a href='terms.html'>terms of use</a> are on their own page.</p>"])
    (DOCS / "terms.html").write_text(site_page(t.get("title", "Terms of use"), terms_body), encoding="utf-8")
    (DOCS / "privacy.html").write_text(site_page("Privacy", privacy_body), encoding="utf-8")
    root = SRC / "web" / "root"
    if root.exists():
        for f in root.iterdir():
            if f.is_file():
                shutil.copyfile(f, DOCS / f.name)

def write_web_assets():
    DOCS.mkdir(exist_ok=True)
    (DOCS / ".nojekyll").write_text("", encoding="utf-8")
    icons = DOCS / "icons"
    if icons.exists():
        shutil.rmtree(icons)
    shutil.copytree(SRC / "web" / "icons", icons)
    sw = (SRC / "web" / "sw.js").read_text(encoding="utf-8").replace("__BUILD_ID__", CONTENT_HASH)
    (DOCS / "sw.js").write_text(sw, encoding="utf-8")
    manifest = {
        "name": META.get("app_name", "B2B Exam Prep"),
        "short_name": META.get("short_name", "B2B Exam Prep"),
        "description": META.get("description", ""),
        # Scope and start are the page, not the folder: Board Ready lives in this site's boardready/ folder, and with a
        # scope of "./" (all of /51C/) Android opened Board Ready's QR code and links in this guide's installed app (its
        # icon flashed, and Board Ready could not be installed from there). A scope is a path prefix, so the only way to
        # leave boardready/ out is to name the page. "id" keeps the identity the app had before 0.35.7 (Chrome derived it
        # from the old start_url, the site's folder), so installed copies update instead of becoming a second app.
        # core/09-pwa.js renames the website's address from the folder to index.html, so the page is in its own scope.
        "id": urlparse(META.get("site_url", "") or "/").path or "/",
        "start_url": "./index.html",
        "scope": "./index.html",
        "display": "standalone",
        "orientation": "any",
        "background_color": "#f3f5f1",
        "theme_color": "#1f5e46",
        "icons": [
            {"src": "icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"},
            {"src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"},
            {"src": "icons/maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
        ],
        # lets Chrome on Android answer navigator.getInstalledRelatedApps() for this very app
        "related_applications": [{"platform": "webapp", "url": META.get("site_url", "").rstrip("/") + "/manifest.webmanifest"}],
    }
    (DOCS / "manifest.webmanifest").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    latest = (MODS.get("updates") or {}).get("guide_changes", [{}])
    version = {"app": META.get("app_name"), "version": META.get("version"), "build_id": CONTENT_HASH, "built_on": META["built_on"],
               "content_verified_on": META.get("content_verified_on"), "latest_change": (latest[0] if latest else {})}
    (DOCS / "version.json").write_text(json.dumps(version, indent=2, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    DIST.mkdir(exist_ok=True)
    outputs = {
        "offline": DIST / f"{APP_FILE}.html",
        "preview": DIST / f"{APP_FILE}-Preview.html",
        "web": DOCS / "index.html",
    }
    problems = []
    for edition, out in outputs.items():
        out.parent.mkdir(parents=True, exist_ok=True)
        html = assemble(edition)
        out.write_text(html, encoding="utf-8")
        problems += [f"{edition}: {p}" for p in check(html, edition)]
        print(f"{edition:8} {out.relative_to(ROOT)}  {out.stat().st_size/1024/1024:.2f} MB")
    shutil.copyfile(outputs["offline"], DOCS / f"{APP_FILE}.html")
    write_web_assets()
    write_site_pages()
    dev = SRC / "index.dev.html"
    dev.write_text(assemble("offline", dev=True), encoding="utf-8")
    print(f"dev      {dev.relative_to(ROOT)}")
    print(f"build {CONTENT_HASH} · modules: " + ", ".join(f"{k}({len(v) if isinstance(v, (list, dict)) else 1})" for k, v in MODS.items()))
    if META.get("site_url"):
        print("site_url:", META["site_url"])
    if problems:
        print("PROBLEMS:")
        for p in problems:
            print("  -", p)
        sys.exit(1)
    print("OK: all editions pass the checks")
