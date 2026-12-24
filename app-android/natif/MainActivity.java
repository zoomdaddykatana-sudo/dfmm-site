package mg.dfmm.community;

// Application Android DFMM : fenêtre principale (remplace celle du modèle de Capacitor, copiée par preparer.sh).
// Session 9 (20/12/2026) : enregistre le module « DfmmTelephone » (TelephonePlugin, lecture du téléphone).

import android.content.Intent;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(TelephonePlugin.class);
        registerPlugin(BullePlugin.class);   // 21/12/2026 : « Ouvrir en bulle » (menu d'une discussion)
        registerPlugin(AppliPlugin.class);   // 24/12/2026 : version refusée (Secours)
        oublierNotificationTraitee(savedInstanceState);
        Secours.verifierAuDemarrage(this);   // 21/12/2026 : dossier de mise à jour incomplet = copie de l'APK
        super.onCreate(savedInstanceState);
        Secours.installer(getBridge());
        Retour.installer(this);
    }

    // Application rouverte depuis les applications récentes, ou recréée par Android : la notification touchée la dernière fois
    // est rejouée avec l'ouverture ; elle a déjà servi, on l'oublie (24/12/2026).
    private void oublierNotificationTraitee(Bundle etat) {
        Intent i = getIntent();
        boolean rejouee = etat != null || (i != null && (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0);
        if (rejouee && i != null && i.hasExtra("google.message_id")) setIntent(new Intent(this, MainActivity.class).setAction(Intent.ACTION_MAIN));
    }

    @Override
    public void onResume() { super.onResume(); Ecran.visible(this); }

    @Override
    public void onPause() { Ecran.cachee(this); super.onPause(); }
}
