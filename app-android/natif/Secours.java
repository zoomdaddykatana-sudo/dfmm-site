package mg.dfmm.community;

// Application Android DFMM : filet de sécurité de la mise à jour sans réinstaller (21/12/2026).
// Retour de Katana : après une mise à jour, l'application a montré la page « 404 » de GitHub. Le dossier de mise à jour
// utilisé (maj-a ou maj-b) n'avait plus sa page de départ : le serveur local de Capacitor laissait alors partir la demande
// vers le vrai site GitHub, qui n'a rien à la racine.
// 1. Au démarrage (avant Capacitor) : dossier retenu incomplet = oublié, l'application reprend la copie de l'APK.
// 2. Pendant l'usage : page de départ introuvable dans le dossier = retour à la copie de l'APK et rechargement.
// 3. Mise à jour qui ne démarre pas (24/12/2026) : page chargée depuis 10 s sans que js/app.js ait posé
//    window.dfmmPret = retour à la copie de l'APK ; cette version est notée (module « DfmmAppli ») et n'est plus installée.

import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebViewClient;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.nio.charset.StandardCharsets;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public final class Secours {
    private static final String PREFS = "CapWebViewSettings";   // com.getcapacitor.plugin.WebView.WEBVIEW_PREFS_NAME
    private static final String CHEMIN = "serverBasePath";      // com.getcapacitor.plugin.WebView.CAP_SERVER_PATH
    private static final String COPIE_APK = "public";           // Bridge.DEFAULT_WEB_ASSET_DIR

    private static final String PREFS_DFMM = "DfmmSecours";
    private static final String REFUSEE = "refusee";
    private static final long ATTENTE_MS = 10000;

    private Secours() {}

    static boolean dossierComplet(String d) {
        return new File(d, "index.html").isFile()
            && new File(d, "dfmm-site/index.html").isFile()
            && new File(d, "dfmm-site/js/app.js").isFile()
            && new File(d, "dfmm-site/js/regles.js").isFile()
            && new File(d, "dfmm-site/version-appli.json").isFile();
    }

    /** À appeler avant super.onCreate : oublie un dossier de mise à jour incomplet. */
    public static void verifierAuDemarrage(Context c) {
        SharedPreferences p = c.getSharedPreferences(PREFS, Activity.MODE_PRIVATE);
        String d = p.getString(CHEMIN, null);
        if (d != null && !d.isEmpty() && !dossierComplet(d)) p.edit().putString(CHEMIN, "").apply();
    }

    static String refusee(Context c) {
        return c.getSharedPreferences(PREFS_DFMM, Activity.MODE_PRIVATE).getString(REFUSEE, null);
    }

    // Version écrite au début de version-appli.json (outils/version-appli.mjs).
    private static String version(String d) {
        try (FileInputStream f = new FileInputStream(new File(d, "dfmm-site/version-appli.json"))) {
            byte[] b = new byte[400];
            int n = f.read(b);
            Matcher m = Pattern.compile("\"version\"\\s*:\\s*\"([0-9a-f]{8,64})\"").matcher(n > 0 ? new String(b, 0, n, StandardCharsets.UTF_8) : "");
            return m.find() ? m.group(1) : null;
        } catch (Exception e) { return null; }
    }

    private static boolean dossierDeMiseAJour(String base) {
        return base != null && !COPIE_APK.equals(base) && base.startsWith("/");
    }

    // Page du site (pas mentions-legales.html ni une page d'événement).
    private static boolean pageDuSite(Uri u) {
        String p = u == null ? null : u.getPath();
        return p != null && (p.endsWith("/dfmm-site/") || p.endsWith("/dfmm-site/index.html"));
    }

    /** À appeler après super.onCreate : surveille les pages principales. */
    public static void installer(final Bridge bridge) {
        if (bridge == null) return;
        final Handler attente = new Handler(Looper.getMainLooper());
        bridge.setWebViewClient(new BridgeWebViewClient(bridge) {
            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                final String base = bridge.getServerBasePath();
                attente.removeCallbacksAndMessages(null);
                if (!dossierDeMiseAJour(base) || url == null || !pageDuSite(Uri.parse(url))) return;
                attente.postDelayed(() -> {
                    if (bridge.getActivity().isDestroyed() || !base.equals(bridge.getServerBasePath())) return;
                    // Moteur web trop vieux (js/ancien.js) : la copie de l'APK ne ferait pas mieux.
                    view.evaluateJavascript("window.dfmmPret === true || window.DFMM_ANCIEN === true", r -> {
                        if (!"false".equals(r) || !base.equals(bridge.getServerBasePath())) return;
                        String v = version(base);
                        Log.w("DFMM", "La mise à jour n'a pas démarré : retour à la copie de l'APK.");
                        if (v != null) bridge.getContext().getSharedPreferences(PREFS_DFMM, Activity.MODE_PRIVATE).edit().putString(REFUSEE, v).apply();
                        revenirALaCopie(bridge);
                    });
                }, ATTENTE_MS);
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (request.isForMainFrame() && manque(bridge, request.getUrl())) {
                    revenirALaCopie(bridge);
                    return new WebResourceResponse("text/html", "utf-8",
                        new ByteArrayInputStream("<!DOCTYPE html><html style=\"background:#000\"></html>".getBytes(StandardCharsets.UTF_8)));
                }
                return super.shouldInterceptRequest(view, request);
            }
        });
    }

    // Page de départ seulement (24/12/2026) : une page facultative absente n'efface plus la mise à jour installée.
    private static boolean manque(Bridge bridge, Uri u) {
        String base = bridge.getServerBasePath();
        if (!dossierDeMiseAJour(base) || u == null || !bridge.getHost().equalsIgnoreCase(u.getHost())) return false;
        String chemin = u.getPath() == null ? "/" : u.getPath();
        if (!chemin.isEmpty() && !"/".equals(chemin) && !"/index.html".equals(chemin) && !pageDuSite(u)) return false;
        return !dossierComplet(base);
    }

    private static void revenirALaCopie(final Bridge bridge) {
        SharedPreferences p = bridge.getContext().getSharedPreferences(PREFS, Activity.MODE_PRIVATE);
        // Une bulle restée sur un ancien dossier n'efface pas la mise à jour utilisée par la fenêtre principale.
        String retenu = p.getString(CHEMIN, null);
        if (retenu != null && retenu.equals(bridge.getServerBasePath())) p.edit().putString(CHEMIN, "").commit();
        bridge.setServerAssetPath(COPIE_APK);   // recharge l'application sur la copie de l'APK
    }
}
