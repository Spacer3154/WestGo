package io.github.spacer3154.westgo;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

/**
 * Partage de l'image de la Rétro (docs/js/retro.js) : la WebView d'Android ne sait pas partager un fichier
 * (navigator.share sans « files »). Le JavaScript envoie l'image PNG en base64 :
 *  - share({ data, instagram, text }) : feuille de partage d'Android, ou directement Instagram (qui propose
 *    alors Story, publication ou message ; le partage « Story » direct exige un identifiant d'app Facebook) ;
 *  - save({ data, name }) : enregistre l'image dans Images/WestGo (Android 10 et plus) ;
 *  - instagram() : { installed } pour afficher le bouton Instagram.
 */
@CapacitorPlugin(name = "StoryShare")
public class StorySharePlugin extends Plugin {

    private static final String INSTAGRAM = "com.instagram.android";

    private boolean hasPackage(String pkg) {
        try {
            getContext().getPackageManager().getPackageInfo(pkg, 0);
            return true;
        } catch (PackageManager.NameNotFoundException e) {
            return false;
        }
    }

    @PluginMethod
    public void instagram(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("installed", hasPackage(INSTAGRAM));
        call.resolve(ret);
    }

    private static byte[] decode(String data) {
        if (data == null) return null;
        int comma = data.indexOf(',');
        if (data.startsWith("data:") && comma > 0) data = data.substring(comma + 1);
        try {
            return Base64.decode(data, Base64.DEFAULT);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    @PluginMethod
    public void share(PluginCall call) {
        byte[] bytes = decode(call.getString("data"));
        if (bytes == null) { call.reject("Image manquante"); return; }
        try {
            File dir = new File(getContext().getCacheDir(), "share");
            if (!dir.exists() && !dir.mkdirs()) throw new Exception("Dossier de partage indisponible");
            File file = new File(dir, "westgo-retro.png");
            try (FileOutputStream out = new FileOutputStream(file)) { out.write(bytes); }
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);

            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType("image/png");
            send.putExtra(Intent.EXTRA_STREAM, uri);
            String text = call.getString("text");
            if (text != null && !text.isEmpty()) send.putExtra(Intent.EXTRA_TEXT, text);
            send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

            boolean toInstagram = Boolean.TRUE.equals(call.getBoolean("instagram", false)) && hasPackage(INSTAGRAM);
            Intent launch;
            if (toInstagram) {
                send.setPackage(INSTAGRAM);
                getContext().grantUriPermission(INSTAGRAM, uri, Intent.FLAG_GRANT_READ_URI_PERMISSION);
                launch = send;
            } else {
                I18n.init(getContext());
                launch = Intent.createChooser(send, I18n.t("Mon récap WestGo"));
                launch.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            }
            launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(launch);
            JSObject ret = new JSObject();
            ret.put("ok", true);
            ret.put("instagram", toInstagram);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Partage impossible : " + e.getMessage());
        }
    }

    @PluginMethod
    public void save(PluginCall call) {
        byte[] bytes = decode(call.getString("data"));
        if (bytes == null) { call.reject("Image manquante"); return; }
        JSObject ret = new JSObject();
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            // Android 8 et 9 : il faudrait la permission de stockage ; le JavaScript repasse par le partage.
            ret.put("ok", false);
            call.resolve(ret);
            return;
        }
        String name = call.getString("name", "westgo-retro.png");
        try {
            ContentResolver cr = getContext().getContentResolver();
            ContentValues v = new ContentValues();
            v.put(MediaStore.Images.Media.DISPLAY_NAME, name);
            v.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
            v.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/WestGo");
            v.put(MediaStore.Images.Media.IS_PENDING, 1);
            Uri uri = cr.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
            if (uri == null) throw new Exception("Galerie indisponible");
            try (OutputStream out = cr.openOutputStream(uri)) {
                if (out == null) throw new Exception("Écriture impossible");
                out.write(bytes);
            }
            v.clear();
            v.put(MediaStore.Images.Media.IS_PENDING, 0);
            cr.update(uri, v, null, null);
            ret.put("ok", true);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Enregistrement impossible : " + e.getMessage());
        }
    }
}
