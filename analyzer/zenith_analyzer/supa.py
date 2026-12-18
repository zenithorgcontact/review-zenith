"""Accès minimal à Supabase (REST + stockage) avec la clé « service_role »."""
import os

import requests


class Supa:
    def __init__(self, url=None, key=None):
        self.url = (url or os.environ["SUPABASE_URL"]).rstrip("/")
        key = key or os.environ["SUPABASE_SERVICE_KEY"]
        self.h = {"apikey": key, "Authorization": f"Bearer {key}", "Content-Type": "application/json"}

    def _r(self, method, path, **kw):
        r = requests.request(method, f"{self.url}/rest/v1/{path}", headers={**self.h, **kw.pop("headers", {})}, timeout=60, **kw)
        r.raise_for_status()
        return r.json() if r.content else None

    def select(self, table, query=""):
        return self._r("GET", f"{table}?{query}")

    def insert(self, table, rows):
        return self._r("POST", table, json=rows, headers={"Prefer": "return=representation"})

    def update(self, table, query, patch):
        return self._r("PATCH", f"{table}?{query}", json=patch, headers={"Prefer": "return=representation"})

    def upload(self, bucket, path, data: bytes, content_type="image/png"):
        r = requests.post(f"{self.url}/storage/v1/object/{bucket}/{path}", data=data, timeout=120,
                          headers={**self.h, "Content-Type": content_type, "x-upsert": "true"})
        r.raise_for_status()
        return f"{self.url}/storage/v1/object/public/{bucket}/{path}"
