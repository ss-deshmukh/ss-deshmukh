"""Writes assets/readme-orbit.svg: an ASCII sun with the planets circling it, seen slightly from above.

Motion is SVG animateMotion along each orbit, so the browser draws it smoothly at any frame rate.
Each planet is drawn twice, under and over the sun; the top copy shows only on the near half of the
orbit, so planets pass behind the sun and in front of it.

    python3 scripts/make-readme-orbit.py
"""
import math, random
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'assets' / 'readme-orbit.svg'
W, H = 860, 360
CX, CY, TILT = W / 2, H / 2, 0.28
SUN_R = 52
INK, LIGHT_INK, BG, LIGHT_BG = '#FFFFFF', '#24292F', '#0D1117', '#FFFFFF'
RAMP = '.:-=+*#%@'
CELL_W, CELL_H = 6, 10
SEED = 11

# name, orbit radius (px), glyph, font size; periods follow Kepler (T ~ r^1.5), scaled so Mercury takes 3 s
PLANETS = [('mercury', 72, 'o', 10), ('venus', 100, 'o', 14), ('earth', 130, '@', 15), ('mars', 160, 'o', 12),
           ('jupiter', 252, '@', 28), ('saturn', 310, '=@=', 20), ('uranus', 364, 'o', 16), ('neptune', 410, 'o', 16)]
BELT = (190, 212, 260)   # inner, outer radius, dot count
period = lambda r: 3.0 * (r / 72) ** 1.5


def orbit_path(rx, ry, cx=CX, cy=CY):
    # starts at the right, goes round the far side first, then the near side
    return f'M{cx + rx:.1f},{cy:.1f}A{rx:.1f},{ry:.1f} 0 1 0 {cx - rx:.1f},{cy:.1f}A{rx:.1f},{ry:.1f} 0 1 0 {cx + rx:.1f},{cy:.1f}'


def sun(rand):
    cols, rows = int(SUN_R * 2.6 / CELL_W) | 1, int(SUN_R * 2.6 / CELL_H) | 1
    body, corona = [], []
    for j in range(rows):
        for i in range(cols):
            x, y = (i - cols // 2) * CELL_W, (j - rows // 2) * CELL_H
            d = math.hypot(x, y) / SUN_R
            if d < 1:
                k = min(len(RAMP) - 1, int((1 - d ** 1.6) * len(RAMP) + rand.uniform(-0.6, 0.6)))
                body.append((x, y, RAMP[max(k, 0)]))
            elif d < 1.3 and rand.random() < 0.45:
                corona.append((x, y, rand.choice('.*+\'`')))
    out = [f'<circle cx="{CX}" cy="{CY}" r="{SUN_R * 0.98:.0f}" class="bg"/>']
    out.append('<g class="ink">' + ''.join(f'<text x="{CX + x:.0f}" y="{CY + y + 3:.0f}">{c}</text>' for x, y, c in body) + '</g>')
    for x, y, c in corona:
        dur = rand.uniform(1.2, 3.5)
        out.append(f'<text class="ink" x="{CX + x:.0f}" y="{CY + y + 3:.0f}" opacity="0">{c}'
                   f'<animate attributeName="opacity" values="0;.9;0" dur="{dur:.1f}s" begin="-{rand.uniform(0, dur):.1f}s" repeatCount="indefinite"/></text>')
    return ''.join(out)


def planet(name, r, glyph, size, phase, front):
    T, ry = period(r), r * TILT
    moon = ''
    if name == 'earth':
        moon = ('<text font-size="9">.<animateMotion dur="1.8s" repeatCount="indefinite" '
                'path="M11,0A11,3.5 0 1 0 -11,0A11,3.5 0 1 0 11,0"/></text>')
    show = (f'<animate attributeName="opacity" values="0;1" keyTimes="0;.5" calcMode="discrete" dur="{T:.2f}s" '
            f'begin="-{phase:.2f}s" repeatCount="indefinite"/>') if front else ''
    return (f'<g class="ink">{show}<g><animateMotion dur="{T:.2f}s" begin="-{phase:.2f}s" repeatCount="indefinite" '
            f'path="{orbit_path(r, ry)}"/><text font-size="{size}" y="{size * 0.32:.1f}">{glyph}</text>{moon}</g></g>')


def main():
    rand = random.Random(SEED)
    parts = []
    # background stars
    for _ in range(110):
        x, y, dur = rand.uniform(0, W), rand.uniform(0, H), rand.uniform(2, 6)
        lo = rand.uniform(0.05, 0.3)
        parts.append(f'<text class="ink" font-size="{rand.choice((7, 8, 9))}" x="{x:.0f}" y="{y:.0f}" opacity="{lo:.2f}">{rand.choice(".....+*")}'
                     f'<animate attributeName="opacity" values="{lo:.2f};.8;{lo:.2f}" dur="{dur:.1f}s" begin="-{rand.uniform(0, dur):.1f}s" repeatCount="indefinite"/></text>')
    # orbits
    for _, r, _, _ in PLANETS:
        parts.append(f'<ellipse class="orbit" cx="{CX}" cy="{CY}" rx="{r}" ry="{r * TILT:.1f}"/>')
    # asteroid belt: a flat ring of dots, turning slowly
    lo, hi, n = BELT
    dots = ''.join(f'<circle r="{rand.uniform(0.6, 1.3):.1f}" cx="{(rr := rand.uniform(lo, hi)) * math.cos(a := rand.uniform(0, math.tau)):.0f}" '
                   f'cy="{rr * math.sin(a):.0f}" opacity="{rand.uniform(0.25, 0.7):.2f}"/>' for _ in range(n))
    parts.append(f'<g transform="translate({CX} {CY}) scale(1 {TILT})"><g class="ink">'
                 f'<animateTransform attributeName="transform" type="rotate" from="0" to="-360" dur="120s" repeatCount="indefinite"/>{dots}</g></g>')
    phases = {name: rand.uniform(0, period(r)) for name, r, _, _ in PLANETS}
    parts += [planet(*p, phases[p[0]], False) for p in PLANETS]
    parts.append(sun(rand))
    parts += [planet(*p, phases[p[0]], True) for p in PLANETS]

    style = (f'text{{font:10px ui-monospace,"SF Mono",Menlo,Consolas,"DejaVu Sans Mono",monospace;text-anchor:middle}}'
             f'.ink{{fill:{INK}}}.bg{{fill:{BG}}}.orbit{{fill:none;stroke:{INK};stroke-opacity:.16;stroke-dasharray:1 6;stroke-linecap:round}}'
             f'@media (prefers-color-scheme:light){{.ink{{fill:{LIGHT_INK}}}.bg{{fill:{LIGHT_BG}}}.orbit{{stroke:{LIGHT_INK}}}}}')
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img" aria-label="The planets circling the sun, in ASCII">'
           f'<style>{style}</style>{"".join(parts)}</svg>\n')
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(svg)
    print(f'{OUT.relative_to(ROOT)}: {len(PLANETS)} planets, {len(svg) / 1024:.0f} KB')


if __name__ == '__main__':
    main()
