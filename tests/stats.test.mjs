// Tests hors-ligne des statistiques (docs/js/stats.js) : node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { aggregate, legMode, periodRange, wrappedYear, persona, sampleTrips, kmLabel, minLabel, kgLabel } from '../docs/js/stats.js';

const at = (y, m, d, hr = 8) => new Date(y, m, d, hr).getTime();
const transit = (start, legs, extra = {}) => ({
  id: String(start), kind: 'transit', startedAt: start, endedAt: start + 1800000, from: 'Maison', to: legs[legs.length - 1].toName,
  km: legs.reduce((s, l) => s + l.km, 0), min: 30, kg: 0.1, carKg: 1, walkM: 400, legs, ...extra,
});
const A = { mode: 'Tram', type: 0, line: 'A', netId: 'star', netName: 'STAR', fromName: 'République', toName: 'Villejean', km: 4, min: 12 };
const C4 = { mode: 'Bus', type: 3, line: 'C4', netId: 'star', netName: 'STAR', fromName: 'République', toName: 'Cesson', km: 8, min: 20 };

test('legMode : autocars, trains, types GTFS', () => {
  assert.equal(legMode(3, 'STAR', 5), 'Bus');
  assert.equal(legMode(3, 'BreizhGo', 5), 'Autocar');
  assert.equal(legMode(3, 'STAR', 30), 'Autocar');
  assert.equal(legMode(0), 'Tram');
  assert.equal(legMode(2), 'Train');
  assert.equal(legMode(106), 'Train');
});

test('aggregate : totaux, lignes, arrêts, séries de jours', () => {
  const trips = [
    transit(at(2026, 0, 5), [A]),
    transit(at(2026, 0, 6), [A, C4]),
    transit(at(2026, 0, 7, 18), [C4]),
    transit(at(2026, 0, 10), [A]),
    { id: 'car', kind: 'car', startedAt: at(2026, 1, 1), endedAt: at(2026, 1, 1) + 3600000, from: 'Rennes', to: 'Vitré', km: 40, min: 45, kg: 6, eur: 5 },
  ];
  const s = aggregate(trips);
  assert.equal(s.trips, 5);
  assert.equal(s.transitTrips, 4);
  assert.equal(s.carTrips, 1);
  assert.equal(s.km, 4 + 12 + 8 + 4 + 40);
  assert.equal(s.carKm, 40);
  assert.equal(s.lines[0].line, 'A');
  assert.equal(s.lines[0].n, 3);
  assert.equal(s.lines[1].line, 'C4');
  assert.equal(s.stops[0].key, 'République');
  assert.equal(s.transfers, 1);
  assert.equal(s.bestStreak, 3);
  assert.equal(s.activeDays, 5);
  assert.ok(Math.abs(s.savedKg - 3.6) < 1e-9);
  assert.equal(s.modes[0].key, 'Voiture');
  assert.equal(s.weekdays[0], 1); // lundi 5 janvier 2026
  assert.equal(s.hours[8], 4);
  assert.equal(s.eur, 5);
});

test('aggregate : liste vide', () => {
  const s = aggregate([]);
  assert.equal(s.trips, 0);
  assert.equal(s.lines.length, 0);
  assert.equal(persona(s).title, 'Voyageur en devenir');
});

test('périodes et année du Wrapped', () => {
  const now = new Date(2026, 11, 17, 10);
  assert.equal(periodRange('year', now).from, new Date(2026, 0, 1).getTime());
  assert.equal(new Date(periodRange('week', now).from).getDay(), 1);
  assert.equal(wrappedYear([], now), 2026);
  assert.equal(wrappedYear([{ endedAt: at(2025, 5, 1) }], new Date(2026, 2, 1)), 2025);
  assert.equal(wrappedYear([], new Date(2026, 2, 1)), 2026);
});

test('exemple : trajets plausibles et agrégeables', () => {
  const t = sampleTrips(2025);
  assert.ok(t.length > 100);
  const s = aggregate(t);
  assert.ok(s.lines.length >= 4);
  assert.ok(s.savedKg > 0);
});

test('libellés', () => {
  assert.equal(kmLabel(0.42), '420 m');
  assert.equal(kmLabel(3.25), '3,3 km');
  assert.equal(minLabel(75), '1 h 15');
  assert.equal(kgLabel(0.5), '500 g');
});
