"""QALA тесттері (тек стандартты кітапхана).

    python -m unittest discover -s python_app/tests -v
"""
from __future__ import annotations

import http.cookiejar
import json
import os
import sys
import tempfile
import threading
import unittest
import urllib.error
import urllib.parse
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "python_app"))

import qala_system as qs  # noqa: E402


# --------------------------------------------------------------------------- #
# Алгоритмдер
# --------------------------------------------------------------------------- #
class AhpTests(unittest.TestCase):
    def test_consistent_matrix_has_zero_cr(self):
        # w = (0.4, 0.3, 0.2, 0.1) үшін толық келісімді матрица a_ij = w_i / w_j
        w = [0.4, 0.3, 0.2, 0.1]
        m = [[wi / wj for wj in w] for wi in w]
        r = qs.ahp_weights(m)
        for got, exp in zip(r["weights"], w):
            self.assertAlmostEqual(got, exp, places=6)
        self.assertAlmostEqual(r["lambdaMax"], 4.0, places=6)
        self.assertAlmostEqual(r["cr"], 0.0, places=6)

    def test_weights_sum_to_one_and_inconsistency_detected(self):
        bad = [[1, 9, 1 / 9, 1], [1 / 9, 1, 9, 1], [9, 1 / 9, 1, 9], [1, 1, 1 / 9, 1]]
        r = qs.ahp_weights(bad)
        self.assertAlmostEqual(sum(r["weights"]), 1.0, places=9)
        self.assertGreater(r["cr"], 0.1)

    def test_price_is_cost_criterion(self):
        rows = [
            {"id": "a", "infrastructure": 5, "transport": 5, "ecology": 5, "price": 4000},
            {"id": "b", "infrastructure": 5, "transport": 5, "ecology": 5, "price": 8000},
        ]
        w = {"infrastructure": 0.25, "transport": 0.25, "ecology": 0.25, "price": 0.25}
        ranking = qs.score_alternatives(rows, w)
        self.assertEqual(ranking[0]["id"], "a")  # арзан аудан жоғары
        self.assertAlmostEqual(ranking[0]["score"], 1.0, places=3)
        self.assertAlmostEqual(ranking[1]["score"], 0.875, places=3)


class ForecastTests(unittest.TestCase):
    def test_three_datasets(self):
        for ds in qs.AI_TEST_DATASETS:
            with self.subTest(ds["id"]):
                self.assertEqual(qs.forecast_districts(ds["series"])[0]["district"], ds["expectTop"])

    def test_linear_trend_forecast(self):
        r = qs.forecast_districts({"x": [1, 2, 3, 4, 5, 6]})[0]
        self.assertAlmostEqual(r["slope"], 1.0)
        self.assertAlmostEqual(r["forecast"], 7.0)

    def test_forecast_never_negative(self):
        r = qs.forecast_districts({"x": [10, 8, 6, 4, 2, 0]})[0]
        self.assertGreaterEqual(r["forecast"], 0)


class QuizAndOsmTests(unittest.TestCase):
    DISTRICTS = [
        {"id": d["id"], "name_kk": d["kk"], "name_ru": d["ru"], "infrastructure": i, "transport": t, "ecology": e, "price": p}
        for d, (i, t, e, p) in zip(qs.DISTRICTS, [(6.5, 7, 6, 4300), (7, 7.5, 5.5, 4600), (9, 8, 7.5, 7200), (7.5, 8, 6.5, 4800), (6, 5.5, 7, 5600), (6.5, 6, 8, 5900)])
    ]

    def test_budget_student_gets_cheap_right_bank(self):
        ans = {"household": "single", "budget": "low", "work": "right", "commute": "bus", "leisure": "city", "priority": "cheap"}
        r = qs.quiz_score(ans, self.DISTRICTS, {})
        self.assertIn(r[0]["id"], qs.RIGHT_BANK)
        self.assertTrue(all(55 <= x["match"] <= 99 for x in r))

    def test_family_left_bank_gets_left_bank(self):
        ans = {"household": "kids", "budget": "high", "work": "left", "commute": "car", "leisure": "nature", "priority": "modern"}
        r = qs.quiz_score(ans, self.DISTRICTS, {"yesil": 10})
        self.assertIn(r[0]["id"], qs.LEFT_BANK)
        self.assertTrue(r[0]["reasons"])

    def test_osm_parser(self):
        data = {"elements": [
            {"type": "node", "id": 1, "lat": 51.12, "lon": 71.43, "tags": {"amenity": "school", "name": "№ 54 мектеп", "addr:street": "Тұран", "addr:housenumber": "5"}},
            {"type": "way", "id": 2, "center": {"lat": 51.16, "lon": 71.41}, "tags": {"leisure": "park", "name": "Орталық саябақ"}},
            {"type": "node", "id": 3, "lat": 51.12, "lon": 71.43, "tags": {"amenity": "school"}},
            {"type": "node", "id": 4, "lat": 49.0, "lon": 71.43, "tags": {"amenity": "school", "name": "Қаладан тыс"}},
            {"type": "node", "id": 5, "lat": 51.12, "lon": 71.43, "tags": {"amenity": "school", "name": "№ 54 мектеп"}},
        ]}
        out = qs.parse_overpass(data)
        self.assertEqual([o["category"] for o in out], ["school", "park"])  # атаусыз, шектен тыс, қайталанған — өткізілді
        self.assertEqual(out[0]["address"], "Тұран, 5")


class ValidationTests(unittest.TestCase):
    def test_phone(self):
        self.assertEqual(qs.normalize_phone("8 701 123 45 67"), "+77011234567")
        self.assertEqual(qs.normalize_phone("+7 (701) 123-45-67"), "+77011234567")
        self.assertIsNone(qs.normalize_phone("12345"))
        self.assertIsNone(qs.normalize_phone("+7 6011234567"))

    def test_password_rules(self):
        self.assertTrue(qs.is_strong_password("Qala2026"))
        self.assertTrue(qs.is_strong_password("құпия2026"))
        self.assertFalse(qs.is_strong_password("short1"))
        self.assertFalse(qs.is_strong_password("onlyletters"))

    def test_password_hash_roundtrip(self):
        h = qs.hash_password("Secret123")
        self.assertTrue(h.startswith("scrypt$"))
        self.assertTrue(qs.verify_password("Secret123", h))
        self.assertFalse(qs.verify_password("Secret124", h))
        self.assertNotEqual(h, qs.hash_password("Secret123"))  # әр жолы жаңа «тұз»

    def test_nearest_district(self):
        self.assertEqual(qs.nearest_district(51.183, 71.395), "saryarka")


# --------------------------------------------------------------------------- #
# HTTP интеграциясы
# --------------------------------------------------------------------------- #
class Client:
    def __init__(self, base: str):
        self.base = base
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))

    def call(self, method: str, path: str, body: dict | None = None) -> tuple[int, dict]:
        data = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(self.base + path, data=data, method=method, headers={"Content-Type": "application/json"} if data else {})
        try:
            with self.opener.open(req, timeout=20) as r:
                return r.status, json.loads(r.read() or b"{}")
        except urllib.error.HTTPError as e:
            return e.code, json.loads(e.read() or b"{}")


class ApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        os.environ["QALA_DATA_DIR"] = cls.tmp.name
        os.environ["QALA_ROOT_DIR"] = str(ROOT)
        for k in ("SMTP_HOST", "SMTP_USER", "SMTP_PASS", "QALA_ADMIN_PASSWORD", "GEMINI_API_KEY", "TELEGRAM_BOT_TOKEN"):
            os.environ.pop(k, None)
        import server  # noqa: PLC0415  (жолдар импорттан бұрын орнатылуы керек)

        cls.server_mod = server
        server.load_env_file = lambda *_: None  # жергілікті .env тестке әсер етпесін
        server.bootstrap()
        cls.httpd = ThreadingHTTPServer(("127.0.0.1", 0), server.QalaPythonHandler)
        threading.Thread(target=cls.httpd.serve_forever, daemon=True).start()
        cls.base = f"http://127.0.0.1:{cls.httpd.server_address[1]}"

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()
        cls.httpd.server_close()
        cls.tmp.cleanup()

    def login(self, email: str, password: str) -> Client:
        c = Client(self.base)
        status, _ = c.call("POST", "/api/sys/auth/login", {"email": email, "password": password})
        self.assertEqual(status, 200)
        return c

    def register(self, email: str) -> Client:
        c = Client(self.base)
        status, body = c.call("POST", "/api/sys/auth/register", {"fullName": "Тест Тестов", "email": email, "phone": "87011112233", "district": "nura", "password": "Test12345"})
        self.assertEqual(status, 201, body)
        return c

    def test_api_requires_login(self):
        anon = Client(self.base)
        self.assertEqual(anon.call("GET", "/api/wallet")[0], 401)
        self.assertEqual(anon.call("GET", "/api/sys/stats")[0], 401)
        self.assertEqual(anon.call("GET", "/api/sys/meta")[0], 200)
        self.assertEqual(anon.call("GET", "/api/download-source")[0], 401)

    def test_register_validation_and_duplicate(self):
        c = Client(self.base)
        status, body = c.call("POST", "/api/sys/auth/register", {"fullName": "Ab", "email": "x@y.kz", "phone": "1", "district": "nura", "password": "x"})
        self.assertEqual((status, body["field"]), (400, "fullName"))
        self.register("dup@mail.kz")
        status, body = Client(self.base).call("POST", "/api/sys/auth/register", {"fullName": "Тест Тестов", "email": "DUP@mail.kz", "phone": "87011112233", "district": "nura", "password": "Test12345"})
        self.assertEqual((status, body["field"]), (409, "email"))

    def test_personal_data_isolated(self):
        a, b = self.register("a@mail.kz"), self.register("b@mail.kz")
        self.assertIn(a.call("POST", "/api/wallet", {"title": "Кофе", "amount": 1500, "category": "Еда"})[0], (200, 201))
        self.assertEqual(a.call("GET", "/api/wallet")[1]["total"], 1500)
        self.assertEqual(b.call("GET", "/api/wallet")[1]["total"], 0)
        self.assertEqual(b.call("GET", "/api/profile")[1]["profile"]["email"], "b@mail.kz")

    def test_admin_only_routes(self):
        user = self.register("user@mail.kz")
        self.assertEqual(user.call("POST", "/api/tv/channels", {"name": "x", "streamUrl": "https://x.kz/a.m3u8"})[0], 403)
        self.assertEqual(user.call("POST", "/api/sys/objects", {"name": "Саябақ", "category": "park", "lat": 51.1, "lng": 71.4})[0], 403)
        admin = self.login("admin@qala.kz", "Admin2026!")
        status, me = admin.call("GET", "/api/sys/auth/me")
        self.assertTrue(me["user"]["mustChangePassword"])
        status, obj = admin.call("POST", "/api/sys/objects", {"name": "Тест саябақ", "category": "park", "lat": 51.1, "lng": 71.4})
        self.assertEqual(status, 201)
        self.assertEqual(admin.call("DELETE", f"/api/sys/objects/{obj['object']['id']}")[0], 200)

    def test_requests_flow(self):
        c = self.register("req@mail.kz")
        status, body = c.call("POST", "/api/sys/requests", {"category": "light", "district": "nura", "address": "Ақмешіт, 5", "description": "Аулада шамдар жанбайды"})
        self.assertEqual(status, 201)
        rid = body["request"]["id"]
        other = self.register("other@mail.kz")
        self.assertEqual(other.call("DELETE", f"/api/sys/requests/{rid}")[0], 403)
        self.assertEqual(c.call("DELETE", f"/api/sys/requests/{rid}")[0], 200)

    def test_appeal_lifecycle_eotinish(self):
        author = self.register("appeal@mail.kz")
        status, body = author.call("POST", "/api/sys/requests", {
            "kind": "complaint", "category": "road", "district": "yesil", "address": "Тұран даңғылы, 24",
            "description": "Жолда терең шұңқыр пайда болды", "lat": 51.12, "lng": 71.41,
        })
        self.assertEqual(status, 201, body)
        req = body["request"]
        rid = req["id"]
        self.assertRegex(req["reg_no"], r"^QJ-\d{4}-\d{6}$")
        self.assertTrue(req["recipient"])
        self.assertTrue(req["deadline"])
        self.assertEqual(author.call("POST", "/api/sys/requests", {"kind": "x", "category": "road", "district": "yesil", "address": "Тұран, 1", "description": "Сипаттама мәтіні ұзын"})[1]["field"], "kind")

        # Картада көрінеді, басқа тұрғын қолдай алады, бірақ авторды көрмейді
        neighbour = self.register("neighbour@mail.kz")
        points = neighbour.call("GET", "/api/sys/requests/map?days=30")[1]["points"]
        self.assertIn(rid, [p["id"] for p in points])
        status, detail = neighbour.call("GET", f"/api/sys/requests/{rid}")
        self.assertEqual((status, detail["request"]["author"]), (200, ""))
        self.assertEqual(neighbour.call("POST", f"/api/sys/requests/{rid}/vote")[1]["request"]["votes"], 1)
        self.assertEqual(author.call("POST", f"/api/sys/requests/{rid}/vote")[0], 409)

        # Жауапсыз бағалауға болмайды; әкімші жауап мәтінінсіз шеше алмайды
        self.assertEqual(author.call("POST", f"/api/sys/requests/{rid}/rate", {"rating": 5})[0], 409)
        admin = self.login("admin@qala.kz", "Admin2026!")
        self.assertEqual(admin.call("PUT", f"/api/sys/requests/{rid}", {"status": "resolved", "adminComment": ""})[1]["field"], "adminComment")
        self.assertEqual(admin.call("PUT", f"/api/sys/requests/{rid}", {"status": "in_progress", "adminComment": "Орындаушыға жіберілді"})[0], 200)
        # Қаралып жатқан өтінішті автор өзгерте де, кері шақыра да алмайды
        self.assertEqual(author.call("DELETE", f"/api/sys/requests/{rid}")[0], 409)
        self.assertEqual(admin.call("PUT", f"/api/sys/requests/{rid}", {"status": "resolved", "adminComment": "Жол учаскесі жөнделді"})[0], 200)

        status, detail = author.call("GET", f"/api/sys/requests/{rid}")
        self.assertEqual([e["status"] for e in detail["events"]], ["review", "in_progress", "resolved"])
        self.assertEqual(detail["request"]["admin_comment"], "Жол учаскесі жөнделді")
        self.assertTrue(detail["request"]["answered_at"])
        self.assertEqual(author.call("POST", f"/api/sys/requests/{rid}/rate", {"rating": 4})[1]["request"]["rating"], 4)

    def test_executor_processes_appeals(self):
        author = self.register("exec-author@mail.kz")
        rid = author.call("POST", "/api/sys/requests", {"category": "garbage", "district": "nura", "address": "Ақмешіт, 9", "description": "Контейнерлер толып кетті"})[1]["request"]["id"]
        # Қарапайым тұрғын басқаның өтінішін өңдей алмайды
        other = self.register("exec-other@mail.kz")
        self.assertEqual(other.call("PUT", f"/api/sys/requests/{rid}", {"status": "resolved", "adminComment": "Шешілді деп белгілеймін"})[0], 403)
        executor = self.login(qs.EXECUTOR_EMAIL, qs.EXECUTOR_PASSWORD)
        me = executor.call("GET", "/api/sys/auth/me")[1]["user"]
        self.assertEqual(me["role"], "executor")
        queue = executor.call("GET", "/api/sys/requests?all=1&status=review")[1]["requests"]
        self.assertIn(rid, [r["id"] for r in queue])
        self.assertEqual(executor.call("PUT", f"/api/sys/requests/{rid}", {"status": "resolved", "adminComment": "Аумақ тазартылды"})[0], 200)
        events = author.call("GET", f"/api/sys/requests/{rid}")[1]["events"]
        self.assertEqual(events[-1]["actor_name"], me["fullName"])
        # Орындаушы объектілерді басқара алмайды
        self.assertEqual(executor.call("POST", "/api/sys/objects", {"name": "Саябақ", "category": "park", "lat": 51.1, "lng": 71.4})[0], 403)

    def test_role_migration_from_old_schema(self):
        import sqlite3  # noqa: PLC0415
        conn = sqlite3.connect(":memory:")
        conn.row_factory = sqlite3.Row
        conn.execute("CREATE TABLE sys_users (id INTEGER PRIMARY KEY, full_name TEXT, email TEXT, phone TEXT, district TEXT, password_hash TEXT, role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin')), created_at TEXT)")
        conn.execute("INSERT INTO sys_users (full_name, email, role) VALUES ('A', 'a@a.kz', 'admin')")
        qs.migrate_roles(conn)
        conn.execute("INSERT INTO sys_users (full_name, email, role) VALUES ('E', 'e@a.kz', 'executor')")
        self.assertEqual(conn.execute("SELECT COUNT(*) FROM sys_users").fetchone()[0], 2)

    # ----- Telegram-бот -----
    def test_telegram_bot_flow(self):
        import geocoder  # noqa: PLC0415
        import qala_ai  # noqa: PLC0415
        import qala_telegram as tg  # noqa: PLC0415

        sent: list[tuple[str, dict]] = []

        def fake(method, params):
            sent.append((method, params))
            return {"message_id": len(sent)} if method == "sendMessage" else True

        srv = self.server_mod
        bot = tg.TelegramBot(srv.SYS_DB, fake, lambda: geocoder.get_geocoder(srv.get_qalakarta_store), lambda t: qala_ai.classify_rules(t))
        tg.set_bot(bot)
        tg.BOT_INFO.update({"username": "qala_test_bot"})
        os.environ["TELEGRAM_BOT_TOKEN"] = "123456:" + "A" * 30
        try:
            last = lambda: sent[-1][1].get("text", "")  # noqa: E731
            chat = 777001
            msg = lambda text, **kw: bot.handle_update({"message": {"chat": {"id": chat, "type": "private"}, "from": {"username": "aizhan", "language_code": "kk"}, "text": text, **kw}})  # noqa: E731
            press = lambda data: bot.handle_update({"callback_query": {"id": "cb", "data": data, "message": {"message_id": 1, "chat": {"id": chat}}}})  # noqa: E731

            user = self.register("tg-user@mail.kz")
            self.assertFalse(user.call("GET", "/api/sys/telegram")[1]["linked"])
            msg("/new")
            self.assertIn("байланыстырыңыз", last())  # байланыстырмай өтініш беруге болмайды
            msg("/start WRONG123")
            self.assertIn("Код қате", last())
            link = user.call("POST", "/api/sys/telegram/link")[1]
            self.assertEqual(link["url"], f"https://t.me/qala_test_bot?start={link['code']}")
            msg(f"/start {link['code']}")
            self.assertIn("Аккаунт байланыстырылды", last())
            st = user.call("GET", "/api/sys/telegram")[1]
            self.assertTrue(st["linked"])
            self.assertEqual(st["tgUsername"], "aizhan")
            msg(f"/start {link['code']}")  # код бір реттік
            self.assertIn("Код қате", last())

            # Өтініш беру: сипаттама → ЖИ санаты → мекенжай базасы → растау
            msg("📝 Жаңа өтініш")
            msg("Тұран даңғылы 37 жанында көше шамы жанбайды, кешке қараңғы")
            self.assertIn("Жарық", last())
            press("cat:light")
            msg("Тұран даңғылы 37")
            self.assertIn("Тұран", sent[-2][1]["text"])  # «Табылды: ...»
            self.assertIn("Өтінішті тексеріңіз", last())
            press("send")
            self.assertIn("Өтініш тіркелді", last())
            reg = qs.re.search(r"QJ-\d{4}-\d{6}", last()).group(0)
            mine = user.call("GET", "/api/sys/requests")[1]["requests"]
            req = next(r for r in mine if r["reg_no"] == reg)
            self.assertEqual(req["category"], "light")
            self.assertEqual(req["district"], qs.nearest_district(req["lat"], req["lng"]))

            msg("/my")
            self.assertIn(reg, last())

            # Орындаушы шешеді → авторға Telegram-хабар → бағалау
            executor = self.login(qs.EXECUTOR_EMAIL, qs.EXECUTOR_PASSWORD)
            self.assertEqual(executor.call("PUT", f"/api/sys/requests/{req['id']}", {"status": "resolved", "adminComment": "Шамдар ауыстырылды"})[0], 200)
            bot.flush()
            self.assertIn("Шешілді", last())
            self.assertIn("Шамдар ауыстырылды", last())
            self.assertIn(f"rate:{req['id']}:5", json.dumps(sent[-1][1]["reply_markup"]))
            press(f"rate:{req['id']}:5")
            self.assertIn("⭐⭐⭐⭐⭐", last())
            self.assertEqual(user.call("GET", f"/api/sys/requests/{req['id']}")[1]["request"]["rating"], 5)

            # Басқа чат жария өтініштің мәртебесін нөмір бойынша көре алады, бірақ бағалай алмайды
            chat = 777002
            msg(f"/status {reg}")
            self.assertIn("Шешілді", last())
            press(f"rate:{req['id']}:1")
            self.assertIn("бағалау мүмкін емес", last())

            # Сайттан ажырату
            chat = 777001
            self.assertFalse(user.call("DELETE", "/api/sys/telegram")[1]["linked"])
            msg("/my")
            self.assertIn("байланыстырыңыз", last())
        finally:
            os.environ.pop("TELEGRAM_BOT_TOKEN", None)
            tg.set_bot(None)
            tg.BOT_INFO.clear()

    def test_telegram_login(self):
        import qala_telegram as tg  # noqa: PLC0415

        sent: list[tuple[str, dict]] = []

        def fake(method, params):
            sent.append((method, params))
            return {"message_id": len(sent)} if method == "sendMessage" else True

        anon = Client(self.base)
        self.assertEqual(anon.call("POST", "/api/sys/auth/telegram/start", {})[0], 503)  # бот қосылмаған
        bot = tg.TelegramBot(self.server_mod.SYS_DB, fake)
        bot.running = True
        tg.set_bot(bot)
        tg.BOT_INFO.update({"username": "qala_test_bot"})
        os.environ["TELEGRAM_BOT_TOKEN"] = "123456:" + "A" * 30
        try:
            last = lambda: sent[-1][1].get("text", "")  # noqa: E731
            texts = lambda n: " ".join(m[1].get("text", "") for m in sent[-n:])  # noqa: E731

            def msg(chat, text="", **kw):
                bot.handle_update({"message": {"chat": {"id": chat, "type": "private"}, "from": {"id": chat, "username": f"u{chat}", "first_name": "Әлия", "language_code": "kk"}, "text": text, **kw}})

            def press(chat, data):
                bot.handle_update({"callback_query": {"id": "cb", "data": data, "message": {"message_id": 1, "chat": {"id": chat}}}})

            def start(client):
                st, r = client.call("POST", "/api/sys/auth/telegram/start", {})
                self.assertEqual(st, 200, r)
                self.assertTrue(r["url"].startswith("https://t.me/qala_test_bot?start=login_"))
                return r

            self.assertTrue(anon.call("GET", "/api/sys/meta")[1]["telegram"]["ready"])

            # 1) Байланыстырылған аккаунт: ботта растау → сайтта сеанс
            user = self.register("tg-login@mail.kz")
            code = user.call("POST", "/api/sys/telegram/link")[1]["code"]
            msg(880001, f"/start {code}")
            web = Client(self.base)
            r = start(web)
            self.assertEqual(web.call("POST", "/api/sys/auth/telegram/poll", {"token": r["token"], "secret": r["secret"]})[1]["status"], "pending")
            msg(880001, f"/start login_{r['token']}")
            self.assertIn("QALA сайтына кіру", last())
            lid = qs.re.search(r"login:ok:(\d+)", json.dumps(sent[-1][1]["reply_markup"])).group(1)
            # бөтен құпиямен сеанс алуға болмайды
            self.assertEqual(Client(self.base).call("POST", "/api/sys/auth/telegram/poll", {"token": r["token"], "secret": "x"})[1]["status"], "expired")
            press(880001, f"login:ok:{lid}")
            self.assertIn("Кіру расталды", last())
            st, res = web.call("POST", "/api/sys/auth/telegram/poll", {"token": r["token"], "secret": r["secret"]})
            self.assertEqual(res["status"], "approved")
            self.assertEqual(web.call("GET", "/api/sys/auth/me")[1]["user"]["email"], "tg-login@mail.kz")
            self.assertEqual(web.call("POST", "/api/sys/auth/telegram/poll", {"token": r["token"], "secret": r["secret"]})[1]["status"], "expired")  # бір рет

            # 2) «Бұл мен емеспін»
            web2 = Client(self.base)
            r = start(web2)
            msg(880001, f"/start login_{r['token']}")
            lid = qs.re.search(r"login:no:(\d+)", json.dumps(sent[-1][1]["reply_markup"])).group(1)
            press(880001, f"login:no:{lid}")
            self.assertEqual(web2.call("POST", "/api/sys/auth/telegram/poll", {"token": r["token"], "secret": r["secret"]})[1]["status"], "denied")
            self.assertEqual(web2.call("GET", "/api/sys/auth/me")[0], 401)

            # 3) Байланыспаған чат, сайтта бар нөмір → нөмір бойынша автоматты байланыс
            c3 = Client(self.base)
            c3.call("POST", "/api/sys/auth/register", {"fullName": "Нөмір Иесі", "email": "tg-phone@mail.kz", "phone": "+7 705 000 11 22", "district": "yesil", "password": "Test12345"})
            web3 = Client(self.base)
            r = start(web3)
            msg(880003, f"/start login_{r['token']}")
            self.assertIn("нөміріңізбен бөлісіңіз", last())
            msg(880003, contact={"phone_number": "77050001122", "user_id": 999, "first_name": "X"})  # бөтен контакт
            self.assertIn("өз нөміріңізбен", last())
            msg(880003, contact={"phone_number": "77050001122", "user_id": 880003, "first_name": "Нөмір"})
            self.assertIn("Нөмір Иесі", texts(2))
            res = web3.call("POST", "/api/sys/auth/telegram/poll", {"token": r["token"], "secret": r["secret"]})[1]
            self.assertEqual(res["user"]["email"], "tg-phone@mail.kz")
            self.assertTrue(c3.call("GET", "/api/sys/telegram")[1]["linked"])

            # 4) Бірнеше аккаунтқа тіркелген нөмір → автоматты кіру жоқ
            r = start(Client(self.base))
            msg(880004, f"/start login_{r['token']}")
            msg(880004, contact={"phone_number": "87011112233", "user_id": 880004})
            self.assertIn("бірнеше аккаунт", last())

            # 5) Жаңа нөмір → ботта тіркелу (аудан таңдау) → құпиясөзсіз аккаунт
            web5 = Client(self.base)
            r = start(web5)
            msg(880005, f"/start login_{r['token']}")
            msg(880005, contact={"phone_number": "+77079998877", "user_id": 880005, "first_name": "Әлия", "last_name": "Серікова"})
            self.assertIn("Ауданыңызды таңдаңыз", last())
            press(880005, "regd:nura")
            self.assertIn("Аккаунт ашылды", texts(2))
            me = web5.call("POST", "/api/sys/auth/telegram/poll", {"token": r["token"], "secret": r["secret"]})[1]["user"]
            self.assertEqual((me["fullName"], me["district"], me["phone"], me["passwordSet"]), ("Әлия Серікова", "nura", "+77079998877", False))
            self.assertEqual(web5.call("PUT", "/api/sys/profile/password", {"newPassword": "Aliya2026"})[0], 200)  # ағымдағысыз алғашқы құпиясөз
            self.assertTrue(web5.call("GET", "/api/sys/auth/me")[1]["user"]["passwordSet"])
            self.assertEqual(web5.call("PUT", "/api/sys/profile/password", {"newPassword": "Aliya2027"})[0], 401)  # енді ағымдағы керек

            # 6) «Құпиясөзді ұмыттым» → код байланыстырылған Telegram-ға келеді (SMTP жоқ болса да, devCode көрсетілмейді)
            st, r = Client(self.base).call("POST", "/api/sys/auth/forgot", {"email": "tg-login@mail.kz"})
            self.assertEqual(st, 200)
            self.assertNotIn("devCode", r)
            bot.flush()
            self.assertEqual(sent[-1][1]["chat_id"], 880001)
            code = qs.re.search(r"<code>(\d{6})</code>", last()).group(1)
            self.assertEqual(Client(self.base).call("POST", "/api/sys/auth/reset", {"email": "tg-login@mail.kz", "code": code, "newPassword": "NewPass2026"})[0], 200)
            self.login("tg-login@mail.kz", "NewPass2026")
        finally:
            os.environ.pop("TELEGRAM_BOT_TOKEN", None)
            tg.set_bot(None)
            tg.BOT_INFO.clear()

    def test_apartments_have_sample_listings(self):
        c = self.login("demo@qala.kz", "Demo2026!")
        apts = c.call("GET", "/api/apartments")[1]["apartments"]
        samples = [a for a in apts if a["source"] == "QALA үлгі"]
        self.assertGreaterEqual(len(samples), 30)
        self.assertEqual(len({a["district"] for a in samples}), 6)
        self.assertTrue(all(a["address"] and a["price"] > 0 for a in samples))

    # ----- База адресов Астаны -----
    def test_address_geocoder(self):
        c = self.register("geo@mail.kz")
        r = c.call("GET", "/api/geo/address?q=" + urllib.parse.quote("пр. Туран 24"))[1]["results"]
        self.assertEqual((r[0]["label"], r[0]["precision"]), ("Тұран даңғылы, 24", "house"))
        r = c.call("GET", "/api/geo/address?q=" + urllib.parse.quote("ул. Кенесары 81"))[1]["results"]
        self.assertEqual(r[0]["label"], "Кенесары көшесі, 81")
        self.assertGreater(r[0]["lat"], 51.0)
        rev = c.call("GET", "/api/geo/address/reverse?lat=51.1281&lng=71.4305")[1]["result"]
        self.assertEqual(rev["label"], "Нұржол желек жолы, 14")
        self.assertIsNone(c.call("GET", "/api/geo/address/reverse?lat=40.0&lng=60.0")[1]["result"])
        self.assertEqual(Client(self.base).call("GET", "/api/geo/address?q=" + urllib.parse.quote("Туран"))[0], 401)

    # ----- Qala AI -----
    def test_ai_pii_scrub_and_rules(self):
        import qala_ai  # noqa: PLC0415
        t = qala_ai.scrub_pii("Звоните +7 701 234 56 78 или пишите a.b@mail.kz, ИИН 990101300123, карта 4400 4300 0000 0000")
        self.assertNotIn("701", t)
        self.assertNotIn("mail.kz", t)
        self.assertNotIn("990101300123", t)
        self.assertNotIn("4400 4300", t)
        self.assertEqual(qala_ai.classify("Во дворе не горят фонари, очень темно", None)["category"], "light")
        self.assertEqual(qala_ai.classify("Аулада қоқыс шығарылмайды, контейнер толып кетті", None)["category"], "garbage")
        r = qala_ai.classify("Предлагаю установить остановку с павильоном у школы", None)
        self.assertEqual((r["category"], r["kind"], r["source"]), ("transport", "proposal", "rules"))

    def test_ai_with_gemini_and_drafts(self):
        import qala_system as qsys  # noqa: PLC0415
        calls = []

        def fake_ask(prompt, system):
            calls.append(prompt)
            if "Новое обращение" in prompt:
                return '{"same": [1]}'
            if "Что нужно сообщить" in prompt:
                return "Ваше обращение принято в работу, бригада выедет в ближайшие дни."
            return '```json\n{"category": "road", "kind": "complaint", "confidence": 0.93, "reason": "Яма на дороге"}\n```'

        orig_ask, orig_conf = qsys.ask_gemini, qsys.gemini_configured
        qsys.ask_gemini, qsys.gemini_configured = fake_ask, (lambda: True)
        try:
            c = self.register("ai-user@mail.kz")
            status, body = c.call("POST", "/api/sys/ai/classify", {"text": "Большая яма на дороге, мой телефон 87012223344"})
            self.assertEqual((status, body["category"], body["source"]), (200, "road", "gemini"))
            self.assertNotIn("2223344", "".join(calls))  # телефон не ушёл во внешний ИИ
            rid = c.call("POST", "/api/sys/requests", {"category": "road", "district": "yesil", "address": "Тұран, 10", "description": "Большая яма на дороге у остановки", "lat": 51.1, "lng": 71.4})[1]["request"]["id"]
            other = self.register("ai-other@mail.kz")
            sim = other.call("POST", "/api/sys/requests/similar", {"text": "Яма на дороге возле остановки", "lat": 51.1003, "lng": 71.4002, "category": "road"})[1]
            self.assertEqual(sim["source"], "gemini")
            self.assertIn(rid, [i["id"] for i in sim["items"]])
            self.assertEqual(other.call("POST", f"/api/sys/requests/{rid}/draft", {"status": "in_progress"})[0], 403)
            executor = self.login(qs.EXECUTOR_EMAIL, qs.EXECUTOR_PASSWORD)
            d = executor.call("POST", f"/api/sys/requests/{rid}/draft", {"status": "in_progress"})[1]
            self.assertEqual(d["source"], "gemini")
        finally:
            qsys.ask_gemini, qsys.gemini_configured = orig_ask, orig_conf
        # Без Gemini — шаблон на языке обращения
        d = executor.call("POST", f"/api/sys/requests/{rid}/draft", {"status": "resolved"})[1]
        self.assertEqual((d["source"], d["lang"]), ("rules", "ru"))
        self.assertIn("отремонтирован", d["text"])

    # ----- Qala Pay -----
    def _checkout(self, client, pid, body):
        return client.call("POST", f"/pay/checkout/{pid}", body)

    def test_qala_pay_topup_and_transfer(self):
        alice = self.register("pay-alice@mail.kz")
        bob = self.register("pay-bob@mail.kz")
        self.assertEqual(alice.call("POST", "/api/sys/pay/topup", {"amount": 50})[1]["field"], "amount")
        status, body = alice.call("POST", "/api/sys/pay/topup", {"amount": 5000})
        self.assertEqual(status, 201)
        pid = body["payment"]["id"]
        self.assertEqual(body["checkoutUrl"], f"/pay/checkout/{pid}")
        # Тестілік емес карта — төлем ашық қалады
        self.assertEqual(self._checkout(alice, pid, {"number": "4111 1111 1111 1111", "exp": "12/30", "cvc": "123"})[1]["error"], "not_test_card")
        # Банк қабылдамаған карта — төлем сәтсіз, баланс өзгермейді
        status, res = self._checkout(alice, pid, {"number": "4000 0000 0000 0002", "exp": "12/30", "cvc": "123"})
        self.assertEqual(res["status"], "failed")
        self.assertEqual(alice.call("GET", "/api/sys/pay/balance")[1]["balance"], 0)
        # Жаңа төлем, сәтті карта
        pid = alice.call("POST", "/api/sys/pay/topup", {"amount": 5000})[1]["payment"]["id"]
        status, res = self._checkout(alice, pid, {"number": "4400 4300 0000 0000", "exp": "12/30", "cvc": "123"})
        self.assertEqual(res["status"], "paid")
        self.assertEqual(res["payment"]["card_mask"], "4400 •••• 0000")
        bal = alice.call("GET", "/api/sys/pay/balance")[1]
        self.assertEqual(bal["balance"], 5000)
        self.assertNotIn("4400430000000000", json.dumps([bal["ledger"], bal["payments"]]))  # карта нөмірі сақталмайды
        # Аударым: өзіне болмайды, балансынан артық болмайды
        self.assertEqual(alice.call("POST", "/api/sys/pay/transfer", {"to": "pay-alice@mail.kz", "amount": 100})[1]["error"], "self_transfer")
        self.assertEqual(alice.call("POST", "/api/sys/pay/transfer", {"to": "pay-bob@mail.kz", "amount": 9000})[1]["error"], "insufficient_balance")
        self.assertEqual(alice.call("GET", "/api/sys/pay/recipient?q=pay-bob@mail.kz")[1]["name"], "Тест Т.")
        status, tr = alice.call("POST", "/api/sys/pay/transfer", {"to": "pay-bob@mail.kz", "amount": 1500, "note": "За обед"})
        self.assertEqual((status, tr["balance"]), (200, 3500))
        self.assertEqual(bob.call("GET", "/api/sys/pay/balance")[1]["balance"], 1500)
        # Бөтен адамның төлемін көруге болмайды
        self.assertEqual(bob.call("GET", f"/api/sys/pay/payments/{pid}")[0], 404)

    def test_qala_pay_webhook_security(self):
        user = self.register("pay-hook@mail.kz")
        pid = user.call("POST", "/api/sys/pay/topup", {"amount": 2000})[1]["payment"]["id"]
        event = json.dumps({"event": "payment.succeeded", "payment_id": pid, "amount": 2000, "currency": "KZT", "card_mask": "", "reason": "", "ts": "x"}).encode()
        anon = Client(self.base)

        def post(raw, sig):
            req = urllib.request.Request(self.base + "/api/pay/webhook", data=raw, method="POST", headers={"Content-Type": "application/json", "X-QalaPay-Signature": sig})
            try:
                with urllib.request.urlopen(req, timeout=10) as r:
                    return r.status, json.loads(r.read())
            except urllib.error.HTTPError as e:
                return e.code, json.loads(e.read() or b"{}")

        # Жалған қолтаңба — қабылданбайды
        self.assertEqual(post(event, "deadbeef")[0], 401)
        # Дұрыс қолтаңба — бір рет есептеледі, қайталау екінші рет қоспайды
        import qala_pay  # noqa: PLC0415
        conn = self.server_mod.SYSTEM.db.connect()
        try:
            sig = qala_pay.QalaPayGateway(conn).sign(event)
            conn.commit()
        finally:
            conn.close()
        self.assertEqual(post(event, sig)[1]["result"], "credited")
        self.assertEqual(post(event, sig)[1]["result"], "duplicate")
        self.assertEqual(user.call("GET", "/api/sys/pay/balance")[1]["balance"], 2000)
        # Сомасы өзгертілген хабарлама — қабылданбайды
        forged = event.replace(b'"amount": 2000', b'"amount": 900000')
        conn = self.server_mod.SYSTEM.db.connect()
        try:
            fsig = qala_pay.QalaPayGateway(conn).sign(forged)
        finally:
            conn.close()
        self.assertEqual(post(forged, fsig)[0], 409)
        self.assertEqual(anon.call("GET", "/api/sys/pay/balance")[0], 401)

    def test_seeded_test_appeals(self):
        demo = self.login("demo@qala.kz", "Demo2026!")
        status, body = demo.call("GET", "/api/sys/requests")
        self.assertEqual(status, 200)
        self.assertGreaterEqual(body["summary"]["total"], len(qs.TEST_APPEALS))
        self.assertTrue(all(r["reg_no"] for r in body["requests"]))
        points = demo.call("GET", "/api/sys/requests/map?days=365")[1]["points"]
        self.assertTrue(any("Хан Шатыр" in p["address"] for p in points))
        # картада басқа тұрғындардың өтініштері де бар
        self.assertGreater(sum(not p["mine"] for p in points), sum(p["mine"] for p in points))

    def test_compare_and_ai(self):
        c = self.register("cmp@mail.kz")
        w = [0.4, 0.3, 0.2, 0.1]
        status, body = c.call("POST", "/api/sys/compare", {"method": "ahp", "pairwise": [[wi / wj for wj in w] for wi in w]})
        self.assertEqual(status, 200)
        self.assertTrue(body["consistency"]["ok"])
        self.assertEqual(len(body["ranking"]), 6)
        status, body = c.call("GET", "/api/sys/ai/test")
        self.assertEqual(body["passed"], body["total"])
        status, body = c.call("POST", "/api/sys/ai/nearby", {"query": "жақын емхана"})
        self.assertEqual(body["categories"], ["clinic"])
        self.assertEqual(len(body["results"]), 5)

    def test_quiz_public(self):
        anon = Client(self.base)
        ans = {"household": "kids", "budget": "mid", "work": "left", "commute": "bus", "leisure": "nature", "priority": "quiet"}
        status, body = anon.call("POST", "/api/sys/quiz", {"answers": ans})
        self.assertEqual(status, 200)
        self.assertEqual(len(body["ranking"]), 6)
        self.assertGreaterEqual(anon.call("GET", "/api/sys/quiz/stats")[1]["total"], 1)
        self.assertEqual(anon.call("POST", "/api/sys/quiz", {"answers": {"household": "kids"}})[0], 400)

    def test_osm_import_admin(self):
        sample = {"elements": [{"type": "node", "id": 9, "lat": 51.13, "lon": 71.42, "tags": {"amenity": "kindergarten", "name": "Айгөлек"}}]}
        orig = qs.fetch_overpass
        qs.fetch_overpass = lambda timeout=120: sample
        try:
            user = self.register("osmuser@mail.kz")
            self.assertEqual(user.call("POST", "/api/sys/objects/import-osm")[0], 403)
            admin = self.login("admin@qala.kz", "Admin2026!")
            status, body = admin.call("POST", "/api/sys/objects/import-osm")
            self.assertEqual((status, body["imported"]), (200, 1))
            objs = admin.call("GET", "/api/sys/objects?category=kindergarten")[1]["objects"]
            self.assertEqual([o["name"] for o in objs], ["Айгөлек"])
        finally:
            qs.fetch_overpass = orig

    def test_password_reset_with_code(self):
        self.register("reset@mail.kz")
        c = Client(self.base)
        status, body = c.call("POST", "/api/sys/auth/forgot", {"email": "reset@mail.kz"})
        code = body["devCode"]  # SMTP жоқ — демо-режим
        self.assertEqual(c.call("POST", "/api/sys/auth/reset", {"email": "reset@mail.kz", "code": "000000", "newPassword": "NewPass123"})[0], 400)
        self.assertEqual(c.call("POST", "/api/sys/auth/reset", {"email": "reset@mail.kz", "code": code, "newPassword": "NewPass123"})[0], 200)
        self.login("reset@mail.kz", "NewPass123")


