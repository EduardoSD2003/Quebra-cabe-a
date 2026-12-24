// Teste manual. No console de uma aba do jogo:
//   const b = await (await import('/quem-sou-eu/test/net-players.js')).netPlayers('CODIGO', 3)
import { joinRoom } from '../js/net.js';
import { LOOKS, COLORS } from '../js/packs.js';

export const netPlayers = (code, n) => Promise.all(Array.from({ length: n }, async (_, i) => {
  const b = { view: null, fx: [], ended: null };
  b.s = await joinRoom(code, {
    token: 'bot' + i + Math.random(), name: ['Bia', 'Caio', 'Duda', 'Edu', 'Fê', 'Gabi', 'Hugo'][i],
    look: { type: LOOKS[(i * 3 + 1) % 8].id, color: COLORS[(i * 3 + 4) % 8] },
  }, { onView: (v) => { b.view = v; }, onFx: (f) => b.fx.push(f), onStatus() {}, onEnd: (m) => { b.ended = m; } });
  return b;
}));
