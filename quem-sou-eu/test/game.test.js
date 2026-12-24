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

test('ninguém recebe a própria carta, nem no suspense nem ao errar', () => {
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
  check();
});

test('partida completa: pontos, fim de rodada e fim de jogo', () => {
  const { g, ids, wait, guess } = table(3, { rounds: 2 });
  assert.ok(g.act(ids[0], { a: 'start' }));
  const a = guess(true); wait(8000);
  assert.equal(a.score, 10);
  assert.equal(g.s.turn, ids[1]);
  guess(false); wait(8000);
  assert.equal(g.player(ids[1]).score, 0);
  assert.equal(g.s.turn, ids[2]);
  guess(true); wait(8000);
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
