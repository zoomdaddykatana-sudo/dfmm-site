package mg.dfmm.community;

// Application Android DFMM : bouton (ou geste) Retour d'Android (24/12/2026, décision de Katana).
// La page décide (window.dfmmRetour, js/app.js) : fermer une fenêtre, revenir à la page précédente, ou quitter après deux
// appuis sur l'accueil. Page muette (pas encore chargée, en panne) : page précédente s'il y en a une, sinon on quitte.
// « Quitter » : la fenêtre principale passe en arrière-plan (tout reste ouvert) ; une bulle se replie (réglage d'Android).

import android.os.Handler;
import android.os.Looper;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

final class Retour {

    private Retour() {}

    static void installer(final BridgeActivity a) {
        final Handler h = new Handler(Looper.getMainLooper());
        a.getOnBackPressedDispatcher().addCallback(a, new OnBackPressedCallback(true) {
            private int appui = 0;

            @Override
            public void handleOnBackPressed() {
                final int n = ++appui;
                final WebView v = a.getBridge() == null ? null : a.getBridge().getWebView();
                if (v == null) { quitter(); return; }
                final Runnable muette = () -> {
                    if (n != appui) return;
                    appui++;
                    if (v.canGoBack()) v.goBack(); else quitter();
                };
                h.postDelayed(muette, 1500);
                v.evaluateJavascript("window.dfmmRetour ? window.dfmmRetour() : null", r -> {
                    if (n != appui) { h.removeCallbacks(muette); return; }   // réponse trop tardive ou nouvel appui
                    h.removeCallbacks(muette);
                    if ("\"quitter\"".equals(r)) quitter();
                    else if (!"\"fait\"".equals(r)) muette.run();
                });
            }

            private void quitter() {
                if (!(a instanceof BulleActivity) && a.moveTaskToBack(true)) return;
                setEnabled(false);   // conduite normale d'Android pour cet appui
                a.getOnBackPressedDispatcher().onBackPressed();
                setEnabled(true);
            }
        });
    }
}
