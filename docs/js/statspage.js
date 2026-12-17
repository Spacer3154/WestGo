// Écran « Mes statistiques » (#/statistiques) : chiffres par période, lignes et arrêts fréquents, habitudes,
// historique des trajets guidés, accès à la Rétro de l'année. Données 100 % locales (stats.js, db.js).

import {
  listTrips, aggregate, periodRange, retroYear, sampleTrips, statsEnabled, setStatsEnabled,
  kmLabel, minLabel, kgLabel, favoriteHour, persona, co2Equivalent, WEEKDAYS, MODE_COLOR, MODE_EMOJI,
} from './stats.js';
import { removeTrip, clearTrips } from './db.js';
import { t as _t, LOCALE } from './i18n.js';

const PERIODS = [['week', _t('Semaine')], ['month', _t('Mois')], ['year', _t('Année')], ['all', _t('Tout')]];
const PERIOD_KEY = 'stats-period';

const hex = (c) => (c ? (c.startsWith('#') ? c : `#${c}`) : null);

export async function renderStatsPage(view, { h, badge, toast }) {
  let period = sessionStorage.getItem(PERIOD_KEY) || 'year';
  const root = h('div.stats');
  view.append(root);

  async function openRetroFor(example) {
    const { openRetro } = await import('./retro.js');
    const all = example ? [] : await listTrips();
    const year = example ? new Date().getFullYear() : retroYear(all);
    const trips = example ? sampleTrips(year) : all.filter((t) => new Date(t.endedAt).getFullYear() === year);
    openRetro({ trips, year, h, toast, example });
  }

  async function draw() {
    const [all, enabled] = await Promise.all([listTrips().catch(() => []), statsEnabled()]);
    const range = periodRange(period);
    const trips = all.filter((t) => t.endedAt >= range.from && t.endedAt <= range.to);
    const s = aggregate(trips);
    const year = retroYear(all);
    const yearCount = all.filter((t) => new Date(t.endedAt).getFullYear() === year).length;

    const chips = h('div.stats-chips', { role: 'tablist' }, PERIODS.map(([k, label]) => h('button.chip', {
      type: 'button', role: 'tab', 'aria-selected': String(k === period), class: k === period ? 'chip active' : 'chip',
      onclick: () => { period = k; sessionStorage.setItem(PERIOD_KEY, k); draw(); },
    }, label)));

    const retro = h('section.stats-retro',
      h('div.stats-retro-txt',
        h('div.stats-retro-kicker', _t('Rétro WestGo')),
        h('h2', _t('Votre année {0}', year)),
        h('p', yearCount ? _t('{0} trajet{1} à revivre, et une story prête pour Instagram.', yearCount, yearCount > 1 ? 's' : '') : _t('Pas encore de trajet cette année : découvrez à quoi ressemblera votre récap.'))),
      h('div.stats-retro-acts',
        yearCount ? h('button.btn.stats-retro-btn', { type: 'button', onclick: () => openRetroFor(false) }, _t('▶ Lancer ma Rétro')) : null,
        h('button.btn.btn-ghost.stats-retro-btn2', { type: 'button', onclick: () => openRetroFor(true) }, yearCount ? _t('Voir un exemple') : _t('▶ Voir un exemple'))));

    const parts = [chips, retro];
    if (!enabled) parts.push(h('p.stats-note', _t('L\'enregistrement des trajets est désactivé (voir en bas de page).')));

    if (!s.trips) {
      parts.push(h('div.empty-state', h('div.stats-empty-emoji', '📊'), h('h2', _t('Aucun trajet sur cette période')),
        h('p', _t('Vos trajets sont comptés quand vous suivez un itinéraire avec le guidage (transports ou voiture). Tout reste sur votre téléphone.')),
        h('a.btn', { href: '#/itineraire' }, _t('Préparer un itinéraire'))));
    } else {
      const tile = (val, label, col, sub) => h('div.stat-tile', { style: { '--c': col } }, h('strong', val), h('span', label), sub ? h('small', sub) : null);
      parts.push(h('div.stat-tiles',
        tile(String(s.trips), s.trips > 1 ? 'trajets' : 'trajet', '#2ec4b6', _t('{0} jour{1} actif{2}', s.activeDays, s.activeDays > 1 ? 's' : '', s.activeDays > 1 ? 's' : '')),
        tile(kmLabel(s.km), 'parcourus', '#f5a524', s.walkKm >= 0.1 ? _t('+ {0} à pied', kmLabel(s.walkKm)) : null),
        tile(minLabel(s.min), _t('en route'), '#7c5cff', s.rideMin ? _t('{0} à bord', minLabel(s.rideMin)) : null),
        s.carKg > 0
          ? tile(kgLabel(s.savedKg), _t('de CO₂ évités'), '#22c55e', co2Equivalent(s.savedKg))
          : tile(kgLabel(s.kg), _t('de CO₂ émis'), '#94a3b8', null)));

      // modes
      const modes = s.modes.filter((m) => m.km > 0);
      const total = modes.reduce((t, m) => t + m.km, 0) || 1;
      parts.push(h('section.stats-sec', h('h2', _t('Modes de transport')),
        h('div.stats-modebar', modes.map((m) => h('span', { style: { width: `${(m.km / total) * 100}%`, background: MODE_COLOR[m.key] || '#5b6b80' }, title: _t(m.key) }))),
        h('ul.stats-legend', modes.map((m) => h('li', h('i', { style: { background: MODE_COLOR[m.key] || '#5b6b80' } }),
          h('span', `${MODE_EMOJI[m.key] || ''} ${_t(m.key)}`), h('span.muted', `${kmLabel(m.km)}${m.n ? ` · ${m.n}×` : ''}`))))));

      // lignes
      if (s.lines.length) {
        parts.push(h('section.stats-sec', h('h2', _t('Lignes les plus prises')),
          h('ol.stats-rank', s.lines.slice(0, 8).map((l) => h('li',
            badge({ short_name: l.line, color: hex(l.color) || MODE_COLOR[l.mode], text_color: hex(l.textColor) || '#fff', type: l.type }),
            h('div.row-main', h('div.row-title', l.netName || _t(l.mode)), h('div.row-sub', `${MODE_EMOJI[l.mode] || ''} ${_t(l.mode)} · ${kmLabel(l.km)} · ${minLabel(l.min)}`)),
            h('strong.stats-count', `${l.n}×`))))));
      }

      // arrêts et destinations
      if (s.stops.length || s.places.length) {
        const rank = (arr) => h('ol.stats-rank.stats-rank-plain', arr.slice(0, 5).map((x) => h('li', h('div.row-main', h('div.row-title', x.key)), h('strong.stats-count', `${x.n}×`))));
        parts.push(h('section.stats-sec', h('h2', _t('Arrêts fréquents')), s.stops.length ? rank(s.stops) : h('p.muted', '—'),
          s.places.length ? [h('h3', _t('Destinations')), rank(s.places)] : null,
          s.networks.length > 1 ? h('p.small.muted', _t('Réseaux : {0}', s.networks.map((n) => n.key).join(', '))) : null));
      }

      // habitudes
      const fav = favoriteHour(s);
      const maxH = Math.max(...s.hours, 1);
      const maxW = Math.max(...s.weekdays, 1);
      parts.push(h('section.stats-sec', h('h2', _t('Habitudes')),
        h('p', _t('Vous voyagez surtout {0}. Profil : ', fav.label), h('strong', `${persona(s).emoji} ${persona(s).title}`), '.'),
        h('div.stats-hours', { 'aria-label': _t('Trajets par heure de départ') }, s.hours.map((n, hr) => h('span', { title: _t('{0} h : {1}', hr, n), style: { height: `${Math.max(3, (n / maxH) * 100)}%` }, class: n === maxH ? 'top' : null }))),
        h('div.stats-hours-axis', h('span', _t('0 h')), h('span', _t('6 h')), h('span', _t('12 h')), h('span', _t('18 h')), h('span', _t('23 h'))),
        h('ul.stats-week', s.weekdays.map((n, k) => h('li', h('span', WEEKDAYS[k].slice(0, 3)),
          h('span.stats-week-track', h('span', { style: { width: `${(n / maxW) * 100}%` } })), h('span.muted', String(n))))),
        s.bestStreak > 1 ? h('p.small.muted', _t('Plus longue série : {0} jours d\'affilée.', s.bestStreak)) : null));

      if (s.carTrips) {
        parts.push(h('section.stats-sec', h('h2', _t('🚗 Voiture')),
          h('p', _t('{0} trajet{1} guidé{2}, {3}, {4} au volant.', s.carTrips, s.carTrips > 1 ? 's' : '', s.carTrips > 1 ? 's' : '', kmLabel(s.carKm), minLabel(s.carMin))),
          h('p.small.muted', [
            s.eur ? _t('Carburant estimé : {0}', s.eur.toLocaleString(LOCALE, { style: 'currency', currency: 'EUR' })) : null,
            s.liters ? _t('{0} L', s.liters.toLocaleString(LOCALE, { maximumFractionDigits: 1 })) : null,
            s.kwh ? _t('{0} kWh', s.kwh.toLocaleString(LOCALE, { maximumFractionDigits: 1 })) : null,
          ].filter(Boolean).join(' · ') || _t('D\'après le profil « Ma voiture ».'))));
      }

      // story de la période
      parts.push(h('section.stats-sec.stats-share',
        h('button.btn', { type: 'button', onclick: async () => {
          const [{ drawStory }, { shareStory }] = await Promise.all([import('./story.js'), import('./retro.js')]);
          const title = period === 'year' ? _t('Mon année {0}', new Date().getFullYear()) : period === 'month' ? _t('Mon mois de {0}', range.label.split(' ')[0]) : period === 'week' ? _t('Ma semaine') : _t('Mes trajets');
          shareStory(await drawStory(s, { title }), { toast });
        } }, _t('↗ Partager ces chiffres en story'))));

      // historique
      const recent = [...trips].sort((a, b) => b.endedAt - a.endedAt).slice(0, 30);
      parts.push(h('section.stats-sec', h('h2', _t('Historique')),
        h('ul.stats-history', recent.map((t) => {
          const row = h('li',
            h('span.stats-hist-ico', t.kind === 'car' ? '🚗' : (t.legs || []).map((l) => MODE_EMOJI[l.mode] || '🚌').slice(0, 3).join('')),
            h('div.row-main',
              h('div.row-title', `${t.from || '?'} → ${t.to || '?'}`),
              h('div.row-sub', [new Date(t.endedAt).toLocaleDateString(LOCALE, { weekday: 'short', day: 'numeric', month: 'short' }),
                kmLabel(t.km || 0), minLabel(t.min || 0), t.kind !== 'car' ? (t.legs || []).map((l) => l.line).join(' › ') : null, t.complete ? null : 'interrompu'].filter(Boolean).join(' · '))),
            h('button.icon-btn.stats-del', { type: 'button', 'aria-label': _t('Supprimer ce trajet'), title: _t('Supprimer'), onclick: async () => { await removeTrip(t.id); draw(); } }, '✕'));
          return row;
        })),
        trips.length > recent.length ? h('p.small.muted', _t('… et {0} trajets plus anciens.', trips.length - recent.length)) : null));
    }

    // réglages
    const toggle = h('input', { type: 'checkbox', checked: enabled });
    toggle.addEventListener('change', () => setStatsEnabled(toggle.checked).then(draw));
    let armed = false;
    const clearBtn = h('button.btn.btn-ghost', { type: 'button', disabled: !all.length, onclick: async () => {
      if (!armed) { armed = true; clearBtn.textContent = _t('Toucher encore pour tout effacer'); setTimeout(() => { armed = false; clearBtn.textContent = _t('Effacer l\'historique'); }, 4000); return; }
      await clearTrips();
      toast(_t('Historique effacé'));
      draw();
    } }, _t('Effacer l\'historique'));
    parts.push(h('section.stats-sec.prose',
      h('h2', _t('Confidentialité')),
      h('label.setting-row', toggle, _t(' Enregistrer mes trajets guidés pour les statistiques')),
      h('p.small.muted', _t('Gardé uniquement sur ce téléphone ({0} trajet{1}) : départ, arrivée, lignes, distance et durée, jamais le tracé GPS. ', all.length, all.length > 1 ? 's' : '')
        + _t('Inclus dans l\'export des favoris (Favoris › Exporter).')),
      clearBtn));

    root.replaceChildren(...parts);
  }

  const onTrip = () => draw();
  window.addEventListener('westgo:trip', onTrip);
  await draw();
  return () => window.removeEventListener('westgo:trip', onTrip);
}
