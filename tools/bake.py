"""Bake diffuse light and accessibility into batched geometry with Embree.
Run from project root after generating a model with the corresponding .mjs tool.
"""

import argparse
import gzip
import json
import math
import struct
import time
from pathlib import Path

import numpy as np
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh

F = np.float32
INDEX = np.uint32


def dot(a, b):
    return np.einsum("ij,ij->i", a, b)


def unit(x):
    return x / np.maximum(1e-10, np.linalg.norm(x, axis=-1, keepdims=True))


def read(name):
    meta = json.loads(Path(f".work/{name}.json").read_text())
    payload = Path(f".work/{name}.raw").read_bytes()
    pieces, vertices, triangles = [], [], []
    offset = base = 0
    for part in meta["parts"]:
        count = part["v"] * meta["stride"]
        buffer = np.frombuffer(payload, F, count, offset).reshape(-1, meta["stride"])
        offset += count * 4
        idx = np.frombuffer(payload, INDEX, part["i"], offset)
        offset += idx.nbytes
        vertices.append(buffer)
        pieces.append(idx)
        typ = buffer[idx[::3], 11]
        solid = ~np.isin(typ, [6, 8, 15, 16])
        # Bake against the post-breach geometry. The overlapping intact sheet
        # only appears for a few seconds and would occlude the fractured edge.
        if part["name"] != "sealed":
            triangles.append(idx.reshape(-1, 3)[solid] + base)
        base += len(buffer)
    assert offset == len(payload)
    return meta, np.concatenate(vertices), np.concatenate(triangles), pieces


