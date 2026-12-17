package io.github.spacer3154.westgo;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Iterator;
import java.util.Locale;
import java.util.Map;

/**
 * Traductions côté natif (notifications, Android Auto, voix), avec les mêmes dictionnaires que l'app web :
 * assets public/i18n/&lt;langue&gt;.json, le texte français servant de clé. Repli sur le français si une
 * chaîne manque. La langue est choisie dans l'app (JS) et transmise par BackgroundGuidance.setLanguage.
 */
public final class I18n {
    private static final String PREFS = "westgo-i18n";
    private static final String KEY = "lang";
    private static String lang = null;
    private static Map<String, String> dict = new HashMap<>();

    private I18n() {}

    /** Charge la langue enregistrée (idempotent ; à appeler avant tout t() depuis un composant Android). */
    public static synchronized void init(Context ctx) {
        if (lang != null || ctx == null) return;
        SharedPreferences p = ctx.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        load(ctx, p.getString(KEY, "fr"));
    }

    /** Enregistre la langue choisie dans l'app et recharge le dictionnaire. */
    public static synchronized void setLang(Context ctx, String id) {
        if (ctx == null || id == null) return;
        ctx.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, id).apply();
        load(ctx, id);
    }

    private static void load(Context ctx, String id) {
        lang = id;
        Map<String, String> d = new HashMap<>();
        if (!"fr".equals(id) && id.matches("[a-z-]+")) {
            try (InputStream in = ctx.getApplicationContext().getAssets().open("public/i18n/" + id + ".json")) {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buf = new byte[16384];
                int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                JSONObject o = new JSONObject(new String(out.toByteArray(), StandardCharsets.UTF_8));
                for (Iterator<String> it = o.keys(); it.hasNext(); ) {
                    String k = it.next();
                    d.put(k, o.optString(k, ""));
                }
            } catch (Exception ignored) {
                // dictionnaire absent : repli sur le français
            }
        }
        dict = d;
    }

    public static String lang() {
        return lang == null ? "fr" : lang;
    }

    /** Traduit un texte français ; {0}, {1}… sont remplacés par les arguments. */
    public static String t(String fr, Object... args) {
        String s = dict.get(fr);
        if (s == null || s.isEmpty()) s = fr.replaceAll("\\|[^|]*$", "");
        for (int i = 0; i < args.length; i++) s = s.replace("{" + i + "}", String.valueOf(args[i]));
        return s;
    }

    /** Locale des nombres (« 1,5 km » ou « 1.5 km »). */
    public static Locale numberLocale() {
        switch (lang()) {
            case "en": return Locale.UK;
            case "ja": return Locale.JAPAN;
            case "de": return Locale.GERMANY;
            default: return Locale.FRANCE;
        }
    }

    /** Langue de la synthèse vocale : breton et normand passent par la voix française. */
    public static Locale speechLocale() {
        switch (lang()) {
            case "en": return Locale.UK;
            case "de": return Locale.GERMANY;
            case "ja": return Locale.JAPAN;
            default: return Locale.FRANCE;
        }
    }
}
