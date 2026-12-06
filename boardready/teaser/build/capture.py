"""Deterministic capture of the Board Ready intro's shots from the web edition (docs/boardready), served on localhost.
The page clock (Date, performance.now, requestAnimationFrame) is virtualised and stepped one frame at a time, so the
Arcade's canvas renders at exactly 30 fps; CSS animations and transitions are switched off, so every other frame is a
settled screen. The same method as the B2B Exam Prep teaser (<repo>/teaser/build/capture.py).

Two cuts from one script (the shots sit on the same timeline, so they share the sound):
  wide  1280 x 720 viewport at <dpr>x (shown at 1920 x 1080), an on-screen cursor  python capture.py ../frames 2
  tall  360 x 560 viewport at 3x (1080 x 1680, the app under a caption band), taps  python capture.py ../frames_tall 3 tall
A third argument names segments ("library,quiz"), a fourth "only" keeps the rest of the manifest:
  python capture.py ../frames 2 wide arcade,buddy only
Output: <frames>/<segment>/fNNNNN.jpg + <frames>/manifest.json
NB: never use Playwright actions that wait on requestAnimationFrame here (click, hover); drive the page with JS and the
keyboard, and poll with polling=100.
"""
import base64, json, os, shutil, subprocess, sys, time
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__)); TEASER = os.path.dirname(HERE); APP = os.path.dirname(TEASER); REPO = os.path.dirname(APP)
DOCS = os.environ.get("TEASER_DOCS") or os.path.join(REPO, "docs"); PORT = int(os.environ.get("TEASER_PORT", 8797)); URL = f"http://127.0.0.1:{PORT}/boardready/"   # TEASER_PORT: a second capture at the same time
ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else "../frames")
DPR = int(sys.argv[2]) if len(sys.argv) > 2 else 2
TALL = len(sys.argv) > 3 and sys.argv[3] == "tall"
RESUME = sys.argv[4] if len(sys.argv) > 4 else None
ONLY = len(sys.argv) > 5 and sys.argv[5] == "only"
W, H = (360, 560) if TALL else (1280, 720)               # wide: a 1280 x 720 screen filmed at 2x and shown at 1920 x 1080, so the app's words are 1.5 times larger
AW, AH = (1080, 1920) if TALL else (1920, 1080)          # the auxiliary page: title cards and the "every screen" composite
FPS = 30; DT = 1000.0 / FPS; Q = 92
ORDER = ["home", "setup", "library", "process", "regs", "source", "cards", "quiz", "mock", "arcade", "buddy", "signin", "phone", "c_open", "c_title", "c_end"]
META = json.load(open(os.path.join(APP, "src", "data", "meta.json"), encoding="utf-8"))
TERMS = META["terms"]["version"]
FONTS = open(os.path.join(APP, "src", "css", "00-fonts.css"), encoding="utf-8").read()
CARDS = os.path.join(TEASER, "cards_tall" if TALL else "cards")
ASK = "What goes in the warrant packet?"                 # the question typed to Mentor, the chat bubble (narration L12b says it)
CITE = "FAR 6.302-1"                                     # the old citation typed into "Where did it go?" (only one responsible source: now FAR 6.103-1)
FIND = "berry"                                           # the word typed into the question library (its official answers): the Berry Amendment question
SEED = {"cards": int(os.environ.get("CARDS_SEED", 11)), "quiz": int(os.environ.get("QUIZ_SEED", 35)), "mock": int(os.environ.get("MOCK_SEED", 28)),
        "arcade": int(os.environ.get("ARCADE_SEED", 3))}   # what comes up at random: card Q0003, the minimum-guarantee quiz item, board question Q0130, a game that needs a lane change ("seeds" below lists others)

# First visit already behind us: install page answered, intro seen, terms accepted, tour offered, the Ask Mentor bubble's nudge spent,
# the "make an account" card already shown twice. Then the virtual clock.
INIT = r"""
try {
  localStorage.setItem('corb.installAsked', String(Date.now())); localStorage.setItem('corb.introSeen', String(Date.now()));
  localStorage.setItem('corb.acctAsk', JSON.stringify({first: Date.now(), n: 2, at: Date.now()}));
  if (!localStorage.getItem('corb.state.v1')) localStorage.setItem('corb.state.v1', JSON.stringify({version: 'corb-state-1',
    profile: {name: '', unit: '411th CSB', targetClass: ''}, settings: {termsAccepted: '%s', tourSeen: true, buddyUsed: true, setupDone: true, regs: {updatesSeen: true}}, meta: {}}));
  localStorage.setItem('boardready.arcade.tier', 'veteran');   // full speed: a gate arrives within the shot
} catch (e) {}
// what comes up at random (cards, quiz items, the board's questions, the game's actions) is fixed by a seed per shot
(() => { let s = 1; Math.random = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let x = Math.imul(s ^ s >>> 15, 1 | s); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; }; window.__seed = n => { s = n | 0; }; })();
(() => {
  const RD = Date; const d0 = new RD(); d0.setHours(9, 0, 0, 0); const base = d0.getTime(); let vt = 0; let q = [];   // always 9 a.m. today, so every shot says good morning
  function D(...a){ if(!(this instanceof D)) return RD(); return a.length ? new RD(...a) : new RD(base + vt); }
  D.prototype = RD.prototype; D.now = () => base + vt; D.parse = RD.parse; D.UTC = RD.UTC;
  window.Date = D;
  performance.now = () => vt;
  let seq = 0;
  window.requestAnimationFrame = cb => { const id = ++seq; q.push([id, cb]); return id; };
  window.cancelAnimationFrame = id => { q = q.filter(e => e[0] !== id); };
  window.__vt = { step(ms){ vt += ms; const cbs = q; q = []; for(const [, cb] of cbs){ try{ cb(vt); }catch(e){} } return q.length; }, now(){ return vt; } };
})();
""" % TERMS

