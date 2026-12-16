"""Turns the portrait and the company names into dot positions for the site.

Writes Int16 little-endian xyz triplets (value / 8192 = world units) to site/assets/data/.
Usage: python3 scripts/make-points.py [--preview DIR]
"""
import math, struct, sys
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'site/assets/data'
PHOTO = ROOT / 'photo.png'   # your photo, background removed (alpha); not kept in the repo
FONT = '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'
SCALE = 8192
preview = Path(sys.argv[sys.argv.index('--preview') + 1]) if '--preview' in sys.argv else None


def write(name, pts):
    with open(OUT / name, 'wb') as f:
        for x, y, z in pts:
            f.write(struct.pack('<hhh', *(max(-32767, min(32767, round(v * SCALE))) for v in (x, y, z))))
    print(f'{name}: {len(pts)} points, {(OUT / name).stat().st_size // 1024} KB')


def dither(gray, target, width):
    """Floyd-Steinberg at a fixed resolution, with the tones scaled so about `target` dots come out."""
    h = round(width * gray.height / gray.width)
    small = gray.resize((width, h), Image.LANCZOS)
    total = sum(small.get_flattened_data()) / 255
    gain = min(1.0, target / max(total, 1))
    return small.point(lambda v: round(v * gain)).convert('1')


# The portrait ---------------------------------------------------------------
TOP, FACE_X, FACE_Y = 150, 480, 430


def relief(x, y, lum):
    """Depth for a photo pixel: an ellipsoid head over a flatter, deeper torso."""
    hx, hy = (x - FACE_X) / 180, (y - FACE_Y) / 255
    head = math.sqrt(max(0.0, 1 - hx * hx - hy * hy)) * 0.42
    tx, ty = (x - 450) / 520, (y - 1060) / 430
    torso = math.sqrt(max(0.0, 1 - tx * tx - ty * ty)) * 0.34 - 0.12
    return max(head, torso, -0.12) + lum * 0.03


def outline(mask, spacing):
    """Evenly spaced points along the edge of the mask, in photo pixels."""
    edge = ImageChops.subtract(mask, mask.filter(ImageFilter.MinFilter(5)))
    px, (W, H) = edge.load(), edge.size
    cell, grid, pts = spacing, {}, []
    for y in range(TOP, H - 2):          # the bottom edge is the crop, not the outline
        for x in range(W):
            if px[x, y] < 128:
                continue
            gx, gy = int(x // cell), int(y // cell)
            near = any(abs(qx - x) < spacing and abs(qy - y) < spacing and (qx - x) ** 2 + (qy - y) ** 2 < spacing ** 2
                       for i in (-1, 0, 1) for j in (-1, 0, 1) for qx, qy in grid.get((gx + i, gy + j), ()))
            if not near:
                grid.setdefault((gx, gy), []).append((x, y))
                pts.append((x, y))
    return pts


def face():
    src = Image.open(PHOTO)
    im, alpha = src.convert('L'), src.getchannel('A')
    hard = alpha.point(lambda v: 255 if v > 128 else 0)
    mask = hard.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(2))   # pull the fill in from the outline
    gray = ImageOps.autocontrast(im, cutoff=1, mask=hard).filter(ImageFilter.UnsharpMask(radius=6, percent=160, threshold=2))
    # the face carries the likeness, so the shirt gets fewer dots
    weight = Image.new('L', im.size, 0)
    for y in range(im.height):
        w = 255 if y < 600 else round(255 * max(0.42, 1 - (y - 600) / 160))
        weight.paste(w, (0, y, im.width, y + 1))
    gray = Image.composite(gray, Image.new('L', im.size, 0), mask)
    gray = ImageChops.multiply(gray, weight).point(lambda v: round(255 * (v / 255) ** 1.25))
    gray = gray.crop((0, TOP, im.width, im.height))
    dots = dither(gray, 7200, 330)
    s = 2.3 / (im.height - TOP)  # world units per photo pixel
    to_world = lambda x, y, lum: ((x - 470) * s, -(y - 610) * s, relief(x, y, lum))

    sx = im.width / dots.width
    pts, px = [], dots.load()
    for j in range(dots.height):
        for i in range(dots.width):
            if px[i, j]:
                x, y = (i + 0.5) * sx, TOP + (j + 0.5) * sx
                lum = gray.getpixel((min(int(x), gray.width - 1), min(int(y) - TOP, gray.height - 1))) / 255
                pts.append(to_world(x, y, lum))
    edge = [to_world(x, y, 0.5) for x, y in outline(hard, 4.5)]
    if preview:
        view = Image.new('L', (im.width, im.height - TOP), 0)
        d = ImageDraw.Draw(view)
        for x, y, _ in pts + edge:
            X, Y = x / s + 470, -y / s + 610 - TOP
            d.point((X, Y), fill=255)
        view.save(preview / 'face-dots.png')
    write('face.bin', pts)
    write('face-outline.bin', edge)


