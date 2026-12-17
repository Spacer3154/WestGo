// Itinéraires en voiture : jusqu'à 4 variantes, notées sur le temps (trafic estimé + événements
// routiers), le coût (carburant, péages, dénivelé) et le risque d'accident.
//
// Moteurs gratuits et sans clé, interrogés en parallèle :
//  - Géoplateforme IGN (BD TOPO®) : le plus rapide, sans autoroute, le plus court ;
//  - OSRM (OpenStreetMap, serveur de démonstration) : le plus rapide et ses variantes, avec les péages
//    (classes « toll » / « motorway » des intersections).
// Dénivelé : service altimétrique de la Géoplateforme (RGE ALTI®).
// Événements routiers (accidents, bouchons, travaux, fermetures) : fournis par roadhooks.js.
//
// planCar({ from, to, when, car, prices, passengers, avoid, signal }) -> { routes, errors }
// avoid : { toll, motorway, ferry, tunnel } (booléens) — options « Éviter… » de l'itinéraire.

import { roadEvents } from './roadhooks.js';
import { tripCost } from './car.js';
import { prettyRoadName } from './roadnames.js';
import { t as _t } from './i18n.js';

const IGN_ROUTE = 'https://data.geopf.fr/navigation/itineraire';
const IGN_ALTI = 'https://data.geopf.fr/altimetrie/1.0/calcul/alti/rest/elevationLine.json';
const OSRM = 'https://router.project-osrm.org/route/v1/driving/';
const VALHALLA = 'https://valhalla1.openstreetmap.de'; // FOSSGIS, OpenStreetMap, sans clé
const TIMEOUT_MS = 12000;
const MAX_ROUTES = 4;

// Charge le module trafic routier (fil « Radars et trafic ») s'il est présent : il s'enregistre dans roadhooks.js.
let trafficModule = null;
export function loadRoadModules() {
  if (!trafficModule) trafficModule = import('./roadtraffic.js').catch(() => null);
  return trafficModule;
}

// ---------------------------------------------------------------- géométrie

const R = 6371000;
const toRad = Math.PI / 180;
export function dist(a, b) { // [lon, lat]
  const dLat = (b[1] - a[1]) * toRad;
  const dLon = (b[0] - a[0]) * toRad;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * toRad) * Math.cos(b[1] * toRad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

/** Distances cumulées le long du tracé (m). */
export function cumulative(coords) {
  const out = new Float64Array(coords.length);
  for (let i = 1; i < coords.length; i++) out[i] = out[i - 1] + dist(coords[i - 1], coords[i]);
  return out;
}

/** Point du tracé à `m` mètres du début. */
export function pointAt(coords, cum, m) {
  if (m <= 0) return coords[0];
  let lo = 0;
  let hi = coords.length - 1;
  if (m >= cum[hi]) return coords[hi];
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cum[mid] < m) lo = mid; else hi = mid; }
  const t = (m - cum[lo]) / Math.max(1e-6, cum[hi] - cum[lo]);
  return [coords[lo][0] + (coords[hi][0] - coords[lo][0]) * t, coords[lo][1] + (coords[hi][1] - coords[lo][1]) * t];
}

/** n points régulièrement espacés le long du tracé. */
export function sample(coords, cum, n) {
  const total = cum[cum.length - 1];
  const out = [];
  for (let k = 0; k < n; k++) out.push(pointAt(coords, cum, (total * k) / Math.max(1, n - 1)));
  return out;
}

// Projection d'un point sur [a, b] en mètres (approximation locale) : { t, d }
export function project(p, a, b) {
  const k = Math.cos(p[1] * toRad) * 111320;
  const ax = (a[0] - p[0]) * k;
  const ay = (a[1] - p[1]) * 110540;
  const dx = (b[0] - p[0]) * k - ax;
  const dy = (b[1] - p[1]) * 110540 - ay;
  const len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len)) : 0;
  return { t, d: Math.hypot(ax + t * dx, ay + t * dy) };
}

/**
 * Position sur le tracé : { i (segment), along (m depuis le début), d (écart en m) }.
 * Cherche d'abord autour de `fromI` (fenêtre de 400 m), puis sur tout le tracé si rien ne colle.
 */
export function locate(p, coords, cum, fromI = 0) {
  let best = null;
  const scan = (a, b) => {
    for (let i = a; i < b; i++) {
      const r = project(p, coords[i], coords[i + 1]);
      if (!best || r.d < best.d) best = { i, d: r.d, along: cum[i] + r.t * (cum[i + 1] - cum[i]) };
    }
  };
  const start = Math.max(0, fromI - 2);
  let end = start;
  while (end < coords.length - 1 && cum[end] - cum[start] < 400) end++;
  scan(start, Math.max(end, Math.min(coords.length - 1, start + 2)));
  if (!best || best.d > 60) { const near = best; best = null; scan(0, coords.length - 1); if (near && near.d <= best.d + 5) best = near; }
  return best;
}

function bboxOf(coords, pad = 0.01) {
  let w = Infinity; let s = Infinity; let e = -Infinity; let n = -Infinity;
  for (const [x, y] of coords) { if (x < w) w = x; if (x > e) e = x; if (y < s) s = y; if (y > n) n = y; }
  return [w - pad, s - pad, e + pad, n + pad];
}

// ---------------------------------------------------------------- consignes en français

const SIDE = {
  left: _t('à gauche'), right: _t('à droite'), 'slight left': _t('légèrement à gauche'), 'slight right': _t('légèrement à droite'),
  'sharp left': _t('franchement à gauche'), 'sharp right': _t('franchement à droite'), straight: _t('tout droit'), uturn: _t('demi-tour'),
};
const ORD = ['', _t('1re'), ...[2, 3, 4, 5, 6, 7, 8].map((n) => _t('{0}e', n))];

