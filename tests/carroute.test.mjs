// Tests hors-ligne du calcul d'itinéraire voiture (docs/js/carroute.js) : node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { ignName, similar, keepReasonable, score, cumulative, decodePolyline6 } from '../docs/js/carroute.js';

// Tracé sinueux de ~400 km (une sinusoïde le long d'un parallèle), un point tous les ~50 m.
function winding(n = 8000, phase = 0, amp = 0.01) {
  const coords = [];
  for (let i = 0; i < n; i++) coords.push([-4.6 + i * 0.000675, 48.4 + amp * Math.sin(i / 40 + phase)]);
  return coords;
}
function route(coords, extra = {}) {
  const cum = cumulative(coords);
  return { coords, cum, distM: cum[cum.length - 1], steps: [], motorwayKm: 0, fastKm: 0, ruralKm: 1, urbanKm: 0, tollKm: 0, risk: 1, events: [], ...extra };
}

test('ignName : texte, objet BD TOPO et objet JSON tronqué', () => {
  assert.equal(ignName({ name: 'RTE DE SAINT-RENAN' }), 'RTE DE SAINT-RENAN');
  assert.equal(ignName({ name: { nom_1_droite: 'BD DE L\'EUROPE', cpx_numero: 'D112' } }), 'BD DE L\'EUROPE (D112)');
  assert.equal(ignName({ name: 'toroute des Estuaires", "nature": "Type autoroutier", "cpx_numero": "A84", "x' }), 'A84');
  assert.equal(ignName({ name: '{"nom_1_gauc' }), '');
});

test('similar : un même long tracé, plus ou moins détaillé, est reconnu', () => {
  const full = winding();
  const coarse = full.filter((_, i) => i % 7 === 0);
  assert.ok(similar(route(full), route(coarse)));
  // un tracé parallèle à ~1 km n'est pas le même
  assert.ok(!similar(route(full), route(winding(8000, 0).map(([x, y]) => [x, y + 0.01]))));
});

test('keepReasonable : la variante « le plus court » bien plus lente ou par un chemin est écartée', () => {
  const c = winding(2000);
  const fastest = route(c, { kind: 'fastest', trafficDurS: 320 * 60 });
  const shortest = route(c, { kind: 'shortest', trafficDurS: 403 * 60 }); // Plouzané → Cherbourg par le centre de Brest
  const close = route(c, { kind: 'alt', trafficDurS: 340 * 60 });
  const gravel = route(c, { kind: 'shortest', trafficDurS: 325 * 60, unpavedKm: 0.6 });
  assert.deepEqual(keepReasonable([fastest, shortest, close, gravel]), [fastest, close]);
});

test('keepReasonable : « sans autoroute » garde une marge plus large quand le plus rapide en prend', () => {
  const c = winding(2000);
  const fastest = route(c, { kind: 'fastest', trafficDurS: 240 * 60, motorwayKm: 300 });
  const nomw = route(c, { kind: 'nomotorway', trafficDurS: 310 * 60, motorwayKm: 0 });
  assert.deepEqual(keepReasonable([fastest, nomw]), [fastest, nomw]);
});

test('score : « Recommandé » ne va pas à un trajet bien plus lent, même moins cher', () => {
  const c = winding(2000);
  const fastest = route(c, { kind: 'fastest', trafficDurS: 60 * 60, distM: 90000 });
  const slow = route(c, { kind: 'shortest', trafficDurS: 75 * 60, distM: 60000 });
  score([fastest, slow], { car: null, prices: null, passengers: 1 });
  assert.ok(fastest.tags.includes('Recommandé'));
  assert.ok(!slow.tags.includes('Recommandé'));
});

test('decodePolyline6 : tracé Valhalla (précision 6)', () => {
  // exemple de la documentation Valhalla / Google, en précision 1e-6
  const pts = decodePolyline6('_izlhA~rlgdF_{geC~ywl@_kwzCn`{nI');
  assert.deepEqual(pts.map(([x, y]) => [+x.toFixed(3), +y.toFixed(3)]), [[-120.2, 38.5], [-120.95, 40.7], [-126.453, 43.252]]);
});
