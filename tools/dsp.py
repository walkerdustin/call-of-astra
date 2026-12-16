"""Shared audio primitives for the Kestrel, the range and the five-second cue.
All signal generation and rendering run offline. No external sample packs.
"""

import math
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy import signal

RATE = 48000
TAU = math.tau
rng = np.random.default_rng(8149)
destination = Path("public/audio")
destination.mkdir(parents=True, exist_ok=True)
work = Path(".work")
work.mkdir(exist_ok=True)


def seconds(n):
    return np.arange(round(RATE * n)) / RATE


def stereo(n):
    return np.zeros((round(RATE * n), 2))


def tone(freq, t, offset=0):
    return np.sin(TAU * freq * t + offset)


def sine(freq, offset=0):
    return np.sin(TAU * np.cumsum(freq) / RATE + offset)


def envelope(t, rise, decay, start=0):
    dt = np.maximum(0, t - start)
    return (1 - np.exp(-dt / rise)) * np.exp(-dt / decay)


def window(t, a, b, attack, release):
    return np.clip((t - a) / attack, 0, 1) * np.clip((b - t) / release, 0, 1)


def noise(t):
    return rng.standard_normal(len(t))


def filter_signal(x, freq, kind, order=3):
    return signal.sosfilt(signal.butter(order, freq, kind, fs=RATE, output="sos"), x, axis=0)


def low(x, hz, order=3):
    return filter_signal(x, hz, "lowpass", order)


def high(x, hz, order=3):
    return filter_signal(x, hz, "highpass", order)


def band(x, lo, hi, order=3):
    return filter_signal(x, [lo, hi], "bandpass", order)


def norm(x, level=1):
    return level * x / max(1e-8, np.max(np.abs(x)))


def rms(x):
    return np.sqrt(np.mean(np.square(x)))


def color(t, lo, hi):
    n = band(noise(t), lo, hi)
    return n / max(0.0001, rms(n))


def pan(x, p):
    return x[:, None] * np.sqrt([1.0 - p, 1.0 + p])


def place(y, x, at=0, gain=1, side=0):
    if len(x.shape) == 1 and len(y.shape) == 2:
        x = pan(x, side)
    start = round(at * RATE)
    if start < 0:
        x = x[-start:]
        start = 0
    count = min(len(x), len(y) - start)
    if count > 0:
        y[start : start + count] += x[:count] * gain


def respeed(x, rate):
    return signal.resample_poly(x, 100, round(100 * rate), axis=0)


def hall():
    # Early arrivals and a damped stereo tail for the exposed deck.
    t = seconds(1.34)
    ir = stereo(1.34)
    for i, channel in enumerate(ir.T):
        for d, a in [
            (0.014, 0.22),
            (0.021, 0.18),
            (0.036, 0.265),
            (0.048, 0.205),
            (0.072, 0.16),
            (0.112, 0.127),
            (0.184, 0.057),
        ]:
            channel[int(RATE * (d + rng.uniform(-0.0021, 0.0021)))] = a * (1 if rng.random() > 0.4 else -1)
        n = noise(t)
        start = window(t, 0.042, 1.34, 0.026, 0.153)
        channel += (
            0.012 * color(t, 130, 1650) * np.exp(-t * 5.61) + 0.004 * high(n, 1250) * np.exp(-t * 8.224)
        ) * start
    return band(ir, 68, 6170, 2)


IR = hall()


def room(x, amount=0.29, dry=1.0):
    mono = x if x.ndim == 1 else np.mean(x, axis=1)
    if x.ndim == 1:
        x = pan(x, 0.0)
    rv = signal.oaconvolve(mono[:, None], IR, axes=0)[: len(x)]
    return dry * x + amount * rv


def tail(x, end=0.031, fade=0.0001):
    k = min(len(x), int(fade * RATE))
    if k:
        x[:k] *= np.linspace(0, 1, k).reshape((-1,) + (1,) * (x.ndim - 1))
    k = min(len(x), int(end * RATE))
    if k:
        x[-k:] *= np.linspace(1, 0, k).reshape((-1,) + (1,) * (x.ndim - 1))
    return x


