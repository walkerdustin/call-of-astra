"""Print the game's effects, ambience, score and a frame-synchronous 5s master.
Run from the root with the packages in requirements.txt, after voices.ps1.
"""

import numpy as np
import soundfile as sf
from dsp import (
    RATE,
    TAU,
    band,
    bank,
    clink,
    color,
    contact,
    envelope,
    fly,
    high,
    loop,
    low,
    motion,
    noise,
    norm,
    place,
    respeed,
    rms,
    rng,
    room,
    save,
    seconds,
    sine,
    stereo,
    tail,
    thunk,
    tone,
    window,
    work,
)
from scipy import signal


def pulse(i):
    # A short, dry rip over a descending transformer note. Air and early
    # reflections ring out well past the next trigger.
    t = seconds(1.093)
    v = rng.uniform(0.91, 1.08)
    bass = sine(v * (67 + 278 * np.exp(-t / 0.008) + 60 * np.exp(-t / 0.054)))
    sub = sine(v * (44 + 50 * np.exp(-t / 0.058))) * envelope(t, 0.011, 0.094)
    pressure = 0.61 * color(t, 78, 398) * envelope(t, 0.0013, 0.064)
    pressure += 0.47 * color(t, 354, 1327) * envelope(t, 0.00034, 0.027)
    snap = 0.448 * color(t, 1220, 6288) * envelope(t, 0.000087, 0.018)
    snap += 0.178 * color(t, 4831, 14860) * envelope(t, 0.00012, 0.021)
    snap += 0.228 * color(t, 1471, 6198) * envelope(t, 0.0002, 0.0068, 0.012)
    carrier = sine(v * (341 + 3249 * np.exp(-t / 0.016)))
    zipline = carrier * envelope(t, 0.0014, 0.029) * 0.323
    zipline += sine(v * (2098 + 821 * np.exp(-t / 0.041))) * envelope(t, 0.007, 0.072) * 0.067
    x = np.tanh(1.89 * (bass * envelope(t, 0.00064, 0.051) + pressure + snap + zipline))
    x += low(sub * 1.418, 113) + 0.23 * high(snap, 2860)
    place(x, contact(seconds(0.119), 1059, 0.005), 0.0014, 0.376)
    place(x, contact(seconds(0.12), 454, 0.008), 0.047, 0.36)
    place(x, clink(seconds(0.293), 1118, 0.057), 0.051, 0.111)
    x = room(x, 0.37)
    for position in (-1, 1):
        m = color(t, 91, 468) * 0.274 + color(t, 477, 4413) * 0.071
        place(x, m * envelope(t, 0.004, 0.094), rng.uniform(0.027, 0.051), 0.8, 0.891 * position)
    return save("pulse" + str(i), x, 0.93, 0.051, 0.056)


def burst():
    t = seconds(1.775)
    wave = thunk(t, 38, 311, 0.187) + 0.64 * thunk(t, 72, 510, 0.081)
    wave += color(t, 38, 199) * envelope(t, 0.003, 0.198) * 0.821
    wave += color(t, 288, 1287) * envelope(t, 0.0005, 0.108) * 0.39
    wave += color(t, 1631, 8822) * envelope(t, 0.0014, 0.066) * 0.28
    wave += color(t, 69, 443) * envelope(t, 0.0024, 0.105, 0.061) * 0.417
    x = room(np.tanh(wave * 1.73), 0.52)
    for i in range(34):
        at = 0.027 + rng.exponential(0.164)
        b = rng.uniform(552, 1921)
        side = rng.uniform(-0.951, 0.951)
        size = rng.uniform(0.027, 0.119)
        y = clink(seconds(0.42), b, size)
        y += contact(seconds(0.42), b, 0.003) * 0.924
        place(x, y, at, 0.229 * np.exp(-at * 2.7), side)
        if i % 4 == 0:
            place(x, y, at + 0.26, 0.068, side)
    save("burst", x, 0.9, 0.153, 0.401)
    for i in range(3):
        t = seconds(0.648)
        x = contact(t, 295 + 37 * i, 0.014)
        x += 0.193 * color(t, 780, 4305) * envelope(t, 0.001, 0.079)
        for j in range(12):
            place(
                x,
                contact(seconds(0.14), rng.uniform(371, 1943), rng.uniform(0.003, 0.019)),
                rng.exponential(0.052),
                0.268,
            )
        save("chip" + str(i), room(x, 0.39), 0.789)
    t = seconds(0.31)
    x = contact(t, 711, 0.007) * 0.669
    x += color(t, 2167, 7771) * envelope(t, 0.00044, 0.012) * 0.51 + thunk(t, 224, 777, 0.021)
    save("hit", x, 0.85, mono=True)
    t = seconds(0.65)
    y = clink(t, 981, 0.068) * 0.252
    y += sine(355 + 1833 * np.exp(-t / 0.009)) * envelope(t, 0.00015, 0.023) * 0.654
    y += 0.65 * thunk(t, 128, 325, 0.068)
    for j in [0, 0.013, 0.028]:
        place(y, contact(seconds(0.175), 814, 0.006), j, 0.67)
    y += color(t, 2891, 6181) * envelope(t, 0.00094, 0.016) * 0.332
    save("kill", room(y, 0.22), 0.9)
    z = (
        tone(1479.98, t) * envelope(t, 0.0014, 0.063)
        + tone(2217.46, t) * envelope(t, 0.002, 0.078, 0.046) * 0.795
    )
    z += tone(369.994, t) * envelope(t, 0.003, 0.083, 0.01) * 0.48
    save("core", room(z, 0.35), 0.784)


