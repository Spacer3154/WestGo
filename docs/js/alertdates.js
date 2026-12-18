// Vraies dates d'une perturbation, lues dans son texte.
// Beaucoup de réseaux publient une alerte plusieurs jours à l'avance avec une période de validité
// qui commence à la publication (« Parade du Père Noël » publiée le 16, valable du 16 au 20 décembre),
// alors que le texte dit « le dimanche 20 décembre 2026 de 13h15 à 17h45 ». Sans ça, les arrêts
// apparaissent fermés dès la publication. On ne fait que resserrer la période du flux, jamais l'élargir.

const MONTHS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
const MONTH = String.raw`(janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[uû]t|septembre|octobre|novembre|d[ée]cembre)`;
const WD = String.raw`(?:(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\s+)?`;
const NUM = String.raw`(\d{1,2})(?:er)?`;
const YEAR = String.raw`(?:\s+(\d{4}))?`;
const H = String.raw`(\d{1,2})\s*(?:h|:)\s*(\d{2})?`;
const DAY_MS = 86400000;
const NIGHT = 4 * 3600000; // une « journée » de service court jusqu'à 4 h le lendemain

// « du 14 au 18 décembre », « du lundi 14 décembre 20h au mardi 15 décembre 6h »
const RANGE = new RegExp(String.raw`\b(?:du|depuis le)\s+${WD}${NUM}(?:\s+${MONTH})?${YEAR}(?:\s*(?:,|à|a)?\s*${H})?\s+(?:au|jusqu['’]au)\s+${WD}${NUM}\s+${MONTH}${YEAR}(?:\s*(?:,|à|a)?\s*${H})?`, 'gi');
// « le 19, 20 et 21 décembre », « dimanche 20 décembre 2026 »
const DAYS = new RegExp(String.raw`${WD}(\d{1,2}(?:er)?(?:\s*(?:,|et)\s*${WD}\d{1,2}(?:er)?)*)\s+${MONTH}${YEAR}`, 'gi');
const SINCE = /(?:(?:à|a) compter d[ue]|(?:à|a) partir d[ue]|d[èe]s|depuis)(?:\s+le)?\s*$/i;
const UNTIL = /jusqu['’](?:au|à)(?:\s+le)?\s*$/i;

const monthIdx = (m) => MONTHS.indexOf(m.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
const hm = (h, m) => (Number(h) * 60 + Number(m || 0)) * 60000;
const okH = (h, m) => Number(h) <= 24 && Number(m || 0) < 60;

// Plage horaire juste après une date : « de 13h15 à 17h45 », « entre 9h et 12h », « à partir de 20h », « jusqu'à 18h ».
function timesAfter(s) {
  const head = s.slice(0, 60).split(/[.;\n]/)[0];
  let m = head.match(new RegExp(String.raw`^[\s,]*(?:de|entre|,)?\s*${H}\s*(?:à|a|et|-|–)\s*${H}`, 'i'));
  if (m && okH(m[1], m[2]) && okH(m[3], m[4])) return [hm(m[1], m[2]), hm(m[3], m[4])];
  m = head.match(new RegExp(String.raw`^[\s,]*(?:(?:à|a) partir de|d[èe]s|depuis)\s+${H}`, 'i'));
  if (m && okH(m[1], m[2])) return [hm(m[1], m[2]), null];
  m = head.match(new RegExp(String.raw`^[\s,]*jusqu['’](?:à|a)\s+${H}`, 'i'));
  if (m && okH(m[1], m[2])) return [null, hm(m[1], m[2])];
  return null;
}

/**
 * Périodes [début, fin] (secondes Unix) citées dans le texte et comprises dans [startSec, endSec],
 * ou null si le texte n'en dit rien d'exploitable. Les dates sont en heure locale (celle du réseau).
 */
export function textWindows(text, startSec, endSec) {
  const t = String(text || '');
  if (!t) return null;
  const lo = startSec ? startSec * 1000 : null;
  const hi = endSec ? endSec * 1000 : null;
  const ref = new Date(lo ?? hi ?? Date.now());
  // année absente : celle qui place la date au plus près de la période du flux
  const day = (d, mo, y) => {
    let yr = y ? Number(y) : ref.getFullYear();
    let x = new Date(yr, mo, Number(d));
    if (!y && x.getTime() < ref.getTime() - 180 * DAY_MS) x = new Date(++yr, mo, Number(d));
    if (!y && x.getTime() > ref.getTime() + 180 * DAY_MS) x = new Date(--yr, mo, Number(d));
    return x.getDate() === Number(d) ? x.getTime() : null;
  };
  const raw = [];
  const used = [];
  for (const m of t.matchAll(RANGE)) {
    const [, d1, mo1, y1, h1, m1, d2, mo2, y2, h2, m2] = m;
    const a = day(d1, monthIdx(mo1 || mo2), y1 || y2);
    const b = day(d2, monthIdx(mo2), y2);
    if (a == null || b == null || b < a || b - a > 400 * DAY_MS) continue;
    used.push([m.index, m.index + m[0].length]);
    if (h1 != null || h2 != null) {
      raw.push([a + (h1 != null ? hm(h1, m1) : 0), h2 != null ? b + hm(h2, m2) : b + DAY_MS + NIGHT]);
      continue;
    }
    const daily = timesAfter(t.slice(m.index + m[0].length));
    if (daily && daily[0] != null && daily[1] != null && b - a <= 62 * DAY_MS) {
      for (let x = a; x <= b; x = new Date(new Date(x).setDate(new Date(x).getDate() + 1)).getTime()) {
        raw.push([x + daily[0], x + daily[1] + (daily[1] <= daily[0] ? DAY_MS : 0)]);
      }
    } else raw.push([a, b + DAY_MS + NIGHT]);
  }
  for (const m of t.matchAll(DAYS)) {
    const s = m.index;
    if (used.some(([u0, u1]) => s < u1 && s + m[0].length > u0)) continue;
    const mo = monthIdx(m[2]);
    const days = m[1].match(/\d{1,2}/g).map((d) => day(d, mo, m[3])).filter((x) => x != null);
    if (!days.length) continue;
    const before = t.slice(Math.max(0, s - 25), s);
    const times = timesAfter(t.slice(s + m[0].length));
    for (const d of days) {
      let a = d + (times?.[0] ?? 0);
      let b = times?.[1] != null ? d + times[1] + (times[0] != null && times[1] <= times[0] ? DAY_MS : 0) : d + DAY_MS + NIGHT;
      if (SINCE.test(before)) b = hi ?? Infinity;
      else if (UNTIL.test(before)) { b = times?.[1] != null ? b : d + DAY_MS + NIGHT; a = lo ?? -Infinity; }
      raw.push([a, b]);
    }
  }
  // seulement ce qui tombe dans la période du flux (une date citée hors période n'est qu'une mention)
  const out = raw
    .map(([a, b]) => [Math.max(a, lo ?? -Infinity), Math.min(b, hi ?? Infinity)])
    .filter(([a, b]) => b > a)
    .sort((x, y) => x[0] - y[0]);
  if (!out.length) return null;
  const merged = [out[0]];
  for (const w of out.slice(1)) {
    const last = merged[merged.length - 1];
    if (w[0] <= last[1]) last[1] = Math.max(last[1], w[1]); else merged.push(w);
  }
  // rien de plus précis que la période du flux : inutile
  if (merged.length === 1 && merged[0][0] === (lo ?? -Infinity) && merged[0][1] === (hi ?? Infinity)) return null;
  return merged.map(([a, b]) => [Number.isFinite(a) ? a / 1000 : null, Number.isFinite(b) ? b / 1000 : null]);
}

/** L'alerte s'applique-t-elle à un moment de [fromSec, toSec] ? (tient compte des dates du texte) */
export function activeDuring(a, fromSec, toSec = fromSec) {
  const ws = a.windows || [[a.start, a.end]];
  return ws.some(([s, e]) => (!s || s <= toSec) && (!e || e > fromSec));
}

/** Resserre start/end d'une alerte aux dates citées dans son titre et son texte, et note les périodes. */
export function withTextDates(a) {
  const windows = textWindows(`${a.title || ''}\n${a.text || ''}`, a.start, a.end);
  if (!windows) return a;
  return { ...a, windows, start: windows[0][0] ?? a.start, end: windows[windows.length - 1][1] ?? a.end, feed: { start: a.start, end: a.end } };
}
