// Changement de région : un petit mot de bienvenue (un brin fantaisiste) quand on passe d'une région
// administrative à une autre (Bretagne → Normandie…). La région est déduite du département de la position,
// le même que pour la vigilance météo (vigilance.js, Géoplateforme IGN, gardé pour le hors-ligne).
//  - APK Android : plugin natif « Vigilance » (RegionNotifier.java), qui garde la dernière région vue et
//    vérifie aussi en arrière-plan, app fermée, avec la vigilance (toutes les 30 minutes environ) ;
//  - navigateur : notification du service worker, quand l'app est ouverte et l'autorisation donnée.
// Jersey, Sercq et Guernesey, sans département, sont reconnues à leur emprise. Un message est tiré au sort parmi
// plusieurs par région. Le premier passage ne fait que retenir la région ; en mer ou à l'étranger, rien ne change.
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

// Îles Anglo-Normandes : pas de département (dépendances de la Couronne britannique), reconnues à leur
// emprise quand la position n'a pas de département. Sercq, à part ; bailliage de Guernesey : Guernesey, Aurigny, Herm.
export const ISLANDS = [
  { code: 'JE', s: 49.15, w: -2.27, n: 49.3, e: -1.9 },
  { code: 'SQ', s: 49.4, w: -2.4, n: 49.45, e: -2.33 }, // Sercq (et Brecqhou), avant le reste du bailliage
  { code: 'GG', s: 49.38, w: -2.72, n: 49.76, e: -2.15 },
];

/** Région de la position : celle du département, sinon Jersey / Sercq / Guernesey, sinon null (en mer, étranger…). */
export function regionAt(pos, dept) {
  if (dept) return regionOf(dept);
  if (!pos) return null;
  return ISLANDS.find((i) => pos.lat >= i.s && pos.lat <= i.n && pos.lon >= i.w && pos.lon <= i.e)?.code || null;
}

