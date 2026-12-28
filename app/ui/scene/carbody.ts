import type * as T from 'three';

type Three = typeof import('three');

// Carrocerías por secciones: perfil lateral (cintura y techo) y sección transversal con hombro y caída de cabina.
// Devuelve dos geometrías que comparten normales suaves: chapa y cristal. El morro mira a +x.
type Prof = { L: number; W: number; y0: number; belt: [number, number][]; top: [number, number][]; pillars: number[] };
const at = (k: [number, number][], x: number) => {
  for (let i = 1; i < k.length; i++)
    if (x <= k[i][0]) {
      const t = (x - k[i - 1][0]) / (k[i][0] - k[i - 1][0]);
      return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * t * t * (3 - 2 * t);
    }
  return k[k.length - 1][1];
};
export const PROFILES: Record<'sedan' | 'suv' | 'van', Prof> = {
  sedan: { L: 1.3, W: 0.52, y0: 0.13, belt: [[-1.3, 0.47], [-1, 0.52], [0.5, 0.5], [1.1, 0.43], [1.3, 0.33]], top: [[-1.3, 0.5], [-1.08, 0.545], [-0.5, 0.82], [-0.05, 0.835], [0.62, 0.53], [1.12, 0.46], [1.3, 0.35]], pillars: [-0.36, 0.0] },
  suv: { L: 1.32, W: 0.54, y0: 0.17, belt: [[-1.32, 0.58], [-1, 0.62], [0.5, 0.6], [1.1, 0.55], [1.32, 0.4]], top: [[-1.32, 0.63], [-1.2, 0.72], [-0.95, 0.97], [0.05, 0.99], [0.62, 0.64], [1.14, 0.58], [1.32, 0.42]], pillars: [-0.62, -0.14] },
  van: { L: 1.48, W: 0.56, y0: 0.16, belt: [[-1.48, 0.68], [0.7, 0.68], [1.2, 0.6], [1.48, 0.42]], top: [[-1.48, 1.14], [-1.4, 1.22], [0.45, 1.24], [1.12, 0.7], [1.38, 0.58], [1.48, 0.44]], pillars: [0.36] },
};
export function carBody(THREE: Three, kind: 'sedan' | 'suv' | 'van') {
  const { L, W, y0, belt, top, pillars } = PROFILES[kind];
  const xs: number[] = [];
  for (let i = 0; i <= 34; i++) xs.push(-L * Math.cos((i / 34) * Math.PI) * 0.35 + (-L + (2 * L * i) / 34) * 0.65);
  for (const p of pillars) xs.push(p - 0.022, p + 0.022);
  xs.sort((a, b) => a - b);
  const R = 9; // puntos por media sección
  const pos: number[] = [];
  const H: number[] = [];
  for (const x of xs) {
    const e = Math.abs(x / L);
    const w = W * (1 - 0.13 * e ** 7) * (1 - 0.03 * e * e);
    const b = at(belt, x);
    const h = Math.max(0.012, at(top, x) - b);
    const c = Math.min(1, h / 0.3); // 0 capó … 1 cabina
    const lo = y0 + 0.07 * e ** 8;
    H.push(h);
    const half: [number, number][] = [
      [w * 0.93, lo], [w * 0.99, lo + 0.05], [w, lo + (b - lo) * 0.55], [w * 0.985, b - 0.035], [w * 0.945, b + Math.min(h, 0.012)],
      [w * (0.9 - 0.13 * c), b + h * 0.87], [w * (0.8 - 0.12 * c), b + h * 0.965], [w * 0.42, b + h], [0, b + h * 1.004],
    ];
    for (const [z, y] of half) pos.push(x, y, z);
    for (const [z, y] of half.slice(0, -1).reverse()) pos.push(x, y, -z);
  }
  const N = R * 2 - 1;
  const paint: number[] = [];
  const glass: number[] = [];
  for (let i = 0; i < xs.length - 1; i++) {
    const xm = (xs[i] + xs[i + 1]) / 2;
    const hm = Math.min(H[i], H[i + 1]);
    const slope = Math.abs(at(top, xs[i + 1]) - at(top, xs[i])) / (xs[i + 1] - xs[i]);
    const post = pillars.some((p) => Math.abs(xm - p) < 0.02);
    for (let j = 0; j < N - 1; j++) {
      const r = j < R - 1 ? j : N - 2 - j; // fila de la media sección
      const side = r === 4 && hm > 0.1 && !post && (kind !== 'van' || xm > 0.36);
      const screen = r >= 6 && hm > 0.05 && slope > 0.3 && (kind !== 'van' || xm > 0);
      const a = i * N + j;
      (side || screen ? glass : paint).push(a, a + N, a + 1, a + 1, a + N, a + N + 1);
    }
  }
  // Morro y zaga: franjas entre los dos costados.
  for (const [i, f] of [[0, 1], [xs.length - 1, 0]])
    for (let j = 0; j < R - 1; j++) {
      const [a, b, c, d] = [i * N + j, i * N + j + 1, i * N + N - 1 - j, i * N + N - 2 - j];
      if (f) paint.push(a, b, c, b, d, c);
      else paint.push(a, c, b, b, c, d);
    }
  const all = new THREE.BufferGeometry();
  all.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  all.setIndex([...paint, ...glass]);
  all.computeVertexNormals();
  const part = (idx: number[]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', all.attributes.position);
    g.setAttribute('normal', all.attributes.normal);
    g.setIndex(idx);
    return g;
  };
  return { paint: part(paint), glass: part(glass), belt: (x: number) => at(belt, x), L, W };
}
