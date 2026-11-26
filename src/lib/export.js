// Exportações da chave pronta: JSON, texto (WhatsApp/Discord) e imagem PNG (canvas 2x).
import { CONFIG } from '../config.js';
import { tag, HALF } from './rules.js';
import { L, layoutBracket, slotLabel } from './bracket.js';

export const ORANGE = CONFIG.colors.orange;
export const INK = CONFIG.colors.ink;
const MUTED = CONFIG.colors.muted;
const LINE = CONFIG.colors.line;
export const todayStr = () => new Date().toLocaleDateString('pt-BR');
export const initials = (n) => (n || '?').replace(/[^p{L}p{N} ]/gu, ' ').split(/s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
// logo passa pelo proxy (se configurado) para a imagem PNG não ficar bloqueada por CORS
export const logoSrc = (u) => (!u ? null : CONFIG.logoProxy ? CONFIG.logoProxy(u) : u);

export function toJSON(title, teams, rounds) {
  const side = (s) => (!s ? null : s.team ? { time: s.team.name, grupo: s.team.group || null, posicao: s.team.pos || null, logo: s.team.logo || null } : { vencedorDe: s.ref });
  return {
    titulo: title,
    sorteadoEm: todayStr(),
    regra: 'times do mesmo grupo ficam em metades diferentes da chave (só se cruzam na final)',
    times: teams.map((t) => ({ nome: t.name, grupo: t.group || null, posicao: t.pos || null, logo: t.logo || null })),
    fases: rounds.map((r, ri) => ({
      fase: r.name,
      jogos: r.matches.map((m, j) => ({ jogo: m.id, ...(ri === 0 && r.matches.length > 1 ? { chave: j < Math.ceil(r.matches.length / 2) ? 'cima' : 'baixo' } : {}), a: side(m.a), b: side(m.b) })),
    })),
  };
}
export function toText(title, rounds) {
  const out = [`🏆 ${title.toUpperCase()}`, `Sorteio de ${todayStr()}`, ''];
  const lbl = (sd) => slotLabel(sd) + (sd?.team?.group ? ` (${tag(sd.team)})` : '');
  for (const [ri, r] of rounds.entries()) {
    out.push(r.name.toUpperCase());
    const top = Math.ceil(r.matches.length / 2);
    for (const [j, m] of r.matches.entries()) {
      if (ri === 0 && r.matches.length > 1 && (j === 0 || j === top)) out.push(`— ${HALF[j < top ? 0 : 1]} —`);
      out.push(m.b ? `${m.id} · ${lbl(m.a)}  x  ${lbl(m.b)}` : `${lbl(m.a)} · folga (passa direto)`);
    }
    out.push('');
  }
  return out.join('\n').trim();
}
const loadImg = (src) => new Promise((res) => { if (!src) return res(null); const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
async function darkSvg(url) {
  try { const t = await (await fetch(url)).text(); return URL.createObjectURL(new Blob([t.replace(/fill="white"/gi, `fill="${INK}"`)], { type: 'image/svg+xml' })); } catch { return null; }
}
function rr(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function fit(g, text, max) {
  if (g.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && g.measureText(t + '…').width > max) t = t.slice(0, -1);
  return t + '…';
}
export async function bracketCanvas(title, rounds) {
  await document.fonts.ready;
  const lay = layoutBracket(rounds);
  const P = 64, TOP = 190, BOTTOM = 80;
  const W = Math.max(lay.W + P * 2, 1000), H = TOP + L.headH + lay.H + BOTTOM;
  const s = 2, c = document.createElement('canvas');
  c.width = W * s; c.height = H * s;
  const g = c.getContext('2d');
  g.scale(s, s);
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  g.fillStyle = ORANGE; g.fillRect(0, 0, W, 8);

  const wm = await loadImg(await darkSvg(CONFIG.wordmark));
  if (wm) g.drawImage(wm, P, 46, 26 * 560 / 87, 26);
  g.fillStyle = INK; g.font = `400 46px Anton, Impact, sans-serif`; g.textBaseline = 'alphabetic';
  g.fillText(fit(g, title.toUpperCase(), W - P * 2 - 260), P, 128);
  g.fillStyle = MUTED; g.font = `500 16px Poppins, sans-serif`;
  g.fillText(`Chave do playoff · sorteio de ${todayStr()}`, P, 158);
  g.textAlign = 'right'; g.fillStyle = ORANGE; g.font = `800 13px Poppins, sans-serif`;
  g.fillText('SORTEIO OFICIAL', W - P, 64); g.textAlign = 'left';

  const ox = (W - lay.W) / 2, oy = TOP + L.headH;
  g.font = `800 13px Poppins, sans-serif`; g.fillStyle = ORANGE; g.textAlign = 'center';
  for (const col of lay.cols) g.fillText(col.name.toUpperCase(), ox + col.x + L.boxW / 2, oy - 18);
  g.textAlign = 'left';

  for (const h of lay.halves) {
    const hx = ox + 4, hy0 = oy + h.y0, hy1 = oy + h.y1;
    g.fillStyle = ORANGE; rr(g, hx, hy0, 4, hy1 - hy0, 2); g.fill();
    g.save(); g.translate(hx + 24, (hy0 + hy1) / 2); g.rotate(-Math.PI / 2);
    g.fillStyle = INK; g.font = '800 12px Poppins, sans-serif'; g.textAlign = 'center'; g.fillText(h.name.toUpperCase(), 0, 0); g.restore();
  }
  g.strokeStyle = '#d3d3da'; g.lineWidth = 2; g.lineJoin = 'round';
  for (const pts of lay.lines) { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(ox + x, oy + y) : g.moveTo(ox + x, oy + y))); g.stroke(); }

  const logos = new Map();
  for (const b of lay.boxes) for (const sd of [b.m.a, b.m.b]) if (sd?.team?.logo && !logos.has(sd.team.logo)) logos.set(sd.team.logo, loadImg(logoSrc(sd.team.logo)));
  for (const [k, p] of logos) logos.set(k, await p);

  for (const b of lay.boxes) {
    const x = ox + b.x, y = oy + b.y;
    g.save(); g.shadowColor = 'rgba(17,17,20,0.08)'; g.shadowBlur = 18; g.shadowOffsetY = 6;
    rr(g, x, y, L.boxW, L.boxH, 12); g.fillStyle = '#fff'; g.fill(); g.restore();
    rr(g, x, y, L.boxW, L.boxH, 12); g.strokeStyle = b.final ? ORANGE : LINE; g.lineWidth = b.final ? 2.5 : 1.5; g.stroke();
    g.save(); rr(g, x, y, L.boxW, L.boxH, 12); g.clip(); g.fillStyle = ORANGE; g.fillRect(x, y, 5, L.boxH); g.restore();
    g.fillStyle = LINE; g.fillRect(x + 5, y + L.rowH, L.boxW - 5, 1);
    [b.m.a, b.m.b].forEach((sd, k) => {
      const ry = y + k * (L.rowH + 1), cy = ry + L.rowH / 2;
      const lx = x + 18, ls = 30;
      if (sd?.team) {
        const img = logos.get(sd.team.logo);
        g.save(); rr(g, lx, cy - ls / 2, ls, ls, 7); g.clip();
        if (img) { const r = Math.max(ls / img.width, ls / img.height); g.drawImage(img, lx + (ls - img.width * r) / 2, cy - ls / 2 + (ls - img.height * r) / 2, img.width * r, img.height * r); }
        else { g.fillStyle = ORANGE; g.fillRect(lx, cy - ls / 2, ls, ls); g.fillStyle = INK; g.font = `800 12px Poppins, sans-serif`; g.textAlign = 'center'; g.fillText(initials(sd.team.name), lx + ls / 2, cy + 4); g.textAlign = 'left'; }
        g.restore();
        const tg = tag(sd.team);
        g.font = '800 11px Poppins, sans-serif'; const tw = tg ? g.measureText(tg).width + 14 : 0;
        g.fillStyle = INK; g.font = '700 16px Poppins, sans-serif';
        g.fillText(fit(g, sd.team.name, L.boxW - 84 - tw), lx + ls + 12, cy + 6);
        if (tg) { const tx = x + L.boxW - 14 - tw; rr(g, tx, cy - 10, tw, 20, 10); g.fillStyle = '#fff6ea'; g.fill(); g.fillStyle = ORANGE; g.font = '800 11px Poppins, sans-serif'; g.textAlign = 'center'; g.fillText(tg, tx + tw / 2, cy + 4); g.textAlign = 'left'; }
      } else {
        g.save(); rr(g, lx, cy - ls / 2, ls, ls, 7); g.setLineDash([3, 3]); g.strokeStyle = '#c9c9d1'; g.lineWidth = 1.2; g.stroke(); g.restore();
        g.fillStyle = MUTED; g.font = `italic 500 15px Poppins, sans-serif`;
        g.fillText(slotLabel(sd), lx + ls + 12, cy + 5);
      }
    });
    if (b.m.id) {
      g.font = `800 11px Poppins, sans-serif`;
      const tw = g.measureText(b.m.id).width + 16;
      rr(g, x + L.boxW - tw - 12, y - 10, tw, 20, 10); g.fillStyle = b.final ? ORANGE : INK; g.fill();
      g.fillStyle = b.final ? INK : '#fff'; g.textAlign = 'center'; g.fillText(b.m.id, x + L.boxW - 12 - tw / 2, y + 4); g.textAlign = 'left';
    }
  }
  g.fillStyle = MUTED; g.font = `600 13px Poppins, sans-serif`;
  g.fillText(CONFIG.footer, P, H - 34);
  g.fillStyle = ORANGE; g.fillRect(0, H - 6, W, 6);
  return c;
}
