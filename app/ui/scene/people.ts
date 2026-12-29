import type * as T from 'three';
import { contactShadow } from './materials';

// Personajes de LSTR LAB: figuras estilizadas premium (low poly semirrealista) generadas por código.
// Cada persona es una malla con esqueleto (una llamada de dibujo por nivel de detalle) con color, rugosidad,
// metal y "realce" por vértice. Tres niveles: lejos (fachada), media (vista de planta) y alta (vista de objeto),
// esta última construida solo cuando la cámara se acerca. Escala: 1 unidad = 1,75 m; una persona mide ~1.

type Three = typeof import('three');
type Merge = (g: T.BufferGeometry[], groups?: boolean) => T.BufferGeometry | null;
type V3 = [number, number, number];

export type Hair = 'fadeLow' | 'fadeMid' | 'textured' | 'curly' | 'afro' | 'wavy' | 'slick' | 'bob' | 'ponytail' | 'bun' | 'long' | 'shaved';
export type Beard = 'none' | 'stubble' | 'mustache' | 'short' | 'full';
export type Top = 'tee' | 'oversized' | 'shirt' | 'hoodie' | 'knit' | 'turtle' | 'tech' | 'blazer' | 'jersey';
export type Bottom = 'straight' | 'pleated' | 'wide' | 'jogger' | 'jeans';
export type Shoe = 'sneaker' | 'leather' | 'boot';
export type Acc = 'glasses' | 'watch' | 'headphones' | 'neckphones' | 'gaming' | 'badge' | 'earrings' | 'cap';
export type Look = {
  sex: 'm' | 'f';
  skin: string;
  h: number; // estatura relativa (0,94-1,05)
  build: number; // -1 delgado … 1 corpulento
  hair: Hair;
  hairCol: string;
  beard: Beard;
  iris: string;
  smile: number; // 0 neutro … 1 sonrisa amable
  face: number; // semilla de rasgos
  top: Top;
  topCol: string;
  accent?: string;
  bottom: Bottom;
  botCol: string;
  shoe: Shoe;
  shoeCol: string;
  sole?: string;
  acc?: Acc[];
  accCol?: string;
};

// Reparto estable: cada identificador conserva cara, pelo, ropa y accesorios entre visitas.
const SK = ['#f0c8a8', '#e2b08a', '#c99067', '#a87250', '#8a5a3c', '#6e4430', '#55342a'];
const HC = { black: '#141316', dark: '#2b1d16', brown: '#4a3223', chestnut: '#6e432a', auburn: '#7d3a22', dblonde: '#9c7a52', blonde: '#c9a56f', gray: '#9a958f' };
const IR = { brown: '#4a2f1f', dark: '#2a1a12', hazel: '#6b5a2e', green: '#4f6b4a', blue: '#4d6a86', gray: '#6d7a80' };
const RED = '#a3162c';
const NAVY = '#1d2433';
export const CAST: Record<string, Look> = {
  host: { sex: 'm', skin: '#b07a55', h: 1.01, build: 0.2, hair: 'fadeLow', hairCol: '#1a1412', beard: 'short', iris: IR.brown, smile: 0.55, face: 3, top: 'turtle', topCol: '#1d1e22', bottom: 'pleated', botCol: '#34373d', shoe: 'leather', shoeCol: '#1f1814', acc: ['watch', 'badge'], accCol: '#c9ccd1' },
  visitor: { sex: 'f', skin: SK[5], h: 0.97, build: -0.2, hair: 'afro', hairCol: HC.black, beard: 'none', iris: IR.dark, smile: 0.3, face: 11, top: 'tech', topCol: '#c2492b', bottom: 'wide', botCol: '#3b4558', shoe: 'boot', shoeCol: '#2a2622', acc: ['earrings'], accCol: '#d8b36a' },
  walker1: { sex: 'm', skin: SK[1], h: 1.0, build: 0, hair: 'textured', hairCol: HC.brown, beard: 'stubble', iris: IR.hazel, smile: 0.1, face: 21, top: 'tech', topCol: '#5b6b7a', bottom: 'jeans', botCol: '#2c3a4d', shoe: 'sneaker', shoeCol: '#e8e4dc' },
  walker2: { sex: 'f', skin: SK[2], h: 0.98, build: -0.3, hair: 'long', hairCol: HC.dark, beard: 'none', iris: IR.brown, smile: 0.2, face: 31, top: 'blazer', topCol: '#c9b79c', accent: '#f2efe8', bottom: 'wide', botCol: '#3d3e40', shoe: 'leather', shoeCol: '#3a2a20', acc: ['glasses'], accCol: '#2a2420' },
  walker3: { sex: 'm', skin: SK[5], h: 1.03, build: 0.4, hair: 'fadeMid', hairCol: HC.black, beard: 'mustache', iris: IR.dark, smile: 0.2, face: 41, top: 'hoodie', topCol: '#8a3b2e', bottom: 'jogger', botCol: '#16171a', shoe: 'sneaker', shoeCol: '#ecebe6', acc: ['cap'], accCol: '#22262c' },
  // Vida de la calle (entorno urbano).
  walker4: { sex: 'f', skin: SK[1], h: 0.97, build: 0, hair: 'ponytail', hairCol: HC.chestnut, beard: 'none', iris: IR.hazel, smile: 0.4, face: 201, top: 'knit', topCol: '#b9ad92', bottom: 'jeans', botCol: '#36435a', shoe: 'sneaker', shoeCol: '#e8e4dc' },
  courier: { sex: 'm', skin: SK[4], h: 1.01, build: 0.1, hair: 'fadeLow', hairCol: HC.black, beard: 'short', iris: IR.dark, smile: 0.2, face: 211, top: 'hoodie', topCol: '#2f8f7a', bottom: 'jogger', botCol: '#1e2126', shoe: 'sneaker', shoeCol: '#30343a', acc: ['cap'], accCol: '#2f8f7a' },
  crosser: { sex: 'f', skin: SK[3], h: 0.95, build: -0.2, hair: 'bob', hairCol: HC.black, beard: 'none', iris: IR.brown, smile: 0.3, face: 221, top: 'blazer', topCol: '#3d4b5e', accent: '#f2efe8', bottom: 'straight', botCol: '#2a2c30', shoe: 'leather', shoeCol: '#1f1814', acc: ['glasses'], accCol: '#2a2420' },
  sitter1: { sex: 'm', skin: SK[0], h: 1.0, build: 0.3, hair: 'wavy', hairCol: '#9a9a96', beard: 'short', iris: IR.blue, smile: 0.5, face: 231, top: 'shirt', topCol: '#d9d2c2', bottom: 'pleated', botCol: '#5a5348', shoe: 'leather', shoeCol: '#4a3626' },
  sitter2: { sex: 'f', skin: SK[2], h: 0.96, build: -0.1, hair: 'long', hairCol: HC.auburn, beard: 'none', iris: IR.green, smile: 0.4, face: 241, top: 'oversized', topCol: '#c9b79c', bottom: 'wide', botCol: '#16171a', shoe: 'boot', shoeCol: '#3a2a20', acc: ['headphones'], accCol: '#1c1d20' },
  cyclist1: { sex: 'm', skin: SK[1], h: 1.0, build: -0.1, hair: 'textured', hairCol: HC.dark, beard: 'stubble', iris: IR.brown, smile: 0.2, face: 251, top: 'tech', topCol: '#c2492b', bottom: 'jogger', botCol: '#16171a', shoe: 'sneaker', shoeCol: '#ecebe6', acc: ['cap'], accCol: '#16171a' },
  cyclist2: { sex: 'f', skin: SK[5], h: 0.97, build: 0, hair: 'bun', hairCol: HC.black, beard: 'none', iris: IR.dark, smile: 0.3, face: 261, top: 'knit', topCol: '#e9c46a', bottom: 'jeans', botCol: '#2c3a4d', shoe: 'sneaker', shoeCol: '#e8e4dc' },
  talkA: { sex: 'f', skin: SK[0], h: 0.96, build: -0.2, hair: 'bob', hairCol: HC.auburn, beard: 'none', iris: IR.green, smile: 0.6, face: 51, top: 'knit', topCol: '#2f5d50', bottom: 'straight', botCol: '#16171a', shoe: 'boot', shoeCol: '#3a2a20', acc: ['earrings'], accCol: '#d8b36a' },
  talkB: { sex: 'm', skin: SK[4], h: 1.02, build: 0.1, hair: 'curly', hairCol: HC.dark, beard: 'short', iris: IR.brown, smile: 0.5, face: 61, top: 'shirt', topCol: '#e9e4da', bottom: 'pleated', botCol: '#4a5263', shoe: 'leather', shoeCol: '#5a3a24', acc: ['watch'], accCol: '#c8a45a' },
  lounger: { sex: 'm', skin: SK[2], h: 1.0, build: 0, hair: 'slick', hairCol: HC.dblonde, beard: 'stubble', iris: IR.blue, smile: 0.4, face: 71, top: 'oversized', topCol: '#c2492b', bottom: 'wide', botCol: '#e9e4da', shoe: 'sneaker', shoeCol: '#f1efe9' },
  'ls-front': { sex: 'f', skin: SK[4], h: 0.97, build: 0, hair: 'ponytail', hairCol: HC.black, beard: 'none', iris: IR.dark, smile: 0.6, face: 81, top: 'hoodie', topCol: '#3d8a57', bottom: 'jogger', botCol: NAVY, shoe: 'sneaker', shoeCol: '#ecebe6', acc: ['earrings'], accCol: '#d8b36a' },
  'ls-view1': { sex: 'm', skin: SK[1], h: 1.02, build: 0.2, hair: 'curly', hairCol: HC.chestnut, beard: 'stubble', iris: IR.hazel, smile: 0.4, face: 91, top: 'oversized', topCol: '#e9c46a', bottom: 'jeans', botCol: '#2d3446', shoe: 'sneaker', shoeCol: '#ecebe6' },
  'ls-view2': { sex: 'f', skin: SK[3], h: 0.95, build: -0.1, hair: 'bob', hairCol: HC.dark, beard: 'none', iris: IR.brown, smile: 0.5, face: 101, top: 'oversized', topCol: '#d65f8a', bottom: 'wide', botCol: '#3b4558', shoe: 'sneaker', shoeCol: '#e8e4dc', acc: ['glasses'], accCol: '#1c1c1e' },
  'ls-dev1': { sex: 'm', skin: SK[0], h: 1.0, build: -0.2, hair: 'wavy', hairCol: HC.brown, beard: 'short', iris: IR.blue, smile: 0.2, face: 111, top: 'hoodie', topCol: '#f1ece2', bottom: 'jogger', botCol: '#2d3446', shoe: 'sneaker', shoeCol: '#30343a', acc: ['headphones'], accCol: '#1c1d20' },
  'ls-dev2': { sex: 'f', skin: SK[5], h: 0.96, build: 0, hair: 'bun', hairCol: HC.black, beard: 'none', iris: IR.dark, smile: 0.3, face: 121, top: 'oversized', topCol: '#4cc9f0', bottom: 'wide', botCol: '#2d3446', shoe: 'sneaker', shoeCol: '#ecebe6', acc: ['neckphones'], accCol: '#e9e4da' },
  'dt-analyst': { sex: 'm', skin: SK[2], h: 1.0, build: 0, hair: 'fadeMid', hairCol: HC.black, beard: 'short', iris: IR.brown, smile: 0.1, face: 131, top: 'jersey', topCol: NAVY, accent: RED, bottom: 'jogger', botCol: NAVY, shoe: 'sneaker', shoeCol: '#1b1c1f', acc: ['glasses'], accCol: '#1c1c1e' },
  'dt-p0': { sex: 'm', skin: SK[1], h: 1.0, build: 0, hair: 'fadeLow', hairCol: HC.brown, beard: 'stubble', iris: IR.hazel, smile: 0.2, face: 141, top: 'jersey', topCol: RED, accent: NAVY, bottom: 'jogger', botCol: '#15171c', shoe: 'sneaker', shoeCol: '#ecebe6', acc: ['gaming'] },
  'dt-p1': { sex: 'f', skin: SK[3], h: 0.95, build: -0.2, hair: 'ponytail', hairCol: HC.dark, beard: 'none', iris: IR.brown, smile: 0.3, face: 151, top: 'jersey', topCol: NAVY, accent: RED, bottom: 'jogger', botCol: '#15171c', shoe: 'sneaker', shoeCol: '#1b1c1f', acc: ['gaming'] },
  'dt-p2': { sex: 'm', skin: SK[6], h: 1.03, build: 0.3, hair: 'afro', hairCol: HC.black, beard: 'stubble', iris: IR.dark, smile: 0.2, face: 161, top: 'jersey', topCol: RED, accent: NAVY, bottom: 'jogger', botCol: '#15171c', shoe: 'sneaker', shoeCol: '#ecebe6', acc: ['gaming'] },
  'dt-p3': { sex: 'm', skin: SK[0], h: 0.99, build: -0.3, hair: 'textured', hairCol: HC.dblonde, beard: 'none', iris: IR.blue, smile: 0.2, face: 171, top: 'jersey', topCol: NAVY, accent: RED, bottom: 'jogger', botCol: '#15171c', shoe: 'sneaker', shoeCol: '#1b1c1f', acc: ['gaming'] },
  'dt-p4': { sex: 'f', skin: SK[4], h: 0.96, build: 0, hair: 'bob', hairCol: HC.black, beard: 'none', iris: IR.dark, smile: 0.3, face: 181, top: 'jersey', topCol: RED, accent: NAVY, bottom: 'jogger', botCol: '#15171c', shoe: 'sneaker', shoeCol: '#ecebe6', acc: ['gaming'] },
  'dt-rest': { sex: 'm', skin: SK[5], h: 1.01, build: 0.2, hair: 'curly', hairCol: HC.black, beard: 'full', iris: IR.dark, smile: 0.4, face: 191, top: 'jersey', topCol: RED, accent: NAVY, bottom: 'jogger', botCol: '#15171c', shoe: 'sneaker', shoeCol: '#ecebe6' },
  'dt-coach': { sex: 'm', skin: SK[1], h: 1.02, build: 0.3, hair: 'slick', hairCol: HC.gray, beard: 'short', iris: IR.gray, smile: 0.3, face: 201, top: 'tech', topCol: NAVY, bottom: 'jogger', botCol: NAVY, shoe: 'sneaker', shoeCol: '#1b1c1f', acc: ['watch'], accCol: '#2a2c30' },
  'ai-eng1': { sex: 'f', skin: SK[1], h: 0.98, build: -0.2, hair: 'long', hairCol: HC.chestnut, beard: 'none', iris: IR.green, smile: 0.4, face: 211, top: 'knit', topCol: '#d8d2c6', bottom: 'straight', botCol: '#3a3f46', shoe: 'leather', shoeCol: '#2a2420', acc: ['glasses', 'watch'], accCol: '#b9b4aa' },
  'ai-eng2': { sex: 'm', skin: SK[5], h: 1.01, build: 0.1, hair: 'fadeMid', hairCol: HC.black, beard: 'short', iris: IR.dark, smile: 0.3, face: 221, top: 'tech', topCol: '#4a5058', bottom: 'straight', botCol: '#2a2d32', shoe: 'sneaker', shoeCol: '#ecebe6', acc: ['watch'], accCol: '#c9ccd1' },
  'lab-lead': { sex: 'm', skin: SK[2], h: 1.0, build: 0, hair: 'wavy', hairCol: HC.dark, beard: 'short', iris: IR.brown, smile: 0.3, face: 231, top: 'oversized', topCol: '#2e3b33', bottom: 'wide', botCol: '#8a7d68', shoe: 'boot', shoeCol: '#5a4030', acc: ['glasses'], accCol: '#2a2420' },
  'lab-res1': { sex: 'f', skin: SK[6], h: 0.97, build: 0, hair: 'curly', hairCol: HC.black, beard: 'none', iris: IR.dark, smile: 0.5, face: 241, top: 'blazer', topCol: '#a3542c', accent: '#e8e1d4', bottom: 'wide', botCol: '#e6dfd2', shoe: 'sneaker', shoeCol: '#ecebe6', acc: ['earrings'], accCol: '#d8b36a' },
  'lab-res2': { sex: 'm', skin: SK[0], h: 1.04, build: 0.2, hair: 'shaved', hairCol: HC.auburn, beard: 'full', iris: IR.blue, smile: 0.3, face: 251, top: 'knit', topCol: '#5c6b4a', bottom: 'pleated', botCol: '#3b3a36', shoe: 'boot', shoeCol: '#3a2a20', acc: ['watch'], accCol: '#b9b4aa' },
};

