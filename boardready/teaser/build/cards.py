"""Title cards and caption overlays for the Board Ready intro, drawn in the app's own palette (navy and gold on a dark
field, like its landing page) and its own embedded fonts (Instrument Serif, Manrope, JetBrains Mono from
src/css/00-fonts.css).
Usage: python cards.py [wide|tall|all]
  wide  ../cards       1920x1080 @2x: card_open, card_title, card_end and the lower-left captions (transparent)
  tall  ../cards_tall  1080x1920 @1x: the same three cards upright, and the 1080x240 caption bands for the top of the frame
Every number on a card comes from the app's content (see ../script.md).
"""
import re, base64, os, sys
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__)); TEASER = os.path.dirname(HERE); APP = os.path.dirname(TEASER)
MODE = sys.argv[1] if len(sys.argv) > 1 else "all"

FONTS = open(os.path.join(APP, "src", "css", "00-fonts.css"), encoding="utf-8").read()
ICON = "data:image/png;base64," + base64.b64encode(open(os.path.join(APP, "src", "web", "icons", "icon-512.png"), "rb").read()).decode()
_QR = open(os.path.join(APP, "handout", "board-ready-qr.svg"), encoding="utf-8").read()
_QS = re.search(r'width="(\d+)"', _QR).group(1)   # the code's own size: a longer address makes a bigger code
QR = _QR.replace("<svg ", '<svg viewBox="0 0 %s %s" ' % (_QS, _QS), 1)   # segno writes no viewBox; without one the code clips when scaled

GOLD, INK, MUTED = "#e2b657", "#f4f6fa", "#b6c1d6"
BASE = """
*{margin:0;padding:0;box-sizing:border-box}
body{color:%(ink)s;font-family:"Manrope","Segoe UI Variable Text","Segoe UI",sans-serif}
.card{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;
  background:radial-gradient(ellipse at 50%% 38%%,#21498a 0%%,#102548 46%%,#060b16 100%%)}
.card:after{content:"";position:absolute;inset:0;box-shadow:inset 0 0 320px 90px rgba(0,0,0,.72);pointer-events:none}
.grid{position:absolute;inset:0;opacity:.07;background-image:linear-gradient(%(gold)s 1px,transparent 1px),linear-gradient(90deg,%(gold)s 1px,transparent 1px);background-size:96px 96px}
.eyebrow{font-family:"JetBrains Mono","Cascadia Mono","Consolas",monospace;letter-spacing:.38em;color:%(gold)s;text-transform:uppercase;text-align:center}
.title{font-family:"Instrument Serif","Iowan Old Style",Georgia,serif;font-weight:400;letter-spacing:-.01em;text-align:center;line-height:1.02;color:%(ink)s}
.title em{font-style:italic;color:%(gold)s}
.huge{font-family:"Instrument Serif",Georgia,serif;font-weight:400;color:%(gold)s;line-height:.95;text-shadow:0 0 70px rgba(226,182,87,.25)}
.huge small{letter-spacing:.02em;color:%(ink)s;vertical-align:baseline;font-family:"Manrope","Segoe UI",sans-serif;font-weight:800}
.tag{color:%(muted)s;letter-spacing:.01em;font-weight:500;text-align:center}
.tag b{color:%(ink)s;font-weight:800}
.tag.gold{color:%(gold)s;font-weight:800}
.rule{height:2px;background:linear-gradient(90deg,transparent,%(gold)s,transparent)}
.foot{position:absolute;left:0;right:0;text-align:center;font-family:"JetBrains Mono","Consolas",monospace;letter-spacing:.28em;color:#8f9db8;text-transform:uppercase}
.icon{box-shadow:0 24px 70px -20px rgba(0,0,0,.8),0 0 0 1px rgba(226,182,87,.25)}
.brand{display:flex;align-items:center}
.qr{background:#fff;box-shadow:0 18px 50px -16px rgba(0,0,0,.8)}
.qr svg{width:100%%;height:100%%;display:block}
.scan{font-family:"JetBrains Mono","Consolas",monospace;color:%(ink)s}
.scan small{display:block;color:#a9b6cf;letter-spacing:.18em;text-transform:uppercase}
""" % {"ink": INK, "gold": GOLD, "muted": MUTED}