def movement():
    for i in range(5):
        t = seconds(0.664)
        k = rng.uniform(0.86, 1.23)
        boot = thunk(t, 84 * k, 137, 0.044) * 0.995 + color(t, 65, 161) * envelope(t, 0.0024, 0.056) * 0.61
        boot += color(t, 237, 894) * envelope(t, 0.001, 0.041, 0.002) * 0.501
        boot += color(t, 2213, 6230) * envelope(t, 0.002, 0.039) * 0.157
        boot += 0.36 * color(t, 310, 1724) * envelope(t, 0.004, 0.033, rng.uniform(0.037, 0.067))
        boot += 0.076 * color(t, 1926, 6531) * np.exp(-np.square((t - 0.155) / 0.063))
        for _ in range(11):
            place(boot, contact(seconds(0.054), rng.uniform(352, 1831), 0.003), rng.uniform(0.022, 0.14), 0.125)
        save("foot" + str(i), room(boot, 0.304), 0.894)
    t = seconds(0.698)
    save(
        "land",
        room(thunk(t, 55, 107, 0.081) + thunk(t, 97, 46, 0.068) + contact(t, 273, 0.043) * 0.44, 0.344),
        0.834,
    )

    def cloth(t, width):
        flutter = 0.5 + np.abs(low(noise(t), 49)) * 10
        x = flutter * (color(t, 576, 1425) * 0.49 + color(t, 1924, 8156) * 0.24 + 0.61 * color(t, 189, 542))
        return x * np.sin(np.pi * np.minimum(1, t / width)) ** 1.8

    for name, length, rev in [("up", 0.211, False), ("down", 0.186, True), ("inspect", 0.353, False)]:
        t = seconds(length + 0.231)
        x = cloth(t, length) * 0.527
        place(x, contact(seconds(0.129), 555, 0.012), 0.019 if rev else length * 0.72, 0.818)
        place(x, contact(seconds(0.117), 821, 0.006), 0.047 if rev else length * 0.81, 0.319)
        x += thunk(t, 94, 105, 0.077) * 0.51
        save(name, room(x, 0.145), 0.83)
    for name, b, weight in [
        ("swap", 659, 0.66),
        ("empty", 338, 0.97),
        ("seal", 481, 1.31),
        ("ready", 901, 0.749),
    ]:
        t = seconds(0.699)
        x = contact(t, b, 0.011) * 1.031
        place(x, contact(seconds(0.2), b * 0.713, 0.012), 0.037, 0.789)
        x += weight * thunk(t, 131, 213, 0.049)
        if name == "empty":
            place(x, motion(0.186, 743, 129, 2.1), -0.013, 0.292)
            place(x, cloth(seconds(0.369), 0.345), 0.011, 0.347)
            place(x, clink(seconds(0.351), 632, 0.056), 0.067, 0.326)
            place(x, contact(seconds(0.15), 458, 0.017), 0.386, 0.649)
        elif name == "seal":
            place(x, contact(seconds(0.214), 247, 0.023), 0.013, 1.059)
            place(x, clink(seconds(0.21), 1004, 0.039), 0.069, 0.322)
            place(x, motion(0.179, 389, 838, 1.4), 0.009, 0.276)
        elif name == "ready":
            x += sine(657 + 257 * np.exp(-t / 0.026)) * envelope(t, 0.014, 0.032)
            x += tone(1318, t) * envelope(t, 0.006, 0.071, 0.047) * 0.291
            place(x, cloth(seconds(0.229), 0.218), 0.006, 0.409)
        else:
            place(x, cloth(seconds(0.178), 0.175), 0.007, 0.227)
            place(x, contact(seconds(0.22), 484, 0.008), 0.164, 0.454)
        save(name, room(x, 0.237), 0.862)


