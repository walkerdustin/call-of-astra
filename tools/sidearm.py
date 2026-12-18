"""Close-action Shrike Foley and four matching, individually printed reports."""

import numpy as np
from dsp import (
    band,
    clink,
    color,
    contact,
    envelope,
    high,
    low,
    motion,
    noise,
    place,
    rng,
    room,
    save,
    seconds,
    sine,
    stereo,
    thunk,
    tone,
    window,
)


def report(index):
    # A short pressure wave with an almost instantaneous leading edge.
    # Roll the peak down through the chest range, then leave some space
    # for the return of the slide and the sound from the far wall.
    t = seconds(1.425)
    k = rng.uniform(0.934, 1.046)
    impulse = sine(k * (78 + 217 * np.exp(-t / 0.0105) + 531 * np.exp(-t / 0.00173)))
    impulse = impulse * envelope(t, 0.00014, 0.034)
    slap = (
        0.644 * color(t, 322, 1581) * envelope(t, 0.0002, 0.017)
        + 0.677 * color(t, 1338, 7055) * envelope(t, 0.000038, 0.0102)
        + 0.309 * color(t, 5947, 14700) * envelope(t, 0.000064, 0.0071)
    )
    breath = color(t, 120, 456) * envelope(t, 0.0008, 0.041)
    breath += 0.422 * color(t, 436, 1948) * envelope(t, 0.00078, 0.032, 0.0114)
    # A flash of pitched metal is confined to the initial crack.
    bore = sine(k * (1311 + 2833 * np.exp(-t / 0.0048))) + 0.51 * tone(k * 2687, t)
    bore *= envelope(t, 0.00043, 0.0097)
    body = np.tanh(1.935 * (1.29 * impulse + 1.09 * slap + 0.674 * breath + 0.249 * bore))
    body += 0.396 * high(slap, 1853)
    body += 0.867 * sine(k * (51 + 42 * np.exp(-t / 0.047))) * envelope(t, 0.008, 0.079)
    body += 0.227 * low(breath, 240)
    place(body, contact(seconds(0.138), 1663, 0.0042), 0.0001, 0.593)
    place(body, contact(seconds(0.141), 695, 0.0076), 0.025, 0.285)
    # Distant concrete slapback and wider, lower roof reflections.
    y = room(body, 0.455)
    for i, side in enumerate((-0.861, 0.841)):
        pop = color(t, 96, 454) * 0.592 + color(t, 551, 3218) * 0.244
        place(y, pop * envelope(t, 0.003, 0.052), 0.023 + i * 0.016, 0.367, side)
        echo = band(body, 126, 3302, 2)
        place(y, echo, 0.123 + i * 0.054 + rng.uniform(-0.005, 0.005), 0.096, side)
        rumble = color(t, 78, 287) + color(t, 314, 2048) * 0.17
        place(y, rumble * envelope(t, 0.023, 0.172), 0.082, 0.054, side)
    save("shrike" + str(index), y, 0.938, 0.127, 0.28)


def scuff(duration, weight=1):
    t = seconds(duration)
    dry = 0.744 * color(t, 155, 431) + 0.352 * color(t, 451, 1615) + 0.127 * color(t, 2311, 7172)
    grain = low(noise(t), 73) * 10
    return dry * (0.734 + np.abs(grain)) * np.sin(np.pi * t / duration) ** weight


def rail(duration, falling=False):
    t = seconds(duration)
    u = t / duration
    if falling:
        u = 1 - u
    rate = 39 + 212 * u
    teeth = (0.36 + np.abs(sine(rate)) ** 5) * (color(t, 1557, 6613) * 0.41 + 0.431 * color(t, 364, 968))
    teeth += 0.352 * sine(368 + 402 * u) + 0.117 * sine(2331 + 633 * u)
    return teeth * window(t, 0, duration, duration * 0.23, duration * 0.217)


def tap(y, at, pitch, strength, side=0.0, length=0.009):
    t = seconds(0.241)
    x = contact(t, pitch, length)
    x += thunk(t, pitch * 0.274, 177, length * 1.492) * 0.471
    x += clink(t, pitch * 1.489, length * 3.65) * 0.106
    place(y, x, at, strength, side)


