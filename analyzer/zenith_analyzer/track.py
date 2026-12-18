"""Position du joueur sur la carte complète, à partir de la minimap.

La minimap est centrée sur le joueur : on retrouve l'endroit de la carte qu'elle
montre (points caractéristiques SIFT + transformation similarité), et le centre
de la minimap donne la position. Gère la rotation et le zoom de la minimap.
Coordonnées renvoyées normalisées entre 0 et 1 (indépendantes de la résolution).
"""
import glob
import hashlib
import os

import cv2
import numpy as np

from .video import crop

MAP_EXTS = (".png", ".jpg", ".jpeg", ".webp")


def list_maps(maps_dir: str) -> dict[str, str]:
    """{"Verdansk": "/.../maps/Verdansk.jpg", ...}"""
    out = {}
    for p in sorted(glob.glob(os.path.join(maps_dir, "*"))):
        name, ext = os.path.splitext(os.path.basename(p))
        if ext.lower() in MAP_EXTS:
            out[name] = p
    return out


class MapIndex:
    def __init__(self, name: str, path: str, max_side: int = 2048):
        self.name = name
        self.path = path
        img = cv2.imread(path, cv2.IMREAD_COLOR)
        if img is None:
            raise ValueError(f"Carte illisible : {path}")
        s = max_side / max(img.shape[:2])
        if s < 1:
            img = cv2.resize(img, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
        self.img = img
        self.h, self.w = img.shape[:2]
        self.sift = cv2.SIFT_create(nfeatures=0)
        self.kp, self.des = self._load_or_compute(max_side)
        self.matcher = cv2.FlannBasedMatcher({"algorithm": 1, "trees": 5}, {"checks": 64})

    def _load_or_compute(self, max_side):
        with open(self.path, "rb") as f:
            digest = hashlib.sha1(f.read()).hexdigest()[:12]
        cache = f"{os.path.splitext(self.path)[0]}.{digest}.{max_side}.features.npz"
        if os.path.exists(cache):
            d = np.load(cache)
            kp = [cv2.KeyPoint(float(x), float(y), float(s)) for x, y, s in d["kp"]]
            return kp, d["des"]
        kp, des = self.sift.detectAndCompute(_prep(self.img), None)
        np.savez_compressed(cache, kp=np.array([(k.pt[0], k.pt[1], k.size) for k in kp], np.float32), des=des)
        return kp, des

    def locate(self, minimap, min_inliers: int = 12):
        """(x, y, inliers) normalisés, ou None si la minimap n'est pas reconnue."""
        kp, des = self.sift.detectAndCompute(_prep(minimap), _mask(minimap))
        if des is None or len(kp) < 8:
            return None
        pairs = self.matcher.knnMatch(des, self.des, k=2)
        good = [m for m, n in (p for p in pairs if len(p) == 2) if m.distance < 0.75 * n.distance]
        if len(good) < min_inliers:
            return None
        src = np.float32([kp[m.queryIdx].pt for m in good])
        dst = np.float32([self.kp[m.trainIdx].pt for m in good])
        M, inl = cv2.estimateAffinePartial2D(src, dst, method=cv2.RANSAC, ransacReprojThreshold=4.0)
        if M is None:
            return None
        n_in = int(inl.sum())
        scale = float(np.hypot(M[0, 0], M[1, 0]))
        if n_in < min_inliers or not (0.05 < scale < 20):
            return None
        mh, mw = minimap.shape[:2]
        cx, cy = M @ np.array([mw / 2, mh / 2, 1.0])
        if not (0 <= cx < self.w and 0 <= cy < self.h):
            return None
        return cx / self.w, cy / self.h, n_in


def _prep(img):
    g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    return cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8)).apply(g)


