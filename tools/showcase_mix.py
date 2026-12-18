"""Bridge the two in-engine recordings without moving any sound cues."""

import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from dsp import RATE, room, seconds, tail, window


def read(path, frames):
    x, rate = sf.read(path, frames=frames, always_2d=True)
    assert rate == RATE and x.shape == (frames, 2)
    return x


def mix(raw, output, opening, gameplay):
    master = Path("release/Cold Start - Hook.wav")
    intro = read(master if master.exists() else "public/audio/intro.ogg", opening)
    take = np.fromfile(raw, dtype="<f4", count=gameplay * 2).reshape(gameplay, 2)
    # Give the handling sounds a little space before the first shots on each weapon.
    gain = np.interp(
        np.arange(gameplay) / RATE,
        [0, 0.3, 1.9, 2.77, 3.8, 8.75, 9.45, 12, 12.95],
        [1.18, 1.05, 1.10, 1.0, 0.80, 0.80, 0.94, 0.92, 0.80],
    )
    track = np.vstack([intro, take * gain[:, None]])

    # The standalone intro fades fully out. Let the last footfalls ring out
    # over the same room tone that comes up in the first gameplay frames.
    t = seconds(2) - 1
    deck = read("public/audio/deck.ogg", 2 * RATE)
    reflections = room(np.pad(intro[-RATE:], ((0, RATE), (0, 0))), amount=0.36, dry=0)
    bridge = track[opening - RATE : opening + RATE]
    bridge += deck * (0.117 * window(t, -0.46, 0.49, 0.36, 0.38))[:, None]
    bridge += reflections * window(t, -0.55, 0.56, 0.41, 0.42)[:, None]

    tail(track, end=0.45, fade=0)
    assert np.abs(track).max() < 0.98
    sf.write(output, track, RATE, subtype="PCM_24")


if __name__ == "__main__":
    mix(sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]))