# ---------------------------------------------------------------- wide (1920 x 1080)
WIDE = BASE + """
html,body{width:1920px;height:1080px;overflow:hidden;background:transparent}
.card{width:1920px;height:1080px}
.eyebrow{font-size:24px}
.title{font-size:150px;margin-top:22px}
.title.sm{font-size:104px}
.huge{font-size:270px;margin-top:22px}
.huge small{display:inline-block;font-size:94px;line-height:1.06;vertical-align:middle;margin:0 0 34px 40px}
.tag{font-size:44px;margin-top:30px}
.tag.gold{font-size:44px}
.rule{width:560px;margin-top:34px}
.foot{bottom:62px;font-size:21px}
.icon{width:184px;height:184px;border-radius:40px}
.brand{gap:44px}
.qrbox{display:flex;align-items:center;gap:40px;margin-top:40px}
.qr{width:200px;height:200px;border-radius:16px;padding:14px}
.scan{font-size:28px}
.scan small{font-size:22px;margin-top:10px}
.cap{position:absolute;left:64px;bottom:118px;display:flex;align-items:stretch;background:rgba(6,11,22,.82);border:1px solid rgba(226,182,87,.40);border-radius:10px;overflow:hidden;box-shadow:0 8px 30px rgba(0,0,0,.45)}
.cap.up{left:590px;top:94px;bottom:auto}
.cap .bar{width:8px;background:%(gold)s}
.cap .txt{padding:16px 30px 18px 24px}
.cap .e{font-family:"JetBrains Mono","Consolas",monospace;font-size:17px;letter-spacing:.34em;color:%(gold)s;text-transform:uppercase}
.cap .l{font-family:"Manrope","Segoe UI",sans-serif;font-weight:800;font-size:38px;letter-spacing:.005em;color:%(ink)s;margin-top:6px;line-height:1.1}
""" % {"ink": INK, "gold": GOLD}

# ---------------------------------------------------------------- tall (1080 x 1920)
TALL = BASE + """
html,body{width:1080px;height:1920px;overflow:hidden;background:transparent}
.card{width:1080px;height:1920px;padding:0 70px}
.eyebrow{font-size:27px;line-height:1.6}
.title{font-size:156px;margin-top:30px}
.title.sm{font-size:118px}
.huge{font-size:330px;margin-top:30px;text-align:center}
.huge small{display:block;font-size:104px;line-height:1.08;margin-top:10px}
.tag{font-size:52px;margin-top:40px;line-height:1.25}
.tag.gold{font-size:50px}
.rule{width:520px;margin-top:44px}
.foot{bottom:90px;font-size:22px;line-height:1.8;padding:0 60px}
.icon{width:230px;height:230px;border-radius:50px}
.brand{flex-direction:column;gap:36px}
.qrbox{display:flex;flex-direction:column;align-items:center;gap:30px;margin-top:60px}
.qr{width:330px;height:330px;border-radius:22px;padding:20px}
.scan{font-size:34px;text-align:center}
.scan small{font-size:24px;margin-top:12px}
"""
BAND = """
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1080px;height:240px;overflow:hidden}
body{background:linear-gradient(180deg,#0c1a33,#102548);font-family:"Manrope","Segoe UI",sans-serif;color:%(ink)s;display:flex;align-items:center}
.bar{width:14px;align-self:stretch;background:%(gold)s}
.txt{padding:0 44px}
.e{font-family:"JetBrains Mono","Consolas",monospace;font-size:27px;letter-spacing:.3em;color:%(gold)s;text-transform:uppercase}
.l{font-weight:800;font-size:54px;letter-spacing:.003em;margin-top:10px;line-height:1.08}
.app{position:absolute;right:38px;top:34px;display:flex;align-items:center;gap:14px;font-family:"JetBrains Mono","Consolas",monospace;font-size:21px;letter-spacing:.2em;color:#8f9db8;text-transform:uppercase}
.app img{width:44px;height:44px;border-radius:11px}
""" % {"ink": INK, "gold": GOLD}

def page(css, body): return f"<!doctype html><html><head><meta charset='utf-8'><style>{FONTS}\n{css}</style></head><body>{body}</body></html>"

OWNER = "Owned and built by SFC Rabin Napit"
NOT_OFFICIAL = "Training aid, not official guidance &nbsp;·&nbsp; not endorsed by the Army or the DoW"