class KinoAfishaTests(unittest.TestCase):
    def test_afisha_trailers_and_offline_cache(self):
        import kino_afisha as ka  # noqa: PLC0415

        def fake(url, timeout):
            q = urllib.parse.unquote(url)
            if "sessions.findMovies" in q:
                return [{"result": {"data": {"json": [{"id": 7, "name": "Бауыр", "name_origin": "Bauyr", "duration": 95, "age_restriction": 12,
                                                         "genres": [{"title": "драма"}], "small_poster": "https://cdn.kino.kz/p.webp"}]}}}]
            if "sessions.getSessions" in q:
                return [{"result": {"data": {"json": {"sessions": [{"session": {"id": 1, "session_date_tz": "2026-11-27T19:30:00+05:00", "adult": 2500, "is_imax": True},
                                                                     "cinema": {"name": "Kinopark", "latitude": 51.1, "longitude": 71.4}, "hall": {"name": "Зал 3"}}]}}}}]
            if "movies.getMovie" in q:
                return [{"result": {"data": {"json": {"videos": ["https://cdn.kino.kz/movies/Bauyr/MovieVideo1.mp4"], "movie_youtube": "https://youtu.be/dQw4w9WgXcQ",
                                                      "description": "<p>Ағайынды &laquo;екеуі&raquo;</p>", "director": "Асет", "imdb_rating": "7.25", "kinopoisk_rating": "0"}}}}]
            raise AssertionError(q)

        with tempfile.TemporaryDirectory() as d:
            ka._mem.clear()
            ka._details.clear()
            r = ka.get_afisha("2026-11-27", Path(d), fetch=fake)
            m = r["movies"][0]
            self.assertTrue(r["isLive"])
            self.assertFalse(r["stale"])
            self.assertEqual(m["trailerUrl"], "https://cdn.kino.kz/movies/Bauyr/MovieVideo1.mp4")
            self.assertEqual(m["youtubeId"], "dQw4w9WgXcQ")
            self.assertEqual(m["description"], "Ағайынды «екеуі»")
            self.assertEqual((m["imdb"], m["kinopoisk"]), (7.2, None))
            self.assertEqual((m["sessions"][0]["time"], m["sessions"][0]["format"]), ("19:30", "IMAX"))
            self.assertEqual(m["duration"], "1 ч 35 мин")

            def down(url, timeout):
                raise OSError("offline")

            ka._mem.clear()  # kino.kz жоқ: дискідегі соңғы афиша
            r2 = ka.get_afisha("2026-11-27", Path(d), fetch=down)
            self.assertTrue(r2["isLive"] and r2["stale"])
            self.assertEqual(r2["movies"][0]["title"], "Бауыр")
            self.assertIn("kino.kz", r2["error"])
            r3 = ka.get_afisha("2026-11-28", Path(d), fetch=down)
            self.assertFalse(r3["isLive"])
            self.assertEqual(r3["movies"], [])


