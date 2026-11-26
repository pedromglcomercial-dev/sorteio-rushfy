// Sorteio do playoff
// 1) marca os times classificados (e o 1º/2º de cada grupo)
// 2) sorteia confronto por confronto, com animação, e confirma cada um
// 3) gera a chave do playoff: copiar/baixar como imagem, texto ou JSON.
// O andamento fica salvo no navegador (localStorage) e, se configurado, num endpoint (CONFIG.saveUrl).
import { useEffect, useMemo, useRef, useState } from 'react';
import { CONFIG } from './config.js';
import { rint, pick, tag, HALF, halfOfMatch, feasible, candidatesAt, placed } from './lib/rules.js';
import { buildBracket, roundName, slotLabel, L, layoutBracket } from './lib/bracket.js';
import { toJSON, toText, bracketCanvas, todayStr, initials, logoSrc } from './lib/export.js';
import './draw.css';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const slug = (s) => (s || 'playoff').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
const EMPTY = { v: 1, title: '', phase: 'setup', selected: [], prov: [], extra: [], groups: {}, pos: {}, groupCount: 8, oneVsTwo: false, minS: 15, maxS: 25, autoNext: true, teams: [], matches: [], date: null };
const LETTERS = 'ABCDEFGHIJKLMNOP'.split('');

// ---------- componentes ----------
function TeamLogo({ team, size = 48, className = '' }) {
  const [bad, setBad] = useState(false);
  const src = logoSrc(team?.logo);
  useEffect(() => setBad(false), [src]);
  const st = { width: size, height: size };
  if (!team) return <span className={'dw-logo empty ' + className} style={{ ...st, fontSize: size * 0.45 }}>?</span>;
  if (!src || bad) return <span className={'dw-logo ini ' + className} style={{ ...st, fontSize: size * 0.34 }}>{initials(team.name)}</span>;
  return <img className={'dw-logo ' + className} src={src} alt="" style={st} onError={() => setBad(true)} draggable={false} />;
}

