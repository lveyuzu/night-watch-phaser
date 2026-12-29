#!/usr/bin/env python3
"""Bakes the photographic anomaly overlays from the four camera photos.

    python3 tools/bake_anomalies.py

Every overlay is cut from the same camera photo it is shown on (darkened, duplicated or
used to cover something), with a feathered alpha edge, so anomalies always match the
room's lighting, grain and perspective. The camera photos themselves are never modified.

Writes public/assets/anomalies/<layer>.png and src/config/anomaly-layers.json:
    { "<anomaly id>": [ { "key": "<layer>", "x": left, "y": top }, ... ] }
Gameplay metadata (camera, category, night) lives in src/config/anomalies.js.
Requires Pillow.
"""
import json
import os

from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CAMS = os.path.join(ROOT, 'public', 'assets', 'cams')
OUT = os.path.join(ROOT, 'public', 'assets', 'anomalies')


def cam(i):
    return Image.open(os.path.join(CAMS, f'cam{i}.jpg')).convert('RGB')


def mask(w, h, feather, shape='rect'):
    """Opaque centre, soft edge `feather` pixels wide."""
    m = Image.new('L', (w, h), 0)
    d = ImageDraw.Draw(m)
    f = feather
    if shape == 'ellipse':
        d.ellipse([f, f, w - 1 - f, h - 1 - f], fill=255)
    else:
        d.rectangle([f, f, w - 1 - f, h - 1 - f], fill=255)
    return m.filter(ImageFilter.GaussianBlur(max(0.5, f / 2))) if f else m


def dim(c, box, k, feather, shape='rect', grain=0.0):
    """The same region, darkened by factor k (light out / doorway shut)."""
    x, y, w, h = box
    region = c.crop((x, y, x + w, y + h))
    region = ImageEnhance.Brightness(region).enhance(k)
    region = ImageEnhance.Contrast(region).enhance(0.9)
    region.putalpha(mask(w, h, feather, shape))
    return region, x, y


def dimbright(c, box, k, lo, hi, feather, shape='rect', color=None):
    """Darken only the bright pixels in a region (windows/skylights going dark), so
    frames, mullions and walls around them stay untouched."""
    x, y, w, h = box
    region = c.crop((x, y, x + w, y + h))
    lum = region.convert('L').point(lambda v: 0 if v <= lo else 255 if v >= hi else int((v - lo) * 255 / (hi - lo)))
    lum = lum.filter(ImageFilter.GaussianBlur(1.2))
    dark = ImageEnhance.Brightness(region).enhance(k)
    if color:
        # Blown-out glass has no detail left to darken: use flat night glass with a hint of the old texture.
        dark = Image.blend(Image.new('RGB', region.size, color), dark, 0.25)
    dark.putalpha(ImageChops.multiply(lum, mask(w, h, feather, shape)))
    return dark, x, y


def stain(c, box, k, seed, feather=12, drip=0):
    """A dark organic seep on the room's own surface: the region darkened through a
    noise-shaped mask, so tiles and grain stay visible underneath. `drip` adds runs
    down a wall."""
    import random
    x, y, w, h = box
    region = c.crop((x, y, x + w, y + h))
    dark = ImageEnhance.Brightness(region).enhance(k)
    rnd = random.Random(seed)
    m = Image.new('L', (w, h), 0)
    d = ImageDraw.Draw(m)
    # Overlapping blobs, denser toward the centre.
    for _ in range(int(w * h / 260)):
        r = rnd.uniform(0.04, 0.16) * min(w, h)
        cx = w / 2 + rnd.gauss(0, w * 0.18)
        cy = h / 2 + rnd.gauss(0, h * 0.16) - (h * 0.2 if drip else 0)
        d.ellipse([cx - r, cy - r * 0.8, cx + r, cy + r * 0.8], fill=rnd.randint(150, 255))
    for _ in range(drip):
        dx = w / 2 + rnd.gauss(0, w * 0.2)
        d.line([(dx, h * 0.35), (dx + rnd.uniform(-2, 2), h * rnd.uniform(0.6, 0.97))], fill=220, width=rnd.randint(2, 4))
    m = m.filter(ImageFilter.GaussianBlur(2.2))
    # Speckle so the edge is ragged, then fade the box edges out.
    sp = Image.effect_noise((w, h), 60).point(lambda v: 255 if v > 120 else 150)
    m = ImageChops.multiply(m, sp).filter(ImageFilter.GaussianBlur(1.0))
    m = ImageChops.multiply(m, mask(w, h, feather))
    dark.putalpha(m)
    return dark, x, y