def environment():
    t = seconds(13.0)
    x = stereo(13)
    for i, ch in enumerate(x.T):
        speed = 0.55 + 0.19 * tone(0.29 + i * 0.03, t) + 0.12 * tone(0.514 + i * 0.056, t, 0.192)
        swell = 0.5 + 0.3 * tone(0.142, t + 1.22 * i - 0.315)
        ch += color(t, 64, 273) * 0.446 + color(t, 132, 1052) * 0.217 * speed
        ch += color(t, 1038, 8711) * 0.063 * speed + color(t, 46, 87) * swell * 0.641
        ch += sine(323 + 5 * tone(0.187, t) * swell) * 0.047 * swell
        ch += sine(144 + 1.1 * tone(0.37, t, 1.544)) * 0.115
        ch += tone(72, t, 0.82 * i) * 0.265 + tone(216, t) * 0.034
    for i in range(28):
        at = rng.uniform(0.3, 12.0)
        side = rng.uniform(-1, 1)
        place(
            x,
            room(clink(seconds(1.22), rng.uniform(193, 1244), 0.197), 0.817, 0.421),
            at,
            rng.uniform(0.084, 0.217),
            side,
        )
    place(x, room(fly(3.2, 0.39, 138), 0.512), 2.564, 0.457)
    place(x, room(fly(2.31, 0.629, 229, -1), 0.539), 8.52, 0.234)
    save("deck", loop(x, 12), 0.71, 0, 0.03)
    t = seconds(4.795)
    f = 226 + 21 * tone(1.243, t) + 9 * tone(0.731, t) + 4 * tone(1.913, t) + low(noise(t), 17) * 22
    a = np.cumsum(f) * TAU / RATE
    y = (0.671 + np.sin(0.263 * a) * 0.221) * (
        0.673 * np.sin(a) + 0.342 * np.sin(a * 1.999) + 0.211 * np.sin(a * 3.018) + np.sin(a * 0.501) * 0.412
    )
    y += color(t, 117, 543) * 0.269 + color(t, 1300, 3728) * 0.092
    y += color(t, 71, 258) * (0.1 + 0.4 * np.abs(np.sin(0.131 * a)))
    save("rotor", loop(y, 4.32), 0.646, 0, 0.08, True)
    y = stereo(1.332)
    place(y, fly(1.171, 0.507, 261, -1), 0, 0.856)
    place(y, motion(0.263, 181, 737, 1.1), 0, 0.567)
    place(y, contact(seconds(0.278), 345, 0.029), 0.043, 0.739)
    save("lift", room(y, 0.39), 0.83)


def interface():
    for name, pairs, style in [
        ("nav", [(0, 1318, 0.022)], 0.086),
        ("accept", [(0, 311, 0.066), (0.043, 622, 0.063), (0.105, 932, 0.047)], 0.326),
        ("clear", [(0, 622, 0.055), (0.082, 932, 0.126)], 0.177),
        ("wave", [(0, 311, 0.043), (0.074, 311, 0.054), (0.133, 466, 0.101)], 0.179),
        (
            "finish",
            [
                (0, 311, 0.288),
                (0.127, 466, 0.293),
                (0.256, 622, 0.394),
                (0.511, 932, 0.603),
                (0.513, 1244, 0.411),
            ],
            1.303,
        ),
    ]:
        t = seconds(style + 0.388)
        x = contact(t, 420, 0.013) * 0.556
        for start, f, span in pairs:
            k = envelope(t, 0.0013, span, start)
            x += k * (tone(f, t) + 0.253 * tone(2.001 * f, t) + 0.166 * tone(3.01 * f, t))
        if name == "finish":
            x += thunk(t, 62, 233, 0.423) * 1.561 + 0.185 * color(t, 292, 4192) * envelope(t, 0.001, 0.311)
        save(name, room(x, 0.274), 0.79)


