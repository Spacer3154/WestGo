// Image « story » de la Rétro (1080 × 1920, format 9:16 d'Instagram), dessinée sur un canvas.
// Le haut (~230 px) et le bas (~280 px) restent calmes : Instagram y pose son propre bandeau et sa barre de réponse.

import { kmLabel, minLabel, kgLabel, persona, favoriteHour, WEEKDAYS, argmax, MODE_COLOR, MODE_EMOJI } from './stats.js';
import { t as _t } from './i18n.js';

export const STORY_W = 1080;
export const STORY_H = 1920;

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) { ctx.roundRect(x, y, w, h, r); return; }
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fit(ctx, text, max, size, weight = 800) {
  let s = size;
  ctx.font = `${weight} ${s}px ${FONT}`;
  while (s > 20 && ctx.measureText(text).width > max) { s -= 2; ctx.font = `${weight} ${s}px ${FONT}`; }
  return s;
}

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** Couleur de texte lisible sur fond hex. */
function onColor(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return '#ffffff';
  const n = parseInt(m[1], 16);
  const l = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return l > 0.62 ? '#0b1526' : '#ffffff';
}
const hexColor = (c, dflt) => (c ? (c.startsWith('#') ? c : `#${c}`) : dflt);

/**
 * Dessine la story. s = aggregate(trips), title = « Mon année 2026 », sub = « en transports avec WestGo ».
 * Renvoie le canvas.
 */
