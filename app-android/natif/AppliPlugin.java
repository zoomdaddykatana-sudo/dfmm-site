package mg.dfmm.community;

// Application Android DFMM, module « DfmmAppli » (24/12/2026).
// - « etat » : { refusee } = version du site qui n'a pas démarré sur ce téléphone, à ne plus installer.

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "DfmmAppli")
public class AppliPlugin extends Plugin {

    @PluginMethod
    public void etat(PluginCall call) {
        JSObject r = new JSObject();
        r.put("refusee", Secours.refusee(getContext()));
        call.resolve(r);
    }
}
