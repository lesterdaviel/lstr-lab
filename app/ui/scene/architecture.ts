import type * as T from 'three';
import type { People } from './people';
import { buildSign, titanium, drawMark } from './brand3d';
import { WORDMARK, MONOGRAM } from '../brand/marks';
import { contactShadow, kelvin, type Materials } from './materials';

type Three = typeof import('three');

// Arquitectura de la sede. Escala: 1 unidad = 1,75 m (una persona mide 1 u).
// Planta 2,2 u ≈ 3,85 m · puertas 1,33 u ≈ 2,3 m · barandillas 0,64 u ≈ 1,1 m · mesas 0,42 u ≈ 0,74 m.
export const FH = 2.2; // altura entre plantas
export const SLAB = 0.14; // forjado inferior: el suelo útil de cada planta empieza aquí
const RT = 0.18; // forjado superior
const RAIL = 0.64;
export const DOOR = 1.33;
// Ascensor: hueco de 0,6 u en la cara derecha del núcleo (x = -3,2), el mismo z en todas las plantas y en la azotea.
export const LIFT_Z = -1.05;
export const LIFT_W = 0.6;
export const roofY = (n: number) => n * FH + 0.42;

// Todas las plantas apoyan en el núcleo de la izquierda y se retranquean hacia la derecha y hacia atrás: cada retranqueo es una terraza.
export const size = (f: number) => {
  const W = 6.4 - f * 0.5;
  return { W, D: 4.4, x: W / 2 - 3.2, z: -f * 0.6 };
};
export const CORE = { x: -4.05, z: -2.2, w: 1.7, d: 3.6 };
// Recepción (planta 00): ~+24 % de ancho hacia la izquierda, +25 % de fondo (sobresale de la fachada de la planta 01)
// y +10 % de altura libre. H es la cota superior de la caja (cubierta vegetal); ex, el eje del ascensor en el muro del núcleo.
export const LOBBY = { x0: -5.3, x1: -3.2, z0: -0.4, z1: 2.85, H: FH + 0.19, ex: -3.85 };

type RBox = new (w: number, h: number, d: number, seg: number, r: number) => T.BufferGeometry;
export type Kit = { THREE: Three; M: Materials; RBox: RBox; anim: ((t: number) => void)[]; merge: (g: T.BufferGeometry[]) => T.BufferGeometry | null };

export const tools = ({ THREE, M, RBox }: Kit) => {
  // Cajas largas en tramos de ≤ 40 m: un triángulo de kilómetros (el suelo urbano mide 2 km) interpola la profundidad
  // con errores de centímetros que cambian con la cámara, y el asfalto asomaba por encima del césped en fotogramas sueltos.
  const blk = (w: number, h: number, d: number, m: T.Material, x: number, y: number, z: number, p: T.Object3D, shadow = true) => {
    // Canto vivo solo en lo que no llega a verse: forjados, pilares, peldaños, jardineras y bancos llevan un bisel de
    // ~2 cm que recoge la luz, como en cualquier pieza de hormigón o madera real.
    const t = Math.min(w, h, d);
    const bevel = t >= 0.08 && Math.max(w, h, d) < 16;
    const o = new THREE.Mesh(bevel ? new RBox(w, h, d, 1, Math.min(0.012, t * 0.16)) : new THREE.BoxGeometry(w, h, d, Math.ceil(w / 40), 1, Math.ceil(d / 40)), m);
    o.position.set(x, y + h / 2, z);
    o.castShadow = shadow;
    o.receiveShadow = true;
    p.add(o);
    return o;
  };
  const cyl = (r: number, h: number, m: T.Material, x: number, y: number, z: number, p: T.Object3D) => {
    const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 18), m);
    o.position.set(x, y + h / 2, z);
    o.castShadow = o.receiveShadow = true;
    p.add(o);
    return o;
  };
  const plane = (w: number, h: number, m: T.Material, x: number, y: number, z: number, p: T.Object3D, rx = 0, ry = 0) => {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, 0);
    p.add(o);
    return o;
  };
  // Jardinera hueca: cuatro paredes con canto y tierra rehundida bajo el borde. Antes era un bloque macizo con una
  // losa de tierra encima (o sin tierra): de lejos se leía como una mancha plana. Mismo material para las paredes, así
  // que tras la fusión estática no añade llamadas de dibujo. Devuelve la altura de la tierra (donde van las plantas).
  const planter = (w: number, h: number, d: number, m: T.Material, x: number, y: number, z: number, p: T.Object3D, t = 0.045) => {
    blk(w, h, t, m, x, y, z - d / 2 + t / 2, p);
    blk(w, h, t, m, x, y, z + d / 2 - t / 2, p);
    blk(t, h, d - 2 * t, m, x - w / 2 + t / 2, y, z, p);
    blk(t, h, d - 2 * t, m, x + w / 2 - t / 2, y, z, p);
    const top = y + h - 0.035;
    blk(w - 2 * t - 0.004, top - y, d - 2 * t - 0.004, M.soil, x, y, z, p, false);
    return top;
  };
  return { blk, cyl, plane, planter };
};

