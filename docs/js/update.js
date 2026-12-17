// Mise à jour de l'APK : au lancement, compare la version installée à la dernière release GitHub.
// Si une version plus récente existe, propose de la télécharger puis ouvre l'installeur Android.
// Uniquement dans l'application Android (pas dans la PWA, qui se met à jour seule).
import { h, icon } from './ui.js';
import { t as _t, DEC } from './i18n.js';

const RELEASES_API = 'https://api.github.com/repos/Spacer3154/WestGo/releases/latest';

const parse = (v) => String(v || '').replace(/^v/, '').split('-')[0].split('.').map((n) => parseInt(n, 10) || 0);
export function isNewer(remote, local) {
  const a = parse(remote);
  const b = parse(local);
  for (let i = 0; i < 3; i++) {
    if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
  }
  return false;
}

function getUpdater() {
  const cap = globalThis.Capacitor;
  if (!cap?.isNativePlatform?.()) return null;
  return cap.Plugins?.Updater || cap.registerPlugin?.('Updater') || null;
}

/**
 * Infos de l'APK installée (null hors application Android) : versionName, installer, installerLabel,
 * playInstalled (installée « par le Play Store », condition d'Android Auto), androidAuto (installé),
 * carLastSession (dernière ouverture par Android Auto, ms, 0 si jamais).
 */
export async function appInfo() {
  const Updater = getUpdater();
  if (!Updater) return null;
  try {
    return await Updater.info();
  } catch {
    return null;
  }
}

export async function checkForUpdate() {
  const Updater = getUpdater();
  if (!Updater) return;
  let info;
  let release;
  try {
    info = await Updater.info();
    const res = await fetch(RELEASES_API, { headers: { Accept: 'application/vnd.github+json' } });
    if (!res.ok) return;
    release = await res.json();
  } catch {
    return; // hors-ligne ou API indisponible : on réessaiera au prochain lancement
  }
  const asset = (release.assets || []).find((a) => a.name?.endsWith('.apk'));
  if (!asset || release.draft || release.prerelease || !isNewer(release.tag_name, info.versionName)) return;
  showDialog(Updater, info, release, asset);
}

function showDialog(Updater, info, release, asset) {
  const status = h('p.small.muted', _t('Version installée : {0} · Taille : {1} Mo', info.versionName, (asset.size / 1048576).toFixed(1).replace('.', DEC)));
  const bar = h('div.upd-bar', { hidden: true }, h('span'));
  const go = h('button.btn', { type: 'button' }, icon('download', { size: 18 }), _t('Mettre à jour'));
  const later = h('button.btn.btn-ghost', { type: 'button' }, _t('Plus tard'));
  const notes = (release.body || '').trim().split('\n').slice(0, 6).join('\n');
  const dlg = h('div.upd', { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'upd-title' },
    h('div.upd-card',
      h('h2', { id: 'upd-title' }, _t('WestGo {0} est disponible', release.tag_name)),
      notes ? h('p.upd-notes', notes) : null,
      status, bar,
      h('div.actions-row', go, later)));
  document.body.append(dlg);
  go.focus();
  later.onclick = () => dlg.remove();
  let listener = null;

  // Installée « par le Play Store » (King Installer…) : c'est ce qui la rend visible dans Android Auto.
  // Une installation normale le perdrait, on propose donc d'abord le fichier APK à réinstaller pareil.
  if (info.playInstalled) {
    const normal = h('button.btn.btn-ghost', { type: 'button' }, _t('Installer quand même'));
    go.lastChild.textContent = _t('Télécharger l\'APK');
    go.after(normal);
    status.after(h('p.small', _t('Pour que WestGo reste visible dans Android Auto, réinstallez l\'APK avec le même outil que la première fois (King Installer, méthode « Google installer » ou « Shizuku »). « Installer quand même » la retire d\'Android Auto.')));
    normal.onclick = () => { normal.remove(); install(); };
    go.onclick = async () => {
      go.disabled = true;
      status.textContent = _t('Téléchargement…');
      try {
        const r = await Updater.saveApk({ url: asset.browser_download_url, name: asset.name });
        status.textContent = _t('APK enregistrée : {0}. Ouvrez-la avec King Installer.', r?.path || _t('Téléchargements'));
        later.textContent = _t('Fermer');
      } catch (e) {
        status.textContent = e?.message || _t('Téléchargement impossible.');
        go.disabled = false;
      }
    };
    return;
  }
  go.onclick = () => install();
  async function install() {
    go.disabled = true;
    later.disabled = true;
    bar.hidden = false;
    status.textContent = _t('Téléchargement…');
    listener = await Updater.addListener('progress', ({ percent }) => {
      bar.firstChild.style.width = `${percent}%`;
      status.textContent = _t('Téléchargement… {0} %', percent);
    });
    try {
      let r = await Updater.downloadAndInstall({ url: asset.browser_download_url });
      if (r?.needsPermission) {
        status.textContent = _t('Autorisez WestGo à installer des applications, puis revenez ici.');
        await Updater.openInstallSettings();
        // au retour dans l'app, on relance l'installation
        const onVisible = async () => {
          if (document.visibilityState !== 'visible') return;
          document.removeEventListener('visibilitychange', onVisible);
          r = await Updater.installDownloaded().catch(() => null);
          status.textContent = r?.needsPermission ? _t('Autorisation manquante : réessayez.') : _t('Confirmez l\'installation dans la fenêtre Android.');
          go.disabled = false;
          later.disabled = false;
          go.onclick = () => Updater.installDownloaded();
        };
        document.addEventListener('visibilitychange', onVisible);
      } else {
        status.textContent = _t('Confirmez l\'installation dans la fenêtre Android.');
        later.disabled = false;
        later.textContent = _t('Fermer');
      }
    } catch (e) {
      status.textContent = e?.message || _t('Téléchargement impossible.');
      go.disabled = false;
      later.disabled = false;
    } finally {
      listener?.remove?.();
    }
  }
}
