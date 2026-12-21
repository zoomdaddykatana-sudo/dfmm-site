package mg.dfmm.community;

// Application Android DFMM : filet de sécurité de la mise à jour sans réinstaller (21/12/2026).
// Retour de Katana : après une mise à jour, l'application a montré la page « 404 » de GitHub. Le dossier de mise à jour
// utilisé (maj-a ou maj-b) n'avait plus sa page de départ : le serveur local de Capacitor laissait alors partir la demande
// vers le vrai site GitHub, qui n'a rien à la racine.
// 1. Au démarrage (avant Capacitor) : dossier retenu incomplet = oublié, l'application reprend la copie de l'APK.
// 2. Pendant l'usage : page principale introuvable dans le dossier = retour à la copie de l'APK et rechargement.

import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebViewClient;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.nio.charset.StandardCharsets;

public final class Secours {
    private static final String PREFS = "CapWebViewSettings";   // com.getcapacitor.plugin.WebView.WEBVIEW_PREFS_NAME
    private static final String CHEMIN = "serverBasePath";      // com.getcapacitor.plugin.WebView.CAP_SERVER_PATH
    private static final String COPIE_APK = "public";           // Bridge.DEFAULT_WEB_ASSET_DIR

    private Secours() {}

    static boolean dossierComplet(String d) {
        return new File(d, "index.html").isFile()
            && new File(d, "dfmm-site/index.html").isFile()
            && new File(d, "dfmm-site/version-appli.json").isFile();
    }

    /** À appeler avant super.onCreate : oublie un dossier de mise à jour incomplet. */
    public static void verifierAuDemarrage(Context c) {
        SharedPreferences p = c.getSharedPreferences(PREFS, Activity.MODE_PRIVATE);
        String d = p.getString(CHEMIN, null);
        if (d != null && !d.isEmpty() && !dossierComplet(d)) p.edit().putString(CHEMIN, "").apply();
    }

    /** À appeler après super.onCreate : surveille les pages principales. */
    public static void installer(final Bridge bridge) {
        if (bridge == null) return;
        bridge.setWebViewClient(new BridgeWebViewClient(bridge) {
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

    private static boolean manque(Bridge bridge, Uri u) {
        String base = bridge.getServerBasePath();
        if (base == null || base.isEmpty() || COPIE_APK.equals(base) || !base.startsWith("/")) return false;   // copie de l'APK
        if (u == null || !bridge.getHost().equalsIgnoreCase(u.getHost())) return false;
        String chemin = u.getPath() == null ? "/" : u.getPath();
        if (chemin.isEmpty() || chemin.endsWith("/")) chemin = chemin + "index.html";
        if (chemin.contains("..")) return false;
        return !dossierComplet(base) || !new File(base + chemin).isFile();
    }

    private static void revenirALaCopie(final Bridge bridge) {
        Context c = bridge.getContext();
        c.getSharedPreferences(PREFS, Activity.MODE_PRIVATE).edit().putString(CHEMIN, "").apply();
        bridge.setServerAssetPath(COPIE_APK);   // recharge l'application sur la copie de l'APK
    }
}
