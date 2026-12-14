"""QALA Music ↔ Яндекс Музыка: тесты без сети (транспорт подменён)."""
from __future__ import annotations

import hashlib
import json
import sys
import tempfile
import unittest
import urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "python_app"))

import qala_music as qm  # noqa: E402

TOKEN = "y0_AgAAAAATestTokenForQalaMusic123456"


def track(i: int) -> dict:
    return {
        "id": i, "title": f"Song {i}", "durationMs": 180000,
        "artists": [{"name": "Artist A"}, {"name": "Artist B"}],
        "albums": [{"id": 900 + i, "title": "Album"}],
        "coverUri": "avatars.yandex.net/get-music-content/x/%%",
    }


class FakeYandex:
    def __init__(self, liked: int = 250):
        self.liked = [str(i) for i in range(1, liked + 1)]
        self.calls: list[tuple[str, str]] = []
        self.device_state = "pending"

    def __call__(self, method, url, headers, body, timeout):
        self.calls.append((method, url))
        u = urllib.parse.urlparse(url)
        form = urllib.parse.parse_qs(body.decode()) if body else {}
        ok = lambda r: (200, json.dumps({"result": r}).encode())  # noqa: E731
        if u.netloc == "oauth.yandex.ru":
            if u.path == "/device/code":
                return 200, json.dumps({"device_code": "DEV", "user_code": "ABCD1234", "verification_url": "https://ya.ru/device", "interval": 5, "expires_in": 300}).encode()
            if self.device_state == "pending":
                return 400, json.dumps({"error": "authorization_pending"}).encode()
            return 200, json.dumps({"access_token": TOKEN}).encode()
        if headers.get("Authorization") != f"OAuth {TOKEN}":
            return 401, b'{"error":{"name":"session-expired"}}'
        if u.path == "/account/status":
            return ok({"account": {"uid": 42, "login": "qala.user", "displayName": "Qala"}, "plus": {"hasPlus": True}})
        if u.path == "/users/42/likes/tracks":
            return ok({"library": {"tracks": [{"id": i, "albumId": "1"} for i in self.liked]}})
        if u.path == "/tracks":
            ids = form["track-ids"][0].split(",")
            assert len(ids) <= 100
            return ok([track(int(i)) for i in ids])
        if u.path == "/search":
            return ok({"tracks": {"results": [track(7)]}})
        if u.path == "/rotor/station/user:onyourwave/tracks":
            return ok({"sequence": [{"track": track(11)}, {"track": track(12)}]})
        if u.path.startswith("/users/42/likes/tracks/"):
            return ok({"revision": 2})
        if u.path.endswith("/download-info"):
            return ok([
                {"codec": "aac", "bitrateInKbps": 192, "downloadInfoUrl": "https://dl.example/aac"},
                {"codec": "mp3", "bitrateInKbps": 128, "downloadInfoUrl": "https://dl.example/128"},
                {"codec": "mp3", "bitrateInKbps": 320, "downloadInfoUrl": "https://dl.example/320"},
            ])
        if url == "https://dl.example/320":
            return 200, b"<?xml version='1.0'?><download-info><host>s1.storage.yandex.net</host><path>/rmusic/abc</path><ts>0005</ts><region>-1</region><s>secret</s></download-info>"
        return 404, b"{}"


class MusicTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.fake = FakeYandex()
        qm._likes_cache.clear()
        qm._track_cache.clear()
        qm._stream_cache.clear()
        qm._devices.clear()
        qm.init(Path(self.tmp.name), self.fake)

    def tearDown(self):
        qm.init(Path("."), qm._http)
        self.tmp.cleanup()

    def test_not_connected(self):
        self.assertEqual(qm.status(1), {"connected": False})
        with self.assertRaises(qm.MusicError) as cm:
            qm.likes(1)
        self.assertEqual(cm.exception.error, "not_connected")

    def test_token_connect_and_token_never_returned(self):
        st = qm.set_token(1, f"OAuth {TOKEN}")
        self.assertTrue(st["connected"])
        self.assertEqual(st["login"], "qala.user")
        self.assertNotIn(TOKEN, json.dumps(st))
        self.assertEqual(qm.status(2), {"connected": False})  # другой пользователь QALA

    def test_bad_token_rejected(self):
        with self.assertRaises(qm.MusicError):
            qm.set_token(1, "short")
        with self.assertRaises(qm.MusicError) as cm:
            qm.set_token(1, "y0_" + "x" * 40)
        self.assertEqual(cm.exception.error, "token_invalid")

    def test_device_flow(self):
        start = qm.device_start(1)
        self.assertEqual(start["userCode"], "ABCD1234")
        self.assertEqual(qm.device_poll(1)["state"], "pending")
        self.fake.device_state = "ok"
        res = qm.device_poll(1)
        self.assertEqual(res["state"], "ok")
        self.assertTrue(qm.status(1)["connected"])

    def test_all_likes_paged(self):
        qm.set_token(1, TOKEN)
        first = qm.likes(1, 0, 200)
        self.assertEqual(first["total"], 250)
        self.assertEqual(len(first["tracks"]), 200)
        self.assertEqual(len(first["likedIds"]), 250)
        rest = qm.likes(1, 200, 200)
        self.assertEqual(len(rest["tracks"]), 50)
        self.assertEqual(rest["tracks"][-1]["id"], "250")
        t = first["tracks"][0]
        self.assertEqual(t["artists"], "Artist A, Artist B")
        self.assertEqual(t["cover"], "https://avatars.yandex.net/get-music-content/x/300x300")

    def test_search_wave_like(self):
        qm.set_token(1, TOKEN)
        self.assertEqual(qm.search(1, "abc")["tracks"][0]["id"], "7")
        self.assertEqual(qm.search(1, "  ")["tracks"], [])
        self.assertEqual([t["id"] for t in qm.wave(1)["tracks"]], ["11", "12"])
        qm.likes(1)
        qm.set_like(1, "999:5", True)
        self.assertEqual(qm.likes(1, 0, 1)["tracks"][0]["id"], "999")
        qm.set_like(1, "999", False)
        self.assertNotIn("999", qm.likes(1)["likedIds"])

    def test_stream_url_signed_best_mp3(self):
        qm.set_token(1, TOKEN)
        url = qm.stream_url(1, "123")
        sign = hashlib.md5(b"XGRlBW9FXlekgbPrRHuSiArmusic/abcsecret").hexdigest()
        self.assertEqual(url, f"https://s1.storage.yandex.net/get-mp3/{sign}/0005/rmusic/abc")
        with self.assertRaises(qm.MusicError):
            qm.stream_url(1, "../etc")

    def test_disconnect(self):
        qm.set_token(1, TOKEN)
        qm.disconnect(1)
        self.assertFalse(qm.status(1)["connected"])


if __name__ == "__main__":
    unittest.main()
