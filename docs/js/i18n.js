// Traductions de l'interface.
//
// Le texte français sert de clé : t('Prochain arrêt') renvoie la traduction de la langue choisie,
// ou le français s'il n'y en a pas (repli automatique, chaîne par chaîne). Les valeurs variables
// sont notées {0}, {1}… : t('Arrêt {0}', nom). Une traduction peut les déplacer ou en omettre.
//
// Les dictionnaires sont dans docs/i18n/<langue>.json ({ "texte français": "traduction" }).
// La langue est gardée dans localStorage (lue avant le démarrage des modules) ; elle est choisie au
// tout premier lancement (écran de bienvenue) puis modifiable dans Paramètres (rechargement de l'app).

// img : drapeau en image quand il n'existe pas en emoji (Bretagne ; Manche et Seine-Maritime pour le normand).
// pct : part des textes traduits (vérifiée par tests/i18n.test.mjs, à mettre à jour avec les dictionnaires).
export const LANGS = [
  { id: 'fr', name: 'Français', hint: 'Langue d\'origine', flag: '🇫🇷', locale: 'fr-FR', speech: 'fr-FR', pct: 100 },
  { id: 'br', name: 'Brezhoneg', hint: 'Breton', flag: '🏴', img: 'icons/flags/bretagne.svg', locale: 'br', speech: 'fr-FR', review: true, pct: 100 },
  { id: 'nrf-cotentin', name: 'Cotentinais', hint: 'Normand du Cotentin', flag: '🏴', img: 'icons/flags/manche.svg', locale: 'fr-FR', speech: 'fr-FR', review: true, pct: 100 },
  { id: 'nrf-guernesey', name: 'Dgèrnésiais', hint: 'Normand de Guernesey', flag: '🇬🇬', locale: 'fr-FR', speech: 'fr-FR', review: true, pct: 19 },
  { id: 'nrf-jersey', name: 'Jèrriais', hint: 'Normand de Jersey', flag: '🇯🇪', locale: 'fr-FR', speech: 'fr-FR', review: true, pct: 19 },
  { id: 'nrf-caux', name: 'Cauchois', hint: 'Normand du pays de Caux', flag: '🏴', img: 'icons/flags/seine-maritime.svg', locale: 'fr-FR', speech: 'fr-FR', review: true, pct: 19 },
  { id: 'en', name: 'English', hint: 'Anglais', flag: '🇬🇧', locale: 'en-GB', speech: 'en-GB', pct: 100 },
  { id: 'de', name: 'Deutsch', hint: 'Allemand', flag: '🇩🇪', locale: 'de-DE', speech: 'de-DE', pct: 100 },
  { id: 'ja', name: '日本語', hint: 'Japonais', flag: '🇯🇵', locale: 'ja-JP', speech: 'ja-JP', pct: 100 },
];

const KEY = 'westgo-lang';

function stored() {
  try { return localStorage.getItem(KEY); } catch { return null; }
}

/** Langue proposée au premier lancement, d'après celle du téléphone. */
export function guessLang() {
  for (const l of navigator.languages || [navigator.language || 'fr']) {
    const code = String(l).toLowerCase();
    if (code.startsWith('br')) return 'br';
    if (code === 'nrf-je' || code === 'fr-je' || code === 'en-je') return 'nrf-jersey';
    if (code === 'nrf-gg' || code === 'fr-gg' || code === 'en-gg') return 'nrf-guernesey';
    if (code.startsWith('nrf')) return 'nrf-cotentin';
    const base = code.split('-')[0];
    if (['fr', 'en', 'de', 'ja'].includes(base)) return base;
  }
  return 'fr';
}

/** true tant que la langue n'a jamais été choisie (tout premier lancement). */
export const langChosen = () => !!stored();

// Hors navigateur (tests Node) : français, sans dictionnaire.
const inBrowser = typeof document !== 'undefined' && typeof localStorage !== 'undefined';
const current = (inBrowser && (LANGS.find((l) => l.id === stored()) || LANGS.find((l) => l.id === guessLang()))) || LANGS[0];
export const LANG = current.id;
export const LANG_INFO = current;

