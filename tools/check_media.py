"""Decode the shipped films, check cut timing and verify the stereo mix."""

import argparse
import subprocess
from pathlib import Path

import imageio_ffmpeg as ff
import numpy as np
import soundfile as sf

RELEASE = Path("release")
FPS = 60
SAMPLES = 48000
OPENING = 10 * FPS
TITLE = OPENING + 750


def decode_sound(path):
    raw = subprocess.check_output(
        [ff.get_ffmpeg_exe(), "-v", "error", "-xerror", "-i", str(path), "-map", "0:a:0", "-f", "f32le", "-"]
    )
    return np.frombuffer(raw, "<f4").reshape(-1, 2)


def evaluate(label, size, opening=False, trailer=False):
    path = RELEASE / f"Cold Start - {label}.mp4"
    source = ff.read_frames(
        str(path),
        pix_fmt="gray",
        bits_per_pixel=8,
        input_params=["-xerror"],
        output_params=[
            "-vf",
            "scale=160:90:flags=area+accurate_rnd+bitexact,format=yuv420p,extractplanes=y",
            "-fps_mode",
            "passthrough",
            "-threads",
            "4",
        ],
    )
    meta = next(source)
    assert meta["source_size"] == size
    assert (meta["codec"], meta["audio_codec"]) == ("h264", "aac")
    assert "bt709," in meta["pix_fmt"], meta["pix_fmt"]
    assert meta["fps"] == FPS
    decoded = np.stack([np.frombuffer(frame, np.uint8) for frame in source])
    luminance = decoded.mean(axis=1)
    changes = np.abs(np.diff(decoded.astype(np.int16), axis=0)).mean(axis=1)
    length = len(decoded) / FPS
    assert abs(meta["duration"] - length) < 0.02
    sound = decode_sound(path)
    count = int(length * SAMPLES)
    assert abs(len(sound) - count) <= 1024, (len(sound), count)
    assert np.isfinite(sound).all() and np.max(np.abs(sound)) < 1
    assert np.std(sound[:, 0] - sound[:, 1]) > 0.01
    print(
        label,
        f"{len(decoded)} frames / {length:.3f}s",
        size,
        "stereo 48 kHz",
        "peak",
        round(float(np.max(np.abs(sound))), 4),
    )
    if opening:
        assert len(decoded) == OPENING
        assert np.min(luminance) > 12
        assert np.all(changes > 0.02)
        # One continuous pullback from the iris. The blast hits on frame 405.
        blast = changes[405 - 1]
        print("  Mean luma change at the blast", round(blast, 1))
        assert blast > 8
        wave = RELEASE / "Cold Start - Hook.wav"
        if wave.exists():
            pcm, rate = sf.read(wave, always_2d=True)
            assert rate == SAMPLES and pcm.shape == (count, 2)
            corr = np.corrcoef(pcm.ravel(), sound[:count].ravel())[0, 1]
            print("  Sample-aligned correlation to PCM", round(corr, 5))
            assert corr > 0.97
    elif label.startswith("Showcase"):
        assert len(decoded) == OPENING + 1710 and length <= 40
        assert changes[OPENING - 1] < 4, "Visible cut from the entry into gameplay"
        assert np.min(luminance[:-18]) > 12 and luminance[-1] < 19
        # Camera motion continues until the results screen arrives.
        assert np.all(changes[: OPENING + 1612] > 0.01), "Repeated frame during play"
        assert np.max(np.abs(sound[-2400:])) < 0.05
        for marker in (0.25, 6.75, 11.35, 14.03, 16.8, 20.48, 23.35, 24.44, 33.97, 35.47, 36.68):
            start = int(marker * SAMPLES)
            assert np.max(np.abs(sound[start : start + 19200])) > 0.01, marker
        print("  Mean luma change at handoff", changes[OPENING - 1].round(3))
    elif trailer:
        assert len(decoded) == TITLE + 150
        assert changes[OPENING - 1] < 5, "Jump at the end of the opening"
        assert changes[TITLE - 1] > 20, "Title did not land on the last beat"
        assert np.min(luminance[4 : TITLE - 1]) > 12
        assert np.all(changes[OPENING : TITLE - 1] > 0.01)
        assert np.max(luminance[-20:]) < np.mean(luminance[-80:-50])
        assert np.max(np.abs(sound[-2400:])) < 0.12
        master = Path(".work/uhd-mix.wav")
        if master.exists():
            pcm, rate = sf.read(master, always_2d=True)
            assert rate == SAMPLES and pcm.shape == (count, 2)
            corr = np.corrcoef(pcm.ravel(), sound[:count].ravel())[0, 1]
            print("  Sample-aligned correlation to trailer mix", round(corr, 5))
            assert corr > 0.97
        print("  Mean luma change at handoff and title", changes[[OPENING - 1, TITLE - 1]].round(2))
    else:
        assert len(decoded) == (1320 if label == "Shrike" else 1305)
        assert np.min(luminance) > 10
        assert np.mean(changes[: 18 * FPS] > 0.01) > 0.995
        assert np.max(np.abs(sound[int(SAMPLES * 18) : int(SAMPLES * 20)])) > 0.2
    return luminance


def check_showcase():
    hd = evaluate("Showcase 1080p", (1920, 1080))
    ultra = evaluate("Showcase 4K", (3840, 2160))
    print("Maximum average luminance error across showcase resolutions", round(abs(hd - ultra).max(), 3))
    assert abs(hd - ultra).max() < 1
    assert np.array_equal(
        decode_sound(RELEASE / "Cold Start - Showcase 1080p.mp4"),
        decode_sound(RELEASE / "Cold Start - Showcase 4K.mp4"),
    ), "Audio differs between showcase copies"


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("--opening-only", action="store_true")
    cli.add_argument("--showcase-only", action="store_true")
    args = cli.parse_args()
    if args.showcase_only:
        check_showcase()
        raise SystemExit
    hd = evaluate("Hook 1080p", (1920, 1080), True)
    ultra = evaluate("Hook 4K", (3840, 2160), True)
    print("Maximum average luminance error across resolutions", round(abs(hd - ultra).max(), 3))
    assert abs(hd - ultra).max() < 1
    if not args.opening_only:
        evaluate("Gameplay", (1920, 1080))
        evaluate("Shrike", (1920, 1080))
        check_showcase()
        thd = evaluate("Trailer 1080p", (1920, 1080), trailer=True)
        tuhd = evaluate("Trailer 4K", (3840, 2160), trailer=True)
        assert np.array_equal(ultra, tuhd[:OPENING]), "Opening has changed"
        print("Maximum average luminance error across trailer resolutions", round(abs(thd - tuhd).max(), 3))
        assert abs(thd - tuhd).max() < 1
