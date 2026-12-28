package kz.qala.dala;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Главный экран Dala: страница лежит внутри APK, поэтому открывается сразу и без сети. */
public class HomeActivity extends Activity {
    private static final String PAGE = "file:///android_asset/index.html";
    private WebView web;
    private ExecutorService io;
    private volatile boolean matchBusy, weatherBusy;

    @Override
    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        io = Executors.newFixedThreadPool(2);
        web = new WebView(this);
        web.setBackgroundColor(0xff1a120c);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setTextZoom(100);
        s.setSupportZoom(false);
        web.setVerticalScrollBarEnabled(false);
        web.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
        web.addJavascriptInterface(new Bridge(), "Dala");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true; // эта страница никуда не уходит: сайты открывает SiteActivity
            }
        });
        web.loadUrl(PAGE);
    }

    private final class Bridge {
        @JavascriptInterface
        public String load() {
            return getPreferences(MODE_PRIVATE).getString("state", "{}");
        }

        @JavascriptInterface
        public void save(String json) {
            getPreferences(MODE_PRIVATE).edit().putString("state", json).apply();
        }

        @JavascriptInterface
        public boolean phoneIsDark() {
            return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
                    == Configuration.UI_MODE_NIGHT_YES;
        }

        @JavascriptInterface
        public void open(String key) {
            runOnUiThread(() -> {
                Apps a = Apps.byKey(key);
                if (a != null) Apps.open(HomeActivity.this, a);
            });
        }

        @JavascriptInterface
        public void section(String key, String section) {
            runOnUiThread(() -> {
                Apps a = Apps.byKey(key);
                if (a != null) Apps.openSite(HomeActivity.this, a, section);
            });
        }

        @JavascriptInterface
        public void link(String url, String name) {
            Uri u = Uri.parse(url);
            if (!"https".equalsIgnoreCase(u.getScheme()) || u.getHost() == null) return;
            runOnUiThread(() -> startActivity(new Intent(HomeActivity.this, SiteActivity.class)
                    .putExtra("url", url).putExtra("name", name)));
        }

        @JavascriptInterface
        public void bars(String top, String bottom, boolean lightIcons) {
            runOnUiThread(() -> {
                try {
                    Bars.set(getWindow(), Color.parseColor(top), Color.parseColor(bottom), lightIcons);
                } catch (IllegalArgumentException ignored) {
                }
            });
        }

        @JavascriptInterface
        public void weather() {
            if (weatherBusy) return;
            weatherBusy = true;
            io.execute(() -> {
                JSONObject r = null;
                try {
                    r = Feeds.weather();
                } catch (Exception ignored) {
                }
                weatherBusy = false;
                send("weather", r);
            });
        }

        @JavascriptInterface
        public void match() {
            if (matchBusy) return;
            matchBusy = true;
            io.execute(() -> {
                JSONObject r = null;
                try {
                    r = Feeds.match();
                } catch (Exception ignored) {
                }
                matchBusy = false;
                send("match", r);
            });
        }
    }

    private void send(String kind, JSONObject data) {
        runOnUiThread(() -> {
            if (web != null) web.evaluateJavascript("onFeed(" + JSONObject.quote(kind) + "," + (data == null ? "null" : data) + ")", null);
        });
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        web.evaluateJavascript("onBack()", r -> {
            if (!"true".equals(r)) moveTaskToBack(true);
        });
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        web.evaluateJavascript("window.onShow&&onShow()", null);
    }

    @Override
    protected void onPause() {
        super.onPause();
        web.onPause();
    }

    @Override
    protected void onDestroy() {
        io.shutdownNow();
        WebView w = web;
        web = null;
        w.destroy();
        super.onDestroy();
    }
}
