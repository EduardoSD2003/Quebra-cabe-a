// Regras do jogo. Não conhece rede nem tela: roda no navegador do anfitrião
// e também nos testes (node --test quem-sou-eu/test).
import { PACKS, LOOKS, COLORS } from './packs.js';

export const MAX_PLAYERS = 8;
export const BOARD_SIZE = 24;
export const MIN_CUSTOM = 12;
const DRUM_MS = 2800;
const BOT_NAMES = ['Tico', 'Pipoca', 'Fubá', 'Jujuba', 'Paçoca', 'Bisteca', 'Quindim'];
const RESULT_MS = 4600;
const NEXT_ROUND_MS = 12000; // tempo para ver o placar; depois a próxima rodada começa sozinha
const SKIP_GONE_MS = 10000;  // vez de quem caiu é pulada depois disso
const DROP_GONE_MS = 45000;  // e depois disso não seguramos mais a rodada
const LAST_POINTS = 5;       // para quem sobra quando todos os outros erram
const TURN_OPTIONS = [0, 30, 60, 90, 120];

const clean = (s, max) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

export class Game {
  constructor({ now = Date.now, rng = Math.random, saved = null } = {}) {
    this.now = now;
    this.rng = rng;
    this.onFx = () => {};
    this.extra = []; // cartas criadas pelo anfitrião: { e, n, p, i (id da imagem), y }
    this.s = saved || {
      phase: 'lobby', players: [], hostId: null,
      settings: { packs: ['animais'], custom: [], turnSec: 60, rounds: 3 },
      board: [], boardKey: 0, round: 0, turn: null, deadline: null,
      question: null, answers: {}, guess: null, nextId: 1,
    };
    // Depois de um F5 do anfitrião, todos precisam se reconectar.
    if (saved) for (const p of this.s.players) if (!p.bot) { p.connected = false; p.goneAt = this.now(); }
  }

  player(id) { return this.s.players.find((p) => p.id === id); }

  // ---------- entrada e saída ----------
  join({ token, name, look }, peer) {
    token = clean(token, 64);
    if (!token) return { error: 'Não deu para identificar você. Recarregue a página.' };
    let p = this.s.players.find((x) => x.token === token);
    if (!p) {
      if (this.s.players.length >= MAX_PLAYERS) return { error: 'A mesa está cheia (máximo de 8 pessoas).' };
      p = {
        id: 'p' + this.s.nextId++, token, score: 0, card: null, solved: false,
        turns: 0, down: [], notes: [], mic: false,
      };
      this.s.players.push(p);
      if (!this.s.hostId) this.s.hostId = p.id;
    }
    p.name = clean(name, 16) || 'Jogador';
    p.look = {
      type: LOOKS.some((l) => l.id === look?.type) ? look.type : LOOKS[0].id,
      color: COLORS.includes(look?.color) ? look.color : COLORS[0],
    };
    Object.assign(p, { connected: true, goneAt: null, peer, mic: false });
    return { player: p };
  }

  addBot() {
    const { players } = this.s;
    if (players.length >= MAX_PLAYERS) return false;
    const name = BOT_NAMES.map((n) => n + ' 🤖').find((n) => !players.some((p) => p.name === n));
    const free = (list, used) => this.shuffle(list.filter((x) => !used.includes(x)))[0] ?? list[0];
    const { player } = this.join({
      token: 'bot' + this.s.nextId + this.rng(), name,
      look: { type: free(LOOKS.map((l) => l.id), players.map((p) => p.look.type)), color: free(COLORS, players.map((p) => p.look.color)) },
    }, null);
    player.bot = true;
    return true;
  }

  // Os bots não entenderam: a pessoa pode perguntar de novo na mesma vez.
  retryQuestion() {
    this.player(this.s.turn)?.notes.pop();
    this.s.question = null; this.s.answers = {};
    this.onFx({ k: 'retry', to: this.s.turn });
  }

  leave(id) {
    const p = this.player(id);
    if (!p || !p.connected) return;
    p.connected = false; p.mic = false; p.goneAt = this.now();
  }

  remove(id) {
    const s = this.s;
    if (!this.player(id)) return;
    if (s.turn === id && s.phase !== 'lobby') {
      const next = this.findNext();
      s.players = s.players.filter((p) => p.id !== id);
      if (['turn', 'drum', 'result'].includes(s.phase)) this.startTurn(next === id ? null : next);
    } else {
      s.players = s.players.filter((p) => p.id !== id);
    }
    delete s.answers[id];
    this.checkRoundEnd();
  }

