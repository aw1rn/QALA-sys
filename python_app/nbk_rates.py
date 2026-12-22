"""Ұлттық Банк (НБ РК) ресми бағамдары — соңғы күндердің тарихы (апталық график үшін).

Дерек: https://nationalbank.kz/rss/get_rates.cfm?fdate=ДД.ММ.ГГГГ (ашық RSS/XML).
Өткен күндер өзгермейді, сондықтан жадыда кэштейміз; бүгінгі күн 30 минутқа.
"""
from __future__ import annotations

import threading
import time
import urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
from typing import Any

CODES = ("USD", "EUR", "RUB", "CNY")
URL = "https://nationalbank.kz/rss/get_rates.cfm?fdate={d}"
_cache: dict[str, tuple[float, dict[str, float]]] = {}
_lock = threading.Lock()


def parse(xml_bytes: bytes) -> dict[str, float]:
    """RSS-тен бағамдарды оқу: description — бағам, quant — неше бірлікке (мысалы RUB 1)."""
    out: dict[str, float] = {}
    root = ET.fromstring(xml_bytes)
    for it in root.iter("item"):
        code = (it.findtext("title") or "").strip().upper()
        if code not in CODES:
            continue
        try:
            val = float((it.findtext("description") or "").replace(",", "."))
            quant = float((it.findtext("quant") or "1").replace(",", ".")) or 1.0
        except ValueError:
            continue
        out[code] = round(val / quant, 4)
    return out


def _fetch_day(d: date) -> dict[str, float]:
    key = d.strftime("%d.%m.%Y")
    ttl = 1800 if d >= date.today() else 7 * 86400
    with _lock:
        hit = _cache.get(key)
        if hit and time.time() - hit[0] < ttl:
            return hit[1]
    try:
        req = urllib.request.Request(URL.format(d=key), headers={"User-Agent": "QALA-Python/1.0"})
        with urllib.request.urlopen(req, timeout=6) as resp:
            rates = parse(resp.read())
    except Exception:  # noqa: BLE001
        rates = {}
    if rates:
        with _lock:
            _cache[key] = (time.time(), rates)
    return rates


def history(days: int = 7) -> dict[str, Any]:
    days = max(2, min(int(days), 31))
    today = date.today()
    dates = [today - timedelta(days=i) for i in range(days - 1, -1, -1)]
    with ThreadPoolExecutor(max_workers=7) as ex:
        results = list(ex.map(_fetch_day, dates))
    points = [{"date": d.isoformat(), **r} for d, r in zip(dates, results) if r]
    return {"source": "НБ РК", "points": points}