let seed = 3;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// Viento: un único uniforme de tiempo que mueve el follaje en el vertex shader (la geometría sigue fusionada).
const wind = { value: 0 };
const foliageCache = new WeakMap<object, T.MeshStandardMaterial[]>();
const windy = (m: T.MeshStandardMaterial, local: boolean) => {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWind = wind;
    sh.vertexShader = 'uniform float uWind;\nvarying vec3 vLeafW;\n' + sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vec4 wp = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
      wp = instanceMatrix * wp;
      #endif
      wp = modelMatrix * wp;
      vLeafW = wp.xyz;
      float wh = ${local ? 'max(transformed.y, 0.0) * 1.4' : 'clamp((wp.y - 0.4) * 0.35, 0.0, 1.2)'};
      transformed.x += sin(uWind * 1.3 + wp.x * 0.7 + wp.z * 0.45) * 0.02 * wh;
      transformed.z += cos(uWind * 1.05 + wp.x * 0.4 - wp.z * 0.3) * 0.014 * wh;`,
    );
    // Cada ejemplar con su tono (ruido muy lento en el espacio: el árbol entero cambia, no la hoja) y hojas
    // translúcidas: a contraluz dejan pasar el sol, como en una fotografía de atardecer.
    sh.fragmentShader = 'varying vec3 vLeafW;\n' + sh.fragmentShader
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
  float lv = sin(vLeafW.x * 0.41 + vLeafW.z * 0.23) * sin(vLeafW.z * 0.37 - vLeafW.x * 0.19 + 1.3);
  diffuseColor.rgb *= vec3(1.0 + lv * 0.12, 1.0 + lv * 0.05, 1.0 - lv * 0.1);`,
      )
      .replace(
        '#include <opaque_fragment>',
        `#if NUM_DIR_LIGHTS > 0
  outgoingLight += diffuseColor.rgb * directionalLights[0].color * pow(saturate(dot(-geometryViewDir, directionalLights[0].direction)), 4.0) * 0.32;
#endif
#include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => (local ? 'wind-l' : 'wind');
  return m;
};
const foliage = (k: Kit) => {
  let f = foliageCache.get(k.M);
  if (!f) {
    f = k.M.leaf.map((l) => windy(l.clone(), false));
    f.push(windy(new k.THREE.MeshStandardMaterial({ color: '#a59a62', roughness: 0.85, side: k.THREE.DoubleSide }), true)); // gramíneas
    foliageCache.set(k.M, f);
    k.anim.push((t) => (wind.value = t));
  }
  return f;
};
// Matas de follaje facetadas: icosaedros deformados con ruido coherente (los vértices compartidos se mueven igual).
const blobs: T.BufferGeometry[] = [];
const blob = (THREE: Three, i: number) => {
  if (!blobs[i]) {
    const g = new THREE.IcosahedronGeometry(1, 1);
    const p = g.attributes.position;
    for (let v = 0; v < p.count; v++) {
      const x = p.getX(v), y = p.getY(v), z = p.getZ(v);
      const n = Math.sin(x * 5.1 + i * 1.7) * Math.cos(y * 4.3 - i) * Math.sin(z * 3.7 + i * 2.3);
      const s = 0.84 + 0.22 * n;
      p.setXYZ(v, x * s, y * s * 0.86, z * s);
    }
    g.computeVertexNormals();
    blobs[i] = g;
  }
  return blobs[i];
};
const UP = { x: 0, y: 1, z: 0 };

// ---------- Vegetación mediterránea ----------
// Plátano de sombra (corteza moteada, copa ancha), olivo (tronco retorcido, copa gris plata), pino piñonero (fuste alto,
// copa en parasol) y arbusto. Las copas son racimos de tarjetas de hojas con transparencia recortada: tres planos
// cruzados por racimo, a doble cara, con normales esféricas para que la copa se sombree como un volumen, y sombras con
// huecos entre hojas. Hojas y cortezas se dibujan una vez en canvas; el viento las mece en el vertex shader.
export type Species = 'plane' | 'olive' | 'pine' | 'shrub';
const LEAF: Record<Species, { cols: string[]; n: number; size: [number, number]; shape: 'palm' | 'lance' | 'needle' | 'oval' }> = {
  plane: { cols: ['#5f7a37', '#6f8a40', '#516b30', '#7f974c', '#465f2b', '#8a9f55'], n: 250, size: [12, 20], shape: 'palm' },
  olive: { cols: ['#8e9a76', '#a5ae8c', '#6f7b5b', '#7f8a68', '#b8bfa2'], n: 520, size: [12, 21], shape: 'lance' },
  pine: { cols: ['#3f5a30', '#4d6a38', '#5b7740', '#35502a', '#647f45'], n: 210, size: [18, 28], shape: 'needle' },
  shrub: { cols: ['#3f6431', '#4f763a', '#5f8644', '#35562b', '#6d9150'], n: 420, size: [8, 14], shape: 'oval' },
};
const BARK: Record<Species, [string, string[]]> = {
  plane: ['#b3ab8a', ['#8b8a6a', '#d8d0b2', '#76785e', '#c4bd9a']],
  olive: ['#625d53', ['#4a463f', '#7a7468', '#3d3a34']],
  pine: ['#6e4a35', ['#4f3426', '#8a5f44', '#3b271d']],
  shrub: ['#5a4a38', ['#43372a']],
};
const vegCache = new WeakMap<object, { leaf: Record<Species, T.MeshStandardMaterial>; bark: Record<Species, T.MeshStandardMaterial>; card: Record<Species, T.BufferGeometry>; models: Map<string, T.Mesh[]> }>();
const canvas = (w: number, h: number) => {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  return [cv, cv.getContext('2d', { willReadFrequently: true })!] as const;
};
const veg = (k: Kit) => {
  let v = vegCache.get(k.M);
  if (v) return v;
  const { THREE } = k;
  const leaf = {} as Record<Species, T.MeshStandardMaterial>;
  const bark = {} as Record<Species, T.MeshStandardMaterial>;
  const card = {} as Record<Species, T.BufferGeometry>;
  for (const sp of Object.keys(LEAF) as Species[]) {
    const L = LEAF[sp];
    const [cv, c] = canvas(512, 512);
    c.scale(2, 2);
    const tot = Math.round(L.n * 1.45);
    for (let i = 0; i < tot; i++) {
      const inner = i < tot - L.n; // primero el follaje interior, más oscuro: da profundidad al racimo
      // Más densidad en el centro del racimo y hojas que se pierden hacia el borde.
      const a = rnd() * 6.283;
      // Contorno irregular: lóbulos y huecos, para que el racimo no se lea como un disco.
      const r = Math.sqrt(rnd()) * (inner ? 88 : 116) * (0.78 + 0.22 * Math.sin(a * 5 + 1.3) * Math.sin(a * 3));
      const x = 128 + Math.cos(a) * r;
      const y = 128 + Math.sin(a) * r * 0.92;
      const sz = L.size[0] + rnd() * (L.size[1] - L.size[0]);
      c.save();
      c.translate(x, y);
      c.rotate(rnd() * 6.283);
      c.fillStyle = L.cols[Math.floor(rnd() * L.cols.length)];
      c.strokeStyle = c.fillStyle;
      c.beginPath();
      if (L.shape === 'palm') {
        for (let j = 0; j < 5; j++) {
          const t = (j / 5) * 6.283 - 1.57;
          const t2 = t + 0.63;
          c.quadraticCurveTo(Math.cos(t - 0.42) * sz * 0.44, Math.sin(t - 0.42) * sz * 0.44, Math.cos(t) * sz * 0.52, Math.sin(t) * sz * 0.52);
          c.quadraticCurveTo(Math.cos(t + 0.42) * sz * 0.42, Math.sin(t + 0.42) * sz * 0.42, Math.cos(t2) * sz * 0.3, Math.sin(t2) * sz * 0.3);
        }
        c.fill();
        if (inner) {
          c.fillStyle = 'rgba(16,24,10,.45)';
          c.fill();
        }
      } else if (L.shape === 'needle') {
        c.lineWidth = 1.6;
        for (let j = 0; j < 16; j++) {
          const t = (j / 16) * 6.283;
          c.moveTo(0, 0);
          c.lineTo(Math.cos(t) * sz * 0.5, Math.sin(t) * sz * 0.5);
        }
        c.stroke();
        if (inner) {
          c.strokeStyle = 'rgba(16,24,10,.45)';
          c.stroke();
        }
      } else {
        c.ellipse(0, 0, sz * 0.5, sz * (L.shape === 'lance' ? 0.11 : 0.3), 0, 0, 6.283);
        c.fill();
        if (inner) {
          c.fillStyle = 'rgba(16,24,10,.45)';
          c.fill();
        }
      }
      // Nervio central más oscuro: da textura y rompe el color plano.
      c.globalAlpha = 0.25;
      c.strokeStyle = '#1d2a14';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(-sz * 0.4, 0);
      c.lineTo(sz * 0.4, 0);
      c.stroke();
      c.restore();
    }
    if (sp !== 'pine') {
      c.strokeStyle = 'rgba(70,52,36,.85)';
      c.lineWidth = 2;
      for (let j = 0; j < 5; j++) {
        c.beginPath();
        c.moveTo(128, 250);
        c.quadraticCurveTo(128 + (rnd() - 0.5) * 120, 170, 40 + rnd() * 176, 40 + rnd() * 120);
        c.stroke();
      }
    }
    const map = new THREE.CanvasTexture(cv);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    leaf[sp] = windy(new THREE.MeshStandardMaterial({ map, alphaTest: 0.42, alphaToCoverage: true, roughness: 0.78 }), false);

    const [bv, b] = canvas(128, 256);
    const [base, spots] = BARK[sp];
    b.fillStyle = base;
    b.fillRect(0, 0, 128, 256);
    for (let i = 0; i < (sp === 'plane' ? 70 : 260); i++) {
      b.fillStyle = spots[i % spots.length];
      b.globalAlpha = 0.35 + rnd() * 0.5;
      const x = rnd() * 128;
      const y = rnd() * 256;
      if (sp === 'plane') {
        // Placas de corteza desprendida: el camuflaje crema, oliva y gris del plátano.
        b.beginPath();
        b.ellipse(x, y, 6 + rnd() * 16, 8 + rnd() * 22, rnd() * 3, 0, 6.283);
        b.fill();
      } else b.fillRect(x, y, sp === 'olive' ? 1.5 + rnd() * 2 : 4 + rnd() * 10, 8 + rnd() * 30);
    }
    b.globalAlpha = 1;
    const bm = new THREE.CanvasTexture(bv);
    bm.colorSpace = THREE.SRGBColorSpace;
    bm.wrapS = bm.wrapT = THREE.RepeatWrapping;
    bark[sp] = Object.assign(k.M.bark.clone(), { map: bm, roughness: 1 });

    // Racimo: tres planos cruzados (casi horizontales en el pino, que forma capas), cada uno a doble cara.
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    const flat = sp === 'pine';
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const p = new THREE.Vector3();
    for (let i = 0; i < 3; i++) {
      e.set(flat ? -1.57 + (i - 1) * 0.42 : (i - 1) * 0.5, i * (flat ? 1.05 : 1.047), 0, 'YXZ');
      q.setFromEuler(e);
      const v0 = pos.length / 3;
      for (const [x, y] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) {
        p.set(x, y, 0).applyQuaternion(q);
        pos.push(p.x, p.y, p.z);
        uv.push(x + 0.5, y + 0.5);
      }
      idx.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3, v0, v0 + 2, v0 + 1, v0, v0 + 3, v0 + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    const nrm = pos.map((_, i) => pos[i] + (i % 3 === 1 ? (flat ? 0.6 : 0.35) : 0));
    for (let i = 0; i < nrm.length; i += 3) {
      const l = Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]) || 1;
      nrm[i] /= l;
      nrm[i + 1] /= l;
      nrm[i + 2] /= l;
    }
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    card[sp] = g;
  }
  vegCache.set(k.M, (v = { leaf, bark, card, models: new Map() }));
  foliage(k); // engancha el reloj del viento
  return v;
};

// Árbol de una especie. s escala el modelo: plátano ~4 u (7 m) a s = 1, pino ~4,2 u, olivo ~1,5 u.
// lite: menos ramas y racimos, para arbolado lejano.
// Cada especie tiene unos pocos modelos (tronco, ramas y copa ya fundidos) y cada árbol es una copia instanciada de uno,
// con giro, porte y tono propios: antes se construían hoja a hoja, árbol a árbol, y era un tercio de la carga.
const MODELS = 3;
export function tree(k: Kit, x: number, z: number, s: number, p: T.Object3D, y = 0, lite = false, sp: Species = 'olive') {
  const { models } = veg(k);
  const key = [sp, lite, Math.floor(rnd() * MODELS)].join('|');
  let parts = models.get(key);
  if (!parts) models.set(key, (parts = treeModel(k, lite, sp)));
  const g = new k.THREE.Group();
  g.name = 'árbol';
  g.position.set(x, y, z);
  g.rotation.y = rnd() * 6.28;
  g.scale.set(s * (0.94 + rnd() * 0.12), s * (0.94 + rnd() * 0.12), s * (0.94 + rnd() * 0.12));
  for (const m of parts) g.add(m.clone());
  p.add(g);
  return g;
}
function treeModel(k: Kit, lite: boolean, sp: Species): T.Mesh[] {
  const { THREE } = k;
  const V = veg(k);
  const g = new THREE.Group();
  const up = new THREE.Vector3(UP.x, UP.y, UP.z);
  // Tramo de tronco o rama: cilindro con la sección deformada (nudos, irregularidad) y la corteza de la especie.
  const limb = (a: T.Vector3, b: T.Vector3, r0: number, r1: number) => {
    const len = a.distanceTo(b);
    const geo = new THREE.CylinderGeometry(r1, r0, len, 7, 2);
    const pa = geo.attributes.position;
    for (let v = 0; v < pa.count; v++) {
      const k2 = 1 + (Math.sin(pa.getX(v) * 40 + pa.getY(v) * 9) * 0.5 + (rnd() - 0.5) * 0.6) * 0.16;
      pa.setX(v, pa.getX(v) * k2);
      pa.setZ(v, pa.getZ(v) * k2);
    }
    geo.computeVertexNormals();
    const uvA = geo.attributes.uv;
    for (let v = 0; v < uvA.count; v++) uvA.setY(v, uvA.getY(v) * len * 2.5);
    const m = new THREE.Mesh(geo, V.bark[sp]);
    m.position.copy(a).lerp(b, 0.5);
    m.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize());
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  };
  const leaves = (c: T.Vector3, r: number) => {
    const m = new THREE.Mesh(V.card[sp].clone(), V.leaf[sp]);
    m.position.copy(c);
    m.rotation.set((rnd() - 0.5) * (sp === 'pine' ? 0.3 : 0.9), rnd() * 6.28, (rnd() - 0.5) * (sp === 'pine' ? 0.3 : 0.9));
    m.scale.set(r, r * (sp === 'pine' ? 0.8 : 1), r);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  };
  const V3 = (a: number, b: number, c: number) => new THREE.Vector3(a, b, c);
  // Ramificación: desde un punto, ramas principales hacia fuera y arriba que terminan en racimos.
  const crown = (from: T.Vector3, n: number, reach: number, rise: number, r0: number, cl: number, clR: [number, number], spread = 0.45) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + rnd() * 0.9;
      const to = from.clone().add(V3(Math.cos(a) * reach * (0.75 + rnd() * 0.4), rise * (0.7 + rnd() * 0.5), Math.sin(a) * reach * (0.75 + rnd() * 0.4)));
      limb(from, to, r0, r0 * 0.45);
      // Rama secundaria a mitad de la principal.
      const mid = from.clone().lerp(to, 0.55);
      const b2 = mid.clone().add(V3(Math.cos(a + 1.2) * reach * 0.4, rise * 0.35, Math.sin(a + 1.2) * reach * 0.4));
      if (!lite) limb(mid, b2, r0 * 0.5, r0 * 0.22);
      for (let j = 0; j < cl; j++) {
        const at = (j % 2 && !lite ? b2 : to).clone().add(V3((rnd() - 0.5) * spread, (rnd() - 0.35) * spread * 0.6, (rnd() - 0.5) * spread));
        leaves(at, clR[0] + rnd() * (clR[1] - clR[0]));
      }
    }
  };
  // Normales de copa: cada racimo mira hacia fuera desde el centro del árbol, así el sol modela la copa entera como un
  // volumen (lado iluminado, lado en sombra) y no cada tarjeta por separado.
  const shape = () => {
    const cards = g.children.filter((o) => (o as T.Mesh).material === V.leaf[sp]) as T.Mesh[];
    if (sp === 'shrub' || cards.length < 4) return;
    const bb = new THREE.Box3();
    cards.forEach((c) => bb.expandByPoint(c.position));
    const c0 = bb.getCenter(V3(0, 0, 0)).add(V3(0, -(bb.max.y - bb.min.y) * 0.25, 0));
    const p1 = V3(0, 0, 0), n1 = V3(0, 0, 0), q = new THREE.Quaternion();
    for (const c of cards) {
      c.updateMatrix();
      q.copy(c.quaternion).invert();
      const P = c.geometry.attributes.position, N = c.geometry.attributes.normal;
      for (let i = 0; i < P.count; i++) {
        p1.fromBufferAttribute(P, i).applyMatrix4(c.matrix).sub(c0).normalize();
        n1.fromBufferAttribute(N, i).applyQuaternion(c.quaternion).multiplyScalar(0.35).add(p1).normalize().applyQuaternion(q);
        N.setXYZ(i, n1.x, n1.y, n1.z);
      }
    }
  };
  const lean = (rnd() - 0.5) * 0.12;
  if (sp === 'plane') {
    const top = V3(lean, 1.55, (rnd() - 0.5) * 0.06);
    limb(V3(0, 0, 0), V3(lean * 0.4, 0.8, 0), 0.11, 0.085);
    limb(V3(lean * 0.4, 0.8, 0), top, 0.085, 0.065);
    crown(top, lite ? 5 : 7, 0.75, 0.9, 0.05, lite ? 4 : 9, [0.42, 0.66], 0.55);
    crown(top.clone().add(V3(0, 0.6, 0)), lite ? 3 : 4, 0.4, 1.2, 0.04, lite ? 4 : 8, [0.42, 0.62], 0.6);
    for (let i = 0; i < 4; i++) leaves(top.clone().add(V3((rnd() - 0.5) * 0.5, 1.75 + rnd() * 0.3, (rnd() - 0.5) * 0.5)), 0.55);
  } else if (sp === 'olive') {
    // Tronco corto y retorcido que se abre en tres brazos.
    const a = V3(0, 0, 0);
    const b = V3(0.06 + lean, 0.28, -0.04);
    const c = V3(-0.03, 0.5, 0.05);
    limb(a, b, 0.085, 0.07);
    limb(b, c, 0.07, 0.055);
    crown(c, lite ? 3 : 4, 0.32, 0.32, 0.035, lite ? 2 : 3, [0.3, 0.42], 0.3);
    leaves(c.clone().add(V3(0, 0.55, 0)), 0.42);
  } else if (sp === 'pine') {
    // Fuste alto ligeramente inclinado y copa en parasol, ancha y plana.
    const top = V3(lean * 3, 3.3, (rnd() - 0.5) * 0.3);
    limb(V3(0, 0, 0), V3(lean, 1.6, 0), 0.1, 0.075);
    limb(V3(lean, 1.6, 0), top, 0.075, 0.05);
    crown(top, lite ? 5 : 7, 0.95, 0.3, 0.04, lite ? 2 : 3, [0.55, 0.75], 0.5);
    for (let i = 0; i < (lite ? 3 : 6); i++) leaves(top.clone().add(V3((rnd() - 0.5) * 0.9, 0.45 + rnd() * 0.15, (rnd() - 0.5) * 0.9)), 0.7);
  } else {
    for (let i = 0; i < 5; i++) leaves(V3((rnd() - 0.5) * 0.3, 0.18 + rnd() * 0.1, (rnd() - 0.5) * 0.3), 0.32 + rnd() * 0.1);
  }
  shape();
  // Tronco (toca el suelo), ramas y copa por separado: así cada uno conserva su volumen de colisión.
  const sets: T.Mesh[][] = [[], [], []];
  for (const o of g.children as T.Mesh[]) {
    o.updateMatrix();
    sets[o.material === V.leaf[sp] ? 2 : o.position.y < 0.9 || sp === 'pine' && Math.hypot(o.position.x, o.position.z) < 0.3 ? 0 : 1].push(o);
  }
  return sets.filter((a) => a.length).map((a) => {
    const m = new THREE.Mesh(k.merge(a.map((o) => o.geometry.clone().applyMatrix4(o.matrix)))!, a[0].material);
    m.castShadow = m.receiveShadow = true;
    m.userData.many = true; // siempre instanciado (mergeStatic)
    return m;
  });
}

// Mata de arbusto con tarjetas de hojas pequeñas (jardineras de la plaza y de la calle).
export function bush(k: Kit, x: number, y: number, z: number, s: number, p: T.Object3D) {
  return tree(k, x, z, s, p, y, false, 'shrub');
}

// Gramíneas: penachos de hojas finas instanciados (una llamada de dibujo por grupo).
export function grasses(k: Kit, pts: [number, number, number][], p: T.Object3D, scale = 1) {
  const { THREE } = k;
  const blades = 7;
  const geo = new THREE.ConeGeometry(0.012, 0.3, 3);
  geo.translate(0, 0.15, 0);
  const inst = new THREE.InstancedMesh(geo, foliage(k)[5], pts.length * blades);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  let i = 0;
  for (const [x, y, z] of pts)
    for (let b = 0; b < blades; b++) {
      e.set((rnd() - 0.5) * 0.7, rnd() * 6.28, (rnd() - 0.5) * 0.7);
      const sc = scale * (0.7 + rnd() * 0.6);
      m.compose(new THREE.Vector3(x + (rnd() - 0.5) * 0.05, y, z + (rnd() - 0.5) * 0.05), q.setFromEuler(e), new THREE.Vector3(sc, sc, sc));
      inst.setMatrixAt(i++, m);
    }
  inst.castShadow = true;
  p.add(inst);
  return inst;
}

// Arbustos en una jardinera: matas de distintos verdes a lo largo de x, con algún penacho de gramíneas.
const shrubs = (k: Kit, x0: number, x1: number, y: number, z: number, p: T.Object3D, alongZ = false) => {
  const F = foliage(k);
  const tufts: [number, number, number][] = [];
  for (let a = x0; a <= x1; a += 0.2) {
    const r = 0.09 + rnd() * 0.08;
    const j = (rnd() - 0.5) * 0.08;
    if (rnd() < 0.3) {
      tufts.push(alongZ ? [z + j, y, a] : [a, y, z + j]);
      continue;
    }
    const m = new k.THREE.Mesh(blob(k.THREE, Math.floor(rnd() * 6)), F[Math.floor(rnd() * 5)]);
    m.position.set(alongZ ? z + j : a, y + r * 0.7, alongZ ? a : z + j);
    m.scale.setScalar(r);
    m.rotation.y = rnd() * 6;
    m.castShadow = true;
    p.add(m);
  }
  if (tufts.length) grasses(k, tufts, p, 0.9);
};

// Solar y calle: plaza de losas, acera con bordillo de granito, calzada con señalización, mobiliario urbano y coches aparcados.
// Todo discreto y en grises cálidos: el edificio sigue siendo el protagonista.
export function buildSite(k: Kit, scene: T.Object3D) {
  const { THREE, M } = k;
  const { blk, cyl, plane, planter } = tools(k);
  let setSign = (_: number) => {};
  const S = (color: string, roughness: number, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const granite = M.ground('stone', 1, 1);
  const steel = M.steel;
  // Manzana de la sede: césped entre medianeras con aceras perimetrales; la plaza es de losas grandes de granito.
  blk(59, 0.2, 44.5, M.ground('grass', 59, 44.5), -4, -0.2, -15.25, scene, false);
  // La franja del fondo va entre las laterales: antes se montaba 1,4 × 1,4 m sobre ellas en las dos esquinas traseras,
  // con la baldosa girada, y esas dos caras a la misma cota parpadeaban.
  for (const [x, z, w, d] of [[-32.8, -15.25, 1.4, 44.5], [24.8, -15.25, 1.4, 44.5], [-4, -36.8, 56.2, 1.4]] as const) blk(w, 0.05, d, M.ground('tile', w, d), x, 0, z, scene, false);
  blk(19, 0.02, 9.8, M.ground('granite', 19, 9.8), -0.5, 0, 2.1, scene, false);
  // Luces empotradas en el pavimento: marcan el recorrido de la entrada al paso de peatones.
  const recess = M.deco;
  for (let i = 0; i < 7; i++) {
    const u = i / 6;
    cyl(0.045, 0.006, recess, -4.25 + (-1.6 + 4.25) * u, 0.02, 3.4 + (6.8 - 3.4) * u, scene);
  }
  // Rampa accesible junto a los escalones de la entrada, con barandilla de acero.
  {
    const len = 1.5;
    const r = blk(0.9, 0.04, len, M.ground('granite', 0.9, len), -2.95, 0, 2.95 + len / 2, scene);
    r.rotation.x = Math.atan2(0.07, len);
    r.position.y = 0.02;
    for (const s of [-1, 1]) blk(0.03, 0.5, 0.03, M.graphite, -2.95 + 0.48, 0.02, 3.1 + (s + 1) * 0.6, scene);
    const rail = blk(0.03, 0.03, len, M.graphite, -2.95 + 0.48, 0.53, 2.95 + len / 2, scene);
    rail.rotation.x = Math.atan2(0.07, len);
  }

  // Monolito de granito oscuro con el logotipo, girado hacia la avenida.
  {
    const g = new THREE.Group();
    g.position.set(-8.3, 0.02, 5.25);
    g.rotation.y = 0.35;
    scene.add(g);
    const dark = M.ground('stone', 1, 2).clone();
    dark.color.set('#4a4744');
    blk(1.5, 0.08, 0.6, granite, 0, 0, 0, g);
    blk(1.3, 2.1, 0.32, dark, 0, 0.08, 0, g);
    // Letras de aluminio cepillado con LED propio de 3500 K: el canto y el chaflán se encienden, el halo sale por detrás y
    // la cara apenas recoge luz, para que el contorno siga nítido. Sin luces reales: encarecerían todos los materiales.
    const led = kelvin(THREE, 3500);
    // Cepillado horizontal y luz que sube del zócalo: la misma imagen modula el color del metal y lo que recoge la cara.
    const bc = document.createElement('canvas');
    bc.width = 64;
    bc.height = 256;
    const b = bc.getContext('2d', { willReadFrequently: true })!;
    for (let y = 0; y < 256; y++) {
      const n = Math.abs(Math.sin(y * 12.9898) * 43758.5453) % 1;
      const l = Math.round(255 * (0.68 + 0.22 * (y / 255) ** 1.5 + 0.1 * n));
      b.fillStyle = `rgb(${l},${l},${l})`;
      b.fillRect(0, y, 64, 1);
    }
    const brushed = new THREE.CanvasTexture(bc);
    brushed.colorSpace = THREE.SRGBColorSpace;
    brushed.wrapS = THREE.RepeatWrapping;
    brushed.anisotropy = 4;
    brushed.repeat.set(1 / WORDMARK.w, 1 / WORDMARK.h); // las UV de la extrusión van en unidades del trazado
    const face = new THREE.MeshPhysicalMaterial({ color: '#e2e5e9', map: brushed, metalness: 0.85, roughness: 0.36, anisotropy: 0.7, emissive: led, emissiveMap: brushed, emissiveIntensity: 0 });
    const edge = new THREE.MeshStandardMaterial({ color: '#b9bcc0', metalness: 0.7, roughness: 0.4, emissive: led, emissiveIntensity: 0 });
    const sign = buildSign(THREE, WORDMARK, { height: 0.195, depth: 0.03, standoff: 0.018, material: face, sides: edge, glow: `#${led.getHexString()}`, glowOpacity: 0 });
    sign.position.set(0, 1.6, 0.162);
    g.add(sign);
    const halo = (sign.getObjectByName('halo') as T.Mesh).material as T.MeshBasicMaterial; // con esta altura cabe entero en la piedra (1,29 de 1,30)
    const line = new THREE.MeshStandardMaterial({ color: '#8d8f92', roughness: 0.5, emissive: led, emissiveIntensity: 0 });
    blk(0.9, 0.006, 0.01, line, 0, 1.36, 0.165, g, false);
    // Luz rasante desde el zócalo: tres proyectores empotrados que multiplican la textura de la piedra y se apagan al subir.
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const c = cv.getContext('2d', { willReadFrequently: true })!;
    const im = c.createImageData(128, 128);
    for (let y = 0; y < 128; y++)
      for (let x = 0; x < 128; x++) {
        const v = 1 - y / 127;
        const u = (x / 127) * 2 - 1;
        const beam = [-0.62, 0, 0.62].reduce((a, q) => a + Math.exp(-(((u - q) / (0.16 + v * 0.55)) ** 2)), 0);
        const a = Math.min(1, beam * 0.75) * Math.exp(-v * 4.2) * Math.min(1, v / 0.03) * 255;
        im.data.set([a, a, a, 255], (y * 128 + x) * 4);
      }
    c.putImageData(im, 0, 0);
    const graze = M.wash.clone();
    graze.map = new THREE.CanvasTexture(cv);
    plane(1.3, 2.1, graze, 0, 0.08 + 1.05, 0.1612, g);
    for (const x of [-0.4, 0, 0.4]) blk(0.16, 0.012, 0.035, line, x, 0.08, 0.215, g, false);
    // Contacto con el zócalo y con el pavimento.
    plane(1.62, 0.6, contactShadow(THREE), 0, 0.083, 0, g, -Math.PI / 2);
    plane(1.95, 1, contactShadow(THREE), 0, 0.004, 0, g, -Math.PI / 2);
    setSign = (s) => {
      face.emissiveIntensity = 0.62 * s;
      edge.emissiveIntensity = 1.5 * s;
      line.emissiveIntensity = 1.3 * s;
      halo.opacity = 0.5 * s;
      halo.visible = s > 0.002;
      graze.color.copy(led).multiplyScalar(11 * s);
    };
  }

  // Escultura: un sol geométrico de bronce sobre un pedestal escalonado de granito (guiño al retrato de la recepción).
  {
    const g = new THREE.Group();
    g.name = 'escultura';
    g.position.set(3.9, 0.02, 5.9);
    scene.add(g);
    const bronze = new THREE.MeshPhysicalMaterial({ color: '#8f6a3f', roughness: 0.32, metalness: 1, clearcoat: 0.3, clearcoatRoughness: 0.4 });
    const patina = new THREE.MeshStandardMaterial({ color: '#5d6b55', roughness: 0.6, metalness: 0.7 });
    const c1 = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.82, 0.12, 40), granite);
    c1.position.y = 0.06;
    const c2 = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.57, 0.14, 40), granite);
    c2.position.y = 0.19;
    g.add(c1, c2);
    const sun = new THREE.Group();
    sun.position.y = 1.25;
    sun.rotation.y = 0.55;
    sun.scale.setScalar(0.85);
    g.add(sun);
    // Disco facetado (icosaedro achatado) y rayos triangulares de longitud alterna, sin aro: lectura de sol, no de rueda.
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 0), bronze);
    core.scale.z = 0.42;
    sun.add(core);
    const back = new THREE.Mesh(new THREE.CircleGeometry(0.3, 6), patina);
    back.position.z = -0.12;
    back.rotation.y = Math.PI;
    sun.add(back);
    const rayG = new THREE.ConeGeometry(0.07, 1, 3);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.13;
      const len = i % 2 ? 0.22 : 0.4;
      const ray = new THREE.Mesh(rayG, bronze);
      ray.scale.set(1, len, 0.5);
      ray.position.set(Math.cos(a) * (0.42 + len / 2), Math.sin(a) * (0.42 + len / 2), 0);
      ray.rotation.z = a - Math.PI / 2;
      sun.add(ray);
    }
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.08), bronze);
    post.position.y = 0.62;
    g.add(post);
    g.traverse((o) => ((o as T.Mesh).castShadow = (o as T.Mesh).receiveShadow = true));
    for (const a of [0.6, 2.7, 4.8]) cyl(0.05, 0.01, M.deco, Math.cos(a) * 0.68, 0.12, Math.sin(a) * 0.68, g);
  }

  // Árboles de sombra en la plaza: plátanos delante, pinos detrás, un olivo junto al monolito.
  for (const [x, z, s, sp] of [[-8.8, 0.6, 0.85, 'plane'], [7.9, -0.5, 0.8, 'plane'], [7.4, 4.2, 0.75, 'plane'], [-2.6, -5.2, 0.85, 'pine'], [3.5, -5.0, 0.8, 'pine'], [-6.8, -4.6, 0.75, 'pine']] as const) {
    tree(k, x, z, s, scene, 0.02, false, sp);
    cyl(0.05, 0.008, M.deco, x + 0.35, 0.02, z + 0.35, scene);
  }
  // Bancos de diseño: dos apoyos de hormigón, listones de roble y respaldo.
  const bench = (x: number, z: number, ry: number, len: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0.02, z);
    g.rotation.y = ry;
    scene.add(g);
    for (const s of [-1, 1]) blk(0.08, 0.24, 0.36, M.concrete(0.36, 0.24), s * (len / 2 - 0.16), 0, 0, g);
    for (let i = 0; i < 5; i++) blk(len, 0.025, 0.06, M.oak(len, 0.06), 0, 0.24, -0.15 + i * 0.075, g);
    for (let i = 0; i < 3; i++) blk(len, 0.06, 0.022, M.oak(len, 0.06), 0, 0.33 + i * 0.075, -0.19 - i * 0.012, g);
    for (const s of [-1, 1]) blk(0.03, 0.26, 0.03, steel, s * (len / 2 - 0.16), 0.24, -0.2, g);
  };
  bench(-6.4, 2.6, Math.PI / 2, 2);
  bench(5.6, 2.4, -Math.PI / 2, 2);
  bench(-9.4, 7.75, 0, 1.2);
  // Jardineras de hormigón visto: mezcla de arbustos, gramíneas y olivos en las cuadradas.
  for (const [x, z, w, d] of [[-6.4, 5.4, 1.6, 0.6], [5.8, 4.6, 1.4, 0.6], [1.8, 6.4, 1.2, 0.5], [-8.6, 3.1, 1.1, 1.1], [7.7, 2.2, 1.1, 1.1]] as const) {
    const soil = planter(w, 0.32, d, M.concrete(w, 0.32), x, 0.02, z, scene, 0.06);
    if (w === d) tree(k, x, z, 0.85, scene, soil, false, 'olive');
    else for (let i = 0; i < Math.round(w / 0.5); i++) bush(k, x - w / 2 + 0.25 + i * 0.5, soil, z, 0.55 + rnd() * 0.2, scene);
    grasses(k, Array.from({ length: Math.round(w * 4) }, () => [x + (rnd() - 0.5) * (w - 0.2), soil, z + (rnd() - 0.5) * (d - 0.2)] as [number, number, number]), scene, 0.8);
  }
  // Papelera de la plaza.
  cyl(0.1, 0.32, M.graphite, -5.75, 0.04, 3.3, scene);
  cyl(0.108, 0.025, steel, -5.75, 0.36, 3.3, scene);
  // Aparcabicicletas de acero inoxidable y dos bicicletas urbanas.
  const hoop = new THREE.TorusGeometry(0.16, 0.012, 6, 16, Math.PI);
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(hoop, steel);
    m.position.set(-7.6 + i * 0.36, 0.05, 6.75);
    m.rotation.y = Math.PI / 2;
    m.scale.y = 1.6;
    m.castShadow = true;
    scene.add(m);
  }
  const bike = (x: number, z: number, frame: T.Material) => {
    const g = new THREE.Group();
    g.position.set(x, 0.05, z);
    g.rotation.y = Math.PI / 2;
    scene.add(g);
    const wheel = new THREE.TorusGeometry(0.2, 0.014, 6, 28);
    for (const wx of [-0.33, 0.33]) {
      const w = new THREE.Mesh(wheel, M.graphite);
      w.position.set(wx, 0.21, 0);
      w.castShadow = true;
      g.add(w);
    }
    const bar = (ax: number, ay: number, bx: number, by: number, m = frame, r = 0.011) => {
      const a = new THREE.Vector3(ax, ay, 0);
      const b = new THREE.Vector3(bx, by, 0);
      const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 6), m);
      o.position.copy(a).lerp(b, 0.5);
      o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
      o.castShadow = true;
      g.add(o);
    };
    bar(-0.33, 0.21, -0.05, 0.22);
    bar(-0.05, 0.22, 0.2, 0.42);
    bar(-0.05, 0.22, -0.1, 0.46);
    bar(-0.33, 0.21, -0.1, 0.46);
    bar(-0.1, 0.46, 0.2, 0.42);
    bar(0.2, 0.42, 0.33, 0.21);
    bar(0.2, 0.42, 0.22, 0.52);
    blk(0.1, 0.02, 0.05, M.graphite, -0.11, 0.47, 0, g);
    blk(0.02, 0.02, 0.22, M.graphite, 0.22, 0.52, 0, g);
    blk(0.24, 0.012, 0.07, M.graphite, -0.25, 0.42, 0, g); // portabultos
  };
  bike(-7.42, 6.75, S('#2f5d50', 0.45, 0.4));
  bike(-6.7, 6.75, S('#c9c3b5', 0.45, 0.3));
  return { sign: (s: number) => setSign(s) };
}

