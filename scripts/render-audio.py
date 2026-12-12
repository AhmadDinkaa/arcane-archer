"""Regenerate this game's original score, sound effects and Howler sprite offsets.

Optional offline content tool only: Python 3.10+, numpy, scipy and an ffmpeg
build with libmp3lame. The game itself uses the checked-in renders. No samples,
recordings, sound fonts, external music or network access are used.
"""
from pathlib import Path
import json
import subprocess
import wave

import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public' / 'audio'
OUT.mkdir(parents=True, exist_ok=True)
SR = 32000
TAU = 2 * np.pi
RNG = np.random.default_rng(46325)


def time(duration):
    return np.arange(round(duration * SR)) / SR


def note(n):
    return 440 * 2 ** ((n - 69) / 12)


def osc(freq, t, phase=0):
    return np.sin(TAU * freq * t + phase)


def slide(start, end, decay, t):
    # Integral of the exponentially curved pitch: no discontinuities.
    return np.sin(TAU * (end * t + (start - end) * decay * -np.expm1(-t / decay)))


def envelope(t, attack, decay):
    return -np.expm1(-t / attack) * np.exp(-t / decay)


def air(t, low, high):
    filt = butter(3, (low, high), 'bandpass', fs=SR, output='sos')
    n = sosfilt(filt, RNG.normal(size=len(t)))
    return n / n.std()


def bell(n, t, length=0.7):
    result = np.zeros_like(t)
    for partial, gain, life in [(1, 1, 1), (2.004, 0.32, 0.64),
                                (3.011, 0.16, 0.45), (4.213, 0.045, 0.25)]:
        result += gain * osc(note(n) * partial, t) * envelope(t, 0.003, length * life)
    return result


def fit(sound, peak=0.83):
    return peak * sound / max(1e-8, np.abs(sound).max())


def mp3(name, samples, bitrate):
    # Audio is interleaved (sample-major). No source paths in the file.
    subprocess.run([
        'ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-f', 'f32le',
        '-ar', str(SR), '-ac', str(samples.shape[1] if samples.ndim == 2 else 1),
        '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame',
        '-b:a', bitrate, str(OUT / name)
    ], input=samples.astype('<f4').tobytes(), check=True)


