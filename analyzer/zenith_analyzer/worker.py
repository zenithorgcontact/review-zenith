"""Serveur d'analyse : lit la file `jobs` dans Supabase et traite les demandes.

  SUPABASE_URL=… SUPABASE_SERVICE_KEY=… python -m zenith_analyzer worker

Il n'ouvre aucun port : il interroge Supabase toutes les quelques secondes,
il peut donc tourner sur un petit serveur loué comme sur un PC.
"""
import hashlib
import os
import tempfile
import time
import traceback
from datetime import datetime, timezone

import requests

from .pipeline import analyze_game, landing_only, split
from .supa import Supa
from .video import resolve

CACHE = os.environ.get("ZENITH_CACHE", os.path.join(tempfile.gettempdir(), "zenith-analyzer"))
MAPS_DIR = os.path.join(CACHE, "maps")


def now():
    return datetime.now(timezone.utc).isoformat()


def sync_maps(db: Supa):
    """Télécharge les images de cartes envoyées depuis le site (page Cartes)."""
    os.makedirs(MAPS_DIR, exist_ok=True)
    wanted = {}
    for m in db.select("maps", "select=name,image_url&image_url=not.is.null"):
        ext = os.path.splitext(m["image_url"].split("?")[0])[1] or ".jpg"
        tag = hashlib.sha1(m["image_url"].encode()).hexdigest()[:8]
        path = os.path.join(MAPS_DIR, f"{m['name']}{ext}")
        stamp = path + ".src"
        wanted[path] = True
        if not (os.path.exists(path) and os.path.exists(stamp) and open(stamp).read() == tag):
            r = requests.get(m["image_url"], timeout=120)
            r.raise_for_status()
            with open(path, "wb") as f:
                f.write(r.content)
            with open(stamp, "w") as f:
                f.write(tag)
    for name in os.listdir(MAPS_DIR):  # cartes retirées du site
        p = os.path.join(MAPS_DIR, name)
        if os.path.splitext(name)[1] in (".png", ".jpg", ".jpeg", ".webp") and p not in wanted:
            os.remove(p)


def claim(db: Supa):
    jobs = db.select("jobs", "status=eq.queued&order=created_at.asc&limit=1")
    if not jobs:
        return None
    got = db.update("jobs", f"id=eq.{jobs[0]['id']}&status=eq.queued", {"status": "running", "updated_at": now()})
    return got[0] if got else None  # un autre worker l'a pris entre-temps