// Envolvente de cada planta. Devuelve el cristal del muro cortina (para aclararlo) y el mobiliario de su terraza
// (barandillas, jardineras), que se oculta cuando la planta de arriba sale hacia delante y pasaría por encima.
export function buildFloorShell(k: Kit, g: T.Group, f: number, n: number) {
  const { THREE, M } = k;
  const { blk, cyl, plane, planter } = tools(k);
  const { W, D } = size(f);
  const attic = f === n - 1;
  const ov = attic ? 0 : f === 0 ? 0.75 : 0.35; // vuelo del forjado superior al frente
  const ovR = attic ? 0 : f === 0 ? 0.3 : 0.2; // y al lateral derecho
  const h = FH - SLAB - RT;
  // Corte: lo que se retira al entrar en la planta para verla desde arriba (techo, terraza y piezas de fachada que tapan).
  const cut = new THREE.Group();
  g.add(cut);

  // Forjados de hormigón: suelo y techo. El techo vuela sobre la fachada y hace de terraza a la planta de arriba.
  blk(W + 0.1, SLAB, D + 0.1, M.concrete(W, D), 0, 0, 0, g);
  // Solado de cada planta: se ve a través del cristal y da el tono de la luz de noche, así que va con el edificio y no con
  // el interior que se carga al entrar. Roble, moqueta y microcemento satinado; el laboratorio deja el forjado visto.
  if (f < 3) {
    let m: T.Material = f ? M.ground(f === 1 ? 'carpet' : 'stone', W - 0.2, D - 0.2) : M.oak(W - 0.2, D - 0.2, true);
    if (f === 2) (m = m.clone()), Object.assign(m, { color: new THREE.Color('#d3d1cb'), roughness: 0.6 });
    // Moqueta del bootcamp: el pelo se aplasta donde se pisa, del ascensor a la puerta de cristal y de ahí a los puestos.
    if (f === 1) {
      const o = size(f);
      m = M.wear(m as T.MeshStandardMaterial, 'paso', `vec2 q = vMacro.xz - vec2(${o.x.toFixed(3)}, ${o.z.toFixed(3)});
#define TRAMO(a, b) length(q - a - (b - a) * clamp(dot(q - a, b - a) / dot(b - a, b - a), 0.0, 1.0))
float paso = min(TRAMO(vec2(-2.8, -0.45), vec2(-1.52, 0.1)), min(TRAMO(vec2(-1.52, 0.1), vec2(-1.3, 0.75)), TRAMO(vec2(-1.3, 0.75), vec2(2.3, -0.62))));
paso = (1.0 - smoothstep(0.1, 0.42, paso + (mcr - 0.5) * 0.25)) * (0.55 + 0.45 * grano);
roughnessFactor *= 1.0 - 0.25 * paso; diffuseColor.rgb *= 1.0 - 0.42 * paso;`);
    }
    const o = new THREE.Mesh(new THREE.BoxGeometry(W - 0.2, 0.03, D - 0.2), m);
    o.position.y = 0.155;
    o.receiveShadow = true;
    g.add(o);
  }
  blk(W + ovR, RT, D + ov, M.concrete(W + ovR, D + ov), ovR / 2, FH - RT, ov / 2, cut);
  blk(W + ovR + 0.01, 0.035, 0.035, M.graphite, ovR / 2, FH - RT - 0.035, D / 2 + ov - 0.02, cut); // goterón
  blk(0.035, 0.035, D + ov, M.graphite, W / 2 + ovR - 0.02, FH - RT - 0.035, ov / 2, cut);
  if (ov) blk(W + ovR - 0.02, 0.012, ov - 0.04, M.oak(W + ovR, ov, true), ovR / 2, FH - RT - 0.012, D / 2 + ov / 2, cut, false); // sofito de roble
  if (ovR) blk(ovR - 0.02, 0.012, D, M.oak(ovR, D), W / 2 + ovR / 2, FH - RT - 0.012, 0, cut, false);
  // Luz lineal rasante embutida en el sofito: dibuja el canto de cada forjado al caer la tarde.
  if (ov) blk(W + ovR - 0.06, 0.016, 0.014, M.deco, ovR / 2, FH - RT - 0.014, D / 2 + ov + 0.001, cut, false);
  if (ovR) blk(0.014, 0.016, D + ov - 0.06, M.deco, W / 2 + ovR + 0.001, FH - RT - 0.014, ov / 2, cut, false);

  // Muros ciegos de hormigón visto: fondo e izquierda (la izquierda apoya en el núcleo).
  blk(W, h, 0.12, M.ando(W, h), 0, SLAB, -D / 2 + 0.06, g);
  // El muro izquierdo deja el paso al ascensor (hueco de LIFT_W bajo un dintel, con marco de grafito hacia la sala).
  {
    const zd = LIFT_Z - size(f).z;
    const a = zd - LIFT_W / 2 - 0.01;
    const b = zd + LIFT_W / 2 + 0.01;
    blk(0.12, h, a + D / 2, M.ando(a + D / 2, h), -W / 2 + 0.06, SLAB, (a - D / 2) / 2, g);
    blk(0.12, h, D / 2 - b, M.ando(D / 2 - b, h), -W / 2 + 0.06, SLAB, (b + D / 2) / 2, g);
    blk(0.12, h - DOOR, b - a, M.ando(b - a, h - DOOR), -W / 2 + 0.06, SLAB + DOOR, zd, g);
    for (const s of [-1, 1]) blk(0.03, DOOR, 0.05, M.graphite, -W / 2 + 0.135, SLAB, zd + s * (LIFT_W / 2 + 0.035), g);
    blk(0.03, 0.06, LIFT_W + 0.12, M.graphite, -W / 2 + 0.135, SLAB + DOOR, zd, g);
    // Rodapié de 7 cm al pie de los muros ciegos.
    blk(W - 0.24, 0.04, 0.014, M.graphite, 0, 0.17, -D / 2 + 0.127, g, false);
    blk(0.014, 0.04, a + D / 2 - 0.16, M.graphite, -W / 2 + 0.127, 0.17, (a - D / 2 + 0.08) / 2, g, false);
    blk(0.014, 0.04, D / 2 - b - 0.1, M.graphite, -W / 2 + 0.127, 0.17, (b + D / 2) / 2, g, false);
  }

  // Techo interior con luminarias lineales y luz cálida.
  plane(W - 0.2, D - 0.2, M.ceiling, 0, FH - RT - 0.004, 0, cut, Math.PI / 2);
  for (const z of [-D / 4, D / 4]) blk(W - 1, 0.012, 0.05, M.warm, 0, FH - RT - 0.016, z, cut, false);
  // Temperatura e intensidad por planta: LIFE//SIM 4000 K, Dota 5000 K (neutra), Agentes 4500 K, laboratorio 4000 K. La
  // intensidad compensa el suelo (moqueta oscura frente a microcemento claro). Caída 1/d, la de una luminaria lineal que
  // recorre la sala: el centro no se quema y las esquinas no quedan a oscuras.
  const [K, I] = ([[4000, 1.7], [5000, 2.3], [4500, 1.1], [4000, 1.2]] as const)[f] ?? [4000, 1.2];
  const lamp = new THREE.SpotLight(kelvin(THREE, K), I, 7, 1.4, 0.5, 1);
  lamp.position.set(0, FH - RT - 0.06, 0.3);
  lamp.target.position.set(0, 0, 0.3);
  g.add(lamp, lamp.target);
  if (f === 2) {
    // Luz fría que devuelven los monitores sobre mesas y caras: por encima de las cabezas, nunca a ras de la mesa.
    const mon = new THREE.PointLight('#c4d8ff', 0.3, 2.6, 2);
    mon.position.set(0.3, 1.5, -0.6);
    g.add(mon);
  }
  if (f === 1) {
    // Acento rojo solo en la pared de los puestos: el resto de la sala lo ilumina la luz neutra del techo. Va con la
    // envolvente, no con el mobiliario: si el número de luces cambiara al cargar la planta se recompilaría todo.
    const red = new THREE.PointLight('#ff2238', 0.45, 1.7, 2);
    red.position.set(1.0, 0.5, -1.8);
    g.add(red);
  }

  // Muro cortina: cristal ahumado, montantes, travesaños y perfiles de aluminio anodizado oscuro.
  const gm = M.curtain();
  plane(W, h, gm, 0, SLAB + h / 2, D / 2, g);
  plane(D, h, gm, W / 2, SLAB + h / 2, 0, g, 0, Math.PI / 2);
  const sp = [1.06, 0.74, 0.62, 0.9][f] ?? 0.8;
  const nx = Math.max(2, Math.round(W / sp));
  const nz = Math.max(2, Math.round(D / sp));
  for (let i = 0; i <= nx; i++) blk(0.035, h, 0.08, M.alu, -W / 2 + (i * W) / nx, SLAB, D / 2 + 0.02, cut);
  for (let i = 0; i < nz; i++) blk(0.08, h, 0.035, M.alu, W / 2 + 0.02, SLAB, -D / 2 + (i * D) / nz, cut);
  for (const y of [SLAB + DOOR, FH - RT - 0.045]) {
    blk(W + 0.04, 0.045, 0.07, M.alu, 0, y, D / 2 + 0.02, cut);
    blk(0.07, 0.045, D, M.alu, W / 2 + 0.02, y, 0, cut);
  }
  blk(W + 0.04, 0.045, 0.07, M.alu, 0, SLAB, D / 2 + 0.02, g); // el zócalo se queda: marca el borde de la planta abierta
  blk(0.07, 0.045, D, M.alu, W / 2 + 0.02, SLAB, 0, g);

  // Carácter de cada planta.
  if (f === 0) {
    // Soportales: pilares de acero bajo la marquesina de la planta baja.
    for (let i = 0; i < 4; i++) cyl(0.065, h, M.graphite, -W / 2 + 0.3 + (i * (W + ovR - 0.42)) / 3, SLAB, D / 2 + ov - 0.14, cut);
    for (let i = 0; i < 2; i++) cyl(0.065, h, M.graphite, W / 2 + ovR - 0.12, SLAB, -D / 2 + 0.4 + i * 2.2, cut);
  } else if (f === 1) {
    // Lamas verticales de roble delante del vidrio.
    for (let x = -W / 2 + 0.2; x < W / 2; x += 0.42) blk(0.045, h, 0.2, M.oak(0.2, h), x, SLAB, D / 2 + 0.15, cut);
    for (let z = -D / 2 + 0.2; z < D / 2; z += 0.42) blk(0.2, h, 0.045, M.oak(0.2, h), W / 2 + 0.15, SLAB, z, cut);
  } else if (f === 2) {
    // Parasoles horizontales de aluminio en la parte alta.
    for (const y of [1.5, 1.66, 1.82]) {
      blk(W + 0.1, 0.022, 0.2, M.graphite, 0, y, D / 2 + 0.13, cut);
      blk(0.2, 0.022, D, M.graphite, W / 2 + 0.13, y, 0, cut);
    }
  } else {
    // Ático: pórticos de hormigón visto que sostienen el gran voladizo de la cubierta.
    for (const [x, z] of [[-W / 2 + 0.15, D / 2 + 0.16], [W / 2 + 0.16, D / 2 + 0.16], [W / 2 + 0.16, -D / 2 + 0.3]]) blk(0.3, h + RT, 0.3, M.ando(0.3, h), x, SLAB, z, cut);
  }

  // Terraza sobre esta planta: tarima, barandilla de vidrio y jardineras al pie de la fachada de arriba.
  const ter = new THREE.Group();
  cut.add(ter);
  if (!attic) {
    const front = D / 2 - 0.6; // fachada de la planta superior, en coordenadas de esta
    const right = W / 2 - 0.5;
    const dF = D / 2 + ov - front;
    blk(W + ovR, 0.025, dF, M.oak(W + ovR, dF, true), ovR / 2, FH, front + dF / 2, cut, false);
    blk(0.5 + ovR, 0.025, front + D / 2, M.oak(0.5 + ovR, front + D / 2), right + (0.5 + ovR) / 2, FH, (front - D / 2) / 2, cut, false);
    blk(W + ovR, RAIL, 0.02, M.rail, ovR / 2, FH, D / 2 + ov - 0.04, ter, false);
    blk(0.02, RAIL, D + ov, M.rail, W / 2 + ovR - 0.04, FH, ov / 2, ter, false);
    blk(W + ovR, 0.03, 0.05, M.graphite, ovR / 2, FH + RAIL, D / 2 + ov - 0.04, ter);
    blk(0.05, 0.03, D + ov, M.graphite, W / 2 + ovR - 0.04, FH + RAIL, ov / 2, ter);
    const x0 = -W / 2 + 0.35;
    const x1 = right - 0.35;
    const soil = planter(x1 - x0, 0.3, 0.24, M.concrete(x1 - x0, 0.3), (x0 + x1) / 2, FH, front + 0.55, ter);
    shrubs(k, x0 + 0.1, x1 - 0.1, soil, front + 0.55, ter);
    const z0 = -D / 2 + 0.4;
    const z1 = front - 0.2;
    planter(0.24, 0.3, z1 - z0, M.concrete(0.3, z1 - z0), right + 0.45, FH, (z0 + z1) / 2, ter);
    shrubs(k, z0 + 0.1, z1 - 0.1, soil, right + 0.45, ter, true);
    tree(k, W / 2 + ovR - 0.4, D / 2 + ov - 0.4, 0.75, ter, FH);
  }
  return { glass: gm, terrace: ter, cut, deck: [-W / 2, W / 2 + ovR, D / 2 + ov] as const }; // deck: terraza hasta la barandilla
}

