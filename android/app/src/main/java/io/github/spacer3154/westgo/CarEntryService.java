package io.github.spacer3154.westgo;

import android.content.Context;
import android.content.pm.ApplicationInfo;
import androidx.annotation.NonNull;
import androidx.car.app.CarAppService;
import androidx.car.app.Session;
import androidx.car.app.validation.HostValidator;

/**
 * Point d'entrée Android Auto (déclaré dans le manifeste, catégorie navigation).
 *
 * WestGo n'est pas distribuée par le Play Store : Android Auto ne l'affiche qu'avec l'option
 * développeur « Sources inconnues » activée dans les réglages d'Android Auto.
 */
public final class CarEntryService extends CarAppService {

    @NonNull
    @Override
    public HostValidator createHostValidator() {
        // APK de test : tout hôte (émulateur DHU compris) ; APK publiée : seuls les hôtes connus (Android Auto, Google)
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) return HostValidator.ALLOW_ALL_HOSTS_VALIDATOR;
        return new HostValidator.Builder(getApplicationContext())
            .addAllowedHosts(androidx.car.app.R.array.hosts_allowlist_sample)
            .build();
    }

    @NonNull
    @Override
    public Session onCreateSession() {
        I18n.init(this);
        // Diagnostic (Paramètres > Android Auto) : la voiture a bien ouvert WestGo à cette date.
        getSharedPreferences(PREFS, MODE_PRIVATE).edit().putLong("lastSession", System.currentTimeMillis()).apply();
        return new CarNavSession();
    }

    static final String PREFS = "westgo-car";

    /** Date (ms) de la dernière ouverture de WestGo par Android Auto, 0 si jamais. */
    static long lastSession(Context ctx) {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getLong("lastSession", 0);
    }
}
