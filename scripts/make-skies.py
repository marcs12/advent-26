#!/usr/bin/env python3
"""
Turns the downloaded 360° skies into painted, Quest-sized JPGs for the film.

  python3 scripts/make-skies.py photos/film/skies src/xr/skies

Input  (photos/film/skies/):  Poly Haven .hdr files + NASA starmap_2020_4k.exr
Output (src/xr/skies/):       <name>.jpg, 4096×2048, photographic

Tone-maps the HDR with a filmic curve and a gentle warm grade.
(`--paint` adds the old painted look, if you ever want it back.)
"""
import os
import sys

os.environ["OPENCV_IO_ENABLE_OPENEXR"] = "1"
import cv2  # noqa: E402
import numpy as np  # noqa: E402

# Poly Haven / NASA file → name used in film.js (skyImage)
NAMES = {
    "night_bridge": "forks",  # snowy park at night
    "kiara_1_dawn": "alberta",  # mountains under a pink dawn
    "small_harbour_sunset": "vancouver-july",  # harbour at sunset
    "ladybrand_heritage_house": "winnipeg-august",  # lit garden at night (the wedding)
    "qwantani_dusk_2": "vancouver-september",  # soft dusk over a lake
    "fouriesburg_mountain_cloudy": "sapa",  # rocky peaks in the clouds
    "starmap_2020_4k": "stars",  # NASA Deep Star Maps 2020
}
# Per-sky exposure tweaks (stops); night skies need lifting
EXPOSURE = {"forks": -1.6, "winnipeg-august": -2.3, "vancouver-september": -0.4, "alberta": -0.2}
W, H = 4096, 2048


def read_hdr(path):
    """Radiance .hdr via OpenCV; OpenEXR via OpenCV or the OpenEXR package."""
    img = cv2.imread(path, cv2.IMREAD_ANYDEPTH | cv2.IMREAD_ANYCOLOR)
    if img is None and path.lower().endswith(".exr"):
        try:
            import OpenEXR  # pip3 install OpenEXR

            rgb = next(iter(OpenEXR.File(path).channels().values())).pixels.astype(np.float32)
            img = rgb[..., ::-1].copy()  # RGB → BGR
        except Exception as e:  # noqa: BLE001
            print(f"  (needs `pip3 install OpenEXR` for {os.path.basename(path)}: {e})")
    return img


def name_for(filename):
    stem = os.path.splitext(filename)[0]
    for key, name in NAMES.items():
        if stem.startswith(key):
            return name
    return None


def tonemap(hdr, stops=0.0):
    """Auto-exposure on log-average luminance, then a filmic (ACES-ish) curve."""
    hdr = np.maximum(hdr.astype(np.float32), 0)
    lum = 0.0722 * hdr[..., 0] + 0.7152 * hdr[..., 1] + 0.2126 * hdr[..., 2]  # BGR
    key = np.exp(np.mean(np.log(lum + 1e-4)))
    x = hdr * (0.22 / max(key, 1e-6)) * (2.0 ** stops)
    a, b, c, d, e = 2.51, 0.03, 2.43, 0.59, 0.14
    x = np.clip((x * (a * x + b)) / (x * (c * x + d) + e), 0, 1)
    srgb = np.where(x <= 0.0031308, 12.92 * x, 1.055 * np.power(x, 1 / 2.4) - 0.055)
    return (np.clip(srgb, 0, 1) * 255).astype(np.uint8)


