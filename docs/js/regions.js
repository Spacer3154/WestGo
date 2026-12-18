// Changement de région : un petit mot de bienvenue (un brin fantaisiste) quand on passe d'une région
// administrative à une autre (Bretagne → Normandie…). La région est déduite du département de la position,
// le même que pour la vigilance météo (vigilance.js, Géoplateforme IGN, gardé pour le hors-ligne).
//  - APK Android : plugin natif « Vigilance » (RegionNotifier.java), qui garde la dernière région vue et
//    vérifie aussi en arrière-plan, app fermée, avec la vigilance (toutes les 30 minutes environ) ;
//  - navigateur : notification du service worker, quand l'app est ouverte et l'autorisation donnée.
// Le premier passage ne fait que retenir la région ; hors de France (en mer, à Jersey…), rien ne change.
import { getSetting, setSetting } from './db.js';
import { t as _t } from './i18n.js';

// Départements -> région (codes INSEE des régions métropolitaines).
const DEPTS = {
  11: '75 77 78 91 92 93 94 95',
  24: '18 28 36 37 41 45',
  27: '21 25 39 58 70 71 89 90',
  28: '14 27 50 61 76',
  32: '02 59 60 62 80',
  44: '08 10 51 52 54 55 57 67 68 88',
  52: '44 49 53 72 85',
  53: '22 29 35 56',
  75: '16 17 19 23 24 33 40 47 64 79 86 87',
  76: '09 11 12 30 31 32 34 46 48 65 66 81 82',
  84: '01 03 07 15 26 38 42 43 63 69 73 74',
  93: '04 05 06 13 83 84',
  94: '2A 2B',
};
export const DEPT_REGION = Object.fromEntries(
  Object.entries(DEPTS).flatMap(([reg, list]) => list.split(' ').map((d) => [d, reg])),
);

/** Région (code INSEE) d'un département, ou null (outre-mer, inconnu). */
export const regionOf = (dept) => (dept && DEPT_REGION[dept]) || null;

// Textes traduits à l'affichage (clés de docs/i18n/*.json).
export function regionTexts() {
  return {
    11: { title: _t('🗼 Bienvenue en Île-de-France !'), body: _t('Respirez un grand coup : les bouchons du périph\' vous attendaient avec impatience.') },
    24: { title: _t('👑 Bienvenue en Centre-Val de Loire !'), body: _t('Plus de châteaux au kilomètre carré que de stations-service. Les rois de France vous saluent bien bas.') },
    27: { title: _t('🧀 Bienvenue en Bourgogne-Franche-Comté !'), body: _t('Comté affiné, vin de Bourgogne et escargots en embuscade : votre régime est officiellement suspendu.') },
    28: { title: _t('🐄 Bienvenue en Normandie !'), body: _t('P\'têt ben qu\'oui, p\'têt ben qu\'non… mais le camembert, lui, c\'est sûr. Les vaches vous regardent passer.') },
    32: { title: _t('🍟 Bienvenue dans les Hauts-de-France !'), body: _t('Des frites, des beffrois et des carillons : ici, le soleil, il est dans les cœurs.') },
    44: { title: _t('🥨 Bienvenue dans le Grand Est !'), body: _t('Choucroute, champagne et cigognes en vol de reconnaissance. Gardez de la place pour la quiche.') },
    52: { title: _t('🐘 Bienvenue dans les Pays de la Loire !'), body: _t('Châteaux, muscadet et un éléphant mécanique qui se promène à Nantes : vous êtes bien arrivé.') },
    53: { title: _t('🌧️ Degemer mat e Breizh !'), body: _t('Bienvenue en Bretagne : la pluie est fine, le beurre est salé et le cidre coule à flots. Ciré conseillé, bonne humeur obligatoire.') },
    75: { title: _t('🏄 Bienvenue en Nouvelle-Aquitaine !'), body: _t('Ici on dit chocolatine, on surfe sur l\'océan et on ne fâche pas les canards. Vous voilà prévenu.') },
    76: { title: _t('☀️ Bienvenue en Occitanie !'), body: _t('Adiu ! Cassoulet, accent qui chante et rugby le dimanche. Le soleil est compris dans le forfait.') },
    84: { title: _t('🏔️ Bienvenue en Auvergne-Rhône-Alpes !'), body: _t('Volcans endormis, Alpes bien réveillées et fondue à l\'horizon. Les marmottes ont été prévenues de votre arrivée.') },
    93: { title: _t('🦗 Bienvenue en Provence-Alpes-Côte d\'Azur !'), body: _t('Les cigales chantent, la pétanque vous attend et le mistral s\'est levé exprès pour vous dire bonjour.') },
    94: { title: _t('🏝️ Bienvenue en Corse !'), body: _t('Benvenuti ! Routes en lacets, chèvres prioritaires et maquis à perte de vue. Doucement dans les virages.') },
  };
}

