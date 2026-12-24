// Liga a tela (HTML + cena 3D) à sessão de jogo.
import { PACKS, LOOKS, COLORS } from './packs.js';
import { setupGallery, openGallery } from './gallery.js';
import { usefulQuestions } from './questions.js';
import { MIN_CUSTOM } from './game.js';
import { hostRoom, joinRoom, newCode, hasHostSave } from './net.js';
import { Scene } from './scene.js';
import { Voice } from './voice.js';
import { play, soundOn, toggleSound } from './sound.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const press = (b, on) => b.setAttribute('aria-pressed', String(on));
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

let session = null, voice = null, view = null, prev = null;
let guessing = false, clockEnd = null, nextEnd = null, down = new Set(), status = null, downPending = 0;

// ---------- quem sou eu (perfil) ----------
const profile = Object.assign(
  { name: '', type: LOOKS[Math.floor(Math.random() * LOOKS.length)].id, color: COLORS[Math.floor(Math.random() * COLORS.length)] },
  JSON.parse(sessionStorage.getItem('perfil') || localStorage.getItem('perfil') || '{}'),
);
if (!LOOKS.some((l) => l.id === profile.type)) profile.type = LOOKS[Math.floor(Math.random() * LOOKS.length)].id; // perfil de uma versão antiga
// O token fica só nesta aba: permite dar F5 e voltar ao mesmo lugar.
let token = sessionStorage.getItem('token');
if (!token) sessionStorage.setItem('token', token = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join(''));

const scene = new Scene($('scene'), $('labels'), $('board'));
scene.getLevels = () => voice ? voice.levels() : {};
const small = () => innerWidth <= 760;
// Espaço da cena coberto pelo painel aberto.
const panelRoom = () => small() ? { rise: .68 } : { side: Math.min(.5, 500 / innerWidth) };

function homeScene() {
  scene.focus = 'me';
  scene.set([{ id: 'me', look: profile, name: '', noTag: true, cardKey: 'q', card: null }], panelRoom());
}
function drawProfile() {
  $('looks').replaceChildren(...LOOKS.map((l) => {
    const b = el('button', { type: 'button', textContent: l.name, onclick: () => { profile.type = l.id; drawProfile(); } });
    press(b, profile.type === l.id); return b;
  }));
  $('colors').replaceChildren(...COLORS.map((c, i) => {
    const b = el('button', { type: 'button', ariaLabel: 'Cor ' + (i + 1), onclick: () => { profile.color = c; drawProfile(); } });
    b.style.setProperty('--c', c); press(b, profile.color === c); return b;
  }));
  homeScene();
}

function toast(msg, ms = 3500) {
  $('toast').textContent = msg || '';
  clearTimeout(toast.t);
  if (msg && ms) toast.t = setTimeout(() => { $('toast').textContent = status || ''; }, ms);
}

