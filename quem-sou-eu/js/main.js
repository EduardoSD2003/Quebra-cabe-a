// Ponto de partida: perfil, entrada na mesa e distribuição do estado para as telas.
import { LOOKS, COLORS } from './packs.js';
import { hostRoom, joinRoom, newCode, hasHostSave } from './net.js';
import { setupGallery, openGallery } from './gallery.js';
import { Voice } from './voice.js';
import { play, soundOn, toggleSound } from './sound.js';
import { $, app, plain, press, send, setStatus, small, toast } from './dom.js';
import { setupHome, showHome } from './home.js';
import { renderLobby, setupLobby } from './lobby.js';
import { cardText, renderBar, renderPlay, resetPlay, setupPlay, who } from './play.js';
import { renderResults, setupResults, stopResults } from './results.js';

const pick = (list) => list[Math.floor(Math.random() * list.length)];

// ---------- quem sou eu (perfil) ----------
const profile = app.profile = Object.assign({ name: '', type: pick(LOOKS).id, color: pick(COLORS) }, JSON.parse(sessionStorage.getItem('perfil') || localStorage.getItem('perfil') || '{}'));
if (!LOOKS.some((l) => l.id === profile.type)) profile.type = pick(LOOKS).id; // perfil de uma versão antiga
// O token fica só nesta aba: permite dar F5 e voltar ao mesmo lugar.
let token = sessionStorage.getItem('token');
if (!token) sessionStorage.setItem('token', token = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join(''));

// ---------- cena: 3D, ou a versão plana se não der ----------
const quality = localStorage.getItem('qualidade') || 'auto';
async function makeScene() {
  const parts = [$('scene'), $('labels'), $('board')];
  if (quality !== 'plano' && !sessionStorage.getItem('sem3d')) {
    try {
      const { Scene } = await import('./scene.js');
      const s = new Scene(...parts);
      s.setQuality(quality);
      // Placa de vídeo caiu e não voltou: recarrega na versão plana, no mesmo lugar da mesa.
      s.onLost = () => { sessionStorage.setItem('sem3d', '1'); location.reload(); };
      return s;
    } catch (e) { console.warn('3D indisponível, usando a mesa plana.', e); }
  }
  document.body.classList.add('flat');
  const { FlatScene } = await import('./flat.js');
  return new FlatScene(...parts);
}
const scene = app.scene = await makeScene();
scene.getLevels = () => app.voice ? app.voice.levels() : {};
scene.onTag = (id) => { if (app.view && id !== app.view.me) send({ a: 'throw', to: id }); };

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
  const cb = { onView: (v) => app.session ? render(v) : early.push(v), onFx, onEnd: (msg) => leave(msg), onStatus: setStatus };
  try {
    if (typeof Peer === 'undefined') throw { type: 'lib' };
    const s = await (asHost ? hostRoom : joinRoom)(code, me, cb);
    app.voice = new Voice(s.peer);
    app.session = s;
    setStatus(null);
    history.replaceState(null, '', '#' + code);
    sessionStorage.setItem('sala', code);
    app.prev = app.view = null;
    if (early.length) render(early.at(-1));
  } catch (e) {
    console.warn(e);
    setStatus(null);
    $('homeError').textContent = ERRORS[e.type] || (e.type === 'refused' ? e.message : 'Não consegui conectar. Verifique sua internet e tente de novo.');
  }
  buttons.forEach((b) => { b.disabled = false; });
  $('createBtn').textContent = 'Criar mesa'; $('joinBtn').textContent = 'Entrar';
}
function leave(msg) {
  app.voice?.close(); app.session?.close();
  app.session = app.voice = app.view = app.prev = null;
  setStatus(null); resetPlay(); stopResults();
  sessionStorage.removeItem('sala');
  history.replaceState(null, '', location.pathname);
  setScreen('home');
  $('menu').close();
  drawMic(false);
  $('homeError').textContent = msg || '';
  showHome();
}

