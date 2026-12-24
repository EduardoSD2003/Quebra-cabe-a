// Durante a partida: barra de cima, tabuleiro e painel de ações.
import { usefulQuestions } from './questions.js';
import { play as sound } from './sound.js';
import { $, app, avatar, el, press, send, small, toast } from './dom.js';

let guessing = false, down = new Set(), downPending = 0, clockEnd = null, clockFull = 0;

export const who = (id) => app.view.players.find((p) => p.id === id);
export const cardText = (i) => app.view.board[i]?.n || '';

export function resetPlay() { guessing = false; clockEnd = null; $('board').dataset.key = ''; if ($('confirm').open) $('confirm').close(); }

export function renderBar(v, me) {
  const lobby = v.phase === 'lobby', myTurn = v.phase === 'turn' && v.turn === v.me;
  if (!myTurn) guessing = false;
  if (!guessing && $('confirm').open) $('confirm').close();
  clockEnd = v.phase === 'turn' && v.left !== null ? performance.now() + v.left : null;
  clockFull = v.settings.turnSec * 1000;

  const label = lobby ? `Mesa ${app.session.code}` : `Rodada ${v.round} de ${v.settings.rounds}`;
  if ($('roundInfo').dataset.key !== label) {
    $('roundInfo').dataset.key = label;
    $('roundInfo').replaceChildren(el('span', { textContent: label }), ...(lobby ? [] : [el('span', { className: 'pips', ariaHidden: 'true' }, ...Array.from({ length: v.settings.rounds }, (_, i) => el('i', { className: i + 1 < v.round ? 'past' : i + 1 === v.round ? 'now' : '' })))]));
  }
  const t = who(v.turn)?.name, g = v.guess && who(v.guess.id);
  let msg = '', star = v.guess ? g : who(v.turn), tone = '';
  if (lobby) { msg = 'Quem vai jogar?'; star = null; } else if (v.phase === 'drum') { msg = g?.id === v.me ? 'Será que é isso mesmo…?' : `${g?.name} acha que descobriu…`; tone = 'tense'; } else if (v.phase === 'result') {
    const c = cardText(v.guess.card);
    tone = v.guess.ok ? 'good' : 'bad';
    msg = v.guess.ok ? (g?.id === v.me ? `Acertou! Você é ${c}. +${me.gained} pontos` : `${g?.name} acertou: ${c}!`) : (g?.id === v.me ? `Errou! Você era ${cardText(me.card)} e está fora da rodada.` : `${g?.name} chutou ${c}, errou e está fora!`);
  } else if (v.phase === 'turn') {
    if (guessing) msg = 'Toque na carta que você acha que é';
    else if (v.question) msg = myTurn ? `Você perguntou: “${v.question}”` : `${t}: “${v.question}”`;
    else if (me.out) msg = `Você está fora desta rodada. Vez de ${t}`;
    else msg = myTurn ? 'Sua vez! Pergunte algo de sim ou não' : `Vez de ${t}. Responda com sinceridade`;
    if (myTurn) tone = 'mine';
  } else { msg = v.phase === 'gameEnd' ? 'Fim da partida!' : `Fim da rodada ${v.round} de ${v.settings.rounds}`; star = null; }
  const key = msg + (star?.id || '') + tone;
  if ($('banner').dataset.key !== key) {
    $('banner').dataset.key = key;
    $('banner').className = tone;
    $('banner').replaceChildren(...(star ? [avatar(star.look)] : []), el('span', { textContent: msg }));
  }
  return myTurn;
}

