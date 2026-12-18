"""Image de calibration : dessine les zones lues par l'analyseur sur une vraie
image de la VOD, avec le texte que l'OCR y trouve. À ajuster dans config.json."""
import cv2

from . import ocr
from .video import crop, frames, resolve

COLORS = {"minimap": (255, 107, 155), "center": (55, 175, 212), "banner": (140, 200, 90)}


def calibrate(source, at, cfg, out):
    src = resolve(source)
    t, img = next(frames(src["url"], 1, at, at + 2, cfg["sampling"]["work_width"]))
    canvas = img.copy()
    h, w = img.shape[:2]
    lines = []
    for name, reg in cfg["regions"].items():
        x, y, rw, rh = reg
        p1, p2 = (int(x * w), int(y * h)), (int((x + rw) * w), int((y + rh) * h))
        cv2.rectangle(canvas, p1, p2, COLORS.get(name, (255, 255, 255)), 2)
        cv2.putText(canvas, name, (p1[0] + 4, p1[1] + 18), cv2.FONT_HERSHEY_SIMPLEX, 0.6, COLORS.get(name, (255, 255, 255)), 2)
        if name != "minimap":
            lines.append(f"{name}: {ocr.read(crop(img, reg)) or '(aucun texte)'}")
    cv2.imwrite(out, canvas)
    return f"Image enregistrée : {out} (t={t:.0f}s)\n" + "\n".join(lines)