export async function drawStory(s, { title, sub = _t('mes déplacements avec WestGo'), example = false } = {}) {
  const c = document.createElement('canvas');
  c.width = STORY_W;
  c.height = STORY_H;
  const ctx = c.getContext('2d');

  // fond : dégradé nuit → bleu, halos colorés
  const bg = ctx.createLinearGradient(0, 0, STORY_W * 0.4, STORY_H);
  bg.addColorStop(0, '#05152f');
  bg.addColorStop(0.55, '#0d2648');
  bg.addColorStop(1, '#0a3a4a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, STORY_W, STORY_H);
  const halo = (x, y, r, col) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  halo(950, 260, 520, 'rgba(46,196,182,.35)');
  halo(80, 1500, 620, 'rgba(245,165,36,.22)');
  halo(900, 1800, 400, 'rgba(124,92,255,.22)');

  const L = 80;
  const W = STORY_W - 2 * L;
  ctx.textBaseline = 'alphabetic';

  // en-tête : logo + marque
  const logo = await loadImage('icons/icon-192.png');
  let y = 250;
  if (logo) {
    ctx.save();
    rr(ctx, L, y - 70, 84, 84, 20);
    ctx.clip();
    ctx.drawImage(logo, L, y - 70, 84, 84);
    ctx.restore();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 44px ${FONT}`;
  ctx.fillText('WestGo', L + 104, y - 14);
  ctx.fillStyle = '#9fd9d3';
  ctx.font = `500 30px ${FONT}`;
  ctx.fillText(_t('Rétro'), L + 104, y + 24);
  if (example) {
    ctx.font = `700 26px ${FONT}`;
    const tw = ctx.measureText('EXEMPLE').width + 36;
    rr(ctx, STORY_W - L - tw, y - 50, tw, 52, 26);
    ctx.fillStyle = 'rgba(245,165,36,.95)';
    ctx.fill();
    ctx.fillStyle = '#05152f';
    ctx.fillText('EXEMPLE', STORY_W - L - tw + 18, y - 14);
  }

  // titre
  y = 420;
  ctx.fillStyle = '#2ec4b6';
  fit(ctx, title, W, 92, 900);
  ctx.fillText(title, L, y);
  ctx.fillStyle = '#d6e2f0';
  ctx.font = `500 38px ${FONT}`;
  ctx.fillText(sub, L, y + 58);

  // 4 tuiles chiffrées
  y = 540;
  const tiles = [
    [String(s.trips), s.trips > 1 ? 'trajets' : 'trajet', '#2ec4b6'],
    [kmLabel(s.km), 'parcourus', '#f5a524'],
    [minLabel(s.min), _t('en route'), '#7c5cff'],
    s.savedKg > 0 ? [kgLabel(s.savedKg), _t('de CO₂ évités'), '#22c55e'] : [String(s.activeDays), s.activeDays > 1 ? _t('jours en mouvement') : _t('jour en mouvement'), '#22c55e'],
  ];
  const tw = (W - 30) / 2;
  const th = 210;
  tiles.forEach(([big, small, col], i) => {
    const x = L + (i % 2) * (tw + 30);
    const ty = y + Math.floor(i / 2) * (th + 30);
    rr(ctx, x, ty, tw, th, 36);
    ctx.fillStyle = 'rgba(255,255,255,.08)';
    ctx.fill();
    ctx.fillStyle = col;
    rr(ctx, x + 32, ty + 32, 56, 10, 5);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    fit(ctx, big, tw - 64, 76, 900);
    ctx.fillText(big, x + 32, ty + 130);
    ctx.fillStyle = '#b8c7da';
    ctx.font = `500 32px ${FONT}`;
    ctx.fillText(small, x + 32, ty + 178);
  });

  // top lignes
  y = 540 + 2 * th + 30 + 80;
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 42px ${FONT}`;
  ctx.fillText(s.lines.length ? _t('Mes lignes préférées') : _t('Mes modes de transport'), L, y);
  y += 36;
  if (s.lines.length) {
    s.lines.slice(0, 3).forEach((l, i) => {
      const ry = y + i * 98;
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.font = `800 36px ${FONT}`;
      ctx.fillText(String(i + 1), L, ry + 60);
      const bg2 = hexColor(l.color, MODE_COLOR[l.mode] || '#5b6b80');
      const label = String(l.line).slice(0, 8);
      ctx.font = `800 36px ${FONT}`;
      const bw = Math.max(90, ctx.measureText(label).width + 40);
      rr(ctx, L + 50, ry + 14, bw, 64, 14);
      ctx.fillStyle = bg2;
      ctx.fill();
      ctx.fillStyle = l.textColor ? hexColor(l.textColor) : onColor(bg2);
      ctx.textAlign = 'center';
      ctx.fillText(label, L + 50 + bw / 2, ry + 59);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#e8eef6';
      const name = `${MODE_EMOJI[l.mode] || ''} ${l.netName || _t(l.mode)}`.trim();
      fit(ctx, name, W - bw - 300, 34, 600);
      ctx.fillText(name, L + 50 + bw + 26, ry + 58);
      ctx.fillStyle = '#9fd9d3';
      ctx.font = `700 32px ${FONT}`;
      ctx.textAlign = 'right';
      ctx.fillText(_t('{0} fois', l.n), STORY_W - L, ry + 58);
      ctx.textAlign = 'left';
    });
    y += Math.min(3, s.lines.length) * 98 + 20;
  } else {
    // barre des modes (km)
    const modes = s.modes.filter((m) => m.km > 0);
    const total = modes.reduce((t, m) => t + m.km, 0) || 1;
    let x = L;
    rr(ctx, L, y + 10, W, 44, 22);
    ctx.save();
    ctx.clip();
    for (const m of modes) {
      const w = (m.km / total) * W;
      ctx.fillStyle = MODE_COLOR[m.key] || '#5b6b80';
      ctx.fillRect(x, y + 10, w + 1, 44);
      x += w;
    }
    ctx.restore();
    ctx.font = `600 32px ${FONT}`;
    modes.slice(0, 3).forEach((m, i) => {
      ctx.fillStyle = '#e8eef6';
      ctx.fillText(`${MODE_EMOJI[m.key] || ''} ${_t(m.key)} · ${kmLabel(m.km)}`, L, y + 110 + i * 50);
    });
    y += 110 + Math.min(3, modes.length) * 50;
  }

  // profil + moment préféré
  const p = persona(s);
  const fav = favoriteHour(s);
  const py = 1400; // le bas (> 1640 px) reste libre pour la barre d'Instagram
  rr(ctx, L, py, W, 220, 40);
  const pg = ctx.createLinearGradient(L, py, L + W, py + 220);
  pg.addColorStop(0, 'rgba(46,196,182,.9)');
  pg.addColorStop(1, 'rgba(19,137,127,.9)');
  ctx.fillStyle = pg;
  ctx.fill();
  ctx.font = `400 96px ${FONT}`;
  ctx.fillText(p.emoji, L + 36, py + 140);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#05152f';
  ctx.font = `600 30px ${FONT}`;
  ctx.fillText(_t('Mon profil de voyageur'), L + 170, py + 70);
  fit(ctx, p.title, W - 210, 54, 900);
  ctx.fillText(p.title, L + 170, py + 132);
  ctx.font = `500 30px ${FONT}`;
  const extra = fav && s.trips ? _t('Plutôt {0}, surtout le {1}', fav.label, WEEKDAYS[argmax(s.weekdays)]) : p.text;
  fit(ctx, extra, W - 210, 30, 500);
  ctx.fillText(extra, L + 170, py + 186);

  // pied : juste sous le profil, au-dessus de la zone de réponse d'Instagram
  ctx.fillStyle = 'rgba(255,255,255,.6)';
  ctx.font = `500 28px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(_t('WestGo · transports du Grand Ouest, gratuit et sans compte'), STORY_W / 2, py + 290);
  ctx.textAlign = 'left';
  return c;
}

export const canvasBlob = (c) => new Promise((resolve) => c.toBlob(resolve, 'image/png'));