  // ---------- ações dos jogadores ----------
  // Devolve true quando algo mudou.
  act(id, m) {
    const s = this.s, p = this.player(id);
    if (!p || !m) return false;
    const isHost = id === s.hostId;
    const myTurn = s.phase === 'turn' && s.turn === id;
    switch (m.a) {
      case 'settings': return isHost && s.phase === 'lobby' && this.setSettings(m.settings || {});
      case 'addBot': return isHost && s.phase === 'lobby' && this.addBot();
      case 'start': return isHost && ['lobby', 'gameEnd'].includes(s.phase) && this.startGame();
      case 'next': return isHost && s.phase === 'roundEnd' && this.nextRound();
      case 'lobby': if (!isHost || s.phase === 'lobby') return false; this.toLobby(); return true;
      case 'skip': if (!isHost || s.phase !== 'turn') return false; this.startTurn(this.findNext()); return true;
      case 'kick': if (!isHost || m.id === id || !this.player(m.id)) return false; this.remove(m.id); return true;
      case 'mic': p.mic = !!m.on; return true;
      case 'ask': {
        const q = clean(m.q, 120);
        if (!myTurn || s.question || !q) return false;
        s.question = q; s.answers = {};
        p.notes.push({ q, yes: 0, no: 0, maybe: 0 });
        return true;
      }
      case 'answer': {
        if (s.phase !== 'turn' || s.turn === id || !['yes', 'no', 'maybe', ...(p.bot ? ['dunno'] : [])].includes(m.v)) return false;
        s.answers[id] = m.v;
        const asker = this.player(s.turn);
        if (s.question && asker) {
          const note = asker.notes[asker.notes.length - 1];
          note.yes = note.no = note.maybe = 0;
          for (const v of Object.values(s.answers)) if (v !== 'dunno') note[v]++;
        }
        return true;
      }
      case 'down': {
        if (!Array.isArray(m.down) || !s.board.length) return false;
        p.down = [...new Set(m.down)].filter((i) => Number.isInteger(i) && i >= 0 && i < s.board.length);
        return true;
      }
      case 'pass': if (!myTurn) return false; this.startTurn(this.findNext()); return true;
      case 'guess': {
        if (!myTurn || !Number.isInteger(m.card) || !s.board[m.card]) return false;
        s.guess = { id, card: m.card, ok: m.card === p.card };
        s.phase = 'drum'; s.deadline = this.now() + DRUM_MS;
        return true;
      }
      case 'throw': case 'emote': {
        const t = this.now();
        if (p.fxAt && t - p.fxAt < 500) return false;
        if (m.a === 'throw') {
          if (m.to === id || !this.player(m.to)) return false;
          this.onFx({ k: 'throw', from: id, to: m.to });
        } else {
          if (!['😂', '🤔', '👏', '😱', '❤️'].includes(m.e)) return false;
          this.onFx({ k: 'emote', from: id, e: m.e });
        }
        p.fxAt = t;
        return false; // só efeito visual, o estado não muda
      }
    }
    return false;
  }

  setSettings(n) {
    const c = this.s.settings;
    if (Array.isArray(n.packs)) c.packs = [...PACKS.map((p) => p.id), 'custom'].filter((id) => n.packs.includes(id));
    if (Array.isArray(n.custom)) {
      const seen = new Set();
      c.custom = n.custom.map((w) => clean(w, 28)).filter((w) => {
        const k = w.toLowerCase();
        return w && !seen.has(k) && seen.add(k);
      }).slice(0, 200);
    }
    if (TURN_OPTIONS.includes(n.turnSec)) c.turnSec = n.turnSec;
    if (Number.isInteger(n.rounds)) c.rounds = Math.min(10, Math.max(1, n.rounds));
    return true;
  }

  // Cartas disponíveis com os baralhos escolhidos, sem nomes repetidos.
  pool() {
    const { packs, custom } = this.s.settings;
    const all = PACKS.filter((p) => packs.includes(p.id)).flatMap((p) => p.cards);
    if (packs.includes('custom')) all.push(...custom.map((n) => ({ e: '', n, p: 'custom' })));
    all.push(...this.extra.filter((c) => packs.includes(c.p)));
    return [...new Map(all.map((c) => [c.n.toLowerCase(), c])).values()];
  }

  whyCantStart() {
    if (this.s.players.filter((p) => p.connected).length < 2) return 'Falta gente: chame alguém ou adicione um bot.';
    if (this.pool().length < MIN_CUSTOM) return `Escolha um baralho ou escreva pelo menos ${MIN_CUSTOM} cartas suas.`;
    return null;
  }

