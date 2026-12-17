package io.github.spacer3154.westgo;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.drawable.BitmapDrawable;
import android.graphics.drawable.Drawable;
import android.media.MediaMetadata;
import android.media.browse.MediaBrowser;
import android.media.session.MediaController;
import android.media.session.MediaSessionManager;
import android.media.session.PlaybackState;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;
import android.util.Base64;
import android.util.Log;
import android.view.KeyEvent;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.lang.ref.WeakReference;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Lecteur de musique (docs/js/music.js) : pilote l'app musicale installée choisie par l'utilisateur
 * (Spotify, Poweramp, Harmonoid, Napster, Deezer, Nyx, Radio Garden…) par sa MediaSession Android, comme le font
 * Android Auto, les écouteurs Bluetooth ou l'écran de verrouillage. Aucun SDK ni compte propre à chaque
 * service : il suffit que l'app soit installée. Lire la session en cours demande l'accès aux notifications
 * (MusicListenerService) ; sans lui, on peut seulement lancer la lecture dans l'app choisie.
 *
 * Événement « change » : état du lecteur (voir state()) à chaque changement de titre, de lecture ou d'app.
 */
@CapacitorPlugin(name = "Music")
public class MusicPlugin extends Plugin {

    private static final String TAG = "WestGo";
    private static final String PREFS = "westgo_music";
    private static final String BROWSER_SERVICE = "android.media.browse.MediaBrowserService";

    /** Apps proposées en premier (dans cet ordre) quand elles sont installées. Les autres sont trouvées seules. */
    static final List<String> KNOWN = Arrays.asList(
        "com.spotify.music",              // Spotify
        "deezer.android.app",             // Deezer
        "com.maxmpz.audioplayer",         // Poweramp
        "com.alexmercerind.harmonoid",    // Harmonoid
        "com.rhapsody",                   // Napster
        "com.awedea.nyx",                 // Nyx Music Player
        "com.jonathanpuckey.radiogarden", // Radio Garden (radios du monde entier, en direct)
        "com.google.android.apps.youtube.music",
        "com.apple.android.music",
        "com.amazon.mp3",
        "com.aspiro.tidal",
        "com.qobuz.music",
        "com.soundcloud.android",
        "org.videolan.vlc"
    );

    private static WeakReference<MusicPlugin> instance = new WeakReference<>(null);

    private final Handler main = new Handler(Looper.getMainLooper());
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private MediaSessionManager msm;
    private ComponentName listener;
    private boolean watching = false;
    private MediaController current;
    private final MediaSessionManager.OnActiveSessionsChangedListener sessionsChanged = (list) -> main.post(this::refresh);
    private final MediaController.Callback controllerCb = new MediaController.Callback() {
        @Override public void onMetadataChanged(MediaMetadata metadata) { emit(); }
        @Override public void onPlaybackStateChanged(PlaybackState state) { emit(); }
        @Override public void onSessionDestroyed() { main.post(MusicPlugin.this::refresh); }
    };
    private String artKey = null;
    private String artData = null;
    private String lastSentArtKey = null;

    @Override
    public void load() {
        instance = new WeakReference<>(this);
        msm = (MediaSessionManager) getContext().getSystemService(Context.MEDIA_SESSION_SERVICE);
        listener = new ComponentName(getContext(), MusicListenerService.class);
    }

    /** Appelé par MusicListenerService quand Android le relie (accès aux notifications accordé). */
    static void onAccessChanged() {
        MusicPlugin p = instance.get();
        if (p != null) p.main.post(p::attach);
    }

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private String chosen() {
        return prefs().getString("player", "");
    }

    private boolean hasAccess() {
        return NotificationManagerCompat.getEnabledListenerPackages(getContext()).contains(getContext().getPackageName());
    }

    // ------------------------------------------------------------------ méthodes appelées par le JavaScript

    /** { supported, access, player } */
    @PluginMethod
    public void status(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("supported", true);
        ret.put("access", hasAccess());
        ret.put("player", chosen());
        call.resolve(ret);
    }

    /** Commence à suivre le lecteur (événements « change »). Renvoie l'état. */
    @PluginMethod
    public void watch(PluginCall call) {
        main.post(() -> {
            watching = true;
            attach();
            call.resolve(state(true));
        });
    }

    @PluginMethod
    public void unwatch(PluginCall call) {
        main.post(() -> {
            watching = false;
            detach();
            call.resolve();
        });
    }

