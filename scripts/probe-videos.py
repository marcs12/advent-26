#!/usr/bin/env python3
"""Probe every video in a folder: size, length, codec, bit depth, colour tags, camera, local date."""
import json, subprocess, sys, os, datetime, re

def probe(path):
    d = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', path], capture_output=True, text=True).stdout or '{}')
    v = next((s for s in d.get('streams', []) if s.get('codec_type') == 'video'), {})
    a = any(s.get('codec_type') == 'audio' for s in d.get('streams', []))
    tags = {k.lower(): val for k, val in d.get('format', {}).get('tags', {}).items()}
    vt = {k.lower(): val for k, val in v.get('tags', {}).items()}
    rot = next((x.get('rotation') for x in v.get('side_data_list', []) if 'rotation' in x), vt.get('rotate'))
    # when, in local time
    when = None
    cd = tags.get('com.apple.quicktime.creationdate')
    if cd:
        try: when = datetime.datetime.fromisoformat(cd.replace('Z', '+00:00')[:19])
        except Exception: pass
    if when is None and tags.get('creation_time'):
        when = datetime.datetime.fromisoformat(tags['creation_time'].replace('Z', '+00:00')).replace(tzinfo=None)
        off = tags.get('com.samsung.android.utc_offset')
        if off:
            m = re.match(r'([+-])(\d\d)(\d\d)', off)
            if m:
                sign = 1 if m.group(1) == '+' else -1
                when += sign * datetime.timedelta(hours=int(m.group(2)), minutes=int(m.group(3)))
    if when is None:
        when = datetime.datetime.fromtimestamp(os.path.getmtime(path))
    make = tags.get('com.apple.quicktime.make') or ('Samsung' if 'com.samsung.android.utc_offset' in tags else '') or ''
    enc = ' '.join([vt.get('handler_name', ''), vt.get('encoder', ''), tags.get('encoder', ''), tags.get('com.apple.quicktime.model', '')])
    if 'DJI' in enc.upper() or tags.get('major_brand', '').strip() == 'isom' and 'dji' in json.dumps(tags).lower():
        make = 'DJI'
    pix = v.get('pix_fmt', '')
    return {
        'file': os.path.basename(path), 'mb': round(os.path.getsize(path) / 1e6), 'dur': round(float(d.get('format', {}).get('duration', 0)), 1),
        'codec': v.get('codec_name'), 'size': f"{v.get('width')}x{v.get('height')}", 'pix': pix, '10bit': '10' in pix or '12' in pix,
        'trc': v.get('color_transfer'), 'prim': v.get('color_primaries'), 'rot': rot, 'audio': a,
        'make': make, 'model': tags.get('com.apple.quicktime.model', ''), 'enc': enc.strip(), 'when': when.isoformat(timespec='minutes'),
    }

if __name__ == '__main__':
    folder = sys.argv[1]
    rows = [probe(os.path.join(folder, f)) for f in sorted(os.listdir(folder)) if f.lower().endswith(('.mp4', '.mov', '.m4v'))]
    for r in rows:
        print(f"{r['file']:28s} {r['mb']:6d}MB {r['dur']:6.1f}s {r['codec']:6s} {r['size']:10s} {r['pix']:14s} trc={r['trc']} prim={r['prim']} rot={r['rot']} audio={r['audio']} {r['make']} {r['model']} | {r['enc'][:40]} | {r['when']}")
    json.dump(rows, open(os.path.join(folder, '_probe.json'), 'w'), indent=1, default=str)
