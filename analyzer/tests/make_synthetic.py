"""Fabrique une fausse VOD de test (2 games) + sa carte, avec la vérité terrain.

Sert à vérifier la mécanique (découpage, événements, tracé, affiche) sans vraie
VOD Warzone. Ne remplace PAS la calibration sur une vraie rediff.

  python tests/make_synthetic.py tests/out
"""
import json
import math
import os
import subprocess
import sys

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(__file__)
FONT = os.path.join(HERE, "..", "fonts", "Inter.ttf")
W, H, FPS = 1280, 720, 2
MAP = 2048
MM_VIEW = 380  # zone de carte visible dans la minimap (px carte)
rng = np.random.default_rng(7)


def make_map(path):
    img = np.full((MAP, MAP, 3), (70, 95, 80), np.uint8)
    noise = rng.integers(0, 40, (MAP // 8, MAP // 8, 3), dtype=np.uint8)
    img = cv2.add(img, cv2.resize(noise, (MAP, MAP), interpolation=cv2.INTER_CUBIC))
    for _ in range(90):  # routes
        p = rng.integers(0, MAP, 4)
        cv2.line(img, tuple(map(int, p[:2])), tuple(map(int, p[2:])), (150, 150, 140), int(rng.integers(3, 9)))
    for _ in range(1400):  # bâtiments
        x, y = map(int, rng.integers(0, MAP, 2))
        w, h = map(int, rng.integers(8, 48, 2))
        col = tuple(int(c) for c in rng.integers(40, 230, 3))
        cv2.rectangle(img, (x, y), (x + w, y + h), col, -1)
        cv2.rectangle(img, (x, y), (x + w, y + h), (20, 20, 20), 1)
    for _ in range(60):  # lacs
        x, y = map(int, rng.integers(0, MAP, 2))
        cv2.circle(img, (x, y), int(rng.integers(15, 60)), (140, 90, 40), -1)
    cv2.imwrite(path, img)
    return img


def make_path(t0, t1, start):
    """Parachute (rapide) -> atterrissage immobile 16 s -> déplacements."""
    pts = []
    x, y = start
    heading = rng.uniform(0, 2 * math.pi)
    for t in np.arange(t0, t1, 1 / FPS):
        dt = t - t0
        if dt < 14:
            sp = 30
        elif dt < 30:
            sp = 0
        else:
            sp = 6 + 5 * math.sin(dt / 9)
            heading += rng.normal(0, 0.05)
        x = float(np.clip(x + math.cos(heading) * sp / FPS, 420, MAP - 420))
        y = float(np.clip(y + math.sin(heading) * sp / FPS, 420, MAP - 420))
        pts.append((float(t), x, y, heading))
    return pts


def minimap(mapimg, x, y, heading, size):
    big = MM_VIEW * 2
    x0, y0 = int(x - big / 2), int(y - big / 2)
    patch = mapimg[y0:y0 + big, x0:x0 + big]
    rot = cv2.getRotationMatrix2D((big / 2, big / 2), math.degrees(heading) + 90, 1.0)  # minimap qui tourne
    patch = cv2.warpAffine(patch, rot, (big, big))
    c = big // 2
    patch = patch[c - MM_VIEW // 2: c + MM_VIEW // 2, c - MM_VIEW // 2: c + MM_VIEW // 2]
    mm = cv2.resize(patch, size, interpolation=cv2.INTER_AREA)
    cx, cy = size[0] // 2, size[1] // 2
    cv2.fillPoly(mm, [np.array([[cx, cy - 9], [cx - 6, cy + 6], [cx + 6, cy + 6]])], (255, 255, 255))
    cv2.rectangle(mm, (0, 0), (size[0] - 1, size[1] - 1), (230, 230, 230), 2)
    return mm


def text(img, s, center_y, size=40):
    pil = Image.fromarray(cv2.cvtColor(img, cv2.COLOR_BGR2RGB))
    d = ImageDraw.Draw(pil)
    f = ImageFont.truetype(FONT, size)
    tw = d.textlength(s, font=f)
    d.text(((W - tw) / 2, center_y - size / 2), s, font=f, fill=(255, 255, 255), stroke_width=2, stroke_fill=(0, 0, 0))
    return cv2.cvtColor(np.array(pil), cv2.COLOR_RGB2BGR)


def main(out):
    os.makedirs(os.path.join(out, "maps"), exist_ok=True)
    mapimg = make_map(os.path.join(out, "maps", "Synthville.png"))
    mm_reg = (0.012, 0.025, 0.165, 0.29)
    mm_size = (int(mm_reg[2] * W), int(mm_reg[3] * H))
    games = [
        {"start": 24, "end": 200, "placement": 7, "land": (700, 800),
         "notes": [(80, "+100 ÉLIMINATION"), (83, "ADVERSAIRE À TERRE"), (86, "+100 ÉLIMINATION"),
                   (120, "LE GAZ SE REFERME"), (150, "RÉANIMATION EN COURS"), (188, "VOUS AVEZ ÉTÉ ÉLIMINÉ")],
         "endtext": "ÉQUIPE ÉLIMINÉE   #7"},
        {"start": 232, "end": 380, "placement": 1, "land": (1400, 1200),
         "notes": [(300, "+100 ÉLIMINATION"), (330, "LE GAZ SE REFERME")],
         "endtext": "VICTOIRE"},
    ]
    paths = {i: make_path(g["start"] + 4, g["end"] - 4, g["land"]) for i, g in enumerate(games)}
    total = 400
    vid = os.path.join(out, "fake_vod.mp4")
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}",
                           "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", vid],
                          stdin=subprocess.PIPE)
    bg_noise = cv2.resize(rng.integers(30, 90, (9, 16, 3), dtype=np.uint8), (W, H), interpolation=cv2.INTER_CUBIC)
    for k in range(total * FPS):
        t = k / FPS
        frame = np.roll(bg_noise, int(t * 3), axis=1).copy()
        state = "lobby"
        for i, g in enumerate(games):
            if g["start"] - 4 <= t < g["start"] + 2:
                state = "deploy"
            elif g["start"] + 2 <= t < g["end"] - 4:
                state = ("game", i)
            elif g["end"] - 4 <= t < g["end"] + 4:
                state = ("end", i)
        if state == "lobby":
            frame = text(frame, "SALON — EN ATTENTE DE JOUEURS", H * 0.85, 26)
        elif state == "deploy":
            frame = text(frame, "DÉPLOIEMENT", H * 0.4, 56)
        elif state[0] == "end":
            frame = text(frame, games[state[1]]["endtext"], H * 0.42, 60)
        else:
            i = state[1]
            p = min(paths[i], key=lambda q: abs(q[0] - t))
            mm = minimap(mapimg, p[1], p[2], p[3], mm_size)
            x0, y0 = int(mm_reg[0] * W), int(mm_reg[1] * H)
            frame[y0:y0 + mm_size[1], x0:x0 + mm_size[0]] = mm
            for nt, s in games[i]["notes"]:
                if nt <= t < nt + 2.5:
                    frame = text(frame, s, H * 0.64, 30)
        ff.stdin.write(frame.tobytes())
    ff.stdin.close(); ff.wait()
    truth = {"games": [{k: g[k] for k in ("start", "end", "placement", "notes")} for g in games],
             "paths": {i: [(t, x / MAP, y / MAP) for t, x, y, _ in pts] for i, pts in paths.items()}}
    with open(os.path.join(out, "truth.json"), "w") as f:
        json.dump(truth, f)
    print("ok", vid)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "out"))
