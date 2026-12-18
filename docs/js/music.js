// Lecteur de musique : pilote l'app musicale installée choisie (Spotify, Deezer, Poweramp, Harmonoid,
// Napster, Nyx, Radio Garden…) depuis WestGo : titre, artiste, pochette, lecture / pause, précédent / suivant, position.
// Seulement dans l'APK Android, via le plugin natif « Music » (MediaSession Android, comme Android Auto ou
// un casque Bluetooth) : aucun compte ni SDK propre à chaque service. Sur le web, tout est sans effet.
import { h, icon } from './ui.js';
import { getSetting, setSetting } from './db.js';
import { t as _t } from './i18n.js';

const GUIDE_SETTING = 'music-guide';
let plugin;
let state = null;
let lastArt = { key: '', data: '' };
const subs = new Set();
let watching = null;
let listener = null;
let unwatchTimer = 0;

function getPlugin() {
  if (plugin !== undefined) return plugin;
  const cap = globalThis.Capacitor;
  plugin = (cap?.isNativePlatform?.() && cap.isPluginAvailable?.('Music'))
    ? (cap.Plugins?.Music || cap.registerPlugin('Music'))
    : null;
  return plugin;
}

/** true dans l'APK Android (plugin natif présent). */
export const musicSupported = () => !!getPlugin();

// La pochette n'arrive que lorsqu'elle change : on garde la dernière reçue.
function apply(s) {
  if (!s) return;
  if (typeof s.art === 'string') lastArt = { key: s.artKey || '', data: s.art };
  const art = s.artKey && s.artKey === lastArt.key ? lastArt.data : '';
  state = { ...s, art };
  subs.forEach((fn) => { try { fn(state); } catch (e) { console.warn('[WestGo] lecteur', e); } });
}

async function ensureWatch() {
  clearTimeout(unwatchTimer);
  if (watching || !getPlugin()) return watching;
  watching = (async () => {
    try {
      listener = await plugin.addListener('change', apply);
      apply(await plugin.watch());
    } catch (e) {
      console.warn('[WestGo] lecteur', e);
    }
  })();
  return watching;
}

function scheduleUnwatch() {
  clearTimeout(unwatchTimer);
  unwatchTimer = setTimeout(async () => {
    if (subs.size || !watching) return;
    watching = null;
    try { await listener?.remove(); } catch { /* déjà retiré */ }
    listener = null;
    plugin.unwatch().catch(() => {});
  }, 3000);
}

/** Suit l'état du lecteur. fn(state) tout de suite (si connu) puis à chaque changement. Renvoie de quoi arrêter. */
export function onMusic(fn) {
  if (!getPlugin()) return () => {};
  subs.add(fn);
  if (state) fn(state);
  ensureWatch();
  return () => {
    subs.delete(fn);
    if (!subs.size) scheduleUnwatch();
  };
}

export const musicState = () => state;

export async function musicControl(action, extra = {}) {
  if (!getPlugin()) return null;
  try {
    return await plugin.control({ action, ...extra });
  } catch (e) {
    console.warn('[WestGo] lecteur', e);
    return null;
  }
}

/** Apps musicales installées : [{ package, name, icon, active, known }]. */
export async function listPlayers() {
  if (!getPlugin()) return [];
  try { return (await plugin.players()).players || []; } catch { return []; }
}

/** Choisit l'app pilotée ("" = automatique : celle qui joue). */
export async function setPlayer(pkg) {
  if (!getPlugin()) return;
  apply(await plugin.setPlayer({ package: pkg || '' }));
}

export const musicStatus = () => (getPlugin() ? plugin.status().catch(() => null) : Promise.resolve(null));
export const openPlayerApp = (pkg) => getPlugin()?.openPlayer(pkg ? { package: pkg } : {}).catch(() => null);
export const openMusicAccess = () => getPlugin()?.openAccessSettings().catch(() => null);
export const openAppSettings = () => getPlugin()?.openAppSettings().catch(() => null);

/** Lecteur affiché pendant le guidage (réglage, oui par défaut). */
export async function musicInGuide() {
  if (!getPlugin()) return false;
  return (await getSetting(GUIDE_SETTING).catch(() => null)) !== false;
}
export const setMusicInGuide = (on) => setSetting(GUIDE_SETTING, !!on).catch(() => {});

/** Position actuelle (ms), avancée depuis la dernière mise à jour si la lecture continue. */
export function livePosition(s) {
  if (!s?.duration) return 0;
  let p = s.position || 0;
  if (s.playing && s.positionAt) p += (Date.now() - s.positionAt) * (s.speed || 1);
  return Math.max(0, Math.min(p, s.duration));
}