def dup(c, src, dest_xy, scale=1.0, feather=4, flip=False, k=1.0, shade_bottom=0.0):
    """A copy of an object placed elsewhere in the room (object appeared / moved)."""
    x, y, w, h = src
    region = c.crop((x, y, x + w, y + h))
    if flip:
        region = region.transpose(Image.FLIP_LEFT_RIGHT)
    if k != 1.0:
        region = ImageEnhance.Brightness(region).enhance(k)
    nw, nh = round(w * scale), round(h * scale)
    region = region.resize((nw, nh), Image.LANCZOS)
    # Rebuild the grain lost by scaling so it does not look pasted on.
    region = region.filter(ImageFilter.GaussianBlur(0.35))
    m = mask(nw, nh, feather)
    if shade_bottom:
        # Contact shadow: the base of the object sits darker on the floor.
        g = Image.linear_gradient('L').resize((nw, nh))
        shade = ImageEnhance.Brightness(region).enhance(1 - shade_bottom)
        region = Image.composite(shade, region, ImageChops.multiply(g, g))
    region.putalpha(m)
    return region, dest_xy[0], dest_xy[1]


def cover(c, src_xy, dest_box, feather=8, k=1.0):
    """Paint over an object with a nearby patch of wall/floor (object missing)."""
    x, y, w, h = dest_box
    sx, sy = src_xy
    region = c.crop((sx, sy, sx + w, sy + h))
    if k != 1.0:
        region = ImageEnhance.Brightness(region).enhance(k)
    region.putalpha(mask(w, h, feather))
    return region, x, y


SPEC = {
    # ---- CAM 01  WARD 09 ----
    'ward_windows': (0, [('dimbright', dict(box=(20, 0, 445, 200), k=0.14, lo=90, hi=160, feather=4, color=(17, 21, 23)))]),
    'ward_door': (0, [('dim', dict(box=(506, 136, 58, 132), k=0.07, feather=4))]),
    'ward_stand': (0, [('dup', dict(src=(114, 274, 106, 100), dest_xy=(52, 376), scale=1.32, feather=5, k=0.92, shade_bottom=0.35))]),
    'ward_lamp': (0, [('cover', dict(src_xy=(566, 0), dest_box=(412, 0, 120, 62), feather=10, k=0.95))]),
    'ward_cup': (0, [('cover', dict(src_xy=(134, 284), dest_box=(168, 280, 22, 16), feather=4))]),

    # ---- CAM 02  EAST CORRIDOR ----
    'corr_lamp': (1, [('dim', dict(box=(392, 130, 190, 230), k=0.22, feather=60, shape='ellipse')),
                      ('dim', dict(box=(420, 430, 140, 90), k=0.35, feather=30, shape='ellipse'))]),
    'corr_slit': (1, [('dim', dict(box=(298, 280, 34, 124), k=0.12, feather=6))]),
    'corr_door': (1, [('dim', dict(box=(414, 262, 38, 122), k=0.08, feather=4))]),
    'corr_walllamp': (1, [('dimbright', dict(box=(250, 180, 50, 70), k=0.15, lo=60, hi=150, feather=6)),
                          ('dimbright', dict(box=(560, 180, 60, 80), k=0.15, lo=60, hi=150, feather=6))]),

    # ---- CAM 03  NURSES HALL ----
    'hall_sky': (2, [('dimbright', dict(box=(390, 20, 172, 130), k=0.16, lo=90, hi=170, feather=8, shape='ellipse', color=(14, 18, 20)))]),
    'hall_backdoor': (2, [('dim', dict(box=(480, 330, 46, 70), k=0.08, feather=4))]),
    'hall_sign': (2, [('cover', dict(src_xy=(268, 288), dest_box=(220, 288, 44, 36), feather=7))]),
    'hall_bottles': (2, [('cover', dict(src_xy=(296, 432), dest_box=(356, 428, 64, 48), feather=10))]),
    'hall_lamp2': (2, [('dim', dict(box=(458, 228, 84, 56), k=0.2, feather=12, shape='ellipse'))]),

    # ---- CAM 04  WASHROOM ----
    'wash_lamp': (3, [('dim', dict(box=(190, 18, 180, 120), k=0.14, feather=30, shape='ellipse')),
                      ('dim', dict(box=(60, 60, 420, 330), k=0.55, feather=120, shape='ellipse'))]),
    'wash_stall': (3, [('dim', dict(box=(630, 140, 170, 270), k=0.3, feather=36))]),
    'ward_stain': (0, [('stain', dict(box=(250, 400, 230, 120), k=0.22, seed=4, feather=14))]),
    'hall_stain': (2, [('stain', dict(box=(640, 180, 130, 150), k=0.2, seed=7, feather=12, drip=6))]),
    'wash_seep': (3, [('stain', dict(box=(150, 120, 140, 130), k=0.3, seed=11, feather=12, drip=5))]),
    'wash_radiator': (3, [('cover', dict(src_xy=(150, 182), dest_box=(150, 226, 152, 46), feather=9))]),
}


# The resident: a veiled "spirit" figure from Frederick Hudson's spirit photographs (1872),
# The Metropolitan Museum of Art, Open Access (CC0). Downloaded once into .asset-cache/.
RESIDENT_SRC = ('https://upload.wikimedia.org/wikipedia/commons/4/49/'
                '-Album_of_Spirit_Photographs-_MET_DP204723.jpg')
