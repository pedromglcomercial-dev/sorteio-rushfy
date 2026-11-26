# Sorteio do playoff · Rushfy

Página que sorteia a chave do playoff ao vivo. Fundo branco, design minimalista e as cores da Rushfy (laranja `#f39a1e` e preto `#111114`).

O sorteio é feito confronto por confronto: dois cards, um **X** no meio e uma animação de roleta. Cada confronto só é salvo depois que você confirma. Quando todos estiverem definidos, a página monta a chave, que pode ser copiada como imagem, texto ou JSON.

Feito em **React 18 + Vite**. Não precisa de backend.

---

## Como rodar

```bash
npm install
npm run dev       # abre em http://localhost:5173
npm run build     # gera a versão final em dist/ (arquivos estáticos)
npm test          # simula milhares de sorteios e confere as regras
```

O que sai em `dist/` é só HTML, CSS e JS. Dá para colocar em qualquer hospedagem ou dentro de uma rota do site.

---

## Como funciona (as 3 telas)

### 1. Times classificados (`phase: 'setup'`)
- Mostra todos os times da fase de grupos. Clique no card para marcar (✓) ou desmarcar.
- Cada time marcado tem a etiqueta **Já passou** ou **Provável**. Clique nela para trocar. É só visual: os dois tipos entram no sorteio.
- **Classificados por grupo:** escolha quantos grupos existem e, em cada um, o **1º** e o **2º** colocado. Escolher um time aqui já o marca como classificado.
- Também tem busca, filtro "Todos / Classificados" e "Adicionar time" (nome e link da logo opcional).
- O rodapé fixo tem:
  - o tempo de cada confronto (padrão: **15 a 25 s**, sorteado a cada confronto);
  - a opção "1º só enfrenta 2º";
  - a opção "Próximo começa sozinho";
  - o botão **Sortear playoff**.
- Ao clicar, os cards se embaralham por 1,9 s e a página passa para o sorteio.

### 2. Sorteio ao vivo (`phase: 'draw'`)
- O layout é **card | X | card**.
- O primeiro time gira durante metade do tempo e para. Depois de uma pausa curta, o segundo gira a outra metade.
- A roleta começa rápida e desacelera no fim (intervalo entre trocas = `55 + 650·p³` ms, onde `p` é o progresso de 0 a 1).
- Botões e atalhos:

  | Ação | Atalho |
  |---|---|
  | Sortear / Acelerar (faltam 1,8 s) | **Espaço** |
  | Confirmar confronto | **Enter** |
  | Sortear de novo | (só botão) |
  | Desfazer o último | (só botão) |
  | Começar do zero | (só botão) |

- A tela também mostra:
  - a barra de progresso ("Confronto 3 de 8");
  - a etiqueta da metade que está sendo sorteada ("Chave de cima" / "Chave de baixo");
  - a lista de confrontos confirmados;
  - o **pote**: os times que ainda faltam. Os que não podem cair na vaga atual aparecem riscados.
- Com número ímpar de times, o último fica de **folga** e passa direto para a próxima fase.

### 3. Chave definida (`phase: 'done'`)
- A chave aparece com todas as fases: Oitavas → Quartas → Semifinal → Final. Os jogos são numerados J1, J2… e as próximas fases mostram "Vencedor J1".
- Exportação:
  - **Copiar imagem** / **Baixar PNG**: imagem em 2× feita em canvas, com logo, título, data, "Chave de cima/baixo" e a etiqueta do grupo de cada time.
  - **Copiar texto**: formato pronto para WhatsApp/Discord.
  - **Copiar JSON** / **Baixar JSON**: veja o formato mais abaixo.

O andamento fica salvo no navegador (`localStorage`). Dá para fechar a página e continuar depois.

---

## Regra dos grupos (chave de cima / chave de baixo)

- As vagas da primeira fase são preenchidas em ordem: J1 lado A, J1 lado B, J2 lado A…
- A **primeira metade dos confrontos é a Chave de cima** e a segunda metade é a **Chave de baixo**.
- **Regra:** dois times do mesmo grupo nunca ficam na mesma metade. Por isso, eles não se enfrentam na primeira fase e só podem se cruzar **na final**.
- **Opcional** ("1º só enfrenta 2º"): na primeira fase, o 1º colocado de um grupo sempre pega um 2º colocado de outro grupo.
- Times sem grupo definido podem cair em qualquer lado.

### Como o sorteio garante a regra sem travar
Antes de cada time girar, o código calcula **quem pode cair naquela vaga** (`candidatesAt` em `src/lib/rules.js`):

1. `okAt` confere se o time quebra a regra naquela vaga (mesmo grupo na mesma metade, ou 1º contra 1º).
2. `feasible` confere, com *backtracking* e memorização, se **ainda existe um jeito de completar a chave** depois dessa escolha. Assim o sorteio nunca chega ao fim sem opção.
3. A roleta só mostra e só para em times permitidos. O sorteio usa `crypto.getRandomValues`, não `Math.random`.

Se a combinação for impossível (por exemplo, 3 times do mesmo grupo), a página avisa e não deixa começar.

`npm test` roda 2.000 sorteios em cada cenário (8, 6 e 4 grupos, com e sem "1º × 2º"):
- nenhum travou;
- nenhum quebrou a regra;
- cada time cai na chave de cima em ~50% das vezes, então o sorteio continua justo.

---

## Nomenclatura

