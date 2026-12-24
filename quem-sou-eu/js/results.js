// Placar do fim da rodada e da partida.
import { $, avatar, el, icon, list, plural, send, app } from './dom.js';
import { cardText } from './play.js';

let nextEnd = null;
export const stopResults = () => { nextEnd = null; };
function tick() {
  if (nextEnd !== null) $('resHint').textContent = `A próxima rodada começa em ${Math.max(0, Math.ceil((nextEnd - performance.now()) / 1000))}`;
}

export function renderResults(v, host) {
  const end = v.phase === 'gameEnd', best = Math.max(...v.players.map((p) => p.score)), top = Math.max(...v.players.map((p) => p.gained));
  nextEnd = !end && !v.blocked ? performance.now() + v.left : null;
  const winners = v.players.filter((p) => p.score === best).map((p) => p.name), round = v.players.filter((p) => top > 0 && p.gained === top).map((p) => p.name);
  $('resTitle').textContent = end
    ? best > 0 ? `${list(winners)} ${winners.length > 1 ? 'empataram e venceram' : 'venceu'} a partida!` : 'Ninguém pontuou!'
    : round.length ? `${list(round)} ${round.length > 1 ? 'venceram' : 'venceu'} a rodada!` : 'Ninguém venceu a rodada';
  $('results').classList.toggle('end', end);
  const key = JSON.stringify([v.phase, v.round, v.players.map((p) => [p.id, p.score, p.card, p.connected])]);
  if ($('scores').dataset.key !== key) {
    $('scores').dataset.key = key;
    $('scores').replaceChildren(...[...v.players].sort((a, b) => b.score - a.score).map((p, i) => {
      const how = p.solved ? `Acertou: +${p.gained}` : p.last ? `Sobrou por último: +${p.gained}` : p.out ? 'Errou e saiu' : p.inRound ? 'Não descobriu' : 'Entra na próxima';
      const li = el('li', { className: p.score === best && best > 0 ? 'best' : '' }, avatar(p.look), el('div', {}, el('b', { textContent: p.name }), el('small', { textContent: p.card !== null ? `Era ${cardText(p.card)}. ${how}` : how })), el('strong', { textContent: p.score, title: plural(p.score, 'ponto', 'pontos') }));
      li.style.setProperty('--i', i);
      if (end && p.score === best && best > 0) li.firstChild.append(el('i', { className: 'crown' }, icon('crown')));
      return li;
    }));
  }
  $('nextBtn').hidden = $('toLobbyBtn').hidden = !host;
  $('nextBtn').textContent = end ? 'Jogar de novo' : 'Começar já';
  $('nextBtn').disabled = !!v.blocked;
  $('resHint').textContent = v.blocked || (end && !host ? 'Esperando o anfitrião começar outra partida.' : '');
  tick();
}

export function setupResults() {
  $('nextBtn').onclick = () => send({ a: app.view.phase === 'gameEnd' ? 'start' : 'next' });
  $('toLobbyBtn').onclick = () => send({ a: 'lobby' });
  setInterval(tick, 200);
}