// Personas de cerca: avatares escaneados de Microsoft Rocketbox (MIT), convertidos por scripts/people-glb.mjs al mismo
// esqueleto de 17 huesos. Se descargan solo al acercarse la cámara; hasta entonces (y si fallan) se ve la malla propia.
const AVATAR: Record<string, string> = {
  host: 'bm06', visitor: 'bf01', walker1: 'm07', walker2: 'f09', walker3: 'm12', walker4: 'f17', courier: 'm17', crosser: 'f05',
  sitter1: 'm03', sitter2: 'f14', cyclist1: 'm16', cyclist2: 'f08', talkA: 'f07', talkB: 'm08', lounger: 'm04',
  'ls-front': 'f17', 'ls-view1': 'm20', 'ls-view2': 'f08', 'ls-dev1': 'm04', 'ls-dev2': 'f14',
  'dt-analyst': 'm09', 'dt-p0': 'm10', 'dt-p1': 'f17r', 'dt-p2': 'm06', 'dt-p3': 'm17', 'dt-p4': 'f05', 'dt-rest': 'm10', 'dt-coach': 'm03',
  'ai-eng1': 'f09', 'ai-eng2': 'm12', 'lab-lead': 'm07', 'lab-res1': 'bf01', 'lab-res2': 'm20',
};
// Colores de ropa y pelo de cada avatar, para que la malla lejana sea la misma persona. [prenda, torso, pantalón, pelo, piel]
const DRESS: Record<string, [Top, string, string, string, string]> = {
  bm06: ['shirt', '#e6e6e6', '#1c1c1f', '#2b211b', SK[1]], bf01: ['blazer', '#1d1d20', '#1c1c1f', '#17120f', SK[3]], m07: ['tech', '#3a3b38', '#3a4450', '#2a1f19', SK[1]],
  f09: ['blazer', '#6d5f52', '#222124', '#4a3223', SK[1]], m12: ['tech', '#33435a', '#6d88a4', '#141316', SK[5]], f14: ['blazer', '#a89a84', '#2b2e33', '#2b1d16', SK[1]],
  m17: ['hoodie', '#2f4f96', '#3a4450', '#141316', SK[4]], f05: ['blazer', '#d9b4ae', '#3f5468', '#1a1412', SK[1]], m03: ['blazer', '#4a4643', '#1f1f21', '#8f8b85', SK[0]],
  f07: ['blazer', '#3b2620', '#69788a', '#2b1d16', SK[1]], m16: ['tee', '#4a6a94', '#7d97b0', '#b08a55', SK[0]], f08: ['tee', '#8d8d8d', '#5d7a98', '#2b1d16', SK[1]],
  m08: ['shirt', '#9dbbe0', '#2c3140', '#2b211b', SK[1]], m04: ['tech', '#26292b', '#4b4034', '#1b1512', SK[3]], f17: ['tee', '#63c092', '#9cc0d4', '#b89a62', SK[0]],
  f17r: ['tee', '#b32f33', '#9cc0d4', '#b89a62', SK[0]], m20: ['knit', '#3c2b26', '#333941', '#2b1d16', SK[1]], m09: ['tee', '#20242e', '#8296a6', '#1a1412', SK[1]],
  m10: ['tech', '#8c2420', '#2c2c2e', '#141316', SK[2]], m06: ['tech', '#b52a2a', '#2f363d', '#3a271b', SK[0]],
};
for (const [id, a] of Object.entries(AVATAR)) {
  const [top, topCol, botCol, hairCol, skin] = DRESS[a];
  Object.assign(CAST[id], { top, topCol, botCol, hairCol, skin, sex: a[0] === 'f' || a[1] === 'f' ? 'f' : 'm' });
}
// w: influencia del IK (0 brazo relajado … 1 objetivo alcanzado), para entrar y salir de un gesto sin saltos.
type Ik = { p: T.Vector3; kind: 'key' | 'mouse' | 'hold' | 'rest'; w?: number };
export type Person = {
  g: T.Group;
  id: string;
  look: Look;
  s: number;
  root: T.Bone;
  spine: T.Bone;
  chest: T.Bone;
  head: T.Bone;
  eyes: T.Bone;
  arms: T.Bone[];
  elbows: T.Bone[];
  hands: T.Bone[];
  legs: T.Bone[];
  knees: T.Bone[];
  feet: T.Bone[];
  lod: T.LOD;
  // nod: cabeceo añadido a la cabeza; tilt: inclinación lateral del torso; wt: reparto del peso entre piernas (-1…1, null = deriva propia).
  st: { lean: number; pitch: number; yaw: number; hp: number; hy: number; ik: (Ik | null)[]; arms: boolean; seated: boolean; seed: number; hi: number; nod: number; tilt: number; wt: number | null; mid?: boolean };
};

