"""Describe a take in numbers: rhythm, loudness through the phrase and pitch contour.

    python matching-challenges/tools/analyze.py takes/today-*.wav
    python matching-challenges/tools/analyze.py --pitch reference.wav

Needs numpy. Reads 16-bit PCM WAV (the render tool's output, or export WAV from the app).

Envelope line: one character per 25 ms, from ' ' (silent) to '@' (loudest).
gap%      share of the line more than 24 dB below its peak: staccato is about 15-35%, joined speech 2-5%.
first/last 25%  average level of the first and last quarter: a big drop means the line fades out.
--pitch   adds a pitch track every 30 ms in Hz ('.' silent, '?' unvoiced). Measure dry takes: ring
          modulation removes the fundamental, so processed takes give little or no reliable pitch.
"""
import sys
import wave

import numpy as np


def load(path):
    with wave.open(path) as w:
        if w.getsampwidth() != 2:
            raise SystemExit(f"{path}: only 16-bit PCM WAV is supported")
        x = np.frombuffer(w.readframes(w.getnframes()), np.int16).reshape(-1, w.getnchannels())
        return x[:, 0] / 32768.0, w.getframerate()


def envelope(x, fs):
    hop = int(0.025 * fs)
    rms = np.array([np.sqrt(np.mean(x[i:i + hop] ** 2)) for i in range(0, len(x) - hop, hop)])
    db = 20 * np.log10(rms / (rms.max() + 1e-12) + 1e-6)
    active = np.where(db > -30)[0]
    if not len(active):
        return None
    seg = db[active[0]:active[-1] + 1]
    bars = "".join(" .:-=+*#%@"[min(9, max(0, int((d + 40) / 4)))] for d in seg)
    q = max(1, len(seg) // 4)
    return {
        "dur": len(seg) * 0.025,
        "gap": np.mean(seg < -24) * 100,
        "first": np.mean(seg[:q]),
        "last": np.mean(seg[-q:]),
        "bars": bars,
    }


def pitch(x, fs):
    win, hop = int(0.04 * fs), int(0.03 * fs)
    lo, hi = int(fs / 400), int(fs / 60)
    out = []
    for s in range(0, len(x) - win, hop):
        seg = x[s:s + win]
        if np.sqrt(np.mean(seg ** 2)) < 0.02:
            out.append("  .")
            continue
        best, lag = 0.0, 0
        for k in range(lo, hi):
            a, b = seg[:-k], seg[k:]
            c = np.dot(a, b) / (np.sqrt(np.dot(a, a) * np.dot(b, b)) + 1e-9)
            if c > best:
                best, lag = c, k
        out.append(f"{fs / lag:3.0f}" if best > 0.5 else "  ?")
    return " ".join(out)


def main(argv):
    show_pitch = "--pitch" in argv
    files = [a for a in argv if a != "--pitch"]
    if not files:
        raise SystemExit(__doc__)
    for path in files:
        x, fs = load(path)
        env = envelope(x, fs)
        if env is None:
            print(f"{path}: silent")
            continue
        print(f"{path}  dur={env['dur']:.2f}s  gap%={env['gap']:.0f}  "
              f"first25%={env['first']:.1f}dB  last25%={env['last']:.1f}dB")
        print(f"  |{env['bars']}|")
        if show_pitch:
            print(f"  pitch: {pitch(x, fs)}")


if __name__ == "__main__":
    main(sys.argv[1:])
