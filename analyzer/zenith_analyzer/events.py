"""Détection des événements d'une game (kills, à terre, mort, gaz, réa…) et
regroupement en « moments » à trancher par le coach."""
from . import ocr
from .video import crop, frames

ORDER = ["death", "self_down", "kill", "knock", "revive", "redeploy", "gas"]


def detect(url: str, start: float, end: float, cfg: dict, on_frame=None) -> list[dict]:
    """Liste d'événements {t, type, text}. `on_frame(t, img)` permet de réutiliser
    les images (ex. pour le tracé des déplacements) sans relire la vidéo."""
    kw = cfg["keywords"]
    debounce = cfg["event_debounce_s"]
    last: dict[str, float] = {}
    events = []
    for t, img in frames(url, cfg["sampling"]["events_every_s"], start, end, cfg["sampling"]["work_width"]):
        if on_frame:
            on_frame(t, img)
        text = ocr.read(crop(img, cfg["regions"]["center"]))
        if not text:
            continue
        for etype in ORDER:  # ordre = priorité (« vous êtes à terre » avant « à terre »)
            if ocr.match(text, kw[etype]):
                if t - last.get(etype, -1e9) >= debounce:
                    events.append({"t": round(t, 1), "type": etype, "text": text[:80]})
                last[etype] = t
                break
    return events


def to_moments(events: list[dict], cfg: dict) -> list[dict]:
    """Regroupe kills / à terre proches en un seul fight ; morts, gaz, réas restent à part."""
    gap = cfg["fight_cluster_s"]
    moments = []
    fight = None
    for e in sorted(events, key=lambda e: e["t"]):
        if e["type"] in ("kill", "knock", "self_down", "death"):
            if fight and e["t"] - fight["last"] <= gap:
                fight["events"].append(e)
                fight["last"] = e["t"]
            else:
                fight = {"kind": "fight", "t": e["t"], "last": e["t"], "events": [e]}
                moments.append(fight)
        else:
            moments.append({"kind": e["type"], "t": e["t"], "last": e["t"], "events": [e]})

    out = []
    for m in moments:
        types = [e["type"] for e in m["events"]]
        kills, knocks = types.count("kill"), types.count("knock")
        died = "death" in types
        downed = "self_down" in types
        if m["kind"] == "fight":
            bits = []
            if kills:
                bits.append(f"{kills} élimination{'s' if kills > 1 else ''}")
            if knocks:
                bits.append(f"{knocks} à terre")
            if downed:
                bits.append("mis à terre")
            if died:
                bits.append("éliminé")
            result = "lost" if died else ("won" if kills or knocks else None)
            out.append({
                "t": max(0, m["t"] - 6),  # quelques secondes avant pour voir l'engagement
                "category": "fight",
                "auto_event": "death" if died else "fight",
                "summary": "Fight détecté : " + ", ".join(bits or ["engagement"]),
                "fight_result": result,
                "kills": kills, "knocks": knocks, "died": died,
            })
        elif m["kind"] == "gas":
            out.append({"t": m["t"], "category": "gaz", "auto_event": "gas", "summary": "Fermeture du gaz : où est l’équipe, rotation lancée ?"})
        elif m["kind"] == "revive":
            out.append({"t": max(0, m["t"] - 4), "category": "trade", "auto_event": "revive", "summary": "Réanimation : sécurisée (fumi, angle couvert) ?"})
        elif m["kind"] == "redeploy":
            out.append({"t": m["t"], "category": "ressources", "auto_event": "redeploy", "summary": "Rachat / redéploiement"})
    return out
