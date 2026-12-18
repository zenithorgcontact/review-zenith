"""Enchaînement complet : découpage d'un live, puis analyse d'une game."""
import json
import os

from . import events as ev
from .segment import split_games
from .track import MapIndex, Tracker, list_maps
from .video import resolve

ROOT = os.path.join(os.path.dirname(__file__), "..")


def load_config(path=None):
    with open(path or os.path.join(ROOT, "config.json"), encoding="utf-8") as f:
        return json.load(f)


def load_maps(cfg, maps_dir=None, only=None):
    maps = list_maps(maps_dir or os.path.join(ROOT, "maps"))
    if only:
        maps = {k: v for k, v in maps.items() if k.lower() == only.lower()} or maps
    return [MapIndex(name, path, cfg["track"]["map_max_side"]) for name, path in maps.items()]


def split(source, cfg, progress=None):
    src = resolve(source)
    games = split_games(src["url"], src["duration"], cfg, progress)
    return {"title": src["title"], "duration": src["duration"], "games": games}


def analyze_game(source, start, end, cfg, out_dir, info=None, map_name=None, maps_dir=None, progress=None, resolved=None):
    """Analyse une game : événements -> moments à trancher, trajet, atterrissage, affiche."""
    info = info or {}
    os.makedirs(out_dir, exist_ok=True)
    src = resolved or resolve(source)
    indexes = load_maps(cfg, maps_dir, map_name)
    tracker = Tracker(cfg, indexes)

    def on_frame(t, img):
        tracker.feed(t, img)
        if progress and end > start:
            progress(min(95, int((t - start) / (end - start) * 95)))

    events = ev.detect(src["url"], start, end, cfg, on_frame)
    moments = ev.to_moments(events, cfg)
    track = tracker.finish()

    result = {"start": start, "end": end, "events": events, "moments": moments, "track": track, "poster": None}
    if track and track["points"]:
        from .poster import render
        map_path = next(i.path for i in indexes if i.name == track["map"])
        result["poster"] = render(map_path, track, moments, {**info, "duration": end - start}, os.path.join(out_dir, "affiche.png"))
    with open(os.path.join(out_dir, "analyse.json"), "w", encoding="utf-8") as f:
        json.dump(result, f, ensure_ascii=False, indent=1)
    if progress:
        progress(100)
    return result


def landing_only(source, start, end, cfg, maps_dir=None, resolved=None, window_s=300):
    """Scouting : ne suit que le début de la game (parachute + atterrissage), sans OCR.
    Retourne {"map", "landing"} ou None."""
    from .video import frames

    src = resolved or resolve(source)
    tracker = Tracker(cfg, load_maps(cfg, maps_dir))
    stop = min(end, start + window_s)
    every = cfg["sampling"]["track_every_s"]
    for t, img in frames(src["url"], every, start, stop, cfg["sampling"]["work_width"]):
        tracker.feed(t, img)
    track = tracker.finish()
    if not track:
        return None
    return {"map": track["map"], "landing": track["landing"]}
