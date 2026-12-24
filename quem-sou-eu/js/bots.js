// Jogadores automáticos. Rodam no navegador do anfitrião, mas só usam o que
// uma pessoa na mesma cadeira veria (viewFor), então não sabem a própria carta.
import { answer, usefulQuestions } from './questions.js';

export class Bots {
  constructor(game) {
    this.game = game;
    this.plan = new Map(); // compromisso -> horário
  }

  // Marca um compromisso na primeira vez e devolve true quando chega a hora.
  due(key, min, max = min) {
    const g = this.game;
    if (!this.plan.has(key)) this.plan.set(key, g.now() + min + g.rng() * (max - min));
    return g.now() >= this.plan.get(key);
  }

  // Devolve true quando algum bot fez alguma coisa.
  tick() {
    const { s } = this.game;
    const turnKey = `${s.phase}:${s.round}:${s.turn}:${this.game.player(s.turn)?.turns}:${s.question}`;
    if (turnKey !== this.turnKey) { this.turnKey = turnKey; this.plan.clear(); this.stage = null; }
    const bots = s.players.filter((p) => p.bot);
    if (!bots.length) return false;
    let changed = false;
    if (s.phase === 'result') {
      for (const b of bots) if (b.id !== s.guess?.id && !this.plan.get('did' + b.id) && this.due('emote' + b.id, 500, 2500)) {
        this.plan.set('did' + b.id, 1);
        if (this.game.rng() < .5) this.game.act(b.id, { a: 'emote', e: s.guess.ok ? '👏' : '😂' });
      }
      return false;
    }
    if (s.phase !== 'turn') return false;
    if (s.question) changed = this.reply(bots) || changed;
    const me = this.game.player(s.turn);
    if (s.phase === 'turn' && me?.bot) changed = this.play(me) || changed;
    return changed;
  }

  reply(bots) {
    const { game } = this, { s } = game;
    const asker = game.player(s.turn);
    let changed = false;
    for (const b of bots) {
      if (b.id === s.turn || s.answers[b.id] || !this.due('answer' + b.id, 900, 2400)) continue;
      changed = game.act(b.id, { a: 'answer', v: answer(s.question, s.board[asker.card], s.board) }) || changed;
    }
    // Ninguém entendeu e não há outra pessoa para responder: devolve a pergunta.
    const others = s.players.filter((p) => p.id !== s.turn && p.connected);
    if (!asker.bot && others.every((p) => p.bot && s.answers[p.id] === 'dunno') && this.due('retry', 1500)) {
      game.retryQuestion();
      return true;
    }
    return changed;
  }

  play(me) {
    const { game } = this, { s } = game;
    const act = (m) => game.act(me.id, m);
    const view = game.viewFor(me.id);
    const seen = new Set(view.players.map((p) => p.card).filter((c) => c !== null));
    const options = () => s.board.map((_, i) => i).filter((i) => !me.down.includes(i));
    const pick = (list) => list[Math.floor(game.rng() * list.length)];

    if (!s.question) {
      if (!this.due('think', 1500, 3000)) return false;
      // Carta que está na testa de outra pessoa não pode ser a minha.
      const down = new Set([...me.down, ...seen]);
      if (down.size >= s.board.length) { down.clear(); for (const i of [...seen, ...me.wrong]) down.add(i); } // alguém respondeu errado: recomeça
      act({ a: 'down', down: [...down] });
      const left = options();
      if (left.length === 1) return act({ a: 'guess', card: left[0] });
      const best = usefulQuestions(left.map((i) => s.board[i]), me.notes.map((n) => n.q)).slice(0, 3);
      return best.length ? act({ a: 'ask', q: pick(best) }) : act({ a: 'guess', card: pick(left) });
    }

    // Espera as pessoas responderem, mas não para sempre.
    const waiting = s.players.some((p) => p.id !== me.id && p.connected && !s.answers[p.id]);
    if (this.stage !== 'done') {
      if (!this.due('hear', 3500) || (waiting && !this.due('patience', 13000))) return false;
      this.stage = 'done';
      const votes = Object.values(s.answers), yes = votes.filter((v) => v === 'yes').length, no = votes.filter((v) => v === 'no').length;
      if (yes === no) return false; // sem certeza, não derruba nada
      const wrong = yes > no ? 'no' : 'yes';
      const out = options().filter((i) => answer(s.question, s.board[i], s.board) === wrong);
      return out.length < options().length && act({ a: 'down', down: [...me.down, ...out] });
    }
    if (!this.due('finish', 1200, 2200)) return false;
    const left = options();
    const sure = left.length === 1 || (left.length === 2 && game.rng() < .35);
    return act(sure ? { a: 'guess', card: pick(left) } : { a: 'pass' });
  }
}