// Só a tela atual recebe foco e toque; as outras saem de cena com transição.
const SCREENS = { home: 'home', lobby: 'lobby', play: 'dock', results: 'results' };
function setScreen(name) {
  if (document.body.dataset.screen === name) return;
  document.body.dataset.screen = name;
  for (const [k, id] of Object.entries(SCREENS)) $(id).inert = k !== name;
}

// ---------- desenhar o estado ----------
const ANSWERS = { yes: 'Sim', no: 'Não', maybe: 'Mais ou menos', dunno: 'Não entendi' };

function render(v) {
  app.prev = app.view; app.view = v;
  const me = who(v.me), host = v.me === v.host, lobby = v.phase === 'lobby', over = v.phase === 'roundEnd' || v.phase === 'gameEnd';
  if (!me) return;
  setScreen(lobby ? 'lobby' : over ? 'results' : 'play');
  app.voice?.sync(v);
  if (!over) stopResults();
  const myTurn = renderBar(v, me);
  if (lobby) renderLobby(v, host);
  else if (over) renderResults(v, host);
  else renderPlay(v, me, host, myTurn);

  const subject = v.guess?.id, best = Math.max(...v.players.map((p) => p.score));
  const seats = v.players.filter((p) => p.id !== v.me || lobby || over || subject === v.me);
  scene.focus = subject || null;
  scene.set(seats.map((p) => {
    const known = p.card !== null, crown = v.phase === 'gameEnd' && p.score === best && best > 0;
    let sub = '';
    if (!lobby && !over) sub = !p.inRound ? 'Entra na próxima' : p.out ? 'Fora da rodada' : p.solved ? 'Descobriu' : '';
    if (!p.connected) sub = 'Caiu, esperando…';
    const g = v.phase === 'result' && v.guess.id === p.id && v.guess;
    return {
      id: p.id, look: p.look, name: (innerWidth < 1100 ? plain(p.name) : p.name) + (p.id === v.me ? ' (você)' : ''), noTag: small() && (lobby || over) && seats.length > 5, sub, mic: p.mic, host: p.id === v.host && lobby,
      gone: !p.connected, off: !p.connected || (p.out && !over), up: p.inRound ? p.up / v.board.length : undefined, crown,
      title: p.id === v.me ? '' : 'Jogar uma bolinha de papel', turn: v.turn === p.id,
      cardKey: !lobby && p.inRound && !crown ? `${v.boardKey}:${known ? p.card : '?'}` : null, card: known ? v.board[p.card] : null,
      bubble: g ? { text: cardText(g.card) + (g.ok ? '!' : '?'), cls: g.ok ? 'yes' : 'no' } : v.phase === 'turn' && v.answers[p.id] ? { text: ANSWERS[v.answers[p.id]], cls: v.answers[p.id] } : null,
    };
  }), { mode: lobby ? 'lobby' : over ? 'over' : 'play', turn: lobby || over ? null : v.guess?.id || v.turn, cover: lobby ? $('lobby') : over ? $('results') : null, top: $('topbar').offsetHeight + 8 });
  transitions(v, app.prev);
}

function transitions(v, p) {
  if (!p) return;
  const had = new Set(p.players.map((x) => x.id)), has = new Set(v.players.map((x) => x.id));
  for (const x of v.players) if (!had.has(x.id)) { play('join'); toast(`${x.name} chegou`, 1800); }
  for (const x of p.players) if (!has.has(x.id)) { play('leave'); toast(`${x.name} saiu da mesa`, 1800); }
  if (v.phase === 'drum' && p.phase !== 'drum') { play('drum'); scene.suspense(v.guess.id); }
  if (v.phase === 'result' && p.phase === 'drum') {
    if (v.guess.ok) { play('win'); scene.confetti(v.guess.id); } else { play('inflate'); scene.pop(v.guess.id); setTimeout(() => play('pop'), 950); }
  }
  if (v.phase === 'turn' && v.turn === v.me && (p.turn !== v.me || p.phase !== 'turn')) play('turn');
  if (v.question && v.question !== p.question) play('ask');
  if (Object.keys(v.answers).length > Object.keys(p.answers).length) play('answer');
  if (v.phase === 'gameEnd' && p.phase !== 'gameEnd') {
    play('win');
    const best = Math.max(...v.players.map((x) => x.score));
    if (best > 0) for (const x of v.players) if (x.score === best) scene.confetti(x.id, true);
  }
}

