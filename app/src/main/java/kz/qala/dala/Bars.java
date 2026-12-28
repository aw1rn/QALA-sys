package kz.qala.dala;

import android.os.Build;
import android.view.View;
import android.view.Window;
import android.view.WindowInsetsController;

/** Цвет полос сверху и снизу экрана. lightIcons = светлые значки на тёмном фоне. */
final class Bars {
    @SuppressWarnings("deprecation")
    static void set(Window w, int top, int bottom, boolean lightIcons) {
        w.setStatusBarColor(top);
        w.setNavigationBarColor(Build.VERSION.SDK_INT < 26 && !lightIcons ? 0xff000000 : bottom);
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = w.getInsetsController();
            if (c == null) return;
            int f = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                    | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            c.setSystemBarsAppearance(lightIcons ? 0 : f, f);
        } else {
            int f = 0;
            if (!lightIcons) {
                f = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                if (Build.VERSION.SDK_INT >= 26) f |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            }
            w.getDecorView().setSystemUiVisibility(f);
        }
    }

    private Bars() {
    }
}
