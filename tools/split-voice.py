"""Cuts the long recordings in a folder into voice/NNN.mp3 (one per line of voice/lines.json) and writes voice/index.json.
Usage: python tools/split-voice.py <folder with 1.mp3, 2.mp3 ... and cuts.json>
cuts.json: [[first_line, [cut seconds between consecutive lines]], ...], one entry per recording."""
import json, sys, pathlib
src = pathlib.Path(sys.argv[1]); out = pathlib.Path(__file__).resolve().parent.parent / 'voice'
keys = list(json.loads((out / 'lines.json').read_text('utf-8'))); f = out / 'index.json'; index = json.loads(f.read_text('utf-8')) if f.exists() else {}   # التسجيلات الجديدة تُضاف إلى الموجودة
BR = [0,32,40,48,56,64,80,96,112,128,160,192,224,256,320]; SR = [44100,48000,32000]
def frames(b):
    i = 0
    if b[:3] == b'ID3': i = 10 + (b[6]<<21 | b[7]<<14 | b[8]<<7 | b[9])
    r = []
    while i + 4 <= len(b):
        if b[i] != 0xFF or b[i+1] & 0xFE != 0xFA: i += 1; continue          # MPEG-1 Layer III
        br, sr = b[i+2] >> 4, b[i+2] >> 2 & 3
        if br in (0, 15) or sr == 3: i += 1; continue
        n = 144000 * BR[br] // SR[sr] + (b[i+2] >> 1 & 1); f = b[i:i+n]; i += n
        if b'Xing' in f[:64] or b'Info' in f[:64]: continue
        r.append((f, 1152 / SR[sr]))
    return r
for n, (first, cuts) in enumerate(json.loads((src / 'cuts.json').read_text('utf-8')), 1):
    fr = frames((src / f'{n}.mp3').read_bytes()); d = fr[0][1]; edges = [0] + [round(c / d) for c in cuts] + [len(fr)]
    print(n, round(len(fr) * d, 2), 's', len(edges) - 1, 'lines')
    for j, (a, b) in enumerate(zip(edges, edges[1:])):
        assert b > a; name = f'{first + j:03}.mp3'; (out / name).write_bytes(b''.join(f for f, _ in fr[a:b])); index[keys[first + j - 1]] = [name, round((b - a) * d, 2)]
assert len(index) == len(keys), (len(index), len(keys))
(out / 'index.json').write_text(json.dumps(index, ensure_ascii=False), 'utf-8')
