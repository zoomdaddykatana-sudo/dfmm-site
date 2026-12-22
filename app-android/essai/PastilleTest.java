package mg.dfmm.community;

import android.app.*;
import android.content.*;
import android.os.*;
import android.service.notification.StatusBarNotification;
import android.util.Log;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import com.getcapacitor.BridgeActivity;
import java.io.*;
import java.util.*;
import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public class PastilleTest {
    Context ctx = InstrumentationRegistry.getInstrumentation().getTargetContext();

    void sh(String c) throws Exception {
        try (InputStream i = new ParcelFileDescriptor.AutoCloseInputStream(InstrumentationRegistry.getInstrumentation().getUiAutomation().executeShellCommand(c))) {
            byte[] b = new byte[4096]; while (i.read(b) > 0) { }
        }
    }
    void etat(String nom) throws Exception {
        Thread.sleep(4000);
        String s = "aucune";
        for (StatusBarNotification n : ctx.getSystemService(NotificationManager.class).getActiveNotifications())
            s = n.getTag() + " nombre=" + n.getNotification().extras.getInt("dfmm_nombre", -1) + " bulle=" + ((n.getNotification().flags & Notification.FLAG_BUBBLE) != 0) + " groupe=" + n.getNotification().getGroup();
        Log.i("PASTILLE", nom + " : " + s);
        sh("screencap -p /data/local/tmp/p-" + nom + ".png");
    }
    void message(String nombre) {
        Map<String, String> d = new HashMap<>();
        d.put("type", "discussion"); d.put("tag", "disc_general"); d.put("url", "./#discussions-general"); d.put("texte", "Nouveau message"); d.put("nombre", nombre);
        DfmmMessagingService.afficher(ctx, d);
    }
    // Exécute du JavaScript dans la fenêtre de la bulle.
    void js(String nom, String code) throws Exception {
        java.lang.reflect.Field f = Ecran.class.getDeclaredField("VISIBLES"); f.setAccessible(true);
        final Set<BridgeActivity> v = (Set<BridgeActivity>) f.get(null);
        InstrumentationRegistry.getInstrumentation().runOnMainSync(() -> {
            Log.i("PASTILLE", nom + " : fenêtres visibles " + v.size());
            for (BridgeActivity a : v) a.getBridge().getWebView().evaluateJavascript(code, r -> Log.i("PASTILLE", nom + " " + a.getClass().getSimpleName() + " : " + r));
        });
        Thread.sleep(1500);
    }
    static final String INFO = "JSON.stringify([location.href, document.visibilityState, window.vus||0, (window.Capacitor&&Capacitor.PluginHeaders||[]).map(h=>h.name+':'+(h.methods||[]).map(m=>m.name).join('/')).filter(x=>/Bulle/.test(x))])";
    static final String LUE = "Capacitor.nativePromise('DfmmBulle','lue',{tag:'disc_general',reste:0}).then(()=>console.log('lue ok'),e=>console.log('lue erreur '+JSON.stringify(e)));1";

    @Test public void pastille() throws Exception {
        String[] xy = InstrumentationRegistry.getArguments().getString("xy", "60,500").split(",");
        String tap = "input tap " + xy[0] + " " + xy[1];
        sh("input keyevent HOME");
        message("2"); etat("1-deux");
        message("3"); etat("2-trois");
        DfmmMessagingService.lue(ctx, "disc_general", 1); etat("3-reste-un");
        // Premier toucher : Android 15 montre d'abord son explication ; le deuxième ouvre la bulle.
        sh(tap); Thread.sleep(9000);
        if (!Ecran.bulleOuverte()) { sh("input tap 900 2000"); Thread.sleep(1500); sh(tap); Thread.sleep(6000); }
        etat("4-ouverte"); js("info", INFO); js("lue", LUE); etat("5-lue-ouverte");
        sh("input keyevent BACK"); Thread.sleep(500); if (Ecran.bulleOuverte()) sh("input keyevent BACK");
        etat("6-refermee");
        message("1"); etat("7-nouveau");
        sh("input swipe " + xy[0] + " " + xy[1] + " 950 1300 800"); etat("8-deplacee");
        message("2"); etat("9-deux-meme-place");
        DfmmMessagingService.lue(ctx, "disc_general", 0); etat("a-lue-ailleurs");
    }
}
