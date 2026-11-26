// Regras do sorteio (sem React): quem pode cair em cada vaga da chave.
// Ordem das vagas: J1 lado A, J1 lado B, J2 lado A... A primeira metade dos confrontos é a
// CHAVE DE CIMA e o resto a CHAVE DE BAIXO. Times do mesmo grupo nunca ficam na mesma metade
// (só podem se cruzar na final). Opcional: 1º de grupo só enfrenta 2º de grupo na primeira fase.

// sorteio com crypto (não usa Math.random)
export const rint = (n) => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; };
export const pick = (arr) => arr[rint(arr.length)];

export const tag = (t) => (t?.group ? `${t.pos ? t.pos + 'º ' : ''}${t.group}` : '');
export const halfOfMatch = (j, n) => (j < Math.ceil(Math.ceil(n / 2) / 2) ? 0 : 1);
export const halfOfSlot = (s, n) => halfOfMatch(Math.floor(s / 2), n);
export const HALF = ['Chave de cima', 'Chave de baixo'];
export function okAt(arr, s, t, n, oneVsTwo) {
  if (t.group) for (let i = 0; i < arr.length; i++) if (arr[i].group === t.group && halfOfSlot(i, n) === halfOfSlot(s, n)) return false;
  if (oneVsTwo && s % 2 === 1) { const o = arr[s - 1]; if (o?.pos && t.pos && o.pos === t.pos) return false; }
  return true;
}
// existe um jeito de completar a chave respeitando as regras? (backtracking com memo)
export function feasible(arr, rest, n, oneVsTwo, memo = new Map()) {
  if (!rest.length) return true;
  const s = arr.length;
  const halves = [new Set(), new Set()];
  arr.forEach((t, i) => t.group && halves[halfOfSlot(i, n)].add(t.group));
  const key = [s, rest.map((t) => t.name).sort().join(','), [...halves[0]].sort().join(''), [...halves[1]].sort().join(''), s % 2 ? arr[s - 1]?.pos || '' : ''].join('|');
  if (memo.has(key)) return memo.get(key);
  let ok = false;
  const tried = new Set();
  for (const t of rest) {
    const sig = `${t.group || '#' + t.name}|${t.pos || ''}`; // times iguais para as regras: testa um só
    if (tried.has(sig)) continue;
    tried.add(sig);
    if (okAt(arr, s, t, n, oneVsTwo) && feasible([...arr, t], rest.filter((x) => x !== t), n, oneVsTwo, memo)) { ok = true; break; }
  }
  memo.set(key, ok);
  return ok;
}
// quem pode cair na próxima vaga sem travar o resto do sorteio
export function candidatesAt(arr, rest, n, oneVsTwo) {
  const memo = new Map();
  return rest.filter((t) => okAt(arr, arr.length, t, n, oneVsTwo) && feasible([...arr, t], rest.filter((x) => x !== t), n, oneVsTwo, memo));
}
// times já colocados na chave, na ordem das vagas
export const placed = (matches) => matches.flatMap((m) => (m.b ? [m.a, m.b] : [m.a]));
