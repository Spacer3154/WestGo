// Stations-service et leurs prix, d'après le flux officiel « Prix des carburants en France – flux
// instantané v2 » (data.economie.gouv.fr, API Opendatasoft, sans clé, mis à jour toutes les 10 min).
//
// stationsNear({ lat, lon }, km)      -> stations à moins de `km` km
// stationsAlong(route, fuel, maxKm)   -> stations à moins de maxKm du tracé d'un itinéraire voiture,
//                                        les moins chères d'abord, avec leur position sur le trajet
// withNames(stations)                 -> complète `name` (enseigne : E.Leclerc, TotalEnergies…) d'après
//                                        OpenStreetMap, le flux officiel ne donnant pas le nom des stations

import { sample, project } from './carroute.js';
import { t as _t, DEC, place as placeName } from './i18n.js';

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
  if (h < 1) return _t('il y a moins d\'1 h');
  if (h < 48) return _t('il y a {0} h', Math.round(h));
  return _t('il y a {0} j', Math.round(h / 24));
}

// --- Nom des stations (OpenStreetMap) ----------------------------------------------------------
// Le flux officiel ne donne que l'adresse. Le nom vient d'OpenStreetMap, par deux voies :
//  1. les tuiles vectorielles OpenFreeMap de la carte (couche poi, zoom 14) : déjà en cache, fiables
//     et rapides ; elles donnent le nom (« Intermarché ») des stations OSM proches (moins de 200 m) ;
//  2. Overpass, pour les stations restées sans nom : l'enseigne (brand) et l'identifiant officiel
//     (ref:FR:prix-carburants). Overpass est souvent lent ou saturé : c'est un complément.

const TILEJSON = 'https://tiles.openfreemap.org/planet';
const TILE_Z = 14; // seul niveau où la couche poi garde toutes les stations
const MAX_TILES = 24; // par appel ; les stations au-delà sont nommées au suivant
const OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];
const NAMES_KEY = 'westgo-station-names-v2';
const FOUND_TTL = 30 * 86400000; // une enseigne change rarement : 30 jours
const MISS_TTL = 86400000; // station inconnue d'OSM : on réessaie le lendemain
const MATCH_M = 200;
let names = null; // id -> { n: nom ('' si introuvable), t: date }
const pending = new Map(); // requête en cours -> Promise

function loadNames() {
  if (names) return names;
  try { names = JSON.parse(localStorage.getItem(NAMES_KEY) || '{}') || {}; } catch { names = {}; }
  try { localStorage.removeItem('westgo-station-names'); } catch { /* ancien cache (0.5.8) */ }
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

function once(key, fn) {
  if (pending.has(key)) return pending.get(key);
  const p = fn().finally(() => pending.delete(key));
  pending.set(key, p);
  return p;
}

async function fetchTimeout(url, opts = {}, ms = 10000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const res = await fetch(url, { ...opts, signal: ctl.signal });
    if (!res.ok) throw new Error(`${new URL(url).host} : HTTP ${res.status}`);
    return res;
  } finally { clearTimeout(t); }
}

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

// --- 1. tuiles OpenFreeMap
let tileUrl = null;
async function tileTemplate() {
  if (tileUrl) return tileUrl;
  return once('tilejson', async () => {
    const tj = await (await fetchTimeout(TILEJSON)).json();
    tileUrl = tj?.tiles?.[0];
    if (!tileUrl) throw new Error('TileJSON sans tuiles');
    return tileUrl;
  });
}

const tileOf = (s) => {
  const n = 2 ** TILE_Z;
  const x = Math.floor((s.lon + 180) / 360 * n);
  const r = s.lat * Math.PI / 180;
  const y = Math.floor((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2 * n);
  return { x, y, key: `${x}/${y}` };
};

async function tileFuel(tpl, x, y) {
  return once(`tile ${x}/${y}`, async () => {
    const { readPoints } = await import('./mvt.js');
    const url = tpl.replace('{z}', TILE_Z).replace('{x}', x).replace('{y}', y);
    let buf = new Uint8Array(await (await fetchTimeout(url)).arrayBuffer());
    if (buf[0] === 0x1f && buf[1] === 0x8b && typeof DecompressionStream !== 'undefined') {
      buf = new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    }
    return readPoints(buf, 'poi', x, y, TILE_Z)
      .filter((p) => p.props.class === 'fuel' && p.props.subclass === 'fuel' && p.props.name)
      .map((p) => ({ lat: p.lat, lon: p.lon, ref: '', name: String(p.props.name).trim() }));
  });
}

/** Stations OSM des tuiles autour de `todo` (les plus proches tuiles d'abord, MAX_TILES au plus). */
async function fromTiles(todo) {
  const tpl = await tileTemplate();
  const tiles = new Map();
  for (const s of todo) {
    const t = tileOf(s);
    // une station près du bord peut être cartographiée dans la tuile voisine
    for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const k = `${t.x + dx}/${t.y + dy}`;
      if (tiles.size >= MAX_TILES && !tiles.has(k)) continue;
      if (dx || dy) {
        // tuile voisine seulement si la station est à moins de MATCH_M de ce bord
        const n = 2 ** TILE_Z;
        const fx = (s.lon + 180) / 360 * n - t.x;
        const fy = (1 - Math.asinh(Math.tan(s.lat * Math.PI / 180)) / Math.PI) / 2 * n - t.y;
        const tileM = 40075016 * Math.cos(s.lat * Math.PI / 180) / n;
        const edge = dx < 0 ? fx : dx > 0 ? 1 - fx : dy < 0 ? fy : 1 - fy;
        if (edge * tileM > MATCH_M) continue;
      }
      tiles.set(k, [t.x + dx, t.y + dy]);
    }
  }
  const got = await Promise.all([...tiles.values()].map(([x, y]) => tileFuel(tpl, x, y).catch((e) => {
    console.warn('[WestGo] tuile stations', x, y, e);
    return null;
  })));
  const ok = new Set([...tiles.keys()].filter((_, i) => got[i]));
  return { osm: got.filter(Boolean).flat(), covered: (s) => ok.has(tileOf(s).key) };
}