function Bracket({ rounds }) {
  const lay = useMemo(() => layoutBracket(rounds), [rounds]);
  return (
    <div className="dw-bk" style={{ width: lay.W, height: lay.H + L.headH }}>
      {lay.halves.map((h) => (
        <div key={h.name} className="dw-bk-half" style={{ top: h.y0 + L.headH, height: h.y1 - h.y0 }}><span>{h.name}</span></div>
      ))}
      {lay.cols.map((c) => (
        <div key={c.x} className="dw-bk-head" style={{ left: c.x, width: L.boxW }}>{c.name}</div>
      ))}
      <svg className="dw-bk-lines" width={lay.W} height={lay.H} style={{ top: L.headH }}>
        {lay.lines.map((pts, i) => <polyline key={i} points={pts.map((p) => p.join(',')).join(' ')} />)}
      </svg>
      {lay.boxes.map((b) => (
        <div key={b.ri + '-' + b.j} className={'dw-bk-box' + (b.final ? ' final' : '')} style={{ left: b.x, top: b.y + L.headH, width: L.boxW, height: L.boxH, animationDelay: `${b.ri * 220 + b.j * 60}ms` }}>
          {b.m.id && <span className="dw-bk-id">{b.m.id}</span>}
          {[b.m.a, b.m.b].map((sd, k) => (
            <div key={k} className="dw-bk-row" style={{ height: L.rowH }}>
              {sd?.team ? <TeamLogo team={sd.team} size={30} /> : <span className="dw-logo ph" style={{ width: 30, height: 30 }} />}
              <span className={sd?.team ? 'nm' : 'nm ph'}>{slotLabel(sd)}</span>
              {sd?.team?.group && <em className="dw-bk-tag">{tag(sd.team)}</em>}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export default function Draw() {
  const [rushfy, setRushfy] = useState({});
  const [st, setSt] = useState(null);
  const stRef = useRef(null);
  const [q, setQ] = useState('');
  const [onlySel, setOnlySel] = useState(false);
  const [add, setAdd] = useState({ name: '', logo: '' });
  const [shuffling, setShuffling] = useState(false);
  const [toast, setToast] = useState('');

  // sorteio do confronto atual (não é salvo até confirmar)
  const [step, setStep] = useState('idle'); // idle | spinning | review
  const [cur, setCur] = useState({ a: null, b: null });
  const [disp, setDisp] = useState({ a: null, b: null });
  const [spinning, setSpinning] = useState(null);
  const [landed, setLanded] = useState({ a: false, b: false });
  const [blocked, setBlocked] = useState(new Set()); // times que não podem cair nesta vaga (mesmo grupo na mesma metade)
  const spinRef = useRef(null);
  const running = useRef(false);
  const reviewRef = useRef(null);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);

  const flash = (t) => { setToast(t); clearTimeout(flash.t); flash.t = setTimeout(() => setToast(''), 2600); };

  useEffect(() => {
    // lista de times: [{ name, logo }] (ou { teams: [...] }, ou { "Nome": "logo" })
    fetch(CONFIG.teamsUrl).then((r) => r.json()).then((j) => {
      const list = Array.isArray(j) ? j : Array.isArray(j?.teams) ? j.teams : Object.entries(j?.teams || j || {}).map(([name, logo]) => ({ name, logo }));
      setRushfy(Object.fromEntries(list.map((t) => [t.name, t.logo || null])));
    }).catch(() => {});
    (CONFIG.saveUrl ? fetch(CONFIG.saveUrl).then((r) => r.json()).catch(() => null) : Promise.resolve(null)).then((saved) => {
      if (!saved) try { saved = JSON.parse(localStorage.getItem(CONFIG.storageKey)); } catch {}
      const s = { ...EMPTY, ...(saved || {}) };
      stRef.current = s; setSt(s);
    });
  }, []);

  const persist = (next) => {
    try { localStorage.setItem(CONFIG.storageKey, JSON.stringify(next)); } catch {}
    if (CONFIG.saveUrl) fetch(CONFIG.saveUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(next) }).catch(() => {});
  };
  const update = (patch) => {
    const next = { ...stRef.current, ...patch };
    stRef.current = next; setSt(next); persist(next);
    return next;
  };

  const allTeams = useMemo(() => {
    const m = new Map();
    for (const [name, logo] of Object.entries(rushfy)) m.set(name, { name, logo });
    for (const t of st?.extra || []) m.set(t.name, t);
    return [...m.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt', { sensitivity: 'base' }));
  }, [rushfy, st?.extra]);

  const title = st?.title || CONFIG.defaultTitle;
  const sel = new Set(st?.selected || []);
  const prov = new Set(st?.prov || []);
  const selTeams = allTeams.filter((t) => sel.has(t.name));
  const shown = allTeams.filter((t) => (!onlySel || sel.has(t.name)) && (!q || t.name.toLowerCase().includes(q.toLowerCase())));

  // Classificado de verdade x provável (ainda vai jogar): só muda a etiqueta, os dois entram no sorteio.
  const toggleProv = (e, name) => {
    e.stopPropagation();
    const p = new Set(stRef.current.prov || []);
    p.has(name) ? p.delete(name) : p.add(name);
    update({ prov: [...p] });
  };
  const toggle = (name) => {
    const s = new Set(stRef.current.selected);
    const groups = { ...stRef.current.groups }, pos = { ...stRef.current.pos };
    if (s.has(name)) { s.delete(name); delete groups[name]; delete pos[name]; } else s.add(name);
    update({ selected: [...s], groups, pos });
  };
  // painel "classificados por grupo": coloca o time na vaga (grupo G, posição k)
  const slotTeam = (G, k) => Object.keys(st?.groups || {}).find((nm) => st.groups[nm] === G && st.pos?.[nm] === k) || '';
  const setSlot = (G, k, name) => {
    const s0 = stRef.current;
    const groups = { ...s0.groups }, pos = { ...s0.pos };
    const sel = new Set(s0.selected);
    const old = Object.keys(groups).find((nm) => groups[nm] === G && pos[nm] === k);
    if (old) { delete groups[old]; delete pos[old]; sel.delete(old); }
    if (name) { groups[name] = G; pos[name] = k; sel.add(name); }
    update({ groups, pos, selected: [...sel] });
  };
  const addTeam = () => {
    const name = add.name.trim();
    if (!name) return;
    const extra = [...(stRef.current.extra || []).filter((t) => t.name !== name), { name, logo: add.logo.trim() || null }];
    update({ extra, selected: [...new Set([...stRef.current.selected, name])] });
    setAdd({ name: '', logo: '' });
  };

  // ---------- sorteio ----------
  const used = (s) => new Set(s.matches.flatMap((m) => [m.a?.name, m.b?.name]).filter(Boolean));
  const remaining = () => { const s = stRef.current; const u = used(s); return s.teams.filter((t) => !u.has(t.name)); };

  const spin = (slot, cands, target, ms) => new Promise((resolve) => {
    const now = performance.now();
    const S = { start: now, end: now + ms, last: 0, shown: null };
    spinRef.current = S;
    setSpinning(slot);
    setLanded((l) => ({ ...l, [slot]: false }));
    const tick = (t) => {
      if (!alive.current || spinRef.current !== S) return resolve(false);
      if (t >= S.end) {
        spinRef.current = null;
        setDisp((d) => ({ ...d, [slot]: target }));
        setSpinning(null);
        setLanded((l) => ({ ...l, [slot]: true }));
        return resolve(true);
      }
      const p = Math.min(1, (t - S.start) / (S.end - S.start));
      if (t - S.last >= 55 + 650 * p ** 3) {
        S.last = t;
        let n;
        do n = pick(cands); while (cands.length > 1 && (n === S.shown || (p > 0.93 && n === target)));
        S.shown = n;
        setDisp((d) => ({ ...d, [slot]: n }));
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const hurry = () => {
    const S = spinRef.current;
    if (!S) return;
    const now = performance.now();
    if (S.end - now > 1800) { S.end = now + 1800; S.start = now - 1800 * 3; }
  };

  const drawMatch = async () => {
    if (running.current || stRef.current.phase !== 'draw') return;
    const pool = remaining();
    if (!pool.length) return;
    running.current = true;
    reviewRef.current = null;
    setStep('spinning');
    setCur({ a: null, b: null }); setDisp({ a: null, b: null }); setLanded({ a: false, b: false });
    const { minS, maxS, teams, matches, oneVsTwo } = stRef.current;
    const total = (Math.min(minS, maxS) + Math.random() * Math.abs(maxS - minS)) * 1000;
    const n = teams.length, arr = placed(matches);
    const allowed = (prefix, rest) => { const c = candidatesAt(prefix, rest, n, oneVsTwo); return c.length ? c : rest; };
    try {
      if (pool.length === 1) {
        const a = pool[0];
        setBlocked(new Set());
        if (!(await spin('a', pool, a, 1500))) return;
        setCur({ a, b: null });
        reviewRef.current = { a, b: null };
      } else {
        const ca = allowed(arr, pool);
        setBlocked(new Set(pool.filter((t) => !ca.includes(t)).map((t) => t.name)));
        const a = pick(ca);
        if (!(await spin('a', ca, a, ca.length <= 2 ? Math.min(total / 2, 6000) : total / 2))) return;
        setCur({ a, b: null });
        await sleep(1100);
        if (!alive.current) return;
        const rest = pool.filter((t) => t !== a);
        const cb = allowed([...arr, a], rest);
        setBlocked(new Set(rest.filter((t) => !cb.includes(t)).map((t) => t.name)));
        const b = pick(cb);
        if (!(await spin('b', cb, b, cb.length === 1 ? 2200 : total / 2))) return;
        setCur({ a, b });
        reviewRef.current = { a, b };
      }
      setBlocked(new Set());
      setStep('review');
    } finally {
      running.current = false;
    }
  };

  // reviewRef: o confronto à espera de confirmação. Zera na hora para Enter duplo / clique duplo não salvar duas vezes.
  const confirmMatch = () => {
    const c = reviewRef.current;
    reviewRef.current = null;
    if (!c?.a) return;
    const s = stRef.current;
    const u = used(s);
    if (u.has(c.a.name) || (c.b && u.has(c.b.name))) return;
    const matches = [...s.matches, { a: c.a, b: c.b }];
    const left = s.teams.length - matches.reduce((n, m) => n + (m.b ? 2 : 1), 0);
    update({ matches, phase: left <= 0 ? 'done' : 'draw' });
    flash(c.b ? `Confronto salvo: ${c.a.name} x ${c.b.name}` : `${c.a.name} passa direto (folga)`);
    setStep('idle'); setCur({ a: null, b: null }); setDisp({ a: null, b: null }); setLanded({ a: false, b: false });
    if (left > 0 && s.autoNext) setTimeout(() => { if (alive.current && stRef.current.phase === 'draw') drawMatch(); }, 1400);
  };
  const redoMatch = () => { if (reviewRef.current) drawMatch(); };
  const undoLast = () => {
    if (step === 'spinning') return;
    const s = stRef.current;
    if (!s.matches.length) return;
    if (!window.confirm('Desfazer o último confronto confirmado?')) return;
    update({ matches: s.matches.slice(0, -1), phase: 'draw' });
    reviewRef.current = null; setStep('idle'); setCur({ a: null, b: null }); setDisp({ a: null, b: null });
  };

  const drawTeams = () => selTeams.map((t) => ({ ...t, group: st.groups?.[t.name] || null, pos: st.pos?.[t.name] || null }));
  const startDraw = () => {
    if (selTeams.length < 2) return;
    const teams = drawTeams();
    if (!feasible([], teams, teams.length, st.oneVsTwo)) {
      flash(st.oneVsTwo ? 'Não fecha: com “1º só enfrenta 2º” a quantidade de 1º e 2º precisa bater' : 'Não fecha: algum grupo tem times demais para separar entre chave de cima e de baixo');
      return;
    }
    setShuffling(true);
    setTimeout(() => {
      if (!alive.current) return;
      setShuffling(false);
      update({ phase: 'draw', teams, matches: [], date: new Date().toISOString(), title });
      setStep('idle');
      setTimeout(() => alive.current && drawMatch(), 900);
    }, 1900);
  };
  const resetAll = () => {
    if (!window.confirm('Começar do zero? O sorteio atual será apagado (os times marcados continuam).')) return;
    spinRef.current = null;
    update({ phase: 'setup', matches: [], teams: [] });
    reviewRef.current = null; setStep('idle'); setCur({ a: null, b: null }); setDisp({ a: null, b: null });
  };

  // atalhos: Espaço = sortear / acelerar · Enter = confirmar
  useEffect(() => {
    const onKey = (e) => {
      if (!stRef.current || stRef.current.phase !== 'draw' || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.code === 'Space') { e.preventDefault(); step === 'spinning' ? hurry() : step === 'idle' && drawMatch(); }
      if (e.code === 'Enter') { e.preventDefault(); confirmMatch(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const rounds = useMemo(() => (st && st.matches.length ? buildBracket(st.matches) : null), [st?.matches]);

  // ---------- exportar ----------
  const fileBase = `playoff-${slug(st?.title || title)}`;
  const copyImage = async () => {
    try {
      const blob = bracketCanvas(st.title || title, rounds).then((c) => new Promise((r) => c.toBlob(r, 'image/png')));
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      flash('Imagem copiada: é só colar (Ctrl+V) no WhatsApp/Discord');
    } catch (e) { flash('Não deu para copiar a imagem: use “Baixar PNG”'); }
  };
  const download = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  const downloadPng = async () => {
    const c = await bracketCanvas(st.title || title, rounds);
    c.toBlob((b) => download(b, fileBase + '.png'), 'image/png');
  };
  const json = () => JSON.stringify(toJSON(st.title || title, st.teams, rounds), null, 2);
  const copyText = async (t, msg) => { try { await navigator.clipboard.writeText(t); flash(msg); } catch { flash('Não deu para copiar'); } };

  if (!st) return <div className="dw"><div className="dw-loading">Carregando…</div></div>;

  const header = (
    <header className="dw-top">
      <img className="dw-wordmark" src={CONFIG.wordmark} alt="RUSHFY" />
      <span className="dw-sep" />
      <input className="dw-title" value={st.title || title} onChange={(e) => update({ title: e.target.value })} spellCheck={false} />
      <span className="dw-phase">{st.phase === 'setup' ? 'Times classificados' : st.phase === 'draw' ? 'Sorteio ao vivo' : 'Chave definida'}</span>
    </header>
  );

  // ---------- 1) times ----------
  if (st.phase === 'setup') {
    const n = selTeams.length;
    const bracketInfo = n < 2 ? 'Marque pelo menos 2 times' : `${Math.ceil(n / 2)} confrontos · ${roundName(Math.ceil(n / 2))}${n % 2 ? ' · 1 time de folga' : ''}`;
    const semGrupo = selTeams.filter((t) => !st.groups?.[t.name]).length;
    const groupInfo = n < 2 ? '' : semGrupo === n ? 'Sem grupos definidos: sorteio livre' : semGrupo ? `${semGrupo} sem grupo (podem cair em qualquer lado)` : 'Mesmo grupo só se cruza na final';
    return (
      <div className={'dw' + (shuffling ? ' is-shuffling' : '')}>
        {header}
        <section className="dw-intro">
          <h1>Quem está no playoff?</h1>
          <p>Clique nos times da fase de grupos que já se classificaram e nos que você acha que vão passar. Faltou algum? Adicione no fim da lista.</p>
        </section>
        <section className="dw-groups">
          <div className="dw-groups-head">
            <h2>Classificados por grupo</h2>
            <p>Escolha o 1º e o 2º de cada grupo. No sorteio, times do mesmo grupo caem em metades diferentes (chave de cima e chave de baixo): só podem se enfrentar na final.</p>
            <label className="dw-opt">Grupos
              <select value={st.groupCount} onChange={(e) => update({ groupCount: Number(e.target.value) })}>
                {[2, 3, 4, 5, 6, 7, 8, 10, 12, 16].map((k) => <option key={k} value={k}>{k}</option>)}
              </select>
            </label>
          </div>
          <div className="dw-groups-grid">
            {LETTERS.slice(0, st.groupCount).map((G) => (
              <div key={G} className="dw-group">
                <b>Grupo {G}</b>
                {[1, 2].map((k) => {
                  const cur = slotTeam(G, k);
                  const t = allTeams.find((x) => x.name === cur);
                  return (
                    <label key={k} className={'dw-gslot' + (cur ? ' on' : '')}>
                      <span className="dw-gpos">{k}º</span>
                      {t ? <TeamLogo team={t} size={24} /> : <span className="dw-logo ph" style={{ width: 24, height: 24 }} />}
                      <select value={cur} onChange={(e) => setSlot(G, k, e.target.value)}>
                        <option value="">— escolher —</option>
                        {allTeams.map((x) => <option key={x.name} value={x.name}>{x.name}{st.groups?.[x.name] && x.name !== cur ? ` (${tag({ group: st.groups[x.name], pos: st.pos?.[x.name] })})` : ''}</option>)}
                      </select>
                    </label>
                  );
                })}
              </div>
            ))}
          </div>
        </section>
        <div className="dw-tools">
          <input className="dw-search" placeholder="Buscar time…" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className={'dw-chip' + (!onlySel ? ' on' : '')} onClick={() => setOnlySel(false)}>Todos <b>{allTeams.length}</b></button>
          <button className={'dw-chip' + (onlySel ? ' on' : '')} onClick={() => setOnlySel(true)}>Classificados <b>{n}</b></button>
          <span className="dw-grow" />
          <button className="dw-link" onClick={() => update({ selected: [...new Set([...st.selected, ...shown.map((t) => t.name)])] })}>Marcar os da lista</button>
          <button className="dw-link" onClick={() => update({ selected: [] })}>Limpar</button>
        </div>
        <div className="dw-grid">
          {shown.map((t, i) => {
            const on = sel.has(t.name);
            const style = shuffling ? { '--dx': `${(rint(160) - 80)}px`, '--dy': `${(rint(120) - 60)}px`, '--r': `${rint(30) - 15}deg`, animationDelay: `${(i % 12) * 30}ms` } : undefined;
            return (
              <button key={t.name} className={'dw-team' + (on ? ' on' : '')} onClick={() => toggle(t.name)} style={style}>
                {on && <span className="dw-check">✓</span>}
                {on && st.groups?.[t.name] && <span className="dw-gtag">{tag({ group: st.groups[t.name], pos: st.pos?.[t.name] })}</span>}
                {on && <span className={'dw-status' + (prov.has(t.name) ? ' prov' : '')} onClick={(e) => toggleProv(e, t.name)} title="Clique para trocar">{prov.has(t.name) ? 'Provável' : 'Já passou'}</span>}
                <TeamLogo team={t} size={64} />
                <span className="dw-team-name">{t.name}</span>
              </button>
            );
          })}
          {!shown.length && <div className="dw-none">Nenhum time encontrado.</div>}
        </div>
        <div className="dw-add">
          <span>Adicionar time</span>
          <input placeholder="Nome do time" value={add.name} onChange={(e) => setAdd({ ...add, name: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && addTeam()} />
          <input placeholder="Link da logo (opcional)" value={add.logo} onChange={(e) => setAdd({ ...add, logo: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && addTeam()} />
          <button className="dw-btn ghost" onClick={addTeam}>Adicionar</button>
        </div>
        <footer className="dw-go">
          <div className="dw-go-info">
            <b>{n} {n === 1 ? 'time no playoff' : 'times no playoff'}{prov.size ? ` · ${selTeams.filter((t) => prov.has(t.name)).length} prováveis` : ''}</b>
            <span>{bracketInfo}</span>
            {groupInfo && <span className="dw-go-rule">{groupInfo}</span>}
          </div>
          <label className="dw-opt">Tempo de cada confronto
            <input type="number" min="3" max="120" value={st.minS} onChange={(e) => update({ minS: Math.max(3, Number(e.target.value) || 3) })} />a
            <input type="number" min="3" max="120" value={st.maxS} onChange={(e) => update({ maxS: Math.max(3, Number(e.target.value) || 3) })} />s
          </label>
          <label className="dw-opt" title="Cada confronto da primeira fase é um 1º colocado contra um 2º colocado"><input type="checkbox" checked={!!st.oneVsTwo} onChange={(e) => update({ oneVsTwo: e.target.checked })} />1º só enfrenta 2º</label>
          <label className="dw-opt"><input type="checkbox" checked={st.autoNext} onChange={(e) => update({ autoNext: e.target.checked })} />Próximo começa sozinho</label>
          <button className="dw-btn pri big" disabled={n < 2 || shuffling} onClick={startDraw}>{shuffling ? 'Embaralhando…' : 'Sortear playoff'}</button>
        </footer>
        {toast && <div className="dw-toast">{toast}</div>}
      </div>
    );
  }

  // ---------- 2) sorteio ----------
  if (st.phase === 'draw') {
    const total = Math.ceil(st.teams.length / 2);
    const num = st.matches.length + 1;
    const pool = remaining();
    const inCur = new Set([cur.a?.name, cur.b?.name].filter(Boolean));
    const hot = spinning ? disp[spinning]?.name : null;
    const isBye = pool.length === 1 || (step === 'review' && !cur.b);
    const card = (slot) => {
      const t = disp[slot];
      const cls = 'dw-card' + (spinning === slot ? ' spin' : '') + (landed[slot] ? ' land' : '') + (!t ? ' empty' : '');
      return (
        <div className={cls}>
          <span className="dw-card-tag">{slot === 'a' ? 'Time 1' : 'Time 2'}</span>
          {t ? (
            <div className="dw-card-body" key={t.name + (landed[slot] ? '!' : '')}>
              <TeamLogo team={t} size={168} />
              <span className="dw-card-name">{t.name}</span>
              {t.group && <span className="dw-card-group">{t.pos ? `${t.pos}º do ` : ''}Grupo {t.group}</span>}
            </div>
          ) : (
            <div className="dw-card-body"><span className="dw-q">?</span><span className="dw-card-wait">{slot === 'b' && isBye ? 'Folga' : 'Aguardando sorteio'}</span></div>
          )}
        </div>
      );
    };
    return (
      <div className="dw dw-drawing">
        {header}
        <div className="dw-progress">
          <span>Confronto <b>{Math.min(num, total)}</b> de {total}</span>
          <div className="dw-bar"><i style={{ width: `${(100 * st.matches.length) / total}%` }} /></div>
          <span className="dw-progress-r">{roundName(total)}</span>
        </div>
        {total > 1 && <div className={'dw-half h' + halfOfMatch(st.matches.length, st.teams.length)}>{HALF[halfOfMatch(Math.min(st.matches.length, total - 1), st.teams.length)]}</div>}
        <section className="dw-stage">
          {card('a')}
          <div className="dw-x"><span>X</span></div>
          {card('b')}
        </section>
        <div className="dw-actions">
          {step === 'idle' && <button className="dw-btn pri big" onClick={drawMatch}>{st.matches.length ? 'Sortear próximo confronto' : 'Começar sorteio'}</button>}
          {step === 'spinning' && <button className="dw-btn ghost big" onClick={hurry}>Acelerar <kbd>Espaço</kbd></button>}
          {step === 'review' && (
            <>
              <button className="dw-btn pri big" onClick={confirmMatch}>{cur.b ? 'Confirmar confronto' : 'Confirmar folga'} <kbd>Enter</kbd></button>
              <button className="dw-btn ghost" onClick={redoMatch}>Sortear de novo</button>
            </>
          )}
        </div>
        <section className="dw-bottom">
          <div className="dw-panel">
            <h3>Confrontos definidos <b>{st.matches.length}</b></h3>
            {!st.matches.length && <p className="dw-empty">Os confrontos confirmados aparecem aqui.</p>}
            <ol className="dw-list">
              {st.matches.map((m, i) => (
                <li key={i} className="dw-row-wrap">
                  {total > 1 && (i === 0 || halfOfMatch(i, st.teams.length) !== halfOfMatch(i - 1, st.teams.length)) && <span className="dw-row-half">{HALF[halfOfMatch(i, st.teams.length)]}</span>}
                  <div className="dw-row">
                    <span className="dw-pill">J{i + 1}</span>
                    <span className="dw-row-t"><TeamLogo team={m.a} size={28} />{m.a.name}{m.a.group && <em>{tag(m.a)}</em>}</span>
                    <span className="dw-row-x">{m.b ? 'x' : ''}</span>
                    <span className="dw-row-t r">{m.b ? <>{m.b.group && <em>{tag(m.b)}</em>}{m.b.name}<TeamLogo team={m.b} size={28} /></> : <i>folga</i>}</span>
                  </div>
                </li>
              ))}
            </ol>
            {!!st.matches.length && step !== 'spinning' && <button className="dw-link" onClick={undoLast}>Desfazer o último</button>}
          </div>
          <div className="dw-panel">
            <h3>No pote <b>{pool.length - inCur.size}</b>{spinning && blocked.size > 0 && <span className="dw-pot-note">riscados: não podem cair nesta vaga (regra dos grupos)</span>}</h3>
            <div className="dw-pot">
              {pool.map((t) => (
                <span key={t.name} className={'dw-pot-t' + (hot === t.name ? ' hot' : '') + (inCur.has(t.name) ? ' out' : '') + (spinning && blocked.has(t.name) ? ' blocked' : '')} title={spinning && blocked.has(t.name) ? 'Não pode cair nesta vaga pela regra dos grupos' : ''}>
                  <TeamLogo team={t} size={26} />{t.name}{t.group && <em>{tag(t)}</em>}
                </span>
              ))}
            </div>
          </div>
        </section>
        <div className="dw-foot"><button className="dw-link" onClick={resetAll}>Começar do zero</button></div>
        {toast && <div className="dw-toast">{toast}</div>}
      </div>
    );
  }

  // ---------- 3) chave pronta ----------
  return (
    <div className="dw dw-done">
      {header}
      <section className="dw-intro">
        <h1>Chave do playoff</h1>
        <p>{st.teams.length} times · sorteio de {st.date ? new Date(st.date).toLocaleDateString('pt-BR') : todayStr()}</p>
      </section>
      <div className="dw-actions left">
        <button className="dw-btn pri" onClick={copyImage}>Copiar imagem</button>
        <button className="dw-btn ghost" onClick={downloadPng}>Baixar PNG</button>
        <button className="dw-btn ghost" onClick={() => copyText(toText(st.title || title, rounds), 'Texto copiado (formato para WhatsApp)')}>Copiar texto</button>
        <button className="dw-btn ghost" onClick={() => copyText(json(), 'JSON copiado')}>Copiar JSON</button>
        <button className="dw-btn ghost" onClick={() => download(new Blob([json()], { type: 'application/json' }), fileBase + '.json')}>Baixar JSON</button>
        <span className="dw-grow" />
        <button className="dw-link" onClick={undoLast}>Desfazer o último</button>
        <button className="dw-link" onClick={resetAll}>Novo sorteio</button>
      </div>
      <div className="dw-bk-wrap">
        <Bracket rounds={rounds} />
      </div>
      {toast && <div className="dw-toast">{toast}</div>}
    </div>
  );
}
