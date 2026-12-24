// Ilustrações das cartas, desenhadas por código numa caixa de 200 × 200.
// Baralho com desenho próprio: Bichos. Nos outros, a figura vira um adesivo
// com contorno e fundo, para todas as cartas parecerem do mesmo jogo.
import { deckOf } from './theme.js';

const EMOJI = '"Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
const INK = '#1d2b33';
let g; // tela atual

const mix = (hex, to, k) => {
  const n = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), a = n(hex), b = n(to);
  return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * k).toString(16).padStart(2, '0')).join('');
};
const path = (d) => new Path2D(d);
const oval = (x, y, rx, ry = rx, rot = 0) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, rot, 0, 7); return p; };
// Forma com volume: luz de cima à esquerda, sombra recortada embaixo à direita.
function form(p, color, depth = 9) {
  g.save();
  g.fillStyle = mix(color, '#3a1d3a', .3); g.fill(p);
  g.clip(p);
  g.translate(-depth * .7, -depth); g.fillStyle = color; g.fill(p);
  g.translate(-depth * 1.5, -depth * 2.1); g.globalAlpha = .32; g.fillStyle = mix(color, '#ffffff', .45); g.fill(p);
  g.restore();
}
const fill = (p, c) => { g.fillStyle = c; g.fill(p); };
const line = (d, c = INK, w = 4) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(path(d)); };
const O = (x, y, rx, ry, c, rot, depth) => form(oval(x, y, rx, ry, rot), c, depth);
const S = (d, c, depth) => form(path(d), c, depth);
const both = (fn) => { fn(1); fn(-1); };
const X = (s, d) => 100 + s * d;
function eyes(y = 98, gap = 27, r = 9) {
  both((s) => { fill(oval(X(s, gap), y, r, r * 1.2), INK); fill(oval(X(s, gap) - r * .3, y - r * .45, r * .36), '#fff'); fill(oval(X(s, gap) + r * .3, y + r * .4, r * .18), '#fff'); });
}
function bigEyes(y, gap, r) { both((s) => { O(X(s, gap), y, r, r, '#fffdf5', 0, 4); fill(oval(X(s, gap) - s * r * .15, y + 1, r * .55), INK); fill(oval(X(s, gap) - s * r * .15 - r * .18, y - r * .2, r * .2), '#fff'); }); }
const cheeks = (y, gap = 44, c = 'rgba(255,110,110,.38)') => both((s) => fill(oval(X(s, gap), y, 10, 7), c));
const smile = (y = 134, w = 13) => line(`M${100 - w} ${y} Q${100 - w / 2} ${y + 10} 100 ${y + 1} Q${100 + w / 2} ${y + 10} ${100 + w} ${y}`);
const nose = (y = 118, w = 10, c = INK) => { fill(oval(100, y, w, w * .7), c); fill(oval(97, y - 2, w * .28, w * .18), 'rgba(255,255,255,.7)'); };

