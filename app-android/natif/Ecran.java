package mg.dfmm.community;

// Application Android DFMM, 22/12/2026 (messages instantanés) : fenêtres de l'application à l'écran (principale et bulle ouverte).
// Un message de la discussion affichée ne sonne pas : la page la relit tout de suite (événement « dfmmMessage », js/app.js).

import android.os.Handler;
import android.os.Looper;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;
import java.util.LinkedHashSet;
import java.util.Set;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

final class Ecran {

    private static final Set<BridgeActivity> VISIBLES = new LinkedHashSet<>();   // lu et modifié sur le fil principal seulement

    private Ecran() {}

    static void visible(BridgeActivity a) { VISIBLES.add(a); }

    static void cachee(BridgeActivity a) { VISIBLES.remove(a); }

    // Appelée par le service Firebase (hors du fil principal). Au moindre doute, faux : la notification est montrée.
    static boolean relireSiAffichee(String page) {
        AtomicBoolean vue = new AtomicBoolean(false);
        CountDownLatch fini = new CountDownLatch(1);
        AtomicBoolean abandon = new AtomicBoolean(false);
        new Handler(Looper.getMainLooper()).post(() -> {
            try {
                if (abandon.get()) return;
                for (BridgeActivity a : VISIBLES) {
                    Bridge b = a.getBridge();
                    String url = b == null || b.getWebView() == null ? null : b.getWebView().getUrl();
                    if (url == null || !url.endsWith("#" + page)) continue;
                    b.triggerWindowJSEvent("dfmmMessage");
                    vue.set(true);
                }
            } finally { fini.countDown(); }
        });
        try {
            if (!fini.await(2, TimeUnit.SECONDS)) { abandon.set(true); return false; }
        } catch (InterruptedException e) { return false; }
        return vue.get();
    }
}
