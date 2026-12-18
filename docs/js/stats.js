// Statistiques de déplacement : historique local des trajets faits avec le guidage (transports et voiture),
// et calcul des chiffres affichés dans « Mes statistiques » et la Rétro.
// Tout reste sur l'appareil (IndexedDB, voir db.js) ; rien n'est envoyé.
//
// Un trajet est enregistré quand le guidage s'arrête (arrivée, « Terminer » ou « Arrêter ») :
//  - transports : seuls les tronçons réellement parcourus comptent (au moins un véhicule pris). « Parcouru »
//    se prouve par le GPS (on a avancé le long de la ligne, voir rideProven) et non par l'étape affichée :
//    faire défiler les étapes sans bouger n'enregistre rien. Sans aucune position (GPS refusé), l'heure fait foi ;
//  - voiture : la distance réellement roulée d'après le GPS (au moins 300 m).
//
// Forme d'un trajet :
// { id, kind: 'transit' | 'car', startedAt, endedAt, from, to, complete, km, min, kg, carKg,
//   legs: [{ mode, type, line, color, textColor, netId, netName, fromName, toName, km, min }],   (transports)
//   walkM, liters, kwh, eur, car }                                                                (voiture)

import { addTrip, listTrips, getSetting, setSetting } from './db.js';
import { FACTORS } from './co2.js';
import { t as _t, LOCALE } from './i18n.js';

const CAR_KG_KM = FACTORS.car;

const ENABLED_KEY = 'stats-enabled';

export const MODE_LABEL = { 0: 'Tram', 1: 'Métro', 2: 'Train', 3: 'Bus', 4: 'Bateau', 5: 'Tram', 6: 'Téléphérique', 7: 'Funiculaire', 11: 'Trolley', 12: 'Monorail' };
export const MODE_EMOJI = { Bus: '🚌', Autocar: '🚍', Tram: '🚊', Métro: '🚇', Train: '🚆', Bateau: '⛴️', Téléphérique: '🚡', Funiculaire: '🚞', Trolley: '🚎', Monorail: '🚝', Voiture: '🚗', Marche: '🚶' };
export const MODE_COLOR = { Bus: '#2ec4b6', Autocar: '#16a394', Tram: '#e0457b', Métro: '#7c5cff', Train: '#3b82f6', Bateau: '#06b6d4', Téléphérique: '#f97316', Funiculaire: '#f97316', Trolley: '#22c55e', Monorail: '#a855f7', Voiture: '#f5a524', Marche: '#94a3b8' };

/** Mode d'un tronçon : « Car » pour les autocars (réseaux interurbains), sinon le type GTFS. */
export function legMode(type, netName = '', km = 0) {
  const t = Number(type);
  if (t >= 100 && t < 200) return 'Train';
  if (t === 3 && (km >= 25 || /breizh\s*go|al[ée]op|nomad|r[ée]gion|interurbain|d[ée]partement|autocar|lila|penn-ar-bed/i.test(netName))) return 'Autocar';
  return MODE_LABEL[t] || 'Bus';
}

export async function statsEnabled() {
  return (await getSetting(ENABLED_KEY).catch(() => null)) !== false;
}
export const setStatsEnabled = (on) => setSetting(ENABLED_KEY, !!on);

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** Enregistre un trajet (résumé fourni par le guidage), si l'historique est activé. */
export async function recordTrip(summary) {
  if (!summary || !(await statsEnabled())) return null;
  const trip = { id: newId(), ...summary };
  try {
    await addTrip(trip);
    window.dispatchEvent?.(new CustomEvent('westgo:trip', { detail: trip }));
  } catch (e) { console.warn('Trajet non enregistré', e); return null; }
  return trip;
}

export { listTrips };

// ---------------------------------------------------------------- preuve de trajet (GPS)