    @PluginMethod
    public void getState(PluginCall call) {
        main.post(() -> {
            if (!watching) attach();
            call.resolve(state(true));
        });
    }

    /** setPlayer({ package }) : "" = automatique (l'app qui joue). */
    @PluginMethod
    public void setPlayer(PluginCall call) {
        String pkg = call.getString("package", "");
        prefs().edit().putString("player", pkg == null ? "" : pkg).apply();
        main.post(() -> {
            refresh();
            call.resolve(state(true));
        });
    }

    /** Apps musicales installées : [{ package, name, icon (data URL), active, known }]. */
    @PluginMethod
    public void players(PluginCall call) {
        io.execute(() -> {
            JSObject ret = new JSObject();
            try {
                ret.put("players", listPlayers());
            } catch (Exception e) {
                Log.w(TAG, "Liste des lecteurs", e);
                ret.put("players", new JSArray());
            }
            call.resolve(ret);
        });
    }

    /** control({ action: play | pause | toggle | next | previous | seek, position? (ms) }) */
    @PluginMethod
    public void control(PluginCall call) {
        String action = call.getString("action", "toggle");
        Long position = call.getLong("position");
        main.post(() -> {
            if (!watching) attach();
            MediaController c = current;
            JSObject ret = new JSObject();
            if (c != null) {
                MediaController.TransportControls t = c.getTransportControls();
                PlaybackState ps = c.getPlaybackState();
                boolean playing = ps != null && isPlaying(ps.getState());
                switch (action) {
                    case "play": t.play(); break;
                    case "pause": t.pause(); break;
                    case "next": t.skipToNext(); break;
                    case "previous": t.skipToPrevious(); break;
                    case "seek": if (position != null) t.seekTo(Math.max(0, position)); break;
                    default: if (playing) t.pause(); else t.play();
                }
                ret.put("ok", true);
                call.resolve(ret);
                return;
            }
            // Aucune session active : on réveille l'app choisie (ou la dernière connue) pour lancer la lecture.
            String pkg = chosen();
            if (pkg.isEmpty()) pkg = prefs().getString("last", "");
            if (pkg.isEmpty() || !(action.equals("play") || action.equals("toggle"))) {
                ret.put("ok", false);
                call.resolve(ret);
                return;
            }
            startPlayback(pkg);
            ret.put("ok", true);
            ret.put("started", pkg);
            call.resolve(ret);
        });
    }

    /** Ouvre l'app musicale ({ package } ou celle choisie / en cours). */
    @PluginMethod
    public void openPlayer(PluginCall call) {
        String pkg = call.getString("package");
        if (pkg == null || pkg.isEmpty()) pkg = current != null ? current.getPackageName() : chosen();
        if (pkg == null || pkg.isEmpty()) pkg = prefs().getString("last", "");
        Intent i = pkg.isEmpty() ? null : getContext().getPackageManager().getLaunchIntentForPackage(pkg);
        if (i == null) {
            call.reject("Application introuvable");
            return;
        }
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
        call.resolve();
    }