def voice(name):
    x, sr = sf.read(work / (name + ".wav"))
    indices = np.flatnonzero(abs(x) > 0.003)
    x = x[max(0, indices[0] - 220) : indices[-1] + 220]
    x = norm(signal.resample_poly(x, RATE, sr))
    x = tail(respeed(x, 0.942), 0.014, 0.003)
    y = stereo(len(x) / RATE + 0.449)
    t = seconds(len(y) / RATE)
    z = np.zeros_like(t)
    place(z, x, 0.035)
    z = high(np.tanh(z * 2.7), 309) + 0.216 * z
    gated = window(t, 0.028, len(x) / RATE + 0.082, 0.01, 0.031)
    z = z * (1 + 0.127 * tone(51, t) + 0.055 * tone(212, t))
    z += gated * color(t, 1126, 4486) * 0.024
    z += tone(1898, t) * envelope(t, 0.00071, 0.018, 0.001) * 0.32
    z += color(t, 1612, 9587) * envelope(t, 0.0007, 0.009, len(x) / RATE + 0.015) * 0.273
    place(y, low(z, 3990), 0, 0.87)
    place(y, band(z, 342, 2164), 0.042, 0.17, -0.66)
    place(y, band(z, 299, 1894), 0.071, 0.149, 0.67)
    save("pa-" + name, room(y, 0.448), 0.837, 0.067, 0.223)


def horn(freq, duration, fall=1.0, attack=0.015):
    t = seconds(duration)
    y = stereo(duration)
    for i, c in enumerate(y.T):
        f = freq * (1.006 - 0.012 * i) * fall ** (t / duration)
        f = f * (1 + 0.417 * np.exp(-t / 0.063) + 0.009 * tone(3.36, t))
        phase = TAU * np.cumsum(f) / RATE
        a = (
            np.sin(phase)
            + 0.61 * np.sin(phase * 1.996)
            + 0.29 * np.sin(phase * 3.012)
            + 0.238 * np.sin(phase * 6.015)
        )
        b = np.sin(phase * 0.5) + 0.57 * np.sin(phase * 4.997 + 3.26 * np.sin(phase * 1.023))
        synth = low(np.tanh(2.381 * a + 1.23 * b), 1651)
        fundamental = sine(freq / 2 * fall ** (t / duration))
        env = window(t, 0, duration, attack, duration * 0.438) * np.exp(-0.483 * t)
        c += ((synth + 0.891 * fundamental) * 0.686 + color(t, 64, 241) * 0.119) * env
        c += color(t, 188, 2948) * 0.119 * envelope(t, 0.001, 0.231)
    return room(y, 0.282)


def anthem():
    # 120 bpm, 16 bars. The staggered attacks circulate across the stereo field.
    y = stereo(34)
    t = seconds(0.42)
    kick = thunk(t, 51.58, 278, 0.08) + 0.15 * color(t, 934, 8321) * envelope(t, 0.0002, 0.006)
    snare = thunk(t, 184.87, 39, 0.047) * 0.674 + color(t, 153, 5182) * envelope(t, 0.0033, 0.062) * 0.482
    snare = room(np.tanh(snare * 2.7), 0.341)
    hats = []
    for j in range(5):
        h = color(t, 4521, 14873) * envelope(t, 0.001, rng.uniform(0.012, 0.036))
        hats.append(0.34 * h + clink(t, 3231, 0.025) * 0.31)
    for bar, root in enumerate([0, 0, 0, 1, 0, 0, -5, 1, 0, 0, 0, 1, 0, 0, -5, 1]):
        start = bar * 2
        f = 38.89 * 2 ** (root / 12)
        i = bar % 4
        if not i or i == 3:
            place(y, horn(2 * f, 1.976, 0.996, 0.295), start, 0.295)
        a = seconds(2.065)
        # Low distorted oscillator opens up on each downbeat.
        notes = TAU * a * f
        clip = np.tanh(0.94 * np.sin(notes) + np.sin(notes * 2.001) * 0.415 + 0.176 * np.sin(notes * 3.006))
        bass = clip * (0.681 + 0.219 * np.cos(TAU * 4 * a)) * window(a, 0, 2.053, 0.046, 0.138)
        place(y, bass, start, 0.72)
        for j in range(16):
            step = start + j / 8
            if j in ([0, 3, 7, 10, 14] if i != 3 else [0, 5, 8, 11, 13, 15]):
                place(y, kick, step, 1.461)
            if j in ([4, 12] if bar % 8 > 3 else [8]):
                place(y, snare, step, 0.557)
                place(y, bank["chip0"], step + 0.025, 0.211)
            if j % 2 == 0 or (bar > 6 and j % 5 == 1):
                place(y, hats[(i + j) % 5], step, 0.205 if j % 4 else 0.342, np.sin(j) * 0.41)
            octave = 4 if j % 4 else 8
            trans = [0, 12, 0, 7, 0, 0, 12, 13][(j + 4 * i) % 8] if j % 2 == 1 else 0
            freq = f * octave * 2 ** (trans / 12)
            gate = envelope(t, 0.0018, [0.064, 0.024, 0.044, 0.058][(j + 3 * i) % 4])
            note = np.tanh(tone(freq, t) * 1.2 + tone(freq * 2.02, t) * 0.591 + tone(freq * 3.001, t) * 0.251)
            p = note * gate + 0.091 * high(contact(t, 1311, 0.007), 1240)
            place(y, p, step, 0.244 if j % 2 == 0 else 0.233, 0.35 * np.sin(step * 4.711))
            place(y, p, step + 0.375, 0.119, 0.351 * np.cos(step * 4.711))
            place(y, p, step + 0.75, 0.061, -0.38)
        if i == 3:
            place(y, motion(0.769, 62, 773, 1.6), start + 1.211, 0.148)
        if bar in (2, 6, 9, 13):
            place(y, fly(1.47, 0.582, 153, 1), start + 0.543, 0.188)
    duration = RATE * 32
    y[: len(y) - duration] += y[duration:]
    save("score", room(y[:duration], 0.108), 0.798, 0, 0.37)


