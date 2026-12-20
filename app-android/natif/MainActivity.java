package mg.dfmm.community;

// Application Android DFMM : fenêtre principale (remplace celle du modèle de Capacitor, copiée par preparer.sh).
// Session 9 (20/12/2026) : enregistre le module « DfmmTelephone » (TelephonePlugin, lecture du téléphone).

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(TelephonePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