const BEASTS = {
  Cachorro() { O(100, 104, 62, 60, '#e0a45e'); O(100, 128, 34, 27, '#fff1dc', 0, 5); fill(path('M100 48 q16 22 8 56 q-8 8 -16 0 q-8 -34 8 -56'), '#fff1dc'); both((s) => O(X(s, 60), 92, 18, 42, '#8f5a32', s * -.22)); eyes(98); nose(117, 12); smile(131); fill(path('M93 139 q7 5 14 0 v9 q-7 11 -14 0z'), '#f0697b'); },
  Gato() { both((s) => { S(`M${X(s, 58)} 88 L${X(s, 54)} 34 L${X(s, 16)} 60Z`, '#f2a03d'); fill(path(`M${X(s, 50)} 74 L${X(s, 48)} 48 L${X(s, 28)} 62Z`), '#f7c0b0'); }); O(100, 108, 62, 54, '#f2a03d'); for (const [x, h] of [[84, 20], [100, 28], [116, 20]]) line(`M${x} 60 v${h - 6}`, '#c66f1e', 7); O(100, 130, 28, 19, '#fff4e2', 0, 4); eyes(103, 29, 10); fill(path('M92 120 h16 l-8 9z'), '#e96a7b'); smile(131, 11); both((s) => { line(`M${X(s, 38)} 126 l${s * 36} -7`, '#fff', 3); line(`M${X(s, 38)} 134 l${s * 36} 3`, '#fff', 3); }); },
  Elefante() { both((s) => { O(X(s, 60), 92, 36, 46, '#8fa3b8'); fill(oval(X(s, 62), 96, 22, 31), '#e9b4bd'); }); O(100, 92, 46, 50, '#a4b7ca'); S('M80 104 Q78 150 88 172 Q100 188 116 176 Q124 166 114 162 Q104 166 104 150 Q104 128 120 104Z', '#a4b7ca', 6); for (const y of [126, 138, 150]) line(`M${84 + (y - 126) / 8} ${y} h15`, '#8096ac', 3); eyes(88, 25, 8); both((s) => S(`M${X(s, 26)} 120 q${s * 4} 20 ${s * 18} 22 q${s * -2} -14 ${s * -6} -26z`, '#fff8e6', 3)); },
  Leão() { for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; O(100 + Math.cos(a) * 58, 102 + Math.sin(a) * 56, 25, 25, i % 2 ? '#b8622a' : '#c9702f', 0, 5); } both((s) => O(X(s, 42), 62, 14, 14, '#f3b84e', 0, 4)); O(100, 104, 50, 48, '#f6c157'); O(100, 126, 27, 19, '#fff1d3', 0, 4); eyes(98, 23, 8.500); fill(path('M89 112 h22 l-11 12z'), '#7a3a22'); smile(127, 12); },
  Tigre() { both((s) => { O(X(s, 46), 56, 18, 18, '#f18a2f', 0, 5); fill(oval(X(s, 46), 58, 9), '#ffd8b8'); }); O(100, 104, 62, 58, '#f6943a'); both((s) => { O(X(s, 20), 130, 24, 19, '#fff6e8', 0, 4); fill(oval(X(s, 28), 82, 14, 10), '#fff6e8'); for (const [y, l] of [[92, 22], [108, 25], [124, 19]]) line(`M${X(s, 60)} ${y} q${s * -10} 1 ${s * -l} 5`, INK, 7); }); for (const [x, l] of [[84, 14], [100, 22], [116, 14]]) line(`M${x} 50 v${l}`, INK, 7); eyes(98, 27, 9); fill(path('M90 114 h20 l-10 11z'), '#e96a7b'); smile(128, 12); },
  Girafa() { both((s) => { line(`M${X(s, 16)} 56 V28`, '#d99a3a', 8); O(X(s, 16), 26, 8, 8, '#7a4a28', 0, 2); O(X(s, 50), 66, 24, 11, '#e9b24d', s * -.35, 4); }); S('M58 74 Q60 44 100 44 Q140 44 142 74 L132 148 Q124 176 100 176 Q76 176 68 148Z', '#f4c45c'); for (const [x, y, r] of [[84, 62, 9], [118, 66, 11], [74, 92, 8], [128, 96, 8], [100, 82, 7]]) fill(oval(x, y, r, r * .8), '#b9722e'); O(100, 150, 34, 25, '#fbe3b0', 0, 5); eyes(104, 33, 9); both((s) => fill(oval(X(s, 11), 142, 4, 5), '#8a5a35')); line('M84 157 Q100 168 116 157'); },
  Macaco() { both((s) => { O(X(s, 60), 98, 21, 22, '#8a5636', 0, 5); fill(oval(X(s, 60), 99, 12, 13), '#eebf96'); }); O(100, 98, 56, 58, '#8a5636'); both((s) => fill(oval(X(s, 20), 92, 25, 25), '#f3cba4')); O(100, 128, 40, 29, '#f3cba4', 0, 5); eyes(92, 20, 9); both((s) => fill(oval(X(s, 5), 115, 3, 4), '#7a4a30')); line('M78 130 Q100 152 122 130', INK, 5); cheeks(126, 36); },
  Cavalo() { both((s) => S(`M${X(s, 34)} 62 L${X(s, 40)} 24 L${X(s, 14)} 50Z`, '#9a5b34', 4)); S('M60 78 Q62 42 100 42 Q138 42 140 78 L132 140 Q128 178 100 178 Q72 178 68 140Z', '#ab683d'); fill(path('M92 60 h16 l6 70 q-14 12 -28 0z'), '#fff3e0'); O(100, 152, 34, 26, '#d9a27a', 0, 5); S('M84 30 Q100 18 118 30 Q132 50 116 82 Q108 62 100 88 Q96 62 82 76 Q74 48 84 30Z', '#45291b', 5); eyes(104, 32, 9.500); both((s) => fill(oval(X(s, 13), 146, 5, 7), '#6d3f26')); line('M84 164 Q100 172 116 164'); },
  Vaca() { both((s) => { S(`M${X(s, 34)} 56 Q${X(s, 60)} 52 ${X(s, 56)} 26 Q${X(s, 40)} 36 ${X(s, 22)} 48Z`, '#f3e1b9', 4); O(X(s, 64), 78, 24, 13, '#fbf7f0', s * .3, 4); }); S('M54 82 Q56 46 100 46 Q144 46 146 82 L136 138 Q130 164 100 164 Q70 164 64 138Z', '#fdfaf4'); fill(path('M56 80 Q60 50 92 47 Q98 78 78 104 Q60 108 56 80'), '#3d3a40'); O(100, 144, 44, 27, '#f5b0ae', 0, 6); fill(oval(75, 96, 9, 11), '#fff'); eyes(96, 25, 8.500); both((s) => fill(oval(X(s, 17), 139, 6, 8), '#b8616a')); line('M84 156 Q100 164 116 156', '#8d3f4c'); },
  Porco() { both((s) => S(`M${X(s, 56)} 82 Q${X(s, 66)} 44 ${X(s, 54)} 38 Q${X(s, 30)} 42 ${X(s, 20)} 60Z`, '#ee8fa0', 5)); O(100, 108, 64, 57, '#f8aab6'); O(100, 122, 30, 22, '#f08a9c', 0, 5); both((s) => fill(oval(X(s, 11), 122, 5.500, 8), '#b54d63')); eyes(94, 33, 9); cheeks(128, 48); line('M86 151 Q100 160 114 151', '#a83f56'); },
  Ovelha() { for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; O(100 + Math.cos(a) * 50, 94 + Math.sin(a) * 46, 25, 25, '#fbf5e9', 0, 5); } fill(oval(100, 94, 50), '#fbf5e9'); both((s) => O(X(s, 50), 102, 22, 11, '#4b4350', s * .35, 3)); S('M66 92 Q66 66 100 66 Q134 66 134 92 Q134 152 100 154 Q66 152 66 92Z', '#5b5160', 6); for (const x of [78, 94, 110, 124]) O(x, 68, 15, 14, '#fffaf0', 0, 3); both((s) => { fill(oval(X(s, 17), 102, 9, 11), '#fff'); fill(oval(X(s, 15), 104, 5.500, 7), INK); }); fill(path('M92 126 h16 l-8 8z'), '#f0a0ab'); line('M90 139 Q100 146 110 139', '#fff', 3); },
  Coelho() { both((s) => { O(X(s, 24), 48, 17, 44, '#e9e2ee', s * .14, 5); fill(oval(X(s, 24), 50, 8, 32, s * .14), '#f4afbd'); }); O(100, 122, 58, 52, '#f6f1f8'); both((s) => O(X(s, 14), 138, 18, 14, '#fff', 0, 3)); eyes(114, 28, 10); fill(path('M92 127 h16 l-8 8z'), '#ec7f93'); fill(path('M92 146 h16 v14 q-8 5 -16 0z'), '#fff'); line('M100 147 v14', '#d9cfe0', 2.500); cheeks(136, 42); },
  Urso() { both((s) => { O(X(s, 44), 56, 21, 21, '#8b5530', 0, 5); fill(oval(X(s, 44), 58, 11), '#d9a273'); }); O(100, 106, 63, 58, '#a0673c'); O(100, 128, 33, 26, '#e9c196', 0, 5); eyes(98, 29, 8.500); nose(117, 13); line('M100 126 v8'); smile(134, 12); },
  Panda() { both((s) => O(X(s, 46), 54, 21, 21, '#2f323b', 0, 5)); O(100, 106, 64, 58, '#fdfbf6'); both((s) => { O(X(s, 29), 100, 19, 23, '#2f323b', s * .5, 4); fill(oval(X(s, 27), 99, 8, 9), '#fff'); fill(oval(X(s, 26), 100, 5, 6), INK); fill(oval(X(s, 26) - 2, 97, 2), '#fff'); }); nose(123, 11); smile(134, 11); cheeks(134, 44); },
  Coala() { both((s) => { O(X(s, 60), 76, 32, 32, '#93a0ae'); fill(oval(X(s, 60), 80, 19), '#f1ccd4'); }); O(100, 106, 54, 54, '#a9b5c2'); S('M86 98 Q86 84 100 84 Q114 84 114 98 V122 Q114 136 100 136 Q86 136 86 122Z', '#38404c', 5); eyes(98, 31, 8.500); line('M86 144 Q100 153 114 144'); cheeks(128, 38); },
  Sapo() { both((s) => O(X(s, 36), 62, 25, 25, '#5cb04c', 0, 5)); O(100, 114, 68, 50, '#6cc257'); bigEyes(60, 36, 17); fill(path('M52 122 Q100 158 148 122 Q136 158 100 158 Q64 158 52 122'), '#d7f0a4'); line('M50 118 Q100 154 150 118', '#2b6b31', 5); both((s) => fill(oval(X(s, 7), 100, 3, 3), '#2b6b31')); cheeks(118, 54, 'rgba(255,150,90,.45)'); },
  Tartaruga() { both((s) => O(X(s, 46), 154, 17, 13, '#7fc06a', 0, 4)); S('M34 146 Q36 72 100 70 Q164 72 166 146Z', '#3f8f5b'); for (const d of ['M100 82 l20 14 l-6 24 h-28 l-6 -24z', 'M56 104 l18 -4 l8 22 l-10 14 h-24z', 'M144 104 l-18 -4 l-8 22 l10 14 h24z']) S(d, '#6bbd6e', 4); fill(path('M28 142 Q100 156 172 142 v10 Q100 166 28 152z'), '#d9c06a'); O(100, 58, 31, 29, '#8fd07a', 0, 6); eyes(54, 14, 7); line('M88 69 Q100 77 112 69'); },
  Cobra() { line('M40 160 Q40 128 78 136 T138 144 Q166 142 158 118 Q148 98 118 104', '#3d9a56', 30); line('M40 156 Q40 124 78 132 T138 140 Q160 138 154 118 Q146 102 118 104', '#5fc46f', 21); for (const [x, y] of [[50, 140], [76, 133], [104, 139], [132, 142], [152, 126]]) fill(oval(x, y, 6, 5), '#f7d04f'); S('M56 74 Q56 36 100 36 Q144 36 144 74 Q144 114 100 116 Q56 114 56 74Z', '#6fd07c'); eyes(72, 23, 10); both((s) => fill(oval(X(s, 6), 90, 2.500, 3), '#2b6b31')); line('M80 98 Q100 109 120 98', '#2b6b31'); line('M100 105 v16 l-7 9 M100 121 l7 9', '#e5485a', 4); },
  Jacaré() { both((s) => O(X(s, 30), 56, 20, 20, '#4a9650', 0, 5)); S('M50 72 Q100 48 150 72 L140 146 Q132 172 100 172 Q68 172 60 146Z', '#5aaa5b'); bigEyes(55, 30, 13); both((s) => fill(oval(X(s, 14), 144, 5, 4), '#23592e')); line('M62 126 Q100 112 138 126', '#23592e', 4); for (let i = 0; i < 6; i++) fill(path(`M${68 + i * 11} ${122 - Math.sin(i / 5 * 3.14) * 5} h10 l-5 11z`), '#fffdf0'); for (const [x, y] of [[84, 86], [100, 80], [116, 86], [92, 100], [108, 100]]) fill(oval(x, y, 5, 4), '#3b8343'); },
  Tubarão() { S('M100 20 Q118 46 116 66 L84 66 Q84 40 100 20Z', '#5f7f9b', 5); both((s) => S(`M${X(s, 50)} 116 Q${X(s, 86)} 128 ${X(s, 84)} 158 Q${X(s, 62)} 146 ${X(s, 44)} 146Z`, '#5f7f9b', 5)); S('M100 42 Q156 60 152 116 Q146 172 100 176 Q54 172 48 116 Q44 60 100 42Z', '#7296b3'); fill(path('M56 122 Q100 96 144 122 Q138 170 100 174 Q62 170 56 122'), '#f3f7f8'); eyes(92, 32, 8); fill(path('M66 126 Q100 112 134 126 Q126 154 100 154 Q74 154 66 126'), '#7c2b3c'); for (let i = 0; i < 6; i++) { fill(path(`M${71 + i * 10} ${122 - Math.sin(i / 5 * 3.14) * 3} h9 l-4.500 11z`), '#fff'); } both((s) => line(`M${X(s, 34)} 76 l${s * 10} 5`, INK, 4)); },
  Golfinho() { S('M34 128 Q40 64 100 54 Q146 50 164 88 L186 96 Q190 106 164 108 Q138 122 108 118 Q72 116 60 150 Q66 164 80 170 Q56 174 48 160 Q36 172 18 168 Q32 154 34 128Z', '#4fa3d8'); S('M92 58 Q92 32 74 24 Q112 26 122 54Z', '#3f8dc2', 4); fill(path('M74 118 Q104 102 164 106 Q138 122 108 118 Q88 118 74 126'), '#dff2fa'); S('M104 114 Q98 140 118 146 Q126 130 122 114Z', '#3f8dc2', 4); fill(oval(142, 84, 7, 8), INK); fill(oval(140, 81, 2.500), '#fff'); line('M152 100 Q164 104 176 100', '#26638c', 3.500); },
  Baleia() { line('M92 48 Q90 24 72 24 M92 48 Q94 20 112 22', '#8fd8f2', 7); S('M28 112 Q30 58 92 58 Q146 58 156 104 Q172 104 170 80 Q160 74 158 62 Q176 60 180 74 Q188 62 200 66 Q198 82 186 86 Q186 156 104 160 Q30 160 28 112Z', '#3f7fc4'); fill(path('M30 122 Q80 142 150 126 Q132 158 98 158 Q42 156 30 122'), '#dcecf7'); for (const x of [58, 76, 94, 112]) line(`M${x} 139 v13`, '#a9c6de', 3); eyes(0, 0, 0); fill(oval(62, 102, 8, 9), INK); fill(oval(59, 98, 3), '#fff'); line('M34 118 Q46 126 58 122', '#23528a', 4); fill(oval(80, 116, 9, 6), 'rgba(255,130,130,.4)'); },
  Polvo() { for (const [a, b, c] of [[-1, 60, 34], [-1, 36, 46], [-1, 14, 50], [1, 14, 50], [1, 36, 46], [1, 60, 34]]) line(`M${X(a, b * .5)} 112 Q${X(a, b)} 134 ${X(a, b)} ${118 + c} q${a * 5} 12 ${a * 14} 4`, '#d9587a', 17); O(100, 84, 54, 58, '#ee7090'); for (const [x, y, r] of [[72, 52, 6], [88, 42, 4], [130, 58, 5]]) fill(oval(x, y, r), '#f9a8bb'); bigEyes(92, 22, 15); line('M86 118 Q100 130 114 118', '#8f2747'); cheeks(112, 38); },
  Caranguejo() { both((s) => { for (const y of [128, 142, 154]) line(`M${X(s, 40)} ${y - 8} L${X(s, 74)} ${y - 4} L${X(s, 82)} ${y + 14}`, '#c93f35', 7); line(`M${X(s, 48)} 104 Q${X(s, 78)} 98 ${X(s, 72)} 72`, '#c93f35', 11); S(`M${X(s, 72)} 78 Q${X(s, 42)} 66 ${X(s, 54)} 34 L${X(s, 66)} 54 L${X(s, 84)} 32 Q${X(s, 100)} 66 ${X(s, 72)} 78Z`, '#ee5a4c', 5); line(`M${X(s, 18)} 96 V76`, '#c93f35', 7); }); O(100, 126, 58, 40, '#ee5a4c'); bigEyes(70, 18, 14); line('M80 130 Q100 146 120 130', '#7d1f1c', 5); cheeks(128, 38, 'rgba(255,200,120,.6)'); },
  Pinguim() { both((s) => O(X(s, 58), 118, 14, 40, '#2c3f5a', s * -.3, 4)); O(100, 106, 56, 70, '#35496a'); fill(path('M100 74 Q86 52 68 66 Q50 88 62 134 Q74 170 100 170 Q126 170 138 134 Q150 88 132 66 Q114 52 100 74'), '#fffdf6'); eyes(92, 20, 9); S('M86 104 Q100 96 114 104 Q108 120 100 122 Q92 120 86 104Z', '#f7a52c', 4); cheeks(112, 32); both((s) => O(X(s, 24), 174, 18, 9, '#f7a52c', 0, 3)); },
  Coruja() { both((s) => S(`M${X(s, 50)} 70 L${X(s, 52)} 28 L${X(s, 14)} 52Z`, '#7a5136', 4)); O(100, 108, 60, 66, '#96663f'); fill(oval(100, 136, 36, 34), '#e9cfa2'); for (const [x, y] of [[84, 124], [100, 128], [116, 124], [92, 142], [108, 142], [100, 156]]) line(`M${x - 6} ${y} q6 8 12 0`, '#b98650', 4); both((s) => O(X(s, 24), 86, 27, 27, '#f6e3bd', 0, 4)); both((s) => { fill(oval(X(s, 23), 87, 17), '#f7b52f'); fill(oval(X(s, 22), 87, 10), INK); fill(oval(X(s, 22) - 3, 83, 3.500), '#fff'); }); S('M92 98 h16 l-8 18z', '#ee8a2c', 3); both((s) => O(X(s, 56), 122, 14, 36, '#7a5136', s * .12, 4)); },
  Papagaio() { S('M112 134 Q142 160 130 192 Q104 182 94 144Z', '#2f86d1', 4); S('M52 84 Q50 34 100 32 Q148 34 148 88 Q148 158 100 162 Q56 158 52 84Z', '#e5483f'); S('M118 86 Q160 104 146 160 Q116 156 104 118Z', '#3aa35a', 5); fill(path('M130 128 Q148 134 144 158 Q126 154 120 138'), '#ffc83d'); fill(oval(84, 78, 24, 26), '#fff8ec'); fill(oval(86, 74, 9, 10), INK); fill(oval(83, 70, 3), '#fff'); S('M66 76 Q30 76 32 108 Q34 118 44 122 Q42 104 66 102Z', '#3a3f4a', 5); for (const [x, h] of [[88, 20], [100, 14], [112, 22]]) line(`M100 38 Q${x} 28 ${x} ${h}`, '#ffc83d', 7); },
  Galinha() { for (const [x, y] of [[82, 40], [100, 32], [118, 40]]) O(x, y, 13, 15, '#e5483f', 0, 3); both((s) => O(X(s, 60), 128, 18, 32, '#eadfcb', s * -.3, 5)); O(100, 108, 58, 64, '#fffaf0'); eyes(90, 25, 9); S('M80 104 Q100 92 120 104 Q112 122 100 124 Q88 122 80 104Z', '#f7a52c', 4); both((s) => O(X(s, 8), 134, 9, 14, '#e5483f', 0, 3)); cheeks(114, 40); },
  Pato() { both((s) => O(X(s, 54), 140, 18, 28, '#f1b521', s * -.45, 5)); O(100, 144, 50, 38, '#ffcf3d'); O(100, 82, 50, 48, '#ffd84f'); line('M100 36 q-4 -16 10 -18 M100 36 q8 -12 18 -6', '#f1b521', 6); eyes(76, 25, 9); S('M66 94 Q100 80 134 94 Q140 108 124 112 Q100 122 76 112 Q60 108 66 94Z', '#f28a24', 5); line('M72 102 Q100 112 128 102', '#b75a10', 3.500); cheeks(92, 42); },
  Borboleta() { both((s) => { S(`M${X(s, 6)} 92 Q${X(s, 40)} 20 ${X(s, 84)} 44 Q${X(s, 96)} 92 ${X(s, 8)} 108Z`, '#5b7be0'); S(`M${X(s, 6)} 106 Q${X(s, 74)} 104 ${X(s, 68)} 144 Q${X(s, 44)} 180 ${X(s, 6)} 126Z`, '#ee7bb0', 7); fill(oval(X(s, 56), 66, 14, 13), '#ffd45a'); fill(oval(X(s, 42), 136, 10, 11), '#fff0c9'); fill(oval(X(s, 74), 86, 6), '#fff'); line(`M${X(s, 4)} 62 Q${X(s, 12)} 36 ${X(s, 28)} 32`, INK, 4); fill(oval(X(s, 29), 31, 5), INK); }); S('M88 76 Q88 58 100 58 Q112 58 112 76 L108 148 Q100 160 92 148Z', '#4a3550', 4); both((s) => { fill(oval(X(s, 5), 72, 4), '#fff'); fill(oval(X(s, 5), 73, 2.200), INK); }); },
  Abelha() { both((s) => { g.globalAlpha = .85; O(X(s, 50), 62, 36, 25, '#d6f0fb', s * -.45, 5); g.globalAlpha = 1; }); S('M100 60 Q154 64 152 114 Q146 158 100 176 Q54 158 48 114 Q46 64 100 60Z', '#ffc83d'); g.save(); g.clip(path('M100 60 Q154 64 152 114 Q146 158 100 176 Q54 158 48 114 Q46 64 100 60Z')); fill(path('M40 118 Q100 134 160 118 v18 Q100 152 40 136z'), '#3a2c33'); fill(path('M50 152 Q100 164 150 152 v14 H50z'), '#3a2c33'); g.restore(); eyes(92, 23, 10); smile(108, 9); cheeks(106, 38); both((s) => { line(`M${X(s, 14)} 62 Q${X(s, 18)} 38 ${X(s, 32)} 36`, INK, 4); fill(oval(X(s, 33), 35, 6), INK); }); },
  Formiga() { both((s) => { for (const [y, e] of [[122, 108], [136, 140], [150, 170]]) line(`M${X(s, 12)} ${y} L${X(s, 52)} ${(y + e) / 2 - 6} L${X(s, 66)} ${e}`, '#7a2f25', 6); line(`M${X(s, 18)} 48 Q${X(s, 24)} 22 ${X(s, 48)} 22`, '#7a2f25', 5); fill(oval(X(s, 49), 22, 5), '#7a2f25'); }); O(100, 164, 32, 27, '#a8432f', 0, 6); O(100, 130, 21, 18, '#bd5038', 0, 4); O(100, 78, 48, 42, '#cf5f43'); bigEyes(76, 21, 15); line('M86 102 Q100 112 114 102', '#5e1f18'); },
  Morcego() { both((s) => { S(`M${X(s, 26)} 96 Q${X(s, 50)} 40 ${X(s, 96)} 62 Q${X(s, 98)} 92 ${X(s, 90)} 124 Q${X(s, 78)} 106 ${X(s, 66)} 130 Q${X(s, 50)} 112 ${X(s, 34)} 136Z`, '#5d4a80', 6); S(`M${X(s, 38)} 76 L${X(s, 42)} 26 L${X(s, 8)} 54Z`, '#7a63a4', 4); fill(path(`M${X(s, 33)} 64 L${X(s, 36)} 42 L${X(s, 19)} 56Z`), '#efaec4'); }); O(100, 104, 44, 48, '#8a72b6'); bigEyes(96, 18, 13); nose(114, 6, '#4b3a68'); line('M84 124 Q100 134 116 124'); both((s) => fill(path(`M${X(s, 8) - 4} 128 h8 l-4 10z`), '#fff')); },
  Rato() { both((s) => { O(X(s, 46), 58, 32, 32, '#9aa0ac'); fill(oval(X(s, 46), 61, 20), '#f2b9c4'); }); S('M50 98 Q52 60 100 60 Q148 60 150 98 Q146 146 100 166 Q54 146 50 98Z', '#b1b7c2'); eyes(104, 25, 9.500); O(100, 144, 11, 9, '#ee7f94', 0, 2); both((s) => { line(`M${X(s, 22)} 140 l${s * 36} -8`, '#6d7380', 2.500); line(`M${X(s, 22)} 147 l${s * 34} 6`, '#6d7380', 2.500); }); fill(path('M93 160 h14 v13 h-14z'), '#fffdf2'); line('M100 160 v12', '#cfc9b8', 2); },
  Raposa() { both((s) => { S(`M${X(s, 62)} 86 L${X(s, 58)} 24 L${X(s, 16)} 58Z`, '#e8702a', 5); fill(path(`M${X(s, 54)} 68 L${X(s, 52)} 40 L${X(s, 30)} 58Z`), '#3f2a2a'); }); S('M36 92 Q50 52 100 52 Q150 52 164 92 Q140 146 100 168 Q60 146 36 92Z', '#f08237'); both((s) => fill(path(`M100 164 Q${X(s, 4)} 118 ${X(s, 30)} 108 Q${X(s, 52)} 104 ${X(s, 62)} 96 Q${X(s, 42)} 144 100 168`), '#fff6ea')); eyes(100, 29, 9); nose(158, 10); },
  Preguiça() { O(100, 104, 64, 62, '#a58763'); O(100, 108, 48, 44, '#f0dcb8', 0, 5); both((s) => { S(`M${X(s, 12)} 92 Q${X(s, 34)} 78 ${X(s, 50)} 116 Q${X(s, 36)} 122 ${X(s, 14)} 108Z`, '#7a5a3e', 4); fill(oval(X(s, 25), 100, 7.500, 7), INK); fill(oval(X(s, 23), 98, 2.500), '#fff'); }); nose(118, 11, '#4a352a'); line('M78 130 Q100 150 122 130', '#4a352a', 5); for (const [x, y] of [[84, 46], [100, 40], [116, 46]]) line(`M100 58 Q${x} 50 ${x} ${y - 6}`, '#8a6c4a', 7); },
};

