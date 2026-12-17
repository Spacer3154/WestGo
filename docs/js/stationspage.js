// Écran « Stations-service » (#/stations) : carte des stations autour de la carte affichée, prix du
// carburant choisi en étiquette, liste triée par prix, fiche de la station (tous les prix, fraîcheur,
// services) et bouton « Y aller » (itinéraire voiture).

import { stationsNear, withNames, fullAddress, FUEL_LABEL, freshness, priceLabel, SOURCE_URL } from './stations.js';
import { getCar } from './car.js';
import { getSetting, setSetting } from './db.js';
import { whenStyleReady } from './guidance.js';
import { t as _t, DEC } from './i18n.js';

const FUEL_KEY = 'stations-fuel';
const LAYERS = ['stations-dot', 'stations-price', 'stations-sel'];

export async function renderStationsPage({ view, h, map, holder, position, alive, onCleanup, go }) {
  const car = await getCar().catch(() => null);
  const fromCar = car && car.powertrain !== 'elec' ? (car.powertrain === 'bicarbu' && car.useFuel2 ? car.fuel2 : car.fuel) : null;
  let fuel = (await getSetting(FUEL_KEY).catch(() => null)) || fromCar || 'gazole';
  let stations = [];
  let selected = null;
  let center = position || { lat: map.getCenter().lat, lon: map.getCenter().lng };

  const chips = h('div.st-fuels', { role: 'radiogroup', 'aria-label': _t('Carburant') });
  const status = h('p.small.muted.st-status');
  const list = h('ul.list.st-list');
  const card = h('div.st-card', { hidden: true });
  const panel = h('div.st-panel', chips, card, status, list,
    h('p.small.muted.st-src', _t('Prix officiels : '), h('a', { href: SOURCE_URL, target: '_blank', rel: 'noopener' }, 'prix-carburants.gouv.fr'), _t(', mis à jour par les stations.')));
  view.append(panel);

  const drawChips = () => chips.replaceChildren(...Object.entries(FUEL_LABEL).map(([k, l]) => h('button', {
    class: `itin-chip${k === fuel ? ' on' : ''}`, type: 'button', role: 'radio', 'aria-checked': String(k === fuel),
    onclick: () => { fuel = k; setSetting(FUEL_KEY, k).catch(() => {}); drawChips(); draw(); },
  }, l)));
  drawChips();

  const geo = () => ({ type: 'FeatureCollection', features: stations.filter((s) => s.prices[fuel]).map((s) => ({
    type: 'Feature', properties: { id: s.id, price: s.prices[fuel].toFixed(3).replace('.', DEC), cheap: s.cheap ? 1 : 0, sel: s === selected ? 1 : 0 },
    geometry: { type: 'Point', coordinates: [s.lon, s.lat] },
  })) });

  function setupLayers() {
    if (!map.getSource('stations')) map.addSource('stations', { type: 'geojson', data: geo() });
    if (!map.getLayer('stations-dot')) {
      map.addLayer({ id: 'stations-dot', type: 'circle', source: 'stations',
        paint: { 'circle-radius': 7, 'circle-color': ['case', ['==', ['get', 'cheap'], 1], '#16a34a', '#0b3d91'], 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } });
      map.addLayer({ id: 'stations-price', type: 'symbol', source: 'stations',
        layout: { 'text-field': ['get', 'price'], 'text-font': ['Noto Sans Bold', 'Noto Sans Regular'], 'text-size': 12, 'text-offset': [0, -1.3], 'text-allow-overlap': false, 'text-optional': true },
        paint: { 'text-color': ['case', ['==', ['get', 'cheap'], 1], '#166534', '#0b1526'], 'text-halo-color': '#fff', 'text-halo-width': 2 } });
      map.addLayer({ id: 'stations-sel', type: 'circle', source: 'stations', filter: ['==', ['get', 'sel'], 1],
        paint: { 'circle-radius': 12, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': '#f59e0b', 'circle-stroke-width': 3 } });
      map.on('click', 'stations-dot', onClick);
      map.on('mouseenter', 'stations-dot', () => { map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', 'stations-dot', () => { map.getCanvas().style.cursor = ''; });
    }
  }
  function onClick(e) {
    const id = e.features?.[0]?.properties?.id;
    const s = stations.find((x) => x.id === String(id));
    if (s) select(s, false);
  }

  function select(s, fly = true) {
    selected = s;
    map.getSource('stations')?.setData(geo());
    if (fly) map.easeTo({ center: [s.lon, s.lat], zoom: Math.max(map.getZoom(), 14) });
    const rows = Object.entries(FUEL_LABEL).filter(([k]) => s.prices[k]).map(([k, l]) => h('li', { class: k === fuel ? 'st-cur' : null },
      h('span', l), h('strong', priceLabel(s.prices[k])), h('small.muted', freshness(s.updated[k]))));
    card.replaceChildren(
      h('div.st-card-head',
        h('div', h('strong', s.name || s.address || 'Station-service'),
          h('div.small.muted', s.name ? fullAddress(s) : [s.cp, s.city].filter(Boolean).join(' '), s.h24 ? _t(' · automate 24 h/24') : '')),
        h('button.icon-btn', { type: 'button', 'aria-label': _t('Fermer'), onclick: () => { selected = null; card.hidden = true; map.getSource('stations')?.setData(geo()); } }, '✕')),
      h('ul.st-prices', rows),
      s.missing.length ? h('p.small.muted', _t('En rupture : {0}', s.missing.join(', '))) : null,
      s.services.length ? h('p.small.muted', s.services.slice(0, 8).join(' · ')) : null,
      h('button.btn', { type: 'button', onclick: () => go(`itineraire?vers-pos=${s.lat.toFixed(6)},${s.lon.toFixed(6)}&vers-nom=${encodeURIComponent((s.name ? `${s.name} ${s.city || ''}` : _t('Station {0} {1}', s.address || '', s.city || '')).trim())}&mode=car`) }, _t('🚗 Y aller')));
    card.hidden = false;
    panel.scrollTop = 0;
  }

  function draw() {
    const withFuel = stations.filter((s) => s.prices[fuel]);
    const sorted = [...withFuel].sort((a, b) => a.prices[fuel] - b.prices[fuel]);
    const cheapest = sorted[0]?.prices[fuel];
    for (const s of stations) s.cheap = !!(cheapest && s.prices[fuel] && s.prices[fuel] <= cheapest + 0.02);
    map.getSource('stations')?.setData(geo());
    status.textContent = !stations.length ? status.textContent
      : withFuel.length ? _t('{0} station{1} avec du {2} dans le secteur, la moins chère à {3}.', withFuel.length, withFuel.length > 1 ? 's' : '', FUEL_LABEL[fuel], priceLabel(cheapest))
        : _t('Aucune station ne propose du {0} dans le secteur.', FUEL_LABEL[fuel]);
    const dist = (s) => {
      const d = Math.hypot((s.lon - center.lon) * 75, (s.lat - center.lat) * 111);
      return d < 1 ? _t('{0} m', Math.round(d * 1000 / 10) * 10) : _t('{0} km', d.toFixed(1).replace('.', DEC));
    };
    list.replaceChildren(...sorted.slice(0, 40).map((s) => h('li', h('button.row.st-row', { type: 'button', onclick: () => select(s) },
      h('div.row-main', h('div.row-title', s.name || s.address || 'Station-service'),
        h('div.row-sub', [s.name ? `${s.address}, ${s.city}` : s.city, dist(s), freshness(s.updated[fuel])].filter(Boolean).join(' · '))),
      h('strong', { class: s.cheap ? 'st-price st-cheap' : 'st-price' }, priceLabel(s.prices[fuel]))))));
    nameShown([...(selected ? [selected] : []), ...sorted.slice(0, 40)]);
  }

  // enseignes (OpenStreetMap) : la liste s'affiche tout de suite avec les adresses, les noms suivent
  let naming = false;
  function nameShown(shown) {
    const todo = shown.filter((s) => s.name === undefined);
    if (naming || !todo.length) return;
    naming = true;
    withNames(todo).then(() => {
      naming = false;
      if (!alive()) return;
      if (todo.some((s) => s.name)) {
        if (selected && !card.hidden && todo.includes(selected)) select(selected, false);
        draw();
      }
    });
  }

  let token = 0;
  async function load() {
    const my = ++token;
    const c = map.getCenter();
    center = { lat: c.lat, lon: c.lng };
    const km = Math.min(20, Math.max(3, (map.getBounds().getNorth() - map.getBounds().getSouth()) * 111 / 1.6));
    status.textContent = _t('Recherche des stations…');
    try {
      const got = await stationsNear(center, Math.round(km));
      if (my !== token || !alive()) return;
      stations = got;
      if (!got.length) status.textContent = _t('Aucune station dans ce secteur. Déplacez la carte.');
    } catch (e) {
      if (my !== token) return;
      console.warn('[WestGo] stations', e);
      status.textContent = navigator.onLine ? _t('Prix des carburants indisponibles pour le moment.') : _t('Hors-ligne : prix des carburants indisponibles.');
    }
    draw();
  }

  let moveTimer;
  const onMove = () => { clearTimeout(moveTimer); moveTimer = setTimeout(load, 600); };
  whenStyleReady(map, () => {
    if (!alive()) return;
    setupLayers();
    if (position) map.jumpTo({ center: [position.lon, position.lat], zoom: 13 });
    load();
    map.on('moveend', onMove);
  });
  onCleanup(() => {
    clearTimeout(moveTimer);
    map.off('moveend', onMove);
    map.off('click', 'stations-dot', onClick);
    for (const id of LAYERS) if (map.getLayer(id)) map.removeLayer(id);
    if (map.getSource('stations')) map.removeSource('stations');
  });
  void holder;
}
