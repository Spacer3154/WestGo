// Stations-service et leurs prix, d'après le flux officiel « Prix des carburants en France – flux
// instantané v2 » (data.economie.gouv.fr, API Opendatasoft, sans clé, mis à jour toutes les 10 min).
//
// stationsNear({ lat, lon }, km)      -> stations à moins de `km` km
// stationsAlong(route, fuel, maxKm)   -> stations à moins de maxKm du tracé d'un itinéraire voiture,
//                                        les moins chères d'abord, avec leur position sur le trajet
// withNames(stations)                 -> complète `name` (enseigne : E.Leclerc, TotalEnergies…) d'après
//                                        OpenStreetMap, le flux officiel ne donnant pas le nom des stations

import { sample, project } from './carroute.js';

const API = 'https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets/prix-des-carburants-en-france-flux-instantane-v2/records';
export const SOURCE_URL = 'https://www.prix-carburants.gouv.fr/';

// carburant de l'app -> préfixe des champs du flux
export const FIELD = { gazole: 'gazole', e10: 'e10', sp95: 'sp95', sp98: 'sp98', e85: 'e85', gpl: 'gplc' };
export const FUEL_LABEL = { gazole: 'Gazole', e10: 'SP95-E10', sp95: 'SP95', sp98: 'SP98', e85: 'E85', gpl: 'GPL' };

const cache = new Map(); // requête -> { at, data }
const TTL = 10 * 60 * 1000;

