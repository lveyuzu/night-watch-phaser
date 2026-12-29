#!/usr/bin/env python3
"""Builds every sound in public/assets/audio/ from CC0 recordings plus offline synthesis.

    python3 tools/build_audio.py [cache_dir]

Needs numpy, scipy and ffmpeg (with libvorbis). The CC0 source recordings are
downloaded once into cache_dir (default: .audio-cache, git-ignored). See
AUDIO_SOURCES.md for credits. Re-running produces the same files (fixed seeds).
"""
import os
import subprocess
import sys
import urllib.request

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'assets', 'audio')
CACHE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, '.audio-cache')
SR = 44100
OGA = 'https://opengameart.org/sites/default/files/'
SOURCES = ['01-footstep.ogg', '02-footstep.ogg', '03-footstep.ogg', '04-footstep.ogg',
           '05-footstep.ogg', '06-footstep.ogg', 'door_open.wav', 'screams_0.ogg', 'ambient_horror.ogg']

rng = np.random.default_rng(9)


# ---------- io ----------
def fetch(name):
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, name)
    if not os.path.exists(path):
        req = urllib.request.Request(OGA + name, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req) as r, open(path, 'wb') as f:
            f.write(r.read())
    return path


def load(name, channels=1):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', fetch(name), '-f', 'f32le', '-ac', str(channels),
                          '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    a = np.frombuffer(raw, dtype=np.float32).astype(np.float64)
    return a.reshape(-1, channels) if channels > 1 else a


def save(name, x, q=4):
    x = np.asarray(x, dtype=np.float64)
    ch = 1 if x.ndim == 1 else x.shape[1]
    data = np.clip(x, -1, 1).astype(np.float32).tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(ch), '-i', '-',
                    '-c:a', 'libvorbis', '-q:a', str(q), os.path.join(OUT, name + '.ogg')], input=data, check=True)
    print(f'{name}.ogg  {len(x) / SR:.2f}s')


# ---------- dsp helpers ----------
def t_(sec):
    return np.arange(int(sec * SR)) / SR


def norm(x, peak=0.9):
    m = np.max(np.abs(x))
    return x * (peak / m) if m > 0 else x


def filt(x, kind, f, order=4):
    sos = butter(order, f, btype=kind, fs=SR, output='sos')
    return sosfilt(sos, x, axis=0)


def resample_rate(x, rate):
    """Varispeed (pitch + tempo together), like slowing a tape."""
    n = int(len(x) / rate)
    idx = np.arange(n) * rate
    return np.interp(idx, np.arange(len(x)), x)


def reverb(x, sec=1.6, wet=0.35, tone=4000, seed=1, predelay=0.012):
    r = np.random.default_rng(seed)
    n = int(sec * SR)
    ir = r.standard_normal(n) * np.exp(-6.9 * np.arange(n) / n)
    ir = filt(ir, 'low', tone, 2)
    ir = np.concatenate([np.zeros(int(predelay * SR)), ir])
    ir /= np.sqrt(np.sum(ir ** 2))
    y = fftconvolve(x, ir)[:len(x) + n]
    dry = np.concatenate([x, np.zeros(len(y) - len(x))])
    return dry * (1 - wet) + y * wet


def env_adsr(n, a, d, s, r_):
    e = np.ones(n) * s
    A, D, R = int(a * SR), int(d * SR), int(r_ * SR)
    e[:A] = np.linspace(0, 1, A, endpoint=False) if A else e[:A]
    e[A:A + D] = np.linspace(1, s, D, endpoint=False) if D else e[A:A + D]
    if R:
        e[-R:] *= np.linspace(1, 0, R)
    return e


def fade(x, fin=0.01, fout=0.05):
    x = x.copy()
    a, b = int(fin * SR), int(fout * SR)
    if a:
        x[:a] *= np.linspace(0, 1, a)[:, None] if x.ndim > 1 else np.linspace(0, 1, a)
    if b:
        x[-b:] *= np.linspace(1, 0, b)[:, None] if x.ndim > 1 else np.linspace(1, 0, b)
    return x