def cards(css, tall):
    br = "<br>" if tall else " "
    return {
        # the hook: how much there is to practice
        "card_open": page(css, f"""<div class="card"><div class="grid"></div>
            <div class="eyebrow">Army contracting officer{'<br>' if tall else ' '}review board</div>
            <div class="huge">300+{'' if tall else ' '}<small>PRACTICE<br>QUESTIONS.</small></div>
            <div class="rule"></div>
            <div class="tag">One <b>warrant board</b>.</div>
            <div class="foot">For contracting officer candidates</div></div>"""),
        "card_title": page(css, f"""<div class="card"><div class="grid"></div>
            <div class="eyebrow">Free &nbsp;·&nbsp; works offline{'<br>' if tall else ' &nbsp;·&nbsp; '}built by a 51C</div>
            <div class="brand" style="margin-top:{'60' if tall else '34'}px"><img class="icon" src="{ICON}" alt=""><div class="title" style="margin-top:0;{'text-align:center' if tall else 'text-align:left'}">Board Ready</div></div>
            <div class="rule"></div>
            <div class="tag">Prepare the packet.{br}Master the board.{br}<b style="color:{GOLD};font-family:'Instrument Serif',Georgia,serif;font-style:italic;font-weight:400;font-size:1.25em">Sign with authority.</b></div>
            <div class="foot">Questions · flashcards · quiz{'<br>' if tall else ' · '}mock board · arcade · mentor</div></div>"""),
        "card_end": page(css, f"""<div class="card"><div class="grid"></div>
            <div class="brand" style="margin-top:{'-150' if tall else '-70'}px{';gap:28px' if tall else ''}"><img class="icon" src="{ICON}" alt="" style="{'width:190px;height:190px;border-radius:42px' if tall else 'width:150px;height:150px;border-radius:34px'}"><div class="title sm" style="margin-top:0">Board Ready</div></div>
            <div class="tag" style="margin-top:{'30' if tall else '18'}px"><b style="color:{GOLD};font-family:'Instrument Serif',Georgia,serif;font-style:italic;font-weight:400;font-size:1.3em">Sign with authority.</b></div>
            <div class="tag gold" style="margin-top:{'26' if tall else '14'}px">Built by a 51C,{br}for warrant board candidates.</div>
            <div class="qrbox"><div class="qr">{QR}</div><div class="scan">Scan with the phone's camera<small>Free &nbsp;·&nbsp; no app store{'<br>' if tall else ' &nbsp;·&nbsp; '}updates itself</small></div></div>
            <div class="foot" style="line-height:1.7">{OWNER}<br>{NOT_OFFICIAL.replace(' &nbsp;·&nbsp; ', '<br>') if tall else NOT_OFFICIAL}</div></div>"""),
    }

# caption id -> (eyebrow, line). The wide cut shows them lower left over the app; the tall cut in the band above it.
CAPS = {
    "cap_home":       ("Board Ready", "Prepare the packet. Master the board."),
    "cap_start":      ("Dashboard", "Your next steps, in order"),
    "cap_class":      ("Your warrant class", "Pick it once · your practice follows"),
    "cap_unit":       ("Your organization", "Questions tailored to your unit and location"),
    "cap_library":    ("Question library", "307 practice questions · every answer labeled"),
    "cap_answer":     ("Question library", "Answer · citation · how far to trust it"),
    "cap_process":    ("Warrant process", "10 steps · who does what, in what order"),
    "cap_packet":     ("Packet checklist", "Tick it off as you build the packet"),
    "cap_crosswalk":  ("Regulation explorer", "Old citation in · new citation out"),
    "cap_source":     ("Citations", "Open the source at the cited section"),
    "cap_cards":      ("Flashcards", "They bring back what you miss"),
    "cap_quiz":       ("Quiz", "306 items · a reason for every choice"),
    "cap_mock":       ("Mock board", "Timed · scored on a practice rubric"),
    "cap_arcade":     ("Arcade", "Eight games on the same content"),
    "cap_run":        ("Threshold Run", "The lane of the class that can sign"),
    "cap_buddy":      ("Ask Mentor", "Answers from the app, on your device"),
    "cap_signin":     ("Sign in", "Your progress on every device"),
    "cap_phone":      ("Everywhere", "Phone · laptop · tablet · free"),
}

def render(out, w, h, scale, items, transparent=()):
    os.makedirs(out, exist_ok=True)
    with sync_playwright() as p:
        br = p.chromium.launch(channel="msedge", headless=True)
        pg = br.new_context(viewport={"width": w, "height": h}, device_scale_factor=scale).new_page()
        for name, html in items.items():
            pg.set_content(html); pg.evaluate("document.fonts.ready.then(()=>1)"); pg.wait_for_timeout(250)
            pg.screenshot(path=os.path.join(out, name + ".png"), omit_background=name in transparent)
            print("ok", os.path.basename(out), name, flush=True)
        br.close()

if __name__ == "__main__":
    if MODE in ("wide", "all"):
        items = cards(WIDE, False)
        for k, (e, l) in CAPS.items():
            up = ' up' if k == 'cap_run' else ''                        # above the game: its lanes are along the bottom, where captions go
            items[k] = page(WIDE, f'<div class="cap{up}"><div class="bar"></div><div class="txt"><div class="e">{e}</div><div class="l">{l}</div></div></div>')
        render(os.path.join(TEASER, "cards"), 1920, 1080, 2, items, transparent=set(CAPS))
    if MODE in ("tall", "all"):
        render(os.path.join(TEASER, "cards_tall"), 1080, 1920, 1, cards(TALL, True))
        bands = {k: page(BAND, f'<div class="bar"></div><div class="txt"><div class="e">{e}</div><div class="l">{l}</div></div><div class="app"><img src="{ICON}" alt="">Board Ready</div>') for k, (e, l) in CAPS.items()}
        bands["band"] = page(BAND, f'<div class="bar"></div><div class="app"><img src="{ICON}" alt="">Board Ready</div>')   # under the captions, and between two of them
        render(os.path.join(TEASER, "cards_tall"), 1080, 240, 1, bands)
