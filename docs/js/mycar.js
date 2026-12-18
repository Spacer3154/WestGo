// Écran « Ma voiture » (#/ma-voiture) : modèle, catégorie, motorisation, carburant(s), consommations
// et prix personnalisés. Le profil sert au coût et au CO2 des itinéraires en voiture (car.js).

import {
  getCar, saveCar, removeCar, defaultCar, suggestedConso, fuelPrices, priceOf, tripCost, euros,
  FUELS, POWERTRAINS, CATEGORIES, MODELS, PRICES_SOURCE,
} from './car.js';
import { t as _t, DEC } from './i18n.js';

export async function renderMyCar(view, { h, toast, position }) {
  const saved = await getCar();
  const car = saved || defaultCar();
  const prices = await fuelPrices(position || null).catch(() => null);

  const field = (label, input, hint) => h('label.car-field', h('span.car-label', label), input, hint ? h('small.muted', hint) : null);
  const select = (opts, value) => {
    const s = h('select.car-input');
    for (const [v, l] of opts) s.append(h('option', { value: v }, l));
    s.value = value;
    return s;
  };
  const num = (value, step, min, max) => h('input.car-input', { type: 'number', inputmode: 'decimal', step: String(step), min: String(min), max: String(max), value: value ?? '' });

  const listId = 'car-models';
  const name = h('input.car-input', { type: 'text', value: car.name || '', placeholder: _t('Ex. : La voiture de la famille'), maxlength: '40' });
  const model = h('input.car-input', { type: 'text', value: car.model || '', placeholder: _t('Ex. : Dacia Sandero ECO-G'), list: listId, autocomplete: 'off' });
  const datalist = h('datalist', { id: listId }, MODELS.map(([m]) => h('option', { value: m })));
  const category = select(Object.entries(CATEGORIES).map(([k, v]) => [k, v.label]), car.category);
  const powertrain = select(Object.entries(POWERTRAINS), car.powertrain);
  const thermalFuels = ['e10', 'sp98', 'gazole', 'e85', 'gpl'];
  const fuel = select(thermalFuels.map((k) => [k, FUELS[k].label]), car.fuel);
  const fuel2 = select([['gpl', 'GPL'], ['e85', _t('Superéthanol E85')]], car.fuel2 || 'gpl');
  const useFuel2 = h('input', { type: 'checkbox', checked: car.useFuel2 !== false });
  const conso = num(car.conso, 0.1, 1, 30);
  const conso2 = num(car.conso2, 0.1, 1, 30);
  const consoElec = num(car.consoElec, 0.5, 5, 60);
  const elecShare = num(car.elecShare ?? 40, 5, 0, 100);
  const priceInputs = Object.fromEntries(Object.keys(FUELS).map((k) => [k, h('input.car-input.car-price', {
    type: 'number', inputmode: 'decimal', step: '0.001', min: '0', max: '5', value: car.customPrices?.[k] ?? '',
    placeholder: (prices?.[k] ?? '').toString().replace('.', DEC),
  })]));

  const rowFuel = field(_t('Carburant'), fuel);
  const rowConso = field(_t('Consommation (L / 100 km)'), conso, _t('Valeur moyenne constatée, ou celle du constructeur.'));
  const rowFuel2 = field(_t('Second carburant'), fuel2);
  const rowUse2 = h('label.setting-row', useFuel2, _t(' Je roule surtout avec le second carburant'));
  const rowConso2 = field(_t('Consommation au second carburant (L / 100 km)'), conso2, _t('Le GPL consomme environ 20 % de plus en volume que l\'essence.'));
  const rowElec = field(_t('Consommation électrique (kWh / 100 km)'), consoElec);
  const rowShare = field(_t('Part des km roulés en électrique (%)'), elecShare, _t('Hybride rechargeable : selon vos recharges et la longueur des trajets.'));
  const sync = () => {
    const pt = powertrain.value;
    rowFuel.hidden = pt === 'elec';
    rowConso.hidden = pt === 'elec';
    rowFuel2.hidden = pt !== 'bicarbu';
    rowUse2.hidden = pt !== 'bicarbu';
    rowConso2.hidden = pt !== 'bicarbu';
    rowElec.hidden = pt !== 'elec' && pt !== 'phev';
    rowShare.hidden = pt !== 'phev';
    rowConso.querySelector('.car-label').textContent = pt === 'bicarbu' ? _t('Consommation à l\'essence (L / 100 km)') : _t('Consommation (L / 100 km)');
    if (pt === 'bicarbu' && !['e10', 'sp98'].includes(fuel.value)) fuel.value = 'e10';
    preview();
  };
  // valeurs conseillées quand on change de catégorie / motorisation / carburant
  const suggest = () => {
    const s = suggestedConso(category.value, powertrain.value, fuel.value, fuel2.value);
    if (s.conso != null) conso.value = s.conso;
    if (s.conso2 != null) conso2.value = s.conso2;
    if (s.consoElec != null) consoElec.value = s.consoElec;
    sync();
  };
  model.addEventListener('change', () => {
    const m = MODELS.find(([n]) => n.toLowerCase() === model.value.trim().toLowerCase());
    if (!m) return;
    category.value = m[1];
    powertrain.value = m[2];
    if (m[3] !== 'elec') fuel.value = m[3];
    suggest();
    // consommations propres au modèle (petites citadines…), plus justes que la moyenne de la catégorie
    const own = m[4] || {};
    if (own.conso != null) conso.value = own.conso;
    if (own.conso2 != null) conso2.value = own.conso2;
    if (own.consoElec != null) consoElec.value = own.consoElec;
    preview();
  });
  for (const el of [category, powertrain, fuel, fuel2]) el.addEventListener('change', suggest);
  for (const el of [conso, conso2, consoElec, elecShare, useFuel2, ...Object.values(priceInputs)]) el.addEventListener('input', () => preview());

  const read = () => {
    const n = (el) => { const v = parseFloat(String(el.value).replace(',', '.')); return Number.isFinite(v) && v > 0 ? v : null; };
    const customPrices = {};
    for (const [k, el] of Object.entries(priceInputs)) { const v = n(el); if (v) customPrices[k] = v; }
    return {
      name: name.value.trim(), model: model.value.trim(), category: category.value, powertrain: powertrain.value,
      fuel: fuel.value, fuel2: fuel2.value, useFuel2: useFuel2.checked,
      conso: n(conso), conso2: n(conso2), consoElec: n(consoElec), elecShare: n(elecShare) ?? 0, customPrices,
    };
  };

  const previewEl = h('p.car-preview');
  function preview() {
    const c = read();
    const t = tripCost(c, prices, { distM: 100000 }, 1);
    previewEl.textContent = _t('Pour 100 km : environ {0} et {1} kg CO₂e ({2}{3}{4}).', euros(t.eur), Math.round(t.kg), t.liters ? _t('{0} L', t.liters.toFixed(1).replace('.', DEC)) : '', t.liters && t.kwh ? ' + ' : '', t.kwh ? _t('{0} kWh', t.kwh.toFixed(1).replace('.', DEC)) : '');
  }

  const saveBtn = h('button.btn', { type: 'button', onclick: async () => {
    await saveCar(read());
    toast(_t('Voiture enregistrée'));
    delBtn.hidden = false;
  } }, _t('Enregistrer'));
  const delBtn = h('button.btn.btn-ghost', { type: 'button', hidden: !saved, onclick: async () => {
    await removeCar();
    toast(_t('Profil de voiture supprimé'));
    delBtn.hidden = true;
  } }, _t('Supprimer'));

  const priceRows = Object.entries(FUELS).map(([k, f]) => h('label.car-price-row',
    h('span', f.label), priceInputs[k],
    h('small.muted', `${prices?.source === 'live' ? _t('pompe') : _t('indicatif')} : ${priceOf(null, prices, k).toFixed(3).replace('.', DEC)} € / ${f.unit}`)));

  view.append(
    h('div.prose.car-form',
      h('p', _t('Votre voiture sert à estimer le coût (carburant, péages) et l\'empreinte carbone des itinéraires en voiture. Tout reste sur ce téléphone.')),
      field(_t('Nom (facultatif)'), name),
      field(_t('Modèle'), h('div', model, datalist), _t('Choisissez dans la liste pour préremplir, ou tapez librement.')),
      field(_t('Catégorie'), category),
      field(_t('Motorisation'), powertrain),
      rowFuel, rowConso, rowFuel2, rowUse2, rowConso2, rowElec, rowShare,
      previewEl,
      h('div.car-actions', saveBtn, delBtn),
      h('h2', _t('Prix des carburants')),
      h('p.small.muted', prices?.source === 'live'
        ? _t('Moyenne de {0} stations autour de vous (flux officiel ', prices.n)
        : _t('Prix moyens indicatifs : le flux officiel est injoignable pour le moment ('),
      h('a', { href: PRICES_SOURCE, target: '_blank', rel: 'noopener' }, 'prix-carburants.gouv.fr'),
      _t('). Saisissez votre propre prix pour le remplacer.')),
      h('div.car-prices', priceRows),
    ),
  );
  sync();
}
