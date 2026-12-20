package mg.dfmm.community;

// Application Android DFMM, session 9 (20/12/2026) : lecture du téléphone pour l'outil de compatibilité.
// Module « DfmmTelephone », méthode « lire » : valeurs brutes (comme CPU-Z ou CPU-X), affichées par l'écran
// « Mon téléphone » (js/app.js, #telephone). Rien n'est envoyé ni gardé : la lecture reste sur le téléphone.
// Enregistré par MainActivity (registerPlugin). Chaque lecture est protégée : une valeur illisible reste vide.

import android.app.ActivityManager;
import android.content.Context;
import android.content.pm.FeatureInfo;
import android.content.pm.PackageManager;
import android.opengl.EGL14;
import android.opengl.EGLConfig;
import android.opengl.EGLContext;
import android.opengl.EGLDisplay;
import android.opengl.EGLSurface;
import android.opengl.GLES20;
import android.os.Build;
import android.os.Environment;
import android.os.StatFs;
import android.util.DisplayMetrics;
import android.view.Display;
import android.view.WindowManager;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileReader;
import java.io.InputStreamReader;
import java.util.concurrent.TimeUnit;

@CapacitorPlugin(name = "DfmmTelephone")
public class TelephonePlugin extends Plugin {

    // Delta Force Mobile déjà installé ? (demande de Katana du 20/12/2026) : version mondiale (Level Infinite) puis version
    // chinoise. Android 11 et plus ne montre ces paquets que s'ils sont déclarés dans <queries> (app-android/preparer.sh).
    // Aucune liste des autres applications n'est lue. « jeuInstalle » présent = détection faite par cette version de l'APK.
    static final String[] JEUX = { "com.proxima.dfm", "com.tencent.tmgp.dfm" };

    private void lireJeu(Context ctx, JSObject r) {
        boolean trouve = false;
        for (String p : JEUX) {
            try {
                android.content.pm.PackageInfo pi = ctx.getPackageManager().getPackageInfo(p, 0);
                r.put("jeuPaquet", p);
                r.put("jeuVersion", pi.versionName == null ? "" : pi.versionName);
                trouve = true;
                break;
            } catch (PackageManager.NameNotFoundException e) { /* pas installé */ } catch (Exception e) { /* illisible */ }
        }
        r.put("jeuInstalle", trouve);
    }

    @PluginMethod
    public void lire(PluginCall call) {
        JSObject r = new JSObject();
        Context ctx = getContext();
        // Appareil et système
        r.put("fabricant", Build.MANUFACTURER);
        r.put("marque", Build.BRAND);
        r.put("modele", Build.MODEL);
        r.put("appareil", Build.DEVICE);
        r.put("produit", Build.PRODUCT);
        r.put("android", Build.VERSION.RELEASE);
        r.put("sdk", Build.VERSION.SDK_INT);
        // Processeur : nom exact sur Android 12 et plus ; sinon seulement des codes (table de correspondance en session 10).
        if (Build.VERSION.SDK_INT >= 31) {
            r.put("socFabricant", Build.SOC_MANUFACTURER);
            r.put("socModele", Build.SOC_MODEL);
        }
        r.put("hardware", Build.HARDWARE);
        r.put("carte", Build.BOARD);
        r.put("plateforme", propriete("ro.board.platform"));
        r.put("chipname", propriete("ro.chipname"));
        r.put("cpuinfo", ligneCpuinfo());
        JSArray abis = new JSArray();
        for (String a : Build.SUPPORTED_ABIS) abis.put(a);
        r.put("abis", abis);
        int coeurs = Runtime.getRuntime().availableProcessors();
        r.put("coeurs", coeurs);
        JSArray freqs = new JSArray();   // fréquence maximale de chaque cœur, en kHz (0 si illisible)
        for (int i = 0; i < Math.max(coeurs, 1) && i < 16; i++) freqs.put(entierFichier("/sys/devices/system/cpu/cpu" + i + "/cpufreq/cpuinfo_max_freq"));
        r.put("frequences", freqs);
        // Mémoire vive (octets) ; Android Go = « appareil à faible mémoire ».
        try {
            ActivityManager am = (ActivityManager) ctx.getSystemService(Context.ACTIVITY_SERVICE);
            ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo();
            am.getMemoryInfo(mi);
            r.put("ramTotale", mi.totalMem);
            r.put("ramDisponible", mi.availMem);
            r.put("androidGo", am.isLowRamDevice());
            r.put("glesVersion", am.getDeviceConfigurationInfo().getGlEsVersion());
        } catch (Exception e) { /* valeur laissée vide */ }
        // Stockage interne (octets)
        try {
            StatFs s = new StatFs(Environment.getDataDirectory().getPath());
            r.put("stockageTotal", s.getTotalBytes());
            r.put("stockageLibre", s.getAvailableBytes());
        } catch (Exception e) { /* valeur laissée vide */ }
        // Vulkan : version déclarée par le système (0 = absent)
        try {
            int vk = 0;
            for (FeatureInfo f : ctx.getPackageManager().getSystemAvailableFeatures()) {
                if (PackageManager.FEATURE_VULKAN_HARDWARE_VERSION.equals(f.name)) vk = f.version;
            }
            r.put("vulkan", vk == 0 ? "" : (vk >> 22) + "." + ((vk >> 12) & 0x3ff));
        } catch (Exception e) { /* valeur laissée vide */ }
        // Écran : définition réelle, densité, fréquence actuelle et la plus haute proposée
        try {
            WindowManager wm = (WindowManager) ctx.getSystemService(Context.WINDOW_SERVICE);
            Display d = wm.getDefaultDisplay();
            DisplayMetrics dm = new DisplayMetrics();
            d.getRealMetrics(dm);
            r.put("ecranLargeur", Math.min(dm.widthPixels, dm.heightPixels));
            r.put("ecranHauteur", Math.max(dm.widthPixels, dm.heightPixels));
            r.put("ecranDpi", dm.densityDpi);
            r.put("ecranXdpi", dm.xdpi);
            r.put("ecranYdpi", dm.ydpi);
            r.put("ecranHz", Math.round(d.getRefreshRate()));
            float max = d.getRefreshRate();
            for (Display.Mode m : d.getSupportedModes()) max = Math.max(max, m.getRefreshRate());
            r.put("ecranHzMax", Math.round(max));
        } catch (Exception e) { /* valeur laissée vide */ }
        lireJeu(ctx, r);
        lireGpu(r);
        call.resolve(r);
    }

