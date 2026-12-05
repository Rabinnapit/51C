"""Assemble the Board Ready intro: captured frames + captions -> clips -> crossfade chain; narration + music bed with
lookahead ducking -> size-targeted MP4s. The same machinery as the B2B Exam Prep teaser (<repo>/teaser/build/assemble.py);
the timeline sits on the same 2.4 s bar grid (100 BPM), so the music's hits land on the cuts.

  python assemble.py [all|--finish|--clips-only|--audio-only]          the wide cut, from ../frames
  python assemble.py tall [all|--finish|--clips-only]                   the phone-sized cut, from ../frames_tall
  --finish keeps clips that already exist and rebuilds the rest.
  A dry run on other frames: TEASER_TAG=smoke TEASER_FRAMES=<dir> python assemble.py [tall]

Wide: 1920 x 1080; a caption sits lower left over the app. Tall: 1080 x 1920; the app's screen (1080 x 1680) under a
240 px band that carries the caption, so no caption covers the app; the title cards and the "every screen" composite
fill the frame. Both cuts share one sound mix (audio/mix.wav), so the shots sit at the same times in both.
"""
import json, os, subprocess, sys
import numpy as np, soundfile as sf, scipy.signal as sg

HERE = os.path.dirname(os.path.abspath(__file__)); T = os.path.dirname(HERE)
ARGS = [a for a in sys.argv[1:]]
TALL = bool(ARGS and ARGS[0] == "tall")
if TALL: ARGS = ARGS[1:]
MODE = ARGS[0] if ARGS else "all"
NARR, AUD = os.path.join(T, "narration"), os.path.join(T, "audio")
CARDS = os.path.join(T, "cards_tall" if TALL else "cards")
TAG = os.environ.get("TEASER_TAG", "")
FR = os.environ.get("TEASER_FRAMES") or os.path.join(T, "frames_tall" if TALL else "frames")
CLIPS = os.path.join(T, ("clips_tall" if TALL else "clips") + ("_" + TAG if TAG else ""))
os.makedirs(CLIPS, exist_ok=True); os.makedirs(AUD, exist_ok=True)
SR = 48000; FPS = 30; BAR = 2.4
CW, CH, BAND = (1080, 1920, 240) if TALL else (1920, 1080, 0)
FULL = {"c_open", "c_title", "phone", "c_end"}      # tall: filmed full frame; every other clip is the app under the band

# (clip, start, end, captions, transition-in seconds). Captions: a card name (the whole clip) or a list of
# (card, from, until[, fade-in, fade-out]) in clip-relative seconds.
TL = [
    ("c_open",  0.0,   4.8,  None, 0.0),
    ("home",    4.8,   14.4, [("cap_home", 0.5, 4.6), ("cap_start", 5.8, 99)], 0.8),
    ("c_title", 14.4,  19.2, None, 0.25),
    ("setup",   19.2,  28.8, [("cap_class", 0.4, 4.3), ("cap_unit", 4.75, 99)], 0.5),
    ("library", 28.8,  38.4, [("cap_library", 0.5, 4.4), ("cap_answer", 5.0, 99)], 0.4),
    ("process", 38.4,  45.6, [("cap_process", 0.5, 3.2), ("cap_packet", 3.7, 99)], 0.25),
    ("regs",    45.6,  52.8, "cap_crosswalk", 0.4),
    ("source",  52.8,  57.6, [("cap_source", 0.3, 99)], 0.15),        # v1.2: a citation opens its source at the section
    ("cards",   57.6,  62.4, "cap_cards", 0.4),
    ("quiz",    62.4,  69.6, [("cap_quiz", 0.4, 3.3)], 0.3),          # gone before the reasons under the choices appear
    ("mock",    69.6,  76.8, "cap_mock", 0.4),
    ("arcade",  76.8,  86.4, [("cap_arcade", 0.4, 2.3), ("cap_run", 2.9, 99)], 0.3),
    ("buddy",   86.4,  93.6, "cap_buddy", 0.3),
    ("signin",  93.6,  98.4, "cap_signin", 0.4),
    ("phone",   98.4,  108.0, None, 0.4),
    ("c_end",   108.0, 119.2, None, 0.3),
]
END = 119.2
# when each narration line starts (narration.py; lengths in narration/timing.json). verify() checks that none runs into the next.
VO = {"L01": 0.4, "L02": 6.2, "L03": 14.8, "L04": 20.0, "L04b": 23.9, "L05": 29.4, "L06": 38.9, "L07": 46.1, "L07b": 52.95, "L08": 58.0, "L09": 62.8,
      "L10": 70.0, "L11": 77.2, "L12a": 86.8, "L12b": 88.3, "L12c": 90.8, "L13": 94.1, "L14": 99.3, "L15": 108.7}