SETUP = r"""
(() => {
  const st = document.createElement('style'); st.id = '__teaser';
  st.textContent = '*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition-duration:0s!important;transition-delay:0s!important;scroll-behavior:auto!important}'
    + '.toasts,.update-slot,.update-bar,.l-intro{display:none!important}'          /* .l-intro: the film does not show its own button */
    + '*:focus,*:focus-visible{outline:none!important}'                          /* scripted clicks leave keyboard-style focus rings: none on camera */
    + (__TALL__ ? '' : '.modal{zoom:1.15}')
    + 'html{scrollbar-width:none}::-webkit-scrollbar{display:none}';
  document.head.appendChild(st);
})();
/* wide: a big on-screen cursor with a click ripple; tall: a touch dot. Driven per frame from Python (no CSS animation). */
window.__cur = (() => {
  const TALL = __TALL__;
  const el = document.createElement('div'); el.id = '__cursor';
  el.innerHTML = TALL ? '' : '<svg width="46" height="46" viewBox="0 0 24 24"><path d="M5 2.5l14.5 9.6-6.4 1.1 3.8 6.9-2.9 1.4-3.8-6.9L5 19.4z" fill="#fff" stroke="#111" stroke-width="1.4" stroke-linejoin="round"/></svg>';
  Object.assign(el.style, {position:'fixed', left:'0px', top:'0px', zIndex:'2147483000', pointerEvents:'none', display:'none'},
    TALL ? {width:'30px', height:'30px', marginLeft:'-15px', marginTop:'-15px', borderRadius:'50%', background:'rgba(255,255,255,.55)', border:'2px solid rgba(20,24,31,.55)', boxShadow:'0 2px 6px rgba(0,0,0,.35)'}
         : {filter:'drop-shadow(0 4px 6px rgba(0,0,0,.55))', transformOrigin:'10px 5px'});
  document.body.appendChild(el);
  const rp = document.createElement('div'); rp.id = '__ripple';
  const R = TALL ? 44 : 46;
  Object.assign(rp.style, {position:'fixed', width:R + 'px', height:R + 'px', marginLeft:(-R / 2) + 'px', marginTop:(-R / 2) + 'px', borderRadius:'50%',
    border:(TALL ? 3 : 4) + 'px solid #e2b657', zIndex:'2147482999', pointerEvents:'none', display:'none', boxSizing:'border-box'});
  document.body.appendChild(rp);
  let cx = 0, cy = 0;
  return {
    show(x, y){ el.style.display = 'block'; this.to(x, y); },
    hide(){ el.style.display = 'none'; rp.style.display = 'none'; },
    to(x, y){ cx = x; cy = y; if (TALL) { el.style.left = x + 'px'; el.style.top = y + 'px'; } else { el.style.left = (x - 10) + 'px'; el.style.top = (y - 5) + 'px'; } },
    press(on){ el.style.transform = on ? 'scale(.82)' : 'scale(1)'; },
    ripple(p){ if (p >= 1) { rp.style.display = 'none'; return; } rp.style.display = 'block'; rp.style.left = cx + 'px'; rp.style.top = cy + 'px';
      rp.style.transform = 'scale(' + (0.3 + 1.4 * p) + ')'; rp.style.opacity = String(1 - p); }
  };
})();
/* tall: the game is a wide strip on an upright phone, so the action it is asking about is also written large under it.
   Everything in the panel comes from the running game (threshold-run.js peek): its action, value, lane and right class. */
window.__note = () => {
  const N = ['I', 'II', 'III', 'IV'], run = window.ARCADE && ARCADE._debug.run(), pk = run && run.inst && run.inst.peek ? run.inst.peek() : null;
  let el = document.getElementById('__note');
  if (!el) {
    const st = document.createElement('style'); st.id = '__notecss';
    st.textContent = '.ar-play .ar-top,.ar-turn{display:none!important}.ar-stage{place-items:start center!important}'
      + '#__note{position:fixed;left:12px;right:12px;bottom:16px;z-index:60;padding:14px 16px 16px;border-radius:18px;background:rgba(10,17,32,.94);border:1px solid rgba(226,182,87,.45);color:#fff}'
      + '#__note .e{font-size:10.5px;letter-spacing:.2em;text-transform:uppercase;color:#e2b657;font-weight:800}#__note .t{font-size:17px;font-weight:700;line-height:1.25;margin-top:4px}'
      + '#__note .v{font-size:30px;font-weight:800;color:#e2b657;line-height:1.2}#__note .q{font-size:15px;font-weight:700;margin:4px 0 9px}'
      + '#__note .c{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}#__note .c span{height:40px;border-radius:12px;display:grid;place-items:center;font-size:18px;font-weight:800;border:2px solid rgba(255,255,255,.2);color:#cbd6e8}'
      + '#__note .c .on{border-color:#e2b657;background:rgba(226,182,87,.2);color:#fff}#__note .c .ok{border-color:#3fbf7f;background:#1f7a4d;color:#fff}#__note .c .dim{opacity:.4}';
    document.head.appendChild(st);
    el = document.createElement('div'); el.id = '__note';
    el.innerHTML = '<div class="e">The action</div><div class="t"></div><div class="v"></div><div class="q"></div><div class="c">' + N.map(x => '<span>' + x + '</span>').join('') + '</div>';
    document.body.appendChild(el);
  }
  const it = pk && pk.item, g = pk && pk.gate, done = !!(g && g.resolved);
  if (it) { el.querySelector('.t').textContent = it.label; el.querySelector('.v').textContent = it.value; }
  el.querySelector('.q').textContent = done ? 'Smallest class that can sign: Class ' + N[g.lane] : 'Smallest class that can sign it?';
  [...el.querySelectorAll('.c span')].forEach((s, i) => { s.className = done ? (i === g.lane ? 'ok' : 'dim') : (pk && i === pk.lane ? 'on' : ''); });
};
window.__noteOff = () => ['__note', '__notecss'].forEach(id => { const e = document.getElementById(id); if (e) e.remove(); });
/* The organization picker is a select: its open list is drawn by the system, outside the page, so no screenshot holds it.
   The film draws that list from the select's own options: wide, the list a computer drops under the picker (highlight
   follows the pointer); tall, the dialog a phone opens (a radio button per organization). Choosing sets the real select
   and fires its change, so the app answers as it does for a reader. */
window.__dd = (() => {
  const TALL = __TALL__; let box = null, sel = null;
  const rows = () => box ? [...box.querySelectorAll('[data-v]')] : [];
  return {
    open(s) {
      sel = s; const b = s.getBoundingClientRect(), cs = getComputedStyle(s);
      box = document.createElement('div'); box.id = '__dd';
      if (!TALL) {
        Object.assign(box.style, {position:'fixed', left:b.left + 'px', top:(b.bottom + 2) + 'px', minWidth:b.width + 'px', zIndex:'2147481000', background:'#fff',
          border:'1px solid #8a8a8a', boxShadow:'0 6px 18px rgba(0,0,0,.22)', padding:'3px 0', fontFamily:cs.fontFamily, fontSize:'14px', color:'#1b1b1b'});
        [...s.options].forEach(o => { const r = document.createElement('div'); r.dataset.v = o.value; r.textContent = o.textContent;
          Object.assign(r.style, {padding:'6px 16px', whiteSpace:'nowrap', lineHeight:'1.3'}); box.appendChild(r); });
      } else {
        Object.assign(box.style, {position:'fixed', inset:'0', zIndex:'2147481000', background:'rgba(0,0,0,.45)', display:'grid', placeItems:'center'});
        const card = document.createElement('div');
        Object.assign(card.style, {width:'296px', background:'#fff', borderRadius:'22px', padding:'10px 0', boxShadow:'0 18px 50px rgba(0,0,0,.4)', fontFamily:cs.fontFamily, color:'#1b1b1b'});
        [...s.options].forEach(o => { const r = document.createElement('div'); r.dataset.v = o.value; r.innerHTML = '<span></span><i></i>'; r.firstChild.textContent = o.textContent;
          Object.assign(r.style, {display:'flex', alignItems:'center', justifyContent:'space-between', height:'43px', padding:'0 22px', fontSize:'16px'});
          Object.assign(r.lastChild.style, {width:'20px', height:'20px', borderRadius:'50%', border:'2px solid #5f6368', boxSizing:'border-box', flex:'none'});
          card.appendChild(r); });
        box.appendChild(card);
      }
      document.body.appendChild(box); this.mark(s.value);
    },
    mark(v) { rows().forEach(r => { const on = r.dataset.v === v;
      if (!TALL) { r.style.background = on ? '#767676' : ''; r.style.color = on ? '#fff' : '#1b1b1b'; }
      else { const i = r.lastChild; i.style.borderColor = on ? '#1a73e8' : '#5f6368'; i.style.background = on ? 'radial-gradient(circle, #1a73e8 0 4.5px, #fff 5.5px)' : ''; } }); },
    hover(x, y) { const r = rows().find(e => { const b = e.getBoundingClientRect(); return y >= b.top && y < b.bottom && x >= b.left && x < b.right; }); if (r) this.mark(r.dataset.v); },
    row(v) { return rows().find(r => r.dataset.v === v) || null; },
    choose(v) { this.mark(v); this.close(); if (sel) { sel.value = v; sel.dispatchEvent(new Event('change', {bubbles: true})); } },
    close() { if (box) box.remove(); box = null; }
  };
})();
/* the app's own message after a choice ("Showing ..."): shown for the rest of the shot (its timer runs on real time,
   which the film's clock outpaces), then cleared */
window.__toastOn = () => { const t = document.getElementById('toasts'); if (t) t.innerHTML = '';
  if (!window.__t0) { window.__t0 = CORB.ui.toast; CORB.ui.toast = (m, k) => window.__t0(m, k, 600000); }
  if (!document.getElementById('__ton')) { const st = document.createElement('style'); st.id = '__ton'; st.textContent = '.toasts{display:flex!important}'; document.head.appendChild(st); } };
window.__toastOff = () => { if (window.__t0) { CORB.ui.toast = window.__t0; window.__t0 = null; }
  const st = document.getElementById('__ton'); if (st) st.remove(); const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; };
window.__btn = re => [...document.querySelectorAll('button, a.btn')].find(b => re.test(b.textContent.trim()) && b.offsetParent !== null);
window.__resetClass = () => { CORB.set('profile.targetClass', '', {silent: true}); };
""".replace("__TALL__", "true" if TALL else "false")
def ease(p): return 2 * p * p if p < 0.5 else -1 + (4 - 2 * p) * p

