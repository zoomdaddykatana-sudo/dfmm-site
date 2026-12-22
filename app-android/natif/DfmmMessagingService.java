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
import android.app.Notification;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.AudioAttributes;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.service.notification.StatusBarNotification;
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
import java.util.concurrent.ConcurrentHashMap;

public class DfmmMessagingService extends MessagingService {

    static final String CANAL = "dfmm-discussions";

    @Override
    public void onMessageReceived(@NonNull RemoteMessage message) {
        Map<String, String> d = message.getData();
        if (!"discussion".equals(d.get("type"))) {
            super.onMessageReceived(message);
            return;
        }
        // Discussion déjà à l'écran (application ou bulle ouverte) : relue tout de suite, sans notification ni son.
        String groupe = d.get("groupe");
        if (groupe != null && Ecran.relireSiAffichee("discussions-" + groupe)) return;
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
        int nombre = 1;   // au moins le message annoncé
        try { nombre = Math.max(1, Integer.parseInt(val(d, "nombre", "1"))); } catch (NumberFormatException e) { /* 1 */ }
        notifier(ctx, "disc-" + tag, titre(tag), page, tag, texte, false, nombre, false);
    }

    // Discussion lue (js/app.js, bulleLue) : la pastille rouge baisse ou disparaît. Sans bulle affichée, la notification
    // d'une discussion entièrement lue est retirée. Ne fait jamais monter le nombre.
    // Bulle ouverte à l'écran : fait à sa fermeture (Ecran.cachee), car renouveler la bulle la fermerait.
    private static final Map<String, Integer> LUES = new ConcurrentHashMap<>();

    static void lue(Context ctx, String tag, int reste) {
        if (Ecran.bulleOuverte()) { LUES.put(tag, reste); return; }
        LUES.remove(tag);
        synchronized (DfmmMessagingService.class) {
            StatusBarNotification sbn = affichee(ctx, "disc-" + tag);
            if (sbn == null) return;
            Bundle x = sbn.getNotification().extras;
            if (reste >= x.getInt("dfmm_nombre", 0)) return;
            String raccourci = "disc-" + tag, page = x.getString("dfmm_page", "discussions");
            if (reste > 0 || enBulle(sbn)) {
                notifier(ctx, raccourci, titre(tag), page, tag, reste > 0 ? x.getString("dfmm_texte", "Discussion") : "Discussion ouverte en bulle.", false, reste, true);
            } else {
                ctx.getSystemService(NotificationManager.class).cancel(raccourci, 1);
                publierRaccourci(ctx, raccourci, titre(tag), page, tag, icone(ctx, 0));
            }
        }
    }

    // Bulle refermée : discussions lues pendant qu'elle était ouverte.
    static void appliquerLues(Context ctx) {
        for (Map.Entry<String, Integer> e : LUES.entrySet()) lue(ctx, e.getKey(), e.getValue());
    }

    private static StatusBarNotification affichee(Context ctx, String raccourci) {
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        if (nm == null) return null;
        for (StatusBarNotification sbn : nm.getActiveNotifications()) {
            if (raccourci.equals(sbn.getTag()) && sbn.getId() == 1) return sbn;
        }
        return null;
    }

    private static boolean enBulle(StatusBarNotification sbn) {
        return Build.VERSION.SDK_INT >= 29 && (sbn.getNotification().flags & Notification.FLAG_BUBBLE) != 0;
    }

    // Maki DFMM (icône adaptative, 256 px au plus pour rester léger), avec la pastille rouge s'il y a des messages non lus.
    // Android découpe l'image selon la forme du téléphone : la pastille tient dans le plus petit cercle garanti visible.
    static IconCompat icone(Context ctx, int nombre) {
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inScaled = false;
        o.inSampleSize = 2;
        Bitmap maki = BitmapFactory.decodeResource(ctx.getResources(), R.mipmap.ic_launcher_foreground, o);
        if (maki == null) return IconCompat.createWithResource(ctx, R.mipmap.ic_launcher);
        if (nombre <= 0) return IconCompat.createWithAdaptiveBitmap(maki);
        Bitmap image = maki.copy(Bitmap.Config.ARGB_8888, true);
        Canvas c = new Canvas(image);
        float u = image.getWidth() / 108f, cx = 71 * u, cy = 37 * u;   // icône adaptative : 108 unités, 72 visibles au centre
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setColor(0xFFFFFFFF);
        c.drawCircle(cx, cy, 11.5f * u, p);
        p.setColor(0xFFE53935);
        c.drawCircle(cx, cy, 10.4f * u, p);
        p.setColor(0xFFFFFFFF);
        p.setTypeface(Typeface.DEFAULT_BOLD);
        p.setTextAlign(Paint.Align.CENTER);
        p.setTextSize((nombre > 9 ? 11.5f : 15) * u);
        c.drawText(nombre > 9 ? "9+" : String.valueOf(nombre), cx, cy - (p.ascent() + p.descent()) / 2, p);
        return IconCompat.createWithAdaptiveBitmap(image);
    }

