// Écran « Mes statistiques » (#/statistiques) : chiffres par période, lignes et arrêts fréquents, habitudes,
// historique des trajets guidés, accès au Wrapped de l'année. Données 100 % locales (stats.js, db.js).

import {
  listTrips, aggregate, periodRange, wrappedYear, sampleTrips, statsEnabled, setStatsEnabled,
  kmLabel, minLabel, kgLabel, favoriteHour, persona, co2Equivalent, WEEKDAYS, MODE_COLOR, MODE_EMOJI,
} from './stats.js';
import { removeTrip, clearTrips } from './db.js';

const PERIODS = [['week', 'Semaine'], ['month', 'Mois'], ['year', 'Année'], ['all', 'Tout']];
const PERIOD_KEY = 'stats-period';

const hex = (c) => (c ? (c.startsWith('#') ? c : `#${c}`) : null);

export async function renderStatsPage(view, { h, badge, toast }) {
  let period = sessionStorage.getItem(PERIOD_KEY) || 'year';
  const root = h('div.stats');
  view.append(root);

  async function openWrappedFor(example) {
    const { openWrapped } = await import('./wrapped.js');
    const all = example ? [] : await listTrips();
    const year = example ? new Date().getFullYear() : wrappedYear(all);
    const trips = example ? sampleTrips(year) : all.filter((t) => new Date(t.endedAt).getFullYear() === year);
    openWrapped({ trips, year, h, toast, example });
  }

  async function draw() {
    const [all, enabled] = await Promise.all([listTrips().catch(() => []), statsEnabled()]);
    const range = periodRange(period);
    const trips = all.filter((t) => t.endedAt >= range.from && t.endedAt <= range.to);
    const s = aggregate(trips);
    const year = wrappedYear(all);
    const yearCount = all.filter((t) => new Date(t.endedAt).getFullYear() === year).length;

    const chips = h('div.stats-chips', { role: 'tablist' }, PERIODS.map(([k, label]) => h('button.chip', {
      type: 'button', role: 'tab', 'aria-selected': String(k === period), class: k === period ? 'chip active' : 'chip',
      onclick: () => { period = k; sessionStorage.setItem(PERIOD_KEY, k); draw(); },
    }, label)));

    const wrapped = h('section.stats-wrapped',
      h('div.stats-wrapped-txt',
        h('div.stats-wrapped-kicker', 'WestGo Wrapped'),
        h('h2', `Votre année ${year}`),
        h('p', yearCount ? `${yearCount} trajet${yearCount > 1 ? 's' : ''} à revivre, et une story prête pour Instagram.` : 'Pas encore de trajet cette année : découvrez à quoi ressemblera votre récap.')),
      h('div.stats-wrapped-acts',
        yearCount ? h('button.btn.stats-wrapped-btn', { type: 'button', onclick: () => openWrappedFor(false) }, '▶ Lancer mon Wrapped') : null,
        h('button.btn.btn-ghost.stats-wrapped-btn2', { type: 'button', onclick: () => openWrappedFor(true) }, yearCount ? 'Voir un exemple' : '▶ Voir un exemple')));

    const parts = [chips, wrapped];
    if (!enabled) parts.push(h('p.stats-note', 'L\'enregistrement des trajets est désactivé (voir en bas de page).'));

    if (!s.trips) {
      parts.push(h('div.empty-state', h('div.stats-empty-emoji', '📊'), h('h2', 'Aucun trajet sur cette période'),
        h('p', 'Vos trajets sont comptés quand vous suivez un itinéraire avec le guidage (transports ou voiture). Tout reste sur votre téléphone.'),
        h('a.btn', { href: '#/itineraire' }, 'Préparer un itinéraire')));
    } else {
      const tile = (val, label, col, sub) => h('div.stat-tile', { style: { '--c': col } }, h('strong', val), h('span', label), sub ? h('small', sub) : null);
      parts.push(h('div.stat-tiles',
        tile(String(s.trips), s.trips > 1 ? 'trajets' : 'trajet', '#2ec4b6', `${s.activeDays} jour${s.activeDays > 1 ? 's' : ''} actif${s.activeDays > 1 ? 's' : ''}`),
        tile(kmLabel(s.km), 'parcourus', '#f5a524', s.walkKm >= 0.1 ? `+ ${kmLabel(s.walkKm)} à pied` : null),
        tile(minLabel(s.min), 'en route', '#7c5cff', s.rideMin ? `${minLabel(s.rideMin)} à bord` : null),
        s.carKg > 0
          ? tile(kgLabel(s.savedKg), 'de CO₂ évités', '#22c55e', co2Equivalent(s.savedKg))
          : tile(kgLabel(s.kg), 'de CO₂ émis', '#94a3b8', null)));

      // modes
      const modes = s.modes.filter((m) => m.km > 0);
      const total = modes.reduce((t, m) => t + m.km, 0) || 1;
      parts.push(h('section.stats-sec', h('h2', 'Modes de transport'),
        h('div.stats-modebar', modes.map((m) => h('span', { style: { width: `${(m.km / total) * 100}%`, background: MODE_COLOR[m.key] || '#5b6b80' }, title: m.key }))),
        h('ul.stats-legend', modes.map((m) => h('li', h('i', { style: { background: MODE_COLOR[m.key] || '#5b6b80' } }),
          h('span', `${MODE_EMOJI[m.key] || ''} ${m.key}`), h('span.muted', `${kmLabel(m.km)}${m.n ? ` · ${m.n}×` : ''}`))))));

      // lignes
      if (s.lines.length) {
        parts.push(h('section.stats-sec', h('h2', 'Lignes les plus prises'),
          h('ol.stats-rank', s.lines.slice(0, 8).map((l) => h('li',
            badge({ short_name: l.line, color: hex(l.color) || MODE_COLOR[l.mode], text_color: hex(l.textColor) || '#fff', type: l.type }),
            h('div.row-main', h('div.row-title', l.netName || l.mode), h('div.row-sub', `${MODE_EMOJI[l.mode] || ''} ${l.mode} · ${kmLabel(l.km)} · ${minLabel(l.min)}`)),
            h('strong.stats-count', `${l.n}×`))))));
      }

      // arrêts et destinations
      if (s.stops.length || s.places.length) {
        const rank = (arr) => h('ol.stats-rank.stats-rank-plain', arr.slice(0, 5).map((x) => h('li', h('div.row-main', h('div.row-title', x.key)), h('strong.stats-count', `${x.n}×`))));
        parts.push(h('section.stats-sec', h('h2', 'Arrêts fréquents'), s.stops.length ? rank(s.stops) : h('p.muted', '—'),
          s.places.length ? [h('h3', 'Destinations'), rank(s.places)] : null,
          s.networks.length > 1 ? h('p.small.muted', `Réseaux : ${s.networks.map((n) => n.key).join(', ')}`) : null));
      }

      // habitudes
      const fav = favoriteHour(s);
      const maxH = Math.max(...s.hours, 1);
      const maxW = Math.max(...s.weekdays, 1);
      parts.push(h('section.stats-sec', h('h2', 'Habitudes'),
        h('p', `Vous voyagez surtout ${fav.label}. Profil : `, h('strong', `${persona(s).emoji} ${persona(s).title}`), '.'),
        h('div.stats-hours', { 'aria-label': 'Trajets par heure de départ' }, s.hours.map((n, hr) => h('span', { title: `${hr} h : ${n}`, style: { height: `${Math.max(3, (n / maxH) * 100)}%` }, class: n === maxH ? 'top' : null }))),
        h('div.stats-hours-axis', h('span', '0 h'), h('span', '6 h'), h('span', '12 h'), h('span', '18 h'), h('span', '23 h')),
        h('ul.stats-week', s.weekdays.map((n, k) => h('li', h('span', WEEKDAYS[k].slice(0, 3)),
          h('span.stats-week-track', h('span', { style: { width: `${(n / maxW) * 100}%` } })), h('span.muted', String(n))))),
        s.bestStreak > 1 ? h('p.small.muted', `Plus longue série : ${s.bestStreak} jours d'affilée.`) : null));

      if (s.carTrips) {
        parts.push(h('section.stats-sec', h('h2', '🚗 Voiture'),
          h('p', `${s.carTrips} trajet${s.carTrips > 1 ? 's' : ''} guidé${s.carTrips > 1 ? 's' : ''}, ${kmLabel(s.carKm)}, ${minLabel(s.carMin)} au volant.`),
          h('p.small.muted', [
            s.eur ? `Carburant estimé : ${s.eur.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}` : null,
            s.liters ? `${s.liters.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} L` : null,
            s.kwh ? `${s.kwh.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} kWh` : null,
          ].filter(Boolean).join(' · ') || 'D\'après le profil « Ma voiture ».')));
      }

      // story de la période
      parts.push(h('section.stats-sec.stats-share',
        h('button.btn', { type: 'button', onclick: async () => {
          const [{ drawStory }, { shareStory }] = await Promise.all([import('./story.js'), import('./wrapped.js')]);
          const title = period === 'year' ? `Mon année ${new Date().getFullYear()}` : period === 'month' ? `Mon mois de ${range.label.split(' ')[0]}` : period === 'week' ? 'Ma semaine' : 'Mes trajets';
          shareStory(await drawStory(s, { title }), { toast });
        } }, '↗ Partager ces chiffres en story')));

      // historique
      const recent = [...trips].sort((a, b) => b.endedAt - a.endedAt).slice(0, 30);
      parts.push(h('section.stats-sec', h('h2', 'Historique'),
        h('ul.stats-history', recent.map((t) => {
          const row = h('li',
            h('span.stats-hist-ico', t.kind === 'car' ? '🚗' : (t.legs || []).map((l) => MODE_EMOJI[l.mode] || '🚌').slice(0, 3).join('')),
            h('div.row-main',
              h('div.row-title', `${t.from || '?'} → ${t.to || '?'}`),
              h('div.row-sub', [new Date(t.endedAt).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }),
                kmLabel(t.km || 0), minLabel(t.min || 0), t.kind !== 'car' ? (t.legs || []).map((l) => l.line).join(' › ') : null, t.complete ? null : 'interrompu'].filter(Boolean).join(' · '))),
            h('button.icon-btn.stats-del', { type: 'button', 'aria-label': 'Supprimer ce trajet', title: 'Supprimer', onclick: async () => { await removeTrip(t.id); draw(); } }, '✕'));
          return row;
        })),
        trips.length > recent.length ? h('p.small.muted', `… et ${trips.length - recent.length} trajets plus anciens.`) : null));
    }

    // réglages
    const toggle = h('input', { type: 'checkbox', checked: enabled });
    toggle.addEventListener('change', () => setStatsEnabled(toggle.checked).then(draw));
    let armed = false;
    const clearBtn = h('button.btn.btn-ghost', { type: 'button', disabled: !all.length, onclick: async () => {
      if (!armed) { armed = true; clearBtn.textContent = 'Toucher encore pour tout effacer'; setTimeout(() => { armed = false; clearBtn.textContent = 'Effacer l\'historique'; }, 4000); return; }
      await clearTrips();
      toast('Historique effacé');
      draw();
    } }, 'Effacer l\'historique');
    parts.push(h('section.stats-sec.prose',
      h('h2', 'Confidentialité'),
      h('label.setting-row', toggle, ' Enregistrer mes trajets guidés pour les statistiques'),
      h('p.small.muted', `Gardé uniquement sur ce téléphone (${all.length} trajet${all.length > 1 ? 's' : ''}) : départ, arrivée, lignes, distance et durée, jamais le tracé GPS. `
        + 'Inclus dans l\'export des favoris (Favoris › Exporter).'),
      clearBtn));

    root.replaceChildren(...parts);
  }

  const onTrip = () => draw();
  window.addEventListener('westgo:trip', onTrip);
  await draw();
  return () => window.removeEventListener('westgo:trip', onTrip);
}
