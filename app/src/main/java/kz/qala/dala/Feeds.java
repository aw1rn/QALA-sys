package kz.qala.dala;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;

/**
 * Погода и матч берутся прямо из источников, которыми пользуются QALA (Open-Meteo) и Qala Sport (ESPN):
 * так данные приходят сразу и не будят серверы.
 */
final class Feeds {
    private static final String WEATHER = "https://api.open-meteo.com/v1/forecast"
            + "?latitude=51.1282&longitude=71.4307&current=temperature_2m,weather_code&timezone=Asia%2FAlmaty";
    private static final String BOARD = "https://site.api.espn.com/apis/site/v2/sports/";
    private static final String[] LEAGUES = {
            "soccer/eng.1", "soccer/uefa.champions", "soccer/esp.1", "soccer/ita.1", "soccer/ger.1", "soccer/fra.1",
            "basketball/nba", "hockey/nhl"};

    static JSONObject weather() throws Exception {
        JSONObject cur = new JSONObject(get(WEATHER)).getJSONObject("current");
        return new JSONObject().put("t", Math.round(cur.getDouble("temperature_2m")))
                .put("code", cur.optInt("weather_code", -1)).put("at", System.currentTimeMillis());
    }

    /** Сначала матч, который идёт сейчас, потом ближайший, потом последний сыгранный. */
    static JSONObject match() throws Exception {
        long now = System.currentTimeMillis();
        JSONObject next = null, last = null;
        int answered = 0;
        for (String league : LEAGUES) {
            JSONArray events;
            try {
                events = new JSONObject(get(BOARD + league + "/scoreboard")).optJSONArray("events");
                answered++;
            } catch (Exception e) {
                continue;
            }
            for (int i = 0; events != null && i < events.length(); i++) {
                JSONObject m = read(events.getJSONObject(i), league);
                if (m == null) continue;
                String st = m.getString("state");
                long at = m.getLong("start");
                if ("in".equals(st)) return m;
                if ("pre".equals(st)) {
                    if (at > now && at < now + 3 * 86400000L && (next == null || at < next.getLong("start"))) next = m;
                } else if (at > now - 2 * 86400000L && (last == null || at > last.getLong("start"))) {
                    last = m;
                }
            }
        }
        if (answered == 0) throw new Exception("scoreboard");
        if (next != null) return next;
        return last != null ? last : new JSONObject().put("state", "none").put("at", now);
    }

    private static JSONObject read(JSONObject ev, String league) throws Exception {
        JSONArray cs = ev.optJSONArray("competitions");
        if (cs == null || cs.length() == 0) return null;
        JSONObject c = cs.getJSONObject(0);
        JSONArray two = c.optJSONArray("competitors");
        if (two == null || two.length() < 2) return null;
        JSONObject a = two.getJSONObject(0), b = two.getJSONObject(1);
        if ("home".equals(b.optString("homeAway"))) {
            JSONObject t = a; a = b; b = t;
        }
        JSONObject status = c.optJSONObject("status");
        if (status == null) status = ev.getJSONObject("status");
        JSONObject type = status.getJSONObject("type");
        String name = type.optString("name");
        if (name.contains("POSTPONED") || name.contains("CANCEL") || name.contains("ABANDON")) return null;
        return new JSONObject().put("state", type.optString("state", "pre"))
                .put("home", team(a)).put("away", team(b))
                .put("hs", a.optString("score", "")).put("as", b.optString("score", ""))
                .put("clock", status.optString("displayClock", "")).put("status", name)
                .put("sport", league.substring(0, league.indexOf('/')))
                .put("start", time(ev.optString("date"))).put("at", System.currentTimeMillis());
    }

    private static String team(JSONObject c) {
        JSONObject t = c.optJSONObject("team");
        return t == null ? "?" : t.optString("shortDisplayName", t.optString("displayName", "?"));
    }

    private static long time(String s) throws Exception {
        SimpleDateFormat f = new SimpleDateFormat(s.length() > 17 ? "yyyy-MM-dd'T'HH:mm:ss'Z'" : "yyyy-MM-dd'T'HH:mm'Z'", Locale.US);
        f.setTimeZone(TimeZone.getTimeZone("UTC"));
        Date d = f.parse(s);
        return d == null ? 0 : d.getTime();
    }

    private static String get(String url) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(8000);
        c.setReadTimeout(10000);
        c.setRequestProperty("Accept", "application/json");
        try {
            if (c.getResponseCode() != 200) throw new Exception("HTTP " + c.getResponseCode());
            try (InputStream in = c.getInputStream()) {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buf = new byte[16384];
                int n;
                while ((n = in.read(buf)) > 0) {
                    out.write(buf, 0, n);
                    if (out.size() > 6000000) throw new Exception("too big");
                }
                return out.toString("UTF-8");
            }
        } finally {
            c.disconnect();
        }
    }

    private Feeds() {
    }
}