def trailer():
    # Each strike lines up with Director. The rising ostinato is cut off
    # before the Kestrel pulse so the blast lands out of near-silence.
    y = stereo(5)
    t = seconds(5)

    def layer(x, at=0, gain=1, side=0):
        place(y, bank[x] if isinstance(x, str) else x, at, gain, side)

    def boom(at, f, g):
        t = seconds(1.54)
        x = thunk(t, f, 185, 0.214) + 0.419 * color(t, 36, 101) * envelope(t, 0.003, 0.138)
        x += 0.268 * color(t, 604, 3833) * envelope(t, 0.00081, 0.068)
        layer(room(x, 0.381), at, g)

    # The iris takes power.
    layer("deck", -1, 0.227)
    layer(motion(0.447, 96, 964, 2.217), -0.044, 0.326)
    layer("swap", 0.065, 0.375, -0.24)
    layer("ready", 0.211, 0.38)
    layer("seal", 0.307, 0.702)
    layer("kill", 0.332, 0.514)
    layer("core", 0.457, 0.256)
    layer(horn(77.782, 1.721, 0.786), 0.456, 0.59)
    boom(0.464, 49, 0.811)
    layer(respeed(bank["burst"], 0.79), 0.472, 0.462)
    layer(motion(0.57, 1467, 471, 0.148), 0.286, 0.157)
    # Release from the cradle.
    layer(fly(0.814, 0.483, 178, -1), 0.638, 0.519)
    layer(respeed(bank["seal"], 0.714), 1.05, 0.924)
    boom(1.051, 62, 0.935)
    layer(motion(0.573, 144, 859, 1.49), 1.027, 0.417)
    layer("empty", 1.125, 0.48, 0.344)
    for i in range(2):
        layer(respeed(bank["chip" + str(i)], 0.83), 1.431 + i * 0.039, 0.555, -0.619 + i * 1.238)
    layer("seal", 1.439, 0.681)
    layer("up", 1.51, 0.294)
    layer(respeed(bank["rotor"], 1.104), 1.032, 0.379)
    layer(horn(116.54, 1.711, 0.786), 1.453, 0.63)
    boom(1.466, 58.0, 0.737)
    layer(motion(1.078, 113, 488, 2.32), 1.37, 0.412)
    layer(fly(1.28, 0.633, 212), 1.384, 0.939)
    # Two depth passes and a short accelerating pulse.
    layer(horn(82.407, 1.504, 0.935), 2.234, 0.644)
    boom(2.234, 40, 0.752)
    for i, at in enumerate([2.232, 2.531, 2.813, 3.051, 3.233, 3.364]):
        a = seconds(0.317)
        x = np.tanh(1.622 * thunk(a, 78 + i * 13, 82, 0.072) + 0.225 * contact(a, 729, 0.019))
        layer(x, at, 0.588)
        layer("nav", at, 0.149)
    layer(fly(0.881, 0.426, 338, -1), 2.177, 0.528)
    layer(fly(1.271, 0.598, 319, 1), 2.385, 0.604)
    layer(fly(1.416, 0.63, 237, 1), 2.513, 0.826)
    layer(motion(0.837, 277, 1132, 0.831), 2.711, 0.184)
    # Pull the room out, leaving only the hand and the latch.
    y *= np.interp(t, [0, 3.334, 3.494, 3.762, 4.173, 4.623, 5], [1, 1, 0.17, 0.071, 0.013, 0.022, 0])[:, None]
    layer("up", 3.514, 0.578, -0.247)
    layer(respeed(bank["swap"], 0.837), 3.612, 0.638)
    layer(respeed(bank["seal"], 0.947), 3.891, 0.705)
    layer("ready", 3.964, 0.419)
    layer(motion(0.477, 286, 954, 0.412), 3.671, 0.159)
    # Frame 254. Debris carries on through the handoff to play.
    fire = 254 / 60
    layer("pulse1", fire, 1.847)
    layer(respeed(bank["pulse0"], 0.626), fire + 0.017, 1.323)
    boom(fire + 0.042, 41.0, 1.363)
    layer("burst", fire + 0.04, 1.107)
    layer(respeed(bank["burst"], 0.747), fire + 0.123, 0.87)
    layer(horn(77.782, 1.621, 0.824), fire + 0.094, 0.691)
    layer("kill", fire + 0.071, 0.484)
    layer(respeed(bank["core"], 0.657), fire + 0.116, 0.467)
    layer(fly(0.674, 0.541, 764, -1), fire + 0.166, 0.319)
    layer(respeed(bank["chip1"], 0.822), fire + 0.469, 0.477)
    # Glue the bass without blunting the leading edge.
    y = high(y, 25)
    y = np.tanh(y * 0.827) + 0.047 * high(y, 1460)
    y = save("intro", tail(y, 0.1, 0.009), 0.898, 0.037, 0)
    sf.write(work / "intro.wav", y, RATE, subtype="PCM_24")
    print("Intro levels every 250ms (dBFS)", [round(20 * np.log10(rms(c))) for c in np.split(y, 20)])


