"""Narration for the Board Ready intro: Edge neural voice Andrew, one MP3 per line, with word-boundary timing so the
read can be checked and placed without ears. The same engine and settings as the B2B Exam Prep teaser.
Usage: python narration.py <outdir> [lines|missing] [L04,L10]     ("missing" asks only for lines not made yet or reworded)
Writes <outdir>/<id>.mp3 and <outdir>/timing.json {id: {text, dur, words: [[t, dur, text], ...]}}
Every number and claim in these lines was checked against the app's own content (see ../script.md, Claims); change one
only with the content it describes.
"""
import asyncio, json, os, sys
import edge_tts

VOICE, RATE, PITCH = "en-US-AndrewMultilingualNeural", "-5%", "-3Hz"
OUT = sys.argv[1] if len(sys.argv) > 1 else "../narration"
MODE = sys.argv[2] if len(sys.argv) > 2 else "lines"
ONLY = set(sys.argv[3].split(",")) if len(sys.argv) > 3 else None   # e.g. L04,L10: only those lines
os.makedirs(OUT, exist_ok=True)

# spoken text is tuned for the engine (FAR is said as a word, 51C as "fifty-one Charlie"); the captions use the app's spelling
LINES = [
    ("L01", "Your warrant board is coming, and there is a lot to study."),
    ("L02", "Working through a spreadsheet is no way to get ready. There is a better way."),
    ("L03", "This is Board Ready. Prepare the packet. Master the board."),
    ("L04", "Pick your warrant class once, and your practice follows it."),
    ("L04b", "Pick your organization, and the questions are tailored to your unit and location."),
    ("L05", "More than three hundred practice questions. Every answer has a label that says how far to trust it: official, or draft."),
    ("L06", "The warrant process, step by step, with the packet checklist."),
    ("L07", "The far overhaul moved the numbers. Look up the old citation, and get the new one."),
    ("L07b", "Follow a citation, and it opens right at that section of the regulation."),
    ("L08", "Flashcards that bring back what you miss."),
    ("L09", "A quiz that explains every choice, right or wrong."),
    ("L10", "Then say it out loud: a timed mock board, scored on a practice rubric."),
    ("L11", "Then the Arcade: eight games on the same content. In Threshold Run, you race into the lane of the class that can sign."),
    ("L12a", "Ask Mentor."),
    ("L12b", "What goes in the warrant packet?"),
    ("L12c", "Answered from the app, on your device."),
    ("L13", "Sign in, and your progress follows you."),
    ("L14", "On your phone, your laptop, or your tablet. New versions arrive by themselves. No app store. Free."),
    ("L15", "Built by a fifty-one Charlie, for warrant board candidates. Board Ready. Sign with authority."),
]

async def synth(id_, text, timing):
    comm = edge_tts.Communicate(text, VOICE, rate=RATE, pitch=PITCH, boundary="WordBoundary")
    audio = bytearray(); words = []
    async for ch in comm.stream():
        if ch["type"] == "audio": audio += ch["data"]
        elif ch["type"] == "WordBoundary":
            words.append([round(ch["offset"] / 1e7, 3), round(ch["duration"] / 1e7, 3), ch["text"]])
    open(os.path.join(OUT, id_ + ".mp3"), "wb").write(audio)
    dur = (words[-1][0] + words[-1][1]) if words else 0
    timing[id_] = {"text": text, "dur": round(dur, 3), "words": words}
    print(f"{id_:8s} {dur:5.2f}s  " + " ".join(f"{w[2]}[{w[1]:.2f}]" for w in words), flush=True)

async def main():
    timing = {}
    items = [x for x in LINES if not ONLY or x[0] in ONLY]
    tp = os.path.join(OUT, "timing.json")
    old = json.load(open(tp)) if os.path.exists(tp) else {}
    for id_, text in items:
        if MODE == "missing" and id_ in old and old[id_].get("text") == text and os.path.exists(os.path.join(OUT, id_ + ".mp3")): continue
        for attempt in range(4):
            try:
                await asyncio.wait_for(synth(id_, text, timing), 45); break   # the service sometimes stalls: give up on that try and ask again
            except Exception as e:
                print("retry", id_, repr(e)[:120], flush=True); await asyncio.sleep(3)
        old.update(timing); json.dump(old, open(tp, "w"), indent=1)          # kept line by line, so a stalled run loses nothing
    tot = sum(v["dur"] for k, v in old.items() if k.startswith("L"))
    print(f"narration total (L* lines): {tot:.1f}s")

asyncio.run(main())
