package kz.qala.dala;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.drawable.BitmapDrawable;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.GeolocationPermissions;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.TextView;

import java.io.InputStream;

/** Сайт внутри лаунчера: заставка в цветах приложения, пока бесплатный сервер просыпается. */
public class SiteActivity extends Activity {
    private static final int REQ_LOCATION = 41;
    private static final int REQ_FILE = 42;

    private WebView web;
    private Chrome chrome;
    private View splash;
    private TextView status;
    private Button retry;
    private View progress;
    private FrameLayout root;
    private View customView;
    private WebChromeClient.CustomViewCallback customCallback;
    private ValueCallback<Uri[]> fileCallback;
    private GeolocationPermissions.Callback geoCallback;
    private String geoOrigin;
    private boolean loaded;
    private boolean failed;
    private String startHost;
    private String startUrl;
    private String section = "";
    private String key = "";
    private int from = 0xff0f5e58, to = 0xff0a2322;
    private boolean revealing;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable showWaking = () -> {
        if (!loaded && !failed) status.setVisibility(View.VISIBLE);
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_site);
        root = findViewById(R.id.root);
        web = findViewById(R.id.web);
        splash = findViewById(R.id.splash);
        status = findViewById(R.id.status);
        retry = findViewById(R.id.retry);
        progress = findViewById(R.id.progress);
        TextView title = findViewById(R.id.name);
        Apps app = Apps.byKey(String.valueOf(getIntent().getStringExtra("key")));
        if (app != null) {
            key = app.key;
            startUrl = app.url;
            from = app.from;
            to = app.to;
            String s0 = getIntent().getStringExtra("section");
            section = s0 == null ? "" : s0;
            title.setText(app.name);
            try (InputStream in = getAssets().open(app.key + ".png")) {
                ImageView logo = findViewById(R.id.logo);
                logo.setImageDrawable(new BitmapDrawable(getResources(), BitmapFactory.decodeStream(in)));
                float d = getResources().getDisplayMetrics().density;
                logo.setClipToOutline(true);
                logo.setOutlineProvider(new android.view.ViewOutlineProvider() {
                    @Override
                    public void getOutline(View v, android.graphics.Outline o) {
                        o.setRoundRect(0, 0, v.getWidth(), v.getHeight(), 38 * d);
                    }
                });
            } catch (java.io.IOException ignored) {
            }
        } else {
            startUrl = getIntent().getStringExtra("url");
            title.setText(getIntent().getStringExtra("name"));
            findViewById(R.id.logo).setVisibility(View.GONE);
        }
        if (startUrl == null || !startUrl.startsWith("https://")) {
            finish();
            return;
        }
        if (key.equals("efir") && !section.isEmpty()) startUrl += "#" + section;
        startHost = Uri.parse(startUrl).getHost();
        splash.setBackground(new GradientDrawable(GradientDrawable.Orientation.TL_BR, new int[]{from, to}));
        web.setBackgroundColor(to);
        Bars.set(getWindow(), from, to, true);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setGeolocationEnabled(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setSupportZoom(false);
        s.setAllowFileAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        s.setUserAgentString(s.getUserAgentString() + " QalaAndroid/1.0 Dala/1.0");
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true);

        web.setWebViewClient(new Client());
        chrome = new Chrome();
        web.setWebChromeClient(chrome);
        retry.setOnClickListener(v -> load());