export function renderPlay(v, me, host, myTurn) {
  const turning = v.phase === 'turn', asking = myTurn && !v.question && !guessing;
  $('panel').hidden = !turning;
  $('askForm').hidden = !asking;
  // Com bots na mesa, sugere perguntas que eles entendem.
  const withBots = v.players.some((p) => p.bot);
  const up = v.board.filter((_, i) => !v.down.includes(i));
  const tips = withBots && asking ? usefulQuestions(up, v.notes.map((n) => n.q)).slice(0, 5) : [];
  if ($('tips').dataset.key !== tips.join()) {
    $('tips').dataset.key = tips.join();
    $('tips').replaceChildren(...tips.map((q) => el('button', { type: 'button', textContent: q, onclick: () => send({ a: 'ask', q }) })));
  }
  $('question').placeholder = withBots ? (small() ? 'Escreva sua pergunta' : 'Escreva a pergunta (os bots não ouvem voz)') : 'Escreva ou fale: eu sou um animal?';
  const answers = Object.keys(v.answers).length, people = v.players.filter((p) => p.connected && p.id !== v.turn).length;
  $('waiting').hidden = !(myTurn && v.question && !guessing);
  $('waiting').textContent = answers < people ? `${answers} de ${people} responderam` : 'Todo mundo respondeu. Derrube as cartas e decida.';
  $('answerBtns').hidden = !turning || myTurn;
  for (const b of $('answerBtns').children) press(b, v.answers[v.me] === b.dataset.v);
  $('guessBtn').hidden = !myTurn;
  $('guessBtn').lastElementChild.textContent = guessing ? 'Voltar' : 'Já sei quem sou!';
  press($('guessBtn'), guessing);
  $('passBtn').hidden = !myTurn || guessing;
  $('skipBtn').hidden = !host || !turning || myTurn;

  $('notesBox').hidden = !v.notes.length;
  const notes = JSON.stringify(v.notes);
  if ($('notes').dataset.key !== notes) {
    $('notes').dataset.key = notes;
    $('notes').replaceChildren(...v.notes.map((n) => el('li', {}, el('span', { textContent: n.q }), el('span', { className: 'votes' }, ...[['yes', n.yes, 'sim'], ['no', n.no, 'não'], ['maybe', n.maybe, 'mais ou menos']].filter(([, k]) => k).map(([c, k, name]) => el('i', { className: c, textContent: k, title: `${k} ${name}`, ariaLabel: `${k} ${name}` }))))));
    $('notes').scrollTop = 1e6;
  }

  const board = $('board');
  // O número da rodada recomeça em cada mesa: sem o código, sobrava o tabuleiro da mesa anterior.
  const boardKey = `${app.session.code}:${v.boardKey}`;
  if (board.dataset.key !== boardKey) {
    board.dataset.key = boardKey;
    down = new Set(v.down);
    // As cartas são desenhadas pela cena; aqui ficam as áreas de toque com o nome.
    board.replaceChildren(...v.board.map((c, i) => el('button', { type: 'button', className: 'spot', onclick: () => tapCard(i) }, el('span', { textContent: c.n }))));
    app.scene.rack.deal(v.board, [...board.children]);
    sound('deal');
  } else if (performance.now() > downPending) down = new Set(v.down);
  board.classList.toggle('guessing', guessing);
  board.inert = !(me.inRound && !me.solved && !me.out);
  drawBoard(me);
}

function drawBoard(me) {
  [...$('board').children].forEach((b, i) => { b.classList.toggle('down', down.has(i)); press(b, down.has(i)); });
  app.scene.rack.state(down, me.card, guessing);
}
function tapCard(i) {
  if (guessing) {
    $('confirmText').textContent = `Você é ${cardText(i)}?`;
    $('confirmYes').onclick = () => { $('confirm').close(); guessing = false; send({ a: 'guess', card: i }); };
    return $('confirm').showModal();
  }
  down.has(i) ? down.delete(i) : down.add(i);
  downPending = performance.now() + 1500; // evita piscar enquanto o anfitrião confirma
  sound('flip');
  drawBoard(who(app.view.me));
  send({ a: 'down', down: [...down] });
}

// Ditado: transforma a fala em pergunta escrita, onde o navegador oferece isso.
function setupDictation() {
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  $('dictBtn').hidden = !Rec;
  if (!Rec) return;
  let rec = null;
  $('dictBtn').onclick = () => {
    if (rec) return rec.stop();
    rec = new Rec();
    rec.lang = 'pt-BR'; rec.interimResults = true;
    rec.onresult = (e) => { $('question').value = [...e.results].map((r) => r[0].transcript).join(' ').slice(0, 120); };
    rec.onerror = (e) => { if (e.error !== 'aborted' && e.error !== 'no-speech') toast('Não consegui ouvir. Libere o microfone ou escreva a pergunta.'); };
    rec.onend = () => { rec = null; press($('dictBtn'), false); $('question').focus(); };
    press($('dictBtn'), true);
    rec.start();
  };
}

export function setupPlay(redraw) {
  $('notesBox').open = !small();
  $('askForm').onsubmit = (e) => { e.preventDefault(); const q = $('question').value.trim(); if (q) { send({ a: 'ask', q }); $('question').value = ''; } };
  for (const b of $('answerBtns').children) b.onclick = () => send({ a: 'answer', v: b.dataset.v });
  $('guessBtn').onclick = () => { guessing = !guessing; redraw(); };
  $('confirmNo').onclick = () => $('confirm').close();
  $('passBtn').onclick = () => send({ a: 'pass' });
  $('skipBtn').onclick = () => send({ a: 'skip' });
  const open = (on) => { $('react').classList.toggle('open', on); $('reactBtn').ariaExpanded = String(on); $('emotes').inert = !on; };
  $('emotes').append(...['😂', '🤔', '👏', '😱', '❤️'].map((e, i) => { const b = el('button', { type: 'button', textContent: e, onclick: () => { send({ a: 'emote', e }); open(false); } }); b.style.setProperty('--i', i); return b; }));
  $('reactBtn').onclick = () => open(!$('react').classList.contains('open'));
  open(false);
  setupDictation();
  setInterval(() => {
    $('clock').hidden = clockEnd === null;
    if (clockEnd === null) return;
    const left = Math.max(0, clockEnd - performance.now()), s = Math.ceil(left / 1000);
    if ($('clockNum').textContent !== String(s)) $('clockNum').textContent = s;
    $('clockRing').style.strokeDashoffset = 100 - left / clockFull * 100;
    $('clock').classList.toggle('low', s <= 10);
  }, 200);
}