async function query(params) {
  const key = params.toString();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.data;
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 10000);
  try {
    const res = await fetch(`${API}?${params}`, { signal: ctl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = ((await res.json())?.results || []).map(normalize).filter(Boolean);
    cache.set(key, { at: Date.now(), data });
    return data;
  } finally { clearTimeout(t); }
}

function num(v) {
  let x = Number(v);
  if (!Number.isFinite(x) || x <= 0) return null;
  if (x > 20) x /= 1000; // millièmes d'euro dans certains exports
  return x > 0.3 && x < 5 ? Math.round(x * 1000) / 1000 : null;
}

const cap = (s) => String(s || '').toLowerCase().replace(/(^|[\s'-])\p{L}/gu, (m) => m.toUpperCase());

function normalize(r) {
  const g = r.geom || r.geo_point || {};
  let lat = Number(g.lat ?? g[0]);
  let lon = Number(g.lon ?? g[1]);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) { lat = Number(r.latitude) / 100000; lon = Number(r.longitude) / 100000; }
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || !lat) return null;
  const prices = {};
  const updated = {};
  for (const [k, f] of Object.entries(FIELD)) {
    const p = num(r[`${f}_prix`]);
    if (p) { prices[k] = p; updated[k] = r[`${f}_maj`] || null; }
  }
  const services = Array.isArray(r.services_service) ? r.services_service : typeof r.services_service === 'string' ? r.services_service.split('//') : [];
  return {
    id: String(r.id ?? `${lat},${lon}`), lat, lon,
    address: cap(r.adresse), city: cap(r.ville), cp: r.cp || '',
    prices, updated, h24: /oui/i.test(r.horaires_automate_24_24 || ''),
    services: services.map((s) => s.trim()).filter(Boolean),
    missing: (Array.isArray(r.carburants_indisponibles) ? r.carburants_indisponibles : String(r.carburants_indisponibles || '').split(/[;,]/)).map((s) => s.trim()).filter(Boolean),
  };
}

const SELECT = 'id,adresse,ville,cp,geom,horaires_automate_24_24,services_service,carburants_indisponibles,'
  + Object.values(FIELD).map((f) => `${f}_prix,${f}_maj`).join(',');

/** Stations à moins de `km` km de `p` (100 au plus, les plus proches d'abord). */
export function stationsNear(p, km = 8) {
  const params = new URLSearchParams({
    select: SELECT, limit: '100',
    where: `within_distance(geom, geom'POINT(${p.lon.toFixed(4)} ${p.lat.toFixed(4)})', ${km}km)`,
    order_by: `distance(geom, geom'POINT(${p.lon.toFixed(4)} ${p.lat.toFixed(4)})')`,
  });
  return query(params);
}

/**
 * Stations à moins de `maxKm` du tracé (route = { coords, cum, distM }) qui vendent `fuel`,
 * triées par prix : [{ ...station, price, alongM (position sur le trajet), offM (écart au tracé) }].
 */
export async function stationsAlong(route, fuel, maxKm = 1) {
  const f = FIELD[fuel];
  if (!f) return [];
  const pts = sample(route.coords, route.cum, Math.min(400, Math.max(30, Math.round(route.distM / 250))));
  // le flux limite une requête à 100 résultats : on découpe les longs trajets en tronçons d'environ 40 km
  const chunks = Math.max(1, Math.min(6, Math.ceil(route.distM / 40000)));
  const per = Math.ceil(pts.length / chunks);
  const pad = maxKm / 100;
  const lists = await Promise.all(Array.from({ length: chunks }, (_, c) => {
    const part = pts.slice(c * per, (c + 1) * per + 1);
    if (!part.length) return [];
    const lons = part.map((x) => x[0]); const lats = part.map((x) => x[1]);
    const params = new URLSearchParams({
      select: SELECT, limit: '100', order_by: `${f}_prix`,
      where: `${f}_prix is not null and in_bbox(geom, ${Math.min(...lats) - pad}, ${Math.min(...lons) - pad * 1.5}, ${Math.max(...lats) + pad}, ${Math.max(...lons) + pad * 1.5})`,
    });
    return query(params).catch(() => []);
  }));
  const seen = new Set();
  const step = route.distM / Math.max(1, pts.length - 1);
  const out = [];
  for (const s of lists.flat()) {
    if (seen.has(s.id) || !s.prices[fuel]) continue;
    seen.add(s.id);
    let best = null;
    for (let k = 1; k < pts.length; k++) {
      const r = project([s.lon, s.lat], pts[k - 1], pts[k]);
      if (!best || r.d < best.d) best = { d: r.d, along: (k - 1 + r.t) * step };
    }
    if (best && best.d <= maxKm * 1000) out.push({ ...s, price: s.prices[fuel], alongM: best.along, offM: best.d });
  }
  return out.sort((a, b) => a.price - b.price || a.offM - b.offM);
}

/** « il y a 3 h », « il y a 2 j » */
export function freshness(iso) {
  if (!iso) return '';
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '';
  const h = (Date.now() - t) / 3600000;
  if (h < 1) return 'il y a moins d\'1 h';
  if (h < 48) return `il y a ${Math.round(h)} h`;
  return `il y a ${Math.round(h / 24)} j`;
}

// --- Nom des stations (OpenStreetMap) ----------------------------------------------------------
// Le flux officiel ne donne que l'adresse. OpenStreetMap connaît l'enseigne (brand) et le nom de la
// plupart des stations, souvent avec leur identifiant prix-carburants (ref:FR:prix-carburants) :
// on rapproche par cet identifiant, sinon par la position (station OSM la plus proche à moins de 150 m).

const OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];
const NAMES_KEY = 'westgo-station-names';
const NAMES_TTL = 30 * 86400000; // une enseigne change rarement : 30 jours
const MATCH_M = 150;
let names = null; // id -> { n: nom ('' si inconnu d'OSM), t: date }
const pending = new Map(); // requête Overpass en cours -> Promise

function loadNames() {
  if (names) return names;
  try { names = JSON.parse(localStorage.getItem(NAMES_KEY) || '{}') || {}; } catch { names = {}; }
  return names;
}
function saveNames() {
  try {
    const all = Object.entries(names).sort((a, b) => b[1].t - a[1].t).slice(0, 4000);
    names = Object.fromEntries(all);
    localStorage.setItem(NAMES_KEY, JSON.stringify(names));
  } catch { /* stockage plein ou indisponible : le cache mémoire suffit */ }
}

const meters = (a, b) => Math.hypot((a.lon - b.lon) * 111320 * Math.cos(a.lat * Math.PI / 180), (a.lat - b.lat) * 110540);

/** Nom affichable d'une station OSM : l'enseigne, complétée du nom quand il apporte quelque chose. */
export function osmName(t = {}) {
  const brand = (t.brand || '').trim();
  const name = (t.name || '').trim();
  if (!brand) return name || (t.operator || '').trim();
  if (!name) return brand;
  const low = (x) => x.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  // « Intermarché Super Rezé » dit plus que « Intermarché » ; un nom sans l'enseigne est souvent générique
  return low(name).includes(low(brand)) && name.length <= 40 ? name : brand;
}

async function overpass(q) {
  if (pending.has(q)) return pending.get(q);
  const run = (async () => {
    let last;
    for (const url of OVERPASS) {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), 12000);
      try {
        const res = await fetch(url, { method: 'POST', body: new URLSearchParams({ data: q }), signal: ctl.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return (await res.json())?.elements || [];
      } catch (e) { last = e; } finally { clearTimeout(t); }
    }
    throw last || new Error('Overpass indisponible');
  })();
  pending.set(q, run);
  try { return await run; } finally { pending.delete(q); }
}

/**
 * Ajoute `name` aux stations (en place) d'après OpenStreetMap ; `name` reste vide si OSM ne la connaît pas.
 * Ne lève jamais d'erreur : sans réseau ou si Overpass ne répond pas, les stations gardent leur adresse.
 */
export async function withNames(stations) {
  const cache = loadNames();
  const now = Date.now();
  const todo = [];
  for (const s of stations) {
    const c = cache[s.id];
    if (c && now - c.t < NAMES_TTL) s.name = c.n;
    else todo.push(s);
  }
  if (!todo.length) return stations;
  const pad = 0.002;
  let area;
  if (todo.length <= 10) {
    // quelques stations éparpillées (le long d'un trajet) : une petite zone autour de chacune
    area = todo.map((s) => `nwr["amenity"="fuel"](around:${MATCH_M},${s.lat.toFixed(5)},${s.lon.toFixed(5)});`).join('');
  } else {
    const lats = todo.map((s) => s.lat); const lons = todo.map((s) => s.lon);
    area = `nwr["amenity"="fuel"](${(Math.min(...lats) - pad).toFixed(4)},${(Math.min(...lons) - pad).toFixed(4)},${(Math.max(...lats) + pad).toFixed(4)},${(Math.max(...lons) + pad).toFixed(4)});`;
  }
  let els;
  try { els = await overpass(`[out:json][timeout:20];(${area});out center tags;`); } catch (e) {
    console.warn('[WestGo] noms des stations', e);
    return stations;
  }
  const osm = els.map((e) => ({ lat: e.lat ?? e.center?.lat, lon: e.lon ?? e.center?.lon, ref: String(e.tags?.['ref:FR:prix-carburants'] || ''), name: osmName(e.tags) }))
    .filter((o) => Number.isFinite(o.lat) && Number.isFinite(o.lon) && o.name);
  const byRef = new Map(osm.filter((o) => o.ref).map((o) => [o.ref, o]));
  for (const s of todo) {
    let hit = byRef.get(s.id);
    if (!hit) {
      let best = MATCH_M;
      for (const o of osm) {
        if (o.ref && o.ref !== s.id) continue; // déjà rattachée à une autre station officielle
        const d = meters(s, o);
        if (d < best) { best = d; hit = o; }
      }
    }
    s.name = hit?.name || '';
    cache[s.id] = { n: s.name, t: now };
  }
  saveNames();
  return stations;
}

/** « 2 Route De Rennes, 44000 Nantes » */
export const fullAddress = (s) => [s.address, [s.cp, s.city].filter(Boolean).join(' ')].filter(Boolean).join(', ');

export const priceLabel = (p) => (p ? `${p.toFixed(3).replace('.', ',')} €` : '–');