// Cubierta técnica sobre el ático: voladizo, peto, grava, climatización tras celosía, placas solares y lucernario.
export function buildRoof(k: Kit, roof: T.Object3D, n: number) {
  const { M } = k;
  const { blk, cyl } = tools(k);
  const s = size(n - 1);
  const y0 = n * FH;
  const F = 0.85;
  const R = 0.6;
  const B = 0.1;
  const w = s.W + R;
  const d = s.D + F + B;
  const cx = s.x + R / 2;
  const cz = s.z + (F - B) / 2;
  blk(w, 0.24, d, M.concrete(w, d), cx, y0, cz, roof);
  blk(w - 0.04, 0.012, d - 0.04, M.oak(w, d, true), cx, y0 - 0.012, cz, roof, false);
  blk(w - 0.02, 0.018, 0.014, M.deco, cx, y0 + 0.002, cz + d / 2 + 0.002, roof, false); // línea de luz del ático
  blk(0.014, 0.018, d - 0.02, M.deco, cx + w / 2 + 0.002, y0 + 0.002, cz, roof, false);
  for (const sz of [-1, 1]) {
    blk(w, 0.22, 0.08, M.concrete(w, 0.22), cx, y0 + 0.24, cz + sz * (d / 2 - 0.04), roof);
    blk(w + 0.02, 0.025, 0.11, M.graphite, cx, y0 + 0.46, cz + sz * (d / 2 - 0.04), roof);
  }
  for (const sx of [-1, 1]) {
    blk(0.08, 0.22, d - 0.16, M.concrete(d, 0.22), cx + sx * (w / 2 - 0.04), y0 + 0.24, cz, roof);
    blk(0.11, 0.025, d, M.graphite, cx + sx * (w / 2 - 0.04), y0 + 0.46, cz, roof);
  }
  blk(w - 0.16, 0.02, d - 0.16, M.ground('gravel', w, d), cx, y0 + 0.24, cz, roof, false);
  // Climatización discreta al fondo, oculta tras una celosía de lamas.
  const hx = s.x - s.W / 2 + 0.9;
  const hz = s.z - s.D / 2 + 0.6;
  for (let i = 0; i < 2; i++) {
    blk(0.8, 0.42, 0.6, M.steel, hx + i * 0.95, y0 + 0.26, hz, roof);
    for (const dx of [-0.2, 0.2]) cyl(0.15, 0.02, M.graphite, hx + i * 0.95 + dx, y0 + 0.68, hz, roof);
  }
  for (let x = hx - 0.5; x < hx + 1.45; x += 0.09) blk(0.03, 0.55, 0.06, M.graphite, x, y0 + 0.26, hz + 0.48, roof);
  // Placas solares inclinadas.
  for (let r = 0; r < 2; r++)
    for (let c = 0; c < 4; c++) {
      const p = blk(0.6, 0.03, 0.4, M.pv, s.x + 0.2 + c * 0.66, y0 + 0.4, s.z + 0.5 + r * 0.62, roof);
      p.rotation.x = -0.28;
      blk(0.04, 0.14, 0.04, M.graphite, s.x + 0.2 + c * 0.66, y0 + 0.26, s.z + 0.58 + r * 0.62, roof);
    }
  // Lucernario sobre el laboratorio.
  blk(1.4, 0.1, 0.7, M.rail, s.x - 0.9, y0 + 0.26, s.z + 1.6, roof, false);
  blk(1.46, 0.03, 0.76, M.graphite, s.x - 0.9, y0 + 0.36, s.z + 1.6, roof);
}