// Un véhicule compte comme pris si le GPS nous a vus avancer le long de sa ligne : entre la position la plus
// en arrière et la plus en avant relevées près de la ligne, au moins RIDE_MIN_M mètres (RIDE_MAX_M suffisent
// sur une longue ligne, la moitié de la ligne sur une courte, jamais plus de 80 % d'une très courte).
// Le métro souterrain marche aussi : positions avant de descendre à la station et après en être sorti.
export const RIDE_ACC_M = 100; // positions moins précises ignorées
export const RIDE_NEAR_M = 300; // distance maximale à la ligne (les arrêts sont reliés en ligne droite)
const RIDE_MIN_M = 200;
const RIDE_MAX_M = 400;

const distM = (a, b) => {
  const k = Math.cos((((a.lat + b.lat) / 2) * Math.PI) / 180) * 111320;
  return Math.hypot((b.lon - a.lon) * k, (b.lat - a.lat) * 110540);
};

/** Distance en mètres le long des arrêts pts entre les avancements lo et hi (0 = premier arrêt, n-1 = dernier). */
export function pathSpanM(pts, lo, hi) {
  const at = (p) => {
    const n = pts.length;
    p = Math.max(0, Math.min(n - 1, p));
    let m = 0;
    for (let k = 0; k < n - 1; k++) {
      const seg = distM(pts[k], pts[k + 1]);
      if (p <= k + 1) return m + (p - k) * seg;
      m += seg;
    }
    return m;
  };
  return Math.max(0, at(hi) - at(lo));
}

/** true si l'avancement vu par le GPS ({ lo, hi }) prouve qu'on a pris le véhicule. */
export function rideProven(pts, seen) {
  if (!seen || !pts || pts.length < 2) return false;
  const len = pathSpanM(pts, 0, pts.length - 1);
  if (!(len > 0)) return false;
  const need = Math.min(len * 0.8, Math.min(RIDE_MAX_M, Math.max(RIDE_MIN_M, len * 0.5)));
  return pathSpanM(pts, seen.lo, seen.hi) >= need;
}

// ---------------------------------------------------------------- périodes

export function periodRange(kind, now = new Date()) {
  const y = now.getFullYear();
  if (kind === 'week') {
    const d = new Date(y, now.getMonth(), now.getDate());
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // lundi
    return { from: d.getTime(), to: now.getTime(), label: _t('Cette semaine') };
  }
  if (kind === 'month') return { from: new Date(y, now.getMonth(), 1).getTime(), to: now.getTime(), label: now.toLocaleDateString(LOCALE, { month: 'long', year: 'numeric' }) };
  if (kind === 'year') return { from: new Date(y, 0, 1).getTime(), to: now.getTime(), label: String(y) };
  return { from: 0, to: now.getTime(), label: _t('Depuis le début') };
}

/** Année de la Rétro : l'année en cours à partir de décembre, sinon l'année précédente si elle a des trajets. */
export function retroYear(trips, now = new Date()) {
  const y = now.getFullYear();
  if (now.getMonth() >= 10) return y;
  return trips.some((t) => new Date(t.endedAt).getFullYear() === y - 1) ? y - 1 : y;
}

// ---------------------------------------------------------------- agrégation

const DAY_MS = 86400000;
const dayKey = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };

function bump(map, key, by = 1, init = () => ({})) {
  if (!map.has(key)) map.set(key, { n: 0, ...init() });
  const o = map.get(key);
  o.n += by;
  return o;
}

/**
 * Chiffres d'une liste de trajets. Toutes les distances en km, durées en minutes, CO2 en kg.
 */