class Rec:
    def __init__(self, page):
        self.page, self.segs, self.cur, self.t0, self.n = page, [], None, time.time(), 0
        self.sub = 1          # clock sub-steps per frame (2 keeps a game from seeing "slow" frames)
        self.after = ""       # a script to run after every step (the panel under the game, in the tall cut)
        self.at = (W * 0.72, H * 0.62)   # where the cursor is
    def seg(self, name):
        d = os.path.join(ROOT, name)
        if os.path.exists(d): shutil.rmtree(d)
        os.makedirs(d); self.cur = {"name": name, "frames": []}; self.segs.append(self.cur)
        print(f"[{time.time()-self.t0:6.1f}s] seg {name}", flush=True)
    def shot(self, dur):
        p = os.path.join(ROOT, self.cur["name"], f"f{len(self.cur['frames']):05d}.jpg")
        self.page.screenshot(path=p, type="jpeg", quality=Q); self.cur["frames"].append([p, round(dur, 5)]); self.n += 1
    def step(self, n=1): self.page.evaluate(f"for(let i=0;i<{n * self.sub};i++) __vt.step({DT / self.sub}); {self.after}")
    def settle(self, n=45): self.step(n)
    def anim(self, seconds, fn=None):
        n = max(1, round(seconds * FPS))
        for i in range(n):
            if fn: self.page.evaluate(fn((i + 1) / n))
            self.step(1); self.shot(1 / FPS)
    def hold(self, seconds, settle=45):
        if settle: self.settle(settle)
        self.shot(seconds)
    def real(self, ms): self.page.wait_for_timeout(ms)
    def until(self, pred, timeout=15000): self.page.wait_for_function(pred, timeout=timeout, polling=100)
    def js(self, code): self.page.evaluate("(() => {" + code + "; return 0; })()")
    def ev(self, expr): return self.page.evaluate(expr)
    def scroll_y(self): return self.page.evaluate("window.scrollY")
    def scroll_to(self, a, b, seconds):
        self.anim(seconds, lambda p: f"window.scrollTo(0, {a} + ({b} - {a}) * {ease(p)})")
    def top(self, js_expr, fallback=600, margin=None):
        margin = (90 if TALL else 110) if margin is None else margin
        y = self.page.evaluate("(() => { const e = " + js_expr + "; if(!e) return null; return e.getBoundingClientRect().top + window.scrollY; })()")
        if y is None: print("  (scroll target not found, using fallback): " + js_expr[:70], flush=True); return fallback
        return max(0, min(y - margin, self.page.evaluate("Math.max(0, document.documentElement.scrollHeight - window.innerHeight)")))
    def dur(self): return sum(d for _, d in self.cur["frames"])
    def fill(self, total, floor=0.3): self.hold(max(floor, total - self.dur()), settle=0)
    def still_push(self, seconds, z0=1.0, z1=1.06, ox=50, oy=40):
        """Push in on a bitmap of the current screen: smooth, and no per-frame text re-rasterisation."""
        b64 = base64.b64encode(self.page.screenshot(type="jpeg", quality=95)).decode()
        self.js("const im = document.createElement('img'); im.id = '__still'; im.src = 'data:image/jpeg;base64," + b64 + "';"
                " Object.assign(im.style, {position:'fixed', left:'0', top:'0', width:'100vw', height:'100vh', zIndex:'2147482000',"
                f" transformOrigin:'{ox}% {oy}%', willChange:'transform'}}); document.body.appendChild(im)")
        self.real(250)
        self.anim(seconds, lambda p: f"document.getElementById('__still').style.transform = 'scale({z0 + (z1 - z0) * ease(p):.5f})'")
        self.js("const im = document.getElementById('__still'); if (im) im.remove()")
    def save(self):
        segs = [{"name": s["name"], "dur": round(sum(d for _, d in s["frames"]), 4), "frames": s["frames"]} for s in self.segs]
        segs.sort(key=lambda s: ORDER.index(s["name"]))
        json.dump({"fps": FPS, "dpr": DPR, "tall": TALL, "segments": segs}, open(os.path.join(ROOT, "manifest.json"), "w"), indent=1)

def center(page, js_expr, fallback=None):
    pt = page.evaluate("(() => { const e = " + js_expr + "; if(!e) return null; const b = e.getBoundingClientRect(); return [b.left + b.width/2, b.top + b.height/2]; })()")
    if not pt: print("  (element not found, using fallback): " + js_expr[:80], flush=True)
    return pt or list(fallback or (W / 2, H / 2))

def point(r, x, y, seconds=0.6):
    """Bring the pointer to (x, y): the mouse glides; a finger simply arrives (the tap shows where)."""
    if TALL: r.anim(max(0.12, seconds * 0.45)); r.at = (x, y); return
    x0, y0 = r.at
    r.js(f"__cur.show({x0:.1f},{y0:.1f})")
    r.anim(seconds, lambda p: f"__cur.to({x0 + (x - x0) * ease(p):.1f}, {y0 + (y - y0) * ease(p):.1f})")
    r.at = (x, y)

def press(r, action_js="", ripple_frames=7):
    x, y = r.at
    if TALL: r.js(f"__cur.show({x:.1f},{y:.1f})")
    r.js("__cur.press(true)"); r.anim(2 / FPS)
    r.js("__cur.press(false); " + action_js)
    r.anim(ripple_frames / FPS, lambda p: f"__cur.ripple({p:.3f})")
    if TALL: r.js("__cur.hide()")

def click(r, page, js_expr, seconds=0.6, wait=350, settle=8, fallback=None, dy=0, seed=None):
    """Point at an element, press it (its own click handler runs), let the page answer. A seed is set in the same
    instant as the click, so the same cards and questions come up whichever shots are filmed."""
    c = center(page, js_expr, fallback)
    point(r, c[0], c[1] + dy, seconds)
    press(r, (f"__seed({seed}); " if seed is not None else "") + "const __e = " + js_expr + "; if (__e) __e.click()")
    if wait: r.real(wait)
    if settle: r.settle(settle)

def type_text(r, page, text, frames_per_char):
    for ch in text:
        page.keyboard.type(ch); r.anim(frames_per_char / FPS)

def go(r, view, params=None, wait=800, settle=20):
    r.js(f"__cur.hide(); if (CORB.buddy && CORB.buddy.isOpen()) CORB.buddy.close(); if (CORB.ui) CORB.ui.closeModal(); CORB.go('{view}', {json.dumps(params or {})}); window.scrollTo(0, 0)")
    r.real(wait); r.settle(settle)

BTN = lambda rx: f"__btn(/{rx}/)"

# ---------------- segments (durations sit on the 2.4 s bar grid) ----------------
def seg_home(r, page):        # 9.6 s: the landing page, a slow pull back; Start studying; the dashboard's first steps
    r.seg("home"); r.js("__resetClass()"); go(r, "home", wait=1000, settle=30)
    r.still_push(4.2, 1.045, 1.0, 50, 32)
    click(r, page, BTN("^Start studying"), 0.8, wait=700, settle=14)
    r.js("__cur.hide()"); r.hold(1.3, settle=0)
    y = r.top("document.querySelector('.db-start')", 200, 100 if not TALL else 70)
    if y > 20: r.scroll_to(0, y, 1.2)
    r.fill(9.6)

