#!/usr/bin/env python3
"""Pocket Zen Sort — иконка приложения без внешних ассетов (Pillow)."""
import os
import math
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES = os.path.join(ROOT, "android", "res")
S = 1024
SS = 3


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def radial(size, center, radius, stops):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    cx, cy = center
    steps = 140
    for i in range(steps, 0, -1):
        t = i / steps
        r = radius * t
        c = stops(min(1.0, t))
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=c + (255,))
    return img


def pick_font(size, bold=False):
    names = ["msyh.ttc", "msyhbd.ttc", "YuGothM.ttc", "simsun.ttc", "seguisb.ttf", "segoeuib.ttf", "arialbd.ttf", "arial.ttf"]
    for n in names:
        p = os.path.join(os.environ.get("WINDIR", r"C:\Windows"), "Fonts", n)
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                pass
    return ImageFont.load_default()


def make_icon():
    W = S * SS
    base = Image.new("RGBA", (W, W), (21, 14, 9, 255))
    d = ImageDraw.Draw(base)

    # warm vertical gradient
    for y in range(W):
        t = y / W
        if t < 0.62:
            c = lerp((52, 32, 19), (92, 58, 33), t / 0.62)
        else:
            c = lerp((92, 58, 33), (32, 21, 14), (t - 0.62) / 0.38)
        d.line([(0, y), (W, y)], fill=c + (255,))

    # soft top light
    glow = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([-W * .2, -W * .42, W * .8, W * .35], fill=(255, 230, 180, 120))
    glow = glow.filter(ImageFilter.GaussianBlur(W * .10))
    base.alpha_composite(glow)

    # enso brush ring
    enso = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    ed = ImageDraw.Draw(enso)
    cx = cy = W * 0.5
    rr = W * 0.355
    for k in range(22):
        a0 = math.radians(-120 + k * 13.0)
        a1 = a0 + math.radians(15.5)
        wobble = 1.0 + 0.02 * math.sin(k * 0.7)
        width = int(W * (0.014 + 0.014 * (0.5 + 0.5 * math.sin(k * 0.9))))
        col = (236, 194, 120, int(115 + 55 * (0.5 + 0.5 * math.sin(k * 1.3))))
        ed.arc([cx - rr * wobble, cy - rr * wobble, cx + rr * wobble, cy + rr * wobble],
               math.degrees(a0), math.degrees(a1), fill=col, width=width)
    enso = enso.filter(ImageFilter.GaussianBlur(W * 0.003))
    base.alpha_composite(enso)

    # table
    table = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    td = ImageDraw.Draw(table)
    top = int(W * 0.66)
    td.rounded_rectangle([W * 0.10, top, W * 0.90, W * 0.80], radius=int(W * 0.06), fill=(58, 36, 21, 255))
    for i in range(26):
        y = top + (W * 0.14) * (i / 26.0)
        td.line([(W * 0.13, y), (W * 0.87, y)], fill=(120, 77, 41, 26), width=2)
    td.rounded_rectangle([W * 0.10, top, W * 0.90, int(W * 0.80)], radius=int(W * 0.06),
                         outline=(203, 154, 88, 180), width=int(W * 0.006))
    table = table.filter(ImageFilter.GaussianBlur(W * 0.0015))
    base.alpha_composite(table)

    # coin stack (bottom -> top)
    coins = [
        (W * 0.50, W * 0.575, W * 0.155, (94, 138, 92), (142, 190, 132)),   # jade
        (W * 0.50, W * 0.525, W * 0.160, (196, 145, 70), (232, 184, 100)),  # brass
        (W * 0.50, W * 0.470, W * 0.165, (196, 158, 154), (232, 199, 200)), # blush pearl
    ]
    shadow = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.ellipse([W * .28, W * .60, W * .72, W * .695], fill=(0, 0, 0, 120))
    shadow = shadow.filter(ImageFilter.GaussianBlur(W * .025))
    base.alpha_composite(shadow)

    for (ccx, ccy, r, edge, face) in coins:
        # side edge
        d = ImageDraw.Draw(base)
        d.ellipse([ccx - r, ccy - r * 0.52, ccx + r, ccy + r * 0.62], fill=edge + (255,))
        # top face
        d.ellipse([ccx - r, ccy - r * 0.64, ccx + r, ccy + r * 0.40], fill=face + (255,))
        # rim / bevel
        d.ellipse([ccx - r * .98, ccy - r * .62, ccx + r * .98, ccy + r * .38],
                  outline=(255, 244, 220, 210), width=int(W * .006))
        d.ellipse([ccx - r * .80, ccy - r * .49, ccx + r * .80, ccy + r * .25],
                  outline=(255, 252, 240, 120), width=int(W * .004))
        # pearl highlight
    hi = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    hd = ImageDraw.Draw(hi)
    hd.ellipse([W * .34, W * .34, W * .60, W * .45], fill=(255, 255, 245, 95))
    hi = hi.filter(ImageFilter.GaussianBlur(W * .018))
    base.alpha_composite(hi)

    # top coin emblem
    cx, cy = W * 0.50, W * 0.465
    r = W * 0.165
    d = ImageDraw.Draw(base)
    d.ellipse([cx - r * .64, cy - r * .40, cx + r * .64, cy + r * .20],
              outline=(96, 64, 40, 165), width=int(W * .007))
    font = pick_font(int(W * 0.16), True)
    text = "禅"
    bbox = d.textbbox((0, 0), text, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    tx = cx - tw / 2 - bbox[0]
    ty = cy - r * 0.10 - th / 2 - bbox[1]
    # shadow + glyph
    d.text((tx + W * .004, ty + W * .006), text, font=font, fill=(40, 24, 14, 150))
    d.text((tx, ty), text, font=font, fill=(255, 244, 216, 245))

    # sakura petal top right
    petal = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    pd = ImageDraw.Draw(petal)
    px, py = W * 0.735, W * 0.255
    pd.ellipse([px - W * .055, py - W * .020, px + W * .055, py + W * .020], fill=(247, 185, 190, 235))
    pd.ellipse([px - W * .045, py - W * .030, px + W * .012, py + W * .010], fill=(255, 219, 219, 210))
    petal = petal.rotate(-28, resample=Image.BICUBIC, center=(px, py))
    base.alpha_composite(petal)

    # tiny gold dust
    dust = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    dd = ImageDraw.Draw(dust)
    pts = [(0.24, 0.34, 5), (0.30, 0.21, 3), (0.79, 0.43, 4), (0.70, 0.69, 3), (0.19, 0.55, 3), (0.83, 0.31, 2)]
    for (x, y, rad) in pts:
        dd.ellipse([W * x - rad, W * y - rad, W * x + rad, W * y + rad], fill=(255, 219, 142, 190))
    dust = dust.filter(ImageFilter.GaussianBlur(1))
    base.alpha_composite(dust)

    # vignette + top gloss
    vig = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    vd = ImageDraw.Draw(vig)
    vd.rectangle([0, 0, W, W], fill=(0, 0, 0, 0))
    vd.ellipse([-W * .2, -W * .2, W * 1.2, W * 1.2], outline=(0, 0, 0, 0), width=0)
    for i in range(30):
        alpha = int(2.2 * i)
        vd.rectangle([i * W / 120, 0, W - i * W / 120, W], outline=(0, 0, 0, alpha), width=int(W / 120))
    base.alpha_composite(vig)

    gloss = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    gd2 = ImageDraw.Draw(gloss)
    gd2.ellipse([W * .16, W * .03, W * .84, W * .22], fill=(255, 255, 255, 35))
    gloss = gloss.filter(ImageFilter.GaussianBlur(W * .045))
    base.alpha_composite(gloss)

    return base.resize((S, S), Image.LANCZOS)


def main():
    icon = make_icon()
    sizes = {"mipmap-mdpi": 48, "mipmap-hdpi": 72, "mipmap-xhdpi": 96,
             "mipmap-xxhdpi": 144, "mipmap-xxxhdpi": 192}
    for folder, px in sizes.items():
        out_dir = os.path.join(RES, folder)
        os.makedirs(out_dir, exist_ok=True)
        icon.resize((px, px), Image.LANCZOS).save(os.path.join(out_dir, "ic_launcher.png"), "PNG", optimize=True)
        print("icon", folder, px)
    docs = os.path.join(ROOT, "docs")
    os.makedirs(docs, exist_ok=True)
    icon.save(os.path.join(docs, "icon-512.png"), "PNG", optimize=True)
    print("icon docs/icon-512.png", S)


if __name__ == "__main__":
    main()