PFX = (TAG + "_") if TAG else ""
OUTS = (((PFX + "Board_Ready_Intro_Phone_1080x1920.mp4", 1920, 26.0, 160), (PFX + "Board_Ready_Intro_Phone_720x1280.mp4", 1280, 17.0, 112)) if TALL else
        ((PFX + "Board_Ready_Intro_1080p.mp4", 1080, 28.0, 160), (PFX + "Board_Ready_Intro_Email_720p.mp4", 720, 19.0, 112)))
MUSIC, VONLY = "music.wav", PFX + ("tall_" if TALL else "") + "video_only.mp4"

def run(args):
    r = subprocess.run(["ffmpeg", "-y", "-loglevel", "error"] + args, capture_output=True, text=True)
    if r.returncode: print(r.stderr[-1500:]); raise SystemExit("ffmpeg failed: " + " ".join(args[:6]))

def frames_for(seg, target):
    """The segment's frames trimmed to `target` seconds (a still hold shortens to fit)."""
    out, acc = [], 0.0
    for p, d in seg["frames"]:
        if acc >= target - 1e-6: break
        d2 = min(d, target - acc); out.append([p, d2]); acc += d2
    return out

def build_clip(name, start, end, cap, tin, tout):
    """Render one clip padded by half of each neighbouring transition so grid boundaries hold."""
    pad_in, pad_out = tin / 2, tout / 2
    dur = end - start + pad_in + pad_out
    out = os.path.join(CLIPS, name + ".mp4")
    frames = frames_for(SEGS[name], end - start)
    if abs(sum(d for _, d in frames) - (end - start)) > 0.05: print(f"  NOTE {name}: captured {sum(d for _, d in frames):.2f}s for a {end - start:.2f}s slot", flush=True)
    frames[0][1] += pad_in; frames[-1][1] += pad_out
    lst = os.path.join(CLIPS, name + ".ffconcat")
    with open(lst, "w", encoding="utf-8") as f:
        f.write("ffconcat version 1.0\n")
        for p, d in frames: f.write(f"file '{p.replace(os.sep, '/')}'\nduration {d:.5f}\n")
        f.write(f"file '{frames[-1][0].replace(os.sep, '/')}'\n")
    inputs = ["-f", "concat", "-safe", "0", "-i", lst]
    caps = cap if isinstance(cap, list) else ([(cap, 0.4, 99)] if cap else [])
    if not TALL or name in FULL:
        fc = [f"[0:v]scale={CW}:{CH}:flags=lanczos,fps={FPS},format=yuv420p[b0]"]; nxt = 1; ch = CH
        if TALL: caps = []
    else:                                                  # the app's screen under the band
        inputs += ["-loop", "1", "-i", os.path.join(CARDS, "band.png")]
        fc = [f"[0:v]scale={CW}:{CH - BAND}:flags=lanczos,fps={FPS},pad={CW}:{CH}:0:{BAND}:color=0x0c1a33,format=yuv420p[a0]",
              f"[1:v]format=rgba[bd]", "[a0][bd]overlay=0:0:shortest=1,format=yuv420p[b0]"]; nxt = 2; ch = BAND
    cur = "b0"
    for k, c in enumerate(caps):
        cname, t0, t1 = c[:3]; fin = c[3] if len(c) > 3 else 0.35; fout = c[4] if len(c) > 4 else 0.35
        inputs += ["-loop", "1", "-i", os.path.join(CARDS, cname + ".png")]
        t1 = min(t1, dur - (0.2 if TALL else 0.3)); lab = f"c{k}"
        fc.append(f"[{nxt + k}:v]scale={CW}:{ch},format=rgba,fade=t=in:st={t0:.3f}:d={fin:.3f}:alpha=1,fade=t=out:st={max(t0 + fin, t1 - fout):.3f}:d={fout:.3f}:alpha=1[{lab}f];"
                  f"[{cur}][{lab}f]overlay=0:0:shortest=1,format=yuv420p[{lab}]")
        cur = lab
    if name == "c_open": fc.append(f"[{cur}]fade=t=in:st=0:d=1.0[v]")
    elif name == "c_end": fc.append(f"[{cur}]fade=t=out:st={dur - 1.6:.3f}:d=1.6[v]")
    else: fc.append(f"[{cur}]null[v]")
    run(inputs + ["-filter_complex", ";".join(fc), "-map", "[v]", "-t", f"{dur:.3f}", "-r", str(FPS),
                  "-c:v", "libx264", "-crf", "16", "-preset", "fast", "-pix_fmt", "yuv420p", out])
    print(f"clip {name:10s} {dur:5.2f}s", flush=True); return out

