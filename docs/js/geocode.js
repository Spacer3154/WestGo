import { t as _t, place } from './i18n.js';
// Recherche d'adresses et de lieux, gratuite et sans clé :
//  1. Géoplateforme IGN (ex-API Adresse / Base Adresse Nationale) pour les adresses postales en France,
//     et son index « poi » (BD TOPO : mairies, hôpitaux, écoles, gares, monuments…) ;
//  2. Photon (komoot, données OpenStreetMap) pour les lieux : entreprises, supermarchés et commerces,
//     institutions, monuments, et pour Jersey et Guernesey.
// Seul le texte tapé et la zone de la carte (pour classer les résultats) sont envoyés.

const IGN = 'https://data.geopf.fr/geocodage/search';
const PHOTON = 'https://photon.komoot.io/api/';
// Grand Ouest + îles Anglo-Normandes
const BBOX = [-6.5, 46.0, 0.5, 50.2];
const MAX = 10;

async function getJson(url, signal) {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json();
}

// Position autour de laquelle classer les résultats. « Ma position » pas encore résolue n'a pas de
// coordonnées : on l'ignore plutôt que de faire échouer toute la recherche.
function setNear(p, near) {
  if (!near || !Number.isFinite(near.lat) || !Number.isFinite(near.lon)) return;
  p.set('lat', near.lat.toFixed(4));
  p.set('lon', near.lon.toFixed(4));
}

const first = (v) => (Array.isArray(v) ? v[0] : v);
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

// ---------------------------------------------------------------- catégories de lieux
// [icône, libellé] selon les balises OpenStreetMap (clé=valeur, puis clé seule).
const OSM = {
  'shop=supermarket': ['🛒', _t('Supermarché')],
  'shop=hypermarket': ['🛒', _t('Hypermarché')],
  'shop=convenience': ['🛒', _t('Supérette')],
  'shop=mall': ['🛍️', _t('Centre commercial')],
  'shop=department_store': ['🛍️', _t('Grand magasin')],
  'shop=bakery': ['🥖', _t('Boulangerie')],
  'shop=doityourself': ['🛠️', _t('Bricolage')],
  shop: ['🛍️', _t('Commerce')],
  'amenity=townhall': ['🏛️', _t('Mairie')],
  'amenity=hospital': ['🏥', _t('Hôpital')],
  'amenity=clinic': ['🏥', _t('Clinique')],
  'amenity=doctors': ['🩺', _t('Cabinet médical')],
  'amenity=pharmacy': ['💊', _t('Pharmacie')],
  'amenity=school': ['🏫', _t('École')],
  'amenity=college': ['🏫', _t('Lycée / collège')],
  'amenity=university': ['🎓', _t('Université')],
  'amenity=library': ['📚', _t('Bibliothèque')],
  'amenity=post_office': ['✉️', _t('Bureau de poste')],
  'amenity=police': ['👮', _t('Police / gendarmerie')],
  'amenity=fire_station': ['🚒', _t('Pompiers')],
  'amenity=courthouse': ['⚖️', _t('Tribunal')],
  'amenity=prefecture': ['🏛️', _t('Préfecture')],
  'amenity=public_building': ['🏛️', _t('Bâtiment public')],
  'amenity=social_facility': ['🏛️', _t('Service social')],
  'amenity=cinema': ['🎬', _t('Cinéma')],
  'amenity=theatre': ['🎭', _t('Théâtre')],
  'amenity=place_of_worship': ['⛪', _t('Lieu de culte')],
  'amenity=restaurant': ['🍽️', _t('Restaurant')],
  'amenity=fast_food': ['🍔', _t('Restauration rapide')],
  'amenity=cafe': ['☕', _t('Café')],
  'amenity=bar': ['🍺', _t('Bar')],
  'amenity=bank': ['🏦', _t('Banque')],
  'amenity=parking': ['🅿️', _t('Parking')],
  'amenity=marketplace': ['🧺', _t('Marché')],
  amenity: ['📍', _t('Lieu')],
  'office=government': ['🏛️', _t('Administration')],
  office: ['🏢', _t('Entreprise / bureau')],
  craft: ['🏢', _t('Entreprise / artisan')],
  'landuse=industrial': ['🏭', _t('Zone industrielle')],
  'landuse=commercial': ['🏢', _t('Zone d\'activités')],
  'landuse=retail': ['🛍️', _t('Zone commerciale')],
  'building=industrial': ['🏭', _t('Entreprise')],
  'building=commercial': ['🏢', _t('Entreprise')],
  'building=office': ['🏢', _t('Bureaux')],
  'building=retail': ['🛍️', _t('Commerce')],
  'historic=monument': ['🗿', _t('Monument')],
  'historic=memorial': ['🗿', _t('Mémorial')],
  'historic=castle': ['🏰', _t('Château')],
  'historic=church': ['⛪', _t('Église')],
  'historic=fort': ['🏰', _t('Fort')],
  'historic=ruins': ['🏚️', _t('Vestiges')],
  'historic=archaeological_site': ['🏺', _t('Site archéologique')],
  historic: ['🗿', _t('Monument historique')],
  'tourism=museum': ['🖼️', _t('Musée')],
  'tourism=attraction': ['📸', _t('Site touristique')],
  'tourism=viewpoint': ['🔭', _t('Point de vue')],
  'tourism=hotel': ['🏨', _t('Hôtel')],
  'tourism=camp_site': ['⛺', _t('Camping')],
  tourism: ['📸', _t('Tourisme')],
  'man_made=lighthouse': ['🗼', _t('Phare')],
  'leisure=stadium': ['🏟️', _t('Stade')],
  'leisure=sports_centre': ['🏟️', _t('Complexe sportif')],
  'leisure=swimming_pool': ['🏊', _t('Piscine')],
  'leisure=park': ['🌳', _t('Parc')],
  'leisure=garden': ['🌳', _t('Jardin')],
  leisure: ['🎯', _t('Loisirs')],
  'railway=station': ['🚉', _t('Gare')],
  'railway=halt': ['🚉', _t('Halte ferroviaire')],
  'aeroway=aerodrome': ['✈️', _t('Aéroport')],
  'aeroway=terminal': ['✈️', _t('Aéroport')],
  'amenity=ferry_terminal': ['⛴️', _t('Gare maritime')],
  'natural=beach': ['🏖️', _t('Plage')],
  'place=city': ['🏙️', _t('Ville')],
  'place=town': ['🏙️', _t('Ville')],
  'place=village': ['🏘️', _t('Village')],
  'place=hamlet': ['🏘️', _t('Hameau')],
  'place=suburb': ['🏘️', _t('Quartier')],
  'place=neighbourhood': ['🏘️', _t('Quartier')],
  'place=locality': ['📍', _t('Lieu-dit')],
  'place=island': ['🏝️', _t('Île')],
};

