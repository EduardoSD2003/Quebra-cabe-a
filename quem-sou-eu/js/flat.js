// A mesa sem 3D, em HTML: usada quando o navegador não oferece WebGL
// ou quando a pessoa escolhe "Sem 3D". Tem os mesmos métodos de Scene.
import { avatar, cardFace, el } from './dom.js';

export class FlatScene {
  constructor(canvas, labels) {
    canvas.hidden = true;
    this.labels = labels;
    this.puppets = new Map();
    this.focus = null;
    this.onTag = () => {};
    this.getLevels = () => ({});
    this.rack = {
      deal: (cards, buttons) => { this.spots = buttons; cards.forEach((c, i) => buttons[i].replaceChildren(cardFace(c))); },
      state: (down, mine) => this.spots?.forEach((b, i) => b.classList.toggle('mine', i === mine)),
    };
    setInterval(() => { const l = this.getLevels(); for (const [id, t] of this.puppets) t.classList.toggle('talking', (l[id] || 0) > .12); }, 150);
  }

  set(people, { mode } = {}) {
    this.labels.className = 'flat-' + mode;
    this.puppets = new Map(people.map((d) => {
      const t = el('button', { type: 'button', className: ['seat', d.turn && 'turn', d.off && 'off', d.host && 'host'].filter(Boolean).join(' '), title: d.title || '', onclick: () => this.onTag(d.id) },
        el('span', { className: 'flatCard' }, ...(d.cardKey != null ? [d.card ? cardFace(d.card) : el('span', { className: 'face words' }, el('b', { textContent: '?' }))] : [])),
        avatar(d.look), el('b', { textContent: (d.crown ? '👑 ' : '') + d.name }));
      if (d.sub && !d.card) t.append(el('small', { textContent: d.sub }));
      if (d.bubble) t.append(el('span', { className: 'bubble ' + d.bubble.cls, textContent: d.bubble.text }));
      return [d.id, t];
    }));
    this.labels.replaceChildren(...this.puppets.values());
  }
  flash(id, cls) { const t = this.puppets.get(id); if (t) { t.classList.add(cls); setTimeout(() => t.classList.remove(cls), 1200); } }
  emote(id, e) { const b = el('span', { className: 'bubble emote', textContent: e }); this.puppets.get(id)?.append(b); setTimeout(() => b.remove(), 2000); }
  throwAt(from, to, onHit) { setTimeout(() => { this.flash(to, 'shake'); onHit?.(); }, 300); }
  confetti(id) { this.flash(id, 'hop'); }
  pop(id) { this.flash(id, 'shake'); }
  suspense(id) { this.flash(id, 'shake'); }
  setQuality() {}
  refreshCards() {}
}