def chain(clips):
    """Crossfade chain; offsets are absolute grid boundaries minus half the transition."""
    inputs = []; fc = []; prev = "0:v"
    for i, e in enumerate(TL):
        name, start, end, cap, tin = e
        inputs += ["-i", clips[i]]
        if i == 0: continue
        td = max(tin, 0.04); off = start - td / 2
        fc.append(f"[{prev}][{i}:v]xfade=transition=fade:duration={td:.3f}:offset={off:.3f}[x{i}]"); prev = f"x{i}"
    fc.append(f"[{prev}]null[v]")
    out = os.path.join(AUD, VONLY)
    run(inputs + ["-filter_complex", ";".join(fc), "-map", "[v]", "-c:v", "libx264", "-crf", "16", "-preset", "fast", "-pix_fmt", "yuv420p", out])
    print("video chain ok", flush=True); return out

def encode(video, mix, out, height, target_mb, abr_k):
    """Two-pass x264 to a file-size target."""
    vbr = int((target_mb * 8388608 / END - abr_k * 1000) * 0.97)
    # the frames are full-range BT.601 (JPEG screenshots): the delivered files are standard-range BT.709, tagged
    vf = ["-vf", f"scale=-2:{height}:flags=lanczos:in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p"]
    rate = ["-c:v", "libx264", "-b:v", str(vbr), "-maxrate", str(int(vbr * 1.6)), "-bufsize", str(vbr * 3), "-preset", "slow", "-pix_fmt", "yuv420p",
            "-profile:v", "high", "-level", "4.1", "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"]
    log = os.path.join(AUD, "pass_" + os.path.splitext(os.path.basename(out))[0])
    run(["-i", video] + vf + rate + ["-pass", "1", "-passlogfile", log, "-an", "-f", "null", os.devnull])
    run(["-i", video, "-i", mix, "-map", "0:v", "-map", "1:a"] + vf + rate + ["-pass", "2", "-passlogfile", log,
         "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", "48000", "-c:a", "aac", "-b:a", f"{abr_k}k", "-movflags", "+faststart+write_colr", "-shortest", out])
    size = os.path.getsize(out) / 1048576
    print(f"{os.path.basename(out)}: {size:.1f} MB (target {target_mb:.1f}, video {vbr/1e6:.2f} Mbps)", flush=True); return size

def env_follow(x, win=0.01, att=0.02, rel=0.35):
    w = int(win * SR); nf = len(x) // w
    r = np.sqrt(np.mean(x[:nf * w].reshape(nf, w) ** 2, axis=1)); a_att, a_rel = np.exp(-win / att), np.exp(-win / rel)
    e = np.zeros(nf); prev = 0.0
    for i in range(nf):
        a = a_att if r[i] > prev else a_rel; prev = a * prev + (1 - a) * r[i]; e[i] = prev
    return np.interp(np.arange(len(x)), np.arange(nf) * w + w / 2, e)

