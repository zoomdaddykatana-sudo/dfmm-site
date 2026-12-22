package mg.dfmm.community;

// Application Android DFMM, 21/12/2026 (idée de Katana) : « Ouvrir en bulle » dans le menu d'une discussion, comme Messenger.
// Module « DfmmBulle », enregistré par MainActivity :
// - « ouvrir » { cle, titre } : publie la notification de conversation de cette discussion avec une bulle qui s'ouvre tout
//   de suite (l'application est à l'écran), sans son. Réponse { etat } :
//     « ouverte »       : la bulle est affichée ;
//     « icone »         : Android n'a pas encore permis la bulle pour cette conversation ; la notification reste dans le
//                         volet, le joueur touche sa petite icône de bulle (une seule fois par discussion) ;
//     « refusees »      : bulles coupées pour l'application ou pour tout le téléphone (voir « reglages ») ;
//     « notifications » : notifications de l'application coupées ;
//     « ancien »        : Android 10 ou moins, pas de bulle.
// - « lue » { tag, reste } : discussion lue, la pastille rouge de sa bulle passe à « reste » messages non lus (0 = retirée) ;
// - « reglages » : ouvre l'écran d'Android des bulles de l'application.
// Rien n'est envoyé ni gardé ; aucun contenu de message dans la notification.

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.service.notification.StatusBarNotification;
import android.util.Log;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "DfmmBulle")
public class BullePlugin extends Plugin {

    private static void repondre(PluginCall call, String etat) {
        JSObject r = new JSObject();
        r.put("etat", etat);
        call.resolve(r);
    }

    @PluginMethod
    public void ouvrir(PluginCall call) {
        String cle = call.getString("cle", "");
        if (cle == null || !cle.matches("[a-z0-9-]{1,40}")) { call.reject("Discussion inconnue"); return; }
        String titre = call.getString("titre", "");
        if (titre == null || titre.trim().isEmpty()) titre = "Discussion";
        titre = titre.trim();
        if (titre.length() > 60) titre = titre.substring(0, 60);
        if (Build.VERSION.SDK_INT < 30) { repondre(call, "ancien"); return; }
        android.content.Context ctx = getContext();
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        if (nm == null || !NotificationManagerCompat.from(ctx).areNotificationsEnabled()) { repondre(call, "notifications"); return; }
        DfmmMessagingService.creerCanal(ctx);
        NotificationChannel canal = nm.getNotificationChannel(DfmmMessagingService.canal(ctx));
        if (canal != null && canal.getImportance() == NotificationManager.IMPORTANCE_NONE) { repondre(call, "notifications"); return; }
        if (Build.VERSION.SDK_INT >= 31 && (!nm.areBubblesEnabled() || nm.getBubblePreference() == NotificationManager.BUBBLE_PREFERENCE_NONE)) {
            repondre(call, "refusees"); return;
        }
        if (Build.VERSION.SDK_INT == 30 && !nm.areBubblesAllowed() && canal != null && !canal.canBubble()) { repondre(call, "refusees"); return; }

        final String raccourci = DfmmMessagingService.raccourciDe(cle);
        final String page = "discussions-" + cle;
        final String t = titre;
        if (!DfmmMessagingService.notifier(ctx, raccourci, t, page, "discussions", "Discussion ouverte en bulle.", true, 0, false)) {
            repondre(call, "notifications"); return;
        }
        // Android décide en quelques instants : la notification porte alors la marque « bulle » si elle est affichée en bulle.
        new Handler(Looper.getMainLooper()).postDelayed(() -> {
            boolean enBulle = false;
            try {
                for (StatusBarNotification sbn : nm.getActiveNotifications()) {
                    if (raccourci.equals(sbn.getTag()) && sbn.getId() == 1) {
                        enBulle = (sbn.getNotification().flags & Notification.FLAG_BUBBLE) != 0;
                        break;
                    }
                }
            } catch (Exception e) { /* illisible : on garde la notification avec son icône */ }
            if (enBulle) { repondre(call, "ouverte"); return; }
            // Pas encore de bulle pour cette conversation : notification normale, avec l'icône de bulle à toucher.
            DfmmMessagingService.notifier(ctx, raccourci, t, page, "discussions",
                "Touchez l'icône de bulle de cette notification pour ouvrir la discussion en bulle.", false, 0, false);
            repondre(call, "icone");
        }, 900);
    }

    @PluginMethod
    public void lue(PluginCall call) {
        String tag = call.getString("tag", "");
        int reste = Math.max(0, call.getInt("reste", 0));
        if (!"discussions".equals(tag) && !"disc_general".equals(tag) && !"disc_league".equals(tag)) { call.reject("Discussion inconnue"); return; }
        try { DfmmMessagingService.lue(getContext(), tag, reste); } catch (Exception e) { Log.e("DFMM", "Pastille de la bulle", e); }
        call.resolve();
    }

    @PluginMethod
    public void reglages(PluginCall call) {
        android.content.Context ctx = getContext();
        Intent i;
        if (Build.VERSION.SDK_INT >= 30) {
            i = new Intent(Settings.ACTION_APP_NOTIFICATION_BUBBLE_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, ctx.getPackageName());
        } else {
            i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, ctx.getPackageName());
        }
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            ctx.startActivity(i);
        } catch (Exception e) {
            ctx.startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + ctx.getPackageName()))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        }
        call.resolve();
    }
}