UNIT = "411th CSB"                                         # the organization picked in "setup" (the app's default; every later shot shows it)

def pre_setup(r, page):       # no class yet, and every organization showing: the shot picks both
    r.js("__resetClass(); CORB.set('profile.unit', 'all', {silent: true}); document.querySelectorAll('.unit-select').forEach(s => { s.value = 'all'; })")
    go(r, "flashcards", wait=800, settle=20)

def seg_setup(r, page):       # 9.6 s: the class chip, Class II, the flashcards following it; then the organization list, 411th CSB · Korea, and the app saying so
    r.seg("setup")
    click(r, page, "document.querySelector('.topbar .class-chip')", 0.8, wait=450, settle=8)
    r.hold(0.7, settle=0)
    PICK = "[...document.querySelectorAll('.class-pick-item')].find(b => /^Class II\\b/.test(b.textContent.trim()) && !/^Class III/.test(b.textContent.trim()))"
    click(r, page, PICK, 0.6, wait=600, settle=10)                          # the flashcards now say Class II
    r.js("__cur.hide()"); r.fill(4.0)                                       # L04 ends; L04b ("Pick your organization") starts at 4.7 s
    SEL = "[...document.querySelectorAll('.side .unit-select')].find(s => s.offsetParent !== null)" if TALL else "document.querySelector('.topbar .unit-select')"
    if TALL:                                                                # a phone keeps the picker at the foot of the menu
        click(r, page, "document.querySelector('.topbar .menu-btn')", 0.6, wait=400, settle=8)
        r.js("__cur.hide()"); r.hold(0.2, settle=0)
        sc = r.ev("(() => { const s = " + SEL + "; let p = s && s.parentElement;"
                  " while (p && !(p.scrollHeight > p.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(p).overflowY))) p = p.parentElement;"
                  " if (!p) return null; p.id = p.id || '__sidescroll'; const want = s.getBoundingClientRect().top - p.getBoundingClientRect().top + p.scrollTop - p.clientHeight * 0.42;"
                  " return [p.id, p.scrollTop, Math.max(0, Math.min(want, p.scrollHeight - p.clientHeight))]; })()")
        if sc and sc[2] > sc[1] + 10:
            r.anim(0.6, lambda p: f"document.getElementById('{sc[0]}').scrollTop = {sc[1]} + ({sc[2]} - {sc[1]}) * {ease(p)}")
    c = center(page, SEL); point(r, c[0], c[1], 0.6)
    r.js("__toastOn()")
    if TALL: press(r, ""); r.js(f"__dd.open({SEL})")                        # a phone: the tap on the picker, then its dialog
    else: press(r, f"__dd.open({SEL})")                                     # a computer: the list drops as the button goes down
    r.hold(0.45 if TALL else 0.35, settle=0)                                # the list, "All organizations" marked
    c2 = center(page, f"__dd.row('{UNIT}')")
    if TALL:                                                                # the tap fills the radio button, then the dialog closes
        point(r, c2[0] - 40, c2[1], 0.5); press(r, f"__dd.mark('{UNIT}')"); r.hold(0.12, settle=0); r.js(f"__dd.choose('{UNIT}')")
    else:                                                                   # the highlight follows the pointer down the list
        x0, y0 = r.at; x1, y1 = c2[0] + 60, c2[1]                          # the tip past the words, so the pointer does not cover the choice
        r.anim(0.55, lambda p: f"__cur.to({x0 + (x1 - x0) * ease(p):.1f}, {y0 + (y1 - y0) * ease(p):.1f}); __dd.hover({x0 + (x1 - x0) * ease(p):.1f}, {y0 + (y1 - y0) * ease(p):.1f})")
        r.at = (x1, y1); r.hold(0.15, settle=0)
        press(r, f"__dd.choose('{UNIT}')")
    r.real(500); r.settle(10); r.js("__cur.hide()")
    if TALL and r.ev("!!document.querySelector('.side.open')"):            # the menu shows the choice, then a tap beside it closes the menu
        r.hold(0.6, settle=0)
        point(r, W - 34, H * 0.55, 0.4)
        press(r, "const s = document.getElementById('sideScrim'); if (s) s.click()")
        r.real(300); r.settle(8); r.js("__cur.hide()")
    print("  setup:", r.ev("CORB.get('profile.unit') + ' | class ' + CORB.get('profile.targetClass') + ' | toast: ' + ((document.getElementById('toasts') || {}).innerText || '').replace(/\\s+/g, ' ')"), flush=True)
    r.fill(9.6)
    r.js("__toastOff()")

def seg_library(r, page):     # 9.6 s: the list; a word in the search box; an answer with its labels and citation
    r.seg("library"); go(r, "library", {"status": "official"}, wait=900, settle=20)
    r.hold(1.3, settle=0)
    IN = "document.querySelector('input[aria-label=\"Search questions\"]')"
    click(r, page, IN, 0.7, wait=150, settle=4)
    r.js(IN + ".focus()")
    type_text(r, page, FIND, 3); r.real(500); r.settle(10); r.js("__cur.hide()"); r.hold(0.9, settle=0)
    print("  library: first card", r.ev("(document.querySelector('article.qcard') || {dataset: {}}).getAttribute ? document.querySelector('article.qcard').getAttribute('data-id') : null"), flush=True)
    SHOW = "[...document.querySelectorAll('article.qcard .q-actions button')].find(b => /Show answer/.test(b.textContent))"
    y = r.top("document.querySelector('article.qcard')", 200, 140 if not TALL else 100)
    if y > 30: r.scroll_to(r.scroll_y(), y, 0.6)
    click(r, page, SHOW, 0.7, wait=450, settle=10)
    r.js("__cur.hide()"); r.hold(1.4, settle=0)
    y2 = (r.top("document.querySelector('article.qcard .q-answer, article.qcard .q-keypoints')", y + 200, 260) if not TALL else
          r.top("document.querySelector('article.qcard .q-cite')", y + 300, 400))    # tall: end on the answer's last lines and its citations
    if y2 > r.scroll_y() + 30: r.scroll_to(r.scroll_y(), y2, 1.4)
    r.fill(9.6)

def seg_process(r, page):     # 7.2 s: the steps; the packet checklist, two items ticked
    r.seg("process"); go(r, "process", wait=900, settle=20)
    r.hold(1.0, settle=0)
    r.scroll_to(0, 520 if not TALL else 420, 1.5)
    r.js("window.scrollTo(0, 0)")
    click(r, page, "document.getElementById('p-tab-packet')", 0.6, wait=500, settle=10)
    r.js("__cur.hide()")
    y = r.top("document.querySelector('.v-process input[type=checkbox]')", 300, 260 if not TALL else 200)
    if y > 30: r.scroll_to(0, y, 0.6)
    r.hold(0.4, settle=0)
    for i in range(2):
        BOX = f"[...document.querySelectorAll('.v-process input[type=checkbox]')].filter(b => !b.checked && b.offsetParent !== null)[0]"
        click(r, page, BOX, 0.45, wait=200, settle=4)
    r.js("__cur.hide()"); r.fill(7.2)

def seg_regs(r, page):        # 7.2 s: "Where did it go?" answering an old citation (the dollar thresholds left the film in v1.1)
    r.seg("regs"); go(r, "regulations", {"tab": "crosswalk"}, wait=900, settle=20)
    r.hold(0.7 if TALL else 0.4, settle=0)
    IN = "document.querySelector('input[aria-label=\"Citation to map\"]')"
    if not TALL: r.scroll_to(0, r.top(IN, 330, 230), 0.5)                    # wide: the box to type in and its answer stay above the caption
    click(r, page, IN, 0.7, wait=150, settle=4)
    r.js(IN + ".focus(); " + IN + ".value = ''")
    type_text(r, page, CITE, 3); r.hold(0.25, settle=0)
    click(r, page, BTN("^Map it"), 0.5, wait=450, settle=10)
    r.js("__cur.hide()")
    y = r.top("document.querySelector('.rg-result-card')", 0, 340 if not TALL else 130)
    if y > r.scroll_y() + 30: r.scroll_to(r.scroll_y(), y, 0.6)
    r.fill(7.2)

