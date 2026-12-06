"""The copies of the intro video that the app plays (src/js/core/13-intro.js, meta.intro), written into src/web/root/.
tools/build.py copies them next to the page on the website; the single-file editions never have them. The same method as
the B2B Exam Prep teaser (<repo>/teaser/build/webcopy.py and webcopy_tall.py).
Usage, from teaser/build after assemble.py:  python webcopy.py [wide|tall|captions|all]
  intro.mp4              1280 x 720 H.264 High, AAC, about 14 MB, BT.709 limited range, moov first (starts while it streams)
  intro-poster.jpg       the title card at 16.5 s
  intro-tall.mp4         720 x 1280, about 12 MB: the cut a phone held upright plays
  intro-tall-poster.jpg  its title card
  intro.vtt              the narration as captions, for both cuts (the same lines at the same times), timed from
                         narration/timing.json and assemble.py's VO starts, in the app's own spelling (FAR, 51C, numerals)
"""
import json, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__)); TEASER = os.path.dirname(HERE); APP = os.path.dirname(TEASER)
OUT = os.path.join(APP, "src", "web", "root"); os.makedirs(OUT, exist_ok=True)
CUTS = {"wide": ("Board_Ready_Intro_1080p.mp4", "intro", 1280, 720, 14.0), "tall": ("Board_Ready_Intro_Phone_1080x1920.mp4", "intro-tall", 720, 1280, 12.0)}
ABR = 96

# The captions: for each narration line, the words it must be saying (checked against timing.json, so a reworded line
# cannot keep an old caption) and the written pieces, in the same order as the spoken ones.
WRITTEN = {
    "L01": ("Your warrant board is coming, and there is a lot to study.", ["Your warrant board is coming,", "and there is a lot to study."]),
    "L02": ("Working through a spreadsheet is no way to get ready. There is a better way.",
            ["Working through a spreadsheet is no way to get ready.", "There is a better way."]),
    "L03": ("This is Board Ready. Prepare the packet. Master the board.", ["This is Board Ready.", "Prepare the packet. Master the board."]),
    "L04": ("Pick your warrant class once, and your practice follows it.", ["Pick your warrant class once,", "and your practice follows it."]),
    "L04b": ("Pick your organization, and the questions are tailored to your unit and location.",
             ["Pick your organization,", "and the questions are tailored to your unit and location."]),
    "L05": ("More than three hundred practice questions. Every answer has a label that says how far to trust it: official, or draft.",
            ["More than 300 practice questions.", "Every answer has a label that says how far to trust it:", "official, or draft."]),
    "L06": ("The warrant process, step by step, with the packet checklist.", ["The warrant process, step by step,", "with the packet checklist."]),
    "L07": ("The far overhaul moved the numbers. Look up the old citation, and get the new one.",
            ["The FAR overhaul moved the numbers.", "Look up the old citation, and get the new one."]),
    "L07b": ("Follow a citation, and it opens right at that section of the regulation.",
             ["Follow a citation,", "and it opens right at that section of the regulation."]),
    "L08": ("Flashcards that bring back what you miss.", ["Flashcards that bring back what you miss."]),
    "L09": ("A quiz that explains every choice, right or wrong.", ["A quiz that explains every choice, right or wrong."]),
    "L10": ("Then say it out loud: a timed mock board, scored on a practice rubric.",
            ["Then say it out loud:", "a timed mock board, scored on a practice rubric."]),
    "L11": ("Then the Arcade: eight games on the same content. In Threshold Run, you race into the lane of the class that can sign.",
            ["Then the Arcade: eight games on the same content.", "In Threshold Run, you race into the lane of the class that can sign."]),
    "L12a": ("Ask Mentor.", ["Ask Mentor."]),
    "L12b": ("What goes in the warrant packet?", ["“What goes in the warrant packet?”"]),
    "L12c": ("Answered from the app, on your device.", ["Answered from the app, on your device."]),
    "L13": ("Sign in, and your progress follows you.", ["Sign in, and your progress follows you."]),
    "L14": ("On your phone, your laptop, or your tablet. New versions arrive by themselves. No app store. Free.",
            ["On your phone, your laptop, or your tablet.", "New versions arrive by themselves.", "No app store. Free."]),
    "L15": ("Built by a fifty-one Charlie, for warrant board candidates. Board Ready. Sign with authority.",
            ["Built by a 51C, for warrant board candidates.", "Board Ready. Sign with authority."]),
}

def split_words(text): return [w for w in re.split(r"\s+", text.strip()) if w]

