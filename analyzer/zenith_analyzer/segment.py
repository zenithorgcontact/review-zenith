"""Découpage d'un live complet en games (début = déploiement, fin = écran de fin)."""
from . import ocr
from .video import crop, frames


def split_games(url: str, duration: float, cfg: dict, progress=None) -> list[dict]:
    kw = cfg["keywords"]
    every = cfg["sampling"]["split_every_s"]
    width = cfg["sampling"]["work_width"]
    games: list[dict] = []
    current = None
    last_start_seen = -1e9

    for t, img in frames(url, every, width=width):
        text = ocr.read(crop(img, cfg["regions"]["banner"]))
        if progress and duration:
            progress(min(99, int(t / duration * 100)))
        if not text:
            continue
        if ocr.match(text, kw["game_start"]):
            # Plusieurs images d'affilée montrent le déploiement : on garde la première.
            if current is None and t - last_start_seen > 90:
                current = {"start": max(0.0, t - every), "end": None, "placement": None}
            last_start_seen = t
            continue
        if current is not None and ocr.match(text, kw["game_end"]):
            if t - current["start"] < 60:  # écran de fin trop tôt : faux positif
                continue
            current["end"] = t + every
            current["placement"] = ocr.placement(text)
            games.append(current)
            current = None

    if current is not None:  # live coupé en pleine game
        current["end"] = duration or current["start"]
        games.append(current)

    for i, g in enumerate(games, 1):
        g["index"] = i
        g["start"] = round(g["start"], 1)
        g["end"] = round(g["end"], 1)
    return games
