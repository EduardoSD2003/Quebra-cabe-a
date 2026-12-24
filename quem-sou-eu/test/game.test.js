import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { PACKS } from '../js/packs.js';

function table(n, settings = {}) {
  const clock = { t: 1000 };
  const g = new Game({ now: () => clock.t });
  const ids = Array.from({ length: n }, (_, i) => g.join({ token: 't' + i, name: 'J' + i }, 'peer' + i).player.id);
  g.act(ids[0], { a: 'settings', settings });
  const wait = (ms) => { for (let e = clock.t + ms; clock.t < e;) { clock.t += 200; g.tick(); } };
  const guess = (ok) => {
    const p = g.player(g.s.turn);
    g.act(p.id, { a: 'guess', card: ok ? p.card : g.s.board.findIndex((_, i) => i !== p.card) });
    return p;
  };
  return { g, ids, wait, guess, clock };
}

test('baralhos têm 24+ cartas, sem repetição e com emoji', () => {
  for (const p of PACKS) {
    assert.ok(p.cards.length >= 24, p.id);
    assert.equal(new Set(p.cards.map((c) => c.n)).size, p.cards.length, p.id);
    for (const c of p.cards) assert.ok(c.n && /\p{Extended_Pictographic}/u.test(c.e), `${p.id}: ${c.e} ${c.n}`);
  }
});

test('ninguém recebe a própria carta antes da hora; quem erra passa a ver a sua', () => {
  const { g, ids, wait, guess } = table(8);
  g.act(ids[0], { a: 'start' });
  assert.equal(new Set(g.s.players.map((p) => p.card)).size, 8);
  const check = () => {
    for (const id of ids) {
      const v = g.viewFor(id);
      for (const p of v.players) assert.equal(p.card === null, p.id === id);
      assert.ok(!JSON.stringify(v).includes('token'));
    }
  };
  check();
  guess(false);
  check();
  assert.deepEqual(Object.keys(g.viewFor(ids[1]).guess), ['id']);
  wait(3000);
  assert.equal(g.s.phase, 'result');
  for (const id of ids) assert.equal(g.viewFor(id).players.find((p) => p.id === id).card !== null, id === ids[0]);
});

test('partida completa: pontos, fim de rodada e fim de jogo', () => {
  const { g, ids, wait, guess } = table(3, { rounds: 2 });
  assert.ok(g.act(ids[0], { a: 'start' }));
  const a = guess(true); wait(8000);
  assert.equal(a.score, 10);
  assert.equal(g.s.turn, ids[1]);
  guess(false); wait(8000);
  assert.equal(g.player(ids[1]).score, 0);
  assert.equal(g.player(ids[2]).score, 0); // alguém já acertou: sobrar não vale ponto
  assert.equal(g.s.phase, 'roundEnd');
  assert.ok(g.viewFor(ids[1]).players.every((p) => p.card !== null));
  assert.ok(g.act(ids[0], { a: 'next' }));
  assert.equal(g.s.turn, ids[1]);
  guess(true); wait(8000); guess(true); wait(8000);
  assert.equal(g.s.phase, 'gameEnd');
  assert.ok(g.act(ids[0], { a: 'start' }));
  assert.ok(g.s.players.every((p) => p.score === 0) && g.s.round === 1);
});

test('perguntas, votos e relógio', () => {
  const { g, ids, wait } = table(3, { turnSec: 30 });
  g.act(ids[0], { a: 'start' });
  assert.equal(g.act(ids[1], { a: 'ask', q: 'Sou bicho?' }), false);
  assert.ok(g.act(ids[0], { a: 'ask', q: 'Sou bicho?' }));
  assert.equal(g.act(ids[0], { a: 'ask', q: 'De novo?' }), false);
  assert.equal(g.act(ids[0], { a: 'answer', v: 'yes' }), false);
  g.act(ids[1], { a: 'answer', v: 'yes' }); g.act(ids[1], { a: 'answer', v: 'no' }); g.act(ids[2], { a: 'answer', v: 'no' });
  assert.deepEqual(g.viewFor(ids[0]).notes, [{ q: 'Sou bicho?', yes: 0, no: 2, maybe: 0 }]);
  wait(30400);
  assert.equal(g.s.turn, ids[1]);
  assert.deepEqual(g.s.answers, {});
});

test('quem cai volta para o mesmo lugar; quem some não trava a mesa', () => {
  const { g, ids, wait } = table(3, { turnSec: 0 });
  g.act(ids[0], { a: 'start' });
  const card = g.player(ids[0]).card;
  g.leave(ids[0]);
  const back = g.join({ token: 't0', name: 'J0' }, 'novo').player;
  assert.equal(back.id, ids[0]); assert.equal(back.card, card);
  g.leave(ids[0]); wait(11000);
  assert.equal(g.s.turn, ids[1]);
  g.leave(ids[1]); wait(60000);
  assert.equal(g.s.phase, 'roundEnd');
});

test('quem entra no meio assiste e joga na próxima rodada', () => {
  const { g, ids, wait, guess } = table(2);
  g.act(ids[0], { a: 'start' });
  const late = g.join({ token: 'x', name: 'Tarde' }, 'z').player;
  assert.equal(late.card, null);
  guess(true); wait(8000);
  assert.equal(g.s.phase, 'roundEnd');
  g.act(ids[0], { a: 'next' });
  assert.notEqual(late.card, null);
});