function intlLocale(tag) {
  try { if (Intl.DateTimeFormat.supportedLocalesOf([tag]).length) return tag; } catch { /* ignoré */ }
  return 'fr-FR';
}
/** Locale pour les dates, heures et nombres (toLocaleDateString…). */
export const LOCALE = intlLocale(current.locale);
/** Langue de la synthèse vocale. Breton et normand : voix française (pas de voix dédiée sur Android). */
export const SPEECH_LANG = current.speech;
/** Séparateur décimal affiché (« 1,5 km » ou « 1.5 km »). */
export const DEC = (1.5).toLocaleString(LOCALE).includes(',') ? ',' : '.';

let dict = {};
if (LANG !== 'fr') {
  try {
    const res = await fetch(new URL(`../i18n/${LANG}.json`, import.meta.url));
    if (res.ok) dict = await res.json();
  } catch (e) { console.warn('Traductions indisponibles, repli sur le français', e); }
}
// Noms de lieux propres à une langue (docs/i18n/places/<langue>.json, facultatif) : place('CHERBOURG - Gare')
// donne « TCHIDBOUO - Gare » en cotentinais. Insensible aux accents, à la casse et aux tirets ; les
// majuscules du texte d'origine sont gardées.

// (France, Europe… ne sont pas traduits ici : « Météo-France » doit rester tel quel.)
const ACCENTS = { a: 'aàâä', e: 'eéèêë', i: 'iîï', o: 'oôö', u: 'uùûü', c: 'cç', y: 'yÿ' };
export function placeRulesFrom(map) {
  return Object.entries(map).filter(([k]) => !k.startsWith('_'))
    .sort((a, b) => b[0].length - a[0].length)
    .map(([fr, to]) => {
      const body = [...fr.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()].map((ch) => {
        if (ACCENTS[ch]) return `[${ACCENTS[ch]}${ACCENTS[ch].toUpperCase()}]`;
        if (ch === '-' || ch === ' ') return '[- ]';
        if (ch === "'") return "['’ ]?";
        return ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      }).join('');
      return [new RegExp(`(?<![\\p{L}])${body}(?![\\p{L}])`, 'giu'), to];
    });
}
export function placeWith(rules, s) {
  if (!s || !rules.length) return s;
  for (const [re, to] of rules) {
    s = s.replace(re, (m) => (m === m.toUpperCase() && m !== m.toLowerCase() ? to.toUpperCase() : to));
  }
  return s;
}
let placeRules = [];
if (LANG !== 'fr' && inBrowser) {
  try {
    const res = await fetch(new URL(`../i18n/places/${LANG}.json`, import.meta.url));
    if (res.ok) placeRules = placeRulesFrom(await res.json());
  } catch (e) { console.warn('Noms de lieux indisponibles', e); }
}
/** Nom de lieu dans la langue choisie (communes, départements) ; inchangé sans traduction connue. */
export const place = (s) => placeWith(placeRules, s);

if (inBrowser) document.documentElement.lang = current.locale.split('-')[0] === 'br' ? 'br' : LANG.startsWith('nrf') ? 'nrf' : current.locale;

/** Traduit un texte français ; {0}, {1}… sont remplacés par les arguments suivants. */
// Une clé peut porter un contexte après « | » quand le même texte français se traduit de deux façons
// (« jusqu'à {0}|heure ») : le contexte n'est jamais affiché.
export function t(fr, ...args) {
  const s = (dict[fr] ?? '') || fr.replace(/\|[^|]*$/, '');
  return args.length ? s.replace(/\{(\d+)\}/g, (m, i) => (args[i] ?? '')) : s;
}

/** Enregistre la langue et relance l'app pour l'appliquer partout. */
export function setLang(id, { reload = true } = {}) {
  try { localStorage.setItem(KEY, id); } catch { /* ignoré */ }
  if (reload) location.reload();
}