// Textes traduits à l'affichage (clés de docs/i18n/*.json) : un titre par région, plusieurs messages
// dont un est tiré au sort à chaque arrivée.
export function regionTexts() {
  return {
    11: { title: _t('🗼 Bienvenue en Île-de-France !'), bodies: [
      _t('Respirez un grand coup : les bouchons du périph\' vous attendaient avec impatience.'),
      _t('Ici, on court pour attraper un métro qui repasse dans deux minutes. Faites comme tout le monde, soupirez.'),
      _t('Douze millions d\'habitants et pas une place pour se garer. Bon courage, et vive les transports en commun !'),
    ] },
    24: { title: _t('👑 Bienvenue en Centre-Val de Loire !'), bodies: [
      _t('Plus de châteaux au kilomètre carré que de stations-service. Les rois de France vous saluent bien bas.'),
      _t('Chambord, Chenonceau, Amboise… Ici, même les rois partaient en week-end. Faites comme eux.'),
      _t('On dit que c\'est ici qu\'on parle le français le plus pur. Surveillez votre langage, on vous écoute.'),
    ] },
    27: { title: _t('🧀 Bienvenue en Bourgogne-Franche-Comté !'), bodies: [
      _t('Comté affiné, vin de Bourgogne et escargots en embuscade : votre régime est officiellement suspendu.'),
      _t('Ici, la moutarde monte au nez et le Mont d\'Or se mange à la cuillère. Prévoyez du pain.'),
      _t('Attention, la région compte plus de vaches montbéliardes que de feux rouges. Soyez patient.'),
    ] },
    28: { title: _t('🐄 Seyis es Bienvnuns en Normandie !'), bodies: [
      _t('P\'têt ben qu\'oui, p\'têt ben qu\'non… mais le camembert, lui, c\'est sûr. Les vaches vous regardent passer.'),
      _t('Si vous êtes dans le Cotentin, vous êtes sur « la presqu\'île » : ici, on « monte en France » en passant Carentan, la pluie tombe à l\'horizontale et le vent de la Hague décoiffe même les chauves. Le Cotentin ne fait rien comme les autres, et il assume.'),
      _t('Ici, un vrai camembert se sent avant de se voir : s\'il ne pue pas, c\'est qu\'il est mort. Et attention, le Bon Mayennais et le Président sont des hérésies. Au lait cru et moulé à la louche, ou rien.'),
      _t('En Normandie, l\'armoire à alcools est un meuble porteur : calva, pommeau, poiré et la goutte du grand-père. Du coup, les gendarmes font souffler dans le ballon à toute heure, du jour comme de la nuit. Le trou normand, oui ; au volant, non.'),
      _t('Terre des Vikings, de Guillaume le Conquérant et des pommes. Ici on a conquis l\'Angleterre, ne l\'oubliez pas.'),
      _t('Petit rappel : Jersey et Guernesey sont normandes et quasi indépendantes depuis 800 ans. Les Bretons, eux, en parlent encore autour d\'une bolée de cidre.'),
    ] },
    32: { title: _t('🍟 Bienvenue dans les Hauts-de-France !'), bodies: [
      _t('Des frites, des beffrois et des carillons : ici, le soleil, il est dans les cœurs.'),
      _t('Le Maroilles vous a senti arriver avant même la frontière. Il vous souhaite la bienvenue.'),
      _t('Braderie, carbonade et estaminets : ici, on vous accueille comme un cousin, avec une bière.'),
    ] },
    44: { title: _t('🥨 Bienvenue dans le Grand Est !'), bodies: [
      _t('Choucroute, champagne et cigognes en vol de reconnaissance. Gardez de la place pour la quiche.'),
      _t('Ici, le marché de Noël dure presque toute l\'année dans les cœurs. Et la mirabelle, toute la saison.'),
      _t('Les bulles de Champagne et le Riesling d\'Alsace se disputent votre soirée. Ne choisissez pas, trinquez.'),
    ] },
    52: { title: _t('🐘 Bienvenue dans les Pays de la Loire !'), bodies: [
      _t('Châteaux, muscadet et un éléphant mécanique qui se promène à Nantes : vous êtes bien arrivé.'),
      _t('Ici, le beurre est demi-sel et la Bretagne historique n\'est jamais très loin. Ne lancez pas le débat.'),
      _t('Rillettes du Mans, sel de Guérande et brioche vendéenne : la région vous a préparé un goûter.'),
    ] },
    53: { title: _t('🌧️ Degemer mat e Breizh !'), bodies: [
      _t('Bienvenue en Bretagne : la pluie est fine, le beurre est salé et le cidre coule à flots. Ciré conseillé, bonne humeur obligatoire.'),
      _t('En Bretagne, il fait beau plusieurs fois par jour. Gardez vos lunettes de soleil à côté du parapluie.'),
      _t('Galette complète, kouign-amann et chouchen : votre ceinture vient de prendre un cran. Kenavo la diète !'),
    ] },
    75: { title: _t('🏄 Bienvenue en Nouvelle-Aquitaine !'), bodies: [
      _t('Ici on dit chocolatine, on surfe sur l\'océan et on ne fâche pas les canards. Vous voilà prévenu.'),
      _t('Dune du Pilat, vin de Bordeaux et cagouilles charentaises : la région la plus grande de France vous ouvre les bras.'),
      _t('Le pain au chocolat n\'existe pas ici. Répétez après nous : cho-co-la-tine.'),
    ] },
    76: { title: _t('☀️ Bienvenue en Occitanie !'), bodies: [
      _t('Adiu ! Cassoulet, accent qui chante et rugby le dimanche. Le soleil est compris dans le forfait.'),
      _t('Toulouse la rose, Carcassonne la médiévale et Montpellier la solaire : vous avez de quoi faire.'),
      _t('Ici, les avions Airbus naissent, le Roquefort affine et la sieste est un sport régional.'),
    ] },
    84: { title: _t('🏔️ Bienvenue en Auvergne-Rhône-Alpes !'), bodies: [
      _t('Volcans endormis, Alpes bien réveillées et fondue à l\'horizon. Les marmottes ont été prévenues de votre arrivée.'),
      _t('Raclette, tartiflette, fondue : choisissez votre camp, ici on ne juge pas. Enfin, un peu.'),
      _t('Lyon vous salue avec un bouchon, et ce n\'est pas celui du périphérique : c\'est un restaurant.'),
    ] },
    93: { title: _t('🦗 Bienvenue en Provence-Alpes-Côte d\'Azur !'), bodies: [
      _t('Les cigales chantent, la pétanque vous attend et le mistral s\'est levé exprès pour vous dire bonjour.'),
      _t('Lavande, calanques et bouillabaisse : ici, le pastis se boit à l\'ombre et la sieste est sacrée.'),
      _t('Tu tires ou tu pointes ? Réfléchissez bien, ici la réponse peut lancer un débat de trois heures.'),
    ] },
    94: { title: _t('🏝️ Bienvenue en Corse !'), bodies: [
      _t('Benvenuti ! Routes en lacets, chèvres prioritaires et maquis à perte de vue. Doucement dans les virages.'),
      _t('Sur l\'île de Beauté, les cochons se promènent en liberté et les panneaux sont… décorés. Ne vous vexez pas.'),
      _t('Ici, on prend le temps : le GPS dit 40 minutes, la route de montagne dit une heure et demie.'),
    ] },
    JE: { title: _t('🇯🇪 Séyiz les beinv\'nus à Jèrri !'), bodies: [
      _t('Techniquement, vous n\'êtes ni au Royaume-Uni ni en France : Jersey est une dépendance de la Couronne, quasi indépendante… et normande dans l\'âme.'),
      _t('Ici, on trinque à « Le Roi, notre Duc » : le souverain britannique y est duc de Normandie. Les Normands du continent attendent toujours qu\'on leur rende l\'île.'),
      _t('Jersey imprime ses billets, vote ses lois et parle encore jèrriais. Pas tout à fait anglaise, pas tout à fait française : normande, tout simplement.'),
    ] },
    GG: { title: _t('🇬🇬 Bian v\'nus à Guernési !'), bodies: [
      _t('Ni Royaume-Uni, ni Union européenne : le bailliage de Guernesey fait ses propres lois, sous l\'œil de son duc de Normandie, qui porte aussi la couronne d\'Angleterre.'),
      _t('Victor Hugo y a passé quinze ans d\'exil. Vous êtes juste de passage, mais la clameur de haro, vieux recours normand, marche toujours ici en cas de besoin.'),
      _t('Avec Jersey, dernier morceau du duché de Normandie : ici, le duc de Normandie, c\'est le roi. C\'est donc la Normandie qui a gardé l\'Angleterre, pas l\'inverse.'),
    ] },
    SQ: { title: _t('🐴 Bienvenue à Sercq !'), bodies: [
      _t('Ici, pas de voitures : on circule à vélo, en calèche ou en tracteur. Jusqu\'en 2008, Sercq était le dernier État féodal d\'Europe, avec son Seigneur. Ralentissez, vous êtes au Moyen Âge (en mieux).'),
      _t('Sercq parle normand, elle aussi : le sercquiais, apporté de Jersey par une quarantaine de familles au XVIe siècle. Il ne reste qu\'une poignée de locuteurs, alors un linguiste tchèque l\'apprend aux enfants.'),
      _t('Première île au monde labellisée « ciel étoilé » : pas d\'éclairage public, des étoiles à la pelle. Et longtemps, seul le Seigneur avait le droit d\'élever des pigeons. Ne posez pas de questions.'),
    ] },
  };
}