def do_split(db, cfg, job, scout=False):
    live = db.select("lives", f"id=eq.{job['live_id']}")[0]
    db.update("lives", f"id=eq.{live['id']}", {"status": "running", "progress": 0, "message": "Découpage du live en games…"})
    last = [0]

    def prog(p):
        if p - last[0] >= 3:
            last[0] = p
            db.update("lives", f"id=eq.{live['id']}", {"progress": p if not scout else p // 2})

    res = split(live["vod_url"], cfg, prog)
    games = res["games"]
    db.update("lives", f"id=eq.{live['id']}", {"games": games, "duration": int(res["duration"] or 0),
                                                "title": live.get("title") or res["title"],
                                                "message": f"{len(games)} game(s) trouvée(s)"})
    if not scout:
        db.update("lives", f"id=eq.{live['id']}", {"status": "done", "progress": 100})
        return
    # Scouting : point d'atterrissage de chaque game
    src = resolve(live["vod_url"])
    sync_maps(db)
    found = 0
    for i, g in enumerate(games):
        db.update("lives", f"id=eq.{live['id']}", {"progress": 50 + int(i / max(len(games), 1) * 50),
                                                    "message": f"Spot de drop, game {g['index']}/{len(games)}…"})
        r = landing_only(live["vod_url"], g["start"], g["end"], cfg, MAPS_DIR, src)
        if r and r["landing"]:
            g["map"], g["landing"] = r["map"], r["landing"]
            db.insert("drops", [{"pro_name": live["pro_name"] or "?", "map": r["map"], "mode": live["mode"] or "BR",
                                 "x": r["landing"]["x"], "y": r["landing"]["y"], "played_at": live["played_at"],
                                 "live_id": live["id"], "game_index": g["index"], "source": "auto"}])
            found += 1
    db.update("lives", f"id=eq.{live['id']}", {"games": games, "status": "done", "progress": 100,
                                                "message": f"{len(games)} game(s), {found} spot(s) de drop détecté(s)"})


def do_analyze(db, cfg, job):
    s = db.select("sessions", f"id=eq.{job['session_id']}")[0]
    sid = s["id"]
    db.update("sessions", f"id=eq.{sid}", {"analysis_status": "running", "analysis_progress": 0, "analysis_message": "Analyse en cours…"})
    sync_maps(db)
    last = [0]

    def prog(p):
        if p - last[0] >= 3:
            last[0] = p
            db.update("sessions", f"id=eq.{sid}", {"analysis_progress": p})

    out = os.path.join(CACHE, "out", sid)
    known = {os.path.splitext(n)[0] for n in os.listdir(MAPS_DIR)} if os.path.isdir(MAPS_DIR) else set()
    map_name = s["map"] if s["map"] in known else None
    info = {"title": s["title"], "mode": s["mode"], "placement": s["placement"],
            "date": datetime.fromisoformat(s["played_at"]).strftime("%d/%m/%Y") if s.get("played_at") else None}
    if s.get("pov_id"):
        pov = db.select("roster", f"id=eq.{s['pov_id']}&select=name")
        info["player"] = pov[0]["name"] if pov else None
    res = analyze_game(s["vod_url"], float(s["vod_start"] or 0), float(s["vod_end"] or 0), cfg, out, info, map_name, MAPS_DIR, prog)

    pov = [s["pov_id"]] if s.get("pov_id") else []
    rows = [{
        "session_id": sid, "ts": int(m["t"]), "player_ids": pov, "is_team": not pov,
        "category": m["category"], "verdict": "todo", "error_types": [], "good_types": [],
        "fight_result": m.get("fight_result"), "note": m["summary"], "source": "auto", "auto_event": m["auto_event"],
    } for m in res["moments"]]
    if rows:
        db.insert("tags", rows)
    patch = {"analysis_status": "done", "analysis_progress": 100, "track": res["track"],
             "analysis_message": f"{len(rows)} moment(s) à trancher" + ("" if res["track"] else " · carte non reconnue (ajoute l’image de la carte dans la page Cartes)")}
    if res["track"] and s["map"] == "Autre":
        patch["map"] = res["track"]["map"]
    if res["poster"]:
        with open(res["poster"], "rb") as f:
            patch["poster_url"] = db.upload("posters", f"{sid}.png", f.read()) + f"?v={int(time.time())}"
    db.update("sessions", f"id=eq.{sid}", patch)


def run(cfg, poll_s=5):
    db = Supa()
    print("Serveur d'analyse ZENITH prêt. En attente de demandes…", flush=True)
    while True:
        job = None
        try:
            job = claim(db)
            if not job:
                time.sleep(poll_s)
                continue
            print(f"→ {job['kind']} {job['id']}", flush=True)
            if job["kind"] == "split":
                do_split(db, cfg, job)
            elif job["kind"] == "scout":
                do_split(db, cfg, job, scout=True)
            elif job["kind"] == "analyze":
                do_analyze(db, cfg, job)
            db.update("jobs", f"id=eq.{job['id']}", {"status": "done", "updated_at": now()})
        except KeyboardInterrupt:
            raise
        except Exception as e:  # on note l'erreur et on passe à la demande suivante
            traceback.print_exc()
            msg = f"Erreur : {e}"[:300]
            if job:
                try:
                    db.update("jobs", f"id=eq.{job['id']}", {"status": "error", "message": msg, "updated_at": now()})
                    if job.get("live_id"):
                        db.update("lives", f"id=eq.{job['live_id']}", {"status": "error", "message": msg})
                    if job.get("session_id"):
                        db.update("sessions", f"id=eq.{job['session_id']}", {"analysis_status": "error", "analysis_message": msg})
                except Exception:
                    traceback.print_exc()
            time.sleep(poll_s)
