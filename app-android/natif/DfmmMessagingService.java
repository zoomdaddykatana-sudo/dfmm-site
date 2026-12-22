package mg.dfmm.community;

// Application Android DFMM, session 8 bis (20/12/2026) : bulles de discussion.
// Remplace le service Firebase du module « PushNotifications » de Capacitor (app-android/preparer.sh) :
// - message de discussion (données seules, type « discussion », envoyé par la fonction Supabase « rappels ») :
//   notification de conversation fabriquée ici, avec sa bulle (Android 11 et plus, si le joueur l'autorise) ;
// - tout autre message : traité comme avant par le module de Capacitor.
// Sans bulle possible (Android 8 à 10, Android Go, mode jeu, bulles refusées) : Android affiche la notification normale.
// Texte = celui du site, jamais le contenu des messages.

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import android.util.Log;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.app.Person;
import androidx.core.content.ContextCompat;
import androidx.core.content.LocusIdCompat;
import androidx.core.content.pm.ShortcutInfoCompat;
import androidx.core.content.pm.ShortcutManagerCompat;
import androidx.core.graphics.drawable.IconCompat;
import com.capacitorjs.plugins.pushnotifications.MessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.util.Collections;
import java.util.Map;

public class DfmmMessagingService extends MessagingService {

    static final String CANAL = "dfmm-discussions";

    @Override
    public void onMessageReceived(@NonNull RemoteMessage message) {
        Map<String, String> d = message.getData();
        if (!"discussion".equals(d.get("type"))) {
            super.onMessageReceived(message);
            return;
        }
        try {
            afficher(this, d);
        } catch (Exception e) {
            Log.e("DFMM", "Notification de discussion impossible", e);
        }
    }

    // Titre de la conversation, d'après le sujet de la notification (migration 0057).
    static String titre(String tag) {
        switch (tag) {
            case "disc_general": return "Général DFMM";
            case "disc_league": return "LEAGUE UV";
            default: return "Discussions réservées";
        }
    }

    static String val(Map<String, String> d, String cle, String defaut) {
        String v = d.get(cle);
        return v == null || v.isEmpty() ? defaut : v;
    }

    static void afficher(Context ctx, Map<String, String> d) {
        String tag = val(d, "tag", "discussions");
        if (!tag.matches("[a-z_]+")) tag = "discussions";
        String url = val(d, "url", "./#discussions");
        String page = url.matches("\\./#[a-z0-9-]+") ? url.substring(3) : "discussions";
        String texte = val(d, "texte", "De nouveaux messages vous attendent.");
        notifier(ctx, "disc-" + tag, titre(tag), page, tag, texte, false);
    }

    // Raccourci de conversation d'une discussion ouverte depuis son menu (« Ouvrir en bulle », BullePlugin, 21/12/2026) :
    // « Général DFMM » et « LEAGUE UV » gardent celui de leurs notifications (même bulle) ; un groupe réservé a le sien.
    static String raccourciDe(String cle) {
        if ("general".equals(cle)) return "disc-disc_general";
        if ("league".equals(cle)) return "disc-disc_league";
        return "disc-g-" + cle;
    }

    // Sonnerie des messages (demande de Katana du 22/12/2026) : app-android/son-message.(ogg|mp3|wav), copiée par
    // preparer.sh dans res/raw avec son empreinte (dfmm_son_version). Sans fichier : son normal du téléphone.
    static int ressource(Context ctx, String nom, String type) {
        return ctx.getResources().getIdentifier(nom, type, ctx.getPackageName());
    }

    // Android fige le son d'un canal à sa création : chaque sonnerie a donc son propre canal.
    static String canal(Context ctx) {
        int version = ressource(ctx, "dfmm_son_version", "string");
        return version == 0 || ressource(ctx, "son_message", "raw") == 0 ? CANAL : CANAL + "-" + ctx.getString(version);
    }

    static void creerCanal(Context ctx) {
        // Canal « Discussions » (bulles autorisées), à côté du canal « dfmm » des autres notifications.
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager nm = ctx.getSystemService(NotificationManager.class);
            String id = canal(ctx);
            if (nm != null && nm.getNotificationChannel(id) == null) {
                // Ancienne sonnerie : son canal est remplacé, en gardant l'importance choisie par le joueur (même coupée).
                int importance = NotificationManager.IMPORTANCE_HIGH;
                for (NotificationChannel ancien : nm.getNotificationChannels()) {
                    if (!ancien.getId().equals(CANAL) && !ancien.getId().startsWith(CANAL + "-")) continue;
                    importance = ancien.getImportance();
                    nm.deleteNotificationChannel(ancien.getId());
                }
                NotificationChannel c = new NotificationChannel(id, "Discussions", importance);
                c.setDescription("Nouveaux messages des discussions, en bulle sur Android 11 et plus");
                if (!id.equals(CANAL)) {
                    c.setSound(son(ctx), new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
                }
                if (Build.VERSION.SDK_INT >= 29) c.setAllowBubbles(true);
                nm.createNotificationChannel(c);
            }
        }
    }