RESIDENT_CROP = (1150, 2080, 1670, 2840)
RESIDENT_POLY = [(125, 100), (150, 66), (210, 62), (250, 90), (290, 140), (310, 230), (330, 320),
                 (360, 380), (410, 430), (445, 500), (460, 580), (450, 640), (420, 690), (300, 715),
                 (150, 715), (100, 690), (60, 640), (40, 570), (35, 470), (45, 380), (70, 300),
                 (100, 240), (115, 200), (120, 150)]


def bake_resident():
    """Cut the veiled figure out of the scan by a hand-traced outline, greyscale it, deepen
    the hollow under the hood and let the hem dissolve into the dark."""
    import urllib.request
    cache = os.path.join(ROOT, '.asset-cache')
    os.makedirs(cache, exist_ok=True)
    path = os.path.join(cache, 'spirit_album_met_dp204723.jpg')
    if not os.path.exists(path):
        req = urllib.request.Request(RESIDENT_SRC, headers={'User-Agent': 'night-watch-asset-build/1.0'})
        with urllib.request.urlopen(req) as r, open(path, 'wb') as f:
            f.write(r.read())
    src = Image.open(path).convert('RGB').crop(RESIDENT_CROP)
    g = ImageEnhance.Contrast(src.convert('L')).enhance(1.6)
    g = g.point(lambda v: int(255 * (v / 255) ** 1.4))   # darker folds, the veil still glows
    m = Image.new('L', src.size, 0)
    ImageDraw.Draw(m).polygon(RESIDENT_POLY, fill=255)
    # Volume: darken toward the outline, so the veil reads as cloth over a body.
    rim = m.filter(ImageFilter.GaussianBlur(28)).point(lambda v: int(90 + 165 * (v / 255) ** 0.8))
    # Overhead light: the hood glows, the hem sinks into shadow.
    top = Image.linear_gradient('L').resize(src.size).point(lambda v: int(255 - 0.45 * v))
    # The void under the hood where a face should be.
    void = Image.new('L', src.size, 255)
    ImageDraw.Draw(void).polygon([(186, 96), (214, 92), (236, 128), (234, 176), (212, 190), (194, 160)], fill=105)
    void = void.filter(ImageFilter.GaussianBlur(11))
    for shade in (rim, top, void):
        g = ImageChops.multiply(g, shade)
    m = m.filter(ImageFilter.GaussianBlur(3))
    hem = Image.linear_gradient('L').resize(src.size).point(lambda v: 255 if v < 190 else max(0, int(255 - (v - 190) * 3.9)))
    m = ImageChops.multiply(m, hem)
    out = Image.merge('RGBA', (g, g, g, m))
    out = out.crop(out.getbbox())
    dest = os.path.join(ROOT, 'public', 'assets', 'entity')
    os.makedirs(dest, exist_ok=True)
    out.save(os.path.join(dest, 'resident.png'), optimize=True)
    print('resident.png', out.size)


def bake_patient():
    """The Patient: the woman from knockingcamera.png without the raised arm, desaturated,
    with the cut-off bottom dissolving into the dark so she can rise out of any shadow."""
    src = Image.open(os.path.join(CAMS, 'knockingcamera.png')).convert('RGBA')
    im = src.crop((168, 0, 402, 313))
    w, h = im.size
    rgb = ImageEnhance.Color(im.convert('RGB')).enhance(0.15)
    rgb = ImageEnhance.Contrast(rgb).enhance(1.15)
    alpha = im.split()[3]
    fade = Image.linear_gradient('L').resize((w, h)).point(lambda v: 255 if v < 150 else max(0, int(255 - (v - 150) * 2.43)))
    side = Image.new('L', (w, h), 0)
    ImageDraw.Draw(side).rectangle([6, 0, w - 7, h], fill=255)
    side = side.filter(ImageFilter.GaussianBlur(4))
    rgb.putalpha(ImageChops.multiply(ImageChops.multiply(alpha, fade), side))
    out = os.path.join(ROOT, 'public', 'assets', 'entity')
    os.makedirs(out, exist_ok=True)
    rgb.save(os.path.join(out, 'patient.png'), optimize=True)


def main():
    os.makedirs(OUT, exist_ok=True)
    cams = [cam(i) for i in range(4)]
    ops = {'dim': dim, 'dimbright': dimbright, 'dup': dup, 'cover': cover, 'stain': stain}
    manifest = {}
    for aid, (ci, layers) in SPEC.items():
        out = []
        for n, (op, kw) in enumerate(layers):
            img, x, y = ops[op](cams[ci], **kw)
            key = f'{aid}_{n}'
            img.save(os.path.join(OUT, key + '.png'), optimize=True)
            out.append({'key': key, 'x': x, 'y': y})
        manifest[aid] = out
    with open(os.path.join(ROOT, 'src', 'config', 'anomaly-layers.json'), 'w') as f:
        json.dump(manifest, f, indent=1)
    bake_patient()
    bake_resident()
    print(f'{len(manifest)} anomalies baked into {OUT}, plus entity/patient.png')


if __name__ == '__main__':
    main()