  // ---------- andamento ----------
  shuffle(a) {
    a = [...a];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  startGame() {
    if (this.whyCantStart()) return false;
    this.s.players = this.s.players.filter((p) => p.connected);
    for (const p of this.s.players) p.score = 0;
    this.s.round = 0;
    return this.nextRound();
  }

  nextRound() {
    const s = this.s;
    if (this.whyCantStart()) return false;
    s.players = s.players.filter((p) => this.present(p)); // queda rápida não tira ninguém da partida
    s.round++;
    s.boardKey++;
    s.board = this.shuffle(this.pool()).slice(0, BOARD_SIZE);
    const deal = this.shuffle(s.board.map((_, i) => i));
    s.players.forEach((p, i) => Object.assign(p, { card: deal[i], solved: false, out: false, last: false, turns: 0, down: [], notes: [], gained: 0 }));
    s.guess = null;
    this.startTurn(s.players[(s.round - 1) % s.players.length].id);
    return true;
  }

  toLobby() {
    const s = this.s;
    Object.assign(s, { phase: 'lobby', board: [], round: 0, turn: null, deadline: null, question: null, answers: {}, guess: null });
    s.players = s.players.filter((p) => p.connected);
    for (const p of s.players) Object.assign(p, { card: null, solved: false, out: false, last: false, down: [], notes: [], score: 0 });
  }

  playing(p) { return p.card !== null && !p.solved && !p.out; }
  present(p) { return p.connected || this.now() - p.goneAt < DROP_GONE_MS; }

  findNext() {
    const { players, turn } = this.s;
    const from = players.findIndex((p) => p.id === turn);
    for (let i = 1; i <= players.length; i++) {
      const p = players[(from + i) % players.length];
      if (this.playing(p) && p.connected) return p.id;
    }
    return null;
  }

  startTurn(id) {
    const s = this.s;
    s.question = null; s.answers = {}; s.guess = null;
    s.phase = 'turn';
    if (this.checkRoundEnd()) return;
    const p = this.player(id) || s.players.find((x) => this.playing(x));
    s.turn = p.id;
    p.turns++;
    s.deadline = s.settings.turnSec ? this.now() + s.settings.turnSec * 1000 : null;
  }

  // Fim da rodada: quando sobra no máximo uma pessoa jogando (as outras acertaram,
  // erraram ou foram embora). Se ninguém acertou, quem sobrou vence.
  // Fim da partida: quando termina a última rodada.
  checkRoundEnd() {
    const s = this.s;
    if (s.phase !== 'turn' && s.phase !== 'result') return false;
    if (s.phase === 'result' && s.guess && this.now() < s.deadline) return false;
    const left = s.players.filter((p) => this.playing(p) && this.present(p));
    if (left.length > 1) return false;
    if (left.length === 1 && !s.players.some((p) => p.solved)) {
      left[0].last = true;
      left[0].gained = LAST_POINTS;
      left[0].score += LAST_POINTS;
    }
    s.phase = s.round >= s.settings.rounds ? 'gameEnd' : 'roundEnd';
    s.turn = null; s.guess = null; s.question = null; s.answers = {};
    s.deadline = s.phase === 'roundEnd' ? this.now() + NEXT_ROUND_MS : null;
    return true;
  }

  // Chamado várias vezes por segundo pelo anfitrião.
  tick() {
    const s = this.s, t = this.now();
    if (s.phase === 'lobby') {
      const n = s.players.length;
      s.players = s.players.filter((p) => p.connected || p.id === s.hostId || t - p.goneAt < SKIP_GONE_MS);
      return n !== s.players.length;
    }
    if (s.phase === 'drum' && t >= s.deadline) {
      const p = this.player(s.guess.id);
      if (s.guess.ok) {
        p.solved = true;
        p.gained = 5 + Math.max(0, 6 - p.turns); // quanto antes, mais pontos
        p.score += p.gained;
      } else {
        p.out = true; // errou: fora até a próxima rodada
        if (!p.down.includes(s.guess.card)) p.down.push(s.guess.card);
      }
      s.phase = 'result'; s.deadline = t + RESULT_MS;
      return true;
    }
    if (s.phase === 'roundEnd' && t >= s.deadline) return this.nextRound(); // se faltar gente, espera
    if (s.phase === 'result' && t >= s.deadline) { this.startTurn(this.findNext()); return true; }
    if (s.phase === 'turn') {
      const p = this.player(s.turn);
      if ((s.deadline && t >= s.deadline) || (!p.connected && t - p.goneAt > SKIP_GONE_MS)) {
        const next = this.findNext();
        if (next && (next !== p.id || s.deadline)) { this.startTurn(next); return true; }
      }
      return this.checkRoundEnd();
    }
    return false;
  }

  // ---------- o que cada pessoa pode ver ----------
  // A própria carta NUNCA é enviada antes da hora.
  viewFor(id) {
    const s = this.s, me = this.player(id);
    const over = s.phase === 'roundEnd' || s.phase === 'gameEnd';
    const g = s.guess;
    return {
      me: id, host: s.hostId, phase: s.phase, settings: s.settings,
      board: s.board, boardKey: s.boardKey, round: s.round, turn: s.turn,
      left: s.deadline ? Math.max(0, s.deadline - this.now()) : null,
      question: s.question, answers: s.answers,
      guess: g && (s.phase === 'result' ? g : { id: g.id }),
      blocked: s.phase === 'lobby' || s.phase === 'roundEnd' || s.phase === 'gameEnd' ? this.whyCantStart() : null,
      down: me?.down || [], notes: me?.notes || [],
      players: s.players.map((p) => ({
        id: p.id, name: p.name, look: p.look, score: p.score, connected: p.connected,
        solved: p.solved, out: !!p.out, last: !!p.last, inRound: p.card !== null, peer: p.peer, mic: p.mic, bot: !!p.bot,
        gained: p.gained || 0, up: s.board.length - p.down.length,
        card: p.card !== null && (p.id !== id || p.solved || p.out || over) ? p.card : null,
      })),
    };
  }
}