def handle():
    # The equipment moves across the stereo field as the operator changes hands.
    y = stereo(0.413)
    place(y, scuff(0.171), 0, 0.627, 0.28)
    place(y, motion(0.147, 272, 81, 1.8), 0.003, 0.62, 0.167)
    tap(y, 0.054, 478, 0.287, 0.31)
    tap(y, 0.112, 437, 1.178, 0.372, 0.016)
    tap(y, 0.127, 921, 0.652, 0.372)
    save("holster", room(y, 0.145), 0.804)
    y = stereo(0.472)
    place(y, scuff(0.223), 0.006, 0.453, -0.216)
    place(y, rail(0.084), 0.009, 0.413, 0.412)
    place(y, motion(0.199, 98, 201, 2.45), 0, 0.414, 0.167)
    tap(y, 0.003, 784, 0.647, 0.34)
    tap(y, 0.143, 225, 0.899, -0.176, 0.016)
    tap(y, 0.16, 548, 0.629, 0.024)
    tap(y, 0.173, 1447, 0.309)
    save("draw", room(y, 0.171), 0.842)

    # The catch opens, the old magazine slides down, and strikes the floor.
    y = stereo(0.847)
    tap(y, 0, 877, 0.972, 0.037)
    tap(y, 0.018, 343, 0.817, 0.021)
    place(y, rail(0.108, True), 0.021, 0.658, -0.121)
    place(y, scuff(0.172), 0, 0.38, -0.361)
    tap(y, 0.109, 1173, 0.391, -0.196)
    tap(y, 0.411, 382, 0.51, -0.518, 0.015)
    tap(y, 0.443, 767, 0.343, -0.512)
    tap(y, 0.558, 561, 0.238, -0.516)
    save("latch", room(y, 0.313), 0.872)
    y = stereo(0.522)
    place(y, scuff(0.264), 0, 0.517, -0.376)
    tap(y, 0.006, 442, 0.718, -0.376)
    tap(y, 0.028, 1237, 0.528, -0.316, 0.005)
    place(y, motion(0.179, 162, 393, 1.7), 0.043, 0.31, -0.284)
    tap(y, 0.218, 683, 0.926, -0.19)
    place(y, rail(0.119), 0.219, 0.791, -0.146)
    save("grab", room(y, 0.188), 0.855)

    y = stereo(0.513)
    tap(y, 0.00, 346, 1.061, 0.018, 0.014)
    tap(y, 0.012, 1054, 1.029, 0.078, 0.009)
    tap(y, 0.032, 501, 0.552, 0.049, 0.007)
    place(y, thunk(seconds(0.22), 97, 193, 0.038), 0.001, 1.027)
    place(y, scuff(0.245, 2), 0.023, 0.234, -0.251)
    place(y, clink(seconds(0.319), 2176, 0.046), 0.009, 0.202, 0.18)
    tap(y, 0.161, 397, 0.31, -0.064, 0.012)
    save("seat", room(y, 0.269), 0.916)
    y = stereo(0.489)
    place(y, rail(0.048, True), 0, 0.847, 0.057)
    tap(y, 0, 958, 0.866)
    tap(y, 0.016, 292, 1.49, 0.073, 0.012)
    tap(y, 0.022, 1286, 0.964, 0.016, 0.007)
    tap(y, 0.049, 731, 0.531, 0.122, 0.012)
    place(y, clink(seconds(0.367), 1655, 0.057), 0.023, 0.27)
    place(y, scuff(0.251, 2), 0, 0.227, -0.267)
    save("release", room(y, 0.264), 0.923)

    # During inspection, the slide is held partway back, and let go.
    y = stereo(0.871)
    place(y, scuff(0.165), 0, 0.257, -0.23)
    tap(y, 0.014, 477, 0.667)
    place(y, rail(0.126, True), 0.012, 0.916)
    tap(y, 0.129, 691, 0.822)
    place(y, rail(0.048), 0.374, 0.776)
    tap(y, 0.421, 344, 1.268)
    tap(y, 0.431, 938, 0.919)
    tap(y, 0.452, 1671, 0.434)
    place(y, scuff(0.242), 0.476, 0.213, -0.33)
    save("check", room(y, 0.257), 0.873)

    for name in ("close", "lock"):
        y = stereo(0.368)
        locked = name == "lock"
        tap(y, 0, 395 if locked else 691, 1.172)
        tap(y, 0.009, 1844 if locked else 1226, 0.763, 0.233)
        tap(y, 0.032, 906 if locked else 381, 0.454)
        place(y, clink(seconds(0.336), 1161 if locked else 2462, 0.088 if locked else 0.033), 0.019, 0.393)
        save(name, room(y, 0.224), 0.847)


def brass(i):
    # Irregular partials of a thin shell. The quieter second and third
    # contacts are timed to the two shorter bounces.
    y = stereo(0.902)
    f = rng.uniform(2317, 2982)
    for k, at in enumerate([0, 0.346, 0.469, 0.514]):
        t = seconds(0.347)
        x = contact(t, 1563 + i * 122, 0.0036) * 0.626
        x += clink(t, f + k * 42, 0.058 / (1 + k * 0.2)) * 0.288
        x += clink(t, f * 1.534, 0.091) * 0.132
        place(y, x, at, 0.567**k, 0.026 * k)
    save("brass" + str(i), room(y, 0.316), 0.747, 0.127, 0.34)


def sidearm():
    rng.bit_generator.state = np.random.default_rng(140728).bit_generator.state
    for i in range(4):
        report(i)
    for i in range(2):
        brass(i)
    handle()


if __name__ == "__main__":
    sidearm()
