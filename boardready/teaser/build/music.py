"""The bed for the Board Ready intro: "BOARD DAY". It is the B2B Exam Prep teaser's cue ("Day One",
<repo>/teaser/build/music_b2b.py, pure synthesis, no samples) two semitones lower: G minor rising to B flat major on
the end card, 100 BPM (bar = 2.4 s). The Board Ready intro sits on the same bar grid on purpose, so the cue's hits
land on its cuts too: bar 6 (14.4 s, the title card), bar 16 (38.4 s, the warrant process), bar 30 (72.0 s, the
Arcade) and bar 43 (103.2 s, the end card); the chat section (bars 34 to 37) sits under Ask Buddy.
The second hit is a bar later than B2B's (bar 15): since v1.1 the class shot also picks the organization, and the
process shot starts at 38.4 s. B2B's own file is not changed; only this copy of the cue moves.
Usage: python music.py <out.wav>     (a few minutes)
"""
import os, sys
import numpy as np, soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))
sys.path.insert(0, os.path.join(REPO, "teaser", "build"))
import synth_music, music_b2b

SHIFT = -2                      # semitones
_midi = synth_music.midi
def lower(m): return _midi(m + SHIFT)
# every pitched sound goes through midi(): the instruments call synth_music's, the piece calls its own imported name
synth_music.midi = lower
music_b2b.midi = lower
music_b2b.HIT2 = 16             # 38.4 s: the warrant process (the cue reads its section marks when it builds)

if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(HERE), "audio", "music.wav")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    y = music_b2b.build(); sf.write(out, y.astype(np.float32), synth_music.SR)
    print(f"ok {out}: {len(y) / synth_music.SR:.1f}s rms {20 * np.log10(np.sqrt(np.mean(y ** 2))):.1f} dBFS; "
          f"hits at {', '.join(f'{b * music_b2b.BAR:.1f}' for b in (music_b2b.HIT1, music_b2b.HIT2, music_b2b.ACC, music_b2b.HIT3))} s")