    // Puce graphique : petit contexte OpenGL ES hors écran, le temps de lire son nom.
    private void lireGpu(JSObject r) {
        EGLDisplay dpy = EGL14.EGL_NO_DISPLAY;
        EGLContext c = EGL14.EGL_NO_CONTEXT;
        EGLSurface s = EGL14.EGL_NO_SURFACE;
        try {
            dpy = EGL14.eglGetDisplay(EGL14.EGL_DEFAULT_DISPLAY);
            int[] v = new int[2];
            if (!EGL14.eglInitialize(dpy, v, 0, v, 1)) return;
            EGLConfig[] cfg = new EGLConfig[1];
            int[] n = new int[1];
            int[] attr = { EGL14.EGL_RENDERABLE_TYPE, EGL14.EGL_OPENGL_ES2_BIT, EGL14.EGL_SURFACE_TYPE, EGL14.EGL_PBUFFER_BIT, EGL14.EGL_NONE };
            if (!EGL14.eglChooseConfig(dpy, attr, 0, cfg, 0, 1, n, 0) || n[0] == 0) return;
            c = EGL14.eglCreateContext(dpy, cfg[0], EGL14.EGL_NO_CONTEXT, new int[] { EGL14.EGL_CONTEXT_CLIENT_VERSION, 2, EGL14.EGL_NONE }, 0);
            s = EGL14.eglCreatePbufferSurface(dpy, cfg[0], new int[] { EGL14.EGL_WIDTH, 1, EGL14.EGL_HEIGHT, 1, EGL14.EGL_NONE }, 0);
            if (c == EGL14.EGL_NO_CONTEXT || s == EGL14.EGL_NO_SURFACE || !EGL14.eglMakeCurrent(dpy, s, s, c)) return;
            r.put("gpu", GLES20.glGetString(GLES20.GL_RENDERER));
            r.put("gpuFabricant", GLES20.glGetString(GLES20.GL_VENDOR));
            r.put("gpuVersion", GLES20.glGetString(GLES20.GL_VERSION));
        } catch (Exception e) {
            /* valeur laissée vide */
        } finally {
            try {
                if (dpy != EGL14.EGL_NO_DISPLAY) {
                    EGL14.eglMakeCurrent(dpy, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_CONTEXT);
                    if (s != EGL14.EGL_NO_SURFACE) EGL14.eglDestroySurface(dpy, s);
                    if (c != EGL14.EGL_NO_CONTEXT) EGL14.eglDestroyContext(dpy, c);
                    EGL14.eglTerminate(dpy);
                }
            } catch (Exception e) { /* rien */ }
        }
    }

    // Propriété du système (commande getprop, sans API cachée) ; vide si absente.
    private static String propriete(String nom) {
        Process p = null;
        try {
            p = new ProcessBuilder("getprop", nom).redirectErrorStream(true).start();
            BufferedReader br = new BufferedReader(new InputStreamReader(p.getInputStream()));
            String l = br.readLine();
            p.waitFor(2, TimeUnit.SECONDS);
            return l == null ? "" : l.trim();
        } catch (Exception e) {
            return "";
        } finally {
            if (p != null) p.destroy();
        }
    }

    // Ligne « Hardware » de /proc/cpuinfo (souvent absente sur les téléphones récents).
    private static String ligneCpuinfo() {
        try (BufferedReader br = new BufferedReader(new FileReader("/proc/cpuinfo"))) {
            String l;
            while ((l = br.readLine()) != null) {
                if (l.startsWith("Hardware")) { int i = l.indexOf(':'); return i < 0 ? "" : l.substring(i + 1).trim(); }
            }
        } catch (Exception e) { /* illisible */ }
        return "";
    }

    private static long entierFichier(String chemin) {
        File f = new File(chemin);
        if (!f.canRead()) return 0;
        try (BufferedReader br = new BufferedReader(new FileReader(f))) {
            String l = br.readLine();
            return l == null ? 0 : Long.parseLong(l.trim());
        } catch (Exception e) {
            return 0;
        }
    }
}
