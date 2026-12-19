#!/usr/bin/env python3
"""
Prepare video clips for the film.

  python3 scripts/prep-videos.py [videos-raw] [--only name1,name2] [--len 8]

For every clip in videos-raw/ (the full-size originals, kept out of git):
  • takes the middle few seconds (default 8 s)
  • fixes the colour:
      Apple Log (iPhone ProRes, Rec.2020)  → decoded with Apple's published Apple Log curve,
                                             converted to Rec.709, gentle filmic contrast
      D-Log M / flat log (DJI)              → auto-graded from the clip's own levels (contrast + colour)
      normal footage                        → left alone, apart from a light auto-level if it's dull
  • gives the sound a soft, dreamy echo, evens its loudness, fades it in and out
  • shrinks it to 720p H.264 (Quest-friendly), fast-start, all metadata (GPS, dates) stripped
and writes src/xr/videos/<name>.mp4, plus a small JPG preview of each in videos-raw/_previews/.
"""
import json, os, subprocess, sys, tempfile
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, 'videos-raw')
OUT = os.path.join(ROOT, 'src', 'xr', 'videos')
LEN = 8.0
N = 33  # LUT size

args = sys.argv[1:]
only = None
if '--only' in args:
    only = set(args[args.index('--only') + 1].split(','))
if '--len' in args:
    LEN = float(args[args.index('--len') + 1])
BUDGET = float(args[args.index('--budget') + 1]) if '--budget' in args else 1e9  # stop starting new clips after this many seconds
SKIP_DONE = '--skip-done' in args  # leave clips that are already prepared
pos = [a for a in args if not a.startswith('--') and (args.index(a) == 0 or not args[args.index(a) - 1].startswith('--'))]
if pos:
    RAW = os.path.abspath(pos[0])


def run(cmd, **kw):
    return subprocess.run(cmd, capture_output=True, **kw)


def probe(path):
    d = json.loads(run(['ffprobe', '-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', path], text=True).stdout)
    v = next(s for s in d['streams'] if s['codec_type'] == 'video')
    a = any(s['codec_type'] == 'audio' for s in d['streams'])
    tags = json.dumps(d['format'].get('tags', {})) + json.dumps(v.get('tags', {}))
    return {
        'dur': float(d['format']['duration']), 'pix': v.get('pix_fmt', ''), 'trc': v.get('color_transfer'),
        'prim': v.get('color_primaries'), 'codec': v.get('codec_name'), 'audio': a,
        'dji': 'DJI' in tags.upper(), 'apple': 'Apple' in tags or 'iPhone' in tags,
    }


def kind_of(p, stats):
    ten = '10' in p['pix'] or '12' in p['pix']
    if p['prim'] == 'bt2020' and p['trc'] in (None, 'unknown', 'unspecified') and ten:
        return 'applelog'
    if p['trc'] == 'arib-std-b67':
        return 'hlg'
    if p['trc'] == 'smpte2084':
        return 'pq'
    sat, lo, hi = stats
    if p['dji'] and ten and (sat < 0.22 or hi - lo < 0.7):
        return 'dlogm'
    if sat < 0.12 and hi - lo < 0.6:
        return 'flat'
    return 'normal'


# ── colour maths ──────────────────────────────────────────────────────────────
# Apple Log (Apple Log Profile white paper)
R0, RT, C, BETA, GAMMA, DELTA = -0.05641088, 0.01, 47.28711236, 0.00964052, 0.08550479, 0.69336945
PT = C * (RT - R0) ** 2


def applelog_to_linear(P):
    P = np.clip(P, 0, 1)
    return np.where(P >= PT, 2 ** ((P - DELTA) / GAMMA) - BETA, np.sqrt(P / C) + R0)


M2020_709 = np.array([[1.6605, -0.5876, -0.0728], [-0.1246, 1.1329, -0.0083], [-0.0182, -0.1006, 1.1187]])


def filmic(x):
    # Hable's filmic curve: soft shoulder, gentle toe
    A, B, Cc, D, E, F = 0.15, 0.50, 0.10, 0.20, 0.02, 0.30
    f = lambda v: ((v * (A * v + Cc * B) + D * E) / (v * (A * v + B) + D * F)) - E / F
    return f(x) / f(11.2)


def oetf709(L):
    L = np.clip(L, 0, 1)
    return np.where(L < 0.018, 4.5 * L, 1.099 * L ** 0.45 - 0.099)