BARH = 38 if TALL else 40                                  # the address bar drawn over the opened source
EDGE_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0"
PHONE_UA = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36"

def source_shot(ctx, href):
    """The page a citation opens, as a reader's browser shows it: its own window (no film clock), the same size and
    density as the app, scrolled by the browser to the section the link names, then clear of the site's fixed header."""
    kw = dict(viewport={"width": W, "height": H - BARH}, device_scale_factor=DPR, user_agent=PHONE_UA if TALL else EDGE_UA)
    if TALL: kw.update(is_mobile=True, has_touch=True)
    c2 = ctx.browser.new_context(**kw); pg = c2.new_page()
    try:
        pg.goto(href, wait_until="load", timeout=120000); pg.wait_for_timeout(3000)
        print("  source:", pg.evaluate("""(() => {
          const id = decodeURIComponent(location.hash.slice(1).split(':~:')[0]), e = id && document.getElementById(id);
          if (!e) return 'no element #' + id + ' on ' + location.href;
          e.scrollIntoView({behavior: 'instant'}); let cover = 0;
          for (let x of [8, innerWidth / 2, innerWidth - 8]) { let n = document.elementFromPoint(x, 2);
            while (n && n !== document.body) { const p = getComputedStyle(n).position; if (p === 'fixed' || p === 'sticky') { cover = Math.max(cover, n.getBoundingClientRect().bottom); break; } n = n.parentElement; } }
          window.scrollTo({top: window.scrollY + e.getBoundingClientRect().top - (cover + 14), behavior: 'instant'});
          return document.title + ' | #' + id + ' at ' + Math.round(e.getBoundingClientRect().top) + ' px (header ' + Math.round(cover) + ' px)';
        })()"""), flush=True)
        pg.wait_for_timeout(800)
        print("  source: settled at", pg.evaluate("(() => { const id = decodeURIComponent(location.hash.slice(1).split(':~:')[0]), e = id && document.getElementById(id); return e ? Math.round(e.getBoundingClientRect().top) + ' px' : '?'; })()"), flush=True)
        return base64.b64encode(pg.screenshot(type="jpeg", quality=92)).decode()
    finally:
        c2.close()

def seg_source(r, page, ctx):  # 4.8 s: the new number in the answer is a link; it opens the RFO FAR at that very section on acquisition.gov
    LINK = "document.querySelector('.rg-result-card a.rg-new')"
    if not r.ev("!!" + LINK):                                               # filmed on its own: the answer "regs" ends on
        go(r, "regulations", {"tab": "crosswalk"}, wait=900, settle=20)
        r.js("const i = document.querySelector('input[aria-label=\"Citation to map\"]'); i.value = '" + CITE + "'; document.querySelector('form.rg-paste-form').requestSubmit()")
        r.real(450); r.settle(10)
        y = r.top("document.querySelector('.rg-result-card')", 0, 340 if not TALL else 130); r.js(f"window.scrollTo(0, {y})"); r.settle(4)
    href = r.ev(LINK + ".href"); print("  source link:", r.ev(LINK + ".textContent"), "->", href, flush=True)
    img = source_shot(ctx, href)                                            # before the shot starts: its real time is not filmed
    m = __import__("re").match(r"https?://(?:www\.)?([^/]+)(/.*)?$", href); host, path = m.group(1), m.group(2) or ""
    if TALL and len(path) > 34: path = "/…" + path[path.rfind("/", 0, path.find("#") if "#" in path else len(path)):]
    r.seg("source")
    r.hold(0.3, settle=0)
    c = r.ev("(() => { const b = " + LINK + ".getBoundingClientRect(); return [b.left + b.width * 0.7, b.top + b.height * 0.6]; })()")   # on the number's last digits
    point(r, c[0], c[1], 0.6)
    press(r, ""); r.js("__cur.hide()")
    r.js("const d = document.createElement('div'); d.id = '__src';"
         " Object.assign(d.style, {position:'fixed', inset:'0', zIndex:'2147482500', background:'#fff', opacity:'0', display:'flex', flexDirection:'column', overflow:'hidden'});"
         f" d.innerHTML = '<div class=b><div class=p><svg width=12 height=12 viewBox=\"0 0 24 24\" fill=none stroke=\"#3c4043\" stroke-width=2.4><rect x=5 y=11 width=14 height=10 rx=2 /><path d=\"M8 11V7a4 4 0 0 1 8 0v4\"/></svg><span class=h></span><span class=r></span></div></div><img>';"
         f" const b = d.firstChild; Object.assign(b.style, {{height:'{BARH}px', flex:'none', background:'#dee1e6', display:'flex', alignItems:'center', padding:'0 {8 if TALL else 14}px', borderBottom:'1px solid #c7cbd1'}});"
         f" const p = b.firstChild; Object.assign(p.style, {{flex:'1', minWidth:'0', height:'{BARH - 12}px', borderRadius:'999px', background:'#fff', display:'flex', alignItems:'center', gap:'7px', padding:'0 12px',"
         f"   fontFamily:'\"Segoe UI\", system-ui, sans-serif', fontSize:'{12 if TALL else 14}px', whiteSpace:'nowrap', overflow:'hidden'}});"
         f" p.querySelector('.h').textContent = {json.dumps(host)}; p.querySelector('.h').style.color = '#202124';"
         f" const rr = p.querySelector('.r'); rr.textContent = {json.dumps(path)}; Object.assign(rr.style, {{color:'#5f6368', overflow:'hidden', textOverflow:'ellipsis'}});"
         f" const im = d.lastChild; im.src = 'data:image/jpeg;base64,{img}'; Object.assign(im.style, {{display:'block', width:'100%', height:'calc(100% - {BARH}px)', transformOrigin:'50% 12%'}});"
         " document.body.appendChild(d)")
    r.real(300)
    r.anim(0.4, lambda p: f"const d = document.getElementById('__src'); d.style.opacity = {ease(p):.4f}; d.style.transform = 'translateY({(1 - ease(p)) * 22:.2f}px)'")
    rest = max(0.5, 4.8 - r.dur() - 0.3)                                  # fill() below always holds at least 0.3 s
    r.anim(rest, lambda p: f"document.querySelector('#__src img').style.transform = 'scale({1 + 0.035 * ease(p):.5f})'")
    r.fill(4.8)
    r.js("const d = document.getElementById('__src'); if (d) d.remove()")

def seg_cards(r, page):       # 4.8 s: start, the question side, the flip, a grade
    r.seg("cards"); r.js(f"__seed({SEED['cards']})"); go(r, "flashcards", wait=800, settle=14)
    r.hold(0.4, settle=0)
    click(r, page, "document.querySelector('button.fc-launch-btn')", 0.6, wait=600, settle=10, seed=SEED["cards"])
    yc = r.top("document.querySelector('.fc-card')", 0, 72) if TALL else 0      # tall: the card right under the top bar, clear of the buttons
    r.js("__cur.hide(); window.scrollTo(0, 0)")
    if yc > 10: r.scroll_to(0, yc, 0.35)
    r.hold(0.8, settle=0)
    print("  cards:", r.ev("(document.querySelector('.fc-card') || {innerText: ''}).innerText.replace(/\s+/g, ' ').slice(0, 110)"), flush=True)
    click(r, page, BTN("^Show answer") if TALL else "document.querySelector('.fc-card')", 0.45, wait=400, settle=8)
    r.js("__cur.hide()"); r.hold(0.9, settle=0)
    click(r, page, "document.querySelector('button.fc-grade.good')", 0.45, wait=400, settle=8)
    r.js("__cur.hide()"); r.fill(4.8)

