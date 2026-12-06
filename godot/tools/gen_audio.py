#!/usr/bin/env python3
"""Generate 30 per-table ambient loops and ASMR SFX (original, procedural)."""
import math
import os
import wave
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "audio")
SR = 22050
DUR = 8.0
N = int(SR * DUR)
os.makedirs(OUT, exist_ok=True)

SCALES = [
    [0, 2, 4, 7, 9], [0, 3, 5, 7, 10], [0, 2, 3, 7, 8],
    [0, 2, 4, 6, 7, 9], [0, 2, 5, 7, 9], [0, 1, 5, 7, 8]
]
ROOTS = [45, 47, 48, 50, 52, 53, 55, 57, 59, 60, 62, 64]


def midi(m):
    return 440.0 * (2.0 ** ((m - 69) / 12.0))


def env(n, attack=0.08, decay=1.0, sr=SR):
    t = np.arange(n) / sr
    a = np.minimum(1.0, t / max(attack, 1e-4))
    d = np.exp(-t / max(decay, 1e-4))
    return a * d


def write(name, data, sr=SR):
    data = np.clip(data, -1.0, 1.0)
    pcm = (data * 32767.0).astype("<i2")
    with wave.open(os.path.join(OUT, name), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(pcm.tobytes())


def seamless(x):
    n = len(x)
    f = int(SR * 0.035)
    x[:f] *= np.linspace(0, 1, f)
    x[-f:] *= np.linspace(1, 0, f)
    return x


def music(table):
    rng = np.random.default_rng(1000 + table)
    scale = SCALES[table % len(SCALES)]
    root = ROOTS[(table * 7 + 3) % len(ROOTS)]
    tempo = 54 + (table * 7) % 13
    beat = 60.0 / tempo
    t = np.arange(N) / SR
    out = np.zeros(N)

    # warm pad
    for i, semi in enumerate([0, 7, 12, 19]):
        f = midi(root + semi)
        out += (0.050 if i == 0 else 0.022) * np.sin(2 * math.pi * f * t + table * 0.4 + i)
        out += 0.010 * np.sin(2 * math.pi * f * 1.003 * t)
    # slow breathing of the pad
    out *= 0.82 + 0.18 * np.sin(2 * math.pi * 0.055 * t + table)

    # bass / heartbeat each bar
    bar = beat * 4
    for b in np.arange(0.0, DUR, bar):
        n = int(SR * 0.9)
        tt = np.arange(n) / SR
        f = midi(root - 12 + scale[int(b / bar) % len(scale)])
        tone = 0.12 * np.sin(2 * math.pi * f * tt) * np.exp(-tt / 0.42)
        s = int(b * SR)
        out[s:s + n] += tone[:max(0, min(n, N - s))]

    # arpeggio
    notes = [scale[(i * 3 + table) % len(scale)] for i in range(32)]
    step = beat * 0.5
    for k, pos in enumerate(np.arange(0.0, DUR - 0.2, step)):
        if k % 2 == 1 and table % 3 == 0:
            continue
        n = int(SR * 1.1)
        tt = np.arange(n) / SR
        deg = notes[k % len(notes)] + (12 if k % 8 >= 4 else 0)
        f = midi(root + 24 + deg)
        tone = 0.040 * np.sin(2 * math.pi * f * tt) * env(n, 0.01, 0.5)
        s = int(pos * SR)
        out[s:s + n] += tone[:max(0, min(n, N - s))]

    # soft heartbeat, no harsh kick
    for b in np.arange(0.0, DUR, beat * 2):
        n = int(SR * 0.28)
        tt = np.arange(n) / SR
        f = 62.0 * np.exp(-tt * 5.0) + 38.0
        tone = 0.055 * np.sin(2 * math.pi * f * tt) * np.exp(-tt / 0.12)
        s = int(b * SR)
        out[s:s + n] += tone[:max(0, min(n, N - s))]

    # airy shaker on off-beats
    for pos in np.arange(beat * 0.5, DUR, beat):
        n = int(SR * 0.07)
        noise = rng.normal(0, 1, n)
        noise = np.convolve(noise, np.array([1, -0.9]), mode="same")
        tone = 0.018 * noise * np.exp(-np.arange(n) / (SR * 0.018))
        s = int(pos * SR)
        out[s:s + n] += tone[:max(0, min(n, N - s))]

    # gentle echo
    delay = int(SR * 0.28)
    echo = np.zeros(N)
    echo[delay:] = out[:-delay] * 0.18
    out += echo
    out = np.tanh(out * 1.2) * 0.65
    return seamless(out)


def sfx():
    rng = np.random.default_rng(42)

    def wood(freq, dur, vol):
        n = int(SR * dur)
        tt = np.arange(n) / SR
        noise = rng.normal(0, 1, n) * np.exp(-tt / 0.018)
        tone = np.sin(2 * math.pi * freq * tt) * np.exp(-tt / (dur * 0.35))
        return (0.06 * noise + vol * tone)

    write("sfx_select.wav", wood(420, 0.09, 0.45))
    write("sfx_place.wav", wood(300, 0.11, 0.35))
    write("sfx_click.wav", wood(780, 0.045, 0.25))
    write("sfx_invalid.wav", np.sin(2 * math.pi * 130 * np.arange(int(SR * .18)) / SR) *
          np.exp(-np.arange(int(SR * .18)) / (SR * .07)) * 0.22)
    # merge harp
    n = int(SR * 1.5)
    out = np.zeros(n)
    for i, f in enumerate([523.25, 587.33, 659.25, 783.99, 880.0]):
        nn = int(SR * (1.2 - i * .08))
        tt = np.arange(nn) / SR
        tone = np.sin(2 * math.pi * f * tt) * np.exp(-tt / .55) * .10
        s = int(i * SR * .055)
        out[s:s + nn] += tone[:max(0, min(nn, n - s))]
    write("sfx_merge.wav", out)
    # deal
    n = int(SR * .6)
    out = np.zeros(n)
    for i, f in enumerate([392, 523.25, 659.25]):
        nn = int(SR * .45)
        tt = np.arange(nn) / SR
        tone = np.sin(2 * math.pi * f * tt) * np.exp(-tt / .22) * .09
        s = int(i * SR * .06)
        out[s:s + nn] += tone[:max(0, min(nn, n - s))]
    write("sfx_deal.wav", out)
    # unlock
    write("sfx_unlock.wav", (np.sin(2 * math.pi * 987.77 * np.arange(int(SR * .8)) / SR) *
          np.exp(-np.arange(int(SR * .8)) / (SR * .3)) * .12))
    # win
    n = int(SR * 2.2)
    out = np.zeros(n)
    for i, f in enumerate([293.66, 329.63, 392.0, 440.0, 523.25, 659.25, 783.99]):
        nn = int(SR * (1.5 - i * .1))
        tt = np.arange(nn) / SR
        tone = np.sin(2 * math.pi * f * tt) * np.exp(-tt / .6) * .075
        s = int(i * SR * .11)
        out[s:s + nn] += tone[:max(0, min(nn, n - s))]
    write("sfx_win.wav", out)


def main():
    for t in range(30):
        write("music_%02d.wav" % t, music(t) * 0.55)
    sfx()
    print("audio written to", OUT)


if __name__ == "__main__":
    main()
