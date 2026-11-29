"""Contact sheets of captured frames, to look at every shot before assembling.
Usage: python sheet.py <frames_dir> [segments|all] [frames per segment] [thumb width]
Writes <frames_dir>/_sheets/<segment>.jpg: frames spread evenly over the segment, each labelled with its time.
"""
import json, os, sys
from PIL import Image, ImageDraw

FR = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else "../frames")
WANT = sys.argv[2] if len(sys.argv) > 2 else "all"
N = int(sys.argv[3]) if len(sys.argv) > 3 else 8
TW = int(sys.argv[4]) if len(sys.argv) > 4 else 480
man = json.load(open(os.path.join(FR, "manifest.json")))
out = os.path.join(FR, "_sheets"); os.makedirs(out, exist_ok=True)
for seg in man["segments"]:
    if WANT != "all" and seg["name"] not in WANT.split(","): continue
    frames = seg["frames"]; times = []; t = 0.0
    for p, d in frames: times.append(t); t += d
    total = t
    picks = sorted(set(min(range(len(frames)), key=lambda i: abs(times[i] - (k + 0.5) * total / N)) for k in range(N)))
    ims = []
    for i in picks:
        im = Image.open(frames[i][0]).convert("RGB"); th = round(im.height * TW / im.width)
        im = im.resize((TW, th), Image.LANCZOS); ImageDraw.Draw(im).rectangle([0, 0, 118, 22], fill=(0, 0, 0))
        ImageDraw.Draw(im).text((6, 5), f"{seg['name']} {times[i]:5.2f}s", fill=(255, 220, 120)); ims.append(im)
    cols = 4 if ims[0].width >= ims[0].height else min(len(ims), 8)
    rows = (len(ims) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * TW, rows * ims[0].height), (20, 20, 20))
    for k, im in enumerate(ims): sheet.paste(im, ((k % cols) * TW, (k // cols) * im.height))
    sheet.save(os.path.join(out, seg["name"] + ".jpg"), quality=82)
    print(f"{seg['name']:9s} {total:5.2f}s  {len(frames):4d} frames -> _sheets/{seg['name']}.jpg", flush=True)
