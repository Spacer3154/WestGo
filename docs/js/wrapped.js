// Wrapped : récap de l'année façon « story », diapositives plein écran (toucher à droite = suivante,
// à gauche = précédente, appui long = pause), puis une image 9:16 à partager (Instagram, autres apps)
// ou à enregistrer. Chiffres calculés par stats.js à partir de l'historique local.

import {
  aggregate, persona, favoriteHour, co2Equivalent, distanceEquivalent, kmLabel, minLabel, kgLabel,
  WEEKDAYS, MONTHS, argmax, MODE_COLOR, MODE_EMOJI,
} from './stats.js';
import { drawStory, canvasBlob } from './story.js';

const SLIDE_MS = 6500;

const plugin = () => {
  const cap = globalThis.Capacitor;
  if (!cap?.isNativePlatform?.()) return null;
  return cap.Plugins?.StoryShare || cap.registerPlugin?.('StoryShare') || null;
};

export async function instagramInstalled() {
  const p = plugin();
  if (!p) return false;
  try { return !!(await p.instagram()).installed; } catch { return false; }
}

const SHARE_TEXT = 'Mon récap WestGo 🚌🚆 #WestGoWrapped';

/** Partage l'image : Instagram (APK), feuille de partage, ou téléchargement en dernier recours. */
export async function shareStory(canvas, { instagram = false, toast = () => {} } = {}) {
  const p = plugin();
  if (p) {
    try { await p.share({ data: canvas.toDataURL('image/png'), instagram, text: SHARE_TEXT }); return true; } catch (e) { toast(String(e?.message || e)); return false; }
  }
  const blob = await canvasBlob(canvas);
  const file = new File([blob], 'westgo-wrapped.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Mon récap WestGo', text: SHARE_TEXT }); return true; } catch (e) { if (e?.name === 'AbortError') return false; }
  }
  download(blob);
  toast('Image téléchargée : ajoutez-la à votre story depuis Instagram.');
  return true;
}