// ---------- entrar e sair ----------
const ERRORS = {
  'peer-unavailable': 'Não achei essa mesa. Confira o código e se quem criou ainda está com a página aberta.',
  timeout: 'A mesa existe, mas a conexão direta não abriu. Tente outra rede (ou os dados do celular).',
  'browser-incompatible': 'Este navegador não suporta conexão direta. Tente Chrome, Edge ou Firefox atualizados.',
};
async function enter(code, asHost) {
  $('homeError').textContent = '';
  const buttons = [$('createBtn'), $('joinBtn')];
  buttons.forEach((b) => { b.disabled = true; });
  (asHost ? $('createBtn') : $('joinBtn')).textContent = asHost ? 'Criando…' : 'Entrando…';
  for (const st of [localStorage, sessionStorage]) st.setItem('perfil', JSON.stringify(profile));
  const me = { token, name: profile.name, look: { type: profile.type, color: profile.color } };
  const early = [];
  const cb = {
    onView: (v) => session ? render(v) : early.push(v),
    onFx, onEnd: (msg) => leave(msg),
    onStatus: (s) => { status = s; toast(s, 0); },
  };
  try {
    if (typeof Peer === 'undefined') throw { type: 'lib' };
    const s = await (asHost ? hostRoom : joinRoom)(code, me, cb);
    voice = new Voice(s.peer);
    session = s;
    status = null; toast('');
    history.replaceState(null, '', '#' + code);
    sessionStorage.setItem('sala', code);
    prev = view = null;
    if (early.length) render(early.at(-1));
  } catch (e) {
    console.warn(e);
    toast('');
    $('homeError').textContent = ERRORS[e.type] || (e.type === 'refused' ? e.message : 'Não consegui conectar. Verifique sua internet e tente de novo.');
  }
  buttons.forEach((b) => { b.disabled = false; });
  $('createBtn').textContent = 'Criar mesa'; $('joinBtn').textContent = 'Entrar';
}
function leave(msg) {
  voice?.close(); session?.close();
  session = voice = view = prev = null; status = null; $('board').dataset.key = ''; clockEnd = nextEnd = null;
  sessionStorage.removeItem('sala');
  history.replaceState(null, '', location.pathname);
  document.body.dataset.screen = 'home';
  toast('');
  if ($('confirm').open) $('confirm').close();
  press($('micBtn'), false); $('micBtn').textContent = 'Ligar voz';
  $('homeError').textContent = msg || '';
  homeScene();
}
$('homeForm').onsubmit = (e) => {
  e.preventDefault();
  profile.name = $('name').value.trim();
  if (!profile.name) return $('name').focus();
  const code = $('code').value.trim().toUpperCase();
  // Enter no teclado: se há um código preenchido, a intenção é entrar.
  const join = e.submitter?.value === 'join' || (document.activeElement === $('code') && code) || (invited && document.activeElement === $('name'));
  if (!join) return enter(newCode(), true);
  if (!/^[A-Z0-9]{5}$/.test(code)) { $('homeError').textContent = 'O código da mesa tem 5 letras ou números.'; return $('code').focus(); }
  enter(code, false);
};

const send = (m) => session?.send(m);

// ---------- desenhar o estado ----------
const who = (id) => view.players.find((p) => p.id === id);
const cardText = (i) => { const c = view.board[i]; return c ? `${c.e} ${c.n}`.trim() : ''; };
const ANSWERS = { yes: 'Sim', no: 'Não', maybe: 'Mais ou menos', dunno: 'Não entendi' };

function render(v) {
  prev = view; view = v;
  const me = who(v.me), host = v.me === v.host, lobby = v.phase === 'lobby', over = v.phase === 'roundEnd' || v.phase === 'gameEnd';
  if (!me) return;
  const myTurn = v.phase === 'turn' && v.turn === v.me;
  document.body.dataset.screen = lobby ? 'lobby' : over ? 'results' : 'play';
  voice?.sync(v);
  clockEnd = v.phase === 'turn' && v.left !== null ? performance.now() + v.left : null;
  nextEnd = v.phase === 'roundEnd' && !v.blocked ? performance.now() + v.left : null;
  if (!myTurn) guessing = false;
  if (!guessing && $('confirm').open) $('confirm').close();

  // cena
  const subject = v.guess?.id;
  const best = Math.max(...v.players.map((p) => p.score));
  const seats = v.players.filter((p) => p.id !== v.me || lobby || over || subject === v.me);
  scene.focus = subject || null;
  scene.set(seats.map((p) => {
    const known = p.card !== null;
    let sub = '';
    if (!lobby && p.inRound) sub = known ? cardText(p.card) : 'Quem será?';
    if (!lobby && !p.inRound) sub = 'Entra na próxima';
    if (p.out) sub = `Fora: ${sub}`;
    if (!p.connected) sub = 'Caiu, esperando…';
    if (over) sub = ''; // a lista do placar já mostra as cartas
    const crown = v.phase === 'gameEnd' && p.score === best && best > 0;
    const g = v.phase === 'result' && v.guess.id === p.id && v.guess;
    return {
      id: p.id, look: p.look, name: (p.mic ? '🎙️ ' : '') + p.name + (p.id === v.me ? ' (você)' : ''), sub, off: !p.connected || (p.out && !over),
      title: p.id === v.me ? '' : 'Jogar uma bolinha de papel', turn: v.turn === p.id,
      cardKey: !lobby && p.inRound && !crown ? `${v.boardKey}:${known ? p.card : '?'}` : null, card: known ? v.board[p.card] : null,
      crown, up: p.inRound ? p.up / v.board.length : undefined,
      bubble: g ? { text: cardText(g.card) + (g.ok ? '!' : '?'), cls: g.ok ? 'yes' : 'no' } : v.phase === 'turn' && v.answers[p.id] ? { text: ANSWERS[v.answers[p.id]], cls: v.answers[p.id] } : null,
    };
  }), lobby || over ? panelRoom() : { play: true, turn: v.guess?.id || v.turn });

  transitions(v, me);
  renderBar(v, me, myTurn, lobby);
  if (lobby) renderLobby(v, host);
  else if (over) renderResults(v, host, best);
  else renderPlay(v, me, host, myTurn);
}

