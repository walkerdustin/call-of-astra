"""Bake a rising billow for the hangar entrance into 64 trilinear grids.

The simulation uses animation units. A few expanding curls give way to a
buoyant, projected velocity field. Store opacity, incandescent color, sky
transmission and indirect orange light together for one filtered lookup.
"""

import gzip
from pathlib import Path

import numpy as np
from scipy import fft
from scipy import ndimage as ndi

N, H = 72, 60
SHAPE = (N, H, N)
F = np.float32
rng = np.random.default_rng(86453)
grid = np.indices(SHAPE, dtype=F)
z, y, x = grid[0] - 35.5, grid[1] - 16, grid[2] - 37
q = np.array([z, y, x])
distance = np.sqrt((q * q).sum(axis=0) + 0.03)
unit = q / distance
air = ~((abs(z) < 3.8) & ((abs(x + 1.5) > 16.3) | (y > 19.65)))
edges = np.clip(np.minimum(35.5 - np.maximum(np.abs(z), np.abs(x + 1.5)), 43 - y) * 0.34, 0, 1) * air
eigen = np.zeros(SHAPE, F)
for i, n in enumerate(SHAPE):
    seq = np.arange(n, dtype=F).reshape([-1 if j == i else 1 for j in range(3)])
    eigen += 2 * (np.cos(seq * np.pi / n) - 1)
eigen[0, 0, 0] = 1


def smooth(a, s):
    return ndi.gaussian_filter(a, s, mode="nearest")


def turbulence(s):
    v = smooth(rng.standard_normal(SHAPE, dtype=F), s)
    return v / v.std()


def curl(v):
    w = np.empty_like(v)
    for i in range(3):
        j, k = (i + 1) % 3, (i + 2) % 3
        w[i] = np.gradient(v[k], axis=j) - np.gradient(v[j], axis=k)
    return w


def project(v):
    d = sum(np.gradient(v[k], axis=k) for k in range(3))
    pressure = fft.idctn(fft.dctn(d, workers=4) / eigen, workers=4)
    v -= np.array(np.gradient(pressure))
    v *= air
    v[1, :, 0, :] = 0


def advect(a, coords):
    return ndi.map_coordinates(a, coords, order=1, mode="nearest", prefilter=False)


def soft_light(density):
    # March downwards along the light from the white overhang.
    optical = np.zeros_like(density)
    for i in range(H - 2, -1, -1):
        above = optical[:, i + 1] + density[:, i + 1]
        optical[:, i] = 0.42 * above + 0.32 * np.roll(above, 1, 1) + 0.26 * np.roll(above, -1, 0)
    return np.exp(-optical * 0.149)


def capture(grid_tex, frame, d, heat):
    sky = soft_light(d)
    source = smooth(np.clip(heat - 0.127, 0, 1) * d, 3.8)
    rgba = np.stack((np.sqrt(d * 0.65), heat, sky, np.sqrt(source * 1.83)), axis=-1)
    # A narrow fringe at the edge interpolates to clear space, including
    # at the top and the far side of the volume. Mask unused voxels.
    rgba *= (d > 0.0034)[:, :, :, None]
    rgba = (np.clip(rgba, 0, 1) * 127 + 0.5).astype(np.uint8) * 2
    i, j, k = (frame // 16) * N, (frame // 4 % 4) * H, (frame % 4) * N
    grid_tex[i : i + N, j : j + H, k : k + N, :] = rgba
    if frame % 5 == 0:
        print(
            frame,
            "voxels",
            np.sum(d > 0.07),
            "smoke",
            round(float(d.sum())),
            "heat",
            round(float(heat.max()), 2),
            flush=True,
        )


def main():
    out = np.zeros((4 * N, 4 * H, 4 * N, 4), np.uint8)
    flow = np.stack([turbulence(2.1) * 0.477 + turbulence(5.3) * 0.466 for _ in range(3)])
    # Raised toroidal curls rolling away from both faces of the door.
    bias = turbulence(3.9) * 0.26 + turbulence(1.184) * 0.17
    shell = np.clip(1 + bias, 0.413, 1.693)
    seed = np.clip(1.46 - distance * 0.32 + 0.26 * bias, 0, 1)
    v = flow * 0.277
    d = seed.copy()
    heat = d * 1.28
    for i in range(64):
        capture(out, i, d, heat)
        for sub in range(2):
            age = i + sub * 0.5
            v *= 0.947 if i < 19 else 0.983
            spin = curl(v)
            norm = np.sqrt((spin * spin).sum(axis=0))
            slope = np.array(np.gradient(norm))
            slope /= np.sqrt((slope * slope).sum(axis=0) + 0.0001)
            v += np.cross(slope, spin, axis=0) * 0.147
            v[1] += 0.0034 + 0.071 * heat + 0.004 * d
            v[2] -= 0.0032
            v += flow * (0.018 + 0.016 * np.minimum(d, 1))
            project(v)
            if age < 9:
                weight = np.exp(-age * 0.32)
                force = shell * weight * np.clip(2.59 - (distance - age * 1.2) * 0.255, 0, 1)
                v += unit * force * 2.319
                v[0] += np.tanh(z) * force * 0.92
                v += flow * force * 0.823
            speed = np.sqrt((v * v).sum(axis=0))
            v *= np.minimum(1, 3.729 / np.maximum(speed, 0.001))
            points = grid - v * 0.539
            # Advect the velocity and the two scalar fields in the same frame.
            v = np.stack([advect(a, points) for a in v])
            d = advect(d, points)
            heat = advect(heat, points)
            if age < 7:
                heat = np.maximum(heat, seed * (1.36 - 0.077 * age))
                d = np.maximum(d, seed)
            d *= edges * (1.004 if i < 29 else 0.993)
            heat *= edges * (0.989 if i < 12 else 0.959)
            heat = np.maximum(0, heat - 0.005)
            if age > 6:
                d *= np.clip(1 + 0.0035 * bias, 0.988, 1.012)
    path = Path("public/art/billow.pack")
    path.write_bytes(gzip.compress(out.tobytes(), compresslevel=5, mtime=0))
    print(path, path.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
