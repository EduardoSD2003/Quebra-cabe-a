// Identidade do jogo: cores dos baralhos e personalidade de cada fantoche.
// Não depende de 3D nem de tela.
import { PACKS } from './packs.js';

const DECK_COLORS = ['#f0a03c', '#ee6352', '#58b368', '#1fa38a', '#4a90d9', '#c97b4a', '#e0559a', '#2fb0c7', '#7a9a3d', '#5b6ee1', '#d8456b', '#8a5cd0', '#d64545', '#d79a1e'];
const byPack = new Map(PACKS.map((p, i) => [p.id, { color: DECK_COLORS[i % DECK_COLORS.length], icon: p.icon, name: p.name }]));
const OWN = { color: '#5f7480', icon: '✏️', name: 'Minhas cartas' };
export const deckOf = (id) => byPack.get(id) || OWN;

// lid: pálpebra em repouso (menor = mais aberta); pupil: tamanho; blink: segundos entre piscadas;
// tempo: ritmo da respiração; idle: gestos que faz sozinho.
export const PROFILES = {
  coelho: { trait: 'Ligeiro e ansioso', lid: -1, pupil: 1.12, blink: 2.2, tempo: 1.35, iris: '#c2476f', idle: ['Jump', 'Wave'] },
  yeti: { trait: 'Coração mole', lid: -.62, pupil: 1.1, blink: 4.2, tempo: .8, iris: '#2f7fb8', idle: ['Wave', 'Yes'] },
  sapo: { trait: 'Zen até demais', lid: -.35, pupil: 1.05, blink: 5, tempo: .7, iris: '#d39a1f', idle: ['Yes'] },
  dino: { trait: 'Barulhento e carinhoso', lid: -.85, pupil: 1, blink: 3.2, tempo: 1.1, iris: '#d8662b', idle: ['Jump', 'Yes'] },
  alien: { trait: 'Curioso sobre tudo', lid: -1.1, pupil: 1.2, blink: 6, tempo: .9, iris: '#7b4fd0', idle: ['Wave', 'No'] },
  monkroose: { trait: 'Palhaço da turma', lid: -.8, pupil: .95, blink: 2.8, tempo: 1.25, iris: '#8a5a2b', idle: ['Wave', 'Jump'] },
  cogumelo: { trait: 'Vive no mundo da lua', lid: -.5, pupil: 1.15, blink: 4.6, tempo: .75, iris: '#23907c', idle: ['Yes'] },
  cacto: { trait: 'Espinhoso por fora', lid: -.45, pupil: .9, blink: 3.6, tempo: .95, iris: '#3b8b46', idle: ['No', 'Wave'] },
  ninja: { trait: 'Desconfia de todo mundo', globe: .3, lid: -.3, pupil: .85, blink: 5.5, tempo: .85, iris: '#3c3f52', idle: ['Punch', 'No'] },
  peixe: { trait: 'Fora d’água, dentro do jogo', lid: -1.15, pupil: .9, blink: 7, tempo: 1.05, iris: '#1f8fa8', idle: ['Jump'] },
  demonio: { trait: 'Adora uma provocação', lid: -.55, pupil: .9, blink: 3, tempo: 1.15, iris: '#c2372e', idle: ['Punch', 'Yes'] },
  orc: { trait: 'Bravo só na aparência', lid: -.5, pupil: 1, blink: 3.8, tempo: .9, iris: '#a8791c', idle: ['Yes', 'Wave'] },
};