export function aggregate(trips) {
  const s = {
    trips: trips.length, transitTrips: 0, carTrips: 0,
    km: 0, transitKm: 0, carKm: 0, walkKm: 0, min: 0, rideMin: 0, carMin: 0,
    kg: 0, carKg: 0, savedKg: 0, eur: 0, liters: 0, kwh: 0, rides: 0, transfers: 0,
    modes: [], lines: [], stops: [], networks: [], places: [],
    hours: new Array(24).fill(0), weekdays: new Array(7).fill(0), months: new Array(12).fill(0),
    activeDays: 0, bestStreak: 0, longest: null, busiestDay: null, first: null, last: null,
  };
  const modes = new Map();
  const lines = new Map();
  const stops = new Map();
  const nets = new Map();
  const places = new Map();
  const days = new Map();
  for (const t of trips) {
    const d = new Date(t.startedAt || t.endedAt);
    s.hours[d.getHours()]++;
    s.weekdays[(d.getDay() + 6) % 7]++; // 0 = lundi
    s.months[d.getMonth()]++;
    bump(days, dayKey(d.getTime()), 1, () => ({ at: d.getTime() }));
    if (!s.first || t.endedAt < s.first.endedAt) s.first = t;
    if (!s.last || t.endedAt > s.last.endedAt) s.last = t;
    s.km += t.km || 0;
    s.min += t.min || 0;
    s.kg += t.kg || 0;
    if (!s.longest || (t.km || 0) > (s.longest.km || 0)) s.longest = t;
    if (t.to) bump(places, t.to, 1);
    if (t.kind === 'car') {
      s.carTrips++;
      s.carKm += t.km || 0;
      s.carMin += t.min || 0;
      s.eur += t.eur || 0;
      s.liters += t.liters || 0;
      s.kwh += t.kwh || 0;
      bump(modes, 'Voiture', 1, () => ({ km: 0, min: 0 }));
      modes.get('Voiture').km += t.km || 0;
      modes.get('Voiture').min += t.min || 0;
      continue;
    }
    s.transitTrips++;
    s.carKg += t.carKg || 0;
    s.savedKg += Math.max(0, (t.carKg || 0) - (t.kg || 0));
    s.walkKm += (t.walkM || 0) / 1000;
    const legs = t.legs || [];
    s.rides += legs.length;
    s.transfers += Math.max(0, legs.length - 1);
    for (const l of legs) {
      s.transitKm += l.km || 0;
      s.rideMin += l.min || 0;
      const m = bump(modes, l.mode || 'Bus', 1, () => ({ km: 0, min: 0 }));
      m.km += l.km || 0;
      m.min += l.min || 0;
      const lk = `${l.netId}|${l.line}|${l.mode}`;
      const li = bump(lines, lk, 1, () => ({ line: l.line, mode: l.mode, color: l.color, textColor: l.textColor, netName: l.netName, km: 0, min: 0 }));
      li.km += l.km || 0;
      li.min += l.min || 0;
      if (l.fromName) bump(stops, l.fromName, 1);
      if (l.toName) bump(stops, l.toName, 1);
      if (l.netName) bump(nets, l.netName, 1);
    }
    if ((t.walkM || 0) > 0) {
      const w = bump(modes, 'Marche', 0, () => ({ km: 0, min: 0 }));
      w.km += t.walkM / 1000;
    }
  }
  const sorted = (map, by = 'n') => [...map].map(([key, v]) => ({ key, ...v })).sort((a, b) => b[by] - a[by] || a.key.localeCompare(b.key, 'fr'));
  s.modes = sorted(modes, 'km');
  s.lines = sorted(lines);
  s.stops = sorted(stops);
  s.networks = sorted(nets);
  s.places = sorted(places);
  s.activeDays = days.size;
  const dayList = sorted(days);
  s.busiestDay = dayList[0] ? { at: dayList[0].at, n: dayList[0].n } : null;
  // plus longue série de jours consécutifs avec au moins un trajet
  const starts = [...days.values()].map((v) => { const x = new Date(v.at); return new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(); }).sort((a, b) => a - b);
  let run = 0;
  for (let i = 0; i < starts.length; i++) {
    run = i && Math.round((starts[i] - starts[i - 1]) / DAY_MS) === 1 ? run + 1 : 1;
    s.bestStreak = Math.max(s.bestStreak, run);
  }
  return s;
}

// ---------------------------------------------------------------- libellés

export const WEEKDAYS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'].map((d) => _t(d));
export const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'].map((m) => _t(m));