def vo_starts():
    src = open(os.path.join(HERE, "assemble.py"), encoding="utf-8").read()
    return json.loads(re.search(r"^VO = (\{.*?\})", src, re.S | re.M).group(1))

def stamp(t): return f"{int(t // 3600):02d}:{int(t % 3600 // 60):02d}:{t % 60:06.3f}"

def captions():
    timing = json.load(open(os.path.join(TEASER, "narration", "timing.json"), encoding="utf-8")); vo = vo_starts(); cues = []
    if set(WRITTEN) != set(vo): raise SystemExit("captions and VO do not name the same lines: " + ", ".join(sorted(set(WRITTEN) ^ set(vo))))
    for lid, (said, pieces) in WRITTEN.items():
        t = timing[lid]; words = t["words"]; base = vo[lid]
        if t["text"] != said: raise SystemExit(f"{lid} now says {t['text']!r}: write its captions again in webcopy.py")
        spoken = split_words(said); marks = [i + 1 for i, w in enumerate(spoken) if re.search(r"[.?!:,]$", w)]
        n = [len(split_words(p)) for p in pieces]; total = sum(n); cuts = []; acc = 0
        for k in n[:-1]:                                   # each piece ends at the spoken mark nearest its share of the words
            acc += k; want = acc / total * len(spoken)
            cuts.append(min([m for m in marks if not cuts or m > cuts[-1]], key=lambda m: abs(m - want)))
        bounds = [0] + cuts + [len(spoken)]; nb = len(words)   # the engine may count words differently (hyphens): map by share
        for i, piece in enumerate(pieces):
            a = min(round(bounds[i] / len(spoken) * nb), nb - 1); b = max(a + 1, min(round(bounds[i + 1] / len(spoken) * nb), nb))
            cues.append([base + words[a][0], base + words[b - 1][0] + words[b - 1][1] + 0.25, piece])
    cues.sort(key=lambda c: c[0])
    for i in range(len(cues) - 1):                         # a caption ends where the next one starts
        if cues[i][1] > cues[i + 1][0] - 0.02: cues[i][1] = cues[i + 1][0] - 0.02
    out = ["WEBVTT", "", "NOTE Board Ready intro: the narration, sentence by sentence", ""]
    for i, (a, b, text) in enumerate(cues, 1): out += [str(i), f"{stamp(a)} --> {stamp(b)}", text, ""]
    open(os.path.join(OUT, "intro.vtt"), "w", encoding="utf-8", newline="\n").write("\n".join(out))
    print("intro.vtt:", len(cues), "captions")

def seconds(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path], capture_output=True, text=True)
    return float(r.stdout.strip())

def encode(cut):
    master, name, w, h, target = CUTS[cut]; master = os.path.join(TEASER, master); out = os.path.join(OUT, name + ".mp4")
    dur = seconds(master); vbr = int(target * 8e6 / dur / 1000) - ABR - 8; log = os.path.join(TEASER, "audio", "pass_web_" + cut)
    vf = f"scale={w}:{h}:flags=lanczos:in_range=tv:out_range=tv:in_color_matrix=bt709:out_color_matrix=bt709,format=yuv420p"
    common = ["-vf", vf, "-c:v", "libx264", "-preset", "slow", "-profile:v", "high", "-level", "3.1", "-b:v", f"{vbr}k",
              "-maxrate", f"{int(vbr * 2.2)}k", "-bufsize", f"{int(vbr * 4)}k", "-g", "60", "-color_range", "tv",
              "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-passlogfile", log]
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", master] + common + ["-pass", "1", "-an", "-f", "mp4", os.devnull], check=True)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", master] + common + ["-pass", "2", "-c:a", "aac", "-b:a", f"{ABR}k", "-ar", "48000",
                    "-movflags", "+faststart+write_colr", out], check=True)
    print("%s: %.1f MB, video %d kbit/s, %.1f s" % (os.path.basename(out), os.path.getsize(out) / 1e6, vbr, dur))
    poster = os.path.join(OUT, name + "-poster.jpg")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", "16.5", "-i", master, "-frames:v", "1", "-vf", f"scale={w}:{h}:flags=lanczos", "-q:v", "4", poster], check=True)
    print("%s: %d KB" % (os.path.basename(poster), os.path.getsize(poster) // 1024))

if __name__ == "__main__":
    what = sys.argv[1] if len(sys.argv) > 1 else "all"
    if what in ("all", "captions", "wide"): captions()
    for cut in CUTS:
        if what in ("all", cut): encode(cut)