def _mask(minimap):
    """Ignore le bord (cadre, boussole) et le centre (flèche du joueur)."""
    h, w = minimap.shape[:2]
    m = np.zeros((h, w), np.uint8)
    cv2.rectangle(m, (int(w * .06), int(h * .06)), (int(w * .94), int(h * .94)), 255, -1)
    cv2.circle(m, (w // 2, h // 2), int(min(w, h) * .07), 0, -1)
    return m


def pick_map(indexes: list[MapIndex], minimaps: list, min_inliers: int):
    """Choisit la carte qui reconnaît le mieux quelques minimaps de la game."""
    # Score = nombre de minimaps reconnues (au moins 2), puis total des correspondances.
    best, best_score = None, (1, 0)
    for idx in indexes:
        hits = [r for r in (idx.locate(mm, min_inliers) for mm in minimaps) if r]
        score = (len(hits), sum(r[2] for r in hits))
        if score > best_score:
            best, best_score = idx, score
    return best


class Tracker:
    """Accumule les positions d'une game image par image."""

    def __init__(self, cfg, indexes: list[MapIndex]):
        self.cfg = cfg
        self.indexes = indexes
        self.region = cfg["regions"]["minimap"]
        self.every = cfg["sampling"]["track_every_s"]
        self.min_inl = cfg["track"]["min_inliers"]
        self.samples = []  # (t, minimap)
        self.map: MapIndex | None = None
        self.points = []
        self._next_t = -1e9

    def feed(self, t, img):
        if t < self._next_t:
            return
        self._next_t = t + self.every
        mm = crop(img, self.region).copy()
        if self.map is None:
            self.samples.append((t, mm))
            if len(self.samples) % 8 == 0:
                self._choose()
        else:
            self._locate(t, mm)

    def _choose(self):
        """Essaie de reconnaître la carte sur les dernières minimaps. Le début d'une
        game (avion, déploiement) n'a souvent pas de minimap exploitable : on
        réessaie tant qu'aucune carte n'est reconnue (jusqu'à ~5 minutes)."""
        if not self.indexes:
            return
        picks = [mm for _, mm in self.samples[-8::2]]
        self.map = pick_map(self.indexes, picks, self.min_inl)
        if self.map is not None:
            for t, mm in self.samples:
                self._locate(t, mm)
            self.samples = []
        elif len(self.samples) >= 150:
            self.indexes, self.samples = [], []  # aucune carte reconnue : on abandonne

    def _locate(self, t, mm):
        r = self.map.locate(mm, self.min_inl)
        if r:
            self.points.append((round(t, 1), round(r[0], 5), round(r[1], 5), r[2]))

    def finish(self):
        if self.map is None and self.samples and self.indexes:
            self._choose()
        if self.map is None:
            return None
        pts = clean(self.points, self.cfg["track"]["max_speed_px_per_s"] / self.map.w)
        return {"map": self.map.name, "points": [[t, x, y] for t, x, y, _ in pts], "landing": landing(pts)}


def clean(points, max_speed):
    """Retire les positions aberrantes (sauts impossibles) puis lisse légèrement."""
    out = []
    for p in points:
        if out:
            t0, x0, y0, _ = out[-1]
            dt = max(p[0] - t0, 0.5)
            if np.hypot(p[1] - x0, p[2] - y0) / dt > max_speed * 3:
                continue
        out.append(p)
    if len(out) < 3:
        return out
    sm = []
    for i, p in enumerate(out):
        win = out[max(0, i - 1): i + 2]
        sm.append((p[0], float(np.median([q[1] for q in win])), float(np.median([q[2] for q in win])), p[3]))
    return sm


def landing(points, still_s=12.0, radius=0.012):
    """Point d'atterrissage : premier moment où le joueur reste dans un petit rayon
    pendant `still_s` secondes (fin du parachute). None si introuvable."""
    for i, (t, x, y, _) in enumerate(points):
        if t - points[0][0] < 8:
            continue
        window = [q for q in points[i:] if q[0] - t <= still_s]
        if window and window[-1][0] - t >= still_s * 0.75 and all(np.hypot(q[1] - x, q[2] - y) <= radius for q in window):
            return {"t": t, "x": round(x, 5), "y": round(y, 5)}
    return None