def seg_quiz(r, page):        # 7.2 s: start, a question, the right choice, a reason for every choice
    r.seg("quiz"); r.js(f"__seed({SEED['quiz']})"); go(r, "quiz", wait=800, settle=14)
    r.hold(0.5, settle=0)
    click(r, page, "document.querySelector('button.qz-go')", 0.6, wait=700, settle=12, seed=SEED["quiz"])
    r.js("__cur.hide(); window.scrollTo(0, 0)"); r.hold(1.3, settle=0)
    k = r.ev("(() => { const texts = [...document.querySelectorAll('button.qz-opt')].map(b => b.innerText.replace(/\\s+/g, ' ').trim());"
             " const it = (CORB.DATA.mcq || []).find(m => m.options && m.options.length === texts.length && m.options.every(o => texts.some(t => t.indexOf(String(o.text).replace(/\\s+/g, ' ').trim().slice(0, 36)) >= 0)));"
             " if (!it) return 0; const c = it.options.find(o => o.correct) || it.options[0]; return Math.max(0, texts.findIndex(t => t.indexOf(String(c.text).replace(/\\s+/g, ' ').trim().slice(0, 36)) >= 0)); })()")
    print("  quiz: correct option index", k, "|", r.ev("(document.querySelector('.qz-run') || {innerText: ''}).innerText.replace(/\s+/g, ' ').slice(0, 130)"), flush=True)
    click(r, page, f"document.querySelectorAll('button.qz-opt')[{k}]", 0.7, wait=500, settle=10)
    r.js("__cur.hide()"); r.hold(0.8, settle=0)
    if TALL:                                                                # why it is right, then a tap for why the others are wrong
        y = r.top("document.querySelector('.qz-fb-row.good')", 400, 150)
        r.scroll_to(r.scroll_y(), y, 0.8); r.hold(0.5, settle=0)
        click(r, page, "document.querySelector('.qz-others > summary')", 0.4, wait=300, settle=6)
        r.js("__cur.hide()")
        y2 = r.top("document.querySelector('.qz-others')", y + 100, 200)
        if y2 > r.scroll_y() + 30: r.scroll_to(r.scroll_y(), y2, 0.6)
    else:                                                                   # every reason, down to the last choice
        sh = r.ev("Math.max(0, document.documentElement.scrollHeight - window.innerHeight)")
        y = r.ev("(() => { const b = document.querySelector('.qz-fb').getBoundingClientRect(); return Math.round(b.bottom + window.scrollY - window.innerHeight + 16); })()")
        if min(sh, y) > 60: r.scroll_to(0, min(sh, y), 1.3)
    r.fill(7.2)

def seg_mock(r, page):        # 7.2 s: the board starts, the clock runs, the model answer, a score on the rubric
    r.seg("mock"); r.js(f"__seed({SEED['mock']})"); go(r, "mockboard", wait=900, settle=14)
    r.hold(0.5, settle=0)
    y = r.top("document.querySelector('button.mb-go')", 0, 400 if not TALL else 300)
    if y > 30: r.js(f"window.scrollTo(0, {y})"); r.settle(4)
    click(r, page, "document.querySelector('button.mb-go')", 0.6, wait=800, settle=12, seed=SEED["mock"])
    r.js("__cur.hide(); window.scrollTo(0, 0)")
    print("  mock:", r.ev("(document.querySelector('.mb-stage') || {innerText: ''}).innerText.replace(/\s+/g, ' ').slice(0, 170)"), flush=True)
    r.anim(1.9 if TALL else 1.3)                                           # the question in large type, the clock running
    click(r, page, "document.querySelector('[data-fk=reveal]')", 0.6, wait=500, settle=10)
    r.js("__cur.hide()")
    y = r.top("document.querySelector('.mb-model-head')", 300, 200 if not TALL else 120)
    if y > r.scroll_y() + 30: r.scroll_to(r.scroll_y(), y, 0.7)
    r.hold(0.6, settle=0)
    RATE = "(() => { const rows = document.querySelectorAll('.mb-rate'); const b = rows[0] && rows[0].querySelectorAll('button'); return b && b[3]; })()"
    yr = r.top(RATE, r.scroll_y(), 360 if not TALL else 260)
    if yr > r.scroll_y() + 30: r.scroll_to(r.scroll_y(), yr, 0.6)
    click(r, page, RATE, 0.5, wait=250, settle=6)
    r.js("__cur.hide()"); r.fill(7.2)

def peek(r): return r.ev("(() => { const run = window.ARCADE && ARCADE._debug.run(); return run && run.inst && run.inst.peek ? run.inst.peek() : null; })()")

def drive(r, page, limit):
    """One gate of Threshold Run: Go, steer to the lane of the class that can sign, watch the gate open."""
    r.js("const g = document.querySelector('.gate-go'); if (g && g.offsetParent !== null) g.click()")
    r.anim(0.5)
    pk = peek(r)
    if not pk or not pk.get("gate"): r.anim(0.4); return
    want, lane = pk["gate"]["lane"], pk["lane"]
    print(f"  threshold run: lane {lane} -> {want}", flush=True)
    for _ in range(abs(want - lane)):
        page.keyboard.press("ArrowRight" if want > lane else "ArrowLeft"); r.anim(6 / FPS)
    t = 0.0
    while t < limit:
        r.anim(0.2); t += 0.2
        pk = peek(r)
        if not pk or not pk.get("gate") or pk["gate"]["resolved"]: break
    r.anim(0.8)                                                            # the gate opens: the right lane

def seg_arcade(r, page):      # 9.6 s: the lobby's cabinets, then Threshold Run: the action, the four lanes, the right gate
    r.seg("arcade"); r.sub = 2; r.js(f"__seed({SEED['arcade']})"); go(r, "arcade", wait=1500, settle=30)
    CAB = "[...document.querySelectorAll('.ar-cab')].find(c => /Threshold Run/.test(c.textContent))"
    r.anim(0.5)
    y = r.top("document.querySelector('.ar-cabinets')", 500, 120 if not TALL else 70)
    if y > 30: r.scroll_to(0, y, 0.8)
    c = center(page, CAB, (W * 0.3, H * 0.6)); point(r, c[0], c[1], 0.7); r.anim(0.25)
    press(r, "", 6)                                                        # press and ripple, still in the lobby
    r.js("__cur.hide(); const c = " + CAB + "; if (c) c.click()")          # the game starts off camera
    r.real(1500); r.settle(4); r.js("if (window.ARCADE && ARCADE._debug) ARCADE._debug.start(); window.scrollTo(0, 0)"); r.settle(20); r.real(300)
    if TALL: r.after = "__note()"; r.js("window.scrollTo(0, 0)"); r.settle(2)   # the action and the four classes, large, under the game
    r.anim(0.7)                                                            # the first action slides in
    while r.dur() < 9.6 - 2.2:
        drive(r, page, 3.4)
    print("  threshold run:", peek(r), flush=True)
    left = 9.6 - r.dur()
    if left > 0.05: r.anim(left)
    r.sub = 1; r.after = ""; r.js("__noteOff()")

def seg_buddy(r, page):       # 7.2 s: the bubble, the question typed, the answer from the app
    r.seg("buddy"); r.js("if (window.ARCADE && ARCADE.unmount) ARCADE.unmount()"); go(r, "primers", wait=900, settle=16)
    if not TALL:                                                           # the panel a little larger, so its words read at 1080p
        r.js("if (!document.getElementById('__bz')) { const st = document.createElement('style'); st.id = '__bz'; st.textContent = '.buddy{zoom:1.08;height:640px!important;right:14px!important;bottom:14px!important}'; document.head.appendChild(st); }")
    click(r, page, "document.querySelector('.buddy-fab')", 0.8, wait=400, settle=6)
    r.js("__cur.hide()"); r.hold(0.7, settle=4)
    r.js("document.querySelector('.buddy input.input').focus()")
    type_text(r, page, ASK, 2)
    r.hold(0.3, settle=0); page.keyboard.press("Enter"); r.real(500); r.settle(6); r.anim(0.3)
    r.fill(7.2)