function download(blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'westgo-wrapped.png';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

export async function saveStory(canvas, { toast = () => {} } = {}) {
  const p = plugin();
  if (p) {
    try {
      const r = await p.save({ data: canvas.toDataURL('image/png'), name: `westgo-wrapped-${Date.now()}.png` });
      if (r?.ok) { toast('Image enregistrée dans Images › WestGo'); return; }
    } catch { /* repli : partage */ }
    await shareStory(canvas, { toast });
    return;
  }
  download(await canvasBlob(canvas));
}

// ---------------------------------------------------------------- diapositives

function slides(s, year, h) {
  const out = [];
  const big = (txt, cls = '') => h(`div.wr-big${cls}`, txt);
  const p = (txt) => h('p.wr-p', txt);
  const kicker = (txt) => h('div.wr-kicker', txt);

  out.push({ bg: 'wr-bg-1', body: [kicker(`WestGo Wrapped ${year}`), h('h2.wr-title', 'Votre année en mouvement'), p('Trajets, lignes, kilomètres… Voici ce que vous avez vécu avec WestGo.'), h('div.wr-emoji', '🚌🚊🚆🚗')] });

  out.push({ bg: 'wr-bg-2', body: [kicker('Cette année, vous avez fait'), big(String(s.trips)), h('h2.wr-title', s.trips > 1 ? 'trajets guidés' : 'trajet guidé'),
    p(`Sur ${s.activeDays} jour${s.activeDays > 1 ? 's' : ''}${s.bestStreak > 1 ? `, dont ${s.bestStreak} jours d'affilée au plus fort` : ''}.`)] });

  const dEq = distanceEquivalent(s.km);
  out.push({ bg: 'wr-bg-3', body: [kicker('Distance parcourue'), big(kmLabel(s.km)), dEq ? p(`Soit ${dEq}.`) : null,
    s.walkKm >= 0.5 ? p(`Et ${kmLabel(s.walkKm)} à pied pour rejoindre vos arrêts 🚶`) : null] });

  out.push({ bg: 'wr-bg-4', body: [kicker('Temps passé en route'), big(minLabel(s.min)),
    s.rideMin ? p(`Dont ${minLabel(s.rideMin)} à bord des transports${s.transfers ? `, avec ${s.transfers} correspondance${s.transfers > 1 ? 's' : ''}` : ''}.`) : null,
    s.carMin ? p(`Et ${minLabel(s.carMin)} au volant.`) : null] });

  const modes = s.modes.filter((m) => m.km > 0 && m.key !== 'Marche');
  if (modes.length) {
    const total = modes.reduce((t, m) => t + m.km, 0);
    out.push({ bg: 'wr-bg-5', body: [kicker('Votre mode préféré'), h('div.wr-emoji', MODE_EMOJI[modes[0].key] || '🚌'), h('h2.wr-title', modes[0].key),
      h('div.wr-bars', modes.slice(0, 5).map((m) => h('div.wr-bar',
        h('span.wr-bar-name', `${MODE_EMOJI[m.key] || ''} ${m.key}`),
        h('span.wr-bar-track', h('span.wr-bar-fill', { style: { width: `${Math.max(4, (m.km / total) * 100)}%`, background: MODE_COLOR[m.key] || '#5b6b80' } })),
        h('span.wr-bar-val', kmLabel(m.km)))))] });
  }

  if (s.lines.length) {
    const top = s.lines[0];
    const col = top.color ? (top.color.startsWith('#') ? top.color : `#${top.color}`) : (MODE_COLOR[top.mode] || '#2ec4b6');
    out.push({ bg: 'wr-bg-6', body: [kicker('Votre ligne n°1'),
      h('div.wr-line', { style: { background: col, color: top.textColor ? (top.textColor.startsWith('#') ? top.textColor : `#${top.textColor}`) : '#fff' } }, top.line),
      h('h2.wr-title', `${top.n} trajet${top.n > 1 ? 's' : ''}`), p(`${top.netName || top.mode} · ${kmLabel(top.km)} à son bord`),
      s.lines.length > 1 ? h('ol.wr-top', s.lines.slice(1, 5).map((l) => h('li', h('strong', l.line), ` · ${l.netName || l.mode} · ${l.n} fois`))) : null] });
  }

  if (s.stops.length || s.places.length) {
    out.push({ bg: 'wr-bg-7', body: [kicker('Votre arrêt fétiche'), h('div.wr-emoji', '📍'), h('h2.wr-title', (s.stops[0] || s.places[0]).key),
      p(`${(s.stops[0] || s.places[0]).n} passages`),
      s.places[0] ? p(`Destination la plus fréquente : ${s.places[0].key}`) : null,
      s.networks.length > 1 ? p(`${s.networks.length} réseaux utilisés : ${s.networks.slice(0, 4).map((n) => n.key).join(', ')}${s.networks.length > 4 ? '…' : ''}`) : null] });
  }

  const fav = favoriteHour(s);
  if (fav) {
    out.push({ bg: 'wr-bg-8', body: [kicker('Vos habitudes'), h('div.wr-emoji', fav.hour < 12 ? '🌅' : fav.hour < 18 ? '☀️' : '🌙'),
      h('h2.wr-title', `Plutôt ${fav.label}`),
      p(`Jour préféré : le ${WEEKDAYS[argmax(s.weekdays)]}. Mois le plus actif : ${MONTHS[argmax(s.months)]}.`),
      s.busiestDay?.n > 1 ? p(`Record : ${s.busiestDay.n} trajets le ${new Date(s.busiestDay.at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}.`) : null,
      h('div.wr-hours', s.hours.map((n) => h('span', { style: { height: `${Math.max(4, (n / Math.max(...s.hours)) * 100)}%` } })))] });
  }

  if (s.transitTrips && s.carKg > 0) {
    const eq = co2Equivalent(s.savedKg);
    out.push({ bg: 'wr-bg-9', body: [kicker('Bon pour la planète'), h('div.wr-emoji', '🌿'), big(kgLabel(s.savedKg)), h('h2.wr-title', 'de CO₂ évités'),
      p(`En transports plutôt que seul en voiture (${kgLabel(s.kg)} émis au lieu de ${kgLabel(s.carKg)}, facteurs ADEME).`), eq ? p(`C'est ${eq}.`) : null] });
  }

  if (s.carTrips) {
    out.push({ bg: 'wr-bg-10', body: [kicker('Au volant'), h('div.wr-emoji', '🚗'), big(kmLabel(s.carKm)),
      p(`${s.carTrips} trajet${s.carTrips > 1 ? 's' : ''} en voiture guidé${s.carTrips > 1 ? 's' : ''}${s.eur ? `, environ ${s.eur.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })} de carburant` : ''}.`)] });
  }

  const per = persona(s);
  out.push({ bg: 'wr-bg-11', body: [kicker('Votre profil de voyageur'), h('div.wr-emoji', per.emoji), h('h2.wr-title', per.title), p(per.text)] });
  return out;
}

/**
 * Ouvre le Wrapped plein écran. trips : trajets de l'année. example : données d'exemple (affiché comme tel).
 * Renvoie une fonction de fermeture.
 */
export function openWrapped({ trips, year, h, toast, example = false }) {
  const s = aggregate(trips);
  const list = slides(s, year, h);
  const finalSlide = { bg: 'wr-bg-final', final: true };
  list.push(finalSlide);

  const bars = h('div.wr-progress', list.map(() => h('span', h('i'))));
  const stage = h('div.wr-stage');
  const closeBtn = h('button.wr-close', { type: 'button', 'aria-label': 'Fermer' }, '✕');
  const root = h('div.wr', { role: 'dialog', 'aria-modal': 'true', 'aria-label': `WestGo Wrapped ${year}` }, bars, closeBtn, stage,
    example ? h('div.wr-example', 'Exemple') : null);
  document.body.append(root);

  let i = 0;
  let timer = null;
  let startedAt = 0;
  let left = SLIDE_MS;
  let paused = false;
  let canvasP = null;
  const storyCanvas = () => (canvasP ||= drawStory(s, { title: `Mon année ${year}`, example }));

  const fillBars = () => {
    [...bars.children].forEach((b, k) => {
      const fill = b.firstChild;
      fill.style.transition = 'none';
      fill.style.width = k < i ? '100%' : '0%';
    });
  };
  const runBar = (ms) => {
    const fill = bars.children[i]?.firstChild;
    if (!fill) return;
    void fill.offsetWidth;
    fill.style.transition = `width ${ms}ms linear`;
    fill.style.width = '100%';
  };
  const schedule = (ms) => {
    clearTimeout(timer);
    if (list[i].final) { bars.children[i].firstChild.style.width = '100%'; return; }
    startedAt = Date.now();
    left = ms;
    runBar(ms);
    timer = setTimeout(() => show(i + 1), ms);
  };
  const pause = () => {
    if (paused || list[i].final) return;
    paused = true;
    clearTimeout(timer);
    left = Math.max(300, left - (Date.now() - startedAt));
    const fill = bars.children[i].firstChild;
    const w = getComputedStyle(fill).width;
    fill.style.transition = 'none';
    fill.style.width = w;
  };
  const resume = () => { if (!paused) return; paused = false; schedule(left); };

  function renderFinal() {
    const img = h('img.wr-story', { alt: 'Aperçu de la story à partager' });
    const shareBtns = h('div.wr-actions');
    storyCanvas().then((c) => { img.src = c.toDataURL('image/png'); });
    const insta = h('button.wr-btn.wr-btn-insta', { type: 'button', hidden: true, onclick: async () => shareStory(await storyCanvas(), { instagram: true, toast }) }, '📸 Partager sur Instagram');
    instagramInstalled().then((ok) => { insta.hidden = !ok; });
    shareBtns.append(
      insta,
      h('button.wr-btn', { type: 'button', onclick: async () => shareStory(await storyCanvas(), { toast }) }, '↗ Partager'),
      h('button.wr-btn.wr-btn-ghost', { type: 'button', onclick: async () => saveStory(await storyCanvas(), { toast }) }, '⬇ Enregistrer l\'image'),
    );
    return [h('div.wr-kicker', 'Votre story est prête'), img, shareBtns,
      h('p.wr-p.wr-small', 'Sur Instagram, choisissez « Story » après avoir partagé. Image 1080 × 1920, sans donnée de position.'),
      h('button.wr-link', { type: 'button', onclick: () => show(0) }, '↺ Revoir depuis le début')];
  }

  function show(k) {
    if (k < 0) k = 0;
    if (k >= list.length) k = list.length - 1;
    i = k;
    paused = false;
    const sl = list[i];
    stage.className = `wr-stage ${sl.bg}`;
    const card = h('div.wr-card', ...(sl.final ? renderFinal() : sl.body));
    stage.replaceChildren(card);
    fillBars();
    schedule(SLIDE_MS);
    if (i === list.length - 2) storyCanvas(); // prépare l'image en avance
  }

  // toucher : gauche = précédent, droite = suivant ; appui long = pause
  let downAt = 0;
  stage.addEventListener('pointerdown', (e) => {
    if (list[i].final) return;
    downAt = Date.now();
    pause();
    e.preventDefault();
  });
  stage.addEventListener('pointerup', (e) => {
    if (list[i].final) return;
    const long = Date.now() - downAt > 350;
    if (long) { resume(); return; }
    paused = false;
    const r = stage.getBoundingClientRect();
    show(e.clientX - r.left < r.width * 0.3 ? i - 1 : i + 1);
  });
  stage.addEventListener('pointercancel', resume);
  const onKey = (e) => {
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight') show(i + 1);
    else if (e.key === 'ArrowLeft') show(i - 1);
  };
  document.addEventListener('keydown', onKey);
  const onBack = (e) => { e.preventDefault?.(); close(); };
  window.addEventListener('popstate', onBack);
  history.pushState({ wrapped: true }, '');

  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('popstate', onBack);
    root.remove();
    if (history.state?.wrapped) history.back();
  }
  closeBtn.addEventListener('click', close);
  show(0);
  closeBtn.focus();
  return close;
}
