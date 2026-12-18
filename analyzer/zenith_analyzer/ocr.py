"""Lecture du texte à l'écran (OCR gratuit, hors ligne) et recherche de mots-clés."""
import re
import unicodedata

import cv2

_engine = None


def engine():
    global _engine
    if _engine is None:
        from rapidocr_onnxruntime import RapidOCR
        _engine = RapidOCR()
    return _engine


def normalize(s: str) -> str:
    """Majuscules, sans accents, espaces simples : « Équipe éliminée » -> « EQUIPE ELIMINEE »."""
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return re.sub(r"\s+", " ", s.upper()).strip()


def read(img, min_score: float = 0.5) -> str:
    """Texte lu dans l'image, normalisé. Les petites zones sont agrandies pour l'OCR."""
    if img is None or img.size == 0:
        return ""
    h = img.shape[0]
    if h < 120:
        img = cv2.resize(img, None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC)
    result, _ = engine()(img)
    if not result:
        return ""
    return normalize(" ".join(text for _box, text, score in result if float(score) >= min_score))


def match(text: str, keywords: list[str]) -> str | None:
    """Premier mot-clé présent dans le texte (comparaison sans accents)."""
    for k in keywords:
        if normalize(k) in text:
            return k
    return None


PLACEMENT_PATTERNS = [
    re.compile(r"#\s?(\d{1,3})\b"),
    re.compile(r"\b(\d{1,3})\s?(?:E|EME|ER|ERE|ST|ND|RD|TH)\b(?:\s?PLACE)?"),
    re.compile(r"\bTOP\s?(\d{1,3})\b"),
]


def placement(text: str) -> int | None:
    """Top final lu sur l'écran de fin (#7, 7E PLACE, 7TH, TOP 7…)."""
    if "VICTOIRE" in text or "VICTORY" in text:
        return 1
    for pat in PLACEMENT_PATTERNS:
        m = pat.search(text)
        if m:
            n = int(m.group(1))
            if 1 <= n <= 150:
                return n
    return None
