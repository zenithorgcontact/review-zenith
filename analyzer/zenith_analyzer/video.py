"""Lecture de la VOD image par image, sans la télécharger en entier.

yt-dlp trouve l'adresse du flux (Twitch, YouTube), ffmpeg en extrait des images
à la cadence voulue. Un fichier local fonctionne aussi (tests, calibration).
"""
import json
import os
import shutil
import subprocess

import numpy as np


def resolve(source: str) -> dict:
    """Retourne {url, duration, title} pour un lien Twitch/YouTube ou un fichier local."""
    if os.path.exists(source):
        return {"url": source, "duration": probe_duration(source), "title": os.path.basename(source)}
    import yt_dlp  # import tardif : inutile pour les fichiers locaux

    opts = {"quiet": True, "no_warnings": True, "format": "best[height<=720]/best"}
    with yt_dlp.YoutubeDL(opts) as ydl:
        info = ydl.extract_info(source, download=False)
    return {"url": info["url"], "duration": float(info.get("duration") or 0), "title": info.get("title") or ""}


def probe_duration(path: str) -> float:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "json", path],
        capture_output=True, text=True, check=True,
    ).stdout
    return float(json.loads(out)["format"]["duration"])


def frames(url: str, every_s: float, start: float = 0.0, end: float | None = None, width: int = 1280):
    """Génère (temps_en_secondes, image BGR) toutes les `every_s` secondes entre start et end."""
    height = int(round(width * 9 / 16 / 2) * 2)
    cmd = [shutil.which("ffmpeg") or "ffmpeg", "-nostdin", "-loglevel", "error"]
    if start > 0:
        cmd += ["-ss", f"{start:.2f}"]
    cmd += ["-i", url]
    if end is not None:
        cmd += ["-t", f"{max(0.0, end - start):.2f}"]
    # Mise à l'échelle avec bandes noires si la source n'est pas en 16:9.
    vf = (f"fps=1/{every_s},scale={width}:{height}:force_original_aspect_ratio=decrease,"
          f"pad={width}:{height}:(ow-iw)/2:(oh-ih)/2")
    cmd += ["-vf", vf, "-f", "rawvideo", "-pix_fmt", "bgr24", "-"]
    proc = subprocess.Popen(cmd, stdout=subprocess.PIPE)
    size = width * height * 3
    i = 0
    try:
        while True:
            buf = proc.stdout.read(size)
            if len(buf) < size:
                break
            yield start + i * every_s, np.frombuffer(buf, np.uint8).reshape(height, width, 3)
            i += 1
    finally:
        proc.stdout.close()
        proc.kill()
        proc.wait()


def crop(img, region):
    """Découpe une zone exprimée en fractions [x, y, w, h]."""
    h, w = img.shape[:2]
    x, y, rw, rh = region
    return img[int(y * h): int((y + rh) * h), int(x * w): int((x + rw) * w)]