class Lighting:
    def __init__(self, meta, mesh, idx):
        self.room = meta["name"] == "hangar"
        self.tiny = meta["name"] in ("kestrel", "breach", "shrike")
        self.bias = 0.006 if self.room else (0.00048 if self.tiny else 0.0012)
        self.radius = 1.15 if self.room else (0.042 if self.tiny else 0.21)
        self.sun = unit(np.array(meta["sun"], F))
        self.emitters = np.array(meta["lights"], F)
        self.geometry = rtcore_scene.EmbreeScene()
        self.tri = TriangleMesh(self.geometry, mesh[:, :3].copy(), idx.astype(np.int32))
        self.rand = np.random.default_rng(431)
        # Approximate energy of the first bounce. The sun visibility is evaluated at
        # each hit, so a warm painted column can actually color its surroundings.
        if self.room:
            a = mesh[idx[:, 0], 6:9]
            self.reflectance = np.power(np.clip(a, 0, 1), 2.2) * 0.8 + 0.04

    def trace(self, origin, ray):
        hits = self.geometry.run(origin, ray, output=1)
        dist = hits["tfar"]
        incoming = np.empty_like(origin)
        clear = dist > 100.0
        incoming[clear] = np.array([0.92, 1.16, 1.58], F) * (0.58 + 0.48 * np.maximum(0, ray[clear, 1:2]))
        mask = ~clear
        if not mask.any():
            return dist, incoming
        normal = unit(hits["Ng"][mask])
        NdotL = normal @ self.sun
        lit = NdotL > 0
        if lit.any():
            pos = origin[mask][lit] + ray[mask][lit] * dist[mask][lit, None]
            pos += normal[lit] * self.bias
            blocked = self.geometry.run(pos, np.broadcast_to(self.sun, pos.shape).copy(), query="OCCLUDED")
            NdotL[lit] *= blocked == -1
        albedo = self.reflectance[hits["primID"][mask]]
        incoming[mask] = albedo * (
            np.maximum(0, NdotL)[:, None] * np.array([2.5, 1.94, 1.33], F) + [0.14, 0.19, 0.23]
        )
        return dist, incoming

    def indirect(self, surface, samples):
        p = surface[:, :3].copy()
        n = unit(surface[:, 3:6])
        t = np.zeros_like(n)
        t[:, 0] = 1
        t[np.abs(n[:, 0]) > 0.8] = [0, 1, 0]
        u = unit(np.cross(t, n))
        v = np.cross(n, u)
        npts = len(p)
        origin = p + n * self.bias
        # Low-discrepancy cosine-weighted rays with Cranley-Patterson rotation.
        phi = self.rand.uniform(0.0, 2.0 * math.pi, npts).astype(F)
        co, si = np.cos(phi)[:, None], np.sin(phi)[:, None]
        u, v = u * co + v * si, v * co - u * si
        bounce = np.zeros_like(p)
        occ = np.zeros(npts, F)
        for i in range(samples):
            x = (i + 0.5) / samples
            a = math.sqrt(x)
            angle = i * 2.39996323
            ray = u * (math.cos(angle) * a) + v * (math.sin(angle) * a) + n * math.sqrt(1.0 - x)
            if self.room:
                d, incoming = self.trace(origin, ray)
                bounce += incoming
            else:
                d = self.geometry.run(origin, ray, query="DISTANCE")
            occ += np.maximum(0.0, 1.0 - np.minimum(d, self.radius) / self.radius) ** 1.6
        ao = np.clip(1.0 - occ / samples, 0.04, 1.0)
        if self.room:
            indirect = bounce / samples
            # A small secondary bounce prevents enclosed equipment bays going black.
            base = np.array([0.13, 0.169, 0.214], F) * (0.9 + 0.22 * n[:, 1:2])
            irradiance = (base + indirect) * (0.28 + 0.72 * ao[:, None])
            irradiance += self.lamps(origin, n, samples) * (0.3 + 0.7 * ao[:, None])
        else:
            # Local cavity, upper studio soft box visibility and front rim visibility.
            irradiance = np.empty_like(p)
            for k, light in enumerate(([-0.58, 0.92, 0.16], [0.55, 0.81, -0.68], [0.35, 0.29, 0.96])):
                lamp = unit(np.array(light, F))
                hits = self.geometry.run(origin, np.broadcast_to(lamp, p.shape).copy(), query="DISTANCE")
                irradiance[:, k] = np.clip(hits / self.radius, 0.0, 1.0)
        return np.column_stack((irradiance, ao))

    def lamps(self, origin, n, samples):
        total = np.zeros_like(origin)
        count = min(max(samples // 6, 3), 15)
        for lamp in self.emitters:
            pos, color = lamp[:3], lamp[3:6]
            power, radius, size = lamp[6:]
            diff = pos - origin
            d2 = dot(diff, diff)
            mask = (d2 < radius**2) & (dot(diff, n) > -size)
            if not mask.any():
                continue
            o, norm = origin[mask], n[mask]
            factor = np.zeros(len(o), F)
            for i in range(count):
                off = self.rand.uniform(-1, 1, (len(o), 3)).astype(F)
                rays = pos + off * size * [0.9, 0.18, 0.52] - o
                length = np.linalg.norm(rays, axis=1)
                rays = (rays / np.maximum(length[:, None], 1e-4)).astype(F)
                d = self.geometry.run(o, rays, query="DISTANCE")
                factor += np.maximum(0, dot(rays, norm)) * (d >= length - 0.02)
            falloff = np.square(1.0 - d2[mask] / radius**2) * power / (0.46 + d2[mask])
            total[mask] += (factor * falloff / count)[:, None] * color
        return total


def bake(name, samples):
    start = time.perf_counter()
    meta, mesh, triangles, pieces = read(name)
    print(name, f"{len(mesh):,} vertices, {len(triangles):,} opaque faces", flush=True)
    if samples:
        # Detached props share a local origin with the irons in the rig.
        # Trace their own contact shadows without darkening the slide.
        data = np.ascontiguousarray(mesh[:, :6])
        if name == "shrike":
            base = 0
            for part in meta["parts"]:
                offset = {
                    "mag": 1.0,
                    "rounds": 1.0,
                    "brass": 2.0,
                    "fist": 3.0,
                    "grasp": 4.0,
                    "chamber": 5.0,
                    "indexClear": 6.0,
                    "indexFlat": 7.0,
                }.get(part["name"], 0)
                data[base : base + part["v"], 0] += offset
                base += part["v"]
        light = Lighting(meta, mesh if name == "hangar" else data, triangles)
        key = np.round(data * 1e5).astype(np.int32).view("V24").ravel()
        _, keep, reverse = np.unique(key, return_index=True, return_inverse=True)
        surface = data[keep]
        print(f"Tracing {samples} rays at {len(surface):,} points...", flush=True)
        records = []
        step = 131072
        for offset in range(0, len(surface), step):
            chunk = surface[offset : offset + step]
            records.append(light.indirect(chunk, samples))
            print(
                f"  {min(offset + step, len(surface)):,} / {len(surface):,}   {time.perf_counter() - start:.1f} s",
                flush=True,
            )
        mesh[:, 16:] = np.vstack(records)[reverse]
    meta.pop("lights")
    meta.pop("sun")
    meta.pop("stride")
    # Interleaved GPU layout. 3x float position, 4x snorm8 normal, 2x rgba8,
    # 2x unorm16 graphic UV, 4x unorm8 lighting. Byte offsets also in assets.ts.
    out = np.zeros((len(mesh), 32), np.uint8)
    out[:, :12] = mesh[:, :3].copy().view(np.uint8)
    out[:, 12:15] = np.rint(mesh[:, 3:6] * 127).astype(np.int8).view(np.uint8)
    out[:, 16:20] = np.rint(np.clip(mesh[:, 6:10], 0, 1) * 255)
    out[:, 20] = np.rint(mesh[:, 10] * 255)
    out[:, 21] = mesh[:, 11]
    out[:, 22] = np.rint(mesh[:, 12] * 255)
    out[:, 23] = np.clip(np.round(mesh[:, 13] * 16), 0, 255)
    out[:, 24:28] = np.round(np.clip(mesh[:, 14:16], 0, 1) * 65535).astype(np.uint16).view(np.uint8)
    out[:, 28:31] = np.rint(np.sqrt(np.clip(mesh[:, 16:19] * 0.25, 0.0, 1.0)) * 255.0)
    out[:, 31] = np.rint(np.clip(mesh[:, 19], 0.0, 1.0) * 255)
    assert np.isfinite(mesh).all()
    header = json.dumps(meta, separators=(",", ":")).encode()
    header += b" " * (-len(header) % 4)
    data = [struct.pack("<I", len(header)), header]
    start_v = 0
    for part, idx in zip(meta["parts"], pieces):
        data.append(out[start_v : start_v + part["v"]].tobytes())
        data.append(idx.tobytes())
        start_v += part["v"]
    path = Path(f"public/art/{name}.pack")
    binary = gzip.compress(b"".join(data), compresslevel=5, mtime=0)
    path.write_bytes(binary)
    print(path, f"{len(binary) / 1048576:.2f} MB, {time.perf_counter() - start:.1f} s")


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("models", nargs="+")
    cli.add_argument("-s", "--samples", type=int, default=64)
    args = cli.parse_args()
    for model in args.models:
        bake(model, args.samples)