def rupture():
    """Alternate Vesper breakups. A falling motor note trails a short air shock."""
    rng.bit_generator.state = np.random.default_rng(31548).bit_generator.state
    for i, size in enumerate((0.865, 1.17)):
        t = seconds(1.6)
        air = color(t, 62, 187) * envelope(t, 0.003, 0.127 * size)
        air += 0.45 * color(t, 132, 625) * envelope(t, 0.0011, 0.088)
        air += 0.31 * color(t, 771, 6463) * envelope(t, 0.001, 0.054)
        air += 0.24 * color(t, 318, 1131) * envelope(t, 0.005, 0.081, 0.085)
        shock = thunk(t, 53 * size, 287, 0.14) + 0.38 * thunk(t, 133, 537, 0.07)
        wind = 0.26 * color(t, 41, 167) * envelope(t, 0.034, 0.299, 0.089)
        body = np.tanh(air * 1.07 + shock * 1.44) + 0.69 * low(shock, 122) + wind
        stereo_hit = room(body, 0.49)
        # One duct spins down closer to the listener.
        whir = sine(118 * size + 1232 * np.exp(-t / (0.174 * size)))
        whir += 0.46 * sine(151 * size + 2613 * np.exp(-t / (0.185 * size)))
        whir = whir * envelope(t, 0.074, 0.161) * (1 + 0.43 * tone(17 * size, t))
        place(stereo_hit, whir, 0.031, 0.234, 0.53 if i else -0.49)
        for k in range(33):
            at = 0.032 + rng.exponential(0.179)
            strength = (0.23 if k % 4 else 0.16) * np.exp(-at * 2.7)
            side = rng.uniform(-0.88, 0.88)
            tick = seconds(0.25)
            spark = color(tick, 2217, 9738) * envelope(tick, 0.0001, rng.uniform(0.001, 0.008))
            spark += 0.71 * thunk(tick, rng.uniform(320, 733), 543, 0.013)
            if k % 3 == 0:
                spark += 0.59 * clink(tick, rng.uniform(661, 2451), 0.037)
            place(stereo_hit, spark, at, strength, side)
        save("rupture" + str(i), stereo_hit, 0.929, 0.116, 0.71)


def main():
    for i in range(4):
        pulse(i)
    burst()
    movement()
    environment()
    interface()
    print("Deck, effects and controls rendered")
    for line in ["second", "last", "complete"]:
        voice(line)
    trailer()
    anthem()
    rupture()
    print(f"{len(bank)} sounds at {RATE} Hz")


if __name__ == "__main__":
    main()