    // Toucher la notification : l'application, sur la page annoncée (même chemin que les autres notifications :
    // le module de Capacitor lit « google.message_id » et transmet « url » au site).
    private static Intent intentOuvrir(Context ctx, String raccourci, String page, String tag) {
        return new Intent(ctx, MainActivity.class).setAction(Intent.ACTION_VIEW)
            .putExtra("google.message_id", raccourci).putExtra("url", "./#" + page).putExtra("tag", tag)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
    }

    private static Person dfmm(IconCompat icone) {
        return new Person.Builder().setName("DFMM Community").setKey("dfmm").setIcon(icone).setImportant(true).build();
    }

    // Raccourci de conversation (obligatoire pour les bulles depuis Android 11) ; Android prend son image pour la bulle.
    private static void publierRaccourci(Context ctx, String raccourci, String titre, String page, String tag, IconCompat icone) {
        ShortcutInfoCompat sc = new ShortcutInfoCompat.Builder(ctx, raccourci)
            .setShortLabel(titre).setLongLived(true).setIcon(icone).setPerson(dfmm(icone))
            .setCategories(Collections.singleton("android.shortcut.conversation"))
            .setIntent(intentOuvrir(ctx, raccourci, page, tag).setFlags(0)).build();
        ShortcutManagerCompat.pushDynamicShortcut(ctx, sc);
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

    // Android fige le son et le vibreur d'un canal à sa création : chaque sonnerie a donc son propre canal.
    // « -v » : vibreur (demande de Katana du 22/12/2026).
    static String canal(Context ctx) {
        int version = ressource(ctx, "dfmm_son_version", "string");
        return version == 0 || ressource(ctx, "son_message", "raw") == 0 ? CANAL + "-v" : CANAL + "-" + ctx.getString(version) + "-v";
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
                c.enableVibration(true);
                c.setVibrationPattern(new long[] { 0, 250, 150, 250 });
                if (ressource(ctx, "son_message", "raw") != 0) {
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
    // « nombre » : messages non lus (pastille rouge) ; « discret » : simple mise à jour, sans son ni nouvelle alerte.
    static synchronized boolean notifier(Context ctx, String raccourci, String titre, String page, String tag, String texte, boolean auto, int nombre, boolean discret) {
        creerCanal(ctx);
        IconCompat icone = icone(ctx, nombre);
        Person dfmm = dfmm(icone);
        Person moi = new Person.Builder().setName("Vous").setKey("moi").build();
        PendingIntent piOuvrir = PendingIntent.getActivity(ctx, (raccourci + ":ouvrir").hashCode(), intentOuvrir(ctx, raccourci, page, tag),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        publierRaccourci(ctx, raccourci, titre, page, tag, icone);

        // Bulle : petite fenêtre BulleActivity, qui ouvre la discussion du site en mode « bulle ».
        Intent bulle = new Intent(ctx, BulleActivity.class).setAction(Intent.ACTION_VIEW)
            .setData(Uri.parse("dfmm-bulle://" + page)).putExtra(BulleActivity.PAGE, page);
        PendingIntent piBulle = PendingIntent.getActivity(ctx, (raccourci + ":bulle").hashCode(), bulle,
            PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0));
        NotificationCompat.BubbleMetadata meta = new NotificationCompat.BubbleMetadata.Builder(piBulle, icone)
            .setDesiredHeight(640).setAutoExpandBubble(auto).setSuppressNotification(auto || (discret && nombre == 0)).build();

        NotificationCompat.MessagingStyle style = new NotificationCompat.MessagingStyle(moi)
            .setConversationTitle(titre).setGroupConversation(false)
            .addMessage(texte, System.currentTimeMillis(), dfmm);
        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, canal(ctx))
            .setSmallIcon(R.drawable.ic_stat_dfmm).setColor(0xFFE53935)
            .setContentTitle(titre).setContentText(texte).setStyle(style)
            .setShortcutId(raccourci).setLocusId(new LocusIdCompat(raccourci)).addPerson(dfmm)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE).setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true).setContentIntent(piOuvrir).setBubbleMetadata(meta);
        if (nombre > 0) b.setNumber(nombre);
        Bundle x = new Bundle();   // relus par « lue »
        x.putInt("dfmm_nombre", nombre);
        x.putString("dfmm_page", page);
        x.putString("dfmm_texte", texte);
        b.addExtras(x);
        if (auto || discret) b.setSilent(true);

        // Android 13 et plus : rien sans l'autorisation des notifications (demandée par « Recevoir les rappels »).
        if (Build.VERSION.SDK_INT >= 33
            && ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return false;
        // Android ne dessine l'image d'une bulle qu'à sa création (essayé sur Android 13 et 15) : pour changer la pastille,
        // la bulle est retirée puis remise au même endroit. Jamais pendant qu'une bulle est ouverte.
        StatusBarNotification avant = affichee(ctx, raccourci);
        if (!auto && avant != null && enBulle(avant) && !Ecran.bulleOuverte()
            && avant.getNotification().extras.getInt("dfmm_nombre", 0) != nombre) {
            NotificationManagerCompat.from(ctx).cancel(raccourci, 1);
            try { Thread.sleep(300); } catch (InterruptedException e) { /* on continue */ }
        }
        NotificationManagerCompat.from(ctx).notify(raccourci, 1, b.build());
        return true;
    }
}