class LiveFeedsTests(unittest.TestCase):
    RSS = """<?xml version="1.0"?><rss xmlns:media="http://search.yahoo.com/mrss/"><channel>
<item><title>Астанада жаңа саябақ ашылды</title><link>https://kaz.tengrinews.kz/kazakhstan_news/park-1</link>
<description>&lt;p&gt;Елордада &amp;laquo;Жасыл&amp;raquo; саябақ&lt;/p&gt;</description><pubDate>Fri, 27 Nov 2026 19:19:00 +0500</pubDate>
<media:content url="https://tengrinews.kz/userdata/p.jpg" type="image/jpg"/></item>
<item><title>Барыс жеңіске жетті</title><link>https://kaz.tengrisport.kz/tnsport/barys-2</link><description>Хоккей</description>
<pubDate>Fri, 27 Nov 2026 18:00:00 +0500</pubDate></item>
<item><title>Ескі сілтеме</title><link>http://insecure.kz/x</link><pubDate>Fri, 27 Nov 2026 17:00:00 +0500</pubDate></item>
</channel></rss>"""

    def test_news_parse_categories_and_cache(self):
        import live_feeds as lf  # noqa: PLC0415

        items = lf.parse_rss(self.RSS.encode(), "Tengrinews")
        self.assertEqual(len(items), 2)  # http:// сілтеме алынып тасталды
        park, barys = items
        self.assertEqual((park["category"], park["astana"], park["image"]), ("kazakhstan", True, "https://tengrinews.kz/userdata/p.jpg"))
        self.assertEqual(park["text"], "Елордада «Жасыл» саябақ")
        self.assertEqual(park["publishedAt"], "2026-11-27T14:19:00Z")
        self.assertEqual(barys["category"], "sport")
        with tempfile.TemporaryDirectory() as d:
            lf._mem.clear()
            r = lf.get_news("kk", Path(d), "sport", fetch=lambda u, t: self.RSS.encode())
            self.assertEqual([i["title"] for i in r["items"]], ["Барыс жеңіске жетті"])
            self.assertEqual(r["counts"]["astana"], 1)
            lf._mem.clear()

            def down(u, t):
                raise OSError("offline")

            r2 = lf.get_news("kk", Path(d), fetch=down)  # желі жоқ → дискідегі көшірме
            self.assertTrue(r2["stale"])
            self.assertEqual(len(r2["items"]), 2)

    def test_events_from_api_and_page(self):
        import live_feeds as lf  # noqa: PLC0415

        api_ev = {"id": 501, "name": "Концерт в Астане", "partner_name": "Дворец Жастар", "partner_city_name": "Астана",
                  "partner_type_name": "Концерты", "event_type_name": "Концерт", "price_from": 7000, "age_restriction": 12,
                  "next_session_date": "2099-12-02T19:00:00Z", "small_poster": "https://cdn.kino.kz/e/p.webp", "latitude": 71.4, "longitude": 51.17}
        other_city = {**api_ev, "id": 502, "partner_city_name": "Алматы"}
        page_ev = {"id": 503, "event_type_id": 40, "name": "«Двое в лифте»", "partner_name": "Театр", "partner_city_name": "Астана",
                   "partner_type_name": "Театры", "next_session_date": "2099-12-05T18:00:00Z", "price_from": 5000}
        page_html = 'x self.__next_f.push([1,"' + json.dumps({"x": [page_ev]}).replace('"', '\\"') + '"])'

        def fake(url, timeout):
            if "events.findEvents" in url:
                data = [api_ev, other_city] if "%22eventTypeId%22%3A3" in url else []
                return json.dumps([{"result": {"data": {"json": data}}}]).encode()
            return (page_html if url.endswith("/theatre") else "<html></html>").encode()

        events = lf.build_events(fake)
        self.assertEqual([e["id"] for e in events], [501, 503])
        c = events[0]
        self.assertEqual((c["kind"], c["venue"], c["priceFrom"], c["lat"], c["lng"]), ("concert", "Дворец Жастар", 7000, 51.17, 71.4))  # ауысқан координат түзетілді
        self.assertTrue(c["poster"].startswith("/api/cinema/poster?url="))
        self.assertEqual((events[1]["kind"], events[1]["url"]), ("theatre", "https://kino.kz/ru/theatre/event/503"))

    def test_radio_filters_broken_and_hls(self):
        import live_feeds as lf  # noqa: PLC0415

        raw = [
            {"stationuuid": "a", "name": "Qazaq radiosy", "url_resolved": "https://radio-streams.kaztrk.kz/q.audio", "codec": "MP3", "lastcheckok": 1, "tags": "folk"},
            {"stationuuid": "b", "name": "KTK TV", "url_resolved": "http://x/ktklive/playlist.m3u8", "codec": "AAC", "lastcheckok": 1},
            {"stationuuid": "c", "name": "Broken", "url_resolved": "https://broken", "codec": "MP3", "lastcheckok": 0},
            {"stationuuid": "d", "name": "Astana Fm", "url_resolved": "https://icecast.vgtrk.cdnvideo.ru/vestifm_aac_64kbps", "codec": "AAC+", "lastcheckok": 1},
        ]
        st = lf.build_radio(lambda u, t: json.dumps(raw).encode())
        self.assertEqual([s["name"] for s in st], ["Qazaq radiosy"])