/** Consigne d'une manœuvre au format OSRM : « Tournez à droite sur Rue de Siam ». */
export function maneuverText({ type, modifier, exit, name }, { last = false } = {}) {
  const on = name ? _t(' sur {0}', name) : '';
  const side = SIDE[modifier] || '';
  switch (type) {
    case 'depart': return _t('Partez{0}', name ? _t(' par {0}', name) : '');
    case 'arrive': return last ? _t('Vous êtes arrivé à destination') : _t('Vous êtes arrivé à l\'étape');
    case 'roundabout': case 'rotary': case 'exit roundabout': case 'exit rotary': case 'roundabout turn':
      return exit ? _t('Au rond-point, prenez la {0} sortie{1}', ORD[exit] || `${exit}e`, on) : _t('Au rond-point, continuez{0}', on);
    case 'merge': return `Insérez-vous ${side || ''}${on}`.replace(/\s+/g, ' ').trim();
    case 'on ramp': return `Prenez la bretelle ${side}${on}`.replace(/\s+/g, ' ').trim();
    case 'off ramp': return `Prenez la sortie ${side}${on}`.replace(/\s+/g, ' ').trim();
    case 'fork': return _t('À l\'embranchement, restez {0}{1}', side || _t('sur votre voie'), on);
    case 'end of road': return _t('Au bout de la route, tournez {0}{1}', side, on);
    case 'continue': case 'new name': case 'notification':
      return modifier === 'uturn' ? _t('Faites demi-tour') : modifier && modifier !== 'straight' ? _t('Continuez {0}{1}', side, on) : _t('Continuez{0}', on);
    default:
      if (modifier === 'uturn') return _t('Faites demi-tour');
      if (modifier === 'straight') return _t('Continuez tout droit{0}', on);
      return side ? _t('Tournez {0}{1}', side, on) : _t('Continuez{0}', on);
  }
}

/** Flèche d'une manœuvre. */
export function maneuverArrow({ type, modifier }) {
  if (type === 'arrive') return '🏁';
  if (/roundabout|rotary/.test(type || '')) return '⟳';
  return { left: '←', 'sharp left': '↰', 'slight left': '↖', right: '→', 'sharp right': '↱', 'slight right': '↗', uturn: '⤺', straight: '↑' }[modifier] || '↑';
}

// ---------------------------------------------------------------- moteurs