function transitions(v, me) {
  const p = prev;
  if (!p) return;
  if (v.phase === 'drum' && p.phase !== 'drum') { play('drum'); scene.suspense(v.guess.id); }
  if (v.phase === 'result' && p.phase === 'drum') {
    if (v.guess.ok) { play('win'); scene.confetti(v.guess.id); } else { play('inflate'); scene.pop(v.guess.id); setTimeout(() => play('pop'), 950); }
  }
  if (v.phase === 'turn' && v.turn === v.me && (p.turn !== v.me || p.phase !== 'turn')) play('turn');
  if (v.question && v.question !== p.question) play('ask');
  if (Object.keys(v.answers).length > Object.keys(p.answers).length) play('answer');
  if (v.phase === 'gameEnd' && p.phase !== 'gameEnd') { play('win'); for (const x of v.players) if (x.score > 0 && x.score === Math.max(...v.players.map((q) => q.score))) scene.confetti(x.id); }
}

function renderBar(v, me, myTurn, lobby) {
  $('roundInfo').textContent = lobby ? `Mesa ${session.code}` : `Rodada ${v.round} de ${v.settings.rounds}`;
  const t = who(v.turn)?.name, g = v.guess && who(v.guess.id);
  let msg = '';
  if (lobby) msg = 'Quem vai jogar?';
  else if (v.phase === 'drum') msg = g?.id === v.me ? 'Será que é isso mesmo…?' : `${g?.name} acha que descobriu…`;
  else if (v.phase === 'result') {
    const c = cardText(v.guess.card);
    msg = v.guess.ok ? (g?.id === v.me ? `Acertou! Você é ${c}. +${me.gained} pontos` : `${g?.name} acertou: ${c}!`) : (g?.id === v.me ? `Errou! Você era ${cardText(me.card)} e está fora da rodada.` : `${g?.name} chutou ${c}, errou e está fora!`);
  } else if (v.phase === 'turn') {
    if (guessing) msg = 'Toque na carta que você acha que é';
    else if (v.question) msg = myTurn ? `Você perguntou: “${v.question}”` : `${t}: “${v.question}”`;
    else if (me.out) msg = `Você está fora desta rodada. Vez de ${t}`;
    else msg = myTurn ? 'Sua vez! Pergunte algo de sim ou não' : `Vez de ${t}. Responda com sinceridade`;
  } else msg = v.phase === 'gameEnd' ? 'Fim da partida!' : `Fim da rodada ${v.round} de ${v.settings.rounds}`;
  if ($('banner').textContent !== msg) $('banner').textContent = msg;
}

