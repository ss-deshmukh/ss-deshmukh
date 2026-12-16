"""Writes assets/readme-dots.svg: dots drift in, spell each word in turn, then scatter and loop.

The same dots are reused for every word, so they morph from one word into the next.
Pure SVG + SMIL, no scripts, so GitHub renders it in the README.

    python3 scripts/make-readme-dots.py [--preview DIR]
"""
import math, random, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'assets' / 'readme-dots.svg'
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
WORDS = ['SS DESHMUKH', 'DATA ENGINEER', 'FULL-STACK', 'BLOCKCHAIN']
W, H, N = 860, 150, 560          # canvas, dot count
MOVE, HOLD, IN = 1.4, 2.2, 1.6   # seconds: morph, hold on a word, drift in / out
WAVE = 0.5                       # seconds a morph sweeps across from left to right
COLOR = '#FFFFFF'
LIGHT = '#24292F'                # used when GitHub is in light mode, where white would vanish
SEED = 7


def word_points(text, rand):
    """N points spread evenly over the word, centred in the canvas."""
    size, font = 96, None
    while True:
        font = ImageFont.truetype(FONT, size)
        l, t, r, b = font.getbbox(text)
        if r - l <= W - 60 and b - t <= H - 40:
            break
        size -= 2
    img = Image.new('L', (W, H), 0)
    ImageDraw.Draw(img).text(((W - (r - l)) / 2 - l, (H - (b - t)) / 2 - t), text, font=font, fill=255)
    px = img.load()
    inside = lambda x, y: 0 <= x < W and 0 <= y < H and px[int(x), int(y)] > 128
    # finest lattice that still gives at least N points, then drop evenly down to N
    step = 8.0
    while True:
        pts = [(x + rand.uniform(-0.12, 0.12) * step, y + rand.uniform(-0.12, 0.12) * step)
               for y in [i * step * 0.866 for i in range(int(H / (step * 0.866)) + 1)]
               for x in [j * step + (step / 2 if int(round(y / (step * 0.866))) % 2 else 0) for j in range(int(W / step) + 1)]
               if inside(x, y)]
        if len(pts) >= N:
            break
        step *= 0.95
    rand.shuffle(pts)
    pts = pts[:N]
    pts.sort(key=lambda p: (p[0], p[1]))   # left to right, so dot i lands in the same region of every word
    return pts


def scatter(rand):
    pts = []
    for _ in range(N):
        a, r = rand.uniform(0, math.tau), rand.uniform(0.55, 1.2)
        pts.append((W / 2 + math.cos(a) * r * W * 0.55, H / 2 + math.sin(a) * r * H * 1.1))
    return pts


def timeline():
    """(state index, time) keyframes; state -1 is the scatter."""
    keys, t = [(-1, 0.0)], IN
    for w in range(len(WORDS)):
        keys.append((w, t)); t += HOLD
        keys.append((w, t)); t += MOVE
    keys[-1] = (len(WORDS) - 1, keys[-1][1])
    t = keys[-1][1] + IN
    keys.append((-1, t))
    return keys, t


def main():
    rand = random.Random(SEED)
    words = [word_points(w, rand) for w in WORDS]
    start = end = scatter(rand)   # same scatter at both ends, so the loop has no jump
    keys, total = timeline()
    total += 0.4
    f = lambda v: f'{v:.0f}'
    spline = '.6 0 .25 1'
    dots = []
    for i in range(N):
        lag = WAVE * words[0][i][0] / W   # the sweep: dots on the left move first
        times, xs, ys = [0.0], [], []
        for k, (state, t) in enumerate(keys):
            p = (start if k == 0 else end)[i] if state < 0 else words[state][i]
            if k:
                times.append(min(t + (lag if k < len(keys) - 1 else 0), total) / total)
            xs.append(p[0]); ys.append(p[1])
        times.append(1.0); xs.append(start[i][0]); ys.append(start[i][1])
        times = [min(max(a, times[j - 1] + 1e-3 if j else 0), 1) for j, a in enumerate(times)]
        times[-1] = 1
        kt = ';'.join(f'{t:.3f}'.rstrip('0').rstrip('.') for t in times)
        ks = ';'.join([spline] * (len(times) - 1))
        r = rand.uniform(1.4, 2.2)
        op = rand.uniform(0.65, 1)
        moves = ';'.join(f'{f(x)} {f(y)}' for x, y in zip(xs, ys))
        dots.append(f'<circle r="{r:.1f}" opacity="{op:.2f}"><animateTransform attributeName="transform" type="translate" '
                    f'dur="{total:.1f}s" repeatCount="indefinite" calcMode="spline" keyTimes="{kt}" keySplines="{ks}" values="{moves}"/></circle>')
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img" aria-label="{", ".join(WORDS)}">'
           f'<title>{" · ".join(WORDS)}</title><style>@media (prefers-color-scheme: light) {{ g {{ fill: {LIGHT} }} }}</style><g fill="{COLOR}">{"".join(dots)}</g></svg>\n')
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(svg)
    print(f'{OUT.relative_to(ROOT)}: {N} dots, {total:.1f}s loop, {len(svg) / 1024:.0f} KB')

    if '--preview' in sys.argv:
        d = Path(sys.argv[sys.argv.index('--preview') + 1]); d.mkdir(parents=True, exist_ok=True)
        for k, pts in enumerate([start] + words):
            img = Image.new('RGB', (W, H), (13, 17, 23)); dr = ImageDraw.Draw(img)
            for x, y in pts:
                dr.ellipse((x - 1.8, y - 1.8, x + 1.8, y + 1.8), fill=(255, 255, 255))
            img.save(d / f'dots-{k}.png')


if __name__ == '__main__':
    main()