// --- 2. Overpass
async function fromOverpass(todo) {
  const area = todo.length <= 10
    ? todo.map((s) => `nwr["amenity"="fuel"](around:${MATCH_M},${s.lat.toFixed(5)},${s.lon.toFixed(5)});`).join('')
    : (() => {
      const lats = todo.map((s) => s.lat); const lons = todo.map((s) => s.lon); const pad = 0.003;
      return `nwr["amenity"="fuel"](${(Math.min(...lats) - pad).toFixed(4)},${(Math.min(...lons) - pad).toFixed(4)},${(Math.max(...lats) + pad).toFixed(4)},${(Math.max(...lons) + pad).toFixed(4)});`;
    })();
  const q = `[out:json][timeout:25];(${area});out center tags;`;
  return once(q, async () => {
    let last;
    for (const url of OVERPASS) {
      try {
        // GET : requête « simple », sans pré-vol CORS
        const res = await fetchTimeout(`${url}?data=${encodeURIComponent(q)}`, {}, 25000);
        const els = (await res.json())?.elements || [];
        return els.map((e) => ({ lat: e.lat ?? e.center?.lat, lon: e.lon ?? e.center?.lon, ref: String(e.tags?.['ref:FR:prix-carburants'] || ''), name: osmName(e.tags) }))
          .filter((o) => Number.isFinite(o.lat) && Number.isFinite(o.lon) && o.name);
      } catch (e) { last = e; }
    }
    throw last || new Error('Overpass indisponible');
  });
}

function match(s, osm) {
  const byRef = osm.find((o) => o.ref && o.ref === s.id);
  if (byRef) return byRef;
  let hit = null; let best = MATCH_M;
  for (const o of osm) {
    if (o.ref) continue; // rattachée à une autre station officielle
    const d = meters(s, o);
    if (d < best) { best = d; hit = o; }
  }
  return hit;
}

/**
 * Ajoute `name` aux stations (en place) d'après OpenStreetMap ; `name` vaut '' si OSM ne la connaît
 * pas, et reste indéfini si aucune source n'a répondu (on réessaiera). Ne lève jamais d'erreur.
 */
export async function withNames(stations) {
  const cache = loadNames();
  const now = Date.now();
  let todo = [];
  for (const s of stations) {
    const c = cache[s.id];
    if (c && now - c.t < (c.n ? FOUND_TTL : MISS_TTL)) s.name = c.n;
    else todo.push(s);
  }
  if (!todo.length) return stations;

  const done = (s, name) => { s.name = name; cache[s.id] = { n: name, t: now }; };
  const tried = new Set();
  try {
    const { osm, covered } = await fromTiles(todo);
    for (const s of todo) {
      const hit = match(s, osm);
      if (hit) done(s, hit.name);
      else if (covered(s)) tried.add(s);
    }
  } catch (e) { console.warn('[WestGo] noms des stations (tuiles)', e); }
  todo = todo.filter((s) => s.name === undefined || s.name === '');

  if (todo.length) {
    try {
      const osm = await fromOverpass(todo.slice(0, 40));
      for (const s of todo.slice(0, 40)) done(s, match(s, osm)?.name || '');
    } catch (e) {
      console.warn('[WestGo] noms des stations (Overpass)', e);
      for (const s of todo) if (tried.has(s)) done(s, ''); // les tuiles ont répondu : pas de nom connu
    }
  }
  saveNames();
  return stations;
}

/** « 2 Route De Rennes, 44000 Nantes » */
export const fullAddress = (s) => [s.address, [s.cp, placeName(s.city)].filter(Boolean).join(' ')].filter(Boolean).join(', ');

export const priceLabel = (p) => (p ? `${p.toFixed(3).replace('.', DEC)} €` : '–');
