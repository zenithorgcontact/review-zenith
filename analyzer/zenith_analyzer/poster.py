"""Affiche de fin de game : la carte, le trajet complet et les moments clés."""
import math
import os

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont

FONTS = os.path.join(os.path.dirname(__file__), "..", "fonts")
INK = (11, 11, 13)
GOLD = (212, 175, 55)
GOLD_L = (240, 210, 122)
VIOLET = (155, 107, 255)
RED = (229, 72, 77)
MUTED = (150, 150, 160)


def font(name, size, weight=None):
    f = ImageFont.truetype(os.path.join(FONTS, f"{name}.ttf"), size)
    if weight:
        try:
            f.set_variation_by_axes([weight] if name == "Oxanium" else [14 if size < 20 else 32, weight])
        except Exception:
            pass
    return f


def position_at(points, t):
    """Position interpolée sur le trajet à l'instant t."""
    if not points:
        return None
    if t <= points[0][0]:
        return points[0][1], points[0][2]
    for a, b in zip(points, points[1:]):
        if a[0] <= t <= b[0]:
            k = (t - a[0]) / max(b[0] - a[0], 1e-6)
            return a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k
    return points[-1][1], points[-1][2]


def _mix(c1, c2, k):
    return tuple(int(c1[i] + (c2[i] - c1[i]) * k) for i in range(3))


