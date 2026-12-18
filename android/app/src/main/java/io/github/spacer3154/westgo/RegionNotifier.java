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
import org.json.JSONObject;

/**
 * Changement de région (docs/js/regions.js) : un mot de bienvenue un brin fantaisiste quand le département
 * de la position passe dans une autre région administrative. Le JavaScript transmet la table
 * département → région et les textes dans la langue de l'app ; la dernière région vue est gardée ici,
 * partagée entre l'app ouverte (plugin Vigilance) et la vérification en arrière-plan (VigilanceWorker).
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

    static void configure(Context ctx, boolean enabled, JSONObject depts, JSONObject texts) {
        SharedPreferences.Editor e = prefs(ctx).edit().putBoolean("enabled", enabled);
        if (depts != null) e.putString("depts", depts.toString());
        if (texts != null) e.putString("texts", texts.toString());
        e.apply();
    }

    /** Département de la position (vide = inconnu) : notifie si la région a changé depuis la dernière vue. */
    static synchronized void check(Context ctx, String dept) {
        if (dept == null || dept.isEmpty()) return;
        SharedPreferences p = prefs(ctx);
        try {
            String region = new JSONObject(p.getString("depts", "{}")).optString(dept, "");
            if (region.isEmpty()) return; // outre-mer ou inconnu : on garde la dernière région
            String last = p.getString("last", "");
            if (region.equals(last)) return;
            p.edit().putString("last", region).apply();
            if (last.isEmpty() || !p.getBoolean("enabled", true)) return; // premier passage : on retient seulement
            JSONObject t = new JSONObject(p.getString("texts", "{}")).optJSONObject(region);
            if (t != null) notify(ctx, t.optString("title", ""), t.optString("body", ""));
        } catch (Exception e) {
            Log.w(TAG, "Région introuvable", e);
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
