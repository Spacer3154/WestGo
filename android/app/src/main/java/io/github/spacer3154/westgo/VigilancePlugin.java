package io.github.spacer3154.westgo;

import android.Manifest;
import android.content.SharedPreferences;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Vigilance météo (docs/js/vigilance.js) : le JavaScript transmet le département de la position et
 * l'adresse du relais ; le plugin garde le dernier niveau connu, notifie à chaque hausse et programme
 * la vérification en arrière-plan (VigilanceWorker). Sert aussi au mot de bienvenue quand on change de
 * région (docs/js/regions.js, RegionNotifier), qui repose sur le même département.
 */
@CapacitorPlugin(
    name = "Vigilance",
    permissions = { @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS }) }
)
public class VigilancePlugin extends Plugin {

    private final ExecutorService io = Executors.newSingleThreadExecutor();

    /** configure({ enabled, dept?, url? }) */
    @PluginMethod
    public void configure(PluginCall call) {
        boolean enabled = Boolean.TRUE.equals(call.getBoolean("enabled", true));
        SharedPreferences.Editor e = VigilanceChecker.prefs(getContext()).edit().putBoolean("enabled", enabled);
        String url = call.getString("url");
        if (url != null && !url.isEmpty()) e.putString("url", url);
        if (call.getData().has("dept")) {
            // département vu par l'app (vide hors de France) : prioritaire sur la dernière position connue du téléphone
            String dept = call.getString("dept");
            e.putString("dept", dept == null ? "" : dept).putLong("locAt", System.currentTimeMillis());
        }
        e.apply();
        schedule();
        call.resolve();
    }

    /** configureRegion({ enabled, depts: { dept: région }, texts: { région: { title, body } } }) : voir RegionNotifier. */
    @PluginMethod
    public void configureRegion(PluginCall call) {
        boolean enabled = Boolean.TRUE.equals(call.getBoolean("enabled", true));
        RegionNotifier.configure(getContext(), enabled, call.getObject("depts"), call.getObject("texts"));
        schedule();
        call.resolve();
    }

    /** checkRegion({ dept }) : notifie si la région de ce département n'est plus celle de la dernière position. */
    @PluginMethod
    public void checkRegion(PluginCall call) {
        String dept = call.getString("dept", "");
        io.execute(() -> {
            RegionNotifier.check(getContext(), dept);
            call.resolve();
        });
    }

    /** Vérification en arrière-plan tant que la vigilance ou le changement de région est activé. */
    private void schedule() {
        boolean vigilance = VigilanceChecker.prefs(getContext()).getBoolean("enabled", true);
        try {
            if (vigilance || RegionNotifier.enabled(getContext())) VigilanceWorker.schedule(getContext());
            else VigilanceWorker.cancel(getContext());
        } catch (Throwable ex) {
            // WorkManager indisponible : seules les vérifications app ouverte restent
        }
    }

    /** Vérifie tout de suite (notification si le niveau a monté). Renvoie { level } (0 = inconnu). */
    @PluginMethod
    public void check(PluginCall call) {
        io.execute(() -> {
            JSObject ret = new JSObject();
            ret.put("level", VigilanceChecker.run(getContext(), false));
            call.resolve(ret);
        });
    }

    @Override
    protected void handleOnDestroy() {
        io.shutdown();
    }
}