    /** Ouvre le réglage « Accès aux notifications » (directement sur WestGo à partir d'Android 11). */
    @PluginMethod
    public void openAccessSettings(PluginCall call) {
        Intent i;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            i = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS)
                .putExtra(Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME, listener.flattenToString());
        } else {
            i = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
        }
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            getContext().startActivity(i);
        } catch (Exception e) {
            getContext().startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        }
        call.resolve();
    }

    /**
     * Infos de l'app WestGo dans les paramètres Android : à partir d'Android 13, une APK installée hors
     * Play Store doit d'abord y « Autoriser les paramètres restreints » (menu ⋮) pour activer l'accès.
     */
    @PluginMethod
    public void openAppSettings(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getContext().getPackageName()));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
        call.resolve();
    }

    @Override
    protected void handleOnResume() {
        // l'utilisateur revient peut-être des paramètres, accès accordé
        if (watching) main.post(() -> { attach(); emit(); });
    }

    @Override
    protected void handleOnDestroy() {
        main.post(this::detach);
        io.shutdown();
    }

    // ------------------------------------------------------------------ sessions

    private void attach() {
        if (msm == null || !hasAccess()) {
            setCurrent(null);
            return;
        }
        try {
            msm.removeOnActiveSessionsChangedListener(sessionsChanged);
            msm.addOnActiveSessionsChangedListener(sessionsChanged, listener, main);
        } catch (SecurityException e) {
            Log.w(TAG, "Lecteur : accès aux sessions refusé", e);
        }
        refresh();
    }

    private void detach() {
        try {
            if (msm != null) msm.removeOnActiveSessionsChangedListener(sessionsChanged);
        } catch (Exception ignored) {
        }
        setCurrent(null);
    }

    private void refresh() {
        setCurrent(pick());
        emit();
    }

    /** Session de l'app choisie ; en automatique, celle qui joue (sinon la plus récente). */
    private MediaController pick() {
        if (msm == null || !hasAccess()) return null;
        List<MediaController> list;
        try {
            list = msm.getActiveSessions(listener);
        } catch (SecurityException e) {
            return null;
        }
        String self = getContext().getPackageName();
        String want = chosen();
        MediaController first = null;
        for (MediaController c : list) {
            String p = c.getPackageName();
            if (self.equals(p)) continue;
            if (!want.isEmpty()) {
                if (want.equals(p)) return c;
                continue;
            }
            PlaybackState ps = c.getPlaybackState();
            if (ps != null && isPlaying(ps.getState())) return c;
            if (first == null) first = c;
        }
        return first;
    }

    private void setCurrent(MediaController c) {
        if (current != null && c != null && current.getSessionToken().equals(c.getSessionToken())) return;
        if (current != null) {
            try { current.unregisterCallback(controllerCb); } catch (Exception ignored) { }
        }
        current = c;
        if (c != null) {
            c.registerCallback(controllerCb, main);
            prefs().edit().putString("last", c.getPackageName()).apply();
        }
    }

    private void emit() {
        if (!watching) return;
        main.post(() -> notifyListeners("change", state(false)));
    }

    private static boolean isPlaying(int s) {
        return s == PlaybackState.STATE_PLAYING || s == PlaybackState.STATE_BUFFERING
            || s == PlaybackState.STATE_CONNECTING || s == PlaybackState.STATE_FAST_FORWARDING
            || s == PlaybackState.STATE_REWINDING || s == PlaybackState.STATE_SKIPPING_TO_NEXT
            || s == PlaybackState.STATE_SKIPPING_TO_PREVIOUS;
    }

    /** État du lecteur. La pochette (art, data URL) n'est envoyée que si elle a changé, sauf withArt. */
    private JSObject state(boolean withArt) {
        JSObject o = new JSObject();
        boolean access = hasAccess();
        o.put("access", access);
        o.put("player", chosen());
        MediaController c = current;
        if (c == null) {
            o.put("active", false);
            String pkg = chosen().isEmpty() ? prefs().getString("last", "") : chosen();
            o.put("package", pkg);
            o.put("app", label(pkg));
            return o;
        }
        String pkg = c.getPackageName();
        o.put("active", true);
        o.put("package", pkg);
        o.put("app", label(pkg));
        MediaMetadata md = c.getMetadata();
        String title = "", artist = "", album = "";
        long duration = 0;
        if (md != null) {
            title = text(md, MediaMetadata.METADATA_KEY_TITLE, MediaMetadata.METADATA_KEY_DISPLAY_TITLE);
            artist = text(md, MediaMetadata.METADATA_KEY_ARTIST, MediaMetadata.METADATA_KEY_ALBUM_ARTIST, MediaMetadata.METADATA_KEY_DISPLAY_SUBTITLE);
            album = text(md, MediaMetadata.METADATA_KEY_ALBUM);
            duration = Math.max(0, md.getLong(MediaMetadata.METADATA_KEY_DURATION));
        }
        o.put("title", title);
        o.put("artist", artist);
        o.put("album", album);
        o.put("duration", duration);
        PlaybackState ps = c.getPlaybackState();
        if (ps != null) {
            o.put("playing", isPlaying(ps.getState()));
            o.put("state", ps.getState());
            o.put("position", Math.max(0, ps.getPosition()));
            // heure murale de la dernière position connue, pour faire avancer la barre côté JavaScript
            long at = System.currentTimeMillis() - (SystemClock.elapsedRealtime() - ps.getLastPositionUpdateTime());
            o.put("positionAt", ps.getLastPositionUpdateTime() > 0 ? at : System.currentTimeMillis());
            o.put("speed", ps.getPlaybackSpeed());
            long actions = ps.getActions();
            o.put("canNext", (actions & PlaybackState.ACTION_SKIP_TO_NEXT) != 0);
            o.put("canPrevious", (actions & PlaybackState.ACTION_SKIP_TO_PREVIOUS) != 0);
            o.put("canSeek", (actions & PlaybackState.ACTION_SEEK_TO) != 0);
        } else {
            o.put("playing", false);
        }
        String key = pkg + "|" + title + "|" + artist + "|" + album;
        if (!key.equals(artKey)) {
            artKey = key;
            artData = md == null ? null : art(md);
        }
        o.put("artKey", artData == null ? "" : artKey);
        if (withArt || !key.equals(lastSentArtKey)) {
            o.put("art", artData == null ? "" : artData);
            lastSentArtKey = key;
        }
        return o;
    }

    private static String text(MediaMetadata md, String... keys) {
        for (String k : keys) {
            CharSequence s = md.getText(k);
            if (s != null && s.length() > 0) return s.toString();
        }
        return "";
    }

    /** Pochette réduite (300 px) en JPEG, en data URL. */
    private String art(MediaMetadata md) {
        Bitmap b = md.getBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART);
        if (b == null) b = md.getBitmap(MediaMetadata.METADATA_KEY_ART);
        if (b == null) b = md.getBitmap(MediaMetadata.METADATA_KEY_DISPLAY_ICON);
        if (b == null) {
            for (String k : new String[] { MediaMetadata.METADATA_KEY_ALBUM_ART_URI, MediaMetadata.METADATA_KEY_ART_URI, MediaMetadata.METADATA_KEY_DISPLAY_ICON_URI }) {
                String u = md.getString(k);
                if (u == null || !(u.startsWith("content:") || u.startsWith("android.resource:") || u.startsWith("file:"))) continue;
                try (InputStream in = getContext().getContentResolver().openInputStream(Uri.parse(u))) {
                    b = BitmapFactory.decodeStream(in);
                } catch (Exception ignored) {
                }
                if (b != null) break;
            }
        }
        if (b == null) return null;
        try {
            int max = 300;
            int w = b.getWidth(), h = b.getHeight();
            if (w <= 0 || h <= 0) return null;
            if (w > max || h > max) {
                float s = Math.min(max / (float) w, max / (float) h);
                b = Bitmap.createScaledBitmap(b, Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s)), true);
            }
            if (b.getConfig() == Bitmap.Config.HARDWARE) b = b.copy(Bitmap.Config.ARGB_8888, false);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            b.compress(Bitmap.CompressFormat.JPEG, 82, out);
            return "data:image/jpeg;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
        } catch (Exception e) {
            Log.w(TAG, "Pochette", e);
            return null;
        }
    }

    private String label(String pkg) {
        if (pkg == null || pkg.isEmpty()) return "";
        try {
            PackageManager pm = getContext().getPackageManager();
            return pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)).toString();
        } catch (Exception e) {
            return pkg;
        }
    }

    // ------------------------------------------------------------------ apps installées

    private JSArray listPlayers() {
        Context ctx = getContext();
        PackageManager pm = ctx.getPackageManager();
        Map<String, Boolean> found = new LinkedHashMap<>();
        for (String k : KNOWN) {
            try {
                pm.getApplicationInfo(k, 0);
                found.put(k, true);
            } catch (PackageManager.NameNotFoundException ignored) {
            }
        }
        List<ResolveInfo> res = new ArrayList<>();
        try { res.addAll(pm.queryIntentServices(new Intent(BROWSER_SERVICE), 0)); } catch (Exception ignored) { }
        try { res.addAll(pm.queryBroadcastReceivers(new Intent(Intent.ACTION_MEDIA_BUTTON), 0)); } catch (Exception ignored) { }
        List<String> others = new ArrayList<>();
        for (ResolveInfo r : res) {
            String p = r.serviceInfo != null ? r.serviceInfo.packageName : r.activityInfo != null ? r.activityInfo.packageName : null;
            if (p != null && !found.containsKey(p) && !others.contains(p)) others.add(p);
        }
        List<String> active = new ArrayList<>();
        if (msm != null && hasAccess()) {
            try {
                for (MediaController c : msm.getActiveSessions(listener)) {
                    active.add(c.getPackageName());
                    if (!found.containsKey(c.getPackageName()) && !others.contains(c.getPackageName())) others.add(c.getPackageName());
                }
            } catch (SecurityException ignored) {
            }
        }
        Collections.sort(others, (a, b) -> label(a).compareToIgnoreCase(label(b)));
        for (String p : others) found.put(p, false);

        JSArray arr = new JSArray();
        String self = ctx.getPackageName();
        for (Map.Entry<String, Boolean> e : found.entrySet()) {
            String p = e.getKey();
            if (p.equals(self)) continue;
            // seulement les apps qu'on peut ouvrir (écarte Bluetooth, services système…)
            if (pm.getLaunchIntentForPackage(p) == null) continue;
            JSObject o = new JSObject();
            o.put("package", p);
            o.put("name", label(p));
            o.put("known", e.getValue());
            o.put("active", active.contains(p));
            o.put("icon", appIcon(pm, p));
            arr.put(o);
        }
        return arr;
    }

    private static String appIcon(PackageManager pm, String pkg) {
        try {
            ApplicationInfo ai = pm.getApplicationInfo(pkg, 0);
            Drawable d = pm.getApplicationIcon(ai);
            int size = 96;
            Bitmap b;
            if (d instanceof BitmapDrawable && ((BitmapDrawable) d).getBitmap() != null) {
                b = Bitmap.createScaledBitmap(((BitmapDrawable) d).getBitmap(), size, size, true);
            } else {
                b = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
                Canvas cv = new Canvas(b);
                d.setBounds(0, 0, size, size);
                d.draw(cv);
            }
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            b.compress(Bitmap.CompressFormat.PNG, 100, out);
            return "data:image/png;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
        } catch (Exception e) {
            return "";
        }
    }

    // ------------------------------------------------------------------ lancer la lecture d'une app au repos

    /**
     * L'app choisie ne joue pas : on se connecte à son service de navigation média (celui qu'utilise
     * Android Auto) et on demande « lecture » ; si l'app refuse la connexion, on lui envoie la touche
     * Lecture d'un casque Bluetooth, que la plupart des lecteurs comprennent (reprise du dernier titre).
     */
    private void startPlayback(String pkg) {
        Context ctx = getContext();
        ComponentName svc = null;
        try {
            List<ResolveInfo> l = ctx.getPackageManager().queryIntentServices(new Intent(BROWSER_SERVICE).setPackage(pkg), 0);
            if (!l.isEmpty()) svc = new ComponentName(pkg, l.get(0).serviceInfo.name);
        } catch (Exception ignored) {
        }
        if (svc == null) {
            mediaButton(pkg);
            return;
        }
        final MediaBrowser[] holder = new MediaBrowser[1];
        final boolean[] done = { false };
        Runnable fallback = () -> {
            if (done[0]) return;
            done[0] = true;
            try { holder[0].disconnect(); } catch (Exception ignored) { }
            mediaButton(pkg);
        };
        holder[0] = new MediaBrowser(ctx, svc, new MediaBrowser.ConnectionCallback() {
            @Override
            public void onConnected() {
                if (done[0]) return;
                done[0] = true;
                try {
                    new MediaController(ctx, holder[0].getSessionToken()).getTransportControls().play();
                } catch (Exception e) {
                    mediaButton(pkg);
                }
                // garder la connexion un moment : certaines apps arrêtent leur service à la déconnexion
                main.postDelayed(() -> { try { holder[0].disconnect(); } catch (Exception ignored) { } }, 15000);
            }
            @Override public void onConnectionFailed() { main.post(fallback); }
            @Override public void onConnectionSuspended() { }
        }, null);
        try {
            holder[0].connect();
            main.postDelayed(fallback, 4000);
        } catch (Exception e) {
            fallback.run();
        }
    }

    private void mediaButton(String pkg) {
        Context ctx = getContext();
        long t = SystemClock.uptimeMillis();
        for (int action : new int[] { KeyEvent.ACTION_DOWN, KeyEvent.ACTION_UP }) {
            Intent i = new Intent(Intent.ACTION_MEDIA_BUTTON).setPackage(pkg)
                .putExtra(Intent.EXTRA_KEY_EVENT, new KeyEvent(t, t, action, KeyEvent.KEYCODE_MEDIA_PLAY, 0));
            try {
                ctx.sendBroadcast(i);
            } catch (Exception e) {
                Log.w(TAG, "Touche lecture", e);
            }
        }
    }
}