| Termo na tela | Significado |
|---|---|
| **Chave de cima** / **Chave de baixo** | As duas metades da chave. Só se encontram na final |
| **1º A**, **2º C** | Posição no grupo + letra do grupo |
| **J1, J2…** | Número do jogo (só jogos reais; folga não recebe número) |
| **Vencedor J3** | A vaga da próxima fase que sai do jogo J3 |
| **Folga** | Time sem adversário na primeira fase; passa direto |
| **Já passou** / **Provável** | Etiqueta da tela de seleção (classificado garantido / ainda vai jogar) |
| **Pote** | Times que ainda não foram sorteados |
| Fases | `Final` (1 jogo), `Semifinal` (2), `Quartas de final` (até 4), `Oitavas de final` (até 8), `16 avos de final` (até 16) |

---

## Design

| Token | Valor | Uso |
|---|---|---|
| `--o` | `#f39a1e` | Laranja Rushfy: destaques, barra do topo, botão principal, final |
| `--o-soft` | `#fff6ea` | Fundo do card selecionado e das etiquetas |
| `--ink` | `#111114` | Texto e botões escuros |
| `--mut` | `#8a8a95` | Texto secundário |
| `--ln` | `#e7e7ec` | Bordas |
| `--f-num` | **Anton** | Títulos, nomes grandes, "X" |
| `--f-ui` | **Poppins** 500/600/700/800 | Interface |

- Fundo sempre branco, com uma barra laranja de 6 px fixa no topo.
- Cantos arredondados: 12–20 px nos cards e pílulas nas etiquetas.
- Animações (em `src/draw.css`):
  - `dw-shuf`: os cards se espalham antes do sorteio;
  - `dw-tick`: cada troca da roleta;
  - `dw-land` / `dw-reveal` / `dw-pop`: o time que saiu;
  - `dw-in` / `dw-line`: as caixas e linhas da chave entram em cascata.
- Todas as classes começam com `dw-`, para não conflitar com o CSS do site.

---

## Estrutura

```
src/
  config.js        ← tudo que muda de um site para outro (título, lista de times, logo, cores, proxy)
  Draw.jsx         ← a página (3 telas, animação da roleta, atalhos, salvar andamento)
  draw.css         ← todo o visual (classes .dw-*)
  base.css         ← fontes e reset mínimo
  main.jsx         ← monta a página
  lib/
    rules.js       ← regras do sorteio: okAt, feasible, candidatesAt, chave de cima/baixo
    bracket.js     ← monta a chave a partir dos confrontos e calcula a posição das caixas
    export.js      ← JSON, texto e imagem PNG (canvas)
public/
  teams.json       ← lista de times [{ name, logo }]
  brand/           ← logos da Rushfy (SVG)
scripts/
  simular-sorteios.js ← teste das regras (npm test)
```

`src/lib/rules.js` não depende de React. Dá para usar a mesma regra no backend, por exemplo para validar um sorteio.

---

## Colocando no site da empresa

1. **Lista de times:** em `src/config.js`, aponte `teamsUrl` para a API ou para um JSON do site. O formato aceito é `[{ "name": "...", "logo": "https://..." }]`, `{ "teams": [...] }` ou `{ "Nome": "urlDaLogo" }`.
2. **Salvar no servidor (opcional):** defina `saveUrl`. A página faz:
   - `GET saveUrl` ao abrir, e a resposta deve ser o estado salvo (ou `null`);
   - `POST saveUrl` com o estado em JSON a cada mudança.

   Sem `saveUrl`, fica só no `localStorage`.
3. **Logos na imagem PNG:** o canvas só aceita imagens do mesmo domínio ou com CORS liberado. As logos de `api.rushfy.gg` hoje **não têm CORS**, então na imagem elas viram as iniciais do time (na página aparecem normalmente). Para resolver, faça uma destas duas coisas:
   - libere CORS (`Access-Control-Allow-Origin`) nas imagens;
   - crie uma rota no mesmo domínio que repasse a imagem e configure `logoProxy: (u) => '/api/logo?u=' + encodeURIComponent(u)`.
4. **Dentro de um app React que já existe:** copie `src/Draw.jsx`, `src/draw.css`, `src/lib/` e `src/config.js` e renderize `<Draw />` na rota desejada. As fontes Anton e Poppins precisam estar carregadas.

---

## Formato do JSON exportado

```json
{
  "titulo": "Playoffs",
  "sorteadoEm": "26/11/2026",
  "regra": "times do mesmo grupo ficam em metades diferentes da chave (só se cruzam na final)",
  "times": [{ "nome": "Time A", "grupo": "A", "posicao": 1, "logo": "https://..." }],
  "fases": [
    {
      "fase": "Quartas de final",
      "jogos": [
        { "jogo": "J1", "chave": "cima", "a": { "time": "Time A", "grupo": "A", "posicao": 1, "logo": "..." }, "b": { "time": "Time F", "grupo": "C", "posicao": 2, "logo": "..." } }
      ]
    },
    {
      "fase": "Semifinal",
      "jogos": [{ "jogo": "J5", "a": { "vencedorDe": "J1" }, "b": { "vencedorDe": "J2" } }]
    }
  ]
}
```

## Estado salvo (`localStorage` / `saveUrl`)

```js
{
  v: 1,
  title: '',            // título editável no topo
  phase: 'setup',       // 'setup' | 'draw' | 'done'
  selected: [],         // nomes dos times marcados
  prov: [],             // nomes marcados como "Provável"
  extra: [],            // times adicionados à mão [{ name, logo }]
  groups: {},           // { nomeDoTime: 'A' }
  pos: {},              // { nomeDoTime: 1 | 2 }
  groupCount: 8,
  oneVsTwo: false,      // regra "1º só enfrenta 2º"
  minS: 15, maxS: 25,   // tempo de cada confronto (s)
  autoNext: true,       // próximo confronto começa sozinho
  teams: [],            // times que entraram no sorteio (com grupo/posição)
  matches: [],          // confrontos confirmados [{ a, b }] — b = null é folga
  date: null,           // data do sorteio (ISO)
}
```