function renderLobby(v, host) {
  $('roomCode').textContent = session.code;
  $('playerList').replaceChildren(...v.players.map((p) => {
    const dot = el('i'); dot.style.background = p.look.color;
    const li = el('li', {}, dot, p.name + (p.id === v.host ? ' (anfitrião)' : '') + (p.connected ? '' : ' (caiu)'));
    if (host && p.id !== v.me) li.append(el('button', { type: 'button', textContent: 'Tirar', onclick: () => send({ a: 'kick', id: p.id }) }));
    return li;
  }));
  $('lobbyCards').hidden = !host;
  if (!host && $('gallery').open) $('gallery').close();
  $('botBtn').hidden = !host || v.players.length >= 8;
  $('settings').disabled = !host;
  const s = v.settings;
  $('packs').replaceChildren(...[...PACKS, { id: 'custom', icon: '✏️', name: 'Minhas cartas' }].map((k) => {
    const on = s.packs.includes(k.id);
    const b = el('button', { type: 'button', textContent: `${k.icon} ${k.name}`, onclick: () => send({ a: 'settings', settings: { packs: on ? s.packs.filter((x) => x !== k.id) : [...s.packs, k.id] } }) });
    press(b, on); return b;
  }));
  $('customBox').hidden = !(host && s.packs.includes('custom'));
  if (document.activeElement !== $('custom') && host) $('custom').value = s.custom.join('\n') || localStorage.getItem('cartas') || '';
  $('turnSec').value = s.turnSec; $('rounds').value = s.rounds;
  $('startBtn').hidden = !host;
  $('startBtn').disabled = !!v.blocked;
  $('lobbyHint').textContent = host ? v.blocked || '' : 'Esperando o anfitrião começar.';
}

function renderPlay(v, me, host, myTurn) {
  const active = me.inRound && !me.solved && !me.out;
  $('askForm').hidden = !myTurn || !!v.question || guessing;
  // Com bots na mesa, sugere perguntas que eles entendem.
  const withBots = v.players.some((p) => p.bot);
  const up = v.board.filter((_, i) => !v.down.includes(i));
  const tips = withBots && !$('askForm').hidden ? usefulQuestions(up, v.notes.map((n) => n.q)).slice(0, 6) : [];
  if ($('tips').dataset.key !== tips.join()) {
    $('tips').dataset.key = tips.join();
    $('tips').replaceChildren(...tips.map((q) => el('button', { type: 'button', textContent: q, onclick: () => send({ a: 'ask', q }) })));
  }
  $('question').placeholder = withBots ? 'Escreva a pergunta (os bots não ouvem voz)' : 'Escreva ou fale: eu sou um animal?';
  $('answerBtns').hidden = v.phase !== 'turn' || myTurn;
  for (const b of $('answerBtns').children) press(b, v.answers[v.me] === b.dataset.v);
  $('guessBtn').hidden = !myTurn;
  $('guessBtn').lastElementChild.textContent = guessing ? 'Voltar' : 'Já sei quem sou!';
  press($('guessBtn'), guessing);
  $('passBtn').hidden = !myTurn || guessing;
  $('skipBtn').hidden = !host || v.phase !== 'turn' || myTurn;
  $('pedestal').hidden = v.phase !== 'turn';
  $('notesBtn').hidden = !v.notes.length;
  if (!v.notes.length) $('notes').hidden = true;
  $('notes').replaceChildren(...v.notes.map((n) => el('p', {}, n.q, el('small', { textContent: `${n.yes} sim, ${n.no} não, ${n.maybe} mais ou menos` }))));

  const board = $('board');
  // O número da rodada recomeça em cada mesa: sem o código, sobrava o tabuleiro da mesa anterior.
  const boardKey = `${session.code}:${v.boardKey}`;
  if (board.dataset.key !== boardKey) {
    board.dataset.key = boardKey;
    down = new Set(v.down);
    // As cartas são desenhadas em 3D (rack.js); aqui ficam só as áreas de toque com o nome.
    board.replaceChildren(...v.board.map((c, i) => el('button', { type: 'button', className: 'spot', onclick: () => tapCard(i) }, el('span', { textContent: c.n }))));
    scene.rack.deal(v.board, [...board.children]);
  } else if (performance.now() > downPending) down = new Set(v.down);
  board.classList.toggle('guessing', guessing);
  board.inert = !active;
  drawBoard(me);
}
function drawBoard(me) {
  [...$('board').children].forEach((b, i) => {
    b.classList.toggle('down', down.has(i));
    press(b, down.has(i));
  });
  scene.rack.state(down, me.card);
}
function tapCard(i) {
  if (guessing) {
    $('confirmText').textContent = `Você é ${cardText(i)}? Se errar, você sai da rodada.`;
    $('confirmYes').onclick = () => { $('confirm').close(); guessing = false; send({ a: 'guess', card: i }); };
    return $('confirm').showModal();
  }
  down.has(i) ? down.delete(i) : down.add(i);
  downPending = performance.now() + 1500; // evita piscar enquanto o anfitrião confirma
  play('flip');
  drawBoard(who(view.me));
  send({ a: 'down', down: [...down] });
}

