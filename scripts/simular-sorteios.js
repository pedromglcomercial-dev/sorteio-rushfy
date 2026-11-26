// Simula milhares de sorteios com as regras de src/lib/rules.js e confere que nunca trava nem quebra a regra.
// Rodar: npm test
const { candidatesAt } = await import(new URL("../src/lib/rules.js", import.meta.url));
const half = (j, n) => (j < Math.ceil(Math.ceil(n / 2) / 2) ? 0 : 1);
function run(teams, oneVsTwo) {
  const n = teams.length; let pool = [...teams]; const arr = [];
  while (pool.length) {
    let c = candidatesAt(arr, pool, n, oneVsTwo);
    if (!c.length) return { stuck: true };
    const t = c[Math.floor(Math.random() * c.length)];
    arr.push(t); pool = pool.filter((x) => x !== t);
  }
  const errs = [];
  for (let i = 0; i < n; i++) for (let k = i + 1; k < n; k++) {
    if (arr[i].group && arr[i].group === arr[k].group && half(i >> 1, n) === half(k >> 1, n)) errs.push(`mesmo grupo ${arr[i].group} na mesma metade`);
  }
  if (oneVsTwo) for (let i = 0; i + 1 < n; i += 2) if (arr[i].pos === arr[i + 1].pos) errs.push('1x1 ou 2x2');
  return { arr, errs };
}
const mk = (G) => 'ABCDEFGH'.slice(0, G).split('').flatMap((g) => [1, 2].map((p) => ({ name: `${p}${g}`, group: g, pos: p })));
for (const [G, o] of [[8, false], [8, true], [4, false], [4, true], [6, false]]) {
  let stuck = 0, bad = 0; const sameFirst = { n: 0 };
  for (let k = 0; k < 2000; k++) {
    const r = run(mk(G), o);
    if (r.stuck) stuck++; else if (r.errs.length) bad++;
  }
  console.log(`${G} grupos x2 ${o ? '(1º x 2º)' : ''}: travou ${stuck}, quebrou regra ${bad} de 2000`);
}
// quantas vezes cada time cai na chave de cima (deve ficar perto de 50%)
const cnt = {}; for (let k = 0; k < 4000; k++) { const r = run(mk(8), false); r.arr.forEach((t, i) => { if (half(i >> 1, 16) === 0) cnt[t.name] = (cnt[t.name] || 0) + 1; }); }
console.log('chave de cima %:', Object.entries(cnt).map(([k, v]) => k + '=' + Math.round(v / 40)).join(' '));
// 15 times (um grupo só com 1) e times sem grupo misturados
const mix = [...mk(7), { name: '1H', group: 'H', pos: 1 }, { name: 'X', group: null, pos: null }];
let s2 = 0, b2 = 0; for (let k = 0; k < 1000; k++) { const r = run(mix, false); if (r.stuck) s2++; else if (r.errs.length) b2++; }
console.log(`16 misto (sem grupo): travou ${s2}, quebrou ${b2}`);
// impossível: 3 do mesmo grupo
const imp = [{ name: 'a', group: 'A' }, { name: 'b', group: 'A' }, { name: 'c', group: 'A' }, { name: 'd', group: 'B' }];
console.log('3 do grupo A em 4 times → candidatos iniciais:', candidatesAt([], imp, 4, false).length, '(0 = bloqueia, certo)');