def render(map_path, track, moments, info, out_path, size=(1080, 1350)):
    W, H = size
    img = Image.new("RGB", size, INK)
    d = ImageDraw.Draw(img)

    # --- En-tête ---
    pad = 56
    d.text((pad, 46), "ZENITH", font=font("Oxanium", 40, 700), fill=GOLD_L)
    d.text((pad + 2, 94), "SALLE DE REVIEW", font=font("Inter", 15, 600), fill=MUTED)
    title = info.get("title") or "Game"
    d.text((pad, 136), title[:42], font=font("Oxanium", 46, 700), fill=(245, 245, 247))
    sub = " · ".join(x for x in [track["map"], info.get("mode"), info.get("date"), info.get("player")] if x)
    d.text((pad, 196), sub, font=font("Inter", 22, 500), fill=MUTED)
    if info.get("placement"):
        ptxt = f"TOP {info['placement']}"
        f = font("Oxanium", 44, 800)
        tw = d.textlength(ptxt, font=f)
        d.rounded_rectangle((W - pad - tw - 36, 128, W - pad, 196), 14, outline=GOLD, width=2, fill=(30, 26, 14))
        d.text((W - pad - tw - 18, 134), ptxt, font=f, fill=GOLD_L)

    # --- Carte recadrée sur le trajet ---
    box = (pad, 250, W - pad, 250 + (W - 2 * pad))
    bw = box[2] - box[0]
    m = Image.open(map_path).convert("RGB")
    mw, mh = m.size
    pts = track["points"]
    xs = [p[1] for p in pts] or [0.5]
    ys = [p[2] for p in pts] or [0.5]
    side = max(max(xs) - min(xs), max(ys) - min(ys), 0.28) * 1.25
    cx, cy = (max(xs) + min(xs)) / 2, (max(ys) + min(ys)) / 2
    side = min(side, 1.0)
    x0 = min(max(cx - side / 2, 0), 1 - side)
    y0 = min(max(cy - side / 2, 0), 1 - side)
    crop = m.crop((int(x0 * mw), int(y0 * mh), int((x0 + side) * mw), int((y0 + side) * mh))).resize((bw, bw), Image.LANCZOS)
    crop = ImageEnhance.Brightness(ImageEnhance.Color(crop).enhance(0.55)).enhance(0.62)
    img.paste(crop, box[:2])

    def to_px(x, y):
        return box[0] + (x - x0) / side * bw, box[1] + (y - y0) / side * bw

    # Trajet : halo puis dégradé violet (départ) -> or (fin)
    overlay = Image.new("RGBA", size, (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    px = [to_px(p[1], p[2]) for p in pts]
    if len(px) > 1:
        od.line(px, fill=(240, 210, 122, 90), width=14, joint="curve")
        overlay = overlay.filter(ImageFilter.GaussianBlur(6))
        od = ImageDraw.Draw(overlay)
        n = len(px) - 1
        for i in range(n):
            od.line([px[i], px[i + 1]], fill=_mix(VIOLET, GOLD_L, i / max(n, 1)) + (255,), width=6)
    img.paste(overlay, (0, 0), overlay)
    d = ImageDraw.Draw(img)

    # Marqueurs
    def dot(x, y, r, fill, outline=INK):
        d.ellipse((x - r, y - r, x + r, y + r), fill=fill, outline=outline, width=3)

    land = track.get("landing")
    if land:
        lx, ly = to_px(land["x"], land["y"])
        dot(lx, ly, 14, VIOLET)
        d.text((lx + 18, ly - 13), "Atterrissage", font=font("Inter", 18, 600), fill=(235, 225, 255))
    elif px:
        dot(*px[0], 12, VIOLET)
    if px:
        ex, ey = px[-1]
        d.rectangle((ex - 9, ey - 9, ex + 9, ey + 9), fill=GOLD_L, outline=INK, width=3)
    for mo in moments:
        p = position_at(pts, mo["t"])
        if not p:
            continue
        x, y = to_px(*p)
        if mo.get("died"):
            r = 11
            d.line((x - r, y - r, x + r, y + r), fill=RED, width=6)
            d.line((x - r, y + r, x + r, y - r), fill=RED, width=6)
        elif mo["category"] == "fight":
            dot(x, y, 9 + 2 * min(mo.get("kills", 0) + mo.get("knocks", 0), 4), GOLD)
        elif mo["category"] == "gaz":
            dot(x, y, 7, (90, 160, 255))
    d.rectangle(box, outline=(60, 52, 30), width=2)

    # --- Statistiques ---
    dur = (pts[-1][0] - pts[0][0]) if len(pts) > 1 else info.get("duration", 0)
    fights = [mo for mo in moments if mo["category"] == "fight"]
    kills = sum(mo.get("kills", 0) for mo in fights)
    knocks = sum(mo.get("knocks", 0) for mo in fights)
    stats = [
        ("DURÉE", f"{int(dur // 60)}:{int(dur % 60):02d}"),
        ("FIGHTS", str(len(fights))),
        ("ÉLIMINATIONS", str(kills)),
        ("À TERRE", str(knocks)),
    ]
    ty = box[3] + 28
    cw = (W - 2 * pad - 3 * 16) / 4
    for i, (k, v) in enumerate(stats):
        x = pad + i * (cw + 16)
        d.rounded_rectangle((x, ty, x + cw, ty + 104), 16, fill=(19, 19, 22), outline=(40, 40, 46), width=2)
        d.text((x + 20, ty + 16), k, font=font("Inter", 15, 600), fill=MUTED)
        d.text((x + 20, ty + 40), v, font=font("Oxanium", 42, 700), fill=GOLD_L if i == 0 else (245, 245, 247))

    # Légende
    ly = ty + 130
    items = [("Atterrissage", VIOLET, "dot"), ("Fight", GOLD, "dot"), ("Mort", RED, "x"), ("Fin", GOLD_L, "sq")]
    x = pad
    lf = font("Inter", 17, 500)
    for label, col, kind in items:
        if kind == "dot":
            d.ellipse((x, ly + 3, x + 16, ly + 19), fill=col)
        elif kind == "x":
            d.line((x, ly + 3, x + 16, ly + 19), fill=col, width=4)
            d.line((x, ly + 19, x + 16, ly + 3), fill=col, width=4)
        else:
            d.rectangle((x, ly + 3, x + 16, ly + 19), fill=col)
        d.text((x + 24, ly), label, font=lf, fill=(200, 200, 208))
        x += 24 + d.textlength(label, font=lf) + 30

    img.save(out_path, "PNG", optimize=True)
    return out_path