// Catégories BD TOPO (index « poi » de l'IGN), cherchées dans l'ordre (mot contenu dans la catégorie).
const IGN_CAT = [
  ['mairie', '🏛️', _t('Mairie')], ['town hall', '🏛️', _t('Mairie')],
  ['préfecture', '🏛️', _t('Préfecture')], ['hôpital', '🏥', _t('Hôpital')], ['hospital', '🏥', _t('Hôpital')],
  ['clinique', '🏥', _t('Clinique')], ['enseignement supérieur', '🎓', _t('Enseignement supérieur')],
  ['université', '🎓', _t('Université')], ['lycée', '🏫', _t('Lycée')], ['collège', '🏫', _t('Collège')],
  ['école', '🏫', _t('École')], ['gendarmerie', '👮', _t('Gendarmerie')], ['police', '👮', _t('Police')],
  ['caserne', '🚒', _t('Pompiers')], ['poste', '✉️', _t('Bureau de poste')], ['tribunal', '⚖️', _t('Tribunal')],
  ['musée', '🖼️', _t('Musée')], ['monument', '🗿', _t('Monument')], ['château', '🏰', _t('Château')],
  ['fort', '🏰', _t('Fort')], ['phare', '🗼', _t('Phare')], ['église', '⛪', _t('Église')], ['chapelle', '⛪', _t('Chapelle')],
  ['culte', '⛪', _t('Lieu de culte')], ['vestige', '🏚️', _t('Vestiges')], ['menhir', '🗿', _t('Mégalithe')],
  ['dolmen', '🗿', _t('Mégalithe')], ['gare', '🚉', _t('Gare')], ['aéroport', '✈️', _t('Aéroport')], ['aérodrome', '✈️', _t('Aérodrome')],
  ['port', '⛴️', _t('Port')], ['stade', '🏟️', _t('Stade')], ['piscine', '🏊', _t('Piscine')], ['sport', '🏟️', _t('Équipement sportif')],
  ['parc', '🌳', _t('Parc')], ['camping', '⛺', _t('Camping')], ['zone d\'activité', '🏢', _t('Zone d\'activités')],
  ['commerc', '🛍️', _t('Commerce')], ['industri', '🏭', _t('Site industriel')], ['administratif', '🏛️', _t('Administration')],
];

