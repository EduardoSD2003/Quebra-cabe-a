// Peças comuns das cenas: texturas em canvas, a face da carta, materiais e formas.
import * as THREE from 'three';

export const flat = (color, roughness = .6) => new THREE.MeshStandardMaterial({ color, roughness });

export function mesh(geo, mat, parent, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}

export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function cardTexture(card, picture, tan) {
  return canvasTexture(320, 420, (g, w, h) => {
    g.fillStyle = tan ? '#d9a868' : '#fff4dc'; g.fillRect(0, 0, w, h);
    g.strokeStyle = tan ? '#8f6030' : '#c63d2f'; g.lineWidth = 14; g.strokeRect(16, 16, w - 32, h - 32);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#2b1c12';
    if (!card) { g.font = '800 250px Grandstander, sans-serif'; g.fillText('?', w / 2, h / 2 + 18); return; }
    if (card.e) { g.font = '165px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif'; g.fillText(card.e, w / 2, 155); }
    if (card.i && picture) { g.save(); g.beginPath(); g.roundRect(56, 36, 208, 208, 18); g.clip(); g.drawImage(picture, 56, 36, 208, 208); g.restore(); }
    const art = card.e || card.i;
    // Diminui a letra até o nome caber.
    for (let size = 58; size > 18; size -= 4) {
      g.font = `800 ${size}px Grandstander, sans-serif`;
      const rows = [''];
      for (const word of card.n.split(' ')) {
        const next = (rows[rows.length - 1] + ' ' + word).trim();
        if (rows[rows.length - 1] && g.measureText(next).width > w - 60) rows.push(word); else rows[rows.length - 1] = next;
      }
      if (rows.length > (art ? 3 : 5) || rows.some((r) => g.measureText(r).width > w - 60) || rows.length * size > (art ? 140 : 320)) if (size > 22) continue;
      rows.forEach((r, i) => g.fillText(r, w / 2, (art ? 318 : h / 2) + (i - (rows.length - 1) / 2) * size));
      break;
    }
  });
}