def saturate(rgb, s):
    y = rgb @ np.array([0.2126, 0.7152, 0.0722])
    return y[..., None] + (rgb - y[..., None]) * s


def applelog_grade(rgb, exposure=2.2, sat=1.08):
    lin = applelog_to_linear(rgb) @ M2020_709.T
    lin = np.maximum(lin, 0)
    out = oetf709(filmic(lin * exposure))
    return np.clip(saturate(out, sat), 0, 1)


def levels_grade(rgb, lo, mid, hi, sat):
    """Tone curve through the clip's own percentiles (luma), applied keeping hue, then saturation."""
    from numpy import interp
    y = rgb @ np.array([0.2126, 0.7152, 0.0722])
    xs = [0.0, lo, mid, hi, 1.0]
    ys = [0.0, 0.03, 0.46, 0.95, 1.0]
    # keep it monotone and smooth-ish: a few in-between points via a soft S
    grid = np.linspace(0, 1, 256)
    curve = np.interp(grid, xs, ys)
    curve = np.convolve(np.pad(curve, 8, mode='edge'), np.ones(17) / 17, mode='valid')
    ny = np.interp(y, grid, curve)
    out = rgb * (ny / np.maximum(y, 1e-4))[..., None]
    out = np.where(y[..., None] < 1e-4, ny[..., None], out)
    return np.clip(saturate(np.clip(out, 0, 1.2), sat), 0, 1)


def write_cube(path, fn):
    g = np.linspace(0, 1, N)
    b, gg, r = np.meshgrid(g, g, g, indexing='ij')  # .cube: red changes fastest
    rgb = np.stack([r, gg, b], -1).reshape(-1, 3)
    out = fn(rgb)
    with open(path, 'w') as f:
        f.write(f'LUT_3D_SIZE {N}\n')
        np.savetxt(f, out, fmt='%.6f')


# ── analysis: a few frames from the middle ───────────────────────────────────
def sample(path, start, L, matrix, grade=None):
    frames = []
    with tempfile.TemporaryDirectory() as tmp:
        for k in range(3):
            t = start + L * (0.2 + 0.3 * k)
            vf = f'scale=320:-2:in_color_matrix={matrix}:in_range=tv,format=rgb48le'
            raw = run(['ffmpeg', '-v', 'error', '-ss', f'{t:.2f}', '-i', path, '-frames:v', '1', '-vf', vf, '-f', 'rawvideo', '-']).stdout
            if not raw:
                continue
            a = np.frombuffer(raw, np.uint16).astype(np.float32) / 65535
            frames.append(a.reshape(-1, 3))
    rgb = np.concatenate(frames) if frames else np.full((10, 3), 0.5)
    if grade:
        rgb = grade(rgb)
    y = rgb @ np.array([0.2126, 0.7152, 0.0722])
    mx, mn = rgb.max(1), rgb.min(1)
    sat = float(((mx - mn) / np.maximum(mx, 1e-3)).mean())
    return sat, float(np.percentile(y, 1)), float(np.percentile(y, 50)), float(np.percentile(y, 99.5))