# Names as dot lettering ---------------------------------------------------------
def lettering(text, name, height=0.42, target=1400):
    font = ImageFont.truetype(FONT, 160)
    l, t, r, b = font.getbbox(text)
    img = Image.new('L', (r - l + 20, b - t + 20), 0)
    ImageDraw.Draw(img).text((10 - l, 10 - t), text, font=font, fill=255)
    dots = dither(img, target, 160)
    W, H = dots.size
    s = height / H
    px = dots.load()
    pts = [((i - W / 2) * s, -(j - H / 2) * s, 0.0) for j in range(H) for i in range(W) if px[i, j]]
    if preview:
        dots.convert('L').resize((W * 4, H * 4), Image.NEAREST).save(preview / f'{name}.png')
    write(f'{name}.bin', pts)


# Logos sampled from screenshots in scripts/sources ---------------------------------
def logo(path, name, ink, height, target, colour=None):
    """Dots on the logo's ink pixels. ink(r, g, b) -> 0..1. With colour, also writes name.rgb (RGB bytes per dot)."""
    src = Image.open(ROOT / 'scripts/sources' / path).convert('RGB')
    w, h = src.size
    mask = Image.new('L', src.size)
    mask.putdata([round(255 * ink(*p)) for p in src.get_flattened_data()])
    box = mask.point(lambda v: 255 if v > 100 else 0).getbbox()
    src, mask = src.crop(box), mask.crop(box)
    big = (src.width * 6, src.height * 6)
    src, mask = src.resize(big, Image.LANCZOS), mask.resize(big, Image.LANCZOS)
    dots = dither(mask, target, 200)
    W, H = dots.size
    s, sx = height / H, big[0] / W
    px, pts, rgb = dots.load(), [], bytearray()
    for j in range(H):
        for i in range(W):
            if px[i, j]:
                pts.append(((i - W / 2) * s, -(j - H / 2) * s, 0.0))
                if colour:
                    rgb.extend(colour(*src.getpixel((min(int((i + 0.5) * sx), big[0] - 1), min(int((j + 0.5) * sx), big[1] - 1)))))
    write(f'{name}.bin', pts)
    if colour:
        (OUT / f'{name}.rgb').write_bytes(bytes(rgb))
    if preview:
        dots.convert('L').resize((W * 3, H * 3), Image.NEAREST).save(preview / f'{name}.png')


def principal_ink(r, g, b):
    # anything clearly darker or more coloured than the white page; the faint frame lines stay out
    d = max(255 - r, 255 - g, 255 - b)
    return min(1.0, max(0.0, (d - 70) / 120))


def principal_colour(r, g, b):
    # the icon keeps its own blues; the grey wordmark becomes Principal blue so it reads on a dark page
    if b - r > 40:
        return (r, g, b)
    return (40, 125, 255)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    if preview:
        preview.mkdir(parents=True, exist_ok=True)
    face()
    lettering('Microsoft', 'word-microsoft')
    logo('procurabl.png', 'logo-procurabl', lambda r, g, b: min(1.0, max(0.0, ((r + g + b) / 3 - 110) / 110)), 0.42, 1500)
    logo('principal.png', 'logo-principal', principal_ink, 0.42, 1700, principal_colour)
