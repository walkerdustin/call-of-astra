"""Print the trailer score around the original opening.
The action audio is the real Web Audio performance, without the music loop.
"""

import argparse
from pathlib import Path

import numpy as np
import soundfile as sf
from dsp import (
    RATE,
    TAU,
    band,
    clink,
    color,
    contact,
    envelope,
    fly,
    high,
    low,
    motion,
    norm,
    place,
    respeed,
    rms,
    room,
    seconds,
    sine,
    stereo,
    tail,
    thunk,
    tone,
    window,
    work,
)
from sound import horn


def clip(name):
    samples, rate = sf.read(Path("public/audio") / (name + ".ogg"))
    assert rate == RATE
    return samples


def hit(hz=42):
    t = seconds(1.75)
    wave = thunk(t, hz, 212, 0.154) + 0.304 * color(t, 46, 177) * envelope(t, 0.002, 0.232)
    wave += 0.149 * color(t, 791, 4873) * envelope(t, 0.0007, 0.078)
    wave += 0.73 * clink(t, 284, 0.17) + 0.483 * contact(t, 766, 0.022)
    return room(np.tanh(wave * 1.593), 0.372)


def lead(key):
    # A detuned upper pair and a fifth through a slowly opening low pass.
    t = seconds(1.42)
    out = stereo(1.42)
    for i, c in enumerate(out.T):
        f = 155.56 * 2 ** (key / 12) * (1.0025 - 0.005 * i)
        phase = TAU * f * t + 0.012 * tone(4.4, t)
        raw = np.sin(phase + 0.25 * np.sin(phase * 1.993)) + 0.55 * np.sin(phase * 1.501)
        raw += 0.161 * np.sin(phase * 1.999) + 0.24 * np.sin(phase * 3.017) + 0.16 * np.sin(phase * 6.015)
        raw += color(t, 904, 4589) * 0.081
        body = np.tanh(raw * 1.52)
        v = np.exp(-t * 4.74)
        c[:] = (low(body, 731, 2) * (1 - v) + low(body, 3854, 2) * v) * envelope(t, 0.023, 0.278)
    return room(tail(out, 0.15), 0.41)