export function fmtDuration(ms) {
  const t = Math.max(0, Math.round((ms || 0) / 1000));
  const m = Math.floor(t / 60);
  const hh = Math.floor(m / 60);
  const ss = String(t % 60).padStart(2, '0');
  return hh ? `${hh}:${String(m % 60).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

function artEl(s, cls) {
  return s?.art
    ? h(`img.${cls}`, { src: s.art, alt: '', decoding: 'async' })
    : h(`div.${cls}.mp-noart`, icon('music', { size: cls === 'mp-art' ? 22 : 64 }));
}

function ctrlBtn(name, label, onclick, { big = false, disabled = false } = {}) {
  return h(big ? 'button.mp-btn.mp-btn-main' : 'button.mp-btn', { type: 'button', 'aria-label': label, title: label, onclick, disabled },
    icon(name, { size: big ? 26 : 20, filled: name === 'play' || name === 'pause' || name === 'next' || name === 'prev' }));
}

// Tic d'une seconde pour la barre de progression, seulement quand ça joue.
function ticker(fn) {
  let t = 0;
  return {
    set(on) {
      if (on && !t) t = setInterval(fn, 1000);
      else if (!on && t) { clearInterval(t); t = 0; }
    },
    stop() { clearInterval(t); t = 0; },
  };
}

/**
 * Mini-lecteur (accueil, guidage). Renvoie { el, destroy }.
 * opts.href : lien du titre (page Musique) ; null pour ne rien ouvrir (guidage).
 * opts.hideIdle : masqué quand rien n'est en cours ni choisi.
 */
export function miniPlayer({ href = '#/musique', hideIdle = true, cls = '' } = {}) {
  const el = h(`div.mp${cls ? `.${cls}` : ''}`, { hidden: true, role: 'group', 'aria-label': _t('Lecteur de musique') });
  if (!getPlugin()) return { el, destroy() {} };
  const bar = h('span.mp-fill');
  let cur = null;
  const tick = ticker(() => {
    if (cur?.duration) bar.style.width = `${(100 * livePosition(cur)) / cur.duration}%`;
  });

  const draw = (s) => {
    cur = s;
    const idle = !s.active && !s.package;
    el.hidden = hideIdle && idle;
    if (el.hidden) { tick.set(false); return; }
    const main = h(href ? 'a.mp-main' : 'div.mp-main', href ? { href } : {},
      artEl(s, 'mp-art'),
      h('div.mp-text',
        h('div.mp-title', s.active ? (s.title || s.app || _t('Lecture en cours')) : (s.app || _t('Musique'))),
        h('div.mp-sub', s.active
          ? [s.artist, s.app].filter(Boolean).join(' · ')
          : (s.access === false && !s.package ? _t('Touchez pour choisir votre app') : _t('Touchez ▶ pour lancer la lecture')))));
    const btns = s.active
      ? [ctrlBtn('prev', _t('Précédent'), () => musicControl('previous'), { disabled: s.canPrevious === false }),
        ctrlBtn(s.playing ? 'pause' : 'play', s.playing ? _t('Pause') : _t('Lecture'), () => musicControl('toggle'), { big: true }),
        ctrlBtn('next', _t('Suivant'), () => musicControl('next'), { disabled: s.canNext === false })]
      : [ctrlBtn('play', _t('Lancer {0}', s.app || _t('la musique')), async () => {
        const r = await musicControl('play');
        if (!r?.ok) openPlayerApp(s.package);
      }, { big: true })];
    el.replaceChildren(main, h('div.mp-ctrls', btns), s.active && s.duration ? h('div.mp-bar', bar) : null);
    el.classList.toggle('mp-playing', !!s.playing);
    if (s.duration) bar.style.width = `${(100 * livePosition(s)) / s.duration}%`;
    tick.set(!!(s.active && s.playing && s.duration));
  };
  const off = onMusic(draw);
  return { el, destroy() { off(); tick.stop(); } };
}

/**
 * Pose le mini-lecteur dans le guidage (transports ou voiture) si le réglage le permet.
 * Avec une carte (host > .itin-map) : un bouton « musique » en haut à droite de la carte ouvre ou ferme
 * le lecteur, posé sous le bouton ; sinon le lecteur reste dans le panneau (slot).
 * Renvoie { destroy } tout de suite ; le bouton ou le lecteur apparaît quand le module et le réglage sont lus.
 */
export function mountGuideMusic(slot, host = null) {
  let p = null;
  let dead = false;
  let off = () => {};
  const extra = [];
  musicInGuide().then((on) => {
    if (!on || dead) return;
    const holder = host?.querySelector(':scope > .itin-map');
    if (!holder) {
      p = miniPlayer({ href: null, cls: 'mp-guide' });
      slot.replaceChildren(p.el);
      return;
    }
    p = miniPlayer({ href: null, hideIdle: false, cls: 'mp-guide' });
    const pop = h('div.guide-musicpop', { hidden: true }, p.el);
    const btn = h('button.guide-musicbtn', {
      type: 'button', 'aria-expanded': 'false', 'aria-label': _t('Lecteur de musique'), title: _t('Lecteur de musique'),
      onclick: () => {
        pop.hidden = !pop.hidden;
        btn.classList.toggle('on', !pop.hidden);
        btn.setAttribute('aria-expanded', String(!pop.hidden));
      },
    }, icon('music', { size: 22 }));
    // petit point quand la musique joue, lecteur fermé ou non
    off = onMusic((st) => btn.classList.toggle('playing', !!st?.playing));
    holder.append(btn, pop);
    extra.push(btn, pop);
  });
  return {
    destroy() {
      dead = true;
      off();
      p?.destroy();
      slot.replaceChildren();
      extra.forEach((el) => el.remove());
    },
  };
}

// ---------------------------------------------------------------- écran « Musique » (#/musique)

/** Remplit view. onCleanup(fn) : appelée en quittant l'écran. toast(text) : message bref. */
export async function renderMusic(view, { onCleanup, toast }) {
  view.classList.add('music-page');
  if (!getPlugin()) {
    view.append(h('div.empty-state', icon('music', { size: 48 }), h('h2', _t('Lecteur de musique')),
      h('p', _t('Disponible dans l\'application Android : WestGo pilote alors l\'app de musique de votre choix (Spotify, Deezer, Poweramp, Harmonoid, Napster, Nyx…) ou la radio avec Radio Garden, sans quitter le guidage.'))));
    return;
  }

  const accessBox = h('section.section.music-access', { hidden: true });
  const now = h('section.music-now');
  const choose = h('section.section', h('h2', _t('App de musique')), h('p.small.muted', _t('Recherche des apps installées…')));
  const guideBox = h('input', { type: 'checkbox' });
  musicInGuide().then((on) => { guideBox.checked = on; });
  guideBox.addEventListener('change', () => setMusicInGuide(guideBox.checked));
  const opts = h('section.section',
    h('h2', _t('Guidage')),
    h('label.setting-row', guideBox, _t(' Afficher le lecteur pendant le guidage (transports et voiture)')),
    h('p.small.muted', _t('Les annonces vocales du guidage baissent le son de la musique le temps de la consigne.')));
  view.append(accessBox, now, choose, opts);

  // Accès aux notifications : nécessaire pour voir le titre en cours et le piloter.
  const drawAccess = (s) => {
    accessBox.hidden = s.access !== false;
    if (accessBox.hidden || accessBox.childElementCount) return;
    accessBox.append(
      h('h2', _t('Autoriser WestGo à voir la musique en cours')),
      h('p', _t('Android réserve le titre en cours et les commandes de lecture aux apps qui ont l\'« accès aux notifications ». WestGo s\'en sert uniquement pour le lecteur : aucune notification n\'est lue, gardée ni envoyée.')),
      h('button.btn', { type: 'button', onclick: () => openMusicAccess() }, _t('Autoriser l\'accès')),
      h('p.small.muted', _t('Interrupteur grisé (« Paramètre restreint ») ? Android 13 et plus bloquent ce réglage pour les apps installées hors Play Store : ouvrez '), h('a', { href: '#', onclick: (e) => { e.preventDefault(); openAppSettings(); } }, _t('les infos de l\'app WestGo')),
      _t(', menu ⋮ en haut à droite > « Autoriser les paramètres restreints », puis revenez ici.')),
      h('p.small.muted', _t('Sans cet accès, le bouton ▶ lance quand même la lecture dans l\'app choisie.')));
  };

  // Lecture en cours, en grand.
  const fill = h('input.music-seek', { type: 'range', min: 0, max: 1000, value: 0, 'aria-label': _t('Position dans le titre') });
  const posEl = h('span');
  const durEl = h('span');
  let cur = null;
  let seeking = false;
  fill.addEventListener('input', () => { seeking = true; if (cur?.duration) posEl.textContent = fmtDuration((fill.value / 1000) * cur.duration); });
  fill.addEventListener('change', async () => {
    if (cur?.duration) await musicControl('seek', { position: Math.round((fill.value / 1000) * cur.duration) });
    seeking = false;
  });
  const updatePos = () => {
    if (!cur?.duration || seeking) return;
    const p = livePosition(cur);
    fill.value = String(Math.round((1000 * p) / cur.duration));
    posEl.textContent = fmtDuration(p);
    durEl.textContent = fmtDuration(cur.duration);
  };
  const tick = ticker(updatePos);
  onCleanup(() => tick.stop());

  const drawNow = (s) => {
    cur = s;
    const app = s.app || _t('votre app de musique');
    if (!s.active) {
      now.replaceChildren(
        artEl(s, 'music-art'),
        h('div.music-meta', h('h1', s.package ? app : _t('Rien en lecture')),
          h('p.muted', s.package ? _t('En pause ou fermée') : (s.access === false ? _t('Choisissez votre app ci-dessous') : _t('Lancez la musique dans une app, ou choisissez-la ci-dessous')))),
        s.package ? h('div.music-ctrls', ctrlBtn('play', _t('Lancer {0}', app), async () => {
          const r = await musicControl('play');
          if (!r?.ok) openPlayerApp(s.package);
          else toast?.(_t('Lecture demandée à {0}', app));
        }, { big: true })) : null,
        s.package ? h('button.btn.btn-ghost', { type: 'button', onclick: () => openPlayerApp(s.package) }, icon('external', { size: 18 }), _t('Ouvrir {0}', app)) : null);
      tick.set(false);
      return;
    }
    fill.disabled = !s.canSeek || !s.duration;
    now.replaceChildren(
      artEl(s, 'music-art'),
      h('div.music-meta',
        h('h1', s.title || _t('Titre inconnu')),
        h('p', s.artist || ''),
        h('p.small.muted', [s.album, app, s.duration ? null : _t('En direct')].filter(Boolean).join(' · '))),
      s.duration ? h('div.music-progress', fill, h('div.music-times', posEl, durEl)) : null,
      h('div.music-ctrls',
        ctrlBtn('prev', _t('Précédent'), () => musicControl('previous'), { disabled: s.canPrevious === false }),
        ctrlBtn(s.playing ? 'pause' : 'play', s.playing ? _t('Pause') : _t('Lecture'), () => musicControl('toggle'), { big: true }),
        ctrlBtn('next', _t('Suivant'), () => musicControl('next'), { disabled: s.canNext === false })),
      h('button.btn.btn-ghost', { type: 'button', onclick: () => openPlayerApp(s.package) }, icon('external', { size: 18 }), _t('Ouvrir {0}', app)));
    updatePos();
    tick.set(!!(s.playing && s.duration));
  };

  // Choix de l'app pilotée.
  let players = [];
  const drawChoose = () => {
    const chosen = cur?.player || '';
    const row = (pkg, name, sub, img) => {
      const input = h('input', { type: 'radio', name: 'music-player', value: pkg, checked: pkg === chosen });
      input.addEventListener('change', async () => {
        if (!input.checked) return;
        await setPlayer(pkg);
        toast?.(pkg ? _t('WestGo pilote {0}', name) : _t('WestGo pilote l\'app qui joue'));
      });
      return h('label.music-player', input,
        img ? h('img.music-app-ico', { src: img, alt: '', width: 36, height: 36 }) : h('span.music-app-ico.mp-noart', icon('music', { size: 20 })),
        h('span', h('strong', name), sub ? h('span.small.muted', sub) : null));
    };
    choose.replaceChildren(
      h('h2', _t('App de musique')),
      h('div.music-players', { role: 'radiogroup', 'aria-label': _t('App de musique pilotée') },
        row('', _t('Automatique'), _t('L\'app qui joue en ce moment')),
        players.map((p) => row(p.package, p.name, p.active ? _t('En cours de lecture') : '', p.icon))),
      players.length ? null : h('p.small.muted', _t('Aucune app de musique trouvée sur ce téléphone.')),
      h('p.small.muted', _t('Toute app qui se pilote depuis l\'écran de verrouillage ou un casque Bluetooth fonctionne : Spotify, Deezer, Poweramp, Harmonoid, Napster, Nyx, YouTube Music, VLC… Pour la radio en direct, installez Radio Garden (radios du monde entier) : WestGo affiche la station écoutée et la met en pause ou la relance.')));
  };

  let lastPlayer;
  let lastAccess;
  const off = onMusic((s) => {
    drawAccess(s);
    drawNow(s);
    if (s.player !== lastPlayer) { lastPlayer = s.player; drawChoose(); }
    // accès tout juste accordé : la liste peut s'enrichir des apps en cours
    if (lastAccess === false && s.access) listPlayers().then((l) => { players = l; drawChoose(); });
    lastAccess = s.access;
  });
  onCleanup(off);
  players = await listPlayers();
  drawChoose();
}
