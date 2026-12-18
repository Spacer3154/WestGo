// Tests hors-ligne des dates lues dans le texte des alertes (docs/js/alertdates.js) : node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { textWindows, withTextDates, activeDuring } from '../docs/js/alertdates.js';

const s = (y, m, d, h = 0, mi = 0) => new Date(y, m - 1, d, h, mi).getTime() / 1000;

test('parade : publiée le 16, appliquée le 20 de 13h15 à 17h45 seulement', () => {
  const a = withTextDates({
    title: 'Ligne 1A : La Parade du Père Noël à Cherbourg en Cotentin',
    text: 'En raison de La Parade du Père Noël à Cherbourg en Cotentin le dimanche 20 décembre 2026 de 13h15 à 17h45.\nLes arrêts « Porte du Midi » et « Caligny » ne seront pas desservis.',
    start: s(2026, 12, 16, 12), end: s(2026, 12, 20, 19),
  });
  assert.deepEqual(a.windows, [[s(2026, 12, 20, 13, 15), s(2026, 12, 20, 17, 45)]]);
  assert.equal(activeDuring(a, s(2026, 12, 18, 12)), false);
  assert.equal(activeDuring(a, s(2026, 12, 20, 14)), true);
  assert.equal(activeDuring(a, s(2026, 12, 20, 18)), false);
});

test('journée citée sans heure, année absente', () => {
  const w = textWindows('Prévisions de trafic pour la journée du samedi 19 décembre', s(2026, 12, 18, 10), s(2026, 12, 19, 23));
  assert.deepEqual(w, [[s(2026, 12, 19), s(2026, 12, 19, 23)]]);
});

test('à compter de : ouvert jusqu’à la fin du flux', () => {
  const w = textWindows('Préavis de grève à compter de jeudi 17 décembre 2026', s(2026, 12, 15, 14), s(2027, 1, 31, 23));
  assert.deepEqual(w, [[s(2026, 12, 17), s(2027, 1, 31, 23)]]);
});

test('plage de dates, et plage avec horaires quotidiens', () => {
  assert.deepEqual(textWindows('circulation interrompue du jeudi 26 novembre au vendredi 18 décembre 2026', s(2026, 11, 20), s(2026, 12, 18, 20)),
    [[s(2026, 11, 26), s(2026, 12, 18, 20)]]);
  assert.deepEqual(textWindows('Travaux du 14 au 15 décembre de 9h à 16h', s(2026, 12, 1), s(2026, 12, 31)),
    [[s(2026, 12, 14, 9), s(2026, 12, 14, 16)], [s(2026, 12, 15, 9), s(2026, 12, 15, 16)]]);
});

test('rien d’exploitable ou date hors période : on garde la période du flux', () => {
  assert.equal(textWindows('La Navette Ferry ne circulera pas de 13h15 à 17h45.', s(2026, 12, 16), s(2026, 12, 20)), null);
  assert.equal(textWindows('Du 7 au 18 décembre 2026', s(2026, 12, 7), s(2026, 12, 19, 4)), null);
  assert.equal(textWindows('Réunion publique le 5 janvier', s(2026, 11, 1), s(2026, 12, 31)), null);
  const a = { title: 'x', text: 'y', start: 1, end: 2 };
  assert.equal(withTextDates(a), a);
});