function onFx(fx) {
  const { view } = app;
  if (!view) return;
  if (fx.k === 'retry' && fx.to === view.me) toast('Os bots não entenderam. Pergunte de outro jeito ou use uma sugestão.', 4500);
  if (fx.k === 'throw') scene.throwAt(fx.from, fx.to, () => { play('bonk'); if (fx.to === app.view?.me && !scene.puppets.has(fx.to)) toast(`${who(fx.from)?.name} acertou uma bolinha em você!`, 1600); });
  if (fx.k === 'emote') scene.puppets.has(fx.from) ? scene.emote(fx.from, fx.e) : toast(fx.e, 900);
}

// ---------- botões gerais ----------
function drawMic(on) { press($('micBtn'), on); $('micBtn').title = $('micBtn').ariaLabel = on ? 'Desligar voz' : 'Ligar voz'; }
$('micBtn').onclick = async () => {
  if (!app.voice) return;
  try { const on = await app.voice.toggle(); drawMic(on); app.voice.sync(app.view); send({ a: 'mic', on }); } catch { toast('Não consegui usar o microfone. Libere o acesso nas permissões do navegador.'); }
};
const drawSound = (on) => { press($('soundBtn'), on); $('soundBtn').title = $('soundBtn').ariaLabel = on ? 'Desligar som' : 'Ligar som'; };
$('soundBtn').onclick = () => drawSound(toggleSound());
$('menuBtn').onclick = () => $('menu').showModal();
$('menuClose').onclick = () => $('menu').close();
$('leaveBtn').onclick = () => { if (!app.session?.isHost || app.view.players.length < 2 || confirm('Você criou a mesa. Se sair, ela fecha para todo mundo. Sair mesmo?')) leave(); };
for (const b of $('quality').children) {
  press(b, b.dataset.q === quality);
  b.onclick = () => {
    localStorage.setItem('qualidade', b.dataset.q); sessionStorage.removeItem('sem3d');
    // Ligar ou desligar o 3D pede recarregar; a mesa é recuperada sozinha.
    if ((b.dataset.q === 'plano') !== document.body.classList.contains('flat')) return location.reload();
    for (const o of $('quality').children) press(o, o === b);
    scene.setQuality(b.dataset.q);
  };
}
$('homeCards').onclick = $('lobbyCards').onclick = openGallery;
addEventListener('resize', () => app.session && app.view ? render(app.view) : showHome());
addEventListener('pagehide', () => app.session?.peer.destroy());

const invited = location.hash.slice(1).toUpperCase().match(/^[A-Z0-9]{5}$/)?.[0];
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

// ---------- início ----------
$('name').value = profile.name;
drawSound(soundOn()); drawMic(false);
setupLobby(); setupPlay(() => render(app.view)); setupResults();
setupGallery(() => app.session?.refreshCards?.());
for (const [k, id] of Object.entries(SCREENS)) $(id).inert = k !== 'home';
setupHome();
document.body.classList.remove('loading');
document.fonts?.load('900 40px Grandstander').then(() => { scene.refreshCards(); $('board').dataset.key = ''; if (app.view) render(app.view); });
if (invited) {
  $('code').value = invited;
  $('home').classList.add('invited');
  // Voltou de um F5: entra direto no lugar de antes.
  if (sessionStorage.getItem('sala') === invited && profile.name) enter(invited, hasHostSave(invited));
}
