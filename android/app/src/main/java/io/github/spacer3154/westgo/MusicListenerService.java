package io.github.spacer3154.westgo;

import android.service.notification.NotificationListenerService;

/**
 * Lecteur de musique : Android ne donne la liste des lecteurs en cours (MediaSessionManager.getActiveSessions)
 * qu'aux apps dont l'« accès aux notifications » est activé par l'utilisateur. Ce service n'existe que pour
 * cet accès : il ne lit, ne garde ni n'envoie aucune notification.
 */
public class MusicListenerService extends NotificationListenerService {
    @Override
    public void onListenerConnected() {
        MusicPlugin.onAccessChanged();
    }
}