test('expulsar quem está na vez, em qualquer fase, não trava o jogo', () => {
  for (const drum of [false, true]) {
    const { g, ids, wait, guess } = table(3);
    g.act(ids[0], { a: 'start' });
    g.act(ids[0], { a: 'pass' });
    if (drum) guess(false);
    assert.equal(g.act(ids[2], { a: 'kick', id: ids[1] }), false);
    assert.ok(g.act(ids[0], { a: 'kick', id: ids[1] }));
    wait(1000);
    assert.equal(g.s.phase, 'turn'); assert.equal(g.s.turn, ids[2]);
    g.act(ids[0], { a: 'kick', id: ids[2] }); wait(1000);
    assert.equal(g.s.phase, 'roundEnd');
  }
});

test('baralho próprio: limpa, tira repetidas e exige o mínimo', () => {
  const { g, ids } = table(2, { packs: ['custom'], custom: ['Tia Lu', ' tia lu ', ''] });
  assert.equal(g.s.settings.custom.length, 1);
  assert.equal(g.act(ids[0], { a: 'start' }), false);
  g.act(ids[0], { a: 'settings', settings: { custom: Array.from({ length: 12 }, (_, i) => 'C' + i) } });
  assert.ok(g.act(ids[0], { a: 'start' }));
  assert.equal(g.s.board.length, 12);
});

test('duas pessoas: quem erra perde na hora e a outra vence', () => {
  const { g, ids, wait, guess } = table(2, { rounds: 2 });
  g.act(ids[0], { a: 'start' });
  guess(false); wait(8000);
  assert.equal(g.s.phase, 'roundEnd');
  assert.equal(g.player(ids[0]).score, 0);
  assert.equal(g.player(ids[1]).score, 5);
  assert.ok(g.player(ids[1]).last);
  for (const a of ['ask', 'pass', 'guess', 'answer']) for (const id of ids) assert.equal(g.act(id, { a, q: 'x?', card: 0, v: 'yes' }), false);
  wait(5000);
  assert.equal(g.player(ids[1]).score, 5); // o ponto entra uma vez só
  g.act(ids[0], { a: 'next' });
  assert.ok(g.s.players.every((p) => !p.out && !p.last));
  assert.equal(g.s.turn, ids[1]);
  guess(false); wait(8000);
  assert.equal(g.s.phase, 'gameEnd');
  assert.deepEqual(g.s.players.map((p) => p.score), [5, 5]);
  assert.equal(g.act(ids[0], { a: 'next' }), false); // acabou: só começando outra
  assert.ok(g.act(ids[0], { a: 'start' }));
  assert.deepEqual(g.s.players.map((p) => p.score), [0, 0]);
});

test('duas pessoas: quem acerta vence na hora', () => {
  const { g, ids, wait, guess } = table(2, { rounds: 1 });
  g.act(ids[0], { a: 'start' });
  guess(true); wait(8000);
  assert.equal(g.s.phase, 'gameEnd');
  assert.deepEqual(g.s.players.map((p) => p.score), [10, 0]);
});

test('três ou mais: quem errou não joga mais, mas ainda responde', () => {
  const { g, ids, wait, guess } = table(4);
  g.act(ids[0], { a: 'start' });
  guess(false); wait(8000);
  assert.equal(g.s.phase, 'turn');
  const turns = [];
  for (let i = 0; i < 6; i++) { turns.push(g.s.turn); g.act(g.s.turn, { a: 'pass' }); }
  assert.ok(!turns.includes(ids[0]));
  assert.ok(g.act(ids[0], { a: 'answer', v: 'yes' }));
  guess(false); wait(8000); guess(false); wait(8000);
  assert.equal(g.s.phase, 'roundEnd');
  assert.equal(g.s.players.filter((p) => p.last && p.score === 5).length, 1);
});

test('se o adversário sai ou é expulso, quem ficou vence', () => {
  for (const kick of [true, false]) {
    const { g, ids, wait } = table(2, { turnSec: 0, rounds: 1 });
    g.act(ids[0], { a: 'start' });
    if (kick) g.act(ids[0], { a: 'kick', id: ids[1] }); else g.leave(ids[1]);
    wait(60000);
    assert.equal(g.s.phase, 'gameEnd');
    assert.equal(g.player(ids[0]).score, 5);
  }
});

test('as rodadas passam sozinhas até a partida acabar', () => {
  const { g, ids, wait, guess } = table(2, { rounds: 3 });
  g.act(ids[0], { a: 'start' });
  for (const round of [1, 2, 3]) {
    assert.equal(g.s.phase, 'turn');
    assert.equal(g.s.round, round);
    guess(round === 2); wait(8000);
    if (round < 3) { assert.equal(g.s.phase, 'roundEnd'); wait(13000); }
  }
  assert.equal(g.s.phase, 'gameEnd');
  wait(60000);
  assert.equal(g.s.phase, 'gameEnd'); // outra partida só quando o anfitrião quiser
});

test('no placar, a próxima rodada espera quem caiu e mantém os pontos', () => {
  const { g, ids, wait, guess } = table(2, { rounds: 2 });
  g.act(ids[0], { a: 'start' });
  guess(false); wait(8000);
  const { token, name, look, score } = g.player(ids[1]);
  assert.equal(score, 5);
  g.leave(ids[1]); wait(20000);
  assert.equal(g.s.phase, 'roundEnd');
  g.join({ token, name, look }, 'x'); wait(1000);
  assert.equal(g.s.round, 2);
  assert.equal(g.player(ids[1]).score, 5);
});

test('a carta de cada um está sempre no próprio tabuleiro, então dá para acertar', () => {
  for (let i = 0; i < 40; i++) {
    const { g, ids } = table(2 + (i % 7), { rounds: 1, packs: i % 2 ? ['animais'] : ['animais', 'custom'], custom: ['Zé', 'Lia'] });
    g.act(ids[0], { a: 'start' });
    for (const p of g.s.players) assert.ok(g.viewFor(p.id).board[p.card]?.n);
    assert.equal(new Set(g.s.players.map((p) => p.card)).size, g.s.players.length);
  }
});