// Núcleo vertical de escaleras y ascensor en hormigón visto, con el rótulo LSTR LAB en lo alto.
export function buildCore(k: Kit, scene: T.Object3D, n: number) {
  const { M } = k;
  const { blk, plane } = tools(k);
  const { x, z, w, d } = CORE;
  const H = n * FH + 1.8;
  const t = 0.16;
  // Torre a la intemperie: el agua que rebosa la coronación deja regueros que se pierden hacia abajo, y la lluvia salpica
  // los primeros 40 cm desde el suelo. Por dentro del edificio no cambia nada.
  const ando = (a: number, b: number) =>
    M.wear(M.ando(a, b), 'torre', `float hilo = smoothstep(0.52, 0.72, texture2D(macroMap, vec2((vMacro.x + vMacro.z) * 1.1, vMacro.y * 0.035)).r);
float cae = hilo * smoothstep(${(H - 2.2).toFixed(2)}, ${(H - 0.05).toFixed(2)}, vMacro.y);
float salpica = 1.0 - smoothstep(0.05, 0.3, vMacro.y + (grano - 0.5) * 0.2);
roughnessFactor *= 1.0 + 0.12 * cae; diffuseColor.rgb *= 1.0 - 0.2 * cae - 0.16 * salpica;`);
  const fz = z + d / 2;
  // Muro frontal con la puerta del ascensor del vestíbulo; muro derecho con un hueco por planta y otro en la azotea.
  const ex0 = LOBBY.ex - LIFT_W / 2 - 0.01;
  const ex1 = LOBBY.ex + LIFT_W / 2 + 0.01;
  blk(ex0 - (x - w / 2), H, t, ando(ex0 - (x - w / 2), H), (x - w / 2 + ex0) / 2, 0, fz - t / 2, scene);
  blk(x + w / 2 - ex1, H, t, ando(x + w / 2 - ex1, H), (ex1 + x + w / 2) / 2, 0, fz - t / 2, scene);
  blk(ex1 - ex0, H - SLAB - DOOR, t, ando(ex1 - ex0, H), LOBBY.ex, SLAB + DOOR, fz - t / 2, scene);
  blk(w, H, t, ando(w, H), x, 0, z - d / 2 + t / 2, scene);
  blk(t, H, d - 2 * t, ando(d, H), x - w / 2 + t / 2, 0, z, scene);
  const rz0 = LIFT_Z - LIFT_W / 2 - 0.01;
  const rz1 = LIFT_Z + LIFT_W / 2 + 0.01;
  const zb = z - d / 2 + t;
  const zf = z + d / 2 - t;
  const rx = x + w / 2 - t / 2;
  blk(t, H, rz0 - zb, ando(rz0 - zb, H), rx, 0, (zb + rz0) / 2, scene);
  blk(t, H, zf - rz1, ando(zf - rz1, H), rx, 0, (rz1 + zf) / 2, scene);
  const holes = [...Array.from({ length: n }, (_, f) => f * FH + SLAB), roofY(n)];
  let y0 = 0;
  let plug: T.Mesh | null = null;
  holes.forEach((hy, i) => {
    if (hy > y0) blk(t, hy - y0, rz1 - rz0, ando(rz1 - rz0, hy - y0), rx, y0, LIFT_Z, scene);
    if (i === n) {
      // Sin la azotea desbloqueada el hueco de arriba queda cerrado con hormigón.
      plug = blk(t, DOOR, rz1 - rz0, ando(rz1 - rz0, DOOR), rx, hy, LIFT_Z, scene);
      plug.userData.dynamic = true;
    }
    y0 = hy + DOOR;
  });
  blk(t, H - y0, rz1 - rz0, ando(rz1 - rz0, H - y0), rx, y0, LIFT_Z, scene);
  blk(w + 0.06, 0.12, d + 0.06, M.concrete(w, d), x, H, z, scene);
  blk(w + 0.08, 0.025, d + 0.08, M.graphite, x, H + 0.12, z, scene);
  // Proyectores al pie del núcleo: bañan el hormigón visto de abajo arriba y dejan leer el rótulo de noche.
  // Un solo paño por cara, de la base a la coronación: con dos superpuestos quedaba un corte horizontal bajo el rótulo.
  const wy = LOBBY.H + 0.02;
  plane(w, H - wy, M.wash, x, (H + wy) / 2, fz + 0.012, scene);
  plane(d, H, M.wash, x - w / 2 - 0.012, H / 2, z, scene, 0, -Math.PI / 2);
  plane(w, H, M.wash, x, H / 2, z - d / 2 - 0.012, scene, 0, Math.PI);
  // Rasgadura vertical de la escalera.
  const sx = x + w / 2 - 0.36;
  const y1 = FH + 0.35;
  const y2 = H - 1.5;
  blk(0.26, y2 - y1, 0.02, M.darkGlass, sx, y1, fz + 0.005, scene, false);
  for (const yy of [y1 - 0.03, y2]) blk(0.32, 0.03, 0.04, M.graphite, sx, yy, fz + 0.01, scene);
  for (const xx of [sx - 0.145, sx + 0.145]) blk(0.03, y2 - y1, 0.04, M.graphite, xx, y1, fz + 0.01, scene);
  for (let f = 1; f < n; f++) blk(0.24, 0.03, 0.03, M.graphite, sx, f * FH + 0.9, fz + 0.02, scene); // rellanos tras el vidrio
  // Rótulo LSTR LAB en lo alto del núcleo: letras de titanio extruidas, separadas del hormigón y retroiluminadas.
  // Con todos los logros, el mismo rótulo pasa a bronce dorado (recompensa final).
  const metal = titanium(k.THREE);
  const glowCol = '#ffd9a8';
  const signs = [
    [x, H - 0.48, fz, 0],
    [x - w / 2, H - 0.48, z + 0.35, -Math.PI / 2],
  ].map(([sx2, sy, sz, ry]) => {
    const g = buildSign(k.THREE, WORDMARK, { height: 0.2, depth: 0.035, standoff: 0.03, material: metal, glow: glowCol, glowOpacity: 0.55 });
    g.position.set(sx2, sy, sz);
    g.rotation.y = ry;
    scene.add(g);
    return g;
  });
  const base = { color: metal.color.clone(), roughness: metal.roughness };
  // Ascensor en el fondo del vestíbulo, bajo el rótulo y con el paso libre desde la entrada.
  const ex = LOBBY.ex;
  // Las hojas del ascensor (móviles) las monta el módulo de exploración en primera persona.
  blk(0.7, 0.05, 0.035, M.graphite, ex, SLAB + DOOR, fz + 0.015, scene);
  for (const s of [-1, 1]) blk(0.05, DOOR, 0.03, M.graphite, ex + s * 0.325, SLAB, fz + 0.015, scene); // jambas
  return {
    signs,
    plug: plug as T.Mesh | null,
    gold: (on: boolean) => {
      metal.color.set(on ? '#c9a45c' : base.color);
      metal.roughness = on ? 0.26 : base.roughness;
    },
  };
}

