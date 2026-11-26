// Monta a chave a partir dos confrontos sorteados e calcula a posição de cada caixa
// (a mesma geometria é usada na página e na imagem PNG).
import { HALF } from './rules.js';

export function roundName(n) {
  return n <= 1 ? 'Final' : n <= 2 ? 'Semifinal' : n <= 4 ? 'Quartas de final' : n <= 8 ? 'Oitavas de final' : n <= 16 ? '16 avos de final' : 'Primeira fase';
}
const advance = (m) => (m.b ? { ref: m.id } : m.a); // folga: o time passa direto
export function buildBracket(matches) {
  let id = 1;
  const r0 = matches.map((m) => ({ id: m.b ? 'J' + id++ : null, a: { team: m.a }, b: m.b ? { team: m.b } : null }));
  const rounds = [r0];
  let prev = r0;
  while (prev.length > 1) {
    const next = [];
    for (let i = 0; i < prev.length; i += 2) {
      const x = prev[i], y = prev[i + 1];
      const b = y ? advance(y) : null;
      next.push({ id: b ? 'J' + id++ : null, a: advance(x), b, from: [i, y ? i + 1 : null] });
    }
    rounds.push(next);
    prev = next;
  }
  return rounds.map((ms) => ({ name: roundName(ms.length), matches: ms }));
}
export const slotLabel = (s) => (!s ? 'Folga' : s.team ? s.team.name : 'Vencedor ' + s.ref);

export const L = { boxW: 290, rowH: 48, vgap: 36, colGap: 70, headH: 44, side: 46 };
L.boxH = L.rowH * 2 + 1;
export function layoutBracket(rounds) {
  const slot = L.boxH + L.vgap;
  const boxes = [], lines = [], ys = [];
  const n0 = rounds[0].matches.length, SX = n0 >= 2 ? L.side : 0;
  rounds.forEach((r, ri) => {
    ys[ri] = r.matches.map((m, j) => {
      if (ri === 0) return j * slot + L.boxH / 2;
      const [p, q] = m.from;
      const a = ys[ri - 1][p], b = q == null ? a : ys[ri - 1][q];
      return (a + b) / 2;
    });
    r.matches.forEach((m, j) => {
      const x = SX + ri * (L.boxW + L.colGap), cy = ys[ri][j];
      boxes.push({ ri, j, m, x, y: cy - L.boxH / 2, final: ri === rounds.length - 1 });
      if (ri > 0) for (const k of m.from) if (k != null) {
        const px = x - L.colGap, py = ys[ri - 1][k], mx = px + L.colGap / 2;
        lines.push([[px, py], [mx, py], [mx, cy], [x, cy]]);
      }
    });
  });
  const W = SX + rounds.length * L.boxW + (rounds.length - 1) * L.colGap;
  const H = n0 * slot - L.vgap;
  const top = Math.ceil(n0 / 2);
  const halves = SX ? [{ name: HALF[0], y0: 0, y1: top * slot - L.vgap }, { name: HALF[1], y0: top * slot, y1: H }] : [];
  return { boxes, lines, W, H, halves, cols: rounds.map((r, ri) => ({ name: r.name, x: SX + ri * (L.boxW + L.colGap) })) };
}