def seg_signin(r, page):      # 4.8 s: Sign in at the top of the page, and what an account is for
    r.seg("signin"); go(r, "dashboard", wait=800, settle=14)
    if not TALL:
        r.js("if (!document.getElementById('__mz')) { const st = document.createElement('style'); st.id = '__mz'; st.textContent = '.modal{zoom:1.3!important}'; document.head.appendChild(st); }")
    r.hold(0.4, settle=0)
    click(r, page, "document.querySelector('.topbar .acct-btn')", 0.7, wait=450, settle=8)
    r.js("__cur.hide(); const a = document.activeElement; if (a && a.blur) a.blur()")
    r.fill(4.8)
    r.js("CORB.ui.closeModal(); const z = document.getElementById('__mz'); if (z) z.remove()")

# ---------------- composites on an auxiliary page: the "every screen" shot and the three title cards ----------------
AUX = None
def aux_page(r, ctx):
    global AUX
    if AUX is None:
        AUX = ctx.browser.new_context(viewport={"width": AW, "height": AH}, device_scale_factor=(1 if TALL else DPR), service_workers="block").new_page()
        AUX.set_content("<!doctype html><html><body style='margin:0;background:#060b16'></body></html>"); AUX.wait_for_timeout(200)
    return AUX

def phone_shots(br):
    """Phone-sized screens of the web edition (Android Chrome user agent) for the composite."""
    out = os.path.join(ROOT, "phone_src"); os.makedirs(out, exist_ok=True)
    ctx = br.new_context(viewport={"width": 412, "height": 862}, device_scale_factor=2, is_mobile=True, has_touch=True, service_workers="block",
                         user_agent="Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36")
    ctx.add_init_script(INIT); pg = ctx.new_page()
    def settle(n=60): pg.evaluate(f"for(let i=0;i<{n};i++) __vt.step(33.3)")
    pg.goto(URL + "#/dashboard", wait_until="load", timeout=60000); pg.wait_for_timeout(1500)
    pg.evaluate("(() => {" + SETUP + "})()"); pg.evaluate("CORB.set('profile.targetClass', 'II'); CORB.go('dashboard'); window.scrollTo(0, 0)"); pg.wait_for_timeout(700); settle()
    pg.screenshot(path=os.path.join(out, "s0.png"))
    pg.evaluate("CORB.go('flashcards'); window.scrollTo(0, 0)"); pg.wait_for_timeout(800); settle()
    pg.evaluate(f"__seed({SEED['cards']}); const b = document.querySelector('button.fc-launch-btn'); if (b) b.click()"); pg.wait_for_timeout(700); settle(); pg.evaluate("window.scrollTo(0, 0)")
    pg.screenshot(path=os.path.join(out, "s1.png"))
    pg.evaluate("CORB.go('arcade'); window.scrollTo(0, 0)"); pg.wait_for_timeout(1500); settle(80)
    pg.evaluate("const g = document.querySelector('.ar-cabinets'); if (g) window.scrollTo(0, g.getBoundingClientRect().top + window.scrollY - 60)")
    pg.wait_for_timeout(400); settle(20)
    pg.screenshot(path=os.path.join(out, "s2.png"))
    ctx.close(); print("  phone shots ok", flush=True)

PHONE_CSS = """
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:%(w)dpx;height:%(h)dpx;overflow:hidden;background:#060b16}
.card{position:absolute;inset:0;background:radial-gradient(ellipse at 50%% 38%%,#21498a 0%%,#102548 46%%,#060b16 100%%)}
.card:after{content:"";position:absolute;inset:0;box-shadow:inset 0 0 320px 90px rgba(0,0,0,.72);pointer-events:none}
.grid{position:absolute;inset:0;opacity:.07;background-image:linear-gradient(#e2b657 1px,transparent 1px),linear-gradient(90deg,#e2b657 1px,transparent 1px);background-size:96px 96px}
.left{position:absolute;font-family:"Manrope","Segoe UI",sans-serif;font-weight:800;color:#f4f6fa}
.line{opacity:0;transform:translateY(24px)}
.line.gold{color:#e2b657}
.eyebrow{font-family:"JetBrains Mono","Consolas",monospace;letter-spacing:.4em;color:#e2b657;text-transform:uppercase;font-weight:400}
.phone{position:absolute;border-radius:60px;background:#0a0f1a;box-shadow:0 50px 120px -30px rgba(0,0,0,.9),0 0 0 2px #2c3a55,0 0 0 10px #131b2b;padding:16px}
.screen{position:relative;width:100%%;height:100%%;border-radius:46px;overflow:hidden;background:#f6f4ee}
.screen img{position:absolute;left:0;top:0;width:100%%;height:100%%;object-fit:cover;object-position:50%% 0;opacity:0}
.notch{position:absolute;left:50%%;top:26px;width:22px;height:22px;margin-left:-11px;border-radius:50%%;background:#000;z-index:3;box-shadow:0 0 0 3px rgba(0,0,0,.35)}
"""
PHONE_WIDE = """
.left{left:150px;top:150px;width:1000px}
.eyebrow{font-size:24px;margin-bottom:40px}
.line{font-size:84px;line-height:1.1;margin-bottom:22px}
.line.gold{margin-top:28px;font-size:52px;line-height:1.15}
.phone{left:1220px;top:108px;width:430px;height:865px}
"""
PHONE_TALL = """
.left{left:80px;top:120px;width:920px}
.eyebrow{font-size:26px;margin-bottom:34px}
.line{font-size:88px;line-height:1.08;margin-bottom:14px}
.line.gold{margin-top:22px;font-size:50px;line-height:1.15}
.phone{left:290px;top:760px;width:500px;height:1011px}
"""
PHONE_BODY = """
<div class="card"><div class="grid"></div>
<div class="left"><div class="eyebrow">One app, every screen</div>
<div class="line" id="l0">On your phone.</div><div class="line" id="l1">On your laptop.</div><div class="line" id="l2">On your tablet.</div>
<div class="line gold" id="l3">New versions arrive by themselves.</div>
<div class="line gold" id="l4" style="margin-top:12px">Free. No app store.</div></div>
<div class="phone" id="ph"><div class="notch"></div><div class="screen"><img id="s0" src="{S0}"><img id="s1" src="{S1}"><img id="s2" src="{S2}"></div></div>
</div>
<script>
window.__anim = p => {
  const fade = (el, t0, len) => { const q = Math.min(1, Math.max(0, (p - t0) / len)); el.style.opacity = q; el.style.transform = 'translateY(' + (24 * (1 - q)) + 'px)'; };
  fade(l0, 0.03, 0.08); fade(l1, 0.19, 0.08); fade(l2, 0.35, 0.08); fade(l3, 0.53, 0.08); fade(l4, 0.78, 0.08);
  const imgs = [s0, s1, s2]; const seg = 1 / 3;
  imgs.forEach((im, i) => { const a0 = i * seg, a1 = a0 + seg; let o = 0;
    if (i === 0) o = p < a1 - 0.06 ? 1 : Math.max(0, 1 - (p - (a1 - 0.06)) / 0.06);
    else { o = Math.min(1, Math.max(0, (p - (a0 - 0.06)) / 0.06)); if (i < 2 && p > a1 - 0.06) o = Math.max(0, 1 - (p - (a1 - 0.06)) / 0.06); }
    im.style.opacity = o; });
  ph.style.transform = 'translateY(' + (Math.sin(p * 6.283) * 8) + 'px) rotate(' + (-2 + 1.5 * p) + 'deg)';
};
</script>
"""
def img64(path): return "data:image/png;base64," + base64.b64encode(open(path, "rb").read()).decode()