// Vestíbulo de entrada (planta 00): base más ancha y profunda que las plantas de encima, marquesina en voladizo,
// escalinata, puertas automáticas de vidrio, recepción de roble junto al ascensor y una zona de espera frente al retrato.
export function buildLobby(k: Kit, scene: T.Object3D, crowd: People) {
  const { THREE, M, anim } = k;
  const { blk, cyl, plane } = tools(k);
  const { x0, x1, z0, z1, H } = LOBBY;
  const w = x1 - x0;
  const d = z1 - z0;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const C = 1.12; // vuelo de la marquesina
  const ceil = H - 0.2; // intradós de la tapa
  const h = ceil - SLAB; // altura libre
  const DH = 1.5; // altura de las puertas de entrada
  const gap = 0.55; // media luz de paso
  const coreL = CORE.x - CORE.w / 2;
  // Termina donde empieza el vuelo de 5 cm de la losa del edificio: sin solape coplanario en el umbral.
  const floor = blk(w - 0.05, SLAB, d, M.ground('granite', w, d), cx - 0.025, 0, cz, scene);
  floor.userData.dynamic = true; // fuera de la fusión: es la superficie con reflejo planar
  // Escalinata: dos peldaños anchos de hormigón hasta la cota del vestíbulo.
  blk(gap * 2 + 0.75, 0.07, 0.52, M.concrete(gap * 2 + 0.75, 0.52), cx, 0, z1 + 0.26, scene);
  blk(gap * 2 + 0.45, 0.035, 0.26, M.concrete(gap * 2 + 0.45, 0.26), cx, 0.07, z1 + 0.13, scene);
  // Cierres opacos: el fondo a la izquierda del núcleo y el costado que sobresale de la fachada de la planta 01.
  blk(coreL - x0, ceil, 0.16, M.ando(coreL - x0, ceil), (x0 + coreL) / 2, 0, z0 - 0.08, scene);
  blk(0.12, ceil, z1 - 2.2, M.ando(z1 - 2.2, ceil), x1 + 0.06, 0, (z1 + 2.2) / 2, scene);
  const lid = new THREE.Group(); // tapa: se levanta al entrar en recepción, como el techo de las plantas
  scene.add(lid);
  blk(w + 0.04, 0.2, d + C, M.concrete(w, d + C), cx, ceil, cz + C / 2, lid);
  blk(w, 0.012, C - 0.02, M.oak(w, C, true), cx, ceil - 0.012, z1 + C / 2, lid, false);
  blk(w + 0.05, 0.035, 0.035, M.graphite, cx, ceil - 0.035, z1 + C - 0.02, lid);
  // Entrada: logotipo corrido en el canto de la marquesina, en titanio sobre el hormigón.
  const sign = buildSign(THREE, WORDMARK, { height: 0.09, depth: 0.02, standoff: 0.012, material: titanium(THREE) });
  sign.position.set(cx, ceil + 0.1, z1 + C + 0.022);
  lid.add(sign);
  // Cubierta vegetal con barandilla.
  blk(w - 0.1, 0.05, d + C - 0.1, M.ground('grass', w, d + C), cx, H, cz + C / 2, lid, false);
  shrubs(k, x0 + 0.2, x1 - 0.2, H + 0.05, z1 + C - 0.35, lid);
  // Jardín mínimo: camino de losas pasaderas (una sola malla instanciada, 3 mm sobre el césped) y gramíneas al fondo.
  const stones = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 0.012, 0.22), M.concrete(0.34, 0.22), 6);
  const sm = new THREE.Matrix4();
  for (let i = 0; i < 6; i++) stones.setMatrixAt(i, sm.makeTranslation(cx - 0.25 + (i % 2) * 0.12, H + 0.059, z0 + 0.45 + i * 0.46));
  stones.receiveShadow = true;
  lid.add(stones);
  grasses(k, Array.from({ length: 9 }, (_, i) => [x0 + 0.25 + i * 0.2, H + 0.05, z0 + 0.25] as [number, number, number]), lid, 0.9);
  blk(w, RAIL, 0.02, M.rail, cx, H, z1 + C - 0.03, lid, false);
  blk(w, 0.03, 0.05, M.graphite, cx, H + RAIL, z1 + C - 0.03, lid);
  blk(0.02, RAIL, d + C, M.rail, x0 + 0.03, H, cz + C / 2, lid, false);
  blk(0.05, 0.03, d + C, M.graphite, x0 + 0.03, H + RAIL, cz + C / 2, lid);

  // Fachada de vidrio: lateral y paños fijos a los lados de las puertas.
  const gm = M.curtain();
  plane(d, h, gm, x0, SLAB + h / 2, cz, scene, 0, -Math.PI / 2);
  for (let i = 0; i <= 4; i++) blk(0.08, h, 0.035, M.alu, x0 - 0.02, SLAB, z0 + (i * d) / 4, scene);
  for (const [a, b] of [[x0, cx - gap], [cx + gap, x1]]) {
    plane(b - a, h, gm, (a + b) / 2, SLAB + h / 2, z1, scene);
    blk(0.035, h, 0.08, M.alu, a === x0 ? a : b, SLAB, z1 + 0.02, scene);
  }
  for (const s of [-1, 1]) blk(0.05, h, 0.09, M.alu, cx + s * gap, SLAB, z1 + 0.025, scene); // jambas del acceso
  blk(w, 0.045, 0.07, M.alu, cx, SLAB, z1 + 0.02, scene);
  blk(w, 0.045, 0.07, M.alu, cx, ceil - 0.045, z1 + 0.02, scene);
  blk(gap * 2 + 0.1, 0.09, 0.12, M.graphite, cx, SLAB + DH, z1 + 0.03, scene); // cajón del mecanismo
  plane(gap * 2, h - DH - 0.09, gm, cx, SLAB + DH + 0.09 + (h - DH - 0.09) / 2, z1, scene);
  const leaf = (dir: number) => {
    const L = new THREE.Group();
    L.position.set(cx + dir * gap * 0.5, SLAB, z1 - 0.03);
    scene.add(L);
    L.userData.dynamic = true; // colisión propia en primera persona (abre y cierra)
    plane(gap - 0.02, DH, M.rail, 0, DH / 2, 0, L);
    for (const yy of [0, DH - 0.04]) blk(gap, 0.04, 0.03, M.graphite, 0, yy, 0, L);
    for (const xx of [-gap / 2 + 0.015, gap / 2 - 0.015]) blk(0.03, DH, 0.03, M.graphite, xx, 0, 0, L);
    return L;
  };
  const doors = [leaf(-1), leaf(1)];
  // Apertura de las puertas: la mayor entre el visitante animado y el visitante real en primera persona.
  const entry = { visitor: 0, player: 0, open: 0, leaves: doors, cx, z: z1, gap, set: (k: number) => {} };
  entry.set = (k: number) => {
    entry.open = k;
    doors.forEach((L, i) => (L.position.x = cx + (i ? 1 : -1) * (gap * 0.5 + k * travel)));
  };
  // Huellas a la altura de la mano, junto al canto donde se encuentran las hojas: grasa mate sobre vidrio limpio.
  {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const c = cv.getContext('2d')!;
    for (const [x, y, r] of [[62, 50, 22], [50, 78, 14], [78, 84, 11], [70, 30, 9]]) {
      const gr = c.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, '#ffffffb0');
      gr.addColorStop(1, '#ffffff00');
      c.fillStyle = gr;
      c.fillRect(0, 0, 128, 128);
    }
    const smear = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(cv), color: '#dfe3e2', transparent: true, opacity: 0.16, roughness: 0.85, depthWrite: false });
    doors.forEach((L, i) => plane(0.14, 0.2, smear, (i ? -1 : 1) * (gap / 2 - 0.12), 0.62, 0.004, L));
  }
  const travel = w / 2 - gap - 0.06; // las hojas se esconden tras los paños fijos sin llegar a las esquinas

  // Interior: mostrador de roble junto al ascensor, mirando a la entrada, con el anfitrión detrás.
  const dx = -4.75;
  const dz = 0.25;
  // Mostrador: la madera se pule en las aristas que se rozan al pasar y se ensucia a la altura del zapato; el tablero, donde
  // se apoyan los antebrazos del visitante y las manos del anfitrión. El resto queda limpio.
  const V = (n: number) => n.toFixed(3);
  blk(0.8, 0.62, 0.34, M.wear(M.oak(0.8, 0.62), 'mostrador', `float canto = smoothstep(0.34, 0.4, abs(vMacro.x - ${V(dx)})) * smoothstep(0.25, 0.45, vMacro.y) * (0.4 + 0.6 * grano);
float pie = (1.0 - smoothstep(0.02, 0.15, vMacro.y - ${V(SLAB + 0.05)} + (grano - 0.5) * 0.12));
roughnessFactor *= 1.0 - 0.4 * canto + 0.3 * pie; diffuseColor.rgb *= 1.0 + 0.3 * canto - 0.5 * pie;`), dx, SLAB, dz, scene);
  blk(0.82, 0.05, 0.36, M.graphite, dx, SLAB, dz, scene); // zócalo
  blk(0.84, 0.03, 0.38, M.wear(M.graphite, 'tablero', `float apoyo = smoothstep(0.06, 0.17, abs(vMacro.z - ${V(dz)})) * (1.0 - smoothstep(0.2, 0.36, abs(vMacro.x - ${V(dx)}))) * smoothstep(0.3, 0.65, grano);
roughnessFactor *= 1.0 - 0.45 * apoyo;`), dx, SLAB + 0.62, dz, scene);
  const desk = buildSign(THREE, MONOGRAM, { height: 0.15, depth: 0.012, standoff: 0.004, material: titanium(THREE) });
  desk.position.set(dx, SLAB + 0.36, dz + 0.172);
  scene.add(desk);
  // Alfombra de bienvenida tras las puertas: lana carbón con el monograma tejido en hueso.
  const mat = document.createElement('canvas');
  mat.width = 512;
  mat.height = 320;
  const mc = mat.getContext('2d', { willReadFrequently: true })!;
  mc.fillStyle = '#1a1a1a';
  mc.fillRect(0, 0, 512, 320);
  mc.strokeStyle = '#2a2a2a';
  mc.lineWidth = 10;
  mc.strokeRect(14, 14, 484, 292);
  drawMark(mc, MONOGRAM, 256 - (MONOGRAM.w * 150) / MONOGRAM.h / 2, 85, 150, '#d9d5cb');
  const mt = new THREE.CanvasTexture(mat);
  mt.colorSpace = THREE.SRGBColorSpace;
  plane(0.78, 0.49, new THREE.MeshStandardMaterial({ map: mt, roughness: 0.95 }), cx, SLAB + 0.003, z1 - 0.4, scene, -Math.PI / 2);
  // Recepcionista tras el mostrador: manos apoyadas en el canto del tablero, mirada al visitante cuando entra.
  const host = crowd.person(scene, 'host');
  host.g.position.set(dx, 0, dz - 0.33);
  crowd.stand(host, SLAB);
  crowd.reach(host, 0, dx - 0.085, SLAB + 0.672, dz - 0.145, 'rest');
  crowd.reach(host, 1, dx + 0.075, SLAB + 0.672, dz - 0.15, 'rest');
  crowd.lookAt(host, dx + 0.1, SLAB + 0.86, dz + 1.4);
  // Zona de espera frente al retrato: dos butacas de espaldas al vidrio (sin tocarlo) y una mesa baja entre ellas.
  const sx = x0 + 0.5;
  for (const zz of [cz - 0.3, cz + 0.45]) {
    blk(0.42, 0.22, 0.42, M.graphite, sx, SLAB, zz, scene);
    blk(0.4, 0.06, 0.4, M.oak(0.4, 0.4), sx, SLAB + 0.22, zz, scene);
    blk(0.08, 0.32, 0.42, M.graphite, sx - 0.2, SLAB + 0.22, zz, scene);
  }
  cyl(0.12, 0.2, M.graphite, sx + 0.02, SLAB, cz + 0.075, scene);
  cyl(0.14, 0.018, M.oak(0.28, 0.28), sx + 0.02, SLAB + 0.2, cz + 0.075, scene);
  cyl(0.14, 0.32, M.graphite, x0 + 0.32, SLAB, z1 - 0.38, scene);
  tree(k, x0 + 0.32, z1 - 0.38, 0.55, scene, SLAB + 0.25);
  plane(w - 0.1, d - 0.1, M.ceiling, cx, ceil - 0.005, cz, lid, Math.PI / 2);
  blk(w - 0.5, 0.012, 0.05, M.warm, cx, ceil - 0.02, cz, lid, false);
  // Vestíbulo, 4000 K: foco hacia abajo como en las plantas; una luz puntual junto al techo lo quemaba.
  const lamp = new THREE.SpotLight(kelvin(THREE, 4000), 1.2, 5, 1.4, 0.5, 1);
  lamp.position.set(cx, ceil - 0.06, cz + 0.4);
  lamp.target.position.set(cx, 0, cz + 0.4);
  scene.add(lamp, lamp.target);

  // Un visitante sube la escalinata, entra hasta el mostrador y vuelve a salir; las puertas se abren a su paso.
  const v = crowd.person(scene, 'visitor');
  v.st.arms = false;
  v.st.seated = true; // la animación de paseo controla las piernas
  const vx = -4.4;
  const zIn = dz + 0.5;
  const zOut = 5.4;
  anim.push((t) => {
    const p = (t % 20) / 20;
    const walking = p < 0.42 || p > 0.58;
    const zz = p < 0.42 ? zOut + (zIn - zOut) * (p / 0.42) : p < 0.58 ? zIn : zIn + (zOut - zIn) * ((p - 0.58) / 0.42);
    v.g.position.set(vx, zz < z1 ? SLAB : zz < z1 + 0.26 ? 0.105 : zz < z1 + 0.52 ? 0.07 : 0.02, zz);
    v.g.rotation.y = p < 0.58 ? Math.PI : 0;
    const s = walking ? Math.sin(t * 7) * 0.5 : 0;
    v.legs[0].rotation.x = s;
    v.legs[1].rotation.x = -s;
    v.arms[0].rotation.set(-s * 0.8, 0, -0.1);
    v.arms[1].rotation.set(s * 0.8, 0, 0.1);
    v.elbows.forEach((e) => (e.rotation.x = walking ? -0.3 : -0.15));
    // el recepcionista levanta la vista cuando el visitante cruza el vestíbulo
    if (zz < z1 + 0.4) crowd.lookAt(host, v.g.position.x, v.g.position.y + 0.9 * v.s, zz);
    else crowd.lookAt(host, dx + 0.1, SLAB + 0.86, dz + 1.4);
    v.knees[0].rotation.x = walking ? Math.max(0, Math.sin(t * 7 + 1.2)) * 0.6 : 0;
    v.knees[1].rotation.x = walking ? Math.max(0, -Math.sin(t * 7 + 1.2)) * 0.6 : 0;
    entry.visitor = Math.min(1, Math.max(0, 1 - (Math.abs(zz - z1) - 0.35) / 0.9));
    entry.set(Math.max(entry.visitor, entry.player));
  });
  // Ordenador de recepción en el extremo del mostrador: contacto y CV (se consulta en primera persona).
  const pcScr = document.createElement('canvas');
  pcScr.width = 256;
  pcScr.height = 160;
  const pc = pcScr.getContext('2d', { willReadFrequently: true })!;
  pc.fillStyle = '#101214';
  pc.fillRect(0, 0, 256, 160);
  drawMark(pc, MONOGRAM, 22, 22, 30, '#e9e4da');
  pc.fillStyle = '#e9e4da';
  pc.font = '600 17px sans-serif';
  pc.fillText('Contacto', 22, 86);
  pc.fillText('Curriculum (PDF)', 22, 112);
  pc.fillStyle = '#e76f51';
  pc.fillRect(22, 128, 60, 3);
  const pt = new THREE.CanvasTexture(pcScr);
  pt.colorSpace = THREE.SRGBColorSpace;
  const pcg = new THREE.Group();
  pcg.position.set(dx + 0.3, SLAB + 0.65, dz + 0.02);
  pcg.rotation.y = 0.9;
  scene.add(pcg);
  blk(0.05, 0.12, 0.03, M.graphite, 0, 0, -0.02, pcg);
  blk(0.24, 0.155, 0.012, M.graphite, 0, 0.1, 0, pcg);
  plane(0.225, 0.14, M.screen(pt), 0, 0.1775, 0.0065, pcg);
  return { lid, lamp, entry, pc: pcg, floor, glass: gm };
}