def pink(n, seed=3):
    r = np.random.default_rng(seed)
    w = np.fft.rfft(r.standard_normal(n))
    f = np.arange(len(w)); f[0] = 1
    return norm(np.fft.irfft(w / np.sqrt(f), n), 1)


def loop_xfade(x, sec=0.5):
    """Make a seamless loop by crossfading the tail into the head."""
    n = int(sec * SR)
    head, tail = x[:n], x[-n:]
    w = np.linspace(0, 1, n)
    if x.ndim > 1:
        w = w[:, None]
    mid = x[n:-n]
    return np.concatenate([tail * (1 - w) + head * w, mid])


def mix(*parts, length=None):
    L = length or max(int(off * SR) + len(p) for off, p in parts)
    out = np.zeros(L)
    for off, p in parts:
        o = int(off * SR)
        seg = p[:max(0, L - o)]
        out[o:o + len(seg)] += seg
    return out


def thud(freq=70, dur=0.35, drop=0.5, click=0.4, seed=0):
    t = t_(dur)
    f = freq * (1 - drop * np.minimum(1, t / dur))
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 14)
    n = filt(np.random.default_rng(seed).standard_normal(len(t)), 'band', [300, 2500], 2) * np.exp(-t * 90) * click
    return body + n


# ---------- build ----------
def main():
    os.makedirs(OUT, exist_ok=True)

    # Ambience bed: techiew's drone, darkened and made loop-safe.
    amb = load('ambient_horror.ogg', 2)
    amb = filt(amb, 'low', 5200, 2)
    save('amb_drone', norm(loop_xfade(amb, 1.5), 0.7), q=3)

    # Fluorescent/electrical hum: 60 Hz harmonics with slow beating, 8 s seamless loop.
    t = t_(8)
    hum = sum(a * np.sin(2 * np.pi * f * t + p) for f, a, p in
              [(60, 0.5, 0), (120, 0.9, 1), (180, 0.35, 2), (240, 0.25, 0.5), (360, 0.12, 0.2), (480, 0.05, 1.3)])
    hum *= 1 + 0.15 * np.sin(2 * np.pi * 0.25 * t)
    buzz = filt(pink(len(t), 5), 'band', [1800, 6000], 2) * 0.06 * (1 + np.sin(2 * np.pi * 120 * t)) / 2
    save('amb_hum', norm(hum + buzz, 0.5), q=2)

    # Tape hiss for the monitor, 6 s loop.
    hiss = filt(pink(int(6 * SR), 7), 'high', 2500, 2)
    save('amb_hiss', norm(loop_xfade(np.concatenate([hiss, hiss[:int(0.3 * SR)]]), 0.3), 0.35), q=2)

    # Camera switch: a muffled multiplexer relay, "tk-tk", with a breath of tape hiss.
    # Soft and low so it can be heard a hundred times a night without grating.
    t = t_(0.16)
    tail = filt(rng.standard_normal(len(t)), 'band', [300, 2400], 2) * np.exp(-t * 32) * 0.18
    relay = mix((0, thud(1100, 0.012, 0, 0.9, 21)), (0.034, thud(800, 0.014, 0, 0.7, 22) * 0.55))
    sw = filt(mix((0, relay), (0.006, tail), length=len(t)), 'low', 3200, 2)
    save('switch', norm(fade(sw, 0.001, 0.05), 0.4))

    # Interference: a short wash of analogue snow (glitches, corrected reports).
    t = t_(0.3)
    snow = filt(rng.standard_normal(len(t)), 'band', [400, 4500], 2) * np.exp(-t * 10)
    save('static', norm(fade(snow, 0.01, 0.08), 0.45))

    # Long static for signal loss / death transition.
    t = t_(1.8)
    snow = filt(rng.standard_normal(len(t)), 'band', [400, 8000], 2)
    sweep = np.linspace(1, 0, len(t)) ** 1.5
    save('static_long', norm(fade(snow * (0.3 + 0.7 * sweep), 0.005, 0.4), 0.55))

    # Console relay click (UI hover/press).
    c = mix((0, thud(2400, 0.015, 0, 1.5, 3)), (0.018, thud(1900, 0.012, 0, 1.0, 4) * 0.6))
    save('click', norm(filt(c, 'high', 500, 2), 0.5))

    # Report accepted: heavy stamp/relay clunk.  Report rejected: low mains buzz.
    save('stamp', norm(reverb(mix((0, thud(85, 0.4, 0.4, 0.8, 5)), (0, thud(2200, 0.02, 0, 1, 6) * 0.4)), 0.4, 0.2, 2500, 2), 0.8))
    t = t_(0.45)
    bz = np.sign(np.sin(2 * np.pi * 110 * t)) * 0.5 + np.sign(np.sin(2 * np.pi * 116.5 * t)) * 0.5
    save('buzz', norm(fade(filt(bz, 'low', 900, 2) * env_adsr(len(t), 0.005, 0.05, 0.8, 0.12), 0.002, 0.05), 0.45))

    # Breaker: big clunk, then the building's hum swelling back.
    t = t_(2.2)
    swell = sum(np.sin(2 * np.pi * f * t) * a for f, a in [(60, 0.6), (120, 1), (180, 0.3)]) * np.minimum(1, t / 1.4) * np.exp(-np.maximum(0, t - 1.4) * 3)
    save('breaker', norm(reverb(mix((0, thud(60, 0.5, 0.3, 1.2, 7)), (0.05, thud(1500, 0.03, 0, 1.4, 8) * 0.6), (0.1, swell * 0.25)), 1.2, 0.3, 3000, 3), 0.85))

    # Footsteps (GboxMikeFozzy): level-matched, with a touch of hallway.
    steps = []
    for i in range(1, 7):
        s = load(f'0{i}-footstep.ogg')
        s = norm(reverb(s, 0.7, 0.18, 3500, 10 + i), 0.75)
        save(f'step{i}', fade(s, 0.001, 0.03))
        steps.append(s)

    # The Patient's steps: the same recordings slowed and heavier, in a long tiled corridor.
    for i, s in enumerate(steps[2:5], 1):
        h = filt(resample_rate(s, 0.7), 'low', 2200, 2)
        save(f'stalk{i}', norm(fade(reverb(h, 2.2, 0.45, 2400, 20 + i), 0.001, 0.3), 0.8))

    # Door (Oiboo) and a slowed-down version that becomes a long metallic groan.
    door = load('door_open.wav')
    door = door[np.argmax(np.abs(door) > 0.004):]
    save('door', norm(fade(reverb(door, 1.2, 0.25, 4000, 30), 0.005, 0.3), 0.8))
    groan = filt(resample_rate(door, 0.42), 'band', [70, 2600], 2)
    save('groan', norm(fade(reverb(groan, 3.0, 0.5, 2000, 31), 0.2, 1.0), 0.75))

    # Dread swell: the groan reversed into a reverb tail (rises to a cut-off).
    sw = reverb(groan[:int(3.5 * SR)], 3.0, 0.8, 1800, 32)[::-1]
    save('swell', norm(fade(filt(sw, 'low', 1600, 2), 0.3, 0.06), 0.7))

    # Three knocks on a heavy wooden door.
    def knock(seed):
        t = t_(0.25)
        body = np.sin(2 * np.pi * 105 * t) * np.exp(-t * 28) + np.sin(2 * np.pi * 173 * t) * np.exp(-t * 40) * 0.5
        hit = filt(np.random.default_rng(seed).standard_normal(len(t)), 'band', [150, 1600], 2) * np.exp(-t * 70)
        return body + hit * 0.9
    kn = mix((0, knock(40)), (0.52, knock(41)), (1.02, knock(42) * 1.1), length=int(2.2 * SR))
    save('knock', norm(reverb(kn, 0.9, 0.3, 2500, 33), 0.9))

    # Desk phone, 1998 analogue bell heard across the room: one ring (2 s) + tail.
    t = t_(2.0)
    strike = (np.sin(2 * np.pi * 20 * t) > 0).astype(float)
    bell = sum(np.sin(2 * np.pi * f * t) * a for f, a in [(880, 1), (2430, 0.45), (4750, 0.2), (1020, 0.6)])
    ring = bell * filt(strike, 'low', 120, 1) * env_adsr(len(t), 0.01, 0.1, 0.9, 0.1)
    ring = filt(ring, 'band', [500, 5000], 2)
    save('phone', norm(reverb(ring, 1.0, 0.3, 4500, 34), 0.6))

    # Intercom open: squelch + carrier hiss + click.
    t = t_(0.7)
    sq = filt(rng.standard_normal(len(t)), 'band', [900, 3200], 2) * env_adsr(len(t), 0.005, 0.1, 0.5, 0.2)
    sq *= 0.7 + 0.3 * np.sin(2 * np.pi * 31 * t)
    save('intercom', norm(mix((0, thud(2600, 0.02, 0, 1.2, 9) * 0.6), (0.02, sq)), 0.55))

    # Breathing just behind a microphone: shaped noise, inhale/exhale, 2 cycles = seamless loop.
    cyc = []
    for i, (inh, exh) in enumerate([(1.3, 1.9), (1.2, 2.1)]):
        a = filt(pink(int(inh * SR), 50 + i), 'band', [500, 2600], 2) * np.sin(np.linspace(0, np.pi, int(inh * SR))) ** 2
        b = filt(pink(int(exh * SR), 60 + i), 'band', [250, 1500], 2) * np.sin(np.linspace(0, np.pi, int(exh * SR))) ** 1.5
        gap = np.zeros(int(0.25 * SR))
        cyc += [a * 0.8, gap, b, gap * 2]
    br = np.concatenate(cyc)
    br *= 1 + 0.25 * np.sign(np.sin(2 * np.pi * 9 * t_(len(br) / SR))) * filt(rng.standard_normal(len(br)), 'low', 30, 1)
    save('breath', norm(br, 0.5))

    # Distant wail through the pipes: WuxiaScrub's scream at half speed, filtered and far away.
    scream = load('screams_0.ogg')
    w = resample_rate(scream[int(0.0 * SR):int(2.6 * SR)], 0.5)
    w = filt(w, 'band', [180, 1100], 2)
    save('wail', norm(fade(reverb(w, 3.5, 0.7, 1500, 35), 0.6, 1.5), 0.55))

    # Heartbeat: lub-dub at 60 bpm (1 s loop; playback rate raises tempo).
    hb = mix((0.0, thud(52, 0.22, 0.4, 0.05, 11)), (0.24, thud(46, 0.2, 0.4, 0.03, 12) * 0.7), length=SR)
    save('heart', norm(filt(hb, 'low', 180, 2), 0.85))

    # Jumpscare: ready-made recordings from bart's "25 spooky sound effects" (CC-BY 3.0),
    # only trimmed, levelled and faded. scream2.wav starts 0.25 s in so it hits at full
    # force on the first frame; doorslam.wav lands on the same frame as the impact.
    import zipfile
    with zipfile.ZipFile(fetch('spookysounds.zip')) as z:
        for member in ('scream2.wav', 'doorslam.wav'):
            dest = os.path.join(CACHE, 'spooky_' + member)
            if not os.path.exists(dest):
                with open(dest, 'wb') as f:
                    f.write(z.read(member))
    # Cut at 1.5 s: the scream dies with the camera feed, where the static takes over.
    scream_full = fade(load('spooky_scream2.wav')[int(0.25 * SR):int(1.75 * SR)], 0.003, 0.25)
    slam = load('spooky_doorslam.wav')
    st = mix((0, norm(scream_full, 0.95)), (0, norm(slam, 0.45)))
    save('stinger', norm(st, 0.98))

    # Night survived: the hum cuts out, a distant door, then nothing. Six-o'clock bell.
    t = t_(4.0)
    bell = sum(np.sin(2 * np.pi * f * t) * a * np.exp(-t * d) for f, a, d in [(392, 1, 0.9), (784, 0.4, 1.4), (1176, 0.25, 2.0), (523.3, 0.3, 1.1)])
    save('dawn', norm(reverb(bell * env_adsr(len(t), 0.004, 0.1, 1, 0.5), 2.5, 0.4, 3000, 37), 0.55))


if __name__ == '__main__':
    main()
