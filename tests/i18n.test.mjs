// Dictionnaires de traduction (docs/i18n/*.json) : JSON valide, clés encore utilisées par le code,
// et pas de variable {n} inventée par une traduction.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const read = (p) => readFileSync(join(root, p), 'utf8');

// Clés passées par une variable (jours, mois, points cardinaux, modes des statistiques…).
const DYNAMIC = [
  'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche',
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
  'le nord', 'le nord-est', "l'est", 'le sud-est', 'le sud', 'le sud-ouest', "l'ouest", 'le nord-ouest',
  'Voiture', 'Marche', 'Autocar', 'Tram', 'Métro', 'Train', 'Bus', 'Bateau', 'Téléphérique', 'Funiculaire', 'Trolley', 'Monorail',
  'Pas de vigilance particulière.', 'Faites attention.', 'verte', 'jaune', 'orange', 'rouge',
  'On vous invite à limiter vos déplacements et à faire preuve de la plus grande vigilance.',
  'Ne paniquez pas, limitez vos déplacements au strict minimum et ne sortez que quand c\'est réellement nécessaire.',
];

function sourceKeys() {
  const keys = new Set(DYNAMIC);
  // Villes des réseaux (pipeline/sources.toml), traduites à l'affichage.
  for (const m of read('pipeline/sources.toml').matchAll(/^\s*city = "([^"]+)"/gm)) keys.add(m[1]);
  const unesc = (s, q) => s.replace(new RegExp(`\\\\([${q}\\\\])`, 'g'), '$1').replace(/\\n/g, '\n');
  for (const f of readdirSync(join(root, 'docs/js'))) {
    for (const m of read(`docs/js/${f}`).matchAll(/_t\('((?:[^'\\]|\\.)*)'/g)) keys.add(unesc(m[1], "'"));
  }
  const javaDir = 'android/app/src/main/java/io/github/spacer3154/westgo';
  for (const f of readdirSync(join(root, javaDir))) {
    for (const m of read(`${javaDir}/${f}`).matchAll(/I18n\.t\("((?:[^"\\]|\\.)*)"/g)) keys.add(unesc(m[1], '"'));
  }
  return keys;
}

const langs = readdirSync(join(root, 'docs/i18n')).filter((f) => f.endsWith('.json'));
const known = sourceKeys();

test('chaque langue de i18n.js a son dictionnaire', () => {
  const ids = [...read('docs/js/i18n.js').matchAll(/\{ id: '([a-z-]+)'/g)].map((m) => m[1]).filter((id) => id !== 'fr');
  assert.deepEqual(ids.map((id) => `${id}.json`).sort(), [...langs].sort());
});

for (const file of langs) {
  test(`dictionnaire ${file}`, () => {
    const dict = JSON.parse(read(`docs/i18n/${file}`));
    for (const [k, v] of Object.entries(dict)) {
      assert.equal(typeof v, 'string', k);
      assert.ok(known.has(k), `${file} : clé qui n'existe plus dans le code : « ${k} »`);
      const allowed = new Set(k.match(/\{\d+\}/g) || []);
      for (const p of v.match(/\{\d+\}/g) || []) assert.ok(allowed.has(p), `${file} : ${p} inconnu dans « ${v} »`);
    }
  });
}
