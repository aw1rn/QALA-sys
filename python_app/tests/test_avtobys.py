"""Qala Avtobys: аялдамалар және «қалай жетуге болады» (желісіз)."""
from __future__ import annotations

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "python_app"))

import qala_avtobys as av  # noqa: E402

STOPS = [
    {"id": "a1", "name": "Байтерек", "nameKk": "Бәйтерек", "lat": 51.1283, "lng": 71.4305},
    {"id": "a2", "name": "Байтерек", "nameKk": "", "lat": 51.1286, "lng": 71.4310},
    {"id": "b1", "name": "Остановка", "lat": 51.1284, "lng": 71.4306},
    {"id": "c1", "name": "Хан Шатыр", "lat": 51.1325, "lng": 71.4038},
    {"id": "d1", "name": "Нурлы Жол", "lat": 51.1112, "lng": 71.5295},
    {"id": "bad", "name": "Broken", "lat": "x", "lng": None},
]


class AvtobysTest(unittest.TestCase):
    def setUp(self):
        av.init("", STOPS)

    def test_loads_and_skips_bad(self):
        self.assertEqual(av.count(), 5)

    def test_near_prefers_named(self):
        res = av.near(51.1284, 71.4306, 3)
        self.assertEqual(res[0]["name"], "Байтерек")
        self.assertIn("distanceM", res[0])
        self.assertGreaterEqual(res[0]["walkMin"], 1)
        self.assertEqual(len(res), 3)

    def test_search_groups_platforms_and_kazakh(self):
        res = av.search("бәйт")
        self.assertEqual(len(res), 1)
        res = av.search("байт")
        self.assertEqual(res[0]["platforms"], 2)
        self.assertEqual(av.search("ос"), [])  # аты жоқ «Остановка» шықпайды
        self.assertEqual(av.search("x"), [])

    def test_plan_short_trip_walk(self):
        p = av.plan(51.1283, 71.4305, 51.1290, 71.4320)
        self.assertEqual(p["recommend"], "walk")

    def test_plan_long_trip_bus_with_links(self):
        p = av.plan(51.1325, 71.4038, 51.1112, 71.5295)
        self.assertEqual(p["recommend"], "bus")
        self.assertEqual(p["fromStops"][0]["name"], "Хан Шатыр")
        self.assertEqual(p["toStops"][0]["name"], "Нурлы Жол")
        e = p["estimate"]
        self.assertEqual(e["totalMin"], e["walkToStopMin"] + e["waitMin"] + e["rideMin"] + e["walkFromStopMin"])
        self.assertIn("rtt=mt", p["links"]["yandex"])
        self.assertIn("2gis.kz/astana/directions/tab/bus/", p["links"]["twoGis"])

    def test_plan_no_stops_far_away(self):
        p = av.plan(50.0, 70.0, 50.2, 70.2)
        self.assertIsNone(p["estimate"])
        self.assertEqual(p["recommend"], "taxi")

    def test_real_data_file(self):
        av.init(ROOT / "data")
        self.assertGreater(av.count(), 500)
        self.assertTrue(av.search("Нурлы"))


if __name__ == "__main__":
    unittest.main()