function renderResults(v, host, best) {
  const end = v.phase === 'gameEnd';
  const winners = v.players.filter((p) => p.score === best).map((p) => p.name);
  const top = Math.max(...v.players.map((p) => p.gained)), list = (names) => new Intl.ListFormat('pt-BR').format(names);
  const roundWinners = v.players.filter((p) => top > 0 && p.gained === top).map((p) => p.name);
  $('resTitle').textContent = !end ? (roundWinners.length ? `${list(roundWinners)} ${roundWinners.length > 1 ? 'venceram' : 'venceu'} a rodada!` : 'Ninguém venceu a rodada') : best > 0 ? `${list(winners)} ${winners.length > 1 ? 'empataram e venceram' : 'venceu'} a partida!` : 'Ninguém pontuou!';
  $('scores').replaceChildren(...[...v.players].sort((a, b) => b.score - a.score).map((p) => el('li', {},
    el('div', {}, p.name, el('small', { textContent: p.solved ? `Acertou: +${p.gained}` : p.last ? `Sobrou por último: +${p.gained}` : p.out ? 'Errou e saiu' : p.inRound ? 'Não descobriu' : '' })), el('span', { textContent: p.card !== null ? cardText(p.card) : '' }), el('b', { textContent: plural(p.score, 'ponto', 'pontos') }))));
  $('nextBtn').hidden = $('toLobbyBtn').hidden = !host;
  $('nextBtn').textContent = end ? 'Jogar de novo' : 'Começar já';
  $('nextBtn').disabled = !!v.blocked;
  $('resHint').textContent = v.blocked || (end && !host ? 'Esperando o anfitrião começar outra partida.' : '');
  tickNext();
}

function tickNext() {
  if (nextEnd !== null) $('resHint').textContent = `A próxima rodada começa em ${Math.max(0, Math.ceil((nextEnd - performance.now()) / 1000))}`;
}

function onFx(fx) {
  if (!view) return;
  if (fx.k === 'retry' && fx.to === view.me) toast('Os bots não entenderam. Pergunte de outro jeito ou use uma sugestão.', 4500);
  if (fx.k === 'throw') scene.throwAt(fx.from, fx.to, () => { play('bonk'); if (fx.to === view?.me && !scene.puppets.has(fx.to)) toast(`${who(fx.from)?.name} acertou uma bolinha em você!`, 1600); });
  if (fx.k === 'emote') scene.puppets.has(fx.from) ? scene.emote(fx.from, fx.e) : toast(fx.e, 900);
}