function backdrop(color) {
  const sky = g.createLinearGradient(0, 0, 0, 200);
  sky.addColorStop(0, mix(color, '#ffffff', .72)); sky.addColorStop(1, mix(color, '#ffffff', .42));
  g.fillStyle = sky; g.fillRect(-20, 0, 240, 200);
  fill(oval(100, 104, 86), mix(color, '#ffffff', .82));
  fill(path('M-20 158 Q40 132 104 154 T220 144 V200 H-20Z'), mix(color, '#ffffff', .22));
  fill(path('M-20 178 Q60 160 130 176 T220 170 V200 H-20Z'), mix(color, '#ffffff', .05));
}

// Contorno branco de adesivo em volta da figura.
function sticker(emoji) {
  const px = Math.max(1, Math.abs(g.getTransform().a)), n = Math.ceil(200 * px), c = document.createElement('canvas');
  c.width = c.height = n;
  const k = c.getContext('2d');
  k.scale(px, px); k.font = `128px ${EMOJI}`; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(emoji, 100, 108);
  const white = document.createElement('canvas'); white.width = white.height = n;
  const w = white.getContext('2d'); w.drawImage(c, 0, 0); w.globalCompositeOperation = 'source-in'; w.fillStyle = '#fffdf7'; w.fillRect(0, 0, n, n);
  g.globalAlpha = .16; for (let i = 0; i < 8; i++) g.drawImage(white, 6 + Math.cos(i * .785) * 6, 9 + Math.sin(i * .785) * 6, 200, 200); g.globalAlpha = 1;
  for (let i = 0; i < 18; i++) g.drawImage(white, Math.cos(i * .349) * 6.500, Math.sin(i * .349) * 6.500, 200, 200);
  g.drawImage(c, 0, 0, 200, 200);
}

// Desenha a figura (com fundo) num retângulo da tela dada.
export function drawArt(ctx, card, x, y, w, h, picture) {
  g = ctx;
  const { color } = deckOf(card.p), k = Math.max(w / 200, h / 200);
  g.save();
  g.beginPath(); g.rect(x, y, w, h); g.clip();
  if (picture) { const s = Math.max(w / picture.width, h / picture.height); g.drawImage(picture, x + (w - picture.width * s) / 2, y + (h - picture.height * s) / 2, picture.width * s, picture.height * s); g.restore(); return; }
  g.translate(x + w / 2 - 100 * k, y + h / 2 - 100 * k); g.scale(k, k);
  backdrop(color);
  const own = card.p === 'animais' && BEASTS[card.n];
  if (own) { g.fillStyle = 'rgba(40,30,60,.16)'; g.fill(oval(100, 178, 52, 9)); g.translate(8, 8); g.scale(.92, .92); own(); } else if (card.e) sticker(card.e);
  g.restore();
}
export const isDrawn = (card) => card.p === 'animais' && !!BEASTS[card.n];

// A mesma figura para usar na página.
export function artCanvas(card, size = 120) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  drawArt(c.getContext('2d'), card, 0, 0, size, size);
  return c;
}
