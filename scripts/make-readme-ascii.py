"""Turns a video clip into an animated ASCII SVG for the README (white characters, looping).

    python3 scripts/make-readme-ascii.py CLIP.mp4 [--start 0] [--end 7] [--fps 10] [--cols 56] [--out assets/readme-ascii.svg] [--preview DIR]

Needs ffmpeg. Each frame is a block of <text> rows; CSS shows one frame at a time, so GitHub plays it in the README.
"""
import argparse, subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAMP = ' .,:;-=+*%#@'          # dark to bright; no characters that need escaping in XML
CELL_W, CELL_H = 6, 10         # px per character on the page (monospace is about 0.6 as wide as tall)
COLOR, LIGHT = '#FFFFFF', '#24292F'


def frames(clip, start, end, fps, cols, rows):
    vf = f'fps={fps},scale={cols}:{rows}:flags=area,format=gray'
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(start), '-to', str(end), '-i', str(clip), '-vf', vf, '-f', 'rawvideo', '-'],
                         check=True, capture_output=True).stdout
    size = cols * rows
    return [raw[i:i + size] for i in range(0, len(raw) - size + 1, size)]


def to_ascii(frame, cols, rows):
    # half contrast stretch, half histogram equalisation: the snow keeps its texture instead of turning into a wall of '@'
    vals = sorted(frame)
    lo, hi = vals[len(vals) // 50], vals[-len(vals) // 50 - 1]
    span = max(hi - lo, 1)
    rank, n = {}, len(vals)
    for i, v in enumerate(vals):
        rank.setdefault(v, i)
    level = {v: 0.5 * min(max((v - lo) / span, 0), 1) + 0.5 * rank[v] / n for v in set(vals)}
    k = len(RAMP)
    out = []
    for y in range(rows):
        row = frame[y * cols:(y + 1) * cols]
        out.append(''.join(RAMP[min(k - 1, int(level[v] * k))] for v in row).rstrip())
    return out


def main():
    a = argparse.ArgumentParser()
    a.add_argument('clip'); a.add_argument('--start', type=float, default=0); a.add_argument('--end', type=float, default=7)
    a.add_argument('--fps', type=int, default=10); a.add_argument('--cols', type=int, default=56)
    a.add_argument('--out', default='assets/readme-ascii.svg'); a.add_argument('--preview')
    o = a.parse_args()

    w, h = map(int, subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height',
                                    '-of', 'csv=p=0', o.clip], check=True, capture_output=True, text=True).stdout.split(','))
    rows = round(o.cols * CELL_W * h / w / CELL_H)
    shots = [to_ascii(f, o.cols, rows) for f in frames(o.clip, o.start, o.end, o.fps, o.cols, rows)]
    n, dur = len(shots), len(shots) / o.fps
    W, H = o.cols * CELL_W, rows * CELL_H

    # every frame runs the same keyframes, offset so exactly one is visible at a time
    share = 100 / n
    style = (f'text{{font:{CELL_H}px/1 ui-monospace,"SF Mono",Menlo,Consolas,"DejaVu Sans Mono",monospace;white-space:pre}}'
             f'g{{fill:{COLOR};opacity:0;animation:f {dur:.3f}s step-end infinite}}'
             f'@keyframes f{{0%{{opacity:1}}{share:.4f}%{{opacity:0}}100%{{opacity:0}}}}'
             f'@media (prefers-color-scheme:light){{g{{fill:{LIGHT}}}}}')
    groups = []
    for i, shot in enumerate(shots):
        lines = ''.join(f'<text x="0" y="{(y + 1) * CELL_H - 2}" textLength="{len(line) * CELL_W}">{line}</text>'
                        for y, line in enumerate(shot) if line)
        groups.append(f'<g style="animation-delay:{i / o.fps - dur:.3f}s">{lines}</g>')
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img" aria-label="Skiing, in ASCII">'
           f'<style>{style}</style>{"".join(groups)}</svg>\n')
    out = ROOT / o.out
    out.parent.mkdir(exist_ok=True)
    out.write_text(svg)
    print(f'{o.out}: {n} frames, {o.cols}x{rows} characters, {dur:.1f}s loop, {len(svg) / 1024:.0f} KB')

    if o.preview:
        d = Path(o.preview); d.mkdir(parents=True, exist_ok=True)
        for i in (0, n // 3, 2 * n // 3, n - 1):
            (d / f'frame-{i:03d}.txt').write_text('\n'.join(shots[i]))


if __name__ == '__main__':
    main()