// ---------- botões ----------
scene.onTag = (id) => { if (view && id !== view.me) send({ a: 'throw', to: id }); };
$('emotes').append(...['😂', '🤔', '👏', '😱', '❤️'].map((e) => el('button', { type: 'button', textContent: e, onclick: () => send({ a: 'emote', e }) })));
$('askForm').onsubmit = (e) => { e.preventDefault(); const q = $('question').value.trim(); if (q) { send({ a: 'ask', q }); $('question').value = ''; } };
for (const b of $('answerBtns').children) b.onclick = () => send({ a: 'answer', v: b.dataset.v });
$('guessBtn').onclick = () => { guessing = !guessing; render(view); };
$('confirmNo').onclick = () => $('confirm').close();
$('passBtn').onclick = () => send({ a: 'pass' });
$('skipBtn').onclick = () => send({ a: 'skip' });
$('notesBtn').onclick = () => { $('notes').hidden = !$('notes').hidden; $('notesBtn').ariaExpanded = String(!$('notes').hidden); };
$('startBtn').onclick = () => { saveCustom(); send({ a: 'start' }); };
setupGallery(() => session?.refreshCards?.());
$('homeCards').onclick = $('lobbyCards').onclick = openGallery;
$('botBtn').onclick = () => send({ a: 'addBot' });
$('nextBtn').onclick = () => send({ a: view.phase === 'gameEnd' ? 'start' : 'next' });
$('toLobbyBtn').onclick = () => send({ a: 'lobby' });
$('leaveBtn').onclick = () => { if (!session.isHost || view.players.length < 2 || confirm('Você criou a mesa. Se sair, ela fecha para todo mundo. Sair mesmo?')) leave(); };
$('turnSec').onchange = (e) => send({ a: 'settings', settings: { turnSec: +e.target.value } });
$('rounds').onchange = (e) => send({ a: 'settings', settings: { rounds: +e.target.value } });
function saveCustom() {
  if ($('customBox').hidden) return;
  localStorage.setItem('cartas', $('custom').value);
  send({ a: 'settings', settings: { custom: $('custom').value.split('\n') } });
}
$('custom').oninput = () => { clearTimeout(saveCustom.t); saveCustom.t = setTimeout(saveCustom, 400); };
$('custom').placeholder ||= `Mínimo ${MIN_CUSTOM}`;
$('copyBtn').onclick = async () => {
  const url = location.origin + location.pathname + '#' + session.code;
  try { await navigator.clipboard.writeText(url); toast('Convite copiado. É só colar para os amigos!'); } catch { prompt('Copie o convite:', url); }
};
$('soundBtn').onclick = () => press($('soundBtn'), toggleSound());
press($('soundBtn'), soundOn());
$('micBtn').onclick = async () => {
  try {
    const on = await voice.toggle();
    press($('micBtn'), on);
    $('micBtn').textContent = on ? 'Voz ligada' : 'Ligar voz';
    voice.sync(view);
    send({ a: 'mic', on });
  } catch { toast('Não consegui usar o microfone. Libere o acesso nas permissões do navegador.'); }
};
setInterval(() => {
  tickNext();
  $('clock').hidden = clockEnd === null;
  if (clockEnd === null) return;
  const s = Math.max(0, Math.ceil((clockEnd - performance.now()) / 1000));
  $('clock').textContent = s;
  $('clock').classList.toggle('low', s <= 10);
}, 200);
addEventListener('resize', () => session && view ? render(view) : homeScene());
addEventListener('pagehide', () => session?.peer.destroy());

// ---------- início ----------
$('name').value = profile.name;
drawProfile();
document.fonts?.load('800 40px Grandstander').then(() => { for (const p of scene.puppets.values()) p.cardKey = undefined; $('board').dataset.key = ''; if (view) render(view); else homeScene(); });
const invited = location.hash.slice(1).toUpperCase().match(/^[A-Z0-9]{5}$/)?.[0];
if (invited) {
  $('code').value = invited;
  $('joinBtn').classList.add('primary'); $('createBtn').classList.remove('primary');
  // Voltou de um F5: entra direto no lugar de antes.
  if (sessionStorage.getItem('sala') === invited && profile.name) addEventListener('load', () => enter(invited, hasHostSave(invited)));
}