// ---------- Réglage ----------
let plugin;
function nativePlugin() {
  if (plugin !== undefined) return plugin;
  const cap = globalThis.Capacitor;
  plugin = (cap?.isNativePlatform?.() && cap.isPluginAvailable?.('Vigilance'))
    ? (cap.Plugins?.Vigilance || cap.registerPlugin('Vigilance'))
    : null;
  return plugin;
}

export const regionNotifySupported = () => !!nativePlugin() || ('Notification' in globalThis && 'serviceWorker' in navigator);
export const isRegionNotifyEnabled = async () => (await getSetting('region-notify').catch(() => null)) !== false;

/** Envoie au plugin natif le réglage et les textes (dans la langue de l'app), pour l'arrière-plan. */
let configured = null;
function configureNative(enabled) {
  const p = nativePlugin();
  if (!p) return Promise.resolve();
  configured = p.configureRegion({ enabled, depts: DEPT_REGION, texts: regionTexts() }).catch(() => {});
  return configured;
}

/** Active ou coupe le mot de bienvenue. Demande l'autorisation de notifier à l'activation. */
export async function setRegionNotifyEnabled(on) {
  await setSetting('region-notify', on).catch(() => {});
  await configureNative(on);
  if (!on) return;
  const p = nativePlugin();
  if (p) {
    try {
      const st = await p.checkPermissions();
      if (st.notifications !== 'granted') await p.requestPermissions({ permissions: ['notifications'] });
    } catch { /* Android < 13 : rien à demander */ }
  } else if ('Notification' in globalThis && Notification.permission === 'default') {
    await Notification.requestPermission().catch(() => {});
  }
}

// ---------- Suivi ----------
/**
 * À appeler avec le département de chaque nouvelle position (null = inconnu, hors de France).
 * Notifie quand la région change par rapport à la dernière vue.
 */
let tracking = Promise.resolve();
export function trackRegion(dept) {
  tracking = tracking.then(() => track(dept)).catch(() => {});
  return tracking;
}

async function track(dept) {
  const enabled = await isRegionNotifyEnabled();
  const p = nativePlugin();
  if (p) {
    // Le plugin garde la dernière région (partagée avec la vérification en arrière-plan).
    if (!configured) await configureNative(enabled);
    if (dept) await p.checkRegion({ dept }).catch(() => {});
    return;
  }
  const region = regionOf(dept);
  if (!region) return; // en mer, à l'étranger : on garde la dernière région connue
  const last = await getSetting('region-last').catch(() => null);
  if (last === region) return;
  await setSetting('region-last', region).catch(() => {});
  if (!last || !enabled || !('Notification' in globalThis) || Notification.permission !== 'granted') return;
  const { title, body } = regionTexts()[region];
  try {
    const reg = await navigator.serviceWorker?.ready;
    if (reg) await reg.showNotification(title, { body, icon: 'icons/icon-192.png', badge: 'icons/favicon-32.png', tag: 'region' });
    else new Notification(title, { body, icon: 'icons/icon-192.png' });
  } catch (e) {
    console.warn('[WestGo] notification région', e);
  }
}