class HonestDataTests(unittest.TestCase):
    def test_weather_never_invents_numbers(self):
        import live_feeds as lf  # noqa: PLC0415

        with tempfile.TemporaryDirectory() as d:
            lf._mem.clear()

            def down(u, t):
                raise OSError("offline")

            w = lf.get_weather(Path(d), fetch=down)
            self.assertFalse(w["isLive"])
            self.assertIsNone(w["temperature"])  # бұрын −4° ойдан шығарылатын
            ok = {"current": {"temperature_2m": -12.4, "apparent_temperature": -19.0, "wind_speed_10m": 5.2, "weather_code": 73},
                  "daily": {"time": ["2026-11-27", "2026-11-28"], "weather_code": [73, 0], "temperature_2m_max": [-9, -5],
                            "temperature_2m_min": [-17, -14], "precipitation_probability_max": [70, 5], "wind_speed_10m_max": [6, 3]}}
            lf._mem.clear()
            w = lf.get_weather(Path(d), fetch=lambda u, t: json.dumps(ok).encode())
            self.assertEqual((w["temperature"], w["description"], w["days"][1]["description"]), (-12, "Снег", "Ясно"))
            lf._mem.clear()
            stale = lf.get_weather(Path(d), fetch=down)  # желі жоқ → соңғы нақты дерек
            self.assertTrue(stale["stale"])
            self.assertEqual(stale["temperature"], -12)

    def test_local_assistant_language_and_intents(self):
        import qala_assistant as qa  # noqa: PLC0415

        deps = dict(
            weather=lambda: {"temperature": -8, "apparentTemperature": -14, "windSpeed": 4, "description": "Снег", "days": []},
            news=lambda lang: {"items": [{"title": "Жаңалық 1", "source": "Tengrinews"}]},
            events=lambda: {"events": [{"title": "Концерт", "date": "2026-12-03T19:00:00"}]},
            movies=lambda: {"movies": [{"title": "Күлпәш"}, {"title": "Психолог"}]},
            appeals=lambda: {"total": 5, "open": 2, "last_reg": "QJ-2026-000001", "last_status": "in_progress"},
            fetch_json=lambda url: {"rates": {"KZT": 500.0, "EUR": 0.9, "RUB": 90, "CNY": 7.2}},
        )
        r = qa.answer("Ауа райы қандай?", **deps)
        self.assertEqual((r["lang"], r["intent"]), ("kk", "weather"))
        self.assertIn("-8°", r["reply"])
        r = qa.answer("Какой курс доллара?", **deps)
        self.assertEqual((r["lang"], r["intent"]), ("ru", "rates"))
        self.assertIn("USD 500.00", r["reply"])
        r = qa.answer("My appeals", **deps)
        self.assertEqual((r["lang"], r["intent"]), ("en", "appeals"))
        self.assertIn("2 open", r["reply"])
        self.assertIn("in progress", r["reply"])
        r = qa.answer("Бүгін кино бар ма?", **deps)
        self.assertIn("Күлпәш", r["reply"])
        r = qa.answer("Weather?", **{**deps, "weather": lambda: {"temperature": None}})
        self.assertNotIn("°", r["reply"])  # дерек жоқ — сан жоқ


