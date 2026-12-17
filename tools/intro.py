"""Frame-aligned sound and music for the continuous bridge shot."""

import numpy as np
import soundfile as sf
from dsp import (
    RATE,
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

LENGTH = 660 / 60
IRIS = 60 / 60
STRIKE = 333 / 60
BLAST = 465 / 60


def step(index, ice):
    y = stereo(0.82)
    place(y, respeed(bank["foot" + str(index % 5)], rng.uniform(0.86, 1.04)), 0, 1)
    if ice:
        # The grit scrapes after the heel, with a second creak on toe-off.
        t = seconds(0.343)
        drag = color(t, 431, 1143) * 0.65 + color(t, 1873, 5471) * 0.43
        drag *= window(t, 0, 0.33, 0.041, 0.199) * (1 + np.abs(low(color(t, 47, 341), 48)) * 2.8)
        place(y, drag, 0.023, 0.082)
        for _ in range(41):
            k = rng.uniform(0.009, 0.296)
            t = seconds(0.025)
            pop = color(t, 1434, 5776) * envelope(t, 0.0001, rng.uniform(0.0006, 0.002))
            place(y, pop, k, rng.uniform(0.022, 0.11) * np.exp(-k * 3), rng.uniform(-0.63, 0.63))
    else:
        place(y, clink(seconds(0.381), 117, 0.11), 0.014, 0.083)
    return y


def boom(freq):
    t = seconds(1.54)
    x = thunk(t, freq, 185, 0.214) + 0.419 * color(t, 36, 101) * envelope(t, 0.003, 0.138)
    x += 0.268 * color(t, 604, 3833) * envelope(t, 0.00081, 0.068)
    return room(x, 0.381)


def blowout():
    y = stereo(3.2)
    t = seconds(2.721)
    rip = color(t, 195, 821) * envelope(t, 0.00035, 0.082)
    rip += 0.62 * color(t, 921, 9310) * envelope(t, 0.00012, 0.028)
    rip += 0.61 * color(t, 78, 198) * envelope(t, 0.00054, 0.144)
    rip += 0.48 * color(t, 336, 3100) * envelope(t, 0.004, 0.066, 0.059)
    blast = thunk(t, 43.6, 241, 0.239) + 0.53 * thunk(t, 76.1, 519, 0.147)
    air = 0.52 * color(t, 38, 141) * envelope(t, 0.062, 0.395)
    body = 1.33 * np.tanh(blast + 1.18 * rip) + 0.48 * low(blast, 155) + air
    place(y, room(body, 0.67), 0, 1.016)
    for k in range(2):
        at = 0.216 + 0.067 * k
        # The leaves hit their stops just after the pressure wave. Each one
        # has a separate resonant chord, scrape and smaller return impact.
        pan = 0.755 if k else -0.79
        slam = clink(t, 163 + 31 * k, 0.35) * 0.478 + clink(t, 339 + 54 * k, 0.39) * 0.227
        slam += 0.988 * thunk(t, 77 + 11 * k, 177, 0.083)
        slam += color(t, 262, 1728) * envelope(t, 0.002, 0.088) * 0.444
        slam += sine(1097 + 91 * k + 239 * np.cos(t * 17.84)) * window(t, 0.012, 0.279, 0.044, 0.093) * 0.056
        place(y, room(slam, 0.57), at, 0.629, pan)
        place(y, respeed(slam, 0.741), at + 0.224, 0.116, pan)
        place(y, low(rip, 740), 0.331 + k * 0.121, 0.136, pan)
    # Rain of fast metal fragments and slower chunks on the bridge.
    for i in range(68):
        at = 0.131 + rng.exponential(0.49)
        r = rng.uniform(0.1, 0.473)
        v = seconds(r)
        p = rng.uniform(-0.988, 0.988)
        level = 0.264 * np.exp(-at * 1.217)
        x = clink(v, rng.uniform(736, 3426), r * 0.213)
        x += contact(v, rng.uniform(487, 1871), r * 0.029)
        place(y, x, at, level, p)
        if i % 4 == 0:
            place(y, x, at + r * 0.45, level * 0.46, p)
            place(y, thunk(v, 123, 246, r * 0.144), at, level * 1.31, p)
    for i in range(2):
        wind = color(t, 81, 314) * 0.433 + color(t, 831, 5132) * 0.178
        wind *= envelope(t, 0.112, 0.433, 0.103 + i * 0.149)
        place(y, wind, 0, 0.347, 0.893 if i else -0.941)
    ring = sine(1983 + 152 * np.exp(-t * 3)) * envelope(t, 0.014, 0.373, 0.088)
    place(y, ring, 0, 0.045)
    return tail(y, 0.564)


def wind(y, t, air):
    for i, channel in enumerate(y.T):
        gust = 0.64 + 0.173 * tone(0.65, t, 0.93 * i) + 0.21 * tone(0.289, t, 1.93 * i)
        channel += air * (
            0.042 * color(t, 46, 242) + gust * (0.024 * color(t, 146, 853) + 0.008 * color(t, 1247, 8107))
        )
        channel += air * 0.013 * sine(412 + 33 * gust + 28 * low(color(t, 1.45, 7.1), 4.8))


def bridge_sounds():
    """Continue the same wind and boot timbres outside during the trial."""
    rng.bit_generator.state = np.random.default_rng(81492).bit_generator.state
    t = seconds(12.93)
    y = stereo(12.93)
    air = 0.761 + 0.136 * tone(0.133, t) + 0.124 * tone(0.273, t, 0.822)
    wind(y, t, air)
    save("wind", loop(y, 12, 0.91), 0.72, 0, 0.022)
    for i in range(5):
        save("ice" + str(i), step(i, True), 0.891, 0.061, 0.14)


def opening(horn):
    rng.bit_generator.state = np.random.default_rng(81491).bit_generator.state
    y = stereo(LENGTH)
    t = seconds(LENGTH)

    def layer(x, at=0, gain=1, side=0):
        if isinstance(x, str):
            x = bank[x]
        if side and x.ndim == 2:
            x = x * np.sqrt([1 - side, 1 + side])
        place(y, x, at, gain, side)

    # Mountain wind wraps around the walkway. Close the highs as the camera
    # crosses the threshold, leave a little of the deck's base tone underneath.
    air = np.interp(
        t,
        [0, 0.76, 1.02, 3.206, 3.394, 6.65, 7.44, 8.17, 9.3, 9.63, 11],
        [1, 1.36, 0.134, 0.069, 1.58, 0.917, 0.031, 0.072, 0.85, 0.132, 0.066],
    )
    wind(y, t, air)
    layer("deck", -0.813, 0.247)
    layer(horn(77.782, 1.166, 0.93, 0.193), -0.038, 0.373)
    layer(step(1, True), 0.219, 0.59, -0.116)
    layer("inspect", 0.023, 0.407, 0.311)
    layer(step(3, True), 0.685, 0.783, 0.116)
    layer(motion(0.642, 119, 714, 1.563), 0.51, 0.278)
    layer(boom(44), 0.059, 0.413)

    # Keep the original macro iris cue. Latches release in stereo as each
    # nacelle unfolds, then the motor dopplers away under the inspection slot.
    layer(motion(0.447, 96, 964, 2.217), IRIS - 0.044, 0.326)
    layer("swap", IRIS + 0.065, 0.375, -0.24)
    layer("ready", IRIS + 0.211, 0.38)
    layer("seal", IRIS + 0.307, 0.702)
    layer("core", IRIS + 0.457, 0.255)
    layer(horn(77.782, 1.721, 0.786), IRIS + 0.456, 0.625)
    layer(boom(49), IRIS + 0.464, 0.808)
    layer(motion(0.57, 1467, 471, 0.148), IRIS + 0.286, 0.157)
    layer(fly(0.814, 0.483, 178, -1), IRIS + 0.638, 0.418)
    layer(respeed(bank["seal"], 0.714), 2.05, 0.914)
    layer(boom(62), 2.051, 0.912)
    layer(motion(0.573, 144, 859, 1.49), 2.027, 0.417)
    layer("empty", 2.125, 0.396, 0.344)
    for i in range(2):
        layer(respeed(bank["chip" + str(i)], 0.83), 2.398 + i * 0.039, 0.578, -0.619 + i * 1.238)
    layer("seal", 2.442, 0.651)
    layer("up", 2.53, 0.294)
    layer(tail(respeed(bank["rotor"], 1.104)[: int(1.34 * RATE)], 0.317, 0.084), 2.015, 0.399)
    layer(horn(116.54, 1.14, 0.786), 2.434, 0.59)
    layer(boom(58), 2.442, 0.731)
    layer(motion(1.078, 113, 488, 2.32), 2.27, 0.397)
    layer(fly(1.25, 0.693, 186), 2.18, 0.754)
    layer(fly(0.546, 0.52, 461, -1), 2.971, 0.487)
    layer(respeed(bank["chip2"], 1.29), 3.268, 0.459)
    layer(motion(0.592, 211, 52, 2.441), 3.086, 0.352)

    # Turn the running rhythm into a snareless marching figure. The gap
    # between the kick and the boot keeps the material underfoot audible.
    layer(boom(45), 3.321, 0.647)
    layer(horn(77.782, 1.326, 0.969), 3.332, 0.332)
    layer(horn(58.27, 1.044, 1.012), 4.577, 0.329)
    for i, at in enumerate([3.791, 4.119, 4.446, 4.774, 5.102]):
        layer(step(i, True), at, 0.83 + 0.14 * (i % 2), 0.247 * (-1) ** i)
        layer(respeed(bank["down"], rng.uniform(0.82, 1.16)), at - 0.144, 0.26, -0.286 * (-1) ** i)
    layer("land", 5.131, 0.694)
    for i in range(12):
        at = 3.466 + i * 0.164
        a = seconds(0.478)
        f = [155.56, 311.13, 233.08, 155.56, 155.56, 466.16][i % 6]
        tick = np.tanh(tone(f, a) * 1.163 + 0.62 * tone(2.013 * f, a) + 0.39 * tone(3.017 * f, a))
        tick *= envelope(a, 0.0021, 0.049 if i % 2 else 0.081)
        layer(room(tick, 0.345), at, 0.095 if i % 2 else 0.139, 0.447 * np.cos(i * 1.006))
        if i % 4 == 0 or i in (6, 10):
            layer(boom(58), at, 0.366)
    layer("inspect", 4.431, 0.58, 0.319)
    layer(respeed(bank["empty"], 0.833), 4.694, 0.426, 0.527)
    layer("up", 4.987, 0.475, -0.511)
    layer(respeed(bank["swap"], 0.786), 5.242, 0.496, -0.456)
    layer(motion(0.393, 98, 286, 2.449), 5.231, 0.392, -0.266)

    # The pack seats against the steel. Each LED has a quiet corresponding
    # contact, then a short, pitched acknowledgement as the hand pulls clear.
    a = seconds(1.09)
    slam = contact(a, 461, 0.016) + 0.71 * thunk(a, 95, 314, 0.144)
    slam += clink(a, 127, 0.311) * 0.412 + clink(a, 922, 0.186) * 0.172
    slam += color(a, 168, 863) * envelope(a, 0.003, 0.077) * 0.274
    layer(room(slam, 0.57), STRIKE, 0.956)
    layer("seal", STRIKE + 0.014, 0.493, -0.097)
    layer(boom(46), STRIKE + 0.013, 0.642)
    for i in range(5):
        tone_up = 932.33 * 2 ** (i / 12)
        tick = contact(a, 1542, 0.003) + 0.467 * tone(tone_up, a) * envelope(a, 0.0009, 0.011)
        layer(tick, STRIKE + 0.087 + i * 0.081, 0.156, 0.116)
    layer(respeed(bank["inspect"], 1.131), 5.732, 0.443, -0.392)
    layer("clear", STRIKE + 0.493, 0.342, 0.185)
    for i, at in enumerate([6.17, 6.517, 6.908, 7.23]):
        layer(step(4 - i, True), at, 0.742 - 0.091 * i, 0.223 * (-1) ** i)
    layer(motion(0.663, 73, 338, 2.128), 6.021, 0.285)
    layer(respeed(bank["up"], 0.727), 6.696, 0.557, -0.571)
    layer("swap", 6.971, 0.411, -0.583)
    layer(respeed(bank["nav"], 1.36), 7.128, 0.281, -0.416)
    layer(horn(77.782, 1.934, 1.046, 0.164), 5.673, 0.251)
    for i, at in enumerate([6.161, 6.534, 6.855, 7.101, 7.263, 7.377]):
        layer(boom(56 + 3 * i), at, 0.321)
    layer(motion(1.114, 116, 1468, 0.965), 6.766, 0.142)
    y *= np.interp(
        t, [0, 7.203, 7.446, 7.588, 7.749, 8.174, 8.916, 11], [1, 1, 0.176, 0.045, 0.02, 0.28, 1, 1]
    )[:, None]
    # The thumb and switch are on the left. The blast breaks in the center.
    layer(contact(a, 726, 0.007), 7.602, 0.299, -0.491)
    layer(contact(a, 381, 0.012), 7.651, 0.436, -0.463)
    layer(tone(1864.66, a) * envelope(a, 0.0007, 0.021), 7.663, 0.077, -0.37)
    layer(blowout(), BLAST, 1.127, -0.117)
    layer(boom(40.9), BLAST + 0.015, 0.828)
    layer(horn(77.782, 1.48, 0.689), BLAST + 0.039, 0.492)
    layer(respeed(bank["down"], 0.71), 8.097, 0.416, -0.392)

    # Gather pace again and change from grit to the steel deck mid-stride.
    layer(horn(58.27, 1.27, 1.013), 8.857, 0.367)
    layer(horn(77.782, 1.39, 0.927), 9.586, 0.399)
    layer(boom(55), 8.835, 0.595)
    layer(boom(43), 9.545, 0.659)
    layer("up", 8.383, 0.486, 0.282)
    layer("swap", 8.691, 0.388, 0.312)
    for i, at in enumerate([8.65, 8.983, 9.321, 9.657, 9.995, 10.33, 10.65]):
        layer(step(i + 2, i < 3), at, 0.864 if i < 6 else 0.525, 0.252 * (-1) ** i)
    layer(motion(0.718, 244, 77, 2.181), 9.166, 0.346)
    layer(fly(1.307, 0.546, 162, -1), 9.399, 0.216)
    layer("inspect", 9.983, 0.473, 0.352)
    layer("seal", 10.276, 0.667, 0.223)
    layer("ready", 10.399, 0.437, 0.166)
    layer(boom(57), 10.364, 0.493)
    y = high(y, 25)
    y = np.tanh(y * 0.827) + 0.047 * high(y, 1460)
    # Keep one second of pre-roll for filter and reverb tails. Only the
    # samples from the iris onwards go into the game or the film.
    y = y[round(IRIS * RATE) :]
    y = save("intro", tail(y, 0.1, 0.009), 0.898, 0.037, 0)
    sf.write(work / "intro.wav", y, RATE, subtype="PCM_24")
    print(
        "Intro levels every 250ms (dBFS)",
        [round(20 * np.log10(rms(c))) for c in np.split(y, round(4 * (LENGTH - IRIS)))],
    )