def seg_phone(r, page, ctx):   # 9.6 s composite: five lines and a phone cycling through three screens
    r.seg("phone"); ax = aux_page(r, ctx); keep = r.page; r.page = ax
    ph = os.path.join(ROOT, "phone_src")
    css = PHONE_CSS % {"w": AW, "h": AH} + (PHONE_TALL if TALL else PHONE_WIDE)
    body = PHONE_BODY.replace("{S0}", img64(os.path.join(ph, "s0.png"))).replace("{S1}", img64(os.path.join(ph, "s1.png"))).replace("{S2}", img64(os.path.join(ph, "s2.png")))
    ax.set_content("<!doctype html><html><head><meta charset='utf-8'><style>" + FONTS + css + "</style></head><body>" + body + "</body></html>")
    ax.wait_for_timeout(500); ax.evaluate("document.fonts.ready.then(() => 1)"); ax.wait_for_timeout(200)
    n = round(9.6 * FPS)
    for i in range(n):
        ax.evaluate(f"__anim({(i + 1) / n:.4f})"); r.shot(1 / FPS)
    r.page = keep

def card_push(r, ctx, png_name, seconds, z0=1.0, z1=1.06):
    ax = aux_page(r, ctx); keep = r.page; r.page = ax
    b64 = base64.b64encode(open(os.path.join(CARDS, png_name + ".png"), "rb").read()).decode()
    ax.set_content(f"<!doctype html><html><head><meta charset='utf-8'><style>html,body{{margin:0;width:{AW}px;height:{AH}px;overflow:hidden;background:#060b16}}</style></head><body>"
                   "<img id='__card' src='data:image/png;base64," + b64 + "' style='position:fixed;left:0;top:0;width:100vw;height:100vh;transform-origin:50% 50%;will-change:transform'></body></html>")
    ax.wait_for_timeout(400)
    n = max(1, round(seconds * FPS))
    for i in range(n):
        ax.evaluate(f"document.getElementById('__card').style.transform = 'scale({z0 + (z1 - z0) * (i + 1) / n:.5f})'"); r.shot(1 / FPS)
    r.page = keep

def seg_c_open(r, page, ctx):  r.seg("c_open");  card_push(r, ctx, "card_open", 4.8, 1.0, 1.03)
def seg_c_title(r, page, ctx): r.seg("c_title"); card_push(r, ctx, "card_title", 4.8, 1.0, 1.06)
def seg_c_end(r, page, ctx):   r.seg("c_end");   card_push(r, ctx, "card_end", 11.2, 1.0, 1.07)

SEGS = {n: globals()["seg_" + n] for n in ORDER}
AUX_SEGS = {"phone", "c_open", "c_title", "c_end", "source"}   # these are handed the browser context too
PRE = {"setup": pre_setup}

def list_seeds(br, kw, n=40):
    """python capture.py <any dir> 1 wide seeds: the flashcard, quiz question and board question each seed brings up
    (with their lengths), to choose short ones: a phone screen holds little."""
    for s in range(1, n + 1):
        ctx = br.new_context(**kw); ctx.add_init_script(INIT); pg = ctx.new_page()
        pg.goto(URL + "#/dashboard", wait_until="load", timeout=60000); pg.wait_for_timeout(900)
        pg.evaluate("CORB.set('profile.targetClass', 'II')")
        def start(view, button):
            pg.evaluate(f"__seed({s}); CORB.go('{view}')"); pg.wait_for_timeout(450); pg.evaluate("for (let i = 0; i < 20; i++) __vt.step(33.3)")
            pg.evaluate(f"__seed({s}); document.querySelector('{button}').click()"); pg.wait_for_timeout(450); pg.evaluate("for (let i = 0; i < 20; i++) __vt.step(33.3)")
        start("flashcards", "button.fc-launch-btn")
        card = pg.evaluate("(() => { const e = document.querySelector('.fc-id'), q = e && CORB.data.byId(e.textContent.trim()); return q ? [q.id, q.answer_status, q.question.length, String(q.answer).length, q.question.slice(0, 60)] : null; })()")
        start("quiz", "button.qz-go")
        quiz = pg.evaluate("(() => { const t = [...document.querySelectorAll('.qz-otext')].map(e => e.textContent), stem = (document.querySelector('.qz-stem') || {}).textContent || '';"
                           " const it = (CORB.DATA.mcq || []).find(m => m.options.length === t.length && m.options.every(o => t.indexOf(o.text) >= 0)); const c = it && it.options.find(o => o.correct);"
                           " return [stem.length + t.join('').length, it ? t.indexOf(c.text) : -1, it ? it.options.reduce((a, o) => a + (o.why || '').length, 0) : 0, stem.slice(0, 60)]; })()")
        start("mockboard", "button.mb-go")
        board = pg.evaluate("(() => { const q = document.querySelector('.mb-q'), id = document.querySelector('.mb-qid'), x = id && CORB.data.byId(id.textContent.trim()); return [id && id.textContent, q ? q.textContent.length : 0, x ? String(x.answer).length : 0, q ? q.textContent.slice(0, 60) : '']; })()")
        print(f"seed {s:2d} | card {card} | quiz {quiz} | board {board}", flush=True)
        ctx.close()

def main():
    todo = RESUME.split(",") if ONLY else [] if RESUME == "seeds" else ORDER[ORDER.index(RESUME):] if RESUME else ORDER
    if not RESUME:
        if os.path.exists(ROOT): shutil.rmtree(ROOT)
    os.makedirs(ROOT, exist_ok=True)
    srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--directory", DOCS, "--bind", "127.0.0.1"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1.0)
    try:
        with sync_playwright() as p:
            br = p.chromium.launch(channel="msedge", headless=True, args=["--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
            if "phone" in todo: phone_shots(br)
            kw = dict(viewport={"width": W, "height": H}, device_scale_factor=DPR, service_workers="block")
            if TALL: kw.update(is_mobile=True, has_touch=True, user_agent="Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36")
            if RESUME == "seeds": list_seeds(br, kw); br.close(); return
            ctx = br.new_context(**kw)
            ctx.add_init_script(INIT)
            page = ctx.new_page(); errs = []; page.on("pageerror", lambda e: errs.append(str(e)[:200]))
            page.set_default_timeout(30000)
            page.goto(URL + "#/dashboard", wait_until="load", timeout=120000); page.wait_for_timeout(2000)
            r = Rec(page); r.js(SETUP); r.settle(60)
            print("app:", r.ev("CORB.VERSION + ' build ' + CORB.DATA.meta.build_id + ' | install page: ' + !!document.querySelector('.inst-page') + ' | modal: ' + !!document.querySelector('.modal-scrim')"), flush=True)
            if RESUME:
                mp = os.path.join(ROOT, "manifest.json")
                if os.path.exists(mp): r.segs = [s for s in json.load(open(mp))["segments"] if s["name"] not in todo]
            t = time.time(); page.screenshot(type="jpeg", quality=Q); print(f"screenshot cost {time.time()-t:.2f}s at DPR {DPR}; capturing {todo}", flush=True)
            for name in todo:
                if name not in ("home", "setup") and name not in AUX_SEGS:   # the class and organization picked in "setup", also when only later shots are filmed
                    r.js("if (CORB.get('profile.targetClass') !== 'II' || CORB.get('profile.unit') !== '%s') { CORB.set('profile.targetClass', 'II'); CORB.set('profile.unit', '%s'); CORB.refresh(); }" % (UNIT, UNIT))
                if name in PRE: PRE[name](r, page)
                if name in AUX_SEGS: SEGS[name](r, page, ctx)
                else: SEGS[name](r, page)
                r.save()
            print("frames:", r.n, "| segments:", ", ".join(f"{s['name']}={sum(d for _, d in s['frames']):.1f}s" for s in r.segs))
            print("pageerrors:", errs[:5]); br.close()
    finally:
        srv.terminate()

if __name__ == "__main__":
    main()
