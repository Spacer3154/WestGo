// Noms de routes lisibles :
//  - numéros normalisés (« N0012 » de Bison Futé → « N12 », « RD 650 » → « D650 », « A 84 » → « A84 ») ;
//  - noms de voies de la BD TOPO IGN remis en clair (« R XAVIER GRALL » → « Rue Xavier Grall »,
//    « BD DE L'EUROPE » → « Boulevard de l'Europe ») ;
//  - cartouches façon panneaux français (roadNodes) : A et N rouges, D jaunes, E verts, M cyan, C blancs.
// Module sans dépendance (testé hors-ligne : tests/roadnames.test.mjs).

// Préfixe (A, N, D, M, C, E, et leurs formes longues RN, RD, VC…), zéros de tête, numéro, éventuel suffixe (N165a, D7A).
const REF_SRC = '\\b(RN|RD|RC|RM|VC|A|N|D|M|C|E)\\s?0*(\\d{1,4})([a-zA-Z]?)(?![\\w\'’])';
const LONG = { RN: 'N', RD: 'D', RC: 'C', RM: 'M', VC: 'C' };

function refOf(prefix, num, suffix) {
  const p = LONG[prefix.toUpperCase()] || prefix.toUpperCase();
  return `${p}${num}${suffix ? suffix.toLowerCase() : ''}`;
}

/** « N0012 » → « N12 », « RD 650 » → « D650 » ; renvoie null si ce n'est pas un numéro de route. */
export function normRef(s) {
  const m = new RegExp(`^${REF_SRC}$`).exec(String(s || '').trim());
  return m ? refOf(m[1], m[2], m[3]) : null;
}

/**
 * Normalise tous les numéros de route d'un texte (« Travaux sur N0012 » → « Travaux sur N12 »).
 * En `strict`, seuls les numéros à zéros de tête (N0012, D0175 : format Bison Futé) sont touchés, pour
 * un texte libre où « C 3 » ou « E 5 » pourraient être autre chose.
 */