const nf = (n, d = 0) => n.toLocaleString(LOCALE, { maximumFractionDigits: d, minimumFractionDigits: 0 });
export const kmLabel = (km) => (km < 1 ? _t('{0} m', nf(Math.round(km * 1000 / 10) * 10)) : _t('{0} km', nf(km, km < 10 ? 1 : 0)));
export function minLabel(min) {
  const m = Math.round(min);
  if (m < 60) return _t('{0} min', m);
  const hrs = Math.floor(m / 60);
  return hrs >= 48 ? _t('{0} h', nf(Math.round(m / 60))) : _t('{0} h {1}', hrs, String(m % 60).padStart(2, '0'));
}
export function kgLabel(kg) {
  if (kg < 0.0095) return _t('0 g');
  if (kg < 1) return _t('{0} g', Math.round(kg * 100) * 10);
  return _t('{0} kg', nf(kg, kg < 100 ? 1 : 0));
}
export const argmax = (arr) => arr.reduce((best, v, i) => (v > arr[best] ? i : best), 0);

/** Moment de la journée préféré : « le matin (8 h) » */
export function favoriteHour(s) {
  if (!s.trips) return null;
  const hr = argmax(s.hours);
  const part = hr < 6 ? _t('la nuit') : hr < 12 ? _t('le matin') : hr < 14 ? _t('le midi') : hr < 18 ? _t('l\'après-midi') : hr < 22 ? _t('le soir') : _t('la nuit');
  return { hour: hr, label: _t('{0} ({1} h)', part, hr) };
}

/** Profil du voyageur, façon Rétro. */
export function persona(s) {
  if (!s.trips) return { title: _t('Voyageur en devenir'), emoji: '🌱', text: _t('Lancez un guidage pour remplir vos statistiques.') };
  const top = s.modes.filter((m) => m.key !== 'Marche')[0]?.key;
  const fav = favoriteHour(s)?.hour ?? 12;
  if (top === 'Voiture' && s.carKm > s.transitKm * 2) return { title: _t('Roi de la route'), emoji: '🚗', text: _t('Le volant, c\'est votre domaine.') };
  if (top === 'Train') return { title: _t('Globe-trotteur du rail'), emoji: '🚆', text: _t('Les grandes lignes n\'ont plus de secret pour vous.') };
  if (top === 'Tram' || top === 'Métro') return { title: _t('Citadin express'), emoji: '🚊', text: _t('Rapide, fréquent, efficace : votre style.') };
  if (s.lines[0] && s.lines[0].n >= Math.max(5, s.rides * 0.5)) return { title: _t('Fidèle de la ligne'), emoji: '💙', text: _t('La ligne {0} vous connaît par cœur.', s.lines[0].line) };
  if (fav < 7 || fav >= 22) return { title: _t('Oiseau de nuit'), emoji: '🦉', text: _t('Vous bougez quand la ville dort.') };
  if (fav < 9) return { title: _t('Lève-tôt'), emoji: '🌅', text: _t('Toujours dans le premier bus.') };
  if (s.networks.length >= 3) return { title: _t('Explorateur du Grand Ouest'), emoji: '🧭', text: _t('{0} réseaux différents, rien que ça.', s.networks.length) };
  if (s.savedKg >= 5) return { title: _t('Héros du climat'), emoji: '🌿', text: _t('Chaque trajet compte, et les vôtres comptent double.') };
  return { title: _t('Voyageur malin'), emoji: '✨', text: _t('Les transports, vous les maîtrisez.') };
}

/** Équivalence du CO2 évité, en km de voiture thermique seul (facteur ADEME de co2.js). */
export function co2Equivalent(kg) {
  const km = kg / CAR_KG_KM;
  if (km >= 1) return _t('autant que {0} seul en voiture', kmLabel(km));
  if (kg > 0) return _t('un bon début : chaque trajet compte');
  return null;
}

