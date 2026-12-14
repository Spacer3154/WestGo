// Logos des réseaux : docs/img/networks/<id>.png (recadrés, 96 px de haut).
// Sources : docs/img/networks/SOURCES.md (sites officiels des réseaux ou Wikimedia Commons).
// Un réseau absent d'ici, ou dont l'image ne charge pas, garde sa pastille aux initiales.
const LOGOS = new Set([
  'aleop', 'altobus', 'argentanbus', 'astrobus', 'astuce', 'bibus', 'breizhgo', 'brittany-ferries',
  'cap-cotentin', 'choletbus', 'cosibus', 'deep-mob', 'dinamo', 'distribus', 'finist-air', 'glazgo',
  'hobus', 'illygo', 'impulsyon', 'irigo', 'izilo', 'kiceo', 'lia', 'lila', 'lineotim', 'mat',
  'moca', 'naolib', 'nemus', 'nomad', 'oleane', 'qub', 'reseau-coralie', 'rezo-bus', 'semo',
  'setram', 'slam', 'sncf', 'sngo', 'sovetours', 'star', 'surf', 'tbk', 'tilt',
  'transmanche-ferries', 'transurbain', 'twisto', 'vikibus', 'yceo',
]);

// Cas particuliers : autre fichier, ou fond de vignette assorti au logo.
const SPECIAL = {
  'auray-bus': { file: 'glazgo.png' }, // Auray Bus est devenu Glazgo
  'glazgo-mobilites': { file: 'glazgo.png' },
  ficibus: { file: 'ficibus.png', bg: '#1f3a68' }, // logo blanc
  tub: { file: 'tub.png', bg: '#363636' }, // logo sur carré gris foncé
};

// { src, bg } ou null ; bg : fond de la vignette (blanc si null).
export function networkLogo(id) {
  const s = SPECIAL[id];
  if (s) return { src: `img/networks/${s.file}`, bg: s.bg || null };
  return LOGOS.has(id) ? { src: `img/networks/${id}.png`, bg: null } : null;
}
