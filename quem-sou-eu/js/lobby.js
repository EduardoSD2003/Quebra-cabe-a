// Sala de espera: convite, lugares na mesa e regras da partida.
import { PACKS } from './packs.js';
import { deckOf } from './theme.js';
import { MIN_CUSTOM } from './game.js';
import { $, app, avatar, el, icon, plain, press, send, toast } from './dom.js';

const SEATS = 8;
const TIMES = [[0, 'Livre'], [30, '30 s'], [60, '1 min'], [90, '1:30'], [120, '2 min']];
const ROUNDS = [1, 2, 3, 4, 5, 7, 10];

const options = (box, values, now, key) => box.replaceChildren(...values.map(([v, label]) => {
  const b = el('button', { type: 'button', textContent: label, onclick: () => send({ a: 'settings', settings: { [key]: v } }) });
  press(b, v === now);
  return b;
}));

export function renderLobby(v, host) {
  $('roomCode').textContent = app.session.code;
  const seats = v.players.map((p) => {
    const li = el('li', { className: p.connected ? '' : 'gone' }, avatar(p.look), el('b', { textContent: plain(p.name) }), el('small', { textContent: !p.connected ? 'Caiu' : p.id === v.host ? 'Anfitrião' : p.bot ? 'Bot' : p.id === v.me ? 'Você' : 'Pronto' }));
    if (p.id === v.host) li.append(el('i', { className: 'crown', title: 'Anfitrião' }, icon('crown')));
    if (host && p.id !== v.me) li.append(el('button', { type: 'button', className: 'x', title: `Tirar ${p.name}`, ariaLabel: `Tirar ${p.name}`, onclick: () => send({ a: 'kick', id: p.id }) }, icon('x')));
    return li;
  });
  // Os lugares só são refeitos quando algo mudou, para a entrada animar uma vez.
  const key = JSON.stringify([host, v.players.map((p) => [p.id, p.name, p.connected, p.look])]);
  if ($('playerList').dataset.key !== key) {
    const before = new Set(($('playerList').dataset.ids || '').split());
    $('playerList').dataset.key = key;
    $('playerList').dataset.ids = v.players.map((p) => p.id).join(' ');
    seats.forEach((li, i) => li.classList.toggle('new', !before.has(v.players[i].id) && !($('playerList').dataset.seen || '').split(' ').includes(v.players[i].id)));
    $('playerList').dataset.seen = $('playerList').dataset.ids;
    $('playerList').replaceChildren(...seats, ...Array.from({ length: SEATS - seats.length }, () => el('li', { className: 'empty' }, el('span', { className: 'avatar' }), el('small', { textContent: 'Livre' }))));
  }
  $('seatCount').textContent = `${v.players.length} de ${SEATS}`;
  $('lobbyCards').hidden = !host;
  if (!host && $('gallery').open) $('gallery').close();
  $('botBtn').hidden = !host || v.players.length >= SEATS;
  $('settings').disabled = !host;
  const s = v.settings;
  $('packs').replaceChildren(...[...PACKS, { id: 'custom' }].map(({ id }) => {
    const d = deckOf(id), on = s.packs.includes(id);
    const b = el('button', { type: 'button', className: 'deck', onclick: () => send({ a: 'settings', settings: { packs: on ? s.packs.filter((x) => x !== id) : [...s.packs, id] } }) }, el('i', { textContent: d.icon }), d.name);
    b.style.setProperty('--deck', d.color);
    press(b, on);
    return b;
  }));
  $('customBox').hidden = !(host && s.packs.includes('custom'));
  if (document.activeElement !== $('custom') && host) $('custom').value = s.custom.join('\n') || localStorage.getItem('cartas') || '';
  options($('turnSec'), TIMES, s.turnSec, 'turnSec');
  options($('rounds'), ROUNDS.map((n) => [n, String(n)]), s.rounds, 'rounds');
  $('startBtn').hidden = !host;
  $('startBtn').disabled = !!v.blocked;
  $('lobbyHint').textContent = host ? v.blocked || '' : 'Esperando o anfitrião começar.';
}

function saveCustom() {
  if ($('customBox').hidden) return;
  localStorage.setItem('cartas', $('custom').value);
  send({ a: 'settings', settings: { custom: $('custom').value.split('\n') } });
}

export function setupLobby() {
  $('botBtn').onclick = () => send({ a: 'addBot' });
  $('startBtn').onclick = () => { saveCustom(); send({ a: 'start' }); };
  $('custom').oninput = () => { clearTimeout(saveCustom.t); saveCustom.t = setTimeout(saveCustom, 400); };
  $('customLabel').textContent = `Suas cartas, uma por linha (mínimo ${MIN_CUSTOM})`;
  $('copyBtn').onclick = async () => {
    const url = location.origin + location.pathname + '#' + app.session.code;
    try { await navigator.clipboard.writeText(url); toast('Convite copiado. É só colar para os amigos!'); } catch { prompt('Copie o convite:', url); }
  };
}
