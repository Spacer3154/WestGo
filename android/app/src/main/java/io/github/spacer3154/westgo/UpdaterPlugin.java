package io.github.spacer3154.westgo;

import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.InstallSourceInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Mise à jour de l'application : télécharge l'APK d'une release GitHub puis ouvre l'installeur Android.
 * L'utilisateur confirme toujours l'installation dans la fenêtre système.
 *
 * Android Auto (versions 17.x) n'affiche une appli de navigation que si le Play Store en est
 * l'installeur. Quand WestGo a été installée ainsi (par exemple avec King Installer), une mise à
 * jour par l'installeur système le perdrait : saveApk enregistre alors l'APK dans Téléchargements
 * pour qu'elle soit réinstallée de la même façon.
 */
@CapacitorPlugin(name = "Updater")
public class UpdaterPlugin extends Plugin {

    @PluginMethod
    public void info(PluginCall call) {
        JSObject ret = new JSObject();
        try {
            PackageInfo pi = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
            ret.put("versionName", pi.versionName);
            ret.put("versionCode", Build.VERSION.SDK_INT >= 28 ? pi.getLongVersionCode() : pi.versionCode);
        } catch (Exception e) {
            ret.put("versionName", "0.0.0");
        }
        ret.put("canInstall", canInstall());
        // Installeur de WestGo (diagnostic Android Auto)
        PackageManager pm = getContext().getPackageManager();
        String pkg = getContext().getPackageName();
        String installer = null, initiator = null;
        try {
            if (Build.VERSION.SDK_INT >= 30) {
                InstallSourceInfo s = pm.getInstallSourceInfo(pkg);
                installer = s.getInstallingPackageName();
                initiator = s.getInitiatingPackageName();
            } else {
                installer = pm.getInstallerPackageName(pkg);
            }
        } catch (Exception ignored) {
        }
        ret.put("installer", installer);
        ret.put("initiator", initiator);
        ret.put("playInstalled", PLAY.equals(installer));
        ret.put("installerLabel", label(installer));
        boolean aa = false;
        try {
            pm.getPackageInfo(GEARHEAD, 0);
            aa = true;
        } catch (Exception ignored) {
        }
        ret.put("androidAuto", aa);
        ret.put("carLastSession", CarEntryService.lastSession(getContext()));
        call.resolve(ret);
    }

    private static final String PLAY = "com.android.vending";
    private static final String GEARHEAD = "com.google.android.projection.gearhead";

    private String label(String pkg) {
        if (pkg == null) return null;
        try {
            PackageManager pm = getContext().getPackageManager();
            return pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)).toString();
        } catch (Exception e) {
            return pkg;
        }
    }

    /** Télécharge l'APK dans le dossier Téléchargements du téléphone, sans l'installer. */
    @PluginMethod
    public void saveApk(PluginCall call) {
        String url = call.getString("url");
        String name = call.getString("name", "WestGo.apk");
        if (url == null || !url.startsWith("https://")) {
            call.reject("URL invalide");
            return;
        }
        final String file = name.replaceAll("[^A-Za-z0-9._-]", "_");
        new Thread(() -> {
            try {
                JSObject ret = new JSObject();
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.Downloads.DISPLAY_NAME, file);
                    v.put(MediaStore.Downloads.MIME_TYPE, "application/vnd.android.package-archive");
                    v.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                    Uri uri = getContext().getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                    if (uri == null) throw new Exception("dossier Téléchargements inaccessible");
                    try (OutputStream out = getContext().getContentResolver().openOutputStream(uri)) {
                        download(url, out);
                    }
                    ret.put("path", "Téléchargements/" + file);
                } else {
                    File dir = getContext().getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                    if (dir == null) throw new Exception("stockage indisponible");
                    dir.mkdirs();
                    File f = new File(dir, file);
                    try (OutputStream out = new FileOutputStream(f)) {
                        download(url, out);
                    }
                    ret.put("path", f.getAbsolutePath());
                }
                call.resolve(ret);
            } catch (Exception e) {
                call.reject("Téléchargement impossible : " + e.getMessage(), e);
            }
        }).start();
    }

    private boolean canInstall() {
        return Build.VERSION.SDK_INT < 26 || getContext().getPackageManager().canRequestPackageInstalls();
    }

    @PluginMethod
    public void openInstallSettings(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 26) {
            Intent i = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
        }
        call.resolve();
    }

    @PluginMethod
    public void downloadAndInstall(PluginCall call) {
        String url = call.getString("url");
        if (url == null || !url.startsWith("https://")) {
            call.reject("URL invalide");
            return;
        }
        new Thread(() -> {
            try {
                File dir = new File(getContext().getCacheDir(), "updates");
                dir.mkdirs();
                File apk = new File(dir, "WestGo-update.apk");
                download(url, apk);
                if (!canInstall()) {
                    JSObject ret = new JSObject();
                    ret.put("needsPermission", true);
                    call.resolve(ret);
                    return;
                }
                install(apk);
                call.resolve(new JSObject());
            } catch (Exception e) {
                call.reject("Téléchargement impossible : " + e.getMessage(), e);
            }
        }).start();
    }

    @PluginMethod
    public void installDownloaded(PluginCall call) {
        File apk = new File(new File(getContext().getCacheDir(), "updates"), "WestGo-update.apk");
        if (!apk.exists()) {
            call.reject("Aucune mise à jour téléchargée");
            return;
        }
        if (!canInstall()) {
            JSObject ret = new JSObject();
            ret.put("needsPermission", true);
            call.resolve(ret);
            return;
        }
        install(apk);
        call.resolve(new JSObject());
    }

    private void download(String url, File dest) throws Exception {
        try (OutputStream out = new FileOutputStream(dest)) {
            download(url, out);
        }
    }

    private void download(String url, OutputStream out) throws Exception {
        HttpURLConnection conn = null;
        String current = url;
        // GitHub redirige vers son stockage : on suit jusqu'à 5 redirections (https uniquement).
        for (int i = 0; i < 5; i++) {
            conn = (HttpURLConnection) new URL(current).openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(20000);
            conn.setReadTimeout(30000);
            int code = conn.getResponseCode();
            if (code >= 300 && code < 400) {
                String loc = conn.getHeaderField("Location");
                conn.disconnect();
                if (loc == null || !loc.startsWith("https://")) throw new Exception("redirection refusée");
                current = loc;
                continue;
            }
            if (code != 200) throw new Exception("HTTP " + code);
            break;
        }
        long total = conn.getContentLengthLong();
        try (InputStream in = conn.getInputStream()) {
            byte[] buf = new byte[64 * 1024];
            long done = 0;
            int lastPct = -1;
            int n;
            while ((n = in.read(buf)) > 0) {
                out.write(buf, 0, n);
                done += n;
                if (total > 0) {
                    int pct = (int) (done * 100 / total);
                    if (pct != lastPct) {
                        lastPct = pct;
                        JSObject p = new JSObject();
                        p.put("percent", pct);
                        notifyListeners("progress", p);
                    }
                }
            }
        } finally {
            conn.disconnect();
        }
    }

    private void install(File apk) {
        Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apk);
        Intent i = new Intent(Intent.ACTION_VIEW);
        i.setDataAndType(uri, "application/vnd.android.package-archive");
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
    }
}
