#!/usr/bin/env python3
"""
Shrinks a Gaussian splat .ply (e.g. from SHARP) so the Quest can render it:
drops nearly invisible splats, keeps the most visible ones up to a budget,
and writes the compact .splat format (32 bytes per splat).

  python3 scripts/slim-splat.py in.ply out.splat [max_splats=400000]
"""
import sys
import numpy as np


def read_ply(path):
    with open(path, "rb") as f:
        header = b""
        while not header.endswith(b"end_header\n"):
            header += f.readline()
        lines = header.decode().splitlines()
        n = int(next(l for l in lines if l.startswith("element vertex")).split()[-1])
        props = [l.split()[-1] for l in lines if l.startswith("property")]
        types = [l.split()[1] for l in lines if l.startswith("property")]
        tmap = {"float": "<f4", "double": "<f8", "uchar": "u1", "int": "<i4", "uint": "<u4", "short": "<i2"}
        dt = np.dtype([(p, tmap[t]) for p, t in zip(props, types)])
        data = np.frombuffer(f.read(n * dt.itemsize), dtype=dt, count=n)
    return data


def main(src, dst, budget=400_000):
    v = read_ply(src)
    sig = lambda x: 1 / (1 + np.exp(-x))
    opacity = sig(v["opacity"].astype(np.float32))
    scale = np.exp(np.stack([v["scale_0"], v["scale_1"], v["scale_2"]], 1).astype(np.float32))
    # Visibility ≈ opacity × size: keep what you'd actually see
    score = opacity * scale.max(1)
    keep = np.argsort(-score)[: min(budget, len(v))]
    keep = keep[opacity[keep] > 0.02]
    v, opacity, scale = v[keep], opacity[keep], scale[keep]

    SH_C0 = 0.28209479177387814
    rgb = np.stack([v["f_dc_0"], v["f_dc_1"], v["f_dc_2"]], 1) * SH_C0 + 0.5
    rot = np.stack([v["rot_0"], v["rot_1"], v["rot_2"], v["rot_3"]], 1).astype(np.float32)
    rot /= np.linalg.norm(rot, axis=1, keepdims=True) + 1e-8

    out = np.zeros(len(v), dtype=[("pos", "<f4", 3), ("scale", "<f4", 3), ("rgba", "u1", 4), ("rot", "u1", 4)])
    out["pos"] = np.stack([v["x"], v["y"], v["z"]], 1)
    out["scale"] = scale
    out["rgba"] = np.clip(np.concatenate([rgb, opacity[:, None]], 1) * 255, 0, 255).astype(np.uint8)
    out["rot"] = np.clip(rot * 128 + 128, 0, 255).astype(np.uint8)
    out.tofile(dst)
    print(f"{src}: kept {len(v):,} splats → {dst} ({out.nbytes / 1e6:.1f} MB)")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 400_000)