def loop(x, length, cross=0.384):
    n, k = round(RATE * length), round(RATE * cross)
    final = x[:n].copy()
    blend = np.linspace(0, 1, k).reshape((-1,) + (1,) * (x.ndim - 1))
    final[:k] = x[:k] * blend + x[n : n + k] * (1.0 - blend)
    return final


bank = {}


def save(name, x, level=0.86, end=0.038, mild=0.64, mono=False):
    x = high(x, 26, 2)
    if mild:
        x = np.tanh(norm(x, 1 + mild))
    if mono and x.ndim == 2:
        x = x.mean(axis=1)
    x = norm(x, level)
    if end:
        x = tail(x, end)
    # The Windows Vorbis backend allocates temporary space per input block.
    with sf.SoundFile(
        destination / (name + ".ogg"),
        "w",
        RATE,
        1 if x.ndim == 1 else 2,
        format="OGG",
        subtype="VORBIS",
        compression_level=0.32,
    ) as f:
        for i in range(0, len(x), 8192):
            f.write(x[i : i + 8192])
    bank[name] = x
    return x


def thunk(t, f=120.0, span=145.0, leave=0.043):
    return sine(f + span * np.exp(-t / 0.0087)) * envelope(t, 0.00074, leave)


def clink(t, base=760, decay=0.038):
    x = sum(
        tone(base * q * rng.uniform(0.967, 1.038), t, rng.uniform(0.0, 6.28))
        * a
        * np.exp(-t / (decay / q**0.43))
        for q, a in [(1, 0.84), (1.469, 0.54), (2.32, 0.44), (3.053, 0.42), (4.323, 0.19), (6.994, 0.143)]
    )
    return x * (1.0 - np.exp(-t / 0.00014))


def contact(t, base=577, length=0.011):
    click = color(t, 864, 8542) * envelope(t, 0.000067, length)
    return (
        click * 0.261 + clink(t, base, length * 1.71) * 0.4 + thunk(t, base * 0.447, 365, length * 0.843) * 0.92
    )


def motion(duration, f0, f1, air=1.0, peak=0.5):
    t = seconds(duration)
    sh = np.sin(np.pi * t / duration) ** 1.35
    freq = np.interp(t, [0, duration * peak, duration], [f0, (f0 + f1) * 0.52, f1])
    grain = low(noise(t), 26, 2)
    base = sine(freq * (1 + grain * 0.421))
    edge = sine(freq * 1.995 + 0.4) * 0.23 + sine(freq * 0.48) * 0.24
    return ((base + edge) * 0.6 + air * color(t, 141, 1482) * 0.217 + color(t, 2322, 7328) * 0.047) * sh


def fly(seconds_long=1.0, approach=0.62, start=321, side=1):
    t = seconds(seconds_long)
    distance = (t - approach * seconds_long) / seconds_long
    hz = start * (1.15 - 0.69 * np.tanh(distance * 10))
    mod = np.cumsum(hz) / RATE * TAU
    w = 0.5 + 0.34 * np.sin(mod * 0.198) + 0.16 * np.sin(mod * 0.39)
    x = np.tanh(np.sin(mod) * 1.612 + np.sin(mod * 1.838) * 0.482 + np.sin(mod * 0.493) * 0.613)
    air = w * color(t, 120, 870) * 0.63 + color(t, 4200, 13452) * 0.047
    mix = (x * 0.66 + air) * np.exp(-abs(distance) * 6.51)
    mix += color(t, 44, 222) * np.exp(-np.square(distance * 11.01)) * 0.88
    pan_curve = np.tanh(-distance * 4.851) * 0.79 * side
    return tail(np.column_stack((mix * np.sqrt(1.0 - pan_curve), mix * np.sqrt(1.0 + pan_curve))), 0.127, 0.074)