def score():
    # Six bars at 120 BPM. The reload, the wave cues and the last trigger
    # play in the gaps. Echoes fall on the dotted eighths.
    y = stereo(15)
    beat = clip("score")[8 * RATE : 20 * RATE]
    place(y, tail(beat, 0.35), 0, 0.365)
    place(y, hit(44), 0, 0.214)
    place(y, horn(77.78, 1.8, 0.949, 0.041), 0, 0.106)
    place(y, respeed(clip("seal"), 0.634), 0.255, 0.29)
    place(y, motion(0.69, 101, 741, 1.67), 1.473, 0.094, -0.17)
    for beat, note, level in [
        (0, 0, 0.136),
        (0.75, 7, 0.077),
        (1, 12, 0.099),
        (1.5, 10, 0.065),
        (2, 7, 0.134),
        (2.75, 0, 0.063),
        (3.25, 7, 0.117),
        (4, -5, 0.164),
        (4.5, 2, 0.079),
        (4.875, 7, 0.099),
        (6, 1, 0.144),
        (6.75, 8, 0.117),
        (7, 13, 0.092),
        (8, 0, 0.145),
        (8.5, 7, 0.086),
        (8.875, 12, 0.114),
        (9, 10, 0.117),
        (9.5, 7, 0.094),
        (10, 12, 0.102),
        (10.75, 13, 0.089),
        (11, 19, 0.085),
    ]:
        voice = lead(note)
        place(y, voice, beat, level)
        place(y, voice[:, ::-1], beat + 0.375, level * 0.41)
        place(y, voice, beat + 0.75, level * 0.196)
    place(y, hit(39), 4.003, 0.131)
    place(y, horn(58.267, 1.39, 1.012, 0.03), 4.003, 0.074)
    place(y, fly(0.905, 0.62, 179, -1), 7.315, 0.096)
    place(y, horn(77.78, 1.441, 1.012, 0.01), 7.995, 0.096)
    place(y, hit(48), 8.0, 0.172)
    # Rotor-like metallic triplets tighten over the exposed run.
    t = seconds(0.47)
    for j in range(24):
        freq = 123.471 * 2 ** ((j // 6 + 1) / 12)
        x = thunk(t, freq, 153, 0.042) + 0.24 * contact(t, 551 + j * 13, 0.017)
        place(y, room(x, 0.19), 8 + j * 0.125, 0.122 if j % 3 == 0 else 0.058, np.sin(j) * 0.55)
    sweep = motion(1.783, 116, 968, 0.86)
    place(y, sweep, 9.694, 0.077)
    t = seconds(15)
    cut = np.interp(
        t,
        [0, 2.38, 2.5, 3.8, 4, 4.6, 5.47, 5.5, 7.36, 8.06, 9.46, 10.7, 11.132, 11.346, 12],
        [1, 1.13, 0.728, 0.818, 0.683, 0.694, 0.927, 0.663, 0.763, 1.127, 1.134, 0.846, 0.972, 0.012, 0],
    )
    y *= cut[:, None]
    return y


def final_chord():
    # A second, pitched impact on the title. Leave the PA in the center.
    y = stereo(2.5)
    place(y, hit(38.89), 0.003, 0.356)
    place(y, horn(77.782, 2.35, 0.992, 0.048), 0, 0.191)
    place(y, horn(116.54, 2.27, 0.991, 0.106), 0.013, 0.103)
    place(y, respeed(clip("seal"), 0.538), 0.082, 0.327)
    place(y, room(lead(12), 0.51), 0.108, 0.104)
    place(y, lead(7), 0.134, 0.088)
    t = seconds(2.5)
    sub = sine(38.89 + 21 * np.exp(-t / 0.126)) * window(t, 0, 2.5, 0.016, 1.515)
    place(y, sub, 0, 0.147)
    fizz = band(color(t, 1874, 10766), 2634, 8827) * envelope(t, 0.0013, 0.533)
    place(y, fizz, 0, 0.065)
    place(y, motion(1.752, 129, 53, 1.3), 0.644, 0.072, -0.36)
    return tail(y, 0.404)


def render(version):
    master = work / "intro.wav"
    intro = sf.read(master)[0] if master.exists() else clip("intro")
    assert intro.shape == (10 * RATE, 2)
    raw = np.fromfile(work / (version + "-stage.f32"), dtype="<f4").reshape(-1, 2)
    performance = raw[: 15 * RATE].copy()
    times = seconds(15)
    gain = np.interp(
        times,
        [
            0,
            1.88,
            2.4,
            3.87,
            4.17,
            5.5,
            7.25,
            7.71,
            8.39,
            9.44,
            11.24,
            11.716,
            12.41,
            12.597,
            13.13,
            13.91,
            14.53,
            15,
        ],
        [
            0.98,
            1.14,
            0.91,
            0.91,
            0.944,
            0.897,
            0.883,
            0.966,
            0.914,
            0.935,
            0.939,
            0.804,
            1,
            0.13,
            0.87,
            0.94,
            0.18,
            0,
        ],
    )
    y = score() + performance * gain[:, None]
    place(y, room(np.pad(intro[-RATE:], ((0, RATE), (0, 0))), 0.359, 0), -1, 0.492)
    place(y, respeed(clip("rupture0"), 0.73), 12.07, 0.286)
    place(y, motion(0.503, 167, 926, 1.44), 12.164, 0.137, 0.39)
    place(y, final_chord(), 12.5)
    y = high(y, 25, 2)
    y = norm(np.tanh(1.092 * y) + high(y, 1943) * 0.042, 0.897)
    tail(y, 0.3, 0.003)
    mix = np.concatenate([intro, y])
    print(
        "Stereo output every half second (dBFS)",
        [round(20 * np.log10(rms(a))) for a in np.split(mix, len(mix) // (RATE // 2))],
    )
    print("Program RMS", round(20 * np.log10(rms(mix)), 1), "dBFS")
    sf.write(work / (version + "-mix.wav"), mix, RATE, subtype="PCM_24")


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("version", choices=["uhd", "draft"])
    render(args.parse_args().version)