def decode(path):
    tmp = path + ".48k.wav"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", path, "-ac", "1", "-ar", str(SR), tmp], check=True)
    y, _ = sf.read(tmp); os.remove(tmp); return y

def verify_vo():
    """No narration line may run into the next one, or past the end."""
    timing = json.load(open(os.path.join(NARR, "timing.json"), encoding="utf-8")); ids = sorted(VO, key=lambda k: VO[k]); bad = 0
    for i, lid in enumerate(ids):
        end = VO[lid] + timing[lid]["dur"]; nxt = VO[ids[i + 1]] if i + 1 < len(ids) else END - 2.0
        if end > nxt - 0.15: bad += 1; print(f"  NARRATION {lid} ends at {end:.2f}s, the next starts at {nxt:.2f}s", flush=True)
    print("narration: %d lines, %.1f s of speech%s" % (len(ids), sum(timing[k]["dur"] for k in ids), "" if not bad else " (%d OVERLAP)" % bad), flush=True)

def audio(mix_name="mix.wav"):
    n = int(END * SR); voice = np.zeros(n)
    hpf = sg.butter(2, 80, "high", fs=SR, output="sos")
    for lid, t0 in VO.items():
        v = sg.sosfilt(hpf, decode(os.path.join(NARR, lid + ".mp3")))
        env = env_follow(v, att=0.005, rel=0.12); v = v * np.minimum(1.0, (0.12 / (env + 1e-6)) ** 0.5)
        v = v / (np.max(np.abs(v)) + 1e-9) * 0.7
        i = int(t0 * SR); m = min(len(v), n - i); voice[i:i + m] += v[:m]
    music, sr = sf.read(os.path.join(AUD, MUSIC)); assert sr == SR
    music = music[:n] if len(music) >= n else np.pad(music, ((0, n - len(music)), (0, 0)))
    fo = int(1.8 * SR); music[-fo:] *= np.linspace(1, 0, fo)[:, None]
    duck = env_follow(voice, win=0.01, att=0.01, rel=0.45)
    la = int(0.12 * SR); duck = np.concatenate([duck[la:], np.zeros(la)])
    gain = 10 ** (-7 / 20) * (1 - 0.70 * np.clip(duck / 0.05, 0, 1))
    out = music * gain[:, None]; out[:, 0] += voice; out[:, 1] += voice
    out = np.tanh(out * 1.05) / np.tanh(1.05); out = out / (np.max(np.abs(out)) + 1e-9) * 10 ** (-1 / 20)
    p = os.path.join(AUD, mix_name); sf.write(p, out.astype(np.float32), SR); print("audio mix ok", flush=True); return p

if __name__ == "__main__":
    SEGS = {s["name"]: s for s in json.load(open(os.path.join(FR, "manifest.json")))["segments"]} if MODE != "--audio-only" else {}
    if MODE in ("all", "--clips-only", "--finish"):
        clips = []
        for i, e in enumerate(TL):
            name, start, end, cap, tin = e
            tout = TL[i + 1][4] if i + 1 < len(TL) else 0.0
            out = os.path.join(CLIPS, name + ".mp4")
            if MODE == "--finish" and os.path.exists(out) and os.path.getsize(out) > 0:
                clips.append(out); print(f"clip {name:10s} (kept)", flush=True); continue
            clips.append(build_clip(name, start, end, cap, max(tin, 0.04) if i else 0.0, max(tout, 0.04) if i + 1 < len(TL) else 0.0))
        video = chain(clips)
    else:
        video = os.path.join(AUD, VONLY)
    if MODE in ("all", "--audio-only", "--finish"):
        verify_vo()
        mix = os.path.join(AUD, "mix.wav")
        if TALL and os.path.exists(mix): print("audio: the wide cut's mix.wav", flush=True)   # same lines, same starts, same bed
        else: mix = audio("mix.wav")
        for name, height, target_mb, abr_k in OUTS:
            out = os.path.join(T, name); size = encode(video, mix, out, height, target_mb, abr_k)
            if size > target_mb + 0.6: encode(video, mix, out, height, target_mb * 0.92, abr_k)
        print("final:", ", ".join(o[0] for o in OUTS))