    static Uri son(Context ctx) {
        return Uri.parse("android.resource://" + ctx.getPackageName() + "/raw/son_message");
    }

    // Notification de conversation avec sa bulle. « auto » (« Ouvrir en bulle », application à l'écran) : la bulle
    // s'ouvre tout de suite, sans son ni notification dans le volet ; Android l'accepte seulement si les bulles sont
    // permises pour cette conversation (sinon la notification reste, avec son icône de bulle à toucher).
    // Renvoie faux si l'autorisation des notifications manque (Android 13 et plus).
    static boolean notifier(Context ctx, String raccourci, String titre, String page, String tag, String texte, boolean auto) {
        creerCanal(ctx);
        String url = "./#" + page;

        // Icône de la bulle : le maki DFMM (icône adaptative, 256 px pour rester léger).
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inScaled = false;
        o.inSampleSize = 2;
        Bitmap maki = BitmapFactory.decodeResource(ctx.getResources(), R.mipmap.ic_launcher_foreground, o);
        IconCompat icone = maki != null ? IconCompat.createWithAdaptiveBitmap(maki) : IconCompat.createWithResource(ctx, R.mipmap.ic_launcher);
        Person dfmm = new Person.Builder().setName("DFMM Community").setKey("dfmm").setIcon(icone).setImportant(true).build();
        Person moi = new Person.Builder().setName("Vous").setKey("moi").build();

        // Toucher la notification : l'application, sur la page annoncée (même chemin que les autres notifications :
        // le module de Capacitor lit « google.message_id » et transmet « url » au site).
        Intent ouvrir = new Intent(ctx, MainActivity.class).setAction(Intent.ACTION_VIEW)
            .putExtra("google.message_id", raccourci).putExtra("url", url).putExtra("tag", tag)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent piOuvrir = PendingIntent.getActivity(ctx, (raccourci + ":ouvrir").hashCode(), ouvrir,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        // Raccourci de conversation (obligatoire pour les bulles depuis Android 11).
        ShortcutInfoCompat sc = new ShortcutInfoCompat.Builder(ctx, raccourci)
            .setShortLabel(titre).setLongLived(true).setIcon(icone).setPerson(dfmm)
            .setCategories(Collections.singleton("android.shortcut.conversation"))
            .setIntent(new Intent(ouvrir).setFlags(0)).build();
        ShortcutManagerCompat.pushDynamicShortcut(ctx, sc);

        // Bulle : petite fenêtre BulleActivity, qui ouvre la discussion du site en mode « bulle ».
        Intent bulle = new Intent(ctx, BulleActivity.class).setAction(Intent.ACTION_VIEW)
            .setData(Uri.parse("dfmm-bulle://" + page)).putExtra(BulleActivity.PAGE, page);
        PendingIntent piBulle = PendingIntent.getActivity(ctx, (raccourci + ":bulle").hashCode(), bulle,
            PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0));
        NotificationCompat.BubbleMetadata meta = new NotificationCompat.BubbleMetadata.Builder(piBulle, icone)
            .setDesiredHeight(640).setAutoExpandBubble(auto).setSuppressNotification(auto).build();

        NotificationCompat.MessagingStyle style = new NotificationCompat.MessagingStyle(moi)
            .setConversationTitle(titre).setGroupConversation(false)
            .addMessage(texte, System.currentTimeMillis(), dfmm);
        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, canal(ctx))
            .setSmallIcon(R.drawable.ic_stat_dfmm).setColor(0xFFE53935)
            .setContentTitle(titre).setContentText(texte).setStyle(style)
            .setShortcutId(raccourci).setLocusId(new LocusIdCompat(raccourci)).addPerson(dfmm)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE).setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true).setContentIntent(piOuvrir).setBubbleMetadata(meta);
        if (auto) b.setSilent(true);

        // Android 13 et plus : rien sans l'autorisation des notifications (demandée par « Recevoir les rappels »).
        if (Build.VERSION.SDK_INT >= 33
            && ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return false;
        NotificationManagerCompat.from(ctx).notify(raccourci, 1, b.build());
        return true;
    }
}
