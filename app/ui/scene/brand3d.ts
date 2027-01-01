import type * as T from 'three';
import type { Mark } from '../brand/marks';

// Rótulos de marca fabricados: cada pieza del logotipo vectorial se extruye por separado, con un chaflán fino,
// separada de la pared y con un halo de retroiluminación detrás. Los trazados de logo.ts solo usan M, L y Z,
// así que se leen sin SVGLoader; los agujeros (contadores de A, B, R) se resuelven por inclusión, como evenodd.

type Ring = [number, number][];
const rings = (d: string): Ring[] =>
  d
    .split('Z')
    .filter((s) => s.trim())
    .map((s) => s.replace('M', '').split('L').map((p) => p.trim().split(/\s+/).map(Number) as [number, number]));
const inside = ([x, y]: [number, number], r: Ring) => {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};

// El logotipo se fabrica a varios tamaños: sus contornos se calculan una sola vez.
const outlines = new Map<string, T.Shape[]>();
function shapes(THREE: typeof T, d: string, h: number) {
  let s = outlines.get(d);
  if (!s) outlines.set(d, (s = trace(THREE, d, h)));
  return s;
}
function trace(THREE: typeof T, d: string, h: number) {
  const rs = rings(d);
  const depth = rs.map((r, i) => rs.filter((o, j) => j !== i && inside(r[0], o)).length);
  const v = (r: Ring) => r.map(([x, y]) => new THREE.Vector2(x, h - y));
  const outers = rs.map((r, i) => (depth[i] % 2 ? null : { r, s: new THREE.Shape(v(r)) }));
  rs.forEach((r, i) => {
    if (depth[i] % 2 === 0) return;
    const host = outers.filter((o) => o && inside(r[0], o.r)).pop();
    host?.s.holes.push(new THREE.Path(v(r)));
  });
  return outers.filter((o) => o).map((o) => o!.s);
}

export type SignOpts = {
  height: number; // altura del logotipo en unidades de escena
  depth: number; // grosor de las letras
  standoff: number; // separación respecto a la pared
  material: T.Material;
  glow?: string; // color de la retroiluminación; sin él, letras sin halo
  glowOpacity?: number;
  sides?: T.Material; // cantos y chaflán aparte (LED que baña el canto); sin él, toda la letra lleva `material`
};

// Devuelve un grupo con el logotipo centrado en su origen, mirando a +Z; la pared queda en z = 0.
export function buildSign(THREE: typeof T, mark: Mark, o: SignOpts) {
  const k = o.height / mark.h;
  const g = new THREE.Group();
  const bevel = Math.min(o.depth * 0.35, o.height * 0.025) / k;
  for (const d of mark.parts) {
    const geo = new THREE.ExtrudeGeometry(shapes(THREE, d, mark.h), {
      depth: o.depth / k - bevel * 2,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel * 0.7,
      bevelSegments: 1,
      curveSegments: 1,
    });
    geo.translate(-mark.w / 2, -mark.h / 2, bevel);
    geo.scale(k, k, k);
    // ExtrudeGeometry separa caras (grupo 0) y cantos (grupo 1): dos mallas, para que la fusión estática las agrupe por material.
    const pieces: [T.BufferGeometry, T.Material][] = o.sides
      ? geo.groups.map(({ start, count, materialIndex }) => {
          const part = new THREE.BufferGeometry();
          for (const [n, a] of Object.entries(geo.attributes) as [string, T.BufferAttribute][]) part.setAttribute(n, new THREE.BufferAttribute(a.array.slice(start * a.itemSize, (start + count) * a.itemSize), a.itemSize));
          return [part, materialIndex ? o.sides! : o.material];
        })
      : [[geo, o.material]];
    for (const [pg, pm] of pieces) {
      const m = new THREE.Mesh(pg, pm);
      m.position.z = o.standoff;
      m.castShadow = true;
      g.add(m);
    }
  }
  if (o.glow) {
    // Halo: las mismas letras dibujadas con desenfoque sobre un lienzo y pegadas a la pared, en mezcla aditiva.
    const pad = 0.28;
    const W = 1024;
    const H = Math.round((W * (mark.h * (1 + pad * 2))) / (mark.w + mark.h * pad * 2));
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const c = cv.getContext('2d', { willReadFrequently: true })!;
    const s = W / (mark.w + mark.h * pad * 2);
    c.setTransform(s, 0, 0, s, mark.h * pad * s, mark.h * pad * s);
    c.filter = `blur(${Math.round(mark.h * 0.09 * s)}px)`;
    c.fillStyle = o.glow;
    for (const d of mark.parts) c.fill(new Path2D(d), 'evenodd');
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: o.glowOpacity ?? 0.7, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const halo = new THREE.Mesh(new THREE.PlaneGeometry((mark.w + mark.h * pad * 2) * k, mark.h * (1 + pad * 2) * k), mat);
    halo.name = 'halo';
    halo.position.z = 0.002;
    halo.renderOrder = 2;
    g.add(halo);
  }
  return g;
}

// Titanio oscuro cepillado: anisotropía para el reflejo alargado del metal pulido en una dirección.
export const titanium = (THREE: typeof T) =>
  new THREE.MeshPhysicalMaterial({ color: '#6e7176', metalness: 0.9, roughness: 0.3, anisotropy: 0.65, anisotropyRotation: Math.PI / 2, envMapIntensity: 1.25 });

// Lienzo plano con un logotipo (alfombra, tarjetas, directorio): para superficies donde una extrusión no tiene sentido.
export function drawMark(c: CanvasRenderingContext2D, mark: Mark, x: number, y: number, h: number, color: string) {
  const s = h / mark.h;
  c.save();
  c.setTransform(s, 0, 0, s, x, y);
  c.fillStyle = color;
  for (const d of mark.parts) c.fill(new Path2D(d), 'evenodd');
  c.restore();
  return mark.w * s;
}