/** Titre et message tiré au sort pour une région. */
export function pickText(region) {
  const t = regionTexts()[region];
  if (!t) return null;
  return { title: t.title, body: t.bodies[Math.floor(Math.random() * t.bodies.length)] };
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
  configured = p.configureRegion({ enabled, depts: DEPT_REGION, islands: ISLANDS, texts: regionTexts() }).catch(() => {});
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
 * À appeler à chaque nouvelle position, avec son département (null = inconnu, hors de France).
 * Notifie quand la région change par rapport à la dernière vue.
 */
let tracking = Promise.resolve();
export function trackRegion(pos, dept) {
  tracking = tracking.then(() => track(regionAt(pos, dept))).catch(() => {});
  return tracking;
}

async function track(region) {
  if (!region) return; // en mer, à l'étranger : on garde la dernière région connue
  const enabled = await isRegionNotifyEnabled();
  const p = nativePlugin();
  if (p) {
    // Le plugin garde la dernière région (partagée avec la vérification en arrière-plan).
    if (!configured) await configureNative(enabled);
    await p.checkRegion({ region }).catch(() => {});
    return;
  }
  const last = await getSetting('region-last').catch(() => null);
  if (last === region) return;
  await setSetting('region-last', region).catch(() => {});
  if (!last || !enabled || !('Notification' in globalThis) || Notification.permission !== 'granted') return;
  const { title, body } = pickText(region);
  try {
    const reg = await navigator.serviceWorker?.ready;
    if (reg) await reg.showNotification(title, { body, icon: 'icons/icon-192.png', badge: 'icons/favicon-32.png', tag: 'region' });
    else new Notification(title, { body, icon: 'icons/icon-192.png' });
  } catch (e) {
    console.warn('[WestGo] notification région', e);
  }
}