async function fetchJson(url, signal, body = null) {
  const ctl = new AbortController();
  const stop = () => ctl.abort();
  signal?.addEventListener('abort', stop);
  const t = setTimeout(stop, TIMEOUT_MS);
  try {
    const res = await fetch(url, body
      ? { signal: ctl.signal, method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      : { signal: ctl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(t);
    signal?.removeEventListener('abort', stop);
  }
}

/** Options « Éviter… » proposées dans l'itinéraire : [clé, libellé court, explication]. */
export const AVOID_OPTIONS = [
  ['toll', _t('Péages'), _t('Évite les autoroutes à péage')],
  ['motorway', _t('Autoroutes'), _t('Évite autoroutes et voies express à chaussées séparées classées autoroute')],
  ['ferry', _t('Ferries et bacs'), _t('Évite les traversées en bateau (bacs de Loire, de Seine…)')],
  ['tunnel', _t('Tunnels'), _t('Évite les tunnels (matières dangereuses, gabarit, claustrophobie)')],
];
export const avoidCount = (avoid) => AVOID_OPTIONS.filter(([k]) => avoid?.[k]).length;

const ll = (p) => `${p.lon.toFixed(6)},${p.lat.toFixed(6)}`;

// Nom de rue d'une étape IGN : « Rue de Siam », « D 650 »…
// bdtopo-osrm renvoie le nom en texte (« RTE DE SAINT-RENAN », « N12 »), bdtopo-valhalla un objet BD TOPO,
// et parfois un bout de cet objet en texte JSON tronqué (« toroute des Estuaires", "nature": … ») : on n'en garde
// que les champs lisibles.
function ignAttrs(a) {
  const n = a?.name ?? a ?? {};
  if (typeof n !== 'string') return n || {};
  if (!/["{}]/.test(n)) return { nom_1_droite: n };
  const o = {};
  for (const [, k, v] of n.matchAll(/"(\w+)":\s*"([^"]*)"/g)) o[k] = v;
  return o;
}
export function ignName(a) {
  const n = ignAttrs(a);
  const s = n.nom_1_droite || n.nom_1_gauche || n.cpx_toponyme || n.cpx_toponyme_route_nommee || '';
  const num = n.cpx_numero || '';
  return s && num ? `${s} (${num})` : s || num;
}

async function ignRoute(from, to, { optimization = 'fastest', resource = 'bdtopo-osrm', noMotorway = false, avoid = {}, vias = [] } = {}, signal) {
  const p = new URLSearchParams({
    resource, profile: 'car', optimization, start: ll(from), end: ll(to),
    ...(vias.length ? { intermediates: vias.map(ll).join('|') } : {}),
    geometryFormat: 'geojson', getSteps: 'true', getBbox: 'false', distanceUnit: 'meter', timeUnit: 'second',
  });
  // Géoplateforme : pas de contrainte « péage » ; éviter les autoroutes évite aussi les péages
  const banned = [];
  if (noMotorway || avoid.motorway || avoid.toll) banned.push('autoroute');
  if (avoid.tunnel) banned.push('tunnel');
  const cons = banned.map((value) => ({ constraintType: 'banned', key: 'waytype', operator: '=', value }));
  if (cons.length) p.set('constraints', JSON.stringify(cons.length === 1 ? cons[0] : cons));
  const r = await fetchJson(`${IGN_ROUTE}?${p}`, signal);
  const coords = r?.geometry?.coordinates;
  if (!coords?.length) throw new Error('IGN : pas de tracé');
  const steps = [];
  for (const portion of r.portions || []) {
    for (const s of portion.steps || []) {
      const g = typeof s.geometry === 'object' ? s.geometry?.coordinates : null;
      const ins = s.instruction || {};
      const nature = ignAttrs(s.attributes).nature || '';
      steps.push({
        type: ins.type || 'turn', modifier: ins.modifier || '', exit: ins.exit || null,
        name: ignName(s.attributes), at: g?.[0] || null, distM: +s.distance || 0, durS: +s.duration || 0, classes: [],
        // chemins et routes empierrées (BD TOPO, bdtopo-valhalla seulement) : jamais dans un itinéraire proposé
        unpaved: /empierr|chemin|sentier/i.test(nature),
      });
    }
  }
  return { source: 'ign', coords, distM: +r.distance, durS: +r.duration, steps, tollKnown: false, ferryKnown: false };
}

// Le serveur de démonstration OSRM (profil voiture par défaut) refuse `annotations=maxspeed` et `exclude`
// (« InvalidQuery » / « Exclude flag combination is not supported ») et ne renvoie aucune classe
// (péage, autoroute, tunnel, ferry) : jusqu'en 0.5.8 chaque appel échouait et seul l'IGN répondait.
// On ne l'interroge donc que sans option « Éviter » (péages, autoroutes, ferries, tunnels : IGN seul).
export const OSRM_AVOIDS = ['toll', 'motorway', 'ferry', 'tunnel'];
async function osrmRoutes(from, to, signal, avoid = {}, vias = []) {
  if (OSRM_AVOIDS.some((k) => avoid[k])) throw new Error('OSRM : options « Éviter » non prises en charge');
  const url = `${OSRM}${[from, ...vias, to].map(ll).join(';')}?alternatives=${vias.length ? 'false' : '3'}&steps=true&overview=full&geometries=geojson`;
  const r = await fetchJson(url, signal);
  if (r?.code !== 'Ok' || !r.routes?.length) throw new Error(`OSRM : ${r?.code || 'pas de tracé'}`);
  return r.routes.map((rt) => {
    const steps = [];
    for (const leg of rt.legs || []) {
      for (const s of leg.steps || []) {
        const m = s.maneuver || {};
        const classes = [...new Set((s.intersections || []).flatMap((x) => x.classes || []))];
        steps.push({
          type: m.type, modifier: m.modifier || '', exit: m.exit || null,
          name: [s.name, s.ref].filter(Boolean).join(' · ') || s.destinations || '', ref: s.ref || '', at: m.location || null,
          distM: +s.distance || 0, durS: +s.duration || 0, classes, ferry: s.mode === 'ferry' || classes.includes('ferry'),
          tunnel: classes.includes('tunnel'),
        });
      }
    }
    // ni limitations de vitesse ni péages sur ce serveur : déduits de la vitesse moyenne des étapes
    return { source: 'osm', maxspeed: null, coords: rt.geometry.coordinates, distM: +rt.distance, durS: +rt.duration, steps, tollKnown: false, ferryKnown: true };
  });
}

// Valhalla (serveur FOSSGIS) : le seul moteur gratuit qui donne, tronçon par tronçon, les péages, les
// limitations de vitesse, autoroutes, tunnels, bacs et chemins (service trace_attributes sur son propre tracé),
// et qui sait éviter péages, autoroutes et bacs. Ses temps de parcours sont les plus proches de la réalité
// (Rennes → Paris : 3 h 40 ; OSRM 4 h, IGN 3 h 43).
export function decodePolyline6(str) {
  const out = [];
  let i = 0; let lat = 0; let lon = 0;
  const next = () => {
    let r = 0; let sh = 0; let b;
    do { b = str.charCodeAt(i++) - 63; r |= (b & 0x1f) << sh; sh += 5; } while (b >= 0x20);
    return r & 1 ? ~(r >> 1) : r >> 1;
  };
  while (i < str.length) { lat += next(); lon += next(); out.push([lon / 1e6, lat / 1e6]); }
  return out;
}

// Types de manœuvre Valhalla -> format OSRM (type, modifier) utilisé par les consignes et le guidage.
const VTYPE = {
  1: ['depart'], 2: ['depart'], 3: ['depart'], 4: ['arrive'], 5: ['arrive'], 6: ['arrive'],
  7: ['new name', 'straight'], 8: ['continue', 'straight'], 9: ['turn', 'slight right'], 10: ['turn', 'right'],
  11: ['turn', 'sharp right'], 12: ['turn', 'uturn'], 13: ['turn', 'uturn'], 14: ['turn', 'sharp left'],
  15: ['turn', 'left'], 16: ['turn', 'slight left'], 17: ['on ramp', 'straight'], 18: ['on ramp', 'right'],
  19: ['on ramp', 'left'], 20: ['off ramp', 'right'], 21: ['off ramp', 'left'], 22: ['fork', 'straight'],
  23: ['fork', 'slight right'], 24: ['fork', 'slight left'], 25: ['merge', 'straight'], 26: ['roundabout'],
  27: ['exit roundabout'], 28: ['notification', 'straight'], 29: ['notification', 'straight'],
  37: ['merge', 'slight right'], 38: ['merge', 'slight left'],
};

// Nom d'une voie : « Route de Saint-Renan · D 38 », sans les routes européennes (E 50) que Valhalla ajoute.
const vName = (names = []) => {
  const own = (names || []).filter((n) => !/^E\s?\d+$/.test(n));
  return (own.length ? own : names || []).join(' · ');
};

const VATTRS = ['edge.toll', 'edge.length', 'edge.speed_limit', 'edge.road_class', 'edge.tunnel', 'edge.use',
  'edge.unpaved', 'edge.begin_shape_index', 'edge.end_shape_index', 'edge.names'];

// Attributs de chaque segment du tracé d'une étape (leg) Valhalla : péage, limitation, classe…
async function valhallaEdges(shape, signal) {
  const r = await fetchJson(`${VALHALLA}/trace_attributes`, signal, {
    encoded_polyline: shape, shape_match: 'edge_walk', costing: 'auto', filters: { attributes: VATTRS, action: 'include' },
  });
  return r?.edges || [];
}

async function valhallaRoutes(from, to, signal, avoid = {}, vias = []) {
  const auto = { exclude_unpaved: true };
  if (avoid.toll) auto.use_tolls = 0;
  if (avoid.motorway) auto.use_highways = 0;
  if (avoid.ferry) auto.use_ferry = 0;
  const r = await fetchJson(`${VALHALLA}/route`, signal, {
    locations: [from, ...vias, to].map((p) => ({ lat: +p.lat.toFixed(6), lon: +p.lon.toFixed(6), type: 'break' })),
    costing: 'auto', costing_options: { auto }, alternates: vias.length ? 0 : 2,
    directions_options: { units: 'kilometers', language: 'fr-FR' },
  });
  const trips = [r?.trip, ...(r?.alternates || []).map((a) => a.trip)].filter((t) => t?.legs?.length);
  if (!trips.length) throw new Error(`Valhalla : ${r?.error || 'pas de tracé'}`);
  return Promise.all(trips.map(async (trip) => {
    const coords = [];
    const steps = [];
    const maxspeed = [];
    const seg = []; // par segment : { toll, mw, tunnel, ferry, unpaved }
    for (const leg of trip.legs) {
      const off = coords.length ? coords.length - 1 : 0;
      const pts = decodePolyline6(leg.shape);
      coords.push(...(off ? pts.slice(1) : pts));
      const edges = await valhallaEdges(leg.shape, signal).catch(() => []);
      for (let i = 0; i < pts.length - 1; i++) { maxspeed[off + i] = null; seg[off + i] = null; }
      for (const e of edges) {
        const info = { toll: !!e.toll, mw: e.road_class === 'motorway', tunnel: !!e.tunnel, ferry: e.use === 'ferry', unpaved: !!e.unpaved,
          name: (e.names || []).find((n) => !/^E\s?\d+$/.test(n)) || '' };
        for (let i = e.begin_shape_index; i < e.end_shape_index; i++) { maxspeed[off + i] = e.speed_limit || null; seg[off + i] = info; }
      }
      for (const m of leg.maneuvers || []) {
        const [type, modifier = ''] = VTYPE[m.type] || ['turn', 'straight'];
        const i = off + (m.begin_shape_index || 0);
        const prev = steps[steps.length - 1];
        if (type === 'exit roundabout' && prev) { // la sortie est déjà dite à l'entrée du rond-point
          prev.distM += (m.length || 0) * 1000;
          prev.durS += m.time || 0;
          prev.vi[1] = off + (m.end_shape_index || 0);
          if (!prev.name) prev.name = vName(m.street_names);
          continue;
        }
        steps.push({
          type, modifier, exit: m.roundabout_exit_count || null,
          name: vName(m.street_names || m.begin_street_names), at: coords[i] || null,
          distM: (m.length || 0) * 1000, durS: m.time || 0, classes: [], vi: [i, off + (m.end_shape_index || 0)],
        });
      }
    }
    // classes des étapes d'après leurs segments (péage, autoroute, tunnel, bac, chemin)
    const cum = cumulative(coords);
    for (const s of steps) {
      const km = { toll: 0, mw: 0, tunnel: 0, ferry: 0, unpaved: 0 };
      const names = new Map();
      let tot = 0;
      for (let i = s.vi[0]; i < s.vi[1]; i++) {
        const d = cum[i + 1] - cum[i];
        tot += d;
        for (const k in km) if (seg[i]?.[k]) km[k] += d;
        if (seg[i]?.name) names.set(seg[i].name, (names.get(seg[i].name) || 0) + d);
      }
      // autoroute nommée seulement « E 50 » dans la manœuvre : on prend le nom de ses tronçons (« A 11 »)
      if (!s.name || /^E\s?\d+( · E\s?\d+)*$/.test(s.name)) {
        const best = [...names].sort((a, b) => b[1] - a[1])[0];
        if (best) s.name = best[0];
      }
      const major = (k) => tot > 0 && km[k] / tot >= 0.5;
      if (major('toll')) s.classes.push('toll');
      if (major('mw')) s.classes.push('motorway');
      if (major('tunnel')) { s.classes.push('tunnel'); s.tunnel = true; }
      if (major('ferry')) { s.classes.push('ferry'); s.ferry = true; }
      if (km.unpaved > 50) s.unpaved = true;
      delete s.vi;
    }
    // kilomètres exacts, segment par segment (les étapes peuvent mêler péage et voie gratuite)
    const mix = { tollKm: 0, motorwayKm: 0, tunnelKm: 0, ferryKm: 0, unpavedKm: 0 };
    const keyOf = { toll: 'tollKm', mw: 'motorwayKm', tunnel: 'tunnelKm', ferry: 'ferryKm', unpaved: 'unpavedKm' };
    for (let i = 0; i < seg.length; i++) for (const k in keyOf) if (seg[i]?.[k]) mix[keyOf[k]] += (cum[i + 1] - cum[i]) / 1000;
    const known = seg.filter(Boolean).length >= seg.length * 0.9;
    return {
      source: 'valhalla', coords, distM: (trip.summary?.length || 0) * 1000, durS: trip.summary?.time || 0, steps,
      maxspeed: known ? maxspeed : null, seg: known ? seg : null, mix: known ? mix : null, tollKnown: known, ferryKnown: known,
    };
  }));
}

// Péages et limitations de vitesse d'un tracé OSRM ou IGN, empruntés au tracé Valhalla qui le recouvre :
// chaque segment prend les attributs du segment Valhalla le plus proche (à moins de 25 m).
function borrowAttrs(route, refs) {
  refs = refs.filter((v) => v.seg);
  if (!refs.length || route.source === 'valhalla') return;
  const c = route.coords;
  const cum = route.cum || cumulative(c);
  const maxspeed = new Array(Math.max(0, c.length - 1)).fill(null);
  let tollM = 0; let matched = 0;
  for (let i = 0; i < c.length - 1; i++) {
    const p = [(c[i][0] + c[i + 1][0]) / 2, (c[i][1] + c[i + 1][1]) / 2];
    let best = null;
    for (const v of refs) {
      const g = segGrid(v);
      const x = Math.floor(p[0] / GRID); const y = Math.floor(p[1] / GRID);
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          for (const j of g.get(`${x + dx},${y + dy}`) || []) {
            const d = project(p, v.coords[j - 1], v.coords[j]).d;
            if (d < 25 && (!best || d < best.d)) best = { d, v, j: j - 1 };
          }
        }
      }
    }
    const len = cum[i + 1] - cum[i];
    if (!best) continue;
    matched += len;
    maxspeed[i] = best.v.maxspeed?.[best.j] ?? null;
    if (best.v.seg[best.j]?.toll) tollM += len;
  }
  const total = cum[cum.length - 1] || 1;
  if (matched / total < 0.6) return; // tracé trop différent : on ne devine pas
  route.maxspeed = maxspeed;
  route.borrowedTollKm = tollM / 1000;
  route.tollKnown = true;
}

// ---------------------------------------------------------------- enrichissement

// Raccroche chaque manœuvre à son point sur le tracé (index i, distance depuis le début).
function anchorSteps(route) {
  const { coords, cum } = route;
  let from = 0;
  let acc = 0;
  for (const s of route.steps) {
    if (s.at) {
      let best = from;
      let bd = Infinity;
      for (let i = from; i < coords.length; i++) {
        const d = Math.abs(coords[i][0] - s.at[0]) + Math.abs(coords[i][1] - s.at[1]);
        if (d < bd) { bd = d; best = i; }
        if (bd < 1e-7) break;
        if (cum[i] - cum[from] > Math.max(3000, s.distM * 3 + 500) && bd < 0.001) break;
      }
      s.i = best;
      from = best;
    } else s.i = from;
    s.alongM = route.cum[s.i] ?? acc;
    acc += s.distM;
    // « R XAVIER GRALL » (BD TOPO) → « Rue Xavier Grall », « N 12 » → « N12 »
    s.name = prettyRoadName(s.name);
    s.text = maneuverText(s, { last: s === route.steps[route.steps.length - 1] });
  }
}

// Kilomètres par type de voie, d'après les classes OSRM ou la vitesse moyenne des étapes.
// « Voie rapide » (fastKm) : autoroute ou 2×2 voies type N12 / N165, reconnue à sa vitesse moyenne
// (≥ 80 km/h de moyenne sur l'étape, une route bidirectionnelle à 80 km/h tourne autour de 65-70) ;
// c'est elle qui compte pour le risque d'accident, quelle que soit la source du tracé.
const MOTORWAY_REF = /(^|[\s·(])A\s?\d+\b|^autoroute\b/i;
function roadMix(route) {
  let motorway = 0; let fast = 0; let toll = 0; let urban = 0; let rural = 0; let ferry = 0; let tunnel = 0; let unpaved = 0;
  for (const s of route.steps) {
    const km = s.distM / 1000;
    if (s.ferry) ferry += km;
    if (s.tunnel) tunnel += km;
    if (s.unpaved) unpaved += km;
    const kmh = s.durS > 0 ? (s.distM / s.durS) * 3.6 : 50;
    // autoroute : classe OSRM si le serveur la donne, sinon référence « A 84 » / nom « Autoroute des Estuaires »
    // (avant : toute étape IGN à plus de 95 km/h, si bien que la N165 passait pour une autoroute)
    const isMw = s.classes.includes('motorway') || MOTORWAY_REF.test(s.ref || '') || MOTORWAY_REF.test(s.name || '');
    if (s.classes.includes('toll')) toll += km;
    if (isMw) motorway += km;
    if (isMw || kmh >= 80) fast += km;
    else if (kmh < 55) urban += km;
    else rural += km;
  }
  Object.assign(route, { motorwayKm: motorway, fastKm: fast, tollKm: toll, urbanKm: urban, ruralKm: rural, ferryKm: ferry, tunnelKm: tunnel, unpavedKm: unpaved });
  if (route.mix) Object.assign(route, route.mix); // Valhalla : kilomètres segment par segment
  else if (route.tollKnown && route.borrowedTollKm != null) route.tollKm = route.borrowedTollKm;
}

// Trafic estimé selon le jour et l'heure (heures de pointe en ville, départs en week-end sur les axes).
export function trafficFactor(when, kmh) {
  const d = when.getDay();
  const h = when.getHours() + when.getMinutes() / 60;
  const weekday = d >= 1 && d <= 5;
  const fast = kmh >= 85;
  const urban = kmh < 55;
  let f = 1;
  if (weekday && ((h >= 7.25 && h < 9.25) || (h >= 16.5 && h < 19))) f = urban ? 1.35 : fast ? 1.06 : 1.15;
  else if (weekday && h >= 12 && h < 14) f = urban ? 1.1 : 1;
  else if (h >= 22 || h < 6) f = urban ? 0.9 : 0.97;
  if (d === 5 && h >= 15 && h < 20 && fast) f = Math.max(f, 1.1); // vendredi soir
  if (d === 0 && h >= 16 && h < 21 && fast) f = Math.max(f, 1.08); // retours du dimanche
  return f;
}

function applyTraffic(route, when) {
  let t = 0;
  let slow = 0;
  for (const s of route.steps) {
    const kmh = s.durS > 0 ? (s.distM / s.durS) * 3.6 : 50;
    const f = trafficFactor(new Date(when.getTime() + t * 1000), kmh);
    s.trafficDurS = s.durS * f;
    t += s.trafficDurS;
    if (f > 1.1) slow += s.distM;
  }
  if (!route.steps.length) t = route.durS * trafficFactor(when, (route.distM / Math.max(1, route.durS)) * 3.6);
  route.trafficDurS = t;
  route.stopGo = route.distM ? slow / route.distM : 0;
}

// Événements routiers sur le tracé : retard ajouté et pénalité de risque.
// Retard en minutes selon la gravité 1 (gêne) / 2 / 3 (bloquant). Une fermeture signalée par Bison Futé
// s'accompagne d'une déviation : on compte le détour, pas une attente d'une heure.
export const EVENT_DELAY_MIN = { bouchon: [3, 8, 15], accident: [5, 12, 25], travaux: [1, 3, 6], fermeture: [3, 8, 15], autre: [1, 2, 4] };
const EVENT_NEAR_M = 80; // distance max au tracé
const EVENT_SAME_M = 1500; // événements plus proches que ça le long du tracé : un seul chantier, un seul retard

export const eventDelayS = (e) => (EVENT_DELAY_MIN[e.kind] || EVENT_DELAY_MIN.autre)[Math.min(3, Math.max(1, e.severity | 0 || 1)) - 1] * 60;

// Secondes écoulées depuis le départ quand on passe à `m` mètres (temps des étapes, trafic compris).
function timeAtM(route, m) {
  let t = 0;
  for (const s of route.steps || []) {
    const d = s.trafficDurS ?? s.durS ?? 0;
    const a = s.alongM ?? 0;
    if (m <= a + s.distM) return t + (s.distM > 0 ? d * Math.max(0, (m - a) / s.distM) : 0);
    t += d;
  }
  return route.steps?.length ? t : (route.trafficDurS || route.durS || 0) * (m / Math.max(1, route.distM));
}

/**
 * Événements routiers qui concernent le tracé, dans le sens de circulation et au moment où l'on y passe.
 * Ajoute leur retard à route.trafficDurS (une seule fois par chantier) ; renvoie les retenus dans route.events.
 * `when` : heure de départ. Utilisé au calcul (planCar) et pendant le guidage (carguide.js).
 */
export function applyEvents(route, events, when = new Date()) {
  route.events = [];
  if (!events?.length || !route.coords?.length) return route;
  const cum = route.cum || cumulative(route.coords);
  const total = cum[cum.length - 1];
  const n = Math.min(600, Math.max(50, Math.round(total / 150)));
  const pts = sample(route.coords, cum, n);
  const stepM = total / Math.max(1, n - 1);
  const bb = bboxOf(route.coords, 0.002);
  const hitAt = (p) => { // distance (m) depuis le départ du point du tracé le plus proche de p, ou null
    let best = null;
    for (let k = 1; k < pts.length; k++) {
      const r = project(p, pts[k - 1], pts[k]);
      if (r.d < EVENT_NEAR_M && (!best || r.d < best.d)) best = { d: r.d, m: (k - 1 + r.t) * stepM };
    }
    return best?.m ?? null;
  };
  const t0 = when.getTime();
  const hits = [];
  for (const e of events) {
    if (e.lon < bb[0] || e.lon > bb[2] || e.lat < bb[1] || e.lat > bb[3]) continue;
    let atM = hitAt([e.lon, e.lat]);
    const line = Array.isArray(e.line) && e.line.length === 2 ? e.line : null;
    if (line) {
      const a = hitAt(line[0]);
      const b = hitAt(line[1]);
      // l'événement est donné dans son sens de circulation : de l'autre côté d'une 2×2 voies, il ne nous gêne pas
      if (a != null && b != null) {
        if (b < a - 50) continue;
        atM = a;
      } else atM ??= a ?? b;
    }
    if (atM == null) continue;
    // déjà terminé (ou pas encore commencé) quand on arrivera à cet endroit
    const passAt = t0 + timeAtM(route, atM) * 1000;
    if (e.until && e.until * 1000 < passAt) continue;
    if (e.since && e.since * 1000 > passAt + 15 * 60000) continue;
    hits.push({ e, atM, delay: eventDelayS(e) });
  }
  hits.sort((x, y) => x.atM - y.atM);
  let groupEnd = -Infinity;
  let groupMax = 0;
  let extra = 0;
  for (const h of hits) {
    if (h.atM > groupEnd) { extra += groupMax; groupMax = 0; }
    groupEnd = h.atM + EVENT_SAME_M;
    groupMax = Math.max(groupMax, h.delay);
    route.events.push(h.e);
    if (h.e.kind === 'fermeture' && (h.e.severity | 0) >= 3) route.closed = true;
  }
  extra += groupMax;
  route.eventDelayS = extra;
  route.trafficDurS = (route.trafficDurS || 0) + extra;
  return route;
}

// Risque d'accident relatif : tués+blessés par km parcouru, d'après les ordres de grandeur de l'ONISR
// (autoroutes ~3 fois plus sûres que les routes bidirectionnelles hors agglomération), plus les
// accidents signalés sur le tracé.
function applyRisk(route) {
  route.risk = route.fastKm * 0.35 + route.ruralKm * 1.0 + route.urbanKm * 0.8
    + route.events.filter((e) => e.kind === 'accident').length * 5;
}

async function applyElevation(route, signal) {
  try {
    const pts = sample(route.coords, route.cum, Math.min(150, Math.max(20, Math.round(route.distM / 400))));
    const p = new URLSearchParams({
      lon: pts.map((x) => x[0].toFixed(5)).join('|'), lat: pts.map((x) => x[1].toFixed(5)).join('|'),
      resource: 'ign_rge_alti_wld', delimiter: '|', indent: 'false', measures: 'false', zonly: 'true', profile_mode: 'simple', sampling: String(pts.length),
    });
    const r = await fetchJson(`${IGN_ALTI}?${p}`, signal);
    const zs = (r?.elevations || []).map((e) => (typeof e === 'number' ? e : e?.z)).filter((z) => Number.isFinite(z) && z > -100);
    if (zs.length < 2) return;
    let gain = 0; let loss = 0;
    for (let k = 1; k < zs.length; k++) { const d = zs[k] - zs[k - 1]; if (d > 0) gain += d; else loss -= d; }
    route.gainM = Math.round(gain);
    route.lossM = Math.round(loss);
    route.profile = zs;
  } catch { /* pas de dénivelé : le coût l'ignore */ }
}

// Index spatial des segments d'un tracé complet (cases de ~0,004°), gardé tant que le tracé vit.
const GRID = 0.004;
const grids = new WeakMap();
function segGrid(route) {
  let g = grids.get(route);
  if (g) return g;
  g = new Map();
  const c = route.coords;
  for (let i = 1; i < c.length; i++) {
    const x0 = Math.floor(Math.min(c[i - 1][0], c[i][0]) / GRID); const x1 = Math.floor(Math.max(c[i - 1][0], c[i][0]) / GRID);
    const y0 = Math.floor(Math.min(c[i - 1][1], c[i][1]) / GRID); const y1 = Math.floor(Math.max(c[i - 1][1], c[i][1]) / GRID);
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        const k = `${x},${y}`;
        if (!g.has(k)) g.set(k, []);
        g.get(k).push(i);
      }
    }
  }
  grids.set(route, g);
  return g;
}

/** Part (0..1) du tracé `a` qui suit le tracé `b` à moins de `tol` m (un point tous les ~250 m). */
export function overlap(a, b, tol = 60) {
  const cumA = a.cum || cumulative(a.coords);
  const n = Math.min(800, Math.max(20, Math.round(cumA[cumA.length - 1] / 250)));
  const pts = sample(a.coords, cumA, n);
  const g = segGrid(b);
  const c = b.coords;
  let hit = 0;
  for (const p of pts) {
    const x = Math.floor(p[0] / GRID); const y = Math.floor(p[1] / GRID);
    let ok = false;
    for (let dx = -1; dx <= 1 && !ok; dx++) {
      for (let dy = -1; dy <= 1 && !ok; dy++) {
        for (const i of g.get(`${x + dx},${y + dy}`) || []) if (project(p, c[i - 1], c[i]).d < tol) { ok = true; break; }
      }
    }
    if (ok) hit++;
  }
  return hit / pts.length;
}

// Deux tracés quasi identiques ? (95 % de chacun le long de l'autre, distances voisines). L'ancienne version
// comparait à 200 points de l'autre tracé : sur 400 km, les cordes coupaient les virages de plus de 120 m et deux
// tracés identiques (IGN « le plus rapide » et « sans autoroute ») s'affichaient comme deux variantes.
export function similar(a, b) {
  if (Math.abs(a.distM - b.distM) / Math.max(a.distM, b.distM) > 0.08) return false;
  return overlap(a, b) >= 0.95 && overlap(b, a) >= 0.95;
}

// Une variante doit rester raisonnable face au plus rapide : un itinéraire « le plus court » qui traverse le
// centre de Brest et prend un chemin empierré pour gagner 30 km sur 400 n'en est pas un. Marge de temps admise
// au-delà du plus rapide (trafic et événements compris) : 15 % + 4 min ; 35 % + 6 min pour « sans autoroute »
// quand le plus rapide en prend vraiment (le choix d'éviter les autoroutes a un prix connu d'avance).
export function reasonable(r, best) {
  if (r === best) return true;
  if ((r.unpavedKm || 0) >= 0.2) return false;
  const loose = r.kind === 'nomotorway' && best.motorwayKm >= 5 && r.motorwayKm < 1;
  const [k, plusMin] = loose ? [1.35, 6] : [1.15, 4];
  return r.trafficDurS <= best.trafficDurS * k + plusMin * 60;
}

// ---------------------------------------------------------------- calcul

/** Prépare un tracé brut (enrichissement sans réseau : consignes, types de voie, trafic estimé). */
// Jeune permis (permis probatoire) : 110 au lieu de 130, 100 au lieu de 110, 80 au lieu de 90.
export function youngLimit(limit) {
  if (!limit) return limit;
  if (limit >= 130) return 110;
  if (limit >= 110) return 100;
  if (limit >= 90) return 80;
  return limit;
}

/** Limitation de vitesse (km/h) au segment i du tracé, ou null si inconnue. */
export function limitAt(route, i, young = false) {
  const v = route.maxspeed?.[Math.max(0, Math.min(i, (route.maxspeed?.length || 1) - 1))] ?? null;
  return young ? youngLimit(v) : v;
}

// Temps de parcours recalculés avec les vitesses jeune permis : limitation OSM de l'étape si connue,
// sinon déduite de la vitesse moyenne (≥ 100 km/h : autoroute à 130 ; 85-100 : voie express à 110 ;
// 70-85 : route à 90).
function applyYoung(route) {
  const steps = route.steps;
  steps.forEach((s, k) => {
    if (!(s.durS > 0) || !(s.distM > 0)) return;
    const kmh = (s.distM / s.durS) * 3.6;
    let limit = null;
    if (route.maxspeed) {
      const end = steps[k + 1]?.i ?? route.coords.length - 1;
      const counts = new Map();
      for (let i = s.i ?? 0; i < end; i++) { const v = route.maxspeed[i]; if (v) counts.set(v, (counts.get(v) || 0) + 1); }
      limit = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || null;
    }
    if (!limit) limit = kmh >= 100 ? 130 : kmh >= 85 ? 110 : kmh >= 70 ? 90 : null;
    const yl = youngLimit(limit);
    if (!limit || yl >= limit) return;
    const newKmh = Math.min(kmh, yl * 0.95); // on roule un peu sous la limite en moyenne
    s.durS = (s.distM / (newKmh / 3.6));
  });
  route.durS = steps.reduce((n, s) => n + s.durS, 0) || route.durS;
}

export function prepare(raw, when, { young = false } = {}) {
  const route = { ...raw, steps: raw.steps.map((st) => ({ ...st })) }; // le tracé brut reste intact (préparé plusieurs fois)
  route.cum = cumulative(route.coords);
  if (!route.distM) route.distM = route.cum[route.cum.length - 1];
  anchorSteps(route);
  roadMix(route);
  if (young) { applyYoung(route); route.young = true; }
  applyTraffic(route, when);
  route.events = [];
  applyRisk(route);
  return route;
}

/** Un seul itinéraire, le plus rapide (recalcul pendant le guidage). */
export async function fastestRoute(from, to, when = new Date(), signal, avoid = {}, vias = []) {
  const young = !!avoid.young;
  const pick = (l) => l.find((r) => respects(prepareQuick(r), avoid)) || Promise.reject(new Error('options'));
  const tries = [
    () => valhallaRoutes(from, to, signal, avoid, vias).then(pick),
    () => osrmRoutes(from, to, signal, avoid, vias).then(pick),
    () => ignRoute(from, to, { avoid, vias }, signal),
  ];
  let last;
  for (const t of tries) {
    try { return prepare(await t(), when, { young }); } catch (e) { last = e; if (signal?.aborted) throw e; }
  }
  throw last;
}

// Durées d'un tracé brut multipliées par k (mise à l'échelle d'un moteur sur un autre).
function scaleRaw(raw, k) {
  return { ...raw, durS: raw.durS * k, steps: raw.steps.map((st) => ({ ...st, durS: st.durS * k })) };
}

// Un tracé respecte-t-il les options ? (péages, autoroutes et tunnels connus avec Valhalla, ou empruntés à lui)
function prepareQuick(raw) { const r = { ...raw }; roadMix(r); return r; }
export function respects(r, avoid = {}) {
  if (avoid.toll && r.tollKm >= 0.3) return false;
  if (avoid.motorway && r.tollKnown && r.motorwayKm >= 0.5) return false;
  if (avoid.ferry && r.ferryKm > 0) return false;
  if (avoid.tunnel && r.tunnelKm > 0) return false;
  return true;
}

export async function planCar({ from, to, when = new Date(), car = null, prices = null, passengers = 1, avoid = {}, vias = [], signal } = {}) {
  await loadRoadModules();
  const errors = [];
  const noMw = avoid.motorway || avoid.toll;
  const tasks = [
    ['valhalla', valhallaRoutes(from, to, signal, avoid, vias)],
    ['osm', osrmRoutes(from, to, signal, avoid, vias)],
    ['fastest', ignRoute(from, to, { avoid, vias }, signal)],
    // sans autoroute : variante utile seulement si les autoroutes ne sont pas déjà évitées
    ['nomotorway', noMw ? Promise.reject(new Error('déjà sans autoroute')) : ignRoute(from, to, { noMotorway: true, avoid, vias }, signal)],
    ['shortest', ignRoute(from, to, { optimization: 'shortest', resource: 'bdtopo-valhalla', avoid, vias }, signal)],
  ];
  const settled = await Promise.allSettled(tasks.map(([, p]) => p));
  const byKind = {};
  settled.forEach((s, k) => {
    if (s.status === 'fulfilled') byKind[tasks[k][0]] = s.value;
    else errors.push(`${tasks[k][0]} : ${s.reason?.message || s.reason}`);
  });
  if (signal?.aborted) throw new DOMException('Annulé', 'AbortError');
  // ordre de préférence : Valhalla (péages, limitations, temps réalistes), OSRM, puis les variantes IGN
  const order = [];
  const val = byKind.valhalla || [];
  const osm = byKind.osm || [];
  if (val[0]) order.push({ raw: val[0], kind: 'fastest' });
  if (osm[0]) order.push({ raw: osm[0], kind: 'fastest' });
  if (byKind.fastest) order.push({ raw: byKind.fastest, kind: 'fastest' });
  if (byKind.nomotorway) order.push({ raw: byKind.nomotorway, kind: 'nomotorway' });
  if (byKind.shortest) order.push({ raw: byKind.shortest, kind: 'shortest' });
  for (const alt of [...val.slice(1), ...osm.slice(1)]) order.push({ raw: alt, kind: 'alt' });

  // péages et limitations de vitesse des tracés OSRM / IGN, d'après les tracés Valhalla qui les recouvrent
  for (const { raw } of order) borrowAttrs(raw, val);
  let prepared = order.map(({ raw, kind }) => ({ raw, kind, r: prepare(raw, when, { young: !!avoid.young }) }));
  // Chaque moteur a son idée des vitesses (OSRM compte ~9 % de plus que Valhalla sur Plouzané → Cherbourg,
  // par le même tracé) : les durées OSRM et IGN sont ramenées à l'échelle Valhalla, d'après les tracés
  // identiques, pour comparer les variantes entre elles et pas les moteurs.
  const vals = prepared.filter((x) => x.r.source === 'valhalla').map((x) => x.r);
  for (const src of ['osm', 'ign']) {
    const ratios = prepared.filter((x) => x.r.source === src)
      .flatMap((x) => vals.filter((v) => similar(v, x.r)).map((v) => v.durS / Math.max(1, x.r.durS)));
    if (!ratios.length) continue;
    const k = ratios.sort((a, b) => a - b)[Math.floor(ratios.length / 2)];
    prepared = prepared.map((x) => (x.r.source === src
      ? { ...x, r: prepare(scaleRaw(x.raw, k), when, { young: !!avoid.young }) } : x));
  }

  const cands = [];
  for (const { r, kind } of prepared) {
    r.kind = kind;
    if (!respects(r, avoid)) continue;
    // même tracé : on garde le premier (consignes OSRM, plus complètes) mais on retient « sans autoroute »
    const dup = cands.find((o) => similar(o, r));
    if (dup) {
      if (kind === 'nomotorway' && dup.kind === 'alt' && dup.motorwayKm < 1) dup.kind = 'nomotorway';
      continue;
    }
    cands.push(r);
  }
  if (!cands.length) throw Object.assign(new Error('Aucun itinéraire voiture'), { errors, avoided: avoidCount(avoid) > 0 });

  // événements routiers et dénivelé, en parallèle
  const bbox = bboxOf(cands.flatMap((r) => [r.coords[0], r.coords[r.coords.length - 1], ...sample(r.coords, r.cum, 20)]), 0.05);
  const [events] = await Promise.all([
    roadEvents(bbox).catch(() => []),
    ...cands.map((r) => applyElevation(r, signal)),
  ]);
  for (const r of cands) { applyEvents(r, events, when); applyRisk(r); }
  const routes = keepReasonable(cands).slice(0, MAX_ROUTES);
  score(routes, { car, prices, passengers });
  return { routes, errors, events };
}

/** Variantes raisonnables face au plus rapide (hors routes fermées), dans l'ordre de départ. */
export function keepReasonable(routes) {
  const open = routes.filter((r) => !r.closed && !((r.unpavedKm || 0) >= 0.2));
  const pool = open.length ? open : routes;
  const best = pool.reduce((a, b) => (b.trafficDurS < a.trafficDurS ? b : a));
  const kept = routes.filter((r) => reasonable(r, best));
  return kept.length ? kept : [best];
}

// Coût, note globale et étiquettes (« Recommandé », « Le plus rapide »…).
export function score(routes, { car, prices, passengers }) {
  for (const r of routes) {
    r.cost = tripCost(car, prices, r, passengers);
  }
  const minRisk = Math.min(...routes.map((r) => r.risk / Math.max(1, r.distM / 1000)));
  for (const r of routes) {
    const relRisk = r.risk / Math.max(1, r.distM / 1000) / Math.max(0.01, minRisk) - 1;
    // minutes équivalentes : temps + coût (1 € ≈ 4 min) + risque (jusqu'à 10 min) + route fermée
    r.score = r.trafficDurS / 60 + r.cost.eur * 4 + Math.min(10, relRisk * 6) + (r.closed ? 120 : 0) + (r.gainM || 0) / 200;
    r.tags = [];
  }
  const by = (f, list = routes) => list.reduce((a, b) => (f(b) < f(a) ? b : a));
  // « Recommandé » : jamais plus de 10 % (+ 3 min) au-dessus du plus rapide, quel que soit le gain en euros
  // ou en risque ; sinon un trajet plus court mais bien plus lent (centre-ville, petites routes) passait devant.
  const open = routes.filter((r) => !r.closed);
  const fastest = by((r) => r.trafficDurS, open.length ? open : routes);
  const near = routes.filter((r) => r === fastest || (!r.closed && r.trafficDurS <= fastest.trafficDurS * 1.1 + 180));
  by((r) => r.score, near).tags.push(_t('Recommandé'));
  if (routes.length > 1) {
    by((r) => r.trafficDurS).tags.push(_t('Le plus rapide'));
    by((r) => r.distM).tags.push(_t('Le plus court'));
    by((r) => r.cost.eur).tags.push(_t('Le moins cher'));
    const safest = by((r) => r.risk / Math.max(1, r.distM));
    if (!safest.tags.includes(_t('Recommandé'))) safest.tags.push(_t('Le plus sûr'));
  }
  for (const r of routes) {
    if (r.kind === 'nomotorway' || (r.motorwayKm < 0.5 && routes.some((o) => o.motorwayKm >= 5))) r.tags.push(_t('Sans autoroute'));
    if (r.tollKm < 0.5 && routes.some((o) => o.tollKm >= 1)) r.tags.push(_t('Sans péage'));
    if (r.ferryKm > 0) r.tags.push(_t('⛴ Traversée en bateau'));
    r.label = r.tags[0] || _t('Variante');
  }
  routes.sort((a, b) => a.score - b.score);
  return routes;
}

/** Principales routes empruntées (« via N12, D712 »), pour distinguer les variantes. */
export function viaLabel(route, n = 3) {
  const km = new Map();
  for (const s of route.steps) {
    // routes européennes (E 50…) ignorées : Valhalla les donne en plus de la N 12
    const ref = (s.name.match(/\b([ANDMC]\s?\d+[a-z]?)\b/) || [])[1]?.replace(/\s/, '');
    const key = ref || s.name;
    if (!key) continue;
    km.set(key, (km.get(key) || 0) + s.distM);
  }
  return [...km.entries()].filter(([, m]) => m > 1500).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => k).join(', ');
}

/**
 * Point où poser la bulle de durée d'un itinéraire : le plus éloigné des autres tracés,
 * entre 15 % et 85 % du trajet (là où les variantes se séparent).
 */
export function labelPoint(route, others) {
  const pts = sample(route.coords, route.cum, 40).slice(6, 35);
  if (!others.length) return pts[Math.floor(pts.length / 2)];
  const ref = others.map((o) => sample(o.coords, o.cum || cumulative(o.coords), 120));
  let best = pts[Math.floor(pts.length / 2)];
  let bd = -1;
  for (const p of pts) {
    let d = Infinity;
    for (const r of ref) for (let k = 1; k < r.length; k++) d = Math.min(d, project(p, r[k - 1], r[k]).d);
    if (!ref.length) d = 0;
    if (d > bd + 1) { bd = d; best = p; }
  }
  return best;
}