/** Comparaisons de distance parcourue. */
export function distanceEquivalent(km) {
  if (km >= 40075) return _t('{0} fois le tour de la Terre', nf(km / 40075, 1));
  if (km >= 900) return _t('plus que Brest → Strasbourg ({0} fois)', nf(Math.round(km / 1050 * 10) / 10, 1));
  if (km >= 240) return _t('{0} fois Brest → Rennes', nf(Math.round(km / 245 * 10) / 10, 1));
  if (km >= 30) return _t('{0} marathons', nf(Math.round(km / 42.195 * 10) / 10, 1));
  if (km > 0) return _t('{0} fois la hauteur de la tour Eiffel', nf(Math.max(1, Math.round(km / 0.33))));
  return null;
}

// ---------------------------------------------------------------- exemple

/** Trajets fictifs (aperçu de la Rétro avant d'avoir voyagé). Toujours affichés comme « Exemple ». */
export function sampleTrips(year = new Date().getFullYear()) {
  let seed = 42;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const LINES = [
    { line: 'A', mode: 'Tram', type: 0, color: '#e2001a', netId: 'star', netName: 'STAR', fromName: 'République', toName: 'Villejean-Université', km: 4.2, min: 12 },
    { line: 'C4', mode: 'Bus', type: 3, color: '#0098d8', netId: 'star', netName: 'STAR', fromName: 'République', toName: 'Cesson-Sévigné', km: 7.8, min: 24 },
    { line: 'B', mode: 'Métro', type: 1, color: '#00a19a', netId: 'star', netName: 'STAR', fromName: 'Gares', toName: 'Cesson-Viasilva', km: 6.1, min: 14 },
    { line: 'TER', mode: 'Train', type: 2, color: '#1d3c78', netId: 'ter', netName: 'TER BreizhGo', fromName: 'Rennes', toName: 'Saint-Malo', km: 81, min: 58 },
    { line: '1', mode: 'Autocar', type: 3, color: '#0f766e', netId: 'breizhgo', netName: 'BreizhGo Car', fromName: 'Rennes', toName: 'Fougères', km: 52, min: 65 },
  ];
  const now = new Date();
  const end = year === now.getFullYear() ? now.getTime() : new Date(year, 11, 31, 20).getTime();
  const start = new Date(year, 0, 6).getTime();
  const trips = [];
  for (let t = start; t < end && trips.length < 220; t += 86400000 * (0.6 + rnd() * 1.6)) {
    const d = new Date(t);
    d.setHours(rnd() < 0.55 ? 7 + Math.floor(rnd() * 2) : 17 + Math.floor(rnd() * 3), Math.floor(rnd() * 60));
    const startedAt = d.getTime();
    if (rnd() < 0.12) {
      const km = 15 + rnd() * 60;
      trips.push({ id: `ex-${trips.length}`, kind: 'car', startedAt, endedAt: startedAt + km * 60000, from: 'Rennes', to: rnd() < 0.5 ? 'Vitré' : 'Dinan', complete: true, km, min: Math.round(km), kg: km * 0.17, eur: km * 0.11 });
      continue;
    }
    const pick = rnd();
    const l = { ...LINES[pick < 0.45 ? 0 : pick < 0.75 ? 1 : pick < 0.9 ? 2 : pick < 0.96 ? 3 : 4] };
    const legs = [l];
    if (rnd() < 0.3) legs.push({ ...LINES[2] });
    const km = legs.reduce((s, x) => s + x.km, 0);
    const min = legs.reduce((s, x) => s + x.min, 0) + 8;
    const kg = legs.reduce((s, x) => s + x.km * (x.mode === 'Bus' ? 0.12242 : x.mode === 'Autocar' ? 0.03756 : x.mode === 'Train' ? 0.02769 : 0.0043), 0);
    trips.push({ id: `ex-${trips.length}`, kind: 'transit', startedAt, endedAt: startedAt + min * 60000, from: 'Maison', to: legs[legs.length - 1].toName, complete: true, km, min, walkM: 300 + Math.round(rnd() * 500), kg, carKg: km * FACTORS.car, legs });
  }
  return trips;
}