def paint(img):
    """Painted, a little like gouache on paper, but the place stays recognisable."""
    smooth = cv2.edgePreservingFilter(img, flags=cv2.RECURS_FILTER, sigma_s=40, sigma_r=0.3)
    small = cv2.resize(smooth, (W // 2, H // 2), interpolation=cv2.INTER_AREA)
    wc = cv2.stylization(small, sigma_s=50, sigma_r=0.4)
    wc = cv2.resize(wc, (W, H), interpolation=cv2.INTER_CUBIC)
    out = cv2.addWeighted(wc, 0.45, smooth, 0.55, 0)
    # Warm grade: lift shadows toward plum, warm the highlights
    lut = np.arange(256, dtype=np.float32) / 255.0
    b = np.clip(lut * 0.94 + 0.035, 0, 1)
    g = np.clip(lut * 0.97 + 0.015, 0, 1)
    r = np.clip(lut * 1.02 + 0.03, 0, 1)
    out = cv2.merge([cv2.LUT(ch, (l * 255).astype(np.uint8)) for ch, l in zip(cv2.split(out), (b, g, r))])
    # Paper grain
    rng = np.random.default_rng(7)
    grain = rng.normal(0, 4, (H, W, 1)).astype(np.float32)
    grain = cv2.GaussianBlur(grain, (0, 0), 0.8)[..., None]
    return np.clip(out.astype(np.float32) + grain, 0, 255).astype(np.uint8)


def warm(img):
    """A gentle romantic grade: lifted plum shadows, warm highlights. Still a photo."""
    lut = np.arange(256, dtype=np.float32) / 255.0
    b = np.clip(lut * 0.96 + 0.02, 0, 1)
    g = np.clip(lut * 0.98 + 0.01, 0, 1)
    r = np.clip(lut * 1.01 + 0.015, 0, 1)
    return cv2.merge([cv2.LUT(ch, (l * 255).astype(np.uint8)) for ch, l in zip(cv2.split(img), (b, g, r))])


def stars(hdr):
    """NASA's map is linear starlight. Keep it dark with crisp stars and a faint Milky Way."""
    lum = hdr.max(axis=2)
    bg = np.percentile(lum, 80)  # the glow between stars (mostly Milky Way haze)
    hi = np.percentile(lum, 99.9)  # bright stars
    x = np.clip((hdr - bg) / max(hi - bg, 1e-6), 0, None)
    haze = np.clip(hdr / max(hi, 1e-6), 0, 1) * 0.35  # keep a faint Milky Way
    x = np.power(np.clip(x, 0, 4) / 4, 0.6) * 1.3 + haze  # crisp stars, soft band
    x = np.clip(x, 0, 1)
    img = (np.power(x, 1 / 2.2) * 255).astype(np.uint8)
    img = cv2.addWeighted(img, 1.0, cv2.GaussianBlur(img, (0, 0), 2.5), 0.5, 0)
    # tint the night slightly blue so it matches the film
    tint = np.array([1.0, 0.93, 0.88], np.float32)
    return np.clip(img.astype(np.float32) * tint + np.array([10, 4, 2], np.float32), 0, 255).astype(np.uint8)


def main(src, dst):
    os.makedirs(dst, exist_ok=True)
    files = sorted(f for f in os.listdir(src) if f.lower().endswith((".hdr", ".exr")))
    if not files:
        print(f"No .hdr/.exr files in {src}")
        return
    for f in files:
        name = name_for(f)
        if not name:
            print(f"skip {f} (not in NAMES)")
            continue
        hdr = read_hdr(os.path.join(src, f))
        if hdr is None:
            print(f"could not read {f}")
            continue
        hdr = cv2.resize(hdr, (W, H), interpolation=cv2.INTER_AREA)
        if name == "stars":
            # NASA map is in celestial coordinates; brighten and keep linear-ish
            img = stars(hdr)
        else:
            img = tonemap(hdr, EXPOSURE.get(name, 0.0))
            img = paint(img) if PAINT else warm(img)
        out = os.path.join(dst, f"{name}.jpg")
        cv2.imwrite(out, img, [cv2.IMWRITE_JPEG_QUALITY, 86, cv2.IMWRITE_JPEG_PROGRESSIVE, 1])
        print(f"{f} → {out} ({os.path.getsize(out) // 1024} KB)")


PAINT = "--paint" in sys.argv

if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    main(args[0] if args else "photos/film/skies", args[1] if len(args) > 1 else "src/xr/skies")
