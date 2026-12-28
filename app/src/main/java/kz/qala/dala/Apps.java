package kz.qala.dala;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;

/** Приложения семьи QALA: пакет, сайт, цвета заставки. */
final class Apps {
    final String key, name, pkg, url;
    final int from, to;

    private Apps(String key, String name, String pkg, String url, int from, int to) {
        this.key = key; this.name = name; this.pkg = pkg; this.url = url; this.from = from; this.to = to;
    }

    static final Apps[] ALL = {
        new Apps("qala", "QALA", "kz.qala.app", "https://qala-sys.onrender.com/", 0xff475569, 0xff1e293b),
        new Apps("sport", "Qala Sport", "kz.qala.sport", "https://qalasport.onrender.com/", 0xffa84c17, 0xff23614e),
        new Apps("efir", "Qala Efir", null, "https://qala-efir.onrender.com/", 0xff0f756d, 0xff0a2322),
        // Музыка живёт внутри QALA, поэтому открывается сразу раздел «Радио»
        new Apps("music", "Qala Music", null, "https://qala-sys.onrender.com/", 0xff5f3da6, 0xff241629),
        new Apps("qino", "Qala Qino", "kz.qala.qino", "https://qalaqino.onrender.com/", 0xff922c44, 0xff2a1216),
    };

    static Apps byKey(String key) {
        for (Apps a : ALL) if (a.key.equals(key)) return a;
        return null;
    }

    static Apps byHost(String host) {
        if (host != null) for (Apps a : ALL) if (host.equalsIgnoreCase(Uri.parse(a.url).getHost())) return a;
        return null;
    }

    /** Плитка: установленное приложение, иначе сайт внутри лаунчера. */
    static void open(Activity from, Apps a) {
        if (a.pkg != null) {
            Intent i = from.getPackageManager().getLaunchIntentForPackage(a.pkg);
            if (i != null) {
                try {
                    from.startActivity(i);
                    return;
                } catch (Exception ignored) {
                }
            }
        }
        openSite(from, a, "music".equals(a.key) ? "music" : "");
    }

    /** Раздел из поиска: всегда внутри лаунчера, чтобы попасть сразу в нужное место. */
    static void openSite(Activity from, Apps a, String section) {
        from.startActivity(new Intent(from, SiteActivity.class)
                .putExtra("key", a.key).putExtra("section", section));
    }
}
