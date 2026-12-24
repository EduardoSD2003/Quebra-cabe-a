// Teste manual, numa aba do jogo aberta na tela inicial:
//   await (await import('/quem-sou-eu/test/two-tables.js')).twoTables()
// Joga em duas mesas seguidas sem recarregar e confere se a tela mostra o tabuleiro certo.
const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export async function twoTables() {
  const out = [];
  window.confirm = () => true;
  for (const mesa of [1, 2]) {
    $('name').value = 'Teste'; $('createBtn').click();
    for (let i = 0; i < 60 && document.body.dataset.screen !== 'lobby'; i++) await wait(250);
    $('botBtn').click(); await wait(300);
    $('startBtn').click(); await wait(1500);
    const s = JSON.parse(sessionStorage.getItem('host:' + location.hash.slice(1)));
    const seen = [...$('board').children].map((b) => b.textContent), real = s.board.map((c) => c.n);
    out.push({ mesa, telaIgualAoJogo: seen.join() === real.join(), minhaCartaNaTela: seen.includes(real[s.players[0].card]) });
    $('leaveBtn').click(); await wait(800);
  }
  return out;
}
