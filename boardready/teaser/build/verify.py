"""Checks on a finished cut: a contact sheet (one frame every 2 s, with its time), the narration placed against the shots,
the stream facts, the loudness, and that the picture neither freezes nor goes black where it should not.
Usage, from teaser/build:  python verify.py [wide|tall] [video]
Writes ../build/verify/<cut>_sheet.jpg
"""
import glob, json, os, re, shutil, subprocess, sys
from PIL import Image, ImageDraw

CUT = sys.argv[1] if len(sys.argv) > 1 and sys.argv[1] in ("wide", "tall") else "wide"
VIDEO = sys.argv[2] if len(sys.argv) > 2 else None
sys.argv = [sys.argv[0]]                                    # assemble.py reads its own arguments when it is imported
HERE = os.path.dirname(os.path.abspath(__file__)); T = os.path.dirname(HERE); sys.path.insert(0, HERE)
from assemble import TL, VO, END, NARR

video = VIDEO or os.path.join(T, "Board_Ready_Intro_1080p.mp4" if CUT == "wide" else "Board_Ready_Intro_Phone_1080x1920.mp4")
out = os.path.join(HERE, "verify"); tmp = os.path.join(out, "_frames"); shutil.rmtree(tmp, ignore_errors=True); os.makedirs(tmp)

# 1. a frame every 2 seconds
W, H, cols = (384, 216, 6) if CUT == "wide" else (216, 384, 10)
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", video, "-vf", f"select=not(mod(n\\,60)),scale={W}:{H}", "-fps_mode", "passthrough", os.path.join(tmp, "f%04d.png")], check=True)   # every 60th frame: exactly 0, 2, 4 ... s
fs = sorted(glob.glob(os.path.join(tmp, "f*.png"))); rows = (len(fs) + cols - 1) // cols
sheet = Image.new("RGB", (cols * (W + 4), rows * (H + 18)), (0, 0, 0)); dr = ImageDraw.Draw(sheet)
for i, f in enumerate(fs):
    x, y = (i % cols) * (W + 4), (i // cols) * (H + 18)
    sheet.paste(Image.open(f).convert("RGB"), (x, y)); dr.text((x + 4, y + H + 3), f"{i * 2:5.1f}s", fill=(255, 255, 255))
path = os.path.join(out, CUT + "_sheet.jpg"); sheet.save(path, quality=86); shutil.rmtree(tmp, ignore_errors=True)
print("sheet:", path, sheet.size)

# 2. the narration against the shots
timing = json.load(open(os.path.join(NARR, "timing.json"), encoding="utf-8")); ids = sorted(VO, key=VO.get); bad = 0
def shot_at(t): return next((n for n, s, e, *_ in TL if s <= t < e), "?")
for i, lid in enumerate(ids):
    s, e = VO[lid], VO[lid] + timing[lid]["dur"]; nxt = VO[ids[i + 1]] if i + 1 < len(ids) else END
    flag = "  OVERLAP" if e > nxt else ""; bad += bool(flag)
    print(f"{lid:5s} {s:6.1f} to {e:6.1f}  {shot_at(s):8s} -> {shot_at(e - 0.05):8s} gap {nxt - e:5.1f}s{flag}")

# 3. the file, the loudness, frozen or black stretches
def probe(entries, stream=None):
    a = ["ffprobe", "-v", "error"] + (["-select_streams", stream] if stream else []) + ["-show_entries", entries, "-of", "default=nw=1", video]
    return subprocess.run(a, capture_output=True, text=True).stdout.strip().replace("\n", " ")
print(probe("stream=codec_name,profile,width,height,r_frame_rate,pix_fmt,color_range,color_space", "v:0"))
print(probe("stream=codec_name,sample_rate,channels", "a:0"), "|", probe("format=duration,size"), "| should run", END, "s")
r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", video, "-af", "ebur128=peak=true", "-vf", "blackdetect=d=0.4:pix_th=0.06,freezedetect=n=0.0006:d=3.5", "-f", "null", "-"], capture_output=True, text=True)
tail = r.stderr[-900:]
print("loudness:", " ".join(l.strip() for l in tail.splitlines() if re.search(r"^\s*(I:|LRA:|Peak:)", l)))
print("black:", re.findall(r"black_start:([\d.]+) black_end:([\d.]+)", r.stderr) or "none", "(the first second fades in and the last 1.6 s fade out)")
print("still for 3.5 s or more:", [round(float(x), 1) for x in re.findall(r"freeze_start: ([\d.]+)", r.stderr)] or "none")
print("narration overlaps:", bad or "none")