class WilyTests(unittest.TestCase):
    def _fake(self):
        import qala_wily as w  # noqa: PLC0415
        state = {"code": None, "access": "A0"}

        def http(method, path, body=None, token=None, timeout=12):
            if path == "/v1/auth/request-code":
                if "@" not in str((body or {}).get("email", "")):
                    return 422, {"message": "The email field must be a valid email address."}
                state["code"] = "4242"
                return 200, {"ok": True}
            if path == "/v1/auth/verify-code":
                if not (body or {}).get("device", {}).get("hardware_id"):
                    return 422, {"message": "device.hardware_id required"}
                if (body or {}).get("code") != state["code"]:
                    return 422, {"message": "The code is invalid."}
                state["access"] = "A1"
                return 200, {"access_token": "A1", "refresh_token": "R0", "expires_in": 1}
            if path == "/v1/auth/refresh":
                if (body or {}).get("refresh_token") != "R0":
                    return 422, {"message": "bad"}
                state["access"] = "A2"
                return 200, {"access_token": "A2", "refresh_token": "R0", "expires_in": 60}
            if path == "/v1/catalog":
                if token != state["access"]:
                    return 401, {"error": "unauthenticated"}
                return 200, {"sections": [{"title": "Премьеры", "items": [
                    {"id": "1", "title": "Дюна", "type": "movie", "year": 2024, "genres": [{"title": "фантастика"}], "poster_variants": [{"url": "https://x/p.webp"}]},
                    {"id": "2", "title": "Сериал", "media_type": "series", "season_count": 2}]}]}
            if path.startswith("/v1/catalog/search/grouped"):  # GET query string қоса
                if method != "GET":
                    return 405, {"message": "The POST method is not supported"}
                if token != state["access"]:
                    return 401, {"error": "unauthenticated"}
                return 200, {"movies": [{"id": "9", "title": "Матрица", "type": "movie"}], "series": []}
            return 404, {"message": "nf"}

        return w, http

    def test_wily_login_catalog_and_mapping(self):
        w, http = self._fake()
        with tempfile.TemporaryDirectory() as d:
            w.init(Path(d))
            orig, w._http = w._http, http
            w._cache.clear()
            try:
                self.assertFalse(w.configured())
                self.assertEqual(w.request_code("bad")[0], 400)
                self.assertEqual(w.request_code("u@mail.kz")[1]["ok"], True)
                self.assertEqual(w.verify_code("u@mail.kz", "0000")[0], 422)
                st, res = w.verify_code("u@mail.kz", "4242")
                self.assertEqual((st, res["ok"]), (200, True))
                self.assertTrue(w.configured())
                self.assertEqual(w.status()["email"], "u@mail.kz")
                c = w.catalog()
                ids = {t["id"]: t for t in c["titles"]}
                self.assertEqual(ids["1"]["poster"], "https://x/p.webp")
                self.assertEqual(ids["1"]["genres"], ["фантастика"])
                self.assertEqual(ids["2"]["kind"], "series")
                self.assertEqual(c["sections"][0]["title"], "Премьеры")
                w.disconnect()
                self.assertFalse(w.configured())
            finally:
                w._http = orig
                w._cache.clear()

    def test_wily_auto_refresh_on_expiry(self):
        import time as _t  # noqa: PLC0415
        w, http = self._fake()
        with tempfile.TemporaryDirectory() as d:
            w.init(Path(d))
            orig, w._http = w._http, http
            w._cache.clear()
            try:
                w.request_code("u@mail.kz")
                w.verify_code("u@mail.kz", "4242")
                _t.sleep(1.2)
                r = w.search("матрица")
                self.assertEqual(r["movies"][0]["title"], "Матрица")
                self.assertEqual(w._load_auth()["access_token"], "A2")
            finally:
                w._http = orig
                w._cache.clear()

if __name__ == "__main__":
    unittest.main()