export function normRoadText(text, { strict = false } = {}) {
  if (!text) return text || '';
  const re = strict ? /\b([ANDMCE])0+(\d{1,4})([a-zA-Z]?)(?![\w'’])/g : new RegExp(REF_SRC, 'g');
  return String(text).replace(re, (all, p, n, x) => {
    // « A 2 » isolé au milieu d'une phrase (« à 2 km ») : on ne touche qu'à la casse majuscule
    if (p !== p.toUpperCase()) return all;
    return refOf(p, n, x);
  });
}

// ---------------------------------------------------------------- noms de voies BD TOPO

// Types de voie abrégés (BD TOPO / FANTOIR), seulement en tête du nom.
const VOIE = {
  R: 'Rue', RUE: 'Rue', AV: 'Avenue', AVE: 'Avenue', BD: 'Boulevard', BLD: 'Boulevard', BOUL: 'Boulevard',
  RTE: 'Route', CHE: 'Chemin', CHEM: 'Chemin', CHM: 'Chemin', ALL: 'Allée', ALLEE: 'Allée', IMP: 'Impasse',
  PL: 'Place', QU: 'Quai', QUAI: 'Quai', CRS: 'Cours', PAS: 'Passage', PASS: 'Passage', SQ: 'Square',
  PROM: 'Promenade', ESP: 'Esplanade', FG: 'Faubourg', FBG: 'Faubourg', HAM: 'Hameau', LD: 'Lieu-dit',
  LOT: 'Lotissement', RES: 'Résidence', RLE: 'Ruelle', RPT: 'Rond-point', RDPT: 'Rond-point', TSSE: 'Terrasse',
  TRA: 'Traverse', TRAV: 'Traverse', VEN: 'Venelle', VLA: 'Villa', VGE: 'Village', VLGE: 'Village',
  CAR: 'Carrefour', CARR: 'Carrefour', COR: 'Corniche', CTRE: 'Centre', DOM: 'Domaine', PRV: 'Parvis',
  PTTE: 'Placette', ROC: 'Rocade', SEN: 'Sentier', SENT: 'Sentier', ZA: 'Zone artisanale', ZAC: 'ZAC',
  ZI: 'Zone industrielle', ZONE: 'Zone', PONT: 'Pont', PORT: 'Port', CLOS: 'Clos', CITE: 'Cité', CTE: 'Côte',
  GR: 'Grande Rue', GDE: 'Grande', MAIL: 'Mail', VOIE: 'Voie', ECH: 'Échangeur', BRET: 'Bretelle',
  AUT: 'Autoroute', ACH: 'Ancien chemin', ART: 'Ancienne route', PARC: 'Parc', PKG: 'Parking', PLN: 'Plaine',
  PLT: 'Plateau', QUA: 'Quartier', RAC: 'Raccourci', ESC: 'Escalier', GPL: 'Grande Place',
};
// Abréviations courantes dans le nom lui-même.
const WORD = {
  ST: 'Saint', STE: 'Sainte', STS: 'Saints', STES: 'Saintes', GAL: 'Général', GEN: 'Général', MAL: 'Maréchal',
  PDT: 'Président', DR: 'Docteur', CDT: 'Commandant', CNE: 'Capitaine', LT: 'Lieutenant', LTN: 'Lieutenant',
  ADJ: 'Adjudant', SGT: 'Sergent', MGR: 'Monseigneur', PROF: 'Professeur', NTRE: 'Notre', GDE: 'Grande', GD: 'Grand',
  VX: 'Vieux',
};
// Accents perdus par les majuscules de la BD TOPO, pour les mots les plus fréquents dans les noms de voies.
const ACCENT = Object.fromEntries(`Abbé Abbaye Amédée André Armée Bégonias Bruyères Calvaire Château Châteaux Châtaigniers
  Chaumière Chênes Cimetière Clément Côte Côtes Déportés Désiré Écluse École Écoles Église Élisabeth Émile Étang
  Étienne Étoile Eugène Évêché Frédéric Frênes Fusillés Gare Général Geneviève Genêts Grâce Hélène Hêtres Hôpital
  Île Îles Jérôme Libération Lycée Maraîchers Marché Maréchal Mère Métairie Pâtis Pépinière Père Pêcheurs Pré
  Prés Président Presbytère Prévert République Résistance René Rivière Rosière Rosières Sœurs Théodore Tuilerie
  Vallée Vallées Valéry Vénus Vergers Prairie Écoles Médecin Hippolyte Hervé Noël Joël Gaël Anaïs Loïc Raphaël
  Michèle Thérèse Josèphe Agnès Inès Cécile Félix Léon Léo Aimé Ferdinand`.split(/\s+/)
  .map((w) => [w.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace('œ', 'oe').toUpperCase(), w]));
const SMALL = new Set(['de', 'du', 'des', 'à', 'au', 'aux', 'et', 'en', 'sur', 'sous', 'lès', 'les', 'la', 'le', 'l', 'd', 'y']);
const PREP = new Set(['de', 'à', 'en', 'sur', 'sous', 'lès', 'et']);
const ARTICLE = new Set(['le', 'la', 'les']);

const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1);

// Un mot en minuscules → casse « titre » (Saint-Renan, l'Europe, d'Armor, Mac-Mahon).
function titleWord(w, lowerFirst, afterArticle = false) {
  // élision : L'EUROPE → l'Europe, D'ARMOR → d'Armor
  const el = /^([ld])['’](.+)$/.exec(w);
  if (el) return `${lowerFirst ? el[1] : el[1].toUpperCase()}'${titleWord(el[2], false)}`;
  return w.split('-').map((part, k) => {
    const up = part.toUpperCase();
    if (WORD[up] && !afterArticle) return WORD[up];
    if (ACCENT[up]) return ACCENT[up];
    if (k > 0 && ['sur', 'sous', 'lès', 'les', 'de', 'du', 'des', 'la', 'le', 'en', 'et', 'aux', 'au'].includes(part)) return part;
    return cap(part);
  }).join('-');
}

function prettyWords(s) {
  const words = s.trim().split(/\s+/);
  const out = [];
  let i = 0;
  // type de voie en tête (« R », « RTE », « AV »…), sauf s'il est suivi d'un numéro (« D 650 », « N 12 »)
  const head = VOIE[words[0].toUpperCase()];
  if (head && words.length > 1 && !/^\d/.test(words[1])) {
    out.push(head);
    i = 1;
  }
  for (; i < words.length; i++) {
    const raw = words[i];
    const ref = normRef(raw) || (/^(RN|RD|RC|RM|VC|[ANDMCE])$/.test(raw) && /^\d+$/.test(words[i + 1] || '') ? normRef(`${raw}${words[i + 1]}`) : null);
    if (ref) {
      out.push(ref);
      if (!normRef(raw)) i++;
      continue;
    }
    const w = raw.toLowerCase();
    const prev = out.length ? out[out.length - 1].toLowerCase() : null;
    if (out.length && SMALL.has(w)) {
      // « de la », « Rue des » : minuscules ; « Frédéric Le Guyader » : article d'un patronyme
      if (!ARTICLE.has(w) || PREP.has(prev) || prev === 'du') { out.push(w); continue; }
      out.push(cap(w));
      continue;
    }
    // « Rue Le Gal » : patronyme breton, pas « Général »
    const t = titleWord(w, out.length > 0, prev === 'le' || prev === 'la');
    // « ST LOUIS » → « Saint-Louis »
    if ((prev === 'saint' || prev === 'sainte') && out.length > 1) out[out.length - 1] += `-${t}`;
    else out.push(t);
  }
  return out.join(' ');
}

/**
 * Nom de voie lisible : « R XAVIER GRALL » → « Rue Xavier Grall », « BD DE L'EUROPE (D112) » →
 * « Boulevard de l'Europe (D112) », « RTE DE SAINT-RENAN » → « Route de Saint-Renan ».
 * Un nom déjà en casse normale (OpenStreetMap) n'est pas réécrit, seuls ses numéros de route sont normalisés.
 */
export function prettyRoadName(name) {
  if (!name) return name || '';
  const s = String(name).trim();
  if (/[a-zà-ÿ]/.test(s)) return normRoadText(s);
  return s.split(/(\s*\([^)]*\)\s*|\s*·\s*)/).map((part) => {
    if (!part.trim() || /^\s*[(·]/.test(part)) return part.replace(/\(([^)]*)\)/, (_, x) => `(${normRoadText(x)})`);
    return prettyWords(part);
  }).join('');
}

// ---------------------------------------------------------------- cartouches

/** Type de cartouche d'un numéro normalisé : 'a', 'n', 'd', 'e', 'm', 'c'. */
export const refKind = (ref) => String(ref || '').charAt(0).toLowerCase();

/**
 * Découpe un texte en morceaux : chaînes et numéros de route { ref, kind }. Les parenthèses autour
 * d'un numéro seul (« Rue de Brest (D5) ») sont retirées, le cartouche suffit.
 */
export function splitRefs(text) {
  const s = normRoadText(String(text || ''));
  const re = /(\(\s*)?\b([ANDMCE])(\d{1,4}[a-z]?)\b(?![\w'’])(\s*\))?/g;
  const out = [];
  let last = 0;
  for (const m of s.matchAll(re)) {
    // « à E5 » en texte libre reste possible ; on n'encadre que des numéros plausibles (pas « C1 » isolé en fin de mot composé)
    let start = m.index;
    let end = start + m[0].length;
    const paren = m[1] && m[4];
    if (!paren) {
      if (m[1]) start += m[1].length;
      if (m[4]) end -= m[4].length;
    }
    if (start > last) out.push(s.slice(last, start));
    out.push({ ref: `${m[2]}${m[3]}`, kind: m[2].toLowerCase() });
    last = end;
  }
  if (last < s.length) out.push(s.slice(last));
  return out;
}

/**
 * Nœuds DOM d'un texte avec ses numéros de route en cartouches :
 * « Travaux sur N12 » → ['Travaux sur ', <span class="road-ref road-ref-n">N 12</span>].
 */
export function roadNodes(text) {
  return splitRefs(text).map((p) => {
    if (typeof p === 'string') return document.createTextNode(p);
    const el = document.createElement('span');
    el.className = `road-ref road-ref-${p.kind}`;
    el.textContent = p.ref.replace(/^([A-Z])/, '$1 ');
    el.setAttribute('aria-label', p.ref);
    return el;
  });
}
