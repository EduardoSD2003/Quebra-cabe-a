// Galeria: todas as cartas por baralho e o formulário de carta nova.
import { PACKS } from './packs.js';
import { BANK } from './questions.js';
import { CHOICES, myCards, saveCard, removeCard, shrinkImage } from './cards.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const fold = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

let filter = null, editing = null, image = null, onChange = () => {};

function draw() {
  const mine = myCards(), find = fold($('gFind').value.trim());
  const packs = CHOICES.map((p) => ({ ...p, cards: [...mine.filter((c) => c.p === p.id), ...(PACKS.find((x) => x.id === p.id)?.cards || [])] }));
  $('gCount').textContent = `${packs.reduce((n, p) => n + p.cards.length, 0)} cartas, ${mine.length} ${mine.length === 1 ? 'criada' : 'criadas'} por você`;
  $('gPacks').replaceChildren(...[{ id: null, icon: '🃏', name: 'Todas' }, ...packs].map((p) => {
    const b = el('button', { type: 'button', textContent: `${p.icon} ${p.name}`, onclick: () => { filter = p.id; draw(); $('gList').scrollTop = 0; } });
    b.setAttribute('aria-pressed', String(filter === p.id));
    return b;
  }));
  const shown = packs.filter((p) => !filter || p.id === filter).map((p) => ({ ...p, cards: p.cards.filter((c) => fold(c.n).includes(find)) })).filter((p) => p.cards.length);
  $('gList').replaceChildren(...shown.flatMap((p) => [
    el('h3', { textContent: `${p.icon} ${p.name} (${p.cards.length})` }),
    el('div', { className: 'gGrid' }, ...p.cards.map((c) => c.id
      ? el('button', { type: 'button', className: 'card own', title: 'Editar esta carta', onclick: () => edit(c) }, el('img', { src: c.img, alt: '' }), c.n)
      : el('div', { className: 'card' }, el('span', { textContent: c.e }), c.n))),
  ]));
  if (!shown.length) $('gList').append(el('p', { className: 'hint', textContent: find ? 'Nenhuma carta com esse nome.' : 'Nenhuma carta aqui ainda. Crie a primeira!' }));
}

function drawFacts(keep = []) {
  const bank = BANK[$('cPack').value] || [];
  $('cFactsBox').hidden = !bank.length;
  $('cFacts').replaceChildren(...bank.map((x, i) => el('label', {}, el('input', { type: 'checkbox', value: i, checked: keep.includes(i) }), x.q)));
}

function edit(card) {
  editing = card || null;
  image = card?.img || null;
  $('cardForm').hidden = false;
  $('cTitle').textContent = card ? 'Editar carta' : 'Nova carta';
  $('cName').value = card?.n || '';
  $('cPack').value = card?.p || filter || 'custom';
  $('cFile').value = '';
  $('cError').textContent = '';
  $('cDelete').hidden = !card;
  $('cDelete').textContent = 'Excluir';
  drawFacts(card?.y);
  preview();
  $('cardForm').scrollIntoView({ block: 'nearest' });
  $('cName').focus();
}
function preview() {
  $('cPreview').replaceChildren(...(image ? [el('img', { src: image, alt: '' })] : [el('span', { textContent: '🖼️' })]), $('cName').value.trim() || 'Nome');
}
function closeForm() { $('cardForm').hidden = true; editing = image = null; }
function changed() { closeForm(); draw(); onChange(); }

export function setupGallery(cb) {
  onChange = cb;
  $('cPack').replaceChildren(...CHOICES.map((p) => el('option', { value: p.id, textContent: `${p.icon} ${p.name}` })));
  $('gFind').oninput = draw;
  $('gNew').onclick = () => edit(null);
  $('gClose').onclick = () => $('gallery').close();
  $('cCancel').onclick = closeForm;
  $('cName').oninput = preview;
  $('cPack').onchange = () => drawFacts();
  $('cFile').onchange = async () => {
    const file = $('cFile').files[0];
    if (!file) return;
    $('cError').textContent = '';
    try { image = await shrinkImage(file); preview(); } catch { $('cFile').value = ''; $('cError').textContent = 'Não consegui abrir essa imagem. Tente um arquivo JPG, PNG ou WebP.'; }
  };
  $('cardForm').onsubmit = (e) => {
    e.preventDefault();
    const n = $('cName').value.replace(/\s+/g, ' ').trim(), p = $('cPack').value;
    const fail = (msg) => { $('cError').textContent = msg; };
    if (!n) return fail('Escreva o nome da carta.');
    if (!image) return fail('Escolha uma imagem.');
    const same = [...myCards().filter((c) => c.id !== editing?.id && c.p === p), ...(PACKS.find((x) => x.id === p)?.cards || [])];
    if (same.some((c) => fold(c.n) === fold(n))) return fail('Esse baralho já tem uma carta com esse nome.');
    const y = [...$('cFacts').querySelectorAll('input:checked')].map((i) => +i.value);
    try { saveCard({ id: editing?.id, n, p, img: image, y }); } catch { return fail('Acabou o espaço neste navegador. Exclua alguma carta antes.'); }
    filter = p; $('gFind').value = '';
    changed();
  };
  $('cDelete').onclick = () => {
    if ($('cDelete').textContent === 'Excluir') { $('cDelete').textContent = 'Excluir mesmo?'; return; }
    removeCard(editing.id);
    changed();
  };
}
export function openGallery() { closeForm(); draw(); $('gallery').showModal(); }