        if (savedInstanceState != null) {
            web.restoreState(savedInstanceState);
        }
        if (web.getUrl() == null) load();
    }

    private void load() {
        loaded = false;
        failed = false;
        splash.setVisibility(View.VISIBLE);
        progress.setVisibility(View.VISIBLE);
        retry.setVisibility(View.GONE);
        status.setText(R.string.waking);
        status.setVisibility(View.INVISIBLE);
        revealing = false;
        handler.removeCallbacks(showWaking);
        handler.postDelayed(showWaking, 3500);
        String current = web.getUrl();
        if (current != null && current.startsWith("http")) web.reload();
        else web.loadUrl(startUrl);
    }

    private boolean isInApp(Uri uri) {
        String host = uri.getHost();
        if (host == null) return true;
        return host.equalsIgnoreCase(startHost)
                || (!key.isEmpty() && host.equalsIgnoreCase("oauth.telegram.org"));
    }

    private void openOutside(Uri uri) {
        Apps own = Apps.byHost(uri.getHost());
        if (own != null) { // ссылка из QALA на Sport или Qino
            Apps.open(this, own);
            return;
        }
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (ActivityNotFoundException ignored) {
        }
    }

    /** Render сначала отдаёт свою страницу ожидания: её не показываем, держим заставку. */
    private void showPage() {
        if (loaded || revealing) return;
        web.evaluateJavascript("document.title", t -> {
            if (loaded || failed || revealing || web == null) return;
            if (t != null && t.contains("Application loading")) return;
            revealing = true;
            String js = Sections.js(key, section);
            if (js == null) {
                reveal();
            } else {
                web.evaluateJavascript(js, null);
                waitSection(0);
            }
        });
    }

    private void waitSection(int tries) {
        if (web == null || !revealing) return;
        web.evaluateJavascript("window.__dala===1", r -> {
            if ("true".equals(r) || tries > 50) {
                handler.postDelayed(this::reveal, 350);
            } else {
                handler.postDelayed(() -> waitSection(tries + 1), 250);
            }
        });
    }

    private void reveal() {
        if (loaded || web == null) return;
        loaded = true;
        section = "";
        handler.removeCallbacks(showWaking);
        splash.animate().alpha(0f).setDuration(220).withEndAction(() -> {
            splash.setVisibility(View.GONE);
            splash.setAlpha(1f);
        }).start();
    }

    private class Client extends WebViewClient {
        @Override
        public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail detail) {
            android.util.Log.w("Dala", "site render gone");
            finish(); // возвращаемся на главный экран, а не закрываем весь лаунчер
            return true;
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase();
            if (scheme.equals("http") || scheme.equals("https")) {
                if (isInApp(uri)) return false;
                openOutside(uri);
                return true;
            }
            if (scheme.equals("intent")) {
                try {
                    Intent i = Intent.parseUri(uri.toString(), Intent.URI_INTENT_SCHEME);
                    i.addCategory(Intent.CATEGORY_BROWSABLE);
                    i.setComponent(null);
                    i.setSelector(null);
                    startActivity(i);
                } catch (Exception ignored) {
                }
                return true;
            }
            // tel:, mailto:, tg:, geo: и прочие — в системные приложения
            openOutside(uri);
            return true;
        }

        @Override
        public void onPageStarted(WebView view, String url, Bitmap favicon) {
            failed = false;
        }

        @Override
        public void onPageCommitVisible(WebView view, String url) {
            if (!failed) showPage();
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            if (!failed) showPage();
            CookieManager.getInstance().flush();
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (!request.isForMainFrame()) return;
            failed = true;
            loaded = false;
            revealing = false;
            handler.removeCallbacks(showWaking);
            splash.setVisibility(View.VISIBLE);
            progress.setVisibility(View.GONE);
            status.setText(R.string.offline);
            status.setVisibility(View.VISIBLE);
            retry.setVisibility(View.VISIBLE);
        }
    }

    private class Chrome extends WebChromeClient {
        @Override
        public void onShowCustomView(View view, CustomViewCallback callback) {
            if (customView != null) {
                callback.onCustomViewHidden();
                return;
            }
            customView = view;
            customCallback = callback;
            root.addView(view, new FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            web.setVisibility(View.GONE);
            setFullscreen(true);
        }

        @Override
        public void onHideCustomView() {
            if (customView == null) return;
            root.removeView(customView);
            customView = null;
            web.setVisibility(View.VISIBLE);
            setFullscreen(false);
            if (customCallback != null) customCallback.onCustomViewHidden();
            customCallback = null;
        }

        @Override
        public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
            if (!key.equals("qala")) {
                callback.invoke(origin, false, false);
                return;
            }
            if (hasLocation()) {
                callback.invoke(origin, true, false);
                return;
            }
            geoOrigin = origin;
            geoCallback = callback;
            requestPermissions(new String[]{
                    Manifest.permission.ACCESS_FINE_LOCATION,
                    Manifest.permission.ACCESS_COARSE_LOCATION}, REQ_LOCATION);
        }

        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (fileCallback != null) fileCallback.onReceiveValue(null);
            fileCallback = callback;
            try {
                startActivityForResult(params.createIntent(), REQ_FILE);
            } catch (ActivityNotFoundException e) {
                fileCallback = null;
                return false;
            }
            return true;
        }
    }

    private boolean hasLocation() {
        return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    @SuppressWarnings("deprecation")
    private void setFullscreen(boolean on) {
        View d = getWindow().getDecorView();
        if (on) {
            d.setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
        } else {
            d.setSystemUiVisibility(0);
            Bars.set(getWindow(), from, to, true);
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_LOCATION && geoCallback != null) {
            geoCallback.invoke(geoOrigin, hasLocation(), false);
            geoCallback = null;
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_FILE && fileCallback != null) {
            fileCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data));
            fileCallback = null;
        }
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (customView != null) {
            chrome.onHideCustomView();
            return;
        }
        if (web.canGoBack()) {
            web.goBack();
            return;
        }
        super.onBackPressed();
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (loaded) web.saveState(outState);
    }

    @Override
    protected void onPause() {
        super.onPause();
        CookieManager.getInstance().flush();
        if (!key.equals("music")) web.onPause(); // радио играет и при свёрнутом приложении
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        WebView w = web;
        web = null;
        if (w != null) w.destroy();
        super.onDestroy();
    }
}