def ambience():
    # Eight 4s bars. Each oscillator and reflection wraps into the start of
    # the loop, with no need to stop and fade the piece between rounds.
    track = np.zeros((32 * SR, 2))

    def place(sound, start, pan):
        gains = np.sqrt(np.array([1 - pan, 1 + pan]) * 0.5)
        start = round(start * SR) % len(track)
        first = min(len(track) - start, len(sound))
        track[start:start + first] += sound[:first, None] * gains
        track[:len(sound) - first] += sound[first:, None] * gains

    chords = [
        (38, 50, 57, 65, 76), (34, 53, 57, 62, 72),
        (41, 48, 57, 67, 72), (36, 55, 62, 64, 69),
        (38, 50, 60, 65, 69), (31, 50, 58, 65, 69),
        (34, 53, 57, 62, 72), (36, 55, 62, 67, 76),
    ]
    motifs = [
        [(0, 62), (0.76, 69), (1.5, 76), (2.75, 77)],
        [(0.25, 74), (1.6, 69), (2.5, 65)],
        [(0, 60), (0.51, 67), (1.52, 69), (2.01, 72), (3.5, 67)],
        [(0, 64), (1.5, 62)],
        [(0.02, 57), (0.76, 65), (1.5, 69), (2.28, 76), (3.03, 74)],
        [(0.5, 70), (1.53, 69), (2, 65), (2.98, 62)],
        [(0.25, 65), (0.75, 69), (1.25, 72), (2, 77), (2.76, 81)],
        [(0.02, 79), (1.49, 76), (2.5, 69)],
    ]
    pad_t = time(8)
    harp_t = time(5)
    # The slow pad crossfades to the next chord without sharp transients.
    for bar, chord in enumerate(chords):
        for j, n in enumerate(chord):
            f = note(n)
            vibrato = RNG.uniform(0, TAU) + 0.33 * osc(RNG.uniform(0.17, 0.33), pad_t)
            y = (osc(f, pad_t, vibrato) + 0.43 * osc(f * 1.004, pad_t)
                 + 0.19 * osc(f * 2, pad_t, vibrato * 2))
            place(y * np.sin(np.pi * pad_t / 8) ** 2 * [0.15, 0.12, 0.085, 0.06, 0.04][j],
                  4 * bar - 2.35 + 0.09 * j, RNG.uniform(-0.56, 0.56))
        for j, (beat, pitch) in enumerate(motifs[bar]):
            pan = RNG.uniform(-0.44, 0.44)
            y = bell(pitch, harp_t, 0.83) * (0.225 if j == 0 else 0.18)
            y += 0.013 * air(harp_t, 850, 2600) * envelope(harp_t, 0.003, 0.018)
            for offset, gain, spread in [(0, 1, pan), (0.375, 0.31, -pan),
                                         (0.75, 0.175, 0.72), (1.13, 0.09, -0.72)]:
                place(y * gain, bar * 4.0 + beat + offset, spread)

    wind_t = time(10)
    for i in range(8):
        sound = (0.019 * air(wind_t, 370, 990) + 0.008 * air(wind_t, 1750, 5100))
        place(sound * np.sin(np.pi * wind_t / 10) ** 2, 4 * i, (-1) ** i * 0.54)

    # Scattered high, glassy replies from the canopy.
    t = time(0.38)
    for i in range(9):
        p = RNG.uniform(-0.87, 0.87)
        start = i * 3.68 + RNG.uniform(0.2, 1.5)
        for j in (0, 1):
            chirp = slide(1680, 2260 - 310 * j, 0.062, t) * envelope(t, 0.040, 0.084)
            place(0.039 * chirp, start + j * 0.115, p)

    # Very short diffused reflections, wrapped like the oscillator tails.
    reflection = time(1.1)
    for channel in range(2):
        ir = air(reflection, 450, 4200) * envelope(reflection, 0.03, 0.22)
        ir = ir / np.sqrt(np.sum(ir * ir))
        tail = fftconvolve(track[:, channel], ir)
        tail[:len(ir)-1] += tail[len(track):]
        track[:, channel] += 0.14 * tail[:len(track)]
    mp3('glade.mp3', fit(np.tanh(1.9 * track), 0.76), '96k')


def tension():
    # Periodic, sampled without a lossy codec: continuous in both amplitude
    # and slope for the sustained charge that changes pitch during a drag.
    t = time(2)
    shimmer = 0.23 * osc(2, t) + 0.1 * osc(5, t)
    wavelet = (0.7 * osc(146.5, t, shimmer) + osc(294, t) + 0.25 * osc(440, t)
               + 0.5 * osc(587, t, shimmer) + 0.09 * osc(1175, t))
    wavelet *= 0.88 + 0.08 * osc(3, t) + 0.04 * osc(5.5, t)
    with wave.open(str(OUT / 'tension.wav'), 'wb') as out:
        out.setparams((1, 2, SR, 0, 'NONE', 'not compressed'))
        out.writeframes((fit(wavelet) * 32767).astype('<i2').tobytes())