def prep(name):
    src = os.path.join(RAW, name)
    base = os.path.splitext(name)[0].lower().replace(' ', '-')
    dst = os.path.join(OUT, base + '.mp4')
    p = probe(src)
    L = min(LEN, max(1.0, p['dur'] - 0.3))
    start = max(0.0, (p['dur'] - L) / 2)  # the middle of the clip
    matrix = 'bt2020' if p['prim'] == 'bt2020' else 'bt709'
    sat, lo, mid, hi = sample(src, start, L, matrix)
    kind = kind_of(p, (sat, lo, hi))
    cube = os.path.join(tempfile.gettempdir(), base + '.cube')
    note = ''
    if kind == 'applelog':
        # set exposure so the middle of the picture lands at a pleasant mid-grey
        lin_mid = float(np.median(applelog_to_linear(np.array([mid]))))
        exp = float(np.clip(0.5 / max(lin_mid, 1e-3), 0.8, 9))
        write_cube(cube, lambda rgb: applelog_grade(rgb, exposure=exp, sat=1.2))
        note = f'exposure x{exp:.2f}'
    elif kind in ('dlogm', 'flat'):
        s = 1.55 if kind == 'dlogm' else 1.3
        write_cube(cube, lambda rgb: levels_grade(rgb, lo, mid, hi, s))
        note = f'levels {lo:.2f}/{mid:.2f}/{hi:.2f} sat x{s}'
    elif kind == 'normal' and (lo > 0.06 or hi < 0.8):
        write_cube(cube, lambda rgb: levels_grade(rgb, min(lo, 0.04), mid, max(hi, 0.85), 1.05))
        note = 'light auto-level'
    else:
        cube = None
    # video: middle cut, rotate upright, colour, 720p, fade in/out (it loops in the film)
    size = "scale='if(gt(iw,ih),1280,-2)':'if(gt(iw,ih),-2,1280)':flags=bicubic"
    vf = []
    if kind in ('hlg', 'pq'):
        tin = 'arib-std-b67' if kind == 'hlg' else 'smpte2084'
        vf += [f'zscale=t=linear:tin={tin}:npl=203:pin={p["prim"] or "bt2020"}', 'format=gbrpf32le', 'zscale=p=bt709', 'tonemap=hable:desat=0', 'zscale=t=bt709:m=bt709:r=tv', size]
    else:
        vf += [f'{size}:in_color_matrix={matrix}:in_range=tv', 'format=gbrp16le']
        if cube:
            vf += [f'lut3d=file={cube}:interp=tetrahedral']
        vf += ['scale=out_color_matrix=bt709:out_range=tv']
    vf += ['format=yuv420p', 'setsar=1', f'fade=t=in:st=0:d=0.5', f'fade=t=out:st={L - 0.5:.2f}:d=0.5']
    # sound: a soft, dreamy echo, gentle tone, even loudness, fades
    af = (f'highpass=f=90,lowpass=f=9500,aecho=0.8:0.82:70|190|430:0.32|0.2|0.11,'
          f'loudnorm=I=-20:TP=-2:LRA=11,afade=t=in:st=0:d=0.6,afade=t=out:st={max(0, L - 0.8):.2f}:d=0.8')
    cmd = ['ffmpeg', '-v', 'error', '-y', '-ss', f'{start:.2f}', '-t', f'{L:.2f}', '-i', src, '-vf', ','.join(vf),
           '-c:v', 'libx264', '-preset', 'medium', '-crf', '23', '-profile:v', 'high', '-r', '30',
           '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv']
    cmd += ['-af', af, '-c:a', 'aac', '-b:a', '96k', '-ac', '2'] if p['audio'] else ['-an']
    cmd += ['-map_metadata', '-1', '-map_chapters', '-1', '-movflags', '+faststart', dst]
    r = run(cmd, text=True)
    if r.returncode:
        print(f'  ✗ {name}: {r.stderr.strip()[-400:]}', flush=True)
        return None
    # a preview frame, to check the colour
    os.makedirs(os.path.join(RAW, '_previews'), exist_ok=True)
    run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{L / 2:.2f}', '-i', dst, '-frames:v', '1', '-vf', 'scale=-2:360', os.path.join(RAW, '_previews', base + '.jpg')])
    mb = os.path.getsize(dst) / 1e6
    print(f'  ✓ {name:28s} → {os.path.basename(dst):24s} {kind:8s} {note:28s} middle {start:5.1f}–{start + L:5.1f}s of {p["dur"]:.1f}s  {mb:.1f} MB', flush=True)
    return {'file': os.path.basename(dst), 'kind': kind, 'audio': p['audio'], 'mb': mb}


if __name__ == '__main__':
    import time
    t0 = time.time()
    os.makedirs(OUT, exist_ok=True)
    names = sorted(f for f in os.listdir(RAW) if f.lower().endswith(('.mp4', '.mov', '.m4v')) and (only is None or os.path.splitext(f)[0] in only or f in only))
    print(f'Preparing {len(names)} clips from {RAW} → {OUT}', flush=True)
    log = os.path.join(RAW, '_prepared.json')
    done = json.load(open(log)) if os.path.exists(log) else {}
    left = 0
    for n in names:
        dst = os.path.join(OUT, os.path.splitext(n)[0].lower().replace(' ', '-') + '.mp4')
        if SKIP_DONE and n in done and os.path.exists(dst):
            continue
        if time.time() - t0 > BUDGET:
            left += 1
            continue
        r = prep(n)
        if r:
            done[n] = r
            json.dump(done, open(log, 'w'), indent=1)
    print(f'done ({left} left)' if left else 'done', flush=True)
