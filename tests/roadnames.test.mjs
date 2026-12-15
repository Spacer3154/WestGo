// Tests hors-ligne des noms de routes (docs/js/roadnames.js) : node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { normRef, normRoadText, prettyRoadName, splitRefs } from '../docs/js/roadnames.js';

test('normRef / normRoadText : numéros Bison Futé et formes longues', () => {
  assert.equal(normRef('N0012'), 'N12');
  assert.equal(normRef('D0175'), 'D175');
  assert.equal(normRef('A 84'), 'A84');
  assert.equal(normRef('RN 165'), 'N165');
  assert.equal(normRef('Rue'), null);
  assert.equal(normRoadText('Travaux sur N0176'), 'Travaux sur N176');
  assert.equal(normRoadText('à 2 km'), 'à 2 km');
  assert.equal(normRoadText('voie de droite C 3 neutralisée N0012', { strict: true }), 'voie de droite C 3 neutralisée N12');
});

test('prettyRoadName : abréviations IGN développées, casse et accents', () => {
  assert.equal(prettyRoadName('R XAVIER GRALL'), 'Rue Xavier Grall');
  assert.equal(prettyRoadName('R FREDERIC LE GUYADER'), 'Rue Frédéric Le Guyader');
  assert.equal(prettyRoadName('AV JACQUES PREVERT'), 'Avenue Jacques Prévert');
  assert.equal(prettyRoadName('RTE DE BODONOU'), 'Route de Bodonou');
  assert.equal(prettyRoadName("BD DE L'EUROPE (D112)"), "Boulevard de l'Europe (D112)");
  assert.equal(prettyRoadName('RTE DE SAINT-RENAN'), 'Route de Saint-Renan');
  assert.equal(prettyRoadName('R DU GAL DE GAULLE'), 'Rue du Général de Gaulle');
  assert.equal(prettyRoadName('R LE GAL'), 'Rue Le Gal');
  assert.equal(prettyRoadName('PL ST LOUIS'), 'Place Saint-Louis');
  assert.equal(prettyRoadName('IMP DE LA METAIRIE'), 'Impasse de la Métairie');
  assert.equal(prettyRoadName('D 650'), 'D650');
  assert.equal(prettyRoadName('VC 3'), 'C3');
  // déjà lisible (OpenStreetMap) : seul le numéro change
  assert.equal(prettyRoadName('Rue de Siam · N 12'), 'Rue de Siam · N12');
});

test('splitRefs : cartouches, parenthèses retirées', () => {
  assert.deepEqual(splitRefs('Travaux sur N0012'), ['Travaux sur ', { ref: 'N12', kind: 'n' }]);
  assert.deepEqual(splitRefs('Continuez sur Route de Brest (D5)'), ['Continuez sur Route de Brest ', { ref: 'D5', kind: 'd' }]);
  assert.deepEqual(splitRefs('Tournez à droite'), ['Tournez à droite']);
});