def cues():
    sprite = {}
    chunks = []
    offset = 0

    def add(name, y, level=0.82):
        nonlocal offset
        y[-800:] *= np.linspace(1, 0, 800)
        dry = fit(y, level)
        sprite[name] = [offset, round(1000 * len(y) / SR)]
        # Guard against MP3 delay differences in older Web Audio decoders.
        chunks.extend((dry, np.zeros(round(SR * 0.096))))
        offset += sprite[name][1] + 96

    t = time(0.48)
    stretch = 0.12 * air(t, 430, 2300)
    stretch += slide(87, 297, 0.25, t) * (0.12 + 0.1 * osc(12, t))
    stretch *= envelope(t, 0.03, 0.155)
    for at in [0.02, 0.065, 0.095, 0.134, 0.19, 0.28]:
        z = np.maximum(0, t - at)
        stretch += 0.17 * slide(157, 320, 0.008, z) * envelope(z, 0.0009, 0.023)
    add('draw', stretch, 0.57)

    t = time(0.62)
    snap = 0.31 * air(t, 690, 6800) * envelope(t, 0.002, 0.033)
    snap += slide(410, 91, 0.038, t) * envelope(t, 0.002, 0.084)
    snap += 0.34 * slide(944, 261, 0.033, t) * envelope(t, 0.002, 0.06)
    snap += 0.15 * air(t, 240, 1280) * envelope(t, 0.033, 0.105)
    snap += 0.18 * bell(81, t, 0.11)
    add('release', snap)

    t = time(0.52)
    crunch = 1.4 * slide(280, 68, 0.026, t) * envelope(t, 0.0015, 0.095)
    crunch += 0.72 * air(t, 160, 1400) * envelope(t, 0.0007, 0.035)
    crunch += 0.22 * air(t, 2300, 7400) * envelope(t, 0.001, 0.048)
    crunch += 0.24 * bell(69, t, 0.096)
    add('hit', np.tanh(crunch * 1.4))

    t = time(0.39)
    miss = air(t, 130, 570) * envelope(t, 0.003, 0.08)
    miss += 0.35 * air(t, 670, 1840) * envelope(t, 0.02, 0.06)
    add('miss', np.tanh(miss * 1.15), 0.6)

    t = time(0.46)
    swell = slide(98, 523, 0.25, t) + 0.34 * air(t, 470, 4600)
    swell += 0.4 * slide(391, 1047, 0.22, t)
    add('charge', swell * np.sin(np.pi * (t / t[-1]) ** 2) ** 2, 0.64)

    t = time(1.43)
    impact = 1.3 * slide(244, 48, 0.034, t) * envelope(t, 0.001, 0.21)
    impact += 0.61 * air(t, 120, 1760) * envelope(t, 0.0008, 0.087)
    impact += 0.19 * air(t, 2900, 8700) * envelope(t, 0.035, 0.125)
    for j, pitch in enumerate([62, 69, 74, 81, 88, 93]):
        impact += 0.38 * bell(pitch, np.maximum(t - j * 0.037, 0), 0.36)
    add('perfect', np.tanh(impact * 1.27), 0.88)

    for name, duration, notes, gain, sustain in [
        ('ui', 0.20, [(0, 81), (0.034, 86)], 0.40, 0.036),
        ('stage', 1.08, [(0, 62), (0.09, 69), (0.19, 76)], 0.53, 0.26),
        ('win', 2.85, [(0, 50), (0.015, 62), (0.145, 69), (0.255, 74),
                       (0.47, 77), (0.575, 81), (0.89, 62), (0.90, 69), (0.92, 86)], 0.76, 0.65),
        ('lose', 2.0, [(0, 69), (0.29, 65), (0.58, 50), (0.61, 62)], 0.61, 0.45),
    ]:
        t = time(duration)
        line = np.zeros_like(t)
        for at, n in notes:
            z = np.maximum(t - at, 0)
            line += bell(n, z, sustain)
            line += 0.22 * bell(n, np.maximum(z - sustain * 0.33, 0), sustain * 0.63)
            if duration > 1.2:
                line += 0.63 * osc(note(n) / 2, z) * envelope(z, 0.09, 0.56)
        add(name, np.tanh(0.76 * line), gain)

    mp3('spells.mp3', np.concatenate(chunks), '112k')
    (ROOT / 'src' / 'audio' / 'sprites.json').write_text(json.dumps(sprite, indent=2) + '\n')


if __name__ == '__main__':
    ambience()
    tension()
    cues()
