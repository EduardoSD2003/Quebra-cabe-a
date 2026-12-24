import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { Bots } from '../js/bots.js';
import { PACKS } from '../js/packs.js';
import { BANK, answer, usefulQuestions, norm } from '../js/questions.js';

const card = (n) => PACKS.flatMap((p) => p.cards).find((c) => c.n === n);
function table(nBots, settings = {}) {
  const clock = { t: 1000 };
  const g = new Game({ now: () => clock.t }), bots = new Bots(g);
  const me = g.join({ token: 'eu', name: 'Eu' }, 'x').player;
  for (let i = 0; i < nBots; i++) assert.ok(g.act(me.id, { a: 'addBot' }));
  g.act(me.id, { a: 'settings', settings });
  const step = () => { clock.t += 200; g.tick(); bots.tick(); };
  return { g, me, step, clock };
}

test('banco: toda carta citada existe, toda pergunta divide o baralho', () => {
  for (const p of PACKS) {
    const names = new Set(p.cards.map((c) => c.n));
    assert.ok(BANK[p.id].length >= 7, p.id);
    for (const x of BANK[p.id]) {
      for (const n of [...x.names, ...x.soso]) assert.ok(names.has(n), `${p.id} / ${x.q}: ${n}`);
      for (const n of x.soso) assert.ok(!x.names.has(n), `${p.id} / ${x.q}: ${n} nas duas listas`);
      const v = p.cards.map(x.value);
      assert.ok(v.includes('yes') && v.includes('no'), x.q);
      assert.ok(x.re.test(norm(x.q)), `regex não reconhece a própria pergunta: ${x.q}`);
    }
  }
});

test('entende perguntas escritas de outros jeitos', () => {
  const board = PACKS[0].cards;
  for (const [q, n, v] of [
    ['eu voo?', 'Coruja', 'yes'], ['tenho asas', 'Gato', 'no'], ['Vivo no mar?', 'Baleia', 'yes'], ['sou um animal?', 'Gato', 'yes'],
    ['Sou um gato?', 'Gato', 'yes'], ['sou o leão?', 'Gato', 'no'], ['começa com a letra G?', 'Gato', 'yes'], ['termina com o', 'Gato', 'yes'],
    ['sou um animal?', 'Sofá', 'no'], ['sou brasileiro?', 'Pelé', 'yes'], ['gosto de jazz?', 'Gato', 'dunno'], ['eu não voo?', 'Gato', 'dunno'],
  ]) assert.equal(answer(q, card(n), board), v, `${q} / ${n}`);
});

test('bots terminam partidas em todos os baralhos, misturados e próprios', () => {
  const sets = [...PACKS.map((p) => [p.id]), PACKS.map((p) => p.id), ['custom']];
  let right = 0, wrong = 0;
  for (const packs of sets) for (let k = 0; k < 4; k++) {
    const { g, me, step, clock } = table(3, { packs, rounds: 1, custom: Array.from({ length: 20 }, (_, i) => String.fromCharCode(65 + i) + 'lguém ' + 'x'.repeat(i % 5)) });
    assert.ok(g.act(me.id, { a: 'start' }));
    let last = null;
    while (g.s.phase !== 'gameEnd' && clock.t < 60 * 60000) {
      step();
      if (g.s.turn === me.id && g.s.phase === 'turn') g.act(me.id, { a: 'pass' });
      if (g.s.phase === 'result' && last !== 'result') g.s.guess.ok ? right++ : wrong++;
      last = g.s.phase;
    }
    assert.equal(g.s.phase, 'gameEnd', packs.join());
  }
  console.log(`palpites dos bots: ${right} certos, ${wrong} errados`);
  assert.ok(right > wrong);
});

test('bot não usa a própria carta para decidir', () => {
  const { g, me, step } = table(1, { turnSec: 0 });
  g.act(me.id, { a: 'start' });
  g.act(me.id, { a: 'pass' });
  const bot = g.player(g.s.turn);
  const real = g.viewFor.bind(g);
  g.viewFor = (id) => { const v = real(id); assert.equal(v.players.find((p) => p.id === bot.id).card, null); return v; };
  for (let i = 0; i < 30 && !g.s.question; i++) step();
  assert.ok(g.s.question);
  // Só há a pessoa para responder: se ela mente, o bot acredita.
  const truth = answer(g.s.question, g.s.board[bot.card]);
  if (truth === 'maybe') return;
  g.act(me.id, { a: 'answer', v: truth === 'yes' ? 'no' : 'yes' });
  for (let i = 0; i < 25; i++) step();
  assert.ok(bot.down.includes(bot.card));
});

test('mesmo com respostas mentirosas o bot não trava', () => {
  const { g, me, step, clock } = table(1, { rounds: 1, turnSec: 0 });
  g.act(me.id, { a: 'start' });
  while (g.s.phase !== 'gameEnd' && clock.t < 120 * 60000) {
    step();
    if (g.s.phase !== 'turn') continue;
    if (g.s.turn === me.id) g.act(me.id, { a: 'pass' });
    else if (g.s.question && !g.s.answers[me.id]) g.act(me.id, { a: 'answer', v: Math.random() < .5 ? 'yes' : 'no' });
  }
  assert.equal(g.s.phase, 'gameEnd');
});

test('pergunta que ninguém entendeu é devolvida', () => {
  const { g, me, step } = table(2);
  const fx = []; g.onFx = (f) => fx.push(f.k);
  g.act(me.id, { a: 'start' });
  g.act(me.id, { a: 'ask', q: 'gosto de jazz?' });
  for (let i = 0; i < 40; i++) step();
  assert.deepEqual(fx, ['retry']);
  assert.equal(g.s.question, null);
  assert.equal(me.notes.length, 0);
  assert.ok(g.act(me.id, { a: 'ask', q: usefulQuestions(g.s.board)[0] }));
  for (let i = 0; i < 15; i++) step();
  assert.equal(Object.keys(g.s.answers).length, 2);
});

test('bots cabem até 8 e só o anfitrião adiciona', () => {
  const { g, me } = table(7);
  assert.equal(g.act(me.id, { a: 'addBot' }), false);
  assert.equal(new Set(g.s.players.map((p) => p.name)).size, 8);
  assert.equal(new Set(g.s.players.map((p) => p.look.type)).size >= 7, true);
  g.act(me.id, { a: 'kick', id: g.s.players[1].id });
  assert.equal(g.act(g.s.players[1].id, { a: 'addBot' }), false);
});

test('cartas criadas: entram no baralho certo e os bots só respondem o que foi ensinado', () => {
  const { g, me } = table(1, { packs: ['animais'] });
  g.extra = [{ e: '', n: 'Rex', p: 'animais', i: 'c1', y: [0] }, { e: '', n: 'Bolo da vó', p: 'comidas', i: 'c2' }, { e: '', n: 'gato', p: 'animais', i: 'c3' }];
  const pool = g.pool();
  assert.ok(pool.some((c) => c.i === 'c1') && !pool.some((c) => c.i === 'c2'));
  assert.equal(pool.filter((c) => c.n.toLowerCase() === 'gato').length, 1);
  assert.equal(answer('Eu sei voar?', g.extra[0]), 'yes');
  assert.equal(answer('Eu vivo na água?', g.extra[0]), 'no');
  assert.equal(answer('Eu sei voar?', g.extra[2]), 'dunno');
  assert.equal(answer('Meu nome começa com vogal?', g.extra[2]), 'no');
  assert.ok(g.act(me.id, { a: 'start' }));
});
