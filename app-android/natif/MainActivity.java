package mg.dfmm.community;

// Application Android DFMM : fenêtre principale (remplace celle du modèle de Capacitor, copiée par preparer.sh).
// Session 9 (20/12/2026) : enregistre le module « DfmmTelephone » (TelephonePlugin, lecture du téléphone).

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(TelephonePlugin.class);
        registerPlugin(BullePlugin.class);   // 21/12/2026 : « Ouvrir en bulle » (menu d'une discussion)
        Secours.verifierAuDemarrage(this);   // 21/12/2026 : dossier de mise à jour incomplet = copie de l'APK
        super.onCreate(savedInstanceState);
        Secours.installer(getBridge());
    }

    @Override
    public void onResume() { super.onResume(); Ecran.visible(this); }

    @Override
    public void onPause() { Ecran.cachee(this); super.onPause(); }
}