function osmCategory(pr) {
  return OSM[`${pr.osm_key}=${pr.osm_value}`] || OSM[pr.osm_key] || null;
}

function ignCategory(cats) {
  const all = (cats || []).join(' | ').toLowerCase();
  for (const [needle, icon, label] of IGN_CAT) if (all.includes(needle)) return [icon, label];
  return cats?.length ? ['📍', cap(cats[0])] : ['📍', _t('Lieu')];
}

// ---------------------------------------------------------------- services

async function ignAddress(q, near, signal) {
  const p = new URLSearchParams({ q, limit: '6', autocomplete: '1', index: 'address' });
  setNear(p, near);
  const data = await getJson(`${IGN}?${p}`, signal);
  return (data.features || []).map((f) => {
    const pr = f.properties || {};
    const [lon, lat] = f.geometry.coordinates;
    const kind = pr.type === 'municipality' ? _t('Commune') : pr.type === 'street' ? _t('Rue') : pr.type === 'locality' ? _t('Lieu-dit') : _t('Adresse');
    return {
      kind: 'address',
      icon: pr.type === 'municipality' ? '🏙️' : '📍',
      category: kind,
      label: pr.name || pr.label,
      detail: [pr.postcode, pr.city].filter(Boolean).join(' ') || kind,
      score: pr.score || 0,
      source: 'ign',
      lat, lon,
    };
  });
}

// Lieux nommés de la BD TOPO (institutions, monuments, gares…) : utile quand OpenStreetMap est incomplet.
async function ignPoi(q, near, signal) {
  const p = new URLSearchParams({ q, limit: '5', index: 'poi' });
  setNear(p, near);
  const data = await getJson(`${IGN}?${p}`, signal);
  return (data.features || []).filter((f) => (f.properties?.score || 0) >= 0.5).map((f) => {
    const pr = f.properties || {};
    const [lon, lat] = f.geometry.coordinates;
    const [icon, category] = ignCategory(pr.category);
    // les lieux-dits et éléments du relief ressemblent trop à des adresses : on les laisse à l'index adresse
    if (/lieu-dit|topographique|hydrographique/i.test((pr.category || []).join(' '))) return null;
    return {
      kind: 'place',
      icon, category,
      label: pr.toponym || first(pr.name),
      detail: [category, [first(pr.postcode), first(pr.city)].filter(Boolean).join(' ')].filter(Boolean).join(' · '),
      score: pr.score || 0,
      source: 'ign-poi',
      lat, lon,
    };
  }).filter(Boolean);
}

async function photon(q, near, signal) {
  const p = new URLSearchParams({ q, limit: '10', lang: 'fr', bbox: BBOX.join(',') });
  setNear(p, near);
  const data = await getJson(`${PHOTON}?${p}`, signal);
  return (data.features || []).map((f) => {
    const pr = f.properties || {};
    const [lon, lat] = f.geometry.coordinates;
    const street = [pr.housenumber, pr.street].filter(Boolean).join(' ');
    const cat = osmCategory(pr);
    const isPlace = !!(pr.name && cat && pr.osm_key !== 'place' && pr.osm_key !== 'highway');
    return {
      kind: isPlace ? 'place' : 'address',
      icon: cat ? cat[0] : '📍',
      category: cat ? cat[1] : 'Adresse',
      label: pr.name || street || pr.city || q,
      detail: [isPlace ? cat[1] : null, pr.name && street, pr.postcode, pr.city || pr.county, pr.country !== 'France' && pr.country]
        .filter(Boolean).join(' · '),
      source: 'photon',
      lat, lon,
    };
  });
}

