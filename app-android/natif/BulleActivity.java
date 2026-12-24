package mg.dfmm.community;

// Application Android DFMM, session 8 bis (20/12/2026) : contenu d'une bulle de discussion.
// Une seconde fenêtre Capacitor (même site, même connexion, mêmes copies sur le téléphone) qui ouvre la discussion
// en mode « bulle » (adresse ?bulle=1 : sans en-tête ni menu, js/app.js). Déclarée dans le manifeste par preparer.sh
// (allowEmbedded, resizeableActivity, documentLaunchMode « always »), comme Android l'exige pour une bulle.

import android.os.Bundle;
import com.capacitorjs.plugins.pushnotifications.PushNotificationsPlugin;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;

public class BulleActivity extends BridgeActivity {

    static final String PAGE = "page";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Le module des notifications reste attaché à la fenêtre principale si elle est ouverte.
        Bridge principal = PushNotificationsPlugin.staticBridge;
        registerPlugin(BullePlugin.class);   // 22/12/2026 : pastille rouge retirée quand la discussion est lue dans la bulle
        registerPlugin(AppliPlugin.class);
        Secours.verifierAuDemarrage(this);
        super.onCreate(savedInstanceState);
        Secours.installer(getBridge());
        Retour.installer(this);
        if (principal != null) PushNotificationsPlugin.staticBridge = principal;
        String page = getIntent().getStringExtra(PAGE);
        if (page == null || !page.matches("[a-z0-9-]+")) page = "discussions";
        final Bridge b = getBridge();
        if (b == null || b.getWebView() == null) return;
        final String adresse = b.getLocalUrl() + "/dfmm-site/index.html?bulle=1#" + page;
        // Après le chargement prévu par Capacitor (lui aussi mis en file d'attente quand une mise à jour est installée).
        b.getWebView().post(() -> b.getWebView().loadUrl(adresse));
    }

    @Override
    public void onDestroy() {
        if (getBridge() != null && PushNotificationsPlugin.staticBridge == getBridge()) PushNotificationsPlugin.staticBridge = null;
        super.onDestroy();
    }

    @Override
    public void onResume() { super.onResume(); Ecran.visible(this); }

    @Override
    public void onPause() { Ecran.cachee(this); super.onPause(); }
}
