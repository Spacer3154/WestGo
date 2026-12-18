package io.github.spacer3154.westgo;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.util.Log;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import java.util.Random;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Changement de région (docs/js/regions.js) : un mot de bienvenue un brin fantaisiste quand le département
 * de la position passe dans une autre région administrative. Le JavaScript transmet la table
 * département → région, l'emprise de Jersey et de Guernesey (sans département) et les textes dans la
 * langue de l'app (un titre et plusieurs messages par région, dont un tiré au sort). La dernière région vue
 * est gardée ici, partagée entre l'app ouverte (plugin Vigilance) et l'arrière-plan (VigilanceWorker).
 */
final class RegionNotifier {

    static final String PREFS = "westgo-region";
    private static final String CHANNEL = "region";
    private static final String TAG = "WestGoRegion";
    private static final int NOTIFICATION_ID = 4300;

    private RegionNotifier() {}

    static SharedPreferences prefs(Context ctx) {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static boolean enabled(Context ctx) {
        SharedPreferences p = prefs(ctx);
        return p.getBoolean("enabled", true) && p.contains("depts");
    }

    private static final Random RANDOM = new Random();

    static void configure(Context ctx, boolean enabled, JSONObject depts, JSONArray islands, JSONObject texts) {
        SharedPreferences.Editor e = prefs(ctx).edit().putBoolean("enabled", enabled);
        if (depts != null) e.putString("depts", depts.toString());
        if (islands != null) e.putString("islands", islands.toString());
        if (texts != null) e.putString("texts", texts.toString());
        e.apply();
    }

    /**
     * Région d'une position (arrière-plan) : celle du département, sinon Jersey / Sercq / Guernesey d'après l'emprise
     * quand le département est inconnu. Vide en mer, à l'étranger ou sans position.
     */
    static String regionFor(Context ctx, String dept, boolean hasLoc, double lat, double lon) {
        SharedPreferences p = prefs(ctx);
        try {
            if (dept != null && !dept.isEmpty()) return new JSONObject(p.getString("depts", "{}")).optString(dept, "");
            if (!hasLoc) return "";
            JSONArray islands = new JSONArray(p.getString("islands", "[]"));
            for (int i = 0; i < islands.length(); i++) {
                JSONObject b = islands.getJSONObject(i);
                if (lat >= b.getDouble("s") && lat <= b.getDouble("n") && lon >= b.getDouble("w") && lon <= b.getDouble("e")) return b.getString("code");
            }
        } catch (Exception e) {
            Log.w(TAG, "Région introuvable", e);
        }
        return "";
    }

    /** Région de la position (vide = inconnue) : notifie si elle a changé depuis la dernière vue. */
    static synchronized void check(Context ctx, String region) {
        if (region == null || region.isEmpty()) return; // en mer, à l'étranger : on garde la dernière région
        SharedPreferences p = prefs(ctx);
        String last = p.getString("last", "");
        if (region.equals(last)) return;
        p.edit().putString("last", region).apply();
        if (last.isEmpty() || !p.getBoolean("enabled", true)) return; // premier passage : on retient seulement
        try {
            JSONObject t = new JSONObject(p.getString("texts", "{}")).optJSONObject(region);
            JSONArray bodies = t == null ? null : t.optJSONArray("bodies");
            if (bodies == null || bodies.length() == 0) return;
            notify(ctx, t.optString("title", ""), bodies.optString(RANDOM.nextInt(bodies.length()), ""));
        } catch (Exception e) {
            Log.w(TAG, "Texte de région illisible", e);
        }
    }

    private static void notify(Context ctx, String title, String text) {
        if (title.isEmpty()) return;
        if (Build.VERSION.SDK_INT >= 33
            && ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
        ensureChannel(ctx);
        Intent open = new Intent(ctx, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(ctx, NOTIFICATION_ID, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_region)
            .setColor(0xFF1565C0)
            .setContentTitle(title)
            .setContentText(text)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setCategory(NotificationCompat.CATEGORY_RECOMMENDATION)
            .setContentIntent(pi)
            .setAutoCancel(true);
        try {
            NotificationManagerCompat.from(ctx).notify(NOTIFICATION_ID, b.build());
        } catch (SecurityException e) {
            Log.w(TAG, "Notification refusée", e);
        }
    }

    private static void ensureChannel(Context ctx) {
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null || nm.getNotificationChannel(CHANNEL) != null) return;
        I18n.init(ctx);
        NotificationChannel ch = new NotificationChannel(CHANNEL, I18n.t("Changement de région"), NotificationManager.IMPORTANCE_DEFAULT);
        ch.setDescription(I18n.t("Un mot de bienvenue quand vous passez d'une région à une autre"));
        nm.createNotificationChannel(ch);
    }
}
