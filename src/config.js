// Tudo que muda de um site para outro fica aqui.
export const CONFIG = {
  // título padrão (dá para editar na própria página)
  defaultTitle: 'Playoffs',
  // lista de times: JSON com [{ "name": "...", "logo": "https://..." }]
  teamsUrl: '/teams.json',
  // logo da marca (topo da página e da imagem PNG)
  wordmark: '/brand/rushfy-wordmark.svg',
  // texto no rodapé da imagem PNG
  footer: 'rushfy.gg',
  // onde o andamento fica salvo no navegador
  storageKey: 'rushfy-draw',
  // opcional: endpoint que guarda o andamento no servidor (GET devolve o estado, POST recebe o estado em JSON)
  saveUrl: null,
  // opcional: as logos de outro domínio precisam de CORS para entrar na imagem PNG.
  // Se não tiverem, passe por um proxy no mesmo domínio, ex.: (u) => '/api/logo?u=' + encodeURIComponent(u)
  logoProxy: null,
  colors: { orange: '#f39a1e', ink: '#111114', muted: '#8a8a95', line: '#e4e4ea' },
};
