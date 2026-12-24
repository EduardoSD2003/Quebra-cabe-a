// Tela inicial: nome, código e a escolha do fantoche.
import { LOOKS, COLORS } from './packs.js';
import { PROFILES } from './theme.js';
import { $, app, avatar, el, press, small } from './dom.js';

export function showHome() {
  app.scene.focus = null;
  app.scene.set([{ id: 'me', look: app.profile, name: '', noTag: true, cardKey: 'q', card: null }], { mode: 'home', cover: small() ? $('chooser') : $('homeMenu'), top: small() ? 58 : 0, foot: small() ? 0 : $('chooser').offsetHeight });
}

function draw() {
  const { profile } = app, i = LOOKS.findIndex((l) => l.id === profile.type);
  $('lookName').textContent = LOOKS[i].name;
  $('lookTrait').textContent = PROFILES[profile.type].trait;
  [...$('looks').children].forEach((b, k) => press(b, k === i));
  [...$('colors').children].forEach((b, k) => press(b, COLORS[k] === profile.color));
  const on = $('looks').children[i];
  $('looks').scrollTo({ left: on.offsetLeft - $('looks').clientWidth / 2 + on.offsetWidth / 2, behavior: 'smooth' });
  showHome();
}

export function setupHome() {
  const { profile } = app;
  $('looks').replaceChildren(...LOOKS.map((l) => el('button', { type: 'button', title: l.name, ariaLabel: l.name, onclick: () => { profile.type = l.id; draw(); } }, avatar({ type: l.id, color: 'transparent' }))));
  $('colors').replaceChildren(...COLORS.map((c, i) => {
    const b = el('button', { type: 'button', ariaLabel: 'Cor ' + (i + 1), onclick: () => { profile.color = c; draw(); } });
    b.style.setProperty('--c', c);
    return b;
  }));
  const step = (d) => { const i = LOOKS.findIndex((l) => l.id === profile.type); profile.type = LOOKS[(i + d + LOOKS.length) % LOOKS.length].id; draw(); };
  $('lookPrev').onclick = () => step(-1);
  $('lookNext').onclick = () => step(1);
  draw();
}
