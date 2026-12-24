// Cartas criadas pela pessoa (ficam neste navegador) e imagens recebidas do anfitrião.
import { PACKS } from './packs.js';

const KEY = 'minhasCartas';
const OK_IMAGE = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/;
export const MAX_IMAGE = 80000;
export const CHOICES = [...PACKS.map(({ id, icon, name }) => ({ id, icon, name })), { id: 'custom', icon: '✏️', name: 'Minhas cartas' }];

const received = new Map(); // id -> imagem de cartas de outra pessoa
let mine = [];
try { mine = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { /* começa vazio */ }

export const myCards = () => mine;
// Formato usado no jogo: sem a imagem, que viaja separada.
export const gameCards = () => mine.map(({ id, n, p, y }) => ({ e: '', n, p, i: id, ...(y?.length ? { y } : {}) }));
export const imageOf = (id) => received.get(id) || mine.find((c) => c.id === id)?.img || '';
export function receiveImage(id, data) {
  if (typeof id === 'string' && typeof data === 'string' && data.length <= MAX_IMAGE && OK_IMAGE.test(data)) received.set(id, data);
}

function store(next) {
  localStorage.setItem(KEY, JSON.stringify(next)); // estoura aqui se faltar espaço
  mine = next;
}
export function saveCard(card) {
  const id = card.id || 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const next = { ...card, id };
  store(mine.some((c) => c.id === id) ? mine.map((c) => c.id === id ? next : c) : [...mine, next]);
}
export const removeCard = (id) => store(mine.filter((c) => c.id !== id));

// Recorta no centro e reduz, para caber no navegador e viajar rápido.
export async function shrinkImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    if (!side) throw new Error('imagem sem tamanho');
    const c = document.createElement('canvas');
    c.width = c.height = 240;
    const g = c.getContext('2d');
    g.fillStyle = '#fff4dc'; g.fillRect(0, 0, 240, 240);
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 240, 240);
    for (const q of [.85, .7, .5]) {
      const data = c.toDataURL('image/webp', q);
      if (data.length <= MAX_IMAGE) return data;
    }
    return c.toDataURL('image/jpeg', .5);
  } finally { URL.revokeObjectURL(url); }
}
