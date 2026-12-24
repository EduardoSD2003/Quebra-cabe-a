// Atalhos de tela e o estado que as telas compartilham.
import { deckOf } from './theme.js';
import { artCanvas } from './art.js';
import { imageOf } from './cards.js';

export const app = { session: null, voice: null, view: null, prev: null, scene: null, profile: null };
export const send = (m) => app.session?.send(m);
export const $ = (id) => document.getElementById(id);
export const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
export const press = (b, on) => b.setAttribute('aria-pressed', String(on));
export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
export const list = (names) => new Intl.ListFormat('pt-BR').format(names);
export const small = () => innerWidth <= 860;
export const plain = (name) => name.replace(' 🤖', ''); // onde já está escrito "Bot" ou falta espaço

export function icon(name) {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), u = document.createElementNS(NS, 'use');
  u.setAttribute('href', '#i-' + name); s.setAttribute('class', 'ico'); s.setAttribute('aria-hidden', 'true'); s.append(u);
  return s;
}
export function avatar(look, cls = '') {
  const a = el('span', { className: 'avatar ' + cls }, el('img', { src: `img/${look.type}.webp`, alt: '', width: 96, height: 96, decoding: 'async' }));
  a.style.setProperty('--c', look.color);
  return a;
}
// Frente da carta em HTML: galeria e modo sem 3D.
export function cardFace(card) {
  const art = card.img || card.i ? el('img', { src: card.img || imageOf(card.i), alt: '' }) : card.e ? artCanvas(card, 132) : null;
  const f = el('span', { className: 'face' + (art ? '' : ' words') }, ...(art ? [art] : []), el('b', { textContent: card.n }));
  f.style.setProperty('--deck', deckOf(card.p).color);
  return f;
}

let status = null;
export function toast(msg, ms = 3500) {
  $('toast').textContent = msg || '';
  clearTimeout(toast.t);
  if (msg && ms) toast.t = setTimeout(() => { $('toast').textContent = status || ''; }, ms);
}
export function setStatus(s) { status = s; toast(s, 0); }