// ---------- utilidades numéricas ----------
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const sstep = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const gs = (v: number, c: number, s: number) => Math.exp(-(((v - c) / s) ** 2));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const cr = (p0: number, p1: number, p2: number, p3: number, t: number) => 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
const hash = (x: number, y: number, z: number) => {
  let h = (x * 374761393 + y * 668265263 + z * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
const noise = (x: number, y: number, z: number) => {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const fx = x - xi, fy = y - yi, fz = z - zi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  const c = (dx: number, dy: number, dz: number) => hash(xi + dx, yi + dy, zi + dz);
  return l(l(l(c(0, 0, 0), c(1, 0, 0), u), l(c(0, 1, 0), c(1, 1, 0), u), v), l(l(c(0, 0, 1), c(1, 0, 1), u), l(c(0, 1, 1), c(1, 1, 1), u), v), w);
};
// Interpolación monótona por tramos (tablas [x, y]).
const pw = (tab: number[][], x: number) => {
  if (x <= tab[0][0]) return tab[0][1];
  for (let i = 1; i < tab.length; i++)
    if (x <= tab[i][0]) {
      const [x0, y0] = tab[i - 1];
      const [x1, y1] = tab[i];
      const t = (x - x0) / (x1 - x0);
      return y0 + (y1 - y0) * t * t * (3 - 2 * t);
    }
  return tab[tab.length - 1][1];
};
// Muestras de [0,1) (cerrado) o [0,1] repartidas según una densidad.
const dens = (n: number, w: (t: number) => number, closed: boolean) => {
  const N = 600;
  const cum = [0];
  for (let i = 0; i < N; i++) cum.push(cum[i] + w((i + 0.5) / N));
  const tot = cum[N];
  const out: number[] = [];
  const m = closed ? n : n + 1;
  let k = 0;
  for (let i = 0; i < m; i++) {
    const target = (tot * i) / n;
    while (k < N - 1 && cum[k + 1] < target) k++;
    out.push((k + (target - cum[k]) / Math.max(1e-9, cum[k + 1] - cum[k])) / N);
  }
  if (!closed) out[n] = 1;
  return out;
};

// Rejilla cerrada en u (alrededor del eje y; x = sin, z = cos) con filas de abajo arriba y polos opcionales.
type Mesh = { pos: number[]; idx: number[] };
const grid = (us: number[], vs: number[], f: (u: number, v: number, o: number[]) => void, cap0: boolean, cap1: boolean): Mesh => {
  const pos: number[] = [];
  const idx: number[] = [];
  const o = [0, 0, 0];
  const row: number[] = [];
  const nv = vs.length - 1;
  const nu = us.length;
  for (let j = 0; j <= nv; j++) {
    row.push(pos.length / 3);
    if ((j === 0 && cap0) || (j === nv && cap1)) {
      let sx = 0, sy = 0, sz = 0;
      for (let i = 0; i < nu; i++) {
        f(us[i], vs[j], o);
        sx += o[0];
        sy += o[1];
        sz += o[2];
      }
      pos.push(sx / nu, sy / nu, sz / nu);
      continue;
    }
    for (let i = 0; i < nu; i++) {
      f(us[i], vs[j], o);
      pos.push(o[0], o[1], o[2]);
    }
  }
  for (let j = 0; j < nv; j++) {
    const p0 = j === 0 && cap0;
    const p1 = j + 1 === nv && cap1;
    for (let i = 0; i < nu; i++) {
      const i1 = (i + 1) % nu;
      const a = p0 ? row[j] : row[j] + i;
      const b = p0 ? row[j] : row[j] + i1;
      const c = p1 ? row[j + 1] : row[j + 1] + i1;
      const d = p1 ? row[j + 1] : row[j + 1] + i;
      if (!p0) idx.push(a, b, c);
      if (!p1) idx.push(a, c, d);
    }
  }
  return { pos, idx };
};
const uni = (n: number) => Array.from({ length: n }, (_, i) => i / n);
const lin = (n: number) => Array.from({ length: n + 1 }, (_, i) => i / n);
// Esfera deformable: f recibe la dirección unitaria y escribe el punto.
const blob = (nu: number, nv: number, f: (x: number, y: number, z: number, o: number[]) => void) =>
  grid(uni(nu), lin(nv), (u, v, o) => {
    const ph = u * Math.PI * 2;
    const th = -Math.PI / 2 + v * Math.PI;
    f(Math.cos(th) * Math.sin(ph), Math.sin(th), Math.cos(th) * Math.cos(ph), o);
  }, true, true);
// Tubo a lo largo de un recorrido con casquetes redondeados. mod(i, ángulo) modula el radio (músculo, pliegues).
const tube = (path: V3[], radii: number[], seg: number, o: { cap0?: boolean; cap1?: boolean; up?: V3; mod?: (i: number, a: number) => number } = {}): Mesh => {
  const n = path.length;
  const Tn: V3[] = [];
  for (let i = 0; i < n; i++) {
    const a = path[Math.max(0, i - 1)];
    const b = path[Math.min(n - 1, i + 1)];
    let d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    let l = Math.hypot(...d);
    if (l < 1e-7) {
      d = i ? Tn[i - 1] : [0, -1, 0];
      l = 1;
    }
    Tn.push([d[0] / l, d[1] / l, d[2] / l]);
  }
  const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a: V3): V3 => {
    const l = Math.hypot(...a) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  };
  let N: V3 = o.up ?? (Math.abs(Tn[0][1]) > 0.9 ? [0, 0, 1] : [0, 1, 0]);
  const dot0 = N[0] * Tn[0][0] + N[1] * Tn[0][1] + N[2] * Tn[0][2];
  N = norm([N[0] - dot0 * Tn[0][0], N[1] - dot0 * Tn[0][1], N[2] - dot0 * Tn[0][2]]);
  type Ring = { c: V3; r: number; N: V3; B: V3; i: number };
  const rings: Ring[] = [];
  for (let i = 0; i < n; i++) {
    const t = Tn[i];
    const d = N[0] * t[0] + N[1] * t[1] + N[2] * t[2];
    N = norm([N[0] - d * t[0], N[1] - d * t[1], N[2] - d * t[2]]);
    rings.push({ c: path[i], r: radii[i], N, B: cross(t, N), i });
  }
  const pre: Ring[] = [];
  const post: Ring[] = [];
  for (const k of [0.5, 0.85]) {
    if (o.cap0 !== false) {
      const r = rings[0];
      const t = Tn[0];
      const s = Math.sin((k * Math.PI) / 2);
      pre.unshift({ c: [r.c[0] - t[0] * r.r * s, r.c[1] - t[1] * r.r * s, r.c[2] - t[2] * r.r * s], r: r.r * Math.cos((k * Math.PI) / 2), N: r.N, B: r.B, i: 0 });
    }
    if (o.cap1 !== false) {
      const r = rings[n - 1];
      const t = Tn[n - 1];
      const s = Math.sin((k * Math.PI) / 2);
      post.push({ c: [r.c[0] + t[0] * r.r * s, r.c[1] + t[1] * r.r * s, r.c[2] + t[2] * r.r * s], r: r.r * Math.cos((k * Math.PI) / 2), N: r.N, B: r.B, i: n - 1 });
    }
  }
  const all = [...pre, ...rings, ...post];
  const pos: number[] = [];
  const idx: number[] = [];
  let pole0 = -1;
  if (o.cap0 !== false) {
    const r = rings[0];
    const t = Tn[0];
    pole0 = 0;
    pos.push(r.c[0] - t[0] * r.r, r.c[1] - t[1] * r.r, r.c[2] - t[2] * r.r);
  }
  const base = pos.length / 3;
  for (const r of all)
    for (let k = 0; k < seg; k++) {
      const a = (k / seg) * Math.PI * 2;
      const rr = r.r * (o.mod ? o.mod(r.i, a) : 1);
      const ca = Math.cos(a) * rr;
      const sa = Math.sin(a) * rr;
      pos.push(r.c[0] + ca * r.N[0] + sa * r.B[0], r.c[1] + ca * r.N[1] + sa * r.B[1], r.c[2] + ca * r.N[2] + sa * r.B[2]);
    }
  for (let j = 0; j < all.length - 1; j++)
    for (let k = 0; k < seg; k++) {
      const k1 = (k + 1) % seg;
      const a = base + j * seg + k, b = base + j * seg + k1, c = base + (j + 1) * seg + k1, d = base + (j + 1) * seg + k;
      idx.push(a, b, c, a, c, d);
    }
  if (pole0 >= 0) for (let k = 0; k < seg; k++) idx.push(pole0, base + ((k + 1) % seg), base + k);
  if (o.cap1 !== false) {
    const r = rings[n - 1];
    const t = Tn[n - 1];
    const p = pos.length / 3;
    pos.push(r.c[0] + t[0] * r.r, r.c[1] + t[1] * r.r, r.c[2] + t[2] * r.r);
    const last = base + (all.length - 1) * seg;
    for (let k = 0; k < seg; k++) idx.push(p, last + k, last + ((k + 1) % seg));
  }
  return { pos, idx };
};

// ---------- cabeza ----------
// Secciones horizontales (alturas respecto al centro de la cabeza, a la altura de los ojos) con radios a 0°, 30° … 180°
// (0° = frente). Se interpolan con Catmull-Rom alrededor y Hermite en vertical: un "loft" de cráneo, cara y mandíbula.
const HY = [-0.0715, -0.068, -0.062, -0.054, -0.042, -0.03, -0.015, 0, 0.01, 0.02, 0.035, 0.05, 0.062, 0.069];
const HR = [
  [0.006, 0.006, 0.006, 0.006, 0.006, 0.006, 0.006],
  [0.044, 0.033, 0.022, 0.018, 0.014, 0.01, 0.009],
  [0.05, 0.042, 0.032, 0.031, 0.027, 0.02, 0.018],
  [0.0525, 0.047, 0.039, 0.0375, 0.036, 0.031, 0.028],
  [0.0545, 0.0505, 0.044, 0.041, 0.041, 0.04, 0.038],
  [0.0555, 0.0525, 0.047, 0.0435, 0.045, 0.049, 0.048],
  [0.0555, 0.054, 0.0495, 0.046, 0.049, 0.055, 0.056],
  [0.055, 0.054, 0.049, 0.0465, 0.051, 0.0585, 0.06],
  [0.0555, 0.0545, 0.049, 0.0465, 0.0505, 0.058, 0.0605],
  [0.054, 0.0525, 0.047, 0.0455, 0.049, 0.056, 0.059],
  [0.0485, 0.047, 0.0435, 0.0415, 0.044, 0.05, 0.053],
  [0.037, 0.036, 0.034, 0.033, 0.035, 0.039, 0.041],
  [0.022, 0.021, 0.02, 0.019, 0.02, 0.022, 0.024],
  [0.003, 0.003, 0.003, 0.003, 0.003, 0.003, 0.003],
];
const ringAng = (k: number, a: number) => {
  const t = a / (Math.PI / 6);
  const j = Math.min(5, Math.floor(t));
  const f = t - j;
  const R = HR[k];
  const at = (m: number) => R[m < 0 ? -m : m > 6 ? 12 - m : m];
  return cr(at(j - 1), at(j), at(j + 1), at(j + 2), f);
};
const ringR = (a: number, y: number) => {
  let k = 0;
  while (k < HY.length - 2 && y > HY[k + 1]) k++;
  const y0 = HY[k], y1 = HY[k + 1];
  const t = clamp((y - y0) / (y1 - y0), 0, 1);
  const r0 = ringAng(k, a), r1 = ringAng(k + 1, a);
  const tan = (i: number) => {
    const ia = Math.max(0, i - 1), ib = Math.min(HY.length - 1, i + 1);
    return (ringAng(ib, a) - ringAng(ia, a)) / (HY[ib] - HY[ia]);
  };
  const h = y1 - y0;
  const m0 = tan(k) * h, m1 = tan(k + 1) * h;
  const t2 = t * t, t3 = t2 * t;
  return Math.max(0.001, (2 * t3 - 3 * t2 + 1) * r0 + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * r1 + (t3 - t2) * m1);
};

type Face = { jaw: number; chin: number; nose: number; noseW: number; lip: number; brow: number; cheek: number; hw: number; es: number; smile: number; female: boolean };
const faceOf = (L: Look): Face => {
  const r = (k: number) => hash(L.face, k, 7);
  const f = L.sex === 'f';
  return {
    jaw: (f ? 0.93 : 1.02) + (r(1) - 0.5) * 0.08,
    chin: (f ? 0.85 : 1.05) + (r(2) - 0.5) * 0.35,
    nose: (f ? 0.88 : 1) + (r(3) - 0.5) * 0.25,
    noseW: 1 + (r(4) - 0.5) * 0.35,
    lip: (f ? 1.18 : 1) + (r(5) - 0.5) * 0.3,
    brow: (f ? 0.45 : 1) + (r(6) - 0.5) * 0.3,
    cheek: 1 + (r(7) - 0.5) * 0.4,
    hw: (f ? 0.97 : 1) + (r(8) - 0.5) * 0.05,
    es: 1 + (r(9) - 0.5) * 0.05,
    smile: L.smile,
    female: f,
  };
};
const EY = -0.0006;
const ER = 0.0084;
// Superficie de la cabeza: radio del loft más rasgos (cejas óseas, nariz, labios, mentón, pómulos) y ojo envuelto por
// los párpados. Devuelve x, y, z en coordenadas del centro de la cabeza.
const headSurf = (F: Face, ph: number, y: number, eyes: number, zc: number, o: number[]) => {
  const a = Math.abs(ph);
  let r = ringR(a, y);
  const low = sstep(-0.02, -0.055, y);
  const side = sstep(0.5, 1.3, a) * (1 - sstep(2.3, 3.0, a));
  r *= 1 + (F.jaw - 1) * low * side;
  r *= 1 + (F.chin - 1) * 0.07 * sstep(-0.045, -0.064, y) * sstep(0.7, 0, a);
  const x = r * Math.sin(ph) * F.hw;
  let z = r * Math.cos(ph);
  const ax = Math.abs(x);
  const fm = sstep(0.12, 0.55, Math.cos(ph));
  if (fm > 0) {
    let dz = 0;
    // arco superciliar y entrecejo
    dz += 0.003 * F.brow * gs(y, 0.0118, 0.0048) * sstep(0.04, 0.026, ax) * (0.75 + 0.25 * gs(ax, 0.016, 0.01));
    dz -= 0.0014 * gs(ax, 0, 0.006) * gs(y, 0.0035, 0.004);
    // nariz: dorso, punta, aletas
    const np = pw([[-0.033, 0], [-0.0305, 0.0035], [-0.0275, 0.0098], [-0.0235, 0.0128], [-0.019, 0.0105], [-0.01, 0.0064], [0, 0.0024], [0.006, 0]], y) * F.nose;
    const nw = pw([[-0.03, 0.0058], [-0.022, 0.0056], [-0.01, 0.0046], [0.004, 0.0042]], y) * F.noseW;
    dz += np * Math.exp(-((x / nw) ** 2));
    dz += 0.0042 * F.noseW * gs(ax, 0.0076 * F.noseW, 0.0034) * gs(y, -0.0268, 0.0032);
    // surco nasogeniano suave, filtrum, labios y comisuras
    const lw = (w: number) => sstep(w, w * 0.5, ax);
    const my = -0.0412 + F.smile * 0.0017 * (x / 0.018) ** 2;
    dz -= 0.0007 * gs(ax, 0, 0.0024) * gs(y, -0.0328, 0.0026);
    dz += 0.0031 * F.lip * gs(y, -0.0367, 0.0026) * lw(0.0178);
    dz += 0.0035 * F.lip * gs(y, -0.0456, 0.0029) * lw(0.0158);
    dz -= 0.0021 * gs(y, my, 0.00095) * lw(0.0198);
    dz -= 0.0011 * gs(ax, 0.0194, 0.0021) * gs(y, my + 0.0004, 0.0021);
    dz -= 0.0006 * gs(ax, 0.017, 0.004) * gs(y, -0.031 - (ax - 0.012) * 0.6, 0.0025) * (0.5 + F.smile);
    // surco mentolabial y mentón
    dz -= 0.0014 * gs(y, -0.0525, 0.0028) * lw(0.017);
    dz += 0.0028 * F.chin * gs(ax, 0, 0.011) * gs(y, -0.0605, 0.0058);
    if (!F.female) dz += 0.0012 * gs(ax, 0.009, 0.005) * gs(y, -0.062, 0.005);
    z += dz * fm;
    // ojo: el párpado envuelve el globo ocular; dentro de la abertura la piel queda detrás del ojo
    if (eyes && ax < 0.032 && y > -0.016 && y < 0.016) {
      const ex = 0.0182 * F.es;
      const dxs = ax - ex;
      const dy = y - EY;
      const dyt = dy - 0.06 * dxs;
      const ah = dyt > 0 ? 0.0031 : 0.0024;
      const e = Math.sqrt((dxs / 0.0074) ** 2 + (dyt / ah) ** 2);
      if (eyes === 2) {
        const q = ER * ER - dxs * dxs - dy * dy;
        const sph = zc + Math.sqrt(Math.max(q, 0));
        const ze = mix(sph - 0.0012, sph + 0.0007, sstep(0.9, 1.1, e));
        const zo = z;
        z = mix(Math.max(ze, zo - 0.003), zo, sstep(1.2, 1.95, e));
      } else z -= 0.0018 * Math.exp(-(e ** 4) / 3);
    }
  }
  // pómulos, mejillas, sienes (radial)
  let dr = 0.0022 * F.cheek * gs(ax, 0.031, 0.009) * gs(y, -0.011, 0.0075) * fm;
  dr += F.smile * 0.0012 * gs(ax, 0.025, 0.007) * gs(y, -0.03, 0.006) * fm;
  dr -= 0.0012 * gs(y, 0.018, 0.01) * gs(a, 1.15, 0.25);
  const rr = Math.hypot(x, z) || 1;
  o[0] = x + (x / rr) * dr;
  o[1] = y;
  o[2] = z + (z / rr) * dr;
};
// z de la cara en (x, y): se busca el ángulo que da esa x.
const faceZ = (F: Face, x: number, y: number, eyes: number, zc: number) => {
  let ph = Math.asin(clamp(x / 0.055, -1, 1));
  const o = [0, 0, 0];
  for (let i = 0; i < 6; i++) {
    headSurf(F, ph, y, 0, 0, o);
    ph = clamp(ph + (x - o[0]) / Math.max(0.02, Math.hypot(o[0], o[2])), -1.4, 1.4);
  }
  headSurf(F, ph, y, eyes, zc, o);
  return o[2];
};

// ---------- pelo ----------
// Línea de nacimiento por ángulo (0 = centro de la frente, π = nuca): el pelo crece por encima.
const HAIRLINE = (m: boolean) => [[0, 0.046], [0.35, 0.045], [0.6, m ? 0.041 : 0.043], [0.9, 0.031], [1.15, 0.018], [1.26, -0.002], [1.4, -0.004], [1.5, 0.013], [1.72, 0.009], [2.0, -0.02], [2.4, -0.038], [Math.PI, -0.047]];
type HS = { top: number; side: number; back: number; fade: number; fadeLen: number; noise: number; freq: number; groove: number; low?: number; ears: boolean; scalp: number };
const HSTY: Record<Hair, HS> = {
  fadeLow: { top: 0.0072, side: 0.003, back: 0.0035, fade: -0.028, fadeLen: 0.03, noise: 0.0016, freq: 230, groove: 0, ears: false, scalp: 0.5 },
  fadeMid: { top: 0.0078, side: 0.0028, back: 0.0032, fade: -0.004, fadeLen: 0.026, noise: 0.0017, freq: 220, groove: 0, ears: false, scalp: 0.45 },
  textured: { top: 0.0095, side: 0.0042, back: 0.0045, fade: -1, fadeLen: 0, noise: 0.0024, freq: 170, groove: 0, ears: false, scalp: 0.7 },
  curly: { top: 0.014, side: 0.0085, back: 0.0095, fade: -1, fadeLen: 0, noise: 0.0042, freq: 260, groove: 0, ears: false, scalp: 0.8 },
  afro: { top: 0.021, side: 0.016, back: 0.017, fade: -1, fadeLen: 0, noise: 0.0024, freq: 320, groove: 0, ears: false, scalp: 0.85 },
  wavy: { top: 0.011, side: 0.0095, back: 0.011, fade: -1, fadeLen: 0, noise: 0.0014, freq: 120, groove: 0.0009, low: -0.062, ears: true, scalp: 0.8 },
  slick: { top: 0.0068, side: 0.0042, back: 0.005, fade: -1, fadeLen: 0, noise: 0.0004, freq: 150, groove: 0.0006, ears: false, scalp: 0.8 },
  bob: { top: 0.0075, side: 0.0075, back: 0.0075, fade: -1, fadeLen: 0, noise: 0.0006, freq: 140, groove: 0.0005, ears: true, scalp: 0.85 },
  ponytail: { top: 0.0055, side: 0.0045, back: 0.005, fade: -1, fadeLen: 0, noise: 0.0003, freq: 150, groove: 0.0006, ears: false, scalp: 0.85 },
  bun: { top: 0.0055, side: 0.0045, back: 0.005, fade: -1, fadeLen: 0, noise: 0.0003, freq: 150, groove: 0.0006, ears: false, scalp: 0.85 },
  long: { top: 0.0075, side: 0.0075, back: 0.0075, fade: -1, fadeLen: 0, noise: 0.0006, freq: 140, groove: 0.0005, ears: true, scalp: 0.85 },
  shaved: { top: 0, side: 0, back: 0, fade: -1, fadeLen: 0, noise: 0, freq: 1, groove: 0, ears: false, scalp: 0.42 },
};
const EAR: V3 = [0.0478, -0.009, -0.004];
// Densidad del pelo (0-1) y grosor de la capa en un punto del cuero cabelludo.
const hairAt = (L: Look, ph: number, y: number, x: number, z: number) => {
  const S = HSTY[L.hair];
  const a = Math.abs(ph);
  let line = pw(HAIRLINE(L.sex === 'm'), a);
  if (S.low !== undefined && a > 1.9) line = Math.min(line, mix(line, S.low, sstep(1.9, 2.6, a)));
  if (S.ears) line = Math.min(line, a > 1.25 && a < 2.0 ? -0.022 : line);
  let m = sstep(line - 0.0015, line + 0.0035, y);
  if (!S.ears) {
    const ed = Math.hypot((y - EAR[1]) / 0.024, (z - EAR[2]) / 0.016);
    if (Math.abs(x) > 0.03) m *= sstep(0.85, 1.25, ed);
  }
  const sideW = sstep(0.75, 1.3, a);
  const fadeF = S.fade > -0.5 ? mix(1, sstep(S.fade, S.fade + S.fadeLen, y), sstep(0.8, 1.2, a)) : 1;
  const topW = sstep(0.0, 0.04, y);
  const base = mix(mix(S.side, S.back, sstep(1.6, 2.6, a)), S.top, Math.max(topW, 1 - sideW));
  return { m, t: base * fadeF * m, fade: fadeF };
};

// ---------- materiales ----------
const MAT: Record<string, V3> = {
  skin: [0.56, 0, 0.05],
  lip: [0.42, 0, 0.04],
  sclera: [0.32, 0, 0.03],
  iris: [0.18, 0, 0.02],
  hair: [0.52, 0, 0.02],
  beard: [0.78, 0, 0.02],
  cotton: [0.9, 0, 0.012],
  knit: [0.97, 0, 0.012],
  tech: [0.55, 0, 0.012],
  denim: [0.86, 0, 0.012],
  leather: [0.36, 0, 0.02],
  rubber: [0.82, 0, 0.02],
  metal: [0.28, 0.9, 0],
  plastic: [0.42, 0, 0.02],
};
const FAB: Record<Top, string> = { tee: 'cotton', oversized: 'cotton', shirt: 'cotton', hoodie: 'cotton', knit: 'knit', turtle: 'knit', tech: 'tech', blazer: 'knit', jersey: 'tech' };

// ---------- plantilla del cuerpo (altura 1) ----------
const HIP_Y = 0.505, THIGH = 0.236, SHIN = 0.225, SH_Y = 0.798, UPPER = 0.172, FORE = 0.148;
const HEAD_P: V3 = [0, 0.872, -0.006];
const HCEN: V3 = [0, 0.931, 0.006]; // centro de la cabeza (altura de los ojos)
// Secciones del torso: y, semiancho, profundidad delante, detrás, desplazamiento z.
const TORSO = [
  [0.462, 0.034, 0.026, 0.03, 0],
  [0.49, 0.085, 0.054, 0.062, -0.003],
  [0.515, 0.098, 0.059, 0.07, -0.004],
  [0.545, 0.097, 0.06, 0.068, -0.003],
  [0.575, 0.091, 0.058, 0.062, 0],
  [0.63, 0.084, 0.056, 0.056, 0.002],
  [0.68, 0.088, 0.062, 0.058, 0.004],
  [0.725, 0.094, 0.068, 0.062, 0.004],
  [0.765, 0.099, 0.064, 0.062, 0.002],
  [0.795, 0.097, 0.052, 0.056, -0.002],
  [0.818, 0.074, 0.04, 0.046, -0.005],
  [0.838, 0.046, 0.032, 0.037, -0.008],
  [0.856, 0.03, 0.028, 0.03, -0.01],
];
const torsoAt = (y: number, f: boolean) => {
  const out = [0, 0, 0, 0];
  for (let c = 1; c <= 4; c++) out[c - 1] = pw(TORSO.map((r) => [r[0], r[c]]), y);
  if (f) {
    out[0] *= 1 - 0.12 * gs(y, 0.64, 0.05) + 0.05 * gs(y, 0.52, 0.03) - 0.07 * sstep(0.74, 0.8, y);
    out[1] += 0.012 * gs(y, 0.722, 0.028);
  }
  return out;
};

type Lv = 0 | 1 | 2;
type Shade = { c: T.Color; m: V3 };

export function makePeople(THREE: Three, merge: Merge, anim: ((t: number) => void)[], cam: () => T.Camera | null, near0 = 16, lazy = false) {
  // lazy: las mallas lejanas se generan después de la primera imagen, una por fotograma (en ella miden unos píxeles).
  const queue: (() => void)[] = [];
  // ---------- avatares bajo demanda ----------
  type Av = { geo: T.BufferGeometry; mat: T.MeshStandardMaterial; piv: T.Vector3[]; k: number };
  const avatars = new Map<string, Promise<Av>>();
  const loadAvatar = (id: string) => {
    let a = avatars.get(id);
    if (!a)
      avatars.set(id, (a = import('three/examples/jsm/loaders/GLTFLoader.js').then(async ({ GLTFLoader }) => {
        const g = await new GLTFLoader().loadAsync(`/models/people/${id}.glb`);
        let m: T.SkinnedMesh | undefined;
        g.scene.traverse((o) => (o as T.SkinnedMesh).isSkinnedMesh && (m = o as T.SkinnedMesh));
        const mat = m!.material as T.MeshStandardMaterial;
        mat.shadowSide = THREE.DoubleSide;
        mat.map!.anisotropy = 4;
        return { geo: m!.geometry, mat, k: m!.skeleton.boneInverses[0].elements[0], piv: m!.skeleton.boneInverses.map((b) => new THREE.Vector3().setFromMatrixPosition(b).negate()) };
      })));
    return a;
  };
  const upgrade = async (p: Person, order: T.Bone[]) => {
    const { geo, mat: am, piv, k } = await loadAvatar(AVATAR[p.id]);
    const s = p.s;
    // El mismo esqueleto, con el ancho de hombros y caderas del avatar (el IK parte de estas posiciones).
    p.arms.forEach((b, i) => (b.position.x = piv[5 + i * 3].x * s));
    p.legs.forEach((b, i) => (b.position.x = piv[11 + i * 3].x * s));
    const S = new THREE.Matrix4().makeScale(s * k, s * k, s * k); // k: escala de cuantización del GLB
    const m = new THREE.SkinnedMesh(geo, am);
    m.bind(new THREE.Skeleton(order, piv.map((v) => new THREE.Matrix4().makeTranslation(-v.x * s, -v.y * s, -v.z * s).multiply(S))), new THREE.Matrix4());
    m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5 * s, 0), 0.8 * s);
    m.castShadow = m.receiveShadow = true;
    const far = p.lod.levels[p.lod.levels.length - 1].object;
    p.lod.levels.forEach((l) => l.object !== far && l.object.removeFromParent());
    p.lod.levels.length = 0;
    p.lod.addLevel(m, 0, 0.1);
    p.lod.addLevel(far, near0 * 1.25, 0.1);
  };
  const cache = new Map<string, T.Color>();
  const C = (hex: string) => {
    let c = cache.get(hex);
    if (!c) cache.set(hex, (c = new THREE.Color(hex)));
    return c;
  };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = 'attribute vec3 rme;\nvarying vec3 vRme;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRme = rme;');
    sh.fragmentShader =
      'varying vec3 vRme;\n' +
      sh.fragmentShader
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vRme.x;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vRme.y;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vRme.z;');
  };
  const people: Person[] = [];
  const contactGeo = new THREE.PlaneGeometry(1, 1);
  const tc = new THREE.Color();
  const tint = (a: T.Color, b: T.Color, t: number) => tc.copy(a).lerp(b, clamp(t, 0, 1)).clone();
  const mul = (a: T.Color, r: number, g = r, b = r) => new THREE.Color(a.r * r, a.g * g, a.b * b);

  // Construye la malla de un nivel de detalle.
  const build = (L: Look, lv: Lv): T.BufferGeometry => {
    const F = faceOf(L);
    const fem = L.sex === 'f';
    const bw = 1 + 0.1 * L.build;
    const lw = 1 + 0.08 * L.build;
    const SX = (fem ? 0.09 : 0.099) * (1 + 0.04 * L.build);
    const HX = fem ? 0.054 : 0.05;
    const neckR = (fem ? 0.025 : 0.029) * (1 + 0.05 * L.build);
    const skin = C(L.skin);
    const hairC = C(L.hairCol);
    const top = C(L.topCol);
    const acc2 = C(L.accent ?? L.topCol);
    const bot = C(L.botCol);
    const accs = new Set(L.acc ?? []);
    const metal = C(L.accCol ?? '#c9ccd1');
    const fab = MAT[FAB[L.top]];
    const parts: T.BufferGeometry[] = [];
    const seg = lv === 0 ? 14 : lv === 1 ? 9 : 6;

    const put = (m: Mesh, off: V3, shade: (x: number, y: number, z: number, i: number) => Shade, bind: (x: number, y: number, z: number) => number | [number, number, number]) => {
      const g = new THREE.BufferGeometry();
      const P = m.pos;
      for (let i = 0; i < P.length; i += 3) {
        P[i] += off[0];
        P[i + 1] += off[1];
        P[i + 2] += off[2];
      }
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setIndex(m.idx);
      g.computeVertexNormals();
      const n = P.length / 3;
      const col = new Float32Array(n * 3);
      const rme = new Float32Array(n * 3);
      const si = new Uint16Array(n * 4);
      const sw = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
        const s = shade(x, y, z, i);
        col[i * 3] = s.c.r;
        col[i * 3 + 1] = s.c.g;
        col[i * 3 + 2] = s.c.b;
        rme[i * 3] = s.m[0];
        rme[i * 3 + 1] = s.m[1];
        rme[i * 3 + 2] = s.m[2];
        const b = bind(x, y, z);
        if (typeof b === 'number') {
          si[i * 4] = b;
          sw[i * 4] = 1;
        } else {
          si[i * 4] = b[0];
          si[i * 4 + 1] = b[1];
          sw[i * 4] = 1 - b[2];
          sw[i * 4 + 1] = b[2];
        }
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.setAttribute('rme', new THREE.BufferAttribute(rme, 3));
      g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
      parts.push(g);
    };
    const flat = (c: T.Color, m: V3) => () => ({ c, m });
    const B = { root: 0, spine: 1, chest: 2, head: 3, eyes: 4, sh: [5, 8], el: [6, 9], hand: [7, 10], hip: [11, 14], kn: [12, 15], foot: [13, 16] };

    // ---------- cabeza, ojos, cejas, orejas, pelo, barba ----------
    const hc: V3 = HCEN;
    const ex = 0.0182 * F.es;
    const eyeZc = faceZ(F, ex, EY, 0, 0) - ER - 0.0008;
    const bearded = L.beard === 'short' || L.beard === 'full' || L.beard === 'mustache';
    const beardMask = (x: number, y: number, a: number) => {
      const ax = Math.abs(x);
      if (L.beard === 'none') return 0;
      const cheek = pw([[0, -0.03], [0.02, -0.03], [0.03, -0.024], [0.044, -0.01], [0.06, -0.006]], ax);
      let m = sstep(cheek + 0.0015, cheek - 0.002, y) * sstep(1.55, 1.38, a);
      const lipZone = Math.hypot(ax / 0.0172, (y + 0.0412) / 0.0054);
      const mouthCut = sstep(0.85, 1.05, lipZone);
      const must = gs(y, -0.031, 0.0028) * sstep(0.021, 0.016, ax) * (y > -0.0345 ? 1 : 0);
      if (L.beard === 'mustache') return clamp(must * mouthCut * 1.2, 0, 1);
      m = Math.max(m * mouthCut, must * mouthCut);
      if (y < -0.07) m *= sstep(-0.085, -0.07, y);
      return clamp(m, 0, 1);
    };
    const headCols = lv === 0 ? 84 : lv === 1 ? 40 : 14;
    const headRows = lv === 0 ? 76 : lv === 1 ? 32 : 10;
    const phis = dens(headCols, (u) => {
      const ph = u < 0.5 ? u * Math.PI * 2 : (u - 1) * Math.PI * 2;
      return 1 + (lv === 2 ? 0 : 1.6) * Math.exp(-((ph / 0.75) ** 2));
    }, true).map((u) => (u < 0.5 ? u * Math.PI * 2 : (u - 1) * Math.PI * 2));
    const ys = dens(headRows, (v) => {
      const y = HY[0] + v * (HY[HY.length - 1] - HY[0]);
      if (lv === 2) return 1;
      return 1 + 2.2 * gs(y, EY, 0.0075) * (lv === 0 ? 1 : 0.4) + 0.9 * (y > -0.066 && y < 0.02 ? 1 : 0) + 1.4 * (y < -0.064 ? 1 : 0) + 1.2 * (y > 0.05 ? 1 : 0);
    }, false).map((v) => HY[0] + v * (HY[HY.length - 1] - HY[0]));
    const hp: number[] = [];
    const hy: number[] = [];
    const eyeMode = lv === 0 ? 2 : lv === 1 ? 1 : 0;
    const head = grid(phis, ys, (ph, y, o) => {
      hp.push(ph);
      hy.push(y);
      if (lv === 2) {
        const r = ringR(Math.abs(ph), y);
        o[0] = r * Math.sin(ph) * F.hw;
        o[1] = y;
        o[2] = r * Math.cos(ph);
      } else headSurf(F, ph, y, eyeMode, eyeZc, o);
    }, true, true);
    const headPos = head.pos.slice();
    const skinBase = skin;
    const lipC = mul(skin, 0.86, 0.6, 0.6);
    const blushC = mul(skin, 1.06, 0.88, 0.86);
    const lidC = mul(skin, 0.82, 0.74, 0.72);
    const stub = tint(skin, hairC, 1);
    const sclera = C('#ddd6cb');
    const irisC = C(L.iris);
    const hairDens = (i: number, x: number, y: number, z: number) => {
      if (L.hair === 'shaved') return hairAt({ ...L, hair: 'fadeLow' }, hp[i], y, x, z).m * HSTY.shaved.scalp;
      const h = hairAt(L, hp[i], y, x, z);
      return h.m * mix(HSTY[L.hair].scalp * 0.6, HSTY[L.hair].scalp, h.fade);
    };
    put(head, hc, (x, y, z, i) => {
      const lx = x - hc[0], ly = y - hc[1], lz = z - hc[2];
      const ax = Math.abs(lx);
      let c: T.Color = skinBase;
      let m = MAT.skin;
      const blush = 0.45 * gs(ax, 0.028, 0.012) * gs(ly, -0.018, 0.012) + 0.3 * gs(lx, 0, 0.006) * gs(ly, -0.022, 0.006);
      c = tint(c, blushC, blush * (lz > 0 ? 1 : 0));
      const lipM = lz > 0.03 ? clamp(1.25 * (gs(ly, -0.0368, 0.0022) * sstep(0.0178, 0.012, ax) + gs(ly, -0.0453, 0.0025) * sstep(0.016, 0.011, ax)), 0, 1) : 0;
      if (lipM > 0) {
        c = tint(c, lipC, lipM * (F.female ? 0.85 : 0.6));
        m = MAT.lip;
      }
      // sombra de barba / barba de tres días bajo la barba
      const bm = L.sex === 'm' ? beardMask(lx, ly, Math.abs(hp[i])) : 0;
      const bmSoft = L.sex === 'm' ? clamp(sstep(-0.01, -0.03, ly) * sstep(1.5, 1.2, Math.abs(hp[i])) * (lipM > 0.3 ? 0 : 1), 0, 1) : 0;
      if (L.beard === 'stubble') c = tint(c, stub, 0.42 * bmSoft * (0.85 + 0.3 * noise(lx * 900, ly * 900, lz * 900)));
      else if (bearded) c = tint(c, stub, 0.6 * bm + 0.12 * bmSoft);
      else if (L.sex === 'm') c = tint(c, stub, 0.07 * bmSoft);
      // cuero cabelludo teñido por el pelo (degradados, rapados, raya)
      const hd = hairDens(i, lx, ly, lz);
      if (hd > 0) {
        c = tint(c, hairC, hd * (0.85 + 0.3 * noise(lx * 700, ly * 700, lz * 700)));
        m = MAT.hair;
      }
      // ojos (nivel medio: pintados), interior de párpado y línea de pestañas (nivel alto)
      if (lz > 0.03 && ax < 0.03 && Math.abs(ly) < 0.012) {
        const dxs = ax - ex;
        const dy = ly - EY;
        const dyt = dy - 0.06 * dxs;
        const e = Math.sqrt((dxs / 0.0074) ** 2 + (dyt / (dyt > 0 ? 0.0031 : 0.0024)) ** 2);
        if (eyeMode === 2) {
          if (e < 1) c = lidC;
          else if (e < 1.35 && dyt > 0) c = tint(c, mul(hairC, 0.5), 0.75 * (1 - sstep(1.05, 1.35, e)));
          else if (e < 1.25) c = tint(c, lidC, 0.4);
          else if (e < 2.2 && dyt > 0) c = mul(c, 0.94);
        } else if (eyeMode === 1 && e < 1.05) {
          const ir = Math.hypot(dxs, dy);
          c = ir < 0.0036 ? mul(irisC, 0.55) : sclera;
          m = MAT.sclera;
        }
      }
      // fosas nasales y sombra bajo el mentón
      if (lz > 0.03 && gs(ax, 0.0046, 0.0017) * gs(ly, -0.0292, 0.0011) > 0.45) c = mul(c, 0.45);
      if (ly < -0.062 && lz < 0.035) c = mul(c, 0.88);
      return { c, m };
    }, () => B.head);
    // normales de la cabeza para las capas de pelo y barba
    const hg = new THREE.BufferGeometry();
    hg.setAttribute('position', new THREE.Float32BufferAttribute(headPos, 3));
    hg.setIndex(head.idx);
    hg.computeVertexNormals();
    const hn = hg.attributes.normal.array as Float32Array;
    // capa desplazada sobre la cabeza (pelo o barba): solo se conservan los triángulos visibles
    const shell = (th: (i: number, x: number, y: number, z: number) => number, shade: (x: number, y: number, z: number, t: number) => Shade) => {
      const n = headPos.length / 3;
      const t = new Float32Array(n);
      const pos: number[] = [];
      for (let i = 0; i < n; i++) {
        const x = headPos[i * 3], y = headPos[i * 3 + 1], z = headPos[i * 3 + 2];
        t[i] = th(i, x, y, z);
        const d = t[i] > 0 ? t[i] : -0.0015;
        pos.push(x + hn[i * 3] * d, y + hn[i * 3 + 1] * d, z + hn[i * 3 + 2] * d);
      }
      const keep: number[] = [];
      for (let k = 0; k < head.idx.length; k += 3) {
        const a = head.idx[k], b = head.idx[k + 1], c = head.idx[k + 2];
        if (t[a] > 0 || t[b] > 0 || t[c] > 0) keep.push(a, b, c);
      }
      if (!keep.length) return;
      const remap = new Map<number, number>();
      const P: number[] = [];
      const TT: number[] = [];
      const idx = keep.map((v) => {
        let r = remap.get(v);
        if (r === undefined) {
          r = P.length / 3;
          remap.set(v, r);
          P.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]);
          TT.push(t[v]);
        }
        return r;
      });
      put({ pos: P, idx }, hc, (x, y, z, i) => shade(x - hc[0], y - hc[1], z - hc[2], TT[i]), () => B.head);
    };
    const S = HSTY[L.hair];
    const hairShade = (x: number, y: number, z: number, t: number) => {
      const n = noise(x * 520, y * 520, z * 520);
      const c = mul(hairC, (0.82 + 0.3 * n) * (1 + 0.12 * sstep(0.02, 0.07, y)) * (t < 0.002 ? 0.85 : 1));
      return { c, m: L.hair === 'slick' ? ([0.38, 0, 0.04] as V3) : MAT.hair };
    };
    if (lv < 2 && L.hair !== 'shaved') {
      const capOn = accs.has('cap');
      shell((i, x, y, z) => {
        const h = hairAt(L, hp[i], y, x, z);
        if (h.t <= 0.0006) return -1;
        let t = h.t;
        if (lv === 0 || S.noise > 0.002) {
          const nn = noise(x * S.freq, y * S.freq, z * S.freq) - 0.5;
          t += S.noise * nn * 1.6 * sstep(0.002, 0.006, h.t);
          if (L.hair === 'curly' || L.hair === 'afro') t += S.noise * (noise(x * S.freq * 2.1, y * S.freq * 2.1, z * S.freq * 2.1) - 0.5);
          if (S.groove) t += S.groove * Math.sin(hp[i] * 70 + Math.sin(y * 300) * (L.hair === 'wavy' ? 2 : 0.3));
        }
        if (L.hair === 'afro') t += 0.004 * sstep(0.0, 0.05, y);
        if (L.hair === 'fadeLow' || L.hair === 'fadeMid' || L.hair === 'textured') t += 0.0022 * gs(Math.abs(hp[i]), 0, 0.5) * sstep(0.03, 0.05, y); // tupé
        if (capOn && y > 0.012) t = Math.min(t, 0.002);
        return t - 0.0006;
      }, hairShade);
    }
    if (lv < 2 && (L.beard === 'short' || L.beard === 'full' || (lv === 0 && L.beard === 'mustache'))) {
      shell((i, x, y, z) => {
        const m = beardMask(x, y, Math.abs(hp[i]));
        if (m < 0.5) return -1;
        let t = L.beard === 'full' ? 0.0028 + 0.005 * gs(y, -0.068, 0.012) * sstep(0, 0.03, z) : L.beard === 'mustache' ? 0.0014 : 0.0009 + 0.0006 * gs(y, -0.064, 0.008);
        t *= sstep(0.5, 0.85, m);
        t += (noise(x * 900, y * 900, z * 900) - 0.5) * (L.beard === 'full' ? 0.0018 : 0.0005);
        return t;
      }, (x, y, z) => ({ c: tint(mul(hairC, 1.25 * (0.85 + 0.3 * noise(x * 800, y * 800, z * 800))), skin, 0.12), m: MAT.beard }));
    }
    // globos oculares: anillos concéntricos alrededor del eje de la mirada (pupila, iris, limbo, esclerótica)
    if (lv === 0) {
      const th = [Math.PI, 2.5, 1.9, 1.3, 0.9, 0.6, 0.48, 0.445, 0.41, 0.34, 0.2, 0.17, 0.12, 0];
      for (const sx of [-1, 1]) {
        const eye = grid(uni(18), th.map((v) => v), (u, theta, o) => {
          const a = u * Math.PI * 2;
          const r = ER * (theta < 0.45 ? 1 + 0.035 * Math.cos((theta / 0.45) * (Math.PI / 2)) : 1);
          // eje +y → +z (rotación de 90° alrededor de x)
          const px = Math.sin(theta) * Math.sin(a) * r, py = Math.cos(theta) * r, pz = Math.sin(theta) * Math.cos(a) * r;
          o[0] = px;
          o[1] = -pz;
          o[2] = py;
        }, true, true);
        put(eye, [hc[0] + sx * ex, hc[1] + EY, hc[2] + eyeZc], (x, y, z) => {
          const d = Math.hypot(x - (hc[0] + sx * ex), y - (hc[1] + EY));
          const ang = Math.asin(clamp(d / ER, 0, 1));
          if (z < hc[2] + eyeZc) return { c: mul(sclera, 0.7), m: MAT.sclera };
          if (ang < 0.17) return { c: C('#0d0b0a'), m: MAT.iris };
          if (ang < 0.43) return { c: tint(mul(irisC, 1.15), mul(irisC, 0.6), sstep(0.2, 0.42, ang)), m: MAT.iris };
          if (ang < 0.5) return { c: mul(irisC, 0.35), m: MAT.iris };
          return { c: tint(sclera, mul(sclera, 0.86), sstep(0.6, 1.4, ang)), m: MAT.sclera };
        }, () => B.eyes);
      }
    }
    // cejas: cinta curva pegada a la piel
    if (lv < 2) {
      const n = lv === 0 ? 12 : 6;
      for (const sx of [-1, 1]) {
        const pos: number[] = [];
        const idx: number[] = [];
        for (let i = 0; i <= n; i++) {
          const t = i / n;
          const x = (0.0058 + t * 0.026) * F.es;
          const yc = EY + 0.0106 + 0.0042 * Math.sin(Math.PI * Math.pow(t, 0.8)) - 0.0012 * t + (F.smile - 0.4) * 0.0006;
          const thk = (fem ? 0.0019 : 0.0028) * (1 - t) + 0.0009 * t;
          for (const s of [-1, 1]) {
            const yy = yc + (s * thk) / 2;
            pos.push(sx * x, yy, faceZ(F, x, yy, eyeMode, eyeZc) + 0.00065);
          }
        }
        for (let i = 0; i < n; i++) {
          const a = i * 2, b = i * 2 + 2, c = i * 2 + 3, d = i * 2 + 1;
          if (sx > 0) idx.push(a, b, c, a, c, d);
          else idx.push(a, c, b, a, d, c);
        }
        put({ pos, idx }, hc, flat(mul(hairC, 0.9), MAT.hair), () => B.head);
      }
    }
    // orejas: elipsoide aplanado con concha hundida y hélice
    for (const sx of [-1, 1]) {
      const n = lv === 0 ? 14 : lv === 1 ? 8 : 5;
      const ear = blob(n, n, (ux, uy, uz, o) => {
        let x = ux * 0.0046;
        const y = uy * 0.0175;
        const z = uz * 0.0105;
        if (ux > 0.2 && lv === 0) x -= 0.0032 * Math.exp(-((uy / 0.55) ** 2 + ((uz + 0.1) / 0.6) ** 2) * 1.5);
        const lobe = uy < -0.5 ? 1 - 0.25 * (uz + 1) : 1;
        // inclinación hacia atrás y separación de la cabeza
        const ca = Math.cos(0.2), sa = Math.sin(0.2);
        o[0] = sx * (x + 0.002 + 0.0035 * (uz < 0 ? -uz : 0));
        o[1] = y * ca - z * sa * lobe;
        o[2] = y * sa + z * ca;
      });
      if (sx < 0) for (let i = 0; i < ear.idx.length; i += 3) [ear.idx[i + 1], ear.idx[i + 2]] = [ear.idx[i + 2], ear.idx[i + 1]];
      put(ear, [hc[0] + sx * (EAR[0] * F.hw), hc[1] + EAR[1], hc[2] + EAR[2]], (x, y, z) => {
        const lx = Math.abs(x - hc[0]);
        return { c: lx < EAR[0] * F.hw + 0.004 ? mul(blushC, 0.86) : blushC, m: MAT.skin };
      }, () => B.head);
    }
    // pelo largo: cortinas con grosor, coleta y moño
    if (lv < 2 && (L.hair === 'bob' || L.hair === 'long')) {
      const long = L.hair === 'long';
      const a0 = long ? 0.95 : 1.0;
      const nu = lv === 0 ? 34 : 16;
      const nv = lv === 0 ? 16 : 8;
      const pos: number[] = [];
      const idx: number[] = [];
      const yTop = 0.018;
      const lenAt = (a: number) => (long ? mix(-0.078, -0.2, sstep(1.7, 2.4, a)) : mix(-0.066, -0.074, sstep(1.3, 2.4, a)));
      for (let i = 0; i <= nu; i++) {
        const ph = a0 + (i / nu) * (Math.PI * 2 - 2 * a0);
        const a = Math.abs(ph > Math.PI ? ph - Math.PI * 2 : ph);
        const end = lenAt(a);
        const thk = 0.0045 * sstep(0, 0.12, i / nu) * sstep(1, 0.88, i / nu) + 0.0002;
        for (let j = 0; j < nv * 2; j++) {
          const outer = j < nv;
          const t = outer ? j / (nv - 1) : 1 - (j - nv) / (nv - 1);
          const y = mix(yTop, end, t);
          const rh = y > -0.06 ? ringR(a, Math.max(y, -0.06)) : ringR(a, -0.06);
          let r = Math.max(rh, ringR(a, -0.03) * 0.92) + 0.0075 + (y < -0.06 ? (-0.06 - y) * (a > 2 ? 0.3 : 0.12) : 0);
          r += 0.0016 * Math.sin(ph * 40 + y * 120);
          if (!long) r += 0.004 * sstep(-0.05, -0.07, y);
          r += outer ? thk / 2 : -thk / 2;
          pos.push(Math.sin(ph) * r * F.hw, y, Math.cos(ph) * r);
        }
      }
      const R = nv * 2;
      for (let i = 0; i < nu; i++)
        for (let j = 0; j < R; j++) {
          const j1 = (j + 1) % R;
          const a = i * R + j, b = (i + 1) * R + j, c = (i + 1) * R + j1, d = i * R + j1;
          idx.push(a, c, b, a, d, c);
        }
      put({ pos, idx }, hc, (x, y, z) => hairShade(x - hc[0], y - hc[1], z - hc[2], 0.006), () => B.head);
    }
    if (lv < 2 && L.hair === 'ponytail') {
      const t = tube([[0, 0.014, -0.058], [0, -0.006, -0.074], [0, -0.04, -0.082], [0, -0.075, -0.078], [0, -0.1, -0.07]], [0.0105, 0.0125, 0.0105, 0.007, 0.003], seg, { mod: (i, a) => 1 + 0.06 * Math.sin(a * 7 + i) });
      put(t, hc, (x, y, z) => hairShade(x - hc[0], y - hc[1], z - hc[2], 0.006), () => B.head);
      put(tube([[0, 0.016, -0.06], [0, 0.002, -0.07]], [0.0095, 0.0095], seg), hc, flat(mul(hairC, 0.5), MAT.plastic), () => B.head);
    }
    if (lv < 2 && L.hair === 'bun') {
      const b = blob(seg + 2, seg, (ux, uy, uz, o) => {
        const k = 1 + 0.08 * (noise(ux * 3 + 5, uy * 3, uz * 3) - 0.5);
        o[0] = ux * 0.021 * k;
        o[1] = uy * 0.017 * k + 0.038;
        o[2] = uz * 0.019 * k - 0.056;
      });
      put(b, hc, (x, y, z) => hairShade(x - hc[0], y - hc[1], z - hc[2], 0.006), () => B.head);
    }

    // ---------- cuello y torso ----------
    put(tube([[0, 0.81, -0.013], [0, 0.85, -0.008], [0, 0.88, -0.004], [0, 0.908, 0]], [neckR * 1.06, neckR, neckR * 0.97, neckR * 0.95], seg, { cap0: false, cap1: false }), [0, 0, 0], (x, y, z) => ({ c: y > 0.872 && z < 0 ? tint(skin, hairC, 0.15 * hairDens0(L, x, y)) : mul(skin, y < 0.83 ? 0.95 : 1), m: MAT.skin }), (x, y) => [B.chest, B.head, sstep(0.85, 0.895, y)]);

    const TP = L.top;
    const L0 = { tee: 0.004, oversized: 0.014, shirt: 0.005, hoodie: 0.012, knit: 0.007, turtle: 0.005, tech: 0.009, blazer: 0.008, jersey: 0.004 }[TP];
    const tucked = TP === 'shirt';
    const hemY = { tee: 0.545, oversized: 0.52, shirt: 0.575, hoodie: 0.528, knit: 0.54, turtle: 0.548, tech: 0.53, blazer: 0.505, jersey: 0.542 }[TP];
    const boxy = TP === 'oversized' || TP === 'hoodie' || TP === 'blazer' ? 2.6 : 2.25;
    const pL = L.bottom === 'jogger' || L.bottom === 'wide' || L.bottom === 'jeans' ? 0.006 : 0.004;
    const rowsN = lv === 0 ? 34 : lv === 1 ? 18 : 8;
    const tys: number[] = [0.462];
    for (let i = 1; i <= rowsN; i++) tys.push(0.462 + ((0.856 - 0.462) * i) / rowsN);
    if (lv < 2) tys.push(hemY + 0.006, hemY + 0.0006, hemY - 0.0006);
    if (tucked && lv < 2) tys.push(0.574, 0.586, 0.5875);
    tys.sort((a, b) => a - b);
    const ribBand = TP === 'knit' || TP === 'hoodie' || TP === 'turtle' ? 0.016 : 0;
    const isTop = (y: number) => y >= hemY;
    const torsoCols = lv === 0 ? 34 : lv === 1 ? 18 : 8;
    const torso = grid(uni(torsoCols).map((u) => u * Math.PI * 2), tys, (ph, y, o) => {
      const [a0, f0, b0, zc] = torsoAt(y, fem);
      const topRow = isTop(y);
      let add = topRow ? L0 : pL;
      if (topRow && ribBand && y < hemY + ribBand) add -= 0.003;
      if (tucked && y > 0.574 && y < 0.587) add = pL + 0.002; // cinturón
      if (TP === 'oversized' && topRow) add += 0.006 * sstep(0.7, 0.55, y);
      const sp = Math.sin(ph), cp = Math.cos(ph);
      const n = topRow ? boxy : 2.2;
      const ex2 = 2 / n;
      const a = a0 * bw + add, d = (cp >= 0 ? f0 : b0) * bw + add;
      let x = a * Math.sign(sp) * Math.abs(sp) ** ex2;
      let z = d * Math.sign(cp) * Math.abs(cp) ** ex2;
      // relieve de prendas
      let bump = 0;
      if (topRow && lv < 2) {
        if (ribBand && y < hemY + ribBand) bump += 0.0009 * Math.sin(ph * 60);
        if (TP === 'knit' || TP === 'turtle') bump += 0.00035 * Math.sin(ph * 110);
        if (TP === 'hoodie' && cp > 0) bump += 0.0045 * sstep(0.06, 0.05, Math.abs(x)) * sstep(0.555, 0.565, y) * sstep(0.635, 0.625, y);
        if (TP === 'blazer' && cp > 0) {
          const vw = 0.004 + (0.8 - y) * 0.28;
          if (y > 0.6) bump += 0.0022 * gs(Math.abs(x), vw + 0.008, 0.006);
        }
        if (TP === 'oversized' || TP === 'hoodie') bump += 0.0012 * Math.sin(y * 160 + ph * 2) * sstep(0.62, 0.56, y);
        if (TP === 'tech' && cp > 0) bump += 0.001 * gs(x, 0, 0.002);
      }
      if (!topRow && lv < 2 && cp > 0) bump += 0.0008 * gs(Math.abs(x), 0.04, 0.01) * sstep(0.52, 0.5, y); // pinzas del pantalón
      const rr = Math.hypot(x, z) || 1;
      x += (x / rr) * bump;
      z += (z / rr) * bump;
      o[0] = x;
      o[1] = y;
      o[2] = z + zc;
    }, true, true);
    const topShade = (x: number, y: number, z: number): Shade => {
      if (y < hemY - 0.0003) {
        if (tucked && y > 0.574) return { c: C('#2a211c'), m: MAT.leather };
        return { c: mul(bot, y < 0.5 && Math.abs(x) < 0.02 ? 0.85 : 1), m: L.bottom === 'jeans' ? MAT.denim : MAT.cotton };
      }
      let c: T.Color = top;
      const front = z > 0.01;
      const ax = Math.abs(x);
      if (ribBand && y < hemY + ribBand) c = mul(top, 0.9);
      if (y < hemY + 0.0015) c = mul(top, 0.8);
      if (TP === 'jersey') {
        const sideP = ax > 0.07 && y < 0.77;
        const shoulder = y > 0.79 || (y > 0.775 && ax > 0.06);
        if (sideP || shoulder) c = acc2;
        if (Math.abs(ax - 0.07) < 0.002 && y < 0.77) c = C('#e8e4dc');
        if (front && Math.abs(x - 0.045) < 0.0075 && Math.abs(y - 0.735) < 0.007) c = (Math.abs(x - 0.045) + Math.abs(y - 0.735)) < 0.0075 ? C('#e8e4dc') : c; // emblema
      }
      if (TP === 'blazer' && front) {
        const vw = 0.004 + (0.8 - y) * 0.28;
        if (y > 0.6 && ax < vw) c = acc2;
        else if (y > 0.6 && ax < vw + 0.014) c = mul(top, 0.86);
      }
      if (TP === 'tech' && front) {
        if (ax < 0.0018) c = mul(top, 0.55);
        if (Math.abs(y - (0.735 - (x - 0.03) * 0.3)) < 0.0012 && x > 0.02 && x < 0.07) c = mul(top, 0.6);
      }
      if (TP === 'shirt' && front && ax < 0.006) c = ax < 0.0012 ? mul(top, 0.84) : mul(top, 0.96);
      if (TP === 'hoodie' && front && ax < 0.06 && y > 0.555 && y < 0.637 && (Math.abs(y - 0.637) < 0.0015 || Math.abs(ax - 0.058) < 0.0015)) c = mul(top, 0.8);
      // oclusión: axilas, bajo el cuello, laterales
      const ao = 1 - 0.18 * gs(ax, 0.085, 0.012) * gs(y, 0.765, 0.02) - 0.08 * sstep(0.8, 0.85, y);
      return { c: ao < 1 ? mul(c, ao) : c, m: fab };
    };
    put(torso, [0, 0, 0], topShade, (x, y) => {
      if (y < 0.56) return B.root;
      if (y < 0.62) return [B.root, B.spine, sstep(0.56, 0.62, y)];
      if (y < 0.67) return B.spine;
      if (y < 0.74) return [B.spine, B.chest, sstep(0.67, 0.74, y)];
      return B.chest;
    });
    // cuellos de prenda, capucha, cordones, solapas, cremallera, insignia
    const nb: V3 = [0, 0.842, -0.006];
    const ringAt = (r: number, y: number, z0: number, rad: number, sq = 1): Mesh => {
      const n = lv === 0 ? 24 : 12;
      const path: V3[] = [];
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2;
        path.push([Math.sin(a) * r * sq, y - 0.006 * Math.cos(a), z0 + Math.cos(a) * r]);
      }
      return tube(path, path.map(() => rad), lv === 0 ? 8 : 5, { cap0: false, cap1: false });
    };
    if (lv < 2) {
      if (TP === 'tee' || TP === 'oversized' || TP === 'knit' || TP === 'jersey') put(ringAt(neckR + 0.006, nb[1], nb[2], 0.0032, 1.12), [0, 0, 0], flat(TP === 'jersey' ? acc2 : mul(top, 0.92), fab), () => B.chest);
      if (TP === 'turtle') {
        const r0 = neckR + 0.0065;
        put(tube([[0, 0.826, -0.012], [0, 0.85, -0.008], [0, 0.862, -0.006], [0, 0.868, -0.005]], [r0 + 0.006, r0 + 0.001, r0 + 0.0025, r0 + 0.002], lv === 0 ? 18 : 10, { cap0: false, cap1: false, mod: (i, a) => 1 + (lv === 0 ? 0.03 * Math.sin(a * 22) : 0) }), [0, 0, 0], flat(mul(top, 0.95), MAT.knit), (x, y) => [B.chest, B.head, 0.3 * sstep(0.85, 0.87, y)]);
      }
      if (TP === 'hoodie') {
        put(tube([[-0.05, 0.835, -0.01], [-0.045, 0.85, -0.045], [0, 0.858, -0.065], [0.045, 0.85, -0.045], [0.05, 0.835, -0.01]], [0.014, 0.018, 0.02, 0.018, 0.014], seg), [0, 0, 0], flat(mul(top, 0.9), MAT.cotton), () => B.chest);
        for (const sx of [-1, 1]) put(tube([[sx * 0.016, 0.83, 0.036], [sx * 0.018, 0.79, 0.058], [sx * 0.019, 0.75, 0.066]], [0.0014, 0.0014, 0.0014], 5), [0, 0, 0], flat(C('#e9e4da'), MAT.cotton), () => B.chest);
      }
      if (TP === 'tech') put(ringAt(neckR + 0.009, 0.845, -0.008, 0.006, 1.08), [0, 0, 0], flat(mul(top, 0.92), MAT.tech), () => B.chest);
      if (TP === 'shirt' || TP === 'blazer') {
        for (const sx of [-1, 1]) {
          const w = blob(8, 6, (ux, uy, uz, o) => {
            o[0] = sx * (0.012 + ux * 0.012 * sx * 0.9 + 0.012);
            o[1] = 0.836 + uy * 0.009 - Math.max(0, ux * sx) * 0.006;
            o[2] = 0.028 + uz * 0.002 + Math.max(0, -ux * sx) * 0.004;
          });
          put(w, [0, 0, 0], flat(TP === 'blazer' ? acc2 : mul(top, 1.02), MAT.cotton), () => B.chest);
        }
        put(ringAt(neckR + 0.004, 0.846, -0.008, 0.0035, 1.1), [0, 0, 0], flat(TP === 'blazer' ? acc2 : top, MAT.cotton), () => B.chest);
      }
      if (TP === 'blazer') put(blob(6, 5, (ux, uy, uz, o) => ((o[0] = ux * 0.003), (o[1] = 0.62 + uy * 0.003), (o[2] = torsoAt(0.62, fem)[1] * bw + L0 + 0.002 + uz * 0.0015))), [0, 0, 0], flat(C('#1a1a1a'), MAT.plastic), () => B.spine);
      if (accs.has('badge')) {
        const zf = torsoAt(0.735, fem)[1] * bw + L0 + 0.004 * 0.9;
        const bd = blob(10, 6, (ux, uy, uz, o) => {
          const k = (v: number) => Math.sign(v) * Math.abs(v) ** 0.35;
          o[0] = 0.046 + k(ux) * 0.0085;
          o[1] = 0.736 + k(uy) * 0.0125;
          o[2] = zf - 0.003 * Math.abs(0.046 / 0.09) + uz * 0.0012;
        });
        put(bd, [0, 0, 0], (x, y, z) => {
          if (z < zf - 0.003) return { c: C('#d9d5cb'), m: MAT.plastic };
          if (y > 0.744) return { c: C(RED), m: MAT.plastic };
          if (Math.abs(x - 0.046) < 0.0045 && Math.abs(y - 0.733) < 0.0035) return { c: C('#141414'), m: MAT.plastic };
          return { c: C('#efece6'), m: MAT.plastic };
        }, () => B.chest);
      }
      if (accs.has('neckphones')) {
        const r = neckR + 0.014;
        const path: V3[] = [];
        for (let i = 0; i <= 12; i++) {
          const a = Math.PI * 0.62 + (i / 12) * Math.PI * 0.76;
          path.push([Math.sin(a) * r * 1.15, 0.852 + 0.004 * Math.cos(a), -0.008 + Math.cos(a) * r]);
        }
        put(tube(path, path.map(() => 0.003), 6), [0, 0, 0], flat(metal, MAT.plastic), () => B.chest);
        for (const sx of [-1, 1]) put(blob(10, 8, (ux, uy, uz, o) => ((o[0] = sx * 0.042 + ux * 0.008), (o[1] = 0.83 + uy * 0.017), (o[2] = 0.03 + uz * 0.015))), [0, 0, 0], (x, y, z) => ({ c: Math.abs(x) > 0.045 ? metal : C('#2a2b2e'), m: MAT.plastic }), () => B.chest);
      }
    }

    // ---------- brazos y manos ----------
    const sleeve = TP === 'tee' || TP === 'jersey' ? 'short' : TP === 'oversized' ? 'elbow' : 'long';
    const sl = sleeve === 'long' ? 0 : sleeve === 'short' ? (TP === 'jersey' ? 0.55 : 0.45) : 0.88;
    const sleeveL = TP === 'oversized' ? 0.011 : TP === 'hoodie' || TP === 'tech' ? 0.007 : TP === 'blazer' ? 0.006 : 0.004;
    for (const [k, sx] of [[0, -1], [1, 1]] as const) {
      const shAbs: V3 = [sx * SX, SH_Y, -0.004];
      const elAbs: V3 = [shAbs[0], SH_Y - UPPER, -0.004];
      const hdAbs: V3 = [shAbs[0], SH_Y - UPPER - FORE, -0.004];
      // deltoides / copa de manga
      const dr = (TP === 'oversized' ? 0.031 : TP === 'blazer' ? 0.03 : 0.027) * lw;
      put(blob(seg + 2, seg, (ux, uy, uz, o) => ((o[0] = ux * dr), (o[1] = uy * dr * (uy < 0 ? 1.25 : 0.72) - 0.006 - (TP === 'oversized' ? 0.004 : 0)), (o[2] = uz * dr * 0.92))), shAbs, flat(top, fab), () => B.sh[k]);
      // brazo: radios anatómicos + manga con escalón en el dobladillo
      const ua = [0, 0.08, 0.25, 0.45, 0.65, 0.85, 1.0];
      const ur = [0.026, 0.0265, 0.0265, 0.025, 0.0222, 0.0198, 0.0186].map((r) => r * lw * (fem ? 0.9 : 1));
      const path: V3[] = [];
      const rad: number[] = [];
      const cls: number[] = [];
      const pushRow = (t: number, r: number, c: number) => {
        path.push([0, -0.004 - t * UPPER * 0.96, 0]);
        rad.push(r);
        cls.push(c);
      };
      for (let i = 0; i < ua.length; i++) {
        const t = ua[i];
        const inSleeve = sleeve === 'long' || t <= sl;
        if (lv < 2 && sleeve !== 'long' && i > 0 && ua[i - 1] < sl && t > sl) {
          const r = pw(ua.map((u, j) => [u, ur[j]]), sl);
          pushRow(sl - 0.03, r + sleeveL + 0.002, 1);
          pushRow(sl, r + sleeveL + 0.0025, 1);
          pushRow(sl + 0.0005, r, 0);
        }
        pushRow(t, ur[i] + (inSleeve ? sleeveL : 0), inSleeve ? 1 : 0);
      }
      const upper = tube(path, rad, seg, { mod: (i, a) => (cls[i] ? 1 + 0.015 * Math.sin(a * 3 + i) : 1 + 0.07 * gs(i, 3.5, 1.5) * Math.max(0, Math.cos(a)) + 0.04 * gs(i, 2.5, 1.2) * Math.max(0, -Math.cos(a))) });
      put(upper, shAbs, (x, y) => ({ c: y > shAbs[1] - sl * UPPER - 0.0004 || sleeve === 'long' ? top : skin, m: y > shAbs[1] - sl * UPPER - 0.0004 || sleeve === 'long' ? fab : MAT.skin }), () => B.sh[k]);
      // codo
      const elR = (sleeve === 'short' ? 0.0186 : 0.0186 + sleeveL) * lw * (fem ? 0.9 : 1);
      put(blob(seg, seg - 2, (ux, uy, uz, o) => ((o[0] = ux * elR), (o[1] = uy * elR), (o[2] = uz * elR))), elAbs, flat(sleeve === 'short' ? skin : top, sleeve === 'short' ? MAT.skin : fab), () => B.el[k]);
      // antebrazo
      const fa = [0, 0.12, 0.3, 0.55, 0.8, 1.0];
      const fr = [0.0186, 0.0208, 0.0202, 0.0168, 0.0138, 0.0128].map((r) => r * lw * (fem ? 0.9 : 1));
      const fp: V3[] = [];
      const frr: number[] = [];
      const fc: number[] = [];
      const longS = sleeve === 'long' || (sleeve === 'elbow' && false);
      const cuff = 0.86;
      for (let i = 0; i < fa.length; i++) {
        const t = fa[i];
        if (longS && i > 0 && fa[i - 1] < cuff && t >= cuff && lv < 2) {
          const r = pw(fa.map((u, j) => [u, fr[j]]), cuff);
          fp.push([0, -cuff * FORE, 0]);
          frr.push(r + sleeveL * 0.9);
          fc.push(1);
          fp.push([0, -(cuff + 0.005) * FORE, 0]);
          frr.push(r + sleeveL * (ribBand ? 0.45 : 0.75));
          fc.push(2);
        }
        if (longS && t === 1) {
          fp.push([0, -0.985 * FORE, 0]);
          frr.push(fr[i] + sleeveL * (ribBand ? 0.45 : 0.7));
          fc.push(2);
          fp.push([0, -0.99 * FORE, 0]);
          frr.push(fr[i] * 0.98);
          fc.push(0);
        }
        fp.push([0, -t * FORE, 0]);
        frr.push(fr[i] + (longS && t < 0.99 ? sleeveL * (t < cuff ? 1 : 0.6) : 0));
        fc.push(longS && t < 0.99 ? 1 : 0);
      }
      const fore = tube(fp, frr, seg, { mod: (i, a) => (fc[i] ? 1 + 0.02 * Math.sin(a * 4 + i * 2) : (1 + 0.15 * sstep(0.5, 1, fa[Math.min(i, fa.length - 1)] ?? 1) * (Math.abs(Math.cos(a)) - 0.5))) });
      put(fore, elAbs, (x, y) => {
        const t = (elAbs[1] - y) / FORE;
        if (longS && t < 0.988) return { c: t > cuff ? mul(top, ribBand ? 0.88 : 0.95) : top, m: fab };
        if (sleeve === 'elbow' && t < 0.08) return { c: top, m: fab };
        return { c: skin, m: MAT.skin };
      }, () => B.el[k]);
      // reloj en la muñeca izquierda (x > 0)
      if (accs.has('watch') && sx > 0 && lv < 2) {
        const wy = -0.94 * FORE;
        const rw = fr[5] * 1.08 + (longS ? 0.002 : 0) + 0.0012;
        const pathW: V3[] = [];
        for (let i = 0; i <= 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          pathW.push([Math.sin(a) * rw * 0.85, wy, Math.cos(a) * rw * 1.12]);
        }
        put(tube(pathW, pathW.map(() => 0.0017), 5, { cap0: false, cap1: false }), elAbs, flat(mul(metal, 0.8), MAT.metal), () => B.el[k]);
        put(blob(10, 6, (ux, uy, uz, o) => ((o[0] = sx * (rw * 0.85 + 0.0012) + ux * 0.0018), (o[1] = wy + uy * 0.0058), (o[2] = uz * 0.0058))), elAbs, (x) => ({ c: Math.abs(x - elAbs[0]) > rw * 0.85 + 0.0022 ? C('#1b1c1f') : metal, m: Math.abs(x - elAbs[0]) > rw * 0.85 + 0.0022 ? MAT.iris : MAT.metal }), () => B.el[k]);
      }
      // mano: palma, pulgar y dedos con curvatura relajada (alta); manopla (media); volumen (lejos)
      const palmSide = -sx; // la palma mira al cuerpo
      const handShade = flat(mul(skin, 1.0), MAT.skin);
      const hsc = (m: Mesh) => ((m.pos = m.pos.map((v) => v * 0.86)), m);
      if (lv === 2) {
        put(hsc(blob(5, 4, (ux, uy, uz, o) => ((o[0] = ux * 0.01), (o[1] = -0.045 + uy * 0.045), (o[2] = uz * 0.021)))), hdAbs, handShade, () => B.hand[k]);
      } else {
        put(hsc(blob(lv === 0 ? 14 : 8, lv === 0 ? 10 : 6, (ux, uy, uz, o) => {
          o[0] = ux * 0.0095 * (1 - 0.25 * Math.max(0, -uy)) + palmSide * 0.0015 * (uy + 1);
          o[1] = -0.031 + uy * 0.03;
          o[2] = uz * 0.0235 * (1 - 0.18 * Math.max(0, uy));
        })), hdAbs, handShade, () => B.hand[k]);
        if (lv === 0) {
          const fz = [0.0158, 0.0053, -0.0052, -0.0152];
          const fl = [0.042, 0.046, 0.043, 0.034];
          const fr0 = [0.0058, 0.006, 0.0056, 0.0049];
          for (let f = 0; f < 4; f++) {
            const pts: V3[] = [[0, -0.054 + (f === 3 ? 0.004 : 0), fz[f]]];
            const curl = [0.32, 0.72, 1.12];
            const seglen = [0.45, 0.3, 0.25];
            for (let s = 0; s < 3; s++) {
              const p = pts[pts.length - 1];
              const c = curl[s] + f * 0.06;
              const l = fl[f] * seglen[s];
              pts.push([p[0] + palmSide * Math.sin(c) * l, p[1] - Math.cos(c) * l, p[2] - (fz[f] * 0.06 * (s + 1))]);
            }
            put(hsc(tube(pts, [fr0[f], fr0[f] * 0.95, fr0[f] * 0.86, fr0[f] * 0.78], 7)), hdAbs, handShade, () => B.hand[k]);
          }
          const tp: V3[] = [[palmSide * 0.004, -0.016, 0.019]];
          const td = [palmSide * 0.35, -0.62, 0.7];
          const tl = Math.hypot(...td);
          tp.push([tp[0][0] + (td[0] / tl) * 0.022, tp[0][1] + (td[1] / tl) * 0.022, tp[0][2] + (td[2] / tl) * 0.022]);
          tp.push([tp[1][0] + palmSide * 0.01, tp[1][1] - 0.016, tp[1][2] + 0.004]);
          put(hsc(tube(tp, [0.0075, 0.0068, 0.0058], 7)), hdAbs, handShade, () => B.hand[k]);
        } else {
          put(hsc(blob(8, 6, (ux, uy, uz, o) => ((o[0] = palmSide * 0.006 + ux * 0.0075), (o[1] = -0.071 + uy * 0.02), (o[2] = uz * 0.02)))), hdAbs, handShade, () => B.hand[k]);
          put(hsc(tube([[palmSide * 0.004, -0.016, 0.019], [palmSide * 0.009, -0.034, 0.03]], [0.007, 0.006], 6)), hdAbs, handShade, () => B.hand[k]);
        }
      }
    }

    // ---------- piernas, calcetines y calzado ----------
    for (const [k, sx] of [[0, -1], [1, 1]] as const) {
      const hipAbs: V3 = [sx * HX, HIP_Y, 0];
      const knAbs: V3 = [hipAbs[0], HIP_Y - THIGH, 0];
      const ftAbs: V3 = [hipAbs[0], HIP_Y - THIGH - SHIN, 0];
      const thR0 = (fem ? 0.052 : 0.048) * lw;
      const pT = L.bottom === 'pleated' ? 0.01 : L.bottom === 'wide' || L.bottom === 'jeans' ? 0.011 : L.bottom === 'jogger' ? 0.012 : 0.006;
      const den = L.bottom === 'jeans' ? MAT.denim : MAT.cotton;
      put(blob(seg + 2, seg, (ux, uy, uz, o) => ((o[0] = ux * (thR0 + pT * 0.5)), (o[1] = uy * (thR0 + pT * 0.5)), (o[2] = uz * (thR0 + pT * 0.5)))), hipAbs, flat(bot, den), () => B.hip[k]);
      const ta = [0, 0.1, 0.3, 0.55, 0.8, 1.0];
      const tr = [thR0, thR0 * 1.02, thR0 * 0.94, thR0 * 0.83, thR0 * 0.72, 0.034 * lw];
      const thigh = tube(ta.map((t) => [0, 0.01 - t * THIGH, 0] as V3), tr.map((r) => r + pT), seg, {
        mod: (i, a) => 1 + 0.035 * gs(i, 3.5, 1.2) * Math.max(0, Math.cos(a)) + (L.bottom === 'pleated' && lv < 2 ? 0.05 * Math.exp(-((a % (Math.PI * 2)) ** 2) / 0.02) : 0) + (lv < 2 ? 0.012 * Math.sin(a * 5 + i * 1.7) : 0),
      });
      put(thigh, hipAbs, flat(bot, den), () => B.hip[k]);
      const knR = 0.034 * lw + pT;
      put(blob(seg, seg - 2, (ux, uy, uz, o) => ((o[0] = ux * knR), (o[1] = uy * knR), (o[2] = uz * knR))), knAbs, flat(bot, den), () => B.kn[k]);
      // espinilla y bajo
      const wide = L.bottom === 'wide' || L.bottom === 'jeans';
      const sa = [0, 0.12, 0.3, 0.55, 0.8, 0.95];
      const sr = [0.034, 0.035, 0.036, 0.03, 0.024, 0.022].map((r) => r * lw);
      const sp: V3[] = [];
      const srr: number[] = [];
      for (let i = 0; i < sa.length; i++) {
        const t = sa[i];
        let add = pT;
        if (wide) add = Math.max(pT, mix(0.012, 0.03, t));
        if (L.bottom === 'jogger' && t > 0.85) add = 0.004;
        if (L.bottom === 'straight' || L.bottom === 'pleated') add = Math.max(pT, mix(0.008, 0.016, t));
        sp.push([0, -t * SHIN, 0]);
        srr.push(sr[i] + add);
      }
      const hemR = srr[srr.length - 1];
      sp.push([0, -0.955 * SHIN, 0], [0, -0.96 * SHIN, 0], [0, -1.05 * SHIN, 0]);
      srr.push(hemR - 0.001, 0.021 * lw, 0.02 * lw);
      const shin = tube(sp, srr, seg, {
        cap1: false,
        mod: (i, a) => (i < 6 ? 1 + (i >= 1 && i <= 3 && !wide ? 0.0 : 0) + 0.02 * Math.sin(a * 4 + i * 2.3) * (lv < 2 ? 1 : 0) + (i >= 4 && lv < 2 ? 0.03 * Math.sin(a * 7) : 0) : 1),
      });
      put(shin, knAbs, (x, y, z) => {
        const t = (knAbs[1] - y) / SHIN;
        if (t > 0.958) return { c: C(L.shoe === 'leather' ? '#1c1c1e' : '#e3e0d8'), m: MAT.cotton };
        let c = bot;
        if (L.bottom === 'jogger' && t > 0.85) c = mul(bot, 0.85);
        if (L.bottom === 'jogger' && Math.abs(x - knAbs[0]) * sx > srr[2] * 0.85 && Math.abs(z) < 0.006) c = C('#e8e4dc');
        if (L.bottom === 'jeans' && Math.abs(x - knAbs[0]) * sx > srr[2] * 0.9 && Math.abs(z) < 0.002) c = mul(bot, 1.35);
        return { c, m: den };
      }, () => B.kn[k]);
      // zapato: esfera deformada a lo largo de z; suela plana con canto de color
      const shoe = L.shoe;
      const nu = lv === 0 ? 16 : lv === 1 ? 10 : 6;
      const nv = lv === 0 ? 22 : lv === 1 ? 12 : 6;
      const sole = C(L.sole ?? (shoe === 'sneaker' ? '#f2f0ea' : shoe === 'boot' ? '#2a2622' : '#1a1512'));
      const upperC = C(L.shoeCol);
      const len = shoe === 'boot' ? 0.152 : 0.146;
      const sh = grid(uni(nu), lin(nv), (u, v, o) => {
        const t = v; // 0 talón → 1 punta (eje +y de la rejilla = +z del pie)
        const a = u * Math.PI * 2;
        const cx = Math.sin(a), cy = Math.cos(a);
        const W = pw([[0, 0.012], [0.08, 0.02], [0.35, 0.023], [0.62, 0.026], [0.85, 0.023], [0.97, shoe === 'leather' ? 0.012 : 0.016], [1, 0.006]], t) * lw;
        const Hh = pw([[0, 0.02], [0.06, 0.05], [0.25, shoe === 'boot' ? 0.1 : 0.06], [0.42, shoe === 'boot' ? 0.085 : 0.05], [0.7, shoe === 'leather' ? 0.028 : 0.034], [0.95, 0.024], [1, 0.012]], t);
        const base = -0.0395 + 0.006 * sstep(0.88, 1, t) + 0.003 * sstep(0.1, 0, t);
        const top = cy > 0;
        const y = base + (top ? Math.pow(cy, 0.85) * Hh : cy * 0.0045);
        const x = cx * W * (top ? 1 - 0.18 * cy * cy : 1.04);
        o[0] = x;
        o[1] = y;
        o[2] = -0.03 + t * len;
      }, true, true);
      // la rejilla está a lo largo de "v" con u alrededor: la orientación depende de esta parametrización
      for (let i = 0; i < sh.idx.length; i += 3) {
        const tmp = sh.idx[i + 1];
        sh.idx[i + 1] = sh.idx[i + 2];
        sh.idx[i + 2] = tmp;
      }
      put(sh, ftAbs, (x, y, z) => {
        const ly = y - ftAbs[1];
        const lz = z - ftAbs[2];
        if (ly < -0.0355) return { c: sole, m: MAT.rubber };
        if (shoe === 'leather' && ly < -0.033) return { c: mul(upperC, 0.6), m: MAT.leather };
        if (shoe === 'sneaker') {
          if (lz < -0.018 && ly > -0.02) return { c: mul(upperC, 0.82), m: MAT.cotton };
          if (lz > 0.01 && lz < 0.06 && Math.abs(x - ftAbs[0]) < 0.008 && ly > -0.012) return { c: Math.sin(lz * 500) > 0.3 ? mul(upperC, 1.04) : mul(upperC, 0.86), m: MAT.cotton };
          return { c: upperC, m: MAT.cotton };
        }
        if (shoe === 'boot' && Math.abs(x - ftAbs[0]) < 0.006 && lz > -0.005 && lz < 0.05 && Math.sin(ly * 700) > 0.4) return { c: mul(upperC, 0.7), m: MAT.leather };
        return { c: upperC, m: MAT.leather };
      }, () => B.foot[k]);
    }

    // ---------- accesorios de cabeza ----------
    if (lv < 2) {
      const hT = HSTY[L.hair];
      const side = Math.max(0.0465 * F.hw + (hT.ears ? hT.side : Math.min(hT.side, 0.004)) + 0.003, 0.051);
      const topY = 0.069 + hT.top + 0.004 + (L.hair === 'afro' ? 0.006 : 0);
      if (accs.has('glasses')) {
        const rad = lv === 0 ? 0.00075 : 0.0012;
        for (const sx of [-1, 1]) {
          const loop: V3[] = [];
          for (let i = 0; i <= 18; i++) {
            const a = (i / 18) * Math.PI * 2;
            const c = Math.cos(a), s = Math.sin(a);
            const x = sx * ex + Math.sign(c) * Math.abs(c) ** 0.7 * 0.0105;
            const y = EY + Math.sign(s) * Math.abs(s) ** 0.75 * 0.0075 - 0.0005;
            loop.push([x, y, faceZ(F, Math.abs(ex), EY, eyeMode, eyeZc) + 0.0062 - 0.0025 * ((x - sx * ex) * sx > 0 ? ((x - sx * ex) * sx) / 0.0105 : 0)]);
          }
          put(tube(loop, loop.map(() => rad), 5, { cap0: false, cap1: false }), hc, flat(metal, MAT.plastic), () => B.head);
          const z0 = faceZ(F, Math.abs(ex), EY, eyeMode, eyeZc) + 0.0035;
          put(tube([[sx * (ex + 0.0105), EY + 0.002, z0], [sx * side, EY + 0.003, z0 - 0.012], [sx * side, EY + 0.002, EAR[2] - 0.004], [sx * (side - 0.002), EY - 0.008, EAR[2] - 0.012]], [rad, rad, rad, rad], 5), hc, flat(metal, MAT.plastic), () => B.head);
        }
        const zb = faceZ(F, 0, EY + 0.003, eyeMode, eyeZc) + 0.0045;
        put(tube([[-ex + 0.0105, EY + 0.002, zb - 0.002], [0, EY + 0.0035, zb], [ex - 0.0105, EY + 0.002, zb - 0.002]], [rad, rad, rad], 5), hc, flat(metal, MAT.plastic), () => B.head);
      }
      if (accs.has('headphones') || accs.has('gaming')) {
        const gam = accs.has('gaming');
        const band: V3[] = [];
        for (let i = 0; i <= 16; i++) {
          const a = -Math.PI / 2 + (i / 16) * Math.PI;
          band.push([Math.sin(a) * (side + 0.004), -0.004 + Math.cos(a) * (topY + 0.004), -0.004]);
        }
        put(tube(band, band.map(() => 0.0032), 6), hc, flat(gam ? C('#141416') : metal, MAT.plastic), () => B.head);
        for (const sx of [-1, 1]) {
          const cup = blob(12, 10, (ux, uy, uz, o) => ((o[0] = sx * (side + 0.008) + ux * (gam ? 0.009 : 0.0075)), (o[1] = EAR[1] + uy * (gam ? 0.021 : 0.019)), (o[2] = EAR[2] + uz * (gam ? 0.018 : 0.016))));
          put(cup, hc, (x) => ({ c: Math.abs(x - hc[0]) > side + 0.012 ? (gam ? C(RED) : metal) : C('#1d1e21'), m: MAT.plastic }), () => B.head);
        }
        if (gam) put(tube([[0.055, EAR[1] - 0.012, EAR[2] + 0.008], [0.05, -0.032, 0.03], [0.03, -0.04, 0.05], [0.016, -0.041, 0.058]], [0.0016, 0.0016, 0.0016, 0.0028], 5), hc, flat(C('#141416'), MAT.plastic), () => B.head);
      }
      if (accs.has('earrings')) for (const sx of [-1, 1]) put(blob(6, 5, (ux, uy, uz, o) => ((o[0] = sx * (EAR[0] + 0.004) + ux * 0.0018), (o[1] = EAR[1] - 0.017 + uy * 0.0018), (o[2] = EAR[2] + 0.002 + uz * 0.0018))), hc, flat(metal, MAT.metal), () => B.head);
      if (accs.has('cap')) {
        const capC = metal;
        const dome = grid(uni(lv === 0 ? 28 : 16), lin(lv === 0 ? 10 : 6).map((v) => 0.012 + v * 0.06), (ph, y, o) => {
          const r = ringR(Math.abs(ph), Math.min(y, 0.068)) + 0.0045;
          o[0] = Math.sin(ph) * r * F.hw;
          o[1] = y + 0.002;
          o[2] = Math.cos(ph) * r;
        }, false, true);
        put(dome, hc, (x, y) => ({ c: y < hc[1] + 0.017 ? mul(capC, 0.85) : capC, m: MAT.cotton }), () => B.head);
        put(blob(16, 6, (ux, uy, uz, o) => ((o[0] = ux * 0.04), (o[1] = 0.017 + uy * 0.0022 - 0.006 * ux * ux), (o[2] = 0.05 + (uz + 1) * 0.017))), hc, flat(mul(capC, 0.9), MAT.cotton), () => B.head);
      }
    }

    const g = merge(parts, false)!;
    parts.forEach((p) => p.dispose());
    hg.dispose();
    g.scale(L.h, L.h, L.h);
    g.computeBoundingSphere();
    return g;
  };

  // Esqueleto compartido por los tres niveles.
  const skeleton = (s: number) => {
    const abs: V3[] = [];
    const bones: T.Bone[] = [];
    const bone = (p: V3, parent?: number) => {
      const b = new THREE.Bone();
      const pa = parent === undefined ? [0, 0, 0] : abs[parent];
      b.position.set((p[0] - pa[0]) * s, (p[1] - pa[1]) * s, (p[2] - pa[2]) * s);
      if (parent !== undefined) bones[parent].add(b);
      abs.push(p);
      bones.push(b);
      return bones.length - 1;
    };
    bone([0, 0, 0]);
    bone([0, 0.57, 0], 0);
    bone([0, 0.7, 0], 1);
    bone(HEAD_P, 2);
    bone([0, HCEN[1] + EY, 0], 3);
    return { bones, bone, abs };
  };

  const person = (parent: T.Object3D, id: string): Person => {
    const look = CAST[id] ?? CAST.walker1;
    const s = look.h;
    const g = new THREE.Group();
    g.userData.what = `persona ${id}`;
    parent.add(g);
    // Sombra de contacto bajo los pies: ancla a la persona al suelo (las luces interiores no proyectan sombra).
    const foot = new THREE.Mesh(contactGeo, contactShadow(THREE));
    foot.rotation.x = -Math.PI / 2;
    foot.position.y = 0.006;
    foot.scale.setScalar(0.38 * s);
    g.add(foot);
    const { bones, bone } = skeleton(s);
    const SX = (look.sex === 'f' ? 0.09 : 0.099) * (1 + 0.04 * look.build);
    const HX = look.sex === 'f' ? 0.054 : 0.05;
    const arms: T.Bone[] = [], elbows: T.Bone[] = [], hands: T.Bone[] = [], legs: T.Bone[] = [], knees: T.Bone[] = [], feet: T.Bone[] = [];
    for (const sx of [-1, 1]) {
      const a = bone([sx * SX, SH_Y, -0.004], 2);
      const e = bone([sx * SX, SH_Y - UPPER, -0.004], a);
      const h = bone([sx * SX, SH_Y - UPPER - FORE, -0.004], e);
      arms.push(bones[a]);
      elbows.push(bones[e]);
      hands.push(bones[h]);
    }
    for (const sx of [-1, 1]) {
      const hp = bone([sx * HX, HIP_Y, 0], 0);
      const kn = bone([sx * HX, HIP_Y - THIGH, 0], hp);
      const ft = bone([sx * HX, HIP_Y - THIGH - SHIN, 0], kn);
      legs.push(bones[hp]);
      knees.push(bones[kn]);
      feet.push(bones[ft]);
    }
    // índices esperados por build(): 0 raíz, 1 columna, 2 pecho, 3 cabeza, 4 ojos, 5-7 brazo der., 8-10 brazo izq., 11-13 pierna der., 14-16 pierna izq.
    const order = [bones[0], bones[1], bones[2], bones[3], bones[4], arms[0], elbows[0], hands[0], arms[1], elbows[1], hands[1], legs[0], knees[0], feet[0], legs[1], knees[1], feet[1]];
    g.add(bones[0]);
    const sk = new THREE.Skeleton(order);
    const lod = new THREE.LOD();
    g.add(lod);
    g.updateWorldMatrix(true, true);
    // Enlace en la pose de reposo, fijado ahora: las mallas pueden generarse mucho después, con la persona ya sentada.
    sk.calculateInverses();
    const bindM = lod.matrixWorld.clone();
    const mk = (lv: Lv) => {
      const m = new THREE.SkinnedMesh(build(look, lv), mat);
      m.castShadow = true;
      m.receiveShadow = lv < 2;
      lod.add(m);
      m.updateWorldMatrix(true, false);
      m.bind(sk, bindM);
      lod.remove(m);
      return m;
    };
    const mkFar = () => {
      if (!lod.levels.length) lod.addLevel(mk(2), 0, 0.15);
    };
    if (lazy && people.length) queue.push(mkFar);
    else mkFar(); // la primera persona se monta ya: con ella se adelanta el shader de todas
    // el nivel medio se construye cuando alguien se acerca (mkMid): de lejos no se ve
    const p: Person = {
      g, id, look, s, root: bones[0], spine: bones[1], chest: bones[2], head: bones[3], eyes: bones[4], arms, elbows, hands, legs, knees, feet, lod,
      st: { lean: 0, pitch: 0, yaw: 0, hp: 0, hy: 0, ik: [null, null], arms: true, seated: false, seed: hash(look.face, 3, 9) * 100, hi: 0, nod: 0, tilt: 0, wt: null },
    };
    (p as Person & { up: () => void }).up = () => void (mkFar(), upgrade(p, order)).catch(() => {});
    (p as Person & { mkMid: () => void }).mkMid = () => {
      mkFar();
      lod.levels[lod.levels.length - 1].distance = 13;
      lod.addLevel(mk(1), 0, 0.15);
    };
    (p as Person & { mkHi: () => void }).mkHi = () => {
      if (lod.levels.length > 1) lod.levels[0].distance = 3.6;
      lod.addLevel(mk(0), 0, 0.15);
    };
    people.push(p);
    return p;
  };

  // ---------- poses ----------
  const tmp = new THREE.Vector3();
  const toLocal = (p: Person, x: number, y: number, z: number) => {
    p.g.parent!.updateWorldMatrix(true, false);
    p.g.updateMatrixWorld(true);
    return p.g.worldToLocal(p.g.parent!.localToWorld(new THREE.Vector3(x, y, z)));
  };
  // Sentado: la pelvis sobre el asiento, muslos casi horizontales, espinillas verticales y pies planos en el suelo.
  const sit = (p: Person, seat: number, floor: number, lean = 0) => {
    const s = p.s;
    const hipY = seat + 0.05 * s;
    p.g.position.y = hipY - HIP_Y * s;
    const kneeY = floor + 0.044 * s + SHIN * s;
    const al = Math.asin(clamp((hipY - kneeY) / (THIGH * s), -0.6, 0.9));
    p.legs.forEach((l, i) => l.rotation.set(-(Math.PI / 2 - al), 0, (i ? 1 : -1) * 0.07));
    p.knees.forEach((k) => k.rotation.set(Math.PI / 2 - al, 0, 0));
    p.feet.forEach((f, i) => f.rotation.set(0, 0, (i ? -1 : 1) * 0.07));
    p.st.seated = true;
    p.st.lean = lean;
  };
  const stand = (p: Person, floor: number) => {
    p.g.position.y = floor;
    p.st.seated = false;
  };
  // Mirada (cabeza) hacia un punto en coordenadas del padre.
  const lookAt = (p: Person, x: number, y: number, z: number) => {
    const v = toLocal(p, x, y, z);
    const hy = (p.st.seated ? 0.71 : 0.9) * p.s;
    const dx = v.x, dy = v.y - hy, dz = v.z;
    p.st.yaw = clamp(Math.atan2(dx, dz), -1.1, 1.1);
    p.st.pitch = clamp(Math.atan2(-dy, Math.hypot(dx, dz)), -0.4, 0.75) - p.st.lean;
  };
  // Manos: objetivo en coordenadas del padre ('key' teclear, 'mouse' ratón, 'hold' sujetar, 'rest' apoyar).
  const reach = (p: Person, side: 0 | 1, x: number, y: number, z: number, kind: Ik['kind'] = 'hold') => {
    p.st.ik[side] = { p: toLocal(p, x, y, z), kind };
  };
  // Igual que reach, con el objetivo en coordenadas propias de la persona.
  const hold = (p: Person, side: 0 | 1, x: number, y: number, z: number, kind: Ik['kind'] = 'hold') => {
    p.st.ik[side] = { p: new THREE.Vector3(x, y, z), kind };
  };
  // ---------- comportamiento de pareja: dos personas que analizan algo juntas ----------
  // Máquina de estados por persona (observar, analizar, señalar, conversar, descansar y escuchar al otro), con
  // duraciones y orden aleatorios, sin repetir el estado anterior. Todo se mezcla con suavidad: inclinación, peso,
  // mirada y la influencia del IK de cada brazo. Reutiliza la vida ambiental (respiración, parpadeo, deriva de la mirada).
  type V3p = [number, number, number];
  type DuoCfg = {
    p: Person;
    gaze: V3p[]; // zonas que mira (coordenadas del padre)
    points?: V3p[]; // zonas que señala; sin ellas no señala
    rest?: [V3p | null, V3p | null]; // apoyo de cada mano (null: brazo relajado)
    talk?: [V3p | null, V3p | null]; // mano al explicar (por defecto, delante del torso)
  };
  type DuoState = 'observe' | 'analyze' | 'point' | 'converse' | 'rest' | 'listen';
  const DUR: Record<DuoState, [number, number]> = { observe: [5, 9], analyze: [3, 5], point: [1.5, 3], converse: [3, 6], rest: [4, 8], listen: [3, 6] };
  const duo = (A: DuoCfg, B: DuoCfg) => {
    const rm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    const loc = (p: Person, v: V3p) => toLocal(p, v[0], v[1], v[2]);
    const mk = (c: DuoCfg) => {
      const p = c.p, s = p.s;
      const hy = (p.st.seated ? 0.71 : 0.9) * s;
      const sh = (side: number) => new THREE.Vector3((side ? 1 : -1) * 0.095 * s, SH_Y * s, 0.01 * s);
      // Señalar: el brazo se tiende hacia un punto algo por encima del tablero, sin bloquear el codo (93 % del alcance).
      const pts = (c.points ?? []).map((v) => {
        const q = loc(p, v);
        const side = q.x < 0 ? 0 : 1;
        const h = sh(side);
        const d = q.clone().setY(q.y + 0.11 * s).sub(h);
        const hand = h.clone().add(d.setLength(Math.min(d.length(), (UPPER + FORE) * s * 0.93)));
        return { q, side, hand };
      });
      const base = [0, 1].map((i) => (c.rest?.[i] ? loc(p, c.rest[i]!) : null));
      const talk = [0, 1].map((i) => (c.talk?.[i] ? loc(p, c.talk[i]!) : new THREE.Vector3((i ? 1 : -1) * 0.13 * s, (p.st.seated ? 0.62 : 0.63) * s, 0.24 * s)));
      const iks: Ik[] = [0, 1].map((i) => ({ p: new THREE.Vector3().copy(base[i] ?? talk[i]), kind: base[i] ? 'rest' : 'hold', w: base[i] ? 1 : 0 }));
      iks.forEach((ik, i) => (p.st.ik[i] = ik));
      return {
        c, p, hy, pts, base, talk, iks,
        gz: c.gaze.map((v) => loc(p, v)),
        head: new THREE.Vector3(),
        s: 'observe' as DuoState, prev: 'rest' as DuoState, left: rnd(0.5, 3), dur: 1,
        g: [0, 0], look: new THREE.Vector3(), lookT: 0, pt: 0, side: 1, lean0: p.st.lean, lean: p.st.lean, tilt: 0, wt: 0, nodPh: 0, nod: 0, k: p.st.seed,
      };
    };
    const a = mk(A), b = mk(B);
    a.p.g.userData.duo = a; // inspección (estado actual)
    b.p.g.userData.duo = b;
    // Cabeza del compañero, en coordenadas de cada uno (las personas no se desplazan).
    const hw = new THREE.Vector3();
    for (const [m, o] of [[a, b], [b, a]] as const) {
      o.p.g.updateWorldMatrix(true, false);
      hw.set(0, o.hy, 0);
      o.p.g.localToWorld(hw);
      m.head.copy(m.p.g.worldToLocal(hw.clone()));
    }
    // Mirada sin asignaciones: misma fórmula que lookAt, con el objetivo ya en coordenadas propias.
    const aim = (m: typeof a, v: T.Vector3) => {
      const st = m.p.st, dx = v.x, dy = v.y - m.hy, dz = v.z;
      st.yaw = clamp(Math.atan2(dx, dz), -1.1, 1.1);
      st.pitch = clamp(Math.atan2(-dy, Math.hypot(dx, dz)), -0.4, 0.75) - st.lean;
    };
    const pickGaze = (m: typeof a) => m.look.copy(m.gz[(Math.random() * m.gz.length) | 0]);
    const enter = (m: typeof a, s: DuoState, d?: number) => {
      m.prev = m.s;
      m.s = s;
      m.dur = m.left = d ?? rnd(...DUR[s]) * (rm ? 1.3 : 1);
      m.lookT = 0;
      if (s === 'point') {
        m.pt = (Math.random() * m.pts.length) | 0;
        m.side = m.pts[m.pt].side;
      } else if (s === 'converse' && m.c.talk) m.side = m.c.talk[1] ? 1 : 0; // sentados: gesticula la mano prevista
      else if (s === 'converse' || s === 'analyze' || s === 'rest') m.side = Math.random() < 0.5 ? 0 : 1;
    };
    const choose = (m: typeof a, o: typeof a) => {
      const busy = o.s === 'point' || o.s === 'converse';
      const w: [DuoState, number][] = [
        ['observe', 3],
        ['analyze', 2],
        ['point', m.pts.length && !rm && !busy ? (m.prev === 'analyze' ? 2.4 : 1.4) : 0],
        ['converse', busy ? 0 : m.prev === 'point' ? 2.6 : 1.4],
        ['rest', 1.4],
      ];
      const opts = w.filter(([s, x]) => x > 0 && s !== m.s && s !== m.prev);
      let r = Math.random() * opts.reduce((n, [, x]) => n + x, 0);
      const s = opts.find(([, x]) => (r -= x) < 0)?.[0] ?? 'observe';
      enter(m, s);
      // Quien escucha deja lo que hacía y atiende mientras dure el gesto o la explicación.
      if (s === 'point' || s === 'converse') enter(o, 'listen', m.dur + rnd(0.2, 0.8));
    };
    const LEAN: Record<DuoState, number> = { observe: 0.05, analyze: 0.15, point: 0.1, converse: 0.02, rest: -0.01, listen: 0.05 };
    let acc = 0;
    let lastT = -1;
    anim.push((t) => {
      const far = a.p.lod.getCurrentLevel() === a.p.lod.levels.length - 1;
      acc += lastT < 0 ? 0 : Math.max(0, t - lastT);
      lastT = t;
      // De lejos la decisión y las mezclas se actualizan a ~6 Hz.
      if (far && acc < 0.16) return;
      const dt = clamp(acc, 0, 0.2);
      acc = 0;
      const ease = (r: number) => 1 - Math.exp(-dt * r);
      for (const [m, o] of [[a, b], [b, a]] as const) {
        const st = m.p.st;
        if ((m.left -= dt) <= 0) {
          if (m.s === 'listen') enter(m, 'observe', rnd(2, 4));
          else choose(m, o);
        }
        const u = 1 - m.left / m.dur; // avance del estado (0…1)
        // mirada
        if ((m.lookT -= dt) <= 0) {
          m.lookT = m.s === 'analyze' ? rnd(0.7, 1.4) : m.s === 'rest' ? rnd(2, 4) : rnd(1.2, 2.6);
          if (m.s === 'point') m.look.copy(m.pts[m.pt].q);
          else if (m.s === 'listen' && o.s === 'point') m.look.copy(o.pts[o.pt].q);
          else if ((m.s === 'converse' || m.s === 'listen') && Math.random() < 0.75) m.look.lerpVectors(m.gz[0], m.head, 0.8); // giro parcial al compañero
          else if (m.s === 'analyze') pickGaze(m).add(hw.set(rnd(-0.08, 0.08), 0, rnd(-0.08, 0.08)));
          else pickGaze(m);
        }
        // torso: inclinación hacia la mesa, inclinación lateral y peso sobre una pierna
        m.lean += (m.lean0 + LEAN[m.s] * (st.seated ? 0.5 : 1) - m.lean) * ease(1.6);
        st.lean = m.lean;
        aim(m, m.look);
        const sd = m.side ? 1 : -1;
        const tt = m.s === 'analyze' ? 0.022 * sd : m.s === 'rest' ? 0.03 * sd : 0;
        m.tilt += (tt - m.tilt) * ease(1.2);
        st.tilt = st.seated ? 0 : m.tilt;
        const tw = m.s === 'analyze' ? 0.8 * sd : m.s === 'rest' ? 0.9 * Math.sin(t * 0.45 + m.k) : Math.sin(t * 0.09 + m.k);
        m.wt += (tw - m.wt) * ease(1.1);
        st.wt = m.wt;
        // cabeceo de quien escucha una explicación
        const nodOn = m.s === 'listen' && o.s === 'converse' && !rm;
        if (nodOn) m.nodPh += dt * 4.2;
        const nt = nodOn ? 0.075 * Math.max(0, Math.sin(m.nodPh)) ** 3 * (Math.sin(m.nodPh * 0.21 + m.k) > -0.3 ? 1 : 0) : 0;
        m.nod += (nt - m.nod) * ease(10);
        st.nod = m.nod;
        // brazos: objetivo del gesto e influencia mezclada
        for (const side of [0, 1] as const) {
          let tg = 0;
          const ik = m.iks[side];
          const G = wp;
          if (m.s === 'point' && side === m.side) {
            tg = m.left > 0.6 ? sstep(0, 0.18, u) : 0;
            G.copy(m.pts[m.pt].hand);
            G.y += 0.006 * m.p.s * Math.sin(t * 2.1 + m.k);
          } else if (m.s === 'converse' && !rm && (!m.c.talk || m.c.talk[side])) {
            const main = side === m.side;
            // frases: gestos que van y vienen, la otra mano acompaña menos
            const phr = Math.max(0, Math.sin(t * 0.9 + m.k + side * 2));
            tg = m.left > 0.5 ? (main ? 0.55 + 0.4 * phr : 0.25 * phr) : 0;
            G.copy(m.talk[side]);
            G.x += 0.025 * m.p.s * Math.sin(t * 2.3 + side * 1.7 + m.k);
            G.y += 0.022 * m.p.s * Math.sin(t * 3.1 + side + m.k);
            G.z += 0.015 * m.p.s * Math.sin(t * 1.7 + m.k * 2);
          } else G.copy(m.talk[side]);
          m.g[side] += (tg - m.g[side]) * ease(m.s === 'point' ? 3.2 : 2.6);
          const g = m.g[side];
          const bs = m.base[side];
          if (bs) {
            ik.p.lerpVectors(bs, G, g);
            ik.w = 1;
          } else {
            if (g > 0.002) ik.p.copy(G);
            ik.w = g;
          }
        }
      }
    });
    return [a, b];
  };

  // IK de dos huesos (hombro y codo) resuelta en el espacio del pecho; el codo apunta abajo y afuera.
  const [_dn, _pp, _t, _u, _x, _y, _z] = Array.from({ length: 7 }, () => new THREE.Vector3());
  const _m = new THREE.Matrix4();
  const solve = (p: Person, side: 0 | 1, target: T.Vector3, pron: number) => {
    const s = p.s;
    const sh = p.arms[side];
    tmp.copy(target);
    p.g.localToWorld(tmp);
    p.chest.worldToLocal(tmp);
    const d = tmp.sub(sh.position);
    const L1 = UPPER * s, L2 = (FORE + 0.045) * s;
    const dl = clamp(d.length(), Math.abs(L1 - L2) + 0.01 * s, (L1 + L2) * 0.995);
    // Sin asignaciones: se llama cada fotograma por brazo con IK.
    const dn = _dn.copy(d).normalize();
    const sx = side ? 1 : -1;
    const pp = _pp.set(sx * 0.75, -1, -0.35).normalize();
    pp.sub(_t.copy(dn).multiplyScalar(pp.dot(dn))).normalize();
    const ca = clamp((L1 * L1 + dl * dl - L2 * L2) / (2 * L1 * dl), -1, 1);
    const al = Math.acos(ca);
    const u = _u.copy(dn).multiplyScalar(Math.cos(al)).add(_t.copy(pp).multiplyScalar(Math.sin(al))).normalize();
    const yAx = _y.copy(u).negate();
    const zAx = _z.copy(dn).sub(_t.copy(u).multiplyScalar(dn.dot(u))).normalize();
    const xAx = _x.crossVectors(yAx, zAx);
    sh.quaternion.setFromRotationMatrix(_m.makeBasis(xAx, yAx, zAx));
    const inter = Math.acos(clamp((L1 * L1 + L2 * L2 - dl * dl) / (2 * L1 * L2), -1, 1));
    p.elbows[side].rotation.set(-(Math.PI - inter), 0, 0);
    p.hands[side].rotation.set(0.12, -sx * (Math.PI / 2) * pron, 0);
  };
  const stride = (p: Person, t: number, amp: number) => {
    const s = Math.sin(t) * amp;
    p.st.arms = false;
    p.root.position.y = p.s * amp * 0.065; // el pie de apoyo no se hunde al girar el tobillo
    p.legs[0].rotation.x = s;
    p.legs[1].rotation.x = -s;
    p.knees[0].rotation.x = Math.max(0, Math.sin(t + 1.2)) * amp * 1.3;
    p.knees[1].rotation.x = Math.max(0, -Math.sin(t + 1.2)) * amp * 1.3;
    p.feet[0].rotation.x = -Math.max(0, Math.sin(t + 1.2)) * amp * 0.5;
    p.feet[1].rotation.x = -Math.max(0, -Math.sin(t + 1.2)) * amp * 0.5;
    p.arms[0].rotation.set(-s * 0.8, 0, -0.08);
    p.arms[1].rotation.set(s * 0.8, 0, 0.08);
    p.elbows[0].rotation.x = p.elbows[1].rotation.x = -0.2 - amp * 0.3;
  };

  // ---------- vida: respiración, parpadeo, mirada, posturas, tecleo, ratón, ajustar auriculares ----------
  let last = 0;
  let frame = 0;
  let awake = false; // hasta el primer fotograma la cámara no está en su sitio: nadie está «cerca»
  let live = false; // los avatares esperan a que la escena esté completa: no compiten con la primera imagen
  const wp = new THREE.Vector3();
  const cp = new THREE.Vector3();
  const ear = new THREE.Vector3();
  const qa = new THREE.Quaternion();
  const qb = new THREE.Quaternion();
  // Brazo relajado de pie o sentado, con un vaivén mínimo (también para el brazo libre de quien usa el otro).
  const relax = (p: Person, side: 0 | 1, t: number, k: number, br: number) => {
    const sx = side ? 1 : -1;
    p.arms[side].rotation.set(0.04 * Math.sin(t * 0.5 + k + side), 0, sx * (0.1 + br * 0.006));
    p.elbows[side].rotation.set(-0.14 - 0.03 * Math.sin(t * 0.4 + k), 0, 0);
    p.hands[side].rotation.set(0.05, 0, 0);
  };
  anim.push((t) => {
    const dt = clamp(t - last, 0, 0.1);
    last = t;
    frame++;
    const c = cam();
    if (awake) queue.shift()?.();
    if (c) c.getWorldPosition(cp);
    let budget = 1;
    for (const p of people) {
      const st = p.st;
      const k = st.seed;
      // De lejos (nivel de detalle más bajo) basta con actualizar uno de cada tres fotogramas.
      if (p.lod.getCurrentLevel() === p.lod.levels.length - 1 && (frame + (k | 0)) % 3) continue;
      // nivel alto bajo demanda, cuando la cámara se acerca
      if (c && awake && !st.mid && !st.hi && budget > 0) {
        p.g.getWorldPosition(wp);
        if (wp.distanceTo(cp) < 14) {
          (p as Person & { mkMid: () => void }).mkMid();
          st.mid = true;
          budget--;
        }
      }
      if (c && !st.hi && budget > 0 && live) {
        p.g.getWorldPosition(wp);
        if (wp.distanceTo(cp) < near0) {
          let vis = true;
          for (let o: T.Object3D | null = p.g; o; o = o.parent) vis &&= o.visible;
          if (vis) {
            if (AVATAR[p.id]) (p as Person & { up: () => void }).up();
            else (p as Person & { mkHi: () => void }).mkHi();
            st.hi = 1;
            budget--;
          }
        }
      }
      const near = st.hi && p.lod.getCurrentLevel() === 0;
      const far = p.lod.getCurrentLevel() === p.lod.levels.length - 1;
      const br = Math.sin(t * (1.35 + (k % 7) * 0.05) + k);
      p.chest.rotation.x = br * 0.007;
      p.spine.rotation.x = st.lean + Math.sin(t * 0.11 + k * 3) * 0.012;
      p.spine.rotation.z = Math.sin(t * 0.07 + k) * 0.008 + st.tilt;
      // mirada: base + deriva lenta + vistazos ocasionales
      const gl = Math.sin(t * 0.05 + k * 1.3) > 0.93 ? 0.35 * Math.sign(Math.sin(k)) : 0;
      const tp = st.pitch + 0.035 * Math.sin(t * 0.37 + k);
      const ty = st.yaw + 0.07 * Math.sin(t * 0.23 + k * 2) + gl;
      st.hp += (tp - st.hp) * Math.min(1, dt * 3);
      st.hy += (ty - st.hy) * Math.min(1, dt * 2.5);
      p.head.rotation.set(st.hp + st.nod, st.hy, 0.02 * Math.sin(t * 0.31 + k));
      if (near) {
        const per = 3.2 + (k % 5) * 0.7;
        const tb = (t + k * 7) % per;
        const bl = tb < 0.15 ? Math.sin((tb / 0.15) * Math.PI) : 0;
        p.eyes.scale.set(1, 1 - 0.97 * bl, 1);
      }
      // brazos: IK con micro-movimiento o reposo relajado
      const on0 = !!st.ik[0] && (st.ik[0].w ?? 1) > 0.002;
      const on1 = !!st.ik[1] && (st.ik[1].w ?? 1) > 0.002;
      if (on0 || on1) {
        p.g.updateMatrixWorld(true);
        for (const side of [0, 1] as const) {
          const ik = st.ik[side];
          const w = ik ? (ik.w ?? 1) : 0;
          if (!ik || w <= 0.002) {
            relax(p, side, t, k, br);
            continue;
          }
          // Mezcla: se parte del brazo relajado y se gira hacia la solución del IK según su influencia.
          let e0 = 0, h0 = 0, h1 = 0;
          if (w < 0.998) {
            relax(p, side, t, k, br);
            qa.copy(p.arms[side].quaternion);
            e0 = p.elbows[side].rotation.x;
            h0 = p.hands[side].rotation.x;
            h1 = p.hands[side].rotation.y;
          }
          wp.copy(ik.p);
          if (ik.kind === 'key' && !far) {
            wp.y += 0.004 * p.s * Math.max(0, Math.sin(t * 10 + k + side * 1.7)) ** 2;
            wp.x += 0.004 * p.s * Math.sin(t * 1.1 + side + k);
          } else if (ik.kind === 'mouse' && !far) {
            wp.x += 0.012 * p.s * Math.sin(t * 0.9 + k);
            wp.z += 0.008 * p.s * Math.sin(t * 1.3 + k * 2);
          } else if (ik.kind === 'hold') wp.y += 0.003 * p.s * Math.sin(t * 0.8 + k);
          // de vez en cuando, ajustar los auriculares con la mano izquierda
          const acc = p.look.acc ?? [];
          if (side === 1 && (acc.includes('headphones') || acc.includes('gaming')) && !far) {
            const per = 24 + (k % 9);
            const ph = (t + k * 5) % per;
            const w = ph < 2.2 ? Math.sin((ph / 2.2) * Math.PI) : 0;
            if (w > 0) {
              ear.set(0.075 * p.s, 0.06 * p.s, -0.005 * p.s);
              p.head.localToWorld(ear);
              p.g.worldToLocal(ear);
              wp.lerp(ear, w);
            }
          }
          solve(p, side, wp, ik.kind === 'key' || ik.kind === 'mouse' ? 0.92 : ik.kind === 'rest' ? 0.85 : 0.35);
          if (w < 0.998) {
            qb.copy(p.arms[side].quaternion);
            p.arms[side].quaternion.slerpQuaternions(qa, qb, w);
            const el = p.elbows[side].rotation, hd = p.hands[side].rotation;
            el.x = e0 + (el.x - e0) * w;
            hd.set(h0 + (hd.x - h0) * w, h1 + (hd.y - h1) * w, 0);
          }
        }
      } else if (st.arms) {
        relax(p, 0, t, k, br);
        relax(p, 1, t, k, br);
      }
      // peso alternando entre piernas (de pie y quieto)
      if (!st.seated && st.arms) {
        const w = st.wt ?? Math.sin(t * 0.09 + k);
        p.knees[0].rotation.x = 0.02 + 0.05 * Math.max(0, w);
        p.knees[1].rotation.x = 0.02 + 0.05 * Math.max(0, -w);
        p.legs[0].rotation.x = -0.025 * Math.max(0, w);
        p.legs[1].rotation.x = -0.025 * Math.max(0, -w);
        p.feet[0].rotation.x = 0.025 * Math.max(0, w) - 0.02 * Math.max(0, w);
      }
    }
  });

  return { person, stride, sit, stand, lookAt, reach, hold, duo, people, 
    wake: () => void (awake = true),
    start: () => {
      live = true;
      if (near0 < 16) return;
      const street = [...new Set(people.filter((p) => /^(host|visitor|walker|talk|sitter|courier|crosser)/.test(p.id)).map((p) => AVATAR[p.id]))];
      const next = () => {
        const id = street.shift();
        if (id) loadAvatar(id).catch(() => {}).finally(() => setTimeout(next, 120));
      };
      setTimeout(next, 800);
    } };
}
export type People = ReturnType<typeof makePeople>;

// densidad de pelo usada para la nuca del cuello
function hairDens0(L: Look, x: number, y: number) {
  return HSTY[L.hair].top > 0 && y > 0.875 ? sstep(0.875, 0.885, y) * (Math.abs(x) < 0.03 ? 1 : 0) : 0;
}