// Le texte ressemble-t-il à une adresse postale ? (numéro, type de voie ou code postal)
const ADDRESS_RE = /^\s*\d+\s*(bis|ter|b|t)?\b|\b(rue|avenue|av|bd|boulevard|chemin|ch|all[ée]e|impasse|imp|place|pl|route|rte|quai|cours|square|sq|r[ée]sidence|lotissement|hameau|venelle|sentier|esplanade|rond-point|faubourg|fbg)\b|\b\d{5}\b/i;
export const looksLikeAddress = (q) => ADDRESS_RE.test(q);

/**
 * Adresses et lieux correspondant à q (au plus 10), classés près de `near` ({lat, lon}) si fourni.
 * Chaque résultat : { kind: 'address' | 'place', icon, category, label, detail, lat, lon }.
 * Une adresse postale tapée fait passer les adresses IGN en premier ; sinon les lieux
 * (entreprises, magasins, institutions, monuments) sont intercalés avec les adresses.
 */
const memo = new Map(); // dernières recherches (retour arrière, même texte retapé) : pas de nouvel appel réseau
export async function geocode(q, near = null, signal = undefined) {
  q = q.trim();
  if (q.length < 3 || !navigator.onLine) return [];
  const key = `${q.toLowerCase()}|${near && Number.isFinite(near.lat) ? `${near.lat.toFixed(2)},${near.lon.toFixed(2)}` : ''}`;
  if (memo.has(key)) return memo.get(key);
  const out = (await geocodeNow(q, near, signal)).map((r) => ({ ...r, label: place(r.label), detail: place(r.detail) }));
  memo.set(key, out);
  if (memo.size > 40) memo.delete(memo.keys().next().value);
  return out;
}

async function geocodeNow(q, near, signal) {
  const addressy = looksLikeAddress(q);
  const [a, b, c] = await Promise.allSettled([
    ignAddress(q, near, signal),
    addressy ? Promise.resolve([]) : ignPoi(q, near, signal),
    photon(q, near, signal),
  ]);
  if (a.status === 'rejected' && b.status !== 'fulfilled' && c.status === 'rejected') {
    if (signal?.aborted) return [];
    const err = new Error('geocode-unavailable');
    err.causes = [a.reason, b.reason, c.reason];
    throw err;
  }
  const addrs = a.value || [];
  const ignPlaces = b.value || [];
  const photonAll = c.value || [];
  const places = [...photonAll.filter((r) => r.kind === 'place'), ...ignPlaces];
  const others = photonAll.filter((r) => r.kind !== 'place');

  let ordered;
  if (addressy) {
    ordered = [...addrs, ...places, ...others];
  } else {
    // alternance lieu / adresse, en commençant par la meilleure : une commune ou une rue qui correspond
    // exactement (score IGN élevé) passe devant, sinon les lieux d'abord.
    ordered = [];
    const A = [...addrs];
    const P = [...places];
    const strong = (r) => r && r.score >= 0.85;
    while (A.length || P.length) {
      if (strong(A[0]) || !P.length) ordered.push(A.shift());
      if (P.length) ordered.push(P.shift());
      if (A.length && !strong(A[0])) ordered.push(A.shift());
    }
    ordered.push(...others);
  }

  const out = [];
  const seen = [];
  const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  for (const r of ordered) {
    if (!r || !r.label) continue;
    if (r.lon < BBOX[0] || r.lon > BBOX[2] || r.lat < BBOX[1] || r.lat > BBOX[3]) continue;
    const n = norm(r.label);
    // doublon : même nom à moins de 300 m (IGN et OpenStreetMap décrivent souvent le même lieu)
    if (seen.some((s) => s.n === n && Math.abs(s.lat - r.lat) < 0.003 && Math.abs(s.lon - r.lon) < 0.004)) continue;
    seen.push({ n, lat: r.lat, lon: r.lon });
    const { score, source, ...clean } = r;
    out.push(clean);
    if (out.length >= MAX) break;
  }
  return out;
}
