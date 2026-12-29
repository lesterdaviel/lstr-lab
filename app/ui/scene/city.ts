import type * as T from 'three';
import { tools, tree, bush, grasses, type Kit } from './architecture';
import type { People } from './people';
import { QUALITY, type Quality } from './render';
import { carBody } from './carbody';
import { kelvin } from './materials';

type Three = typeof import('three');
type AtmP = { lamps: number; win: number; horizon: T.Color; mtn: T.Color; fogD: number; dir: T.Vector3 };
type Atm = { on: (h: (p: AtmP) => void) => void };

// Distrito urbano alrededor de LSTR LAB. Escala: 1 u = 1,75 m.
// Tres anillos: entorno inmediato (calle, plaza, vecinos, detallado y transitable), barrio (40–180 m: manzanas
// cerradas madrileñas con patio, bajos comerciales, oficinas) y skyline (torres, grúas, sierra al norte, -z).
// Lo repetido va en lotes por material y sector (frustum culling por sector) o instanciado; nada lejano proyecta sombra.

// Avenida delante de la sede (sentido x): acera, aparcamiento, dos carriles, carril bici bidireccional, acera.
export const AVE = { z0: 8.53, z1: 14.9, park: 9.14, lanes: [10.7, 12.6], bike: [13.62, 14.84], walk: [7.0, 8.47, 14.95, 17.5] };
const XC = (i: number) => -36 + i * 64; // ejes de las calles transversales
const ZC = (j: number) => (j < 0 ? -40 + (j + 1) * 60 : 78 + j * 60); // ejes de las calles paralelas (sin contar la avenida)
const SW = 5; // calzada de las calles secundarias
const TARGET = { x: -1, z: 0 };
// La cámara orbital no baja de ~5 u ni se aleja más de 40 u: dentro de ese radio, por delante, solo cosas bajas.
const clearOfCamera = (x0: number, z0: number, x1: number, z1: number) => {
  const cx = Math.max(x0, Math.min(TARGET.x, x1));
  const cz = Math.max(z0, Math.min(TARGET.z, z1));
  return Math.hypot(cx - TARGET.x, cz - TARGET.z) > 47 || z1 < -3;
};

let seed = 29;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = <V>(a: readonly V[]) => a[Math.floor(rnd() * a.length)];

// ---------- Lotes de geometría con UV en coordenadas de mundo ----------
type Bt = { p: number[]; n: number[]; u: number[]; i: number[] };
const bt = (): Bt => ({ p: [], n: [], u: [], i: [] });
const quad = (b: Bt, v: number[][], nrm: number[], uv: number[][]) => {
  const o = b.p.length / 3;
  for (let k = 0; k < 4; k++) {
    b.p.push(v[k][0], v[k][1], v[k][2]);
    b.n.push(nrm[0], nrm[1], nrm[2]);
    b.u.push(uv[k][0], uv[k][1]);
  }
  b.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
};
// Cuatro caras laterales; u avanza en metros de fachada / su (una tesela = 8 vanos), v en altura / sv desde vBase.
const walls = (b: Bt, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, su: number, sv: number, uo = 0, vo = 0, vBase = y0) => {
  const V = (y: number) => (y - vBase) / sv + vo;
  const w = (x1 - x0) / su;
  const d = (z1 - z0) / su;
  quad(b, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], [[uo, V(y0)], [uo + w, V(y0)], [uo + w, V(y1)], [uo, V(y1)]]);
  quad(b, [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1], [[uo + 0.375, V(y0)], [uo + 0.375 + w, V(y0)], [uo + 0.375 + w, V(y1)], [uo + 0.375, V(y1)]]);
  quad(b, [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], [[uo + 0.625, V(y0)], [uo + 0.625 + d, V(y0)], [uo + 0.625 + d, V(y1)], [uo + 0.625, V(y1)]]);
  quad(b, [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], [[uo + 0.125, V(y0)], [uo + 0.125 + d, V(y0)], [uo + 0.125 + d, V(y1)], [uo + 0.125, V(y1)]]);
};
const top = (b: Bt, x0: number, z0: number, x1: number, z1: number, y: number, s = 1) =>
  quad(b, [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], [0, 1, 0], [[x0 / s, z1 / s], [x1 / s, z1 / s], [x1 / s, z0 / s], [x0 / s, z0 / s]]);
const solid = (b: Bt, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, s = 1) => {
  walls(b, x0, y0, z0, x1, y1, z1, s, s, 0, 0, 0);
  top(b, x0, z0, x1, z1, y1, s);
};

// ---------- Fachadas pintadas en canvas: color, ventanas encendidas y rugosidad/metal ----------
type Fac = 'glass' | 'office' | 'brick' | 'stucco' | 'concrete' | 'stone' | 'shop';
const FAC: Record<Fac, { bay: number; fh: number; lit: string; p: number }> = {
  glass: { bay: 0.8, fh: 2.0, lit: '#e4ecff', p: 0.34 },
  office: { bay: 1.0, fh: 2.0, lit: '#eef1ff', p: 0.3 },
  brick: { bay: 1.6, fh: 1.7, lit: '#ffc88c', p: 0.4 },
  stucco: { bay: 1.5, fh: 1.7, lit: '#ffcf96', p: 0.4 },
  concrete: { bay: 1.4, fh: 1.9, lit: '#ffe2bd', p: 0.32 },
  stone: { bay: 1.2, fh: 2.0, lit: '#fff0d8', p: 0.3 },
  shop: { bay: 1.6, fh: 1.9, lit: '#ffd7a0', p: 0.75 },
};
const SHOPS = ['CAFÉ', 'FARMACIA', 'PANADERÍA', 'LIBRERÍA', 'FLORES', 'ÓPTICA', 'BAR', 'MERCADO', 'FRUTERÍA', 'ESTUDIO', 'TALLER', 'BODEGA'];
const facade = (THREE: Three, f: Fac, R: number) => {
  const rows = f === 'shop' ? 1 : 8;
  const W = R;
  const H = f === 'shop' ? R / 4 : R;
  const mk = () => {
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    return [cv, cv.getContext('2d', { willReadFrequently: true })!] as const;
  };
  const [cc, c] = mk();
  const [ec, e] = mk();
  const [rc, r] = mk();
  e.fillStyle = '#000';
  e.fillRect(0, 0, W, H);
  const cw = W / 8;
  const ch = H / rows;
  const RM = (x: number, y: number, w: number, h: number, rough: number, metal: number) => {
    r.fillStyle = `rgb(0,${Math.round(rough * 255)},${Math.round(metal * 255)})`;
    r.fillRect(x, y, w, h);
  };
  const speck = (cols: string[], n: number, s: number, a: number) => {
    for (let i = 0; i < n; i++) {
      c.globalAlpha = a * (0.5 + rnd());
      c.fillStyle = cols[i % cols.length];
      c.fillRect(rnd() * W, rnd() * H, s, s);
    }
    c.globalAlpha = 1;
  };
  const glow = (x: number, y: number, w: number, h: number, col: string, k = 1) => {
    // Cada ventana con su nivel y su temperatura, y solo un leve descenso hacia el suelo. El azar sale de la posición y no
    // de rnd(): gastar números de esa serie cambiaría la distribución de la ciudad.
    const hs = (a: number) => Math.abs(Math.sin(x * 12.9898 + y * 78.233 + a) * 43758.5453) % 1;
    if (f !== 'shop') col = (f === 'glass' || f === 'office' ? ['#ffd9ae', '#ffe6cb', '#fff0de', '#e6ecfa'] : ['#ffbf80', '#ffcd96', '#ffdcb2', '#ffe8cc'])[Math.floor(hs(1.7) * 4)];
    const g = e.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, col);
    g.addColorStop(1, `#${new THREE.Color(col).multiplyScalar(0.6).getHexString()}`);
    e.globalAlpha = k * (f === 'shop' ? 0.85 : 0.4 + 0.6 * hs(9.1));
    e.fillStyle = g;
    e.fillRect(x, y, w, h);
    if (f === 'shop') {
      // Interior de la tienda: cada local con su nivel de luz, fondo en penumbra, baldas con género y mostrador a contraluz.
      const dark = (a: number, px: number, py: number, pw: number, ph: number) => {
        e.globalAlpha = a;
        e.fillStyle = '#0d0a08';
        e.fillRect(x + px * w, y + py * h, pw * w, ph * h);
      };
      dark(hs(3.3) < 0.25 ? 0.8 : 0.1 + 0.4 * hs(5.2), 0, 0, 1, 1);
      dark(0.3, 0, 0.12, 1, 0.88);
      for (let s = 0; s < 3; s++) {
        dark(0.6, 0.06, 0.34 + s * 0.17, 0.88, 0.015);
        for (let i = 0; i < 11; i++) {
          const t = 0.12 * hs(i * 3.1 + s);
          if (hs(s * 13 + i) > 0.3) dark(0.25 + 0.4 * hs(i + s * 7.7), 0.08 + i * 0.078, 0.34 + s * 0.17 - t, 0.06, t);
        }
      }
      dark(0.75, 0.1 + 0.3 * hs(2.2), 0.76, 0.45, 0.24);
    }
    e.globalAlpha = 1;
  };
  const pane = (x: number, y: number, w: number, h: number, a: string, b: string) => {
    const g = c.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    c.fillStyle = g;
    c.fillRect(x, y, w, h);
  };
  const lit = FAC[f].lit;
  const base: Record<Fac, string> = { glass: '#2f3f4f', office: '#d6d0c4', brick: '#9a5b40', stucco: '#ece5d6', concrete: '#9d9a93', stone: '#cbbfa8', shop: '#3a3632' };
  c.fillStyle = base[f];
  c.fillRect(0, 0, W, H);
  RM(0, 0, W, H, f === 'glass' ? 0.35 : 0.88, f === 'glass' ? 0.7 : 0);
  if (f === 'brick') {
    speck(['#7f4630', '#b06d4f', '#8c5038', '#a8664a'], (W * H) / 6, 2, 0.5);
    c.globalAlpha = 0.16;
    c.fillStyle = '#d8ccb8';
    for (let y = 0; y < H; y += 3) c.fillRect(0, y, W, 1);
    c.globalAlpha = 1;
  }
  if (f === 'stucco' || f === 'stone' || f === 'office') speck(['#cfc6b4', '#f6f1e6', '#bdb3a0'], (W * H) / 14, 2, 0.25);
  if (f === 'concrete') {
    speck(['#86837c', '#b5b1a9'], (W * H) / 10, 2, 0.3);
    c.globalAlpha = 0.1;
    c.fillStyle = '#5f5c56';
    for (let x = 0; x < W; x += 6) c.fillRect(x, 0, 1, H);
    c.globalAlpha = 1;
  }
  if (f === 'stone') {
    c.strokeStyle = 'rgba(120,108,90,.5)';
    c.lineWidth = 1;
    for (let y = 0; y <= H; y += ch / 3) c.strokeRect(-1, y, W + 2, 0.01);
  }
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < 8; i++) {
      const x = i * cw;
      const y = j * ch;
      const on = rnd() < FAC[f].p;
      if (f === 'glass') {
        // Paños con su propio tono y estores a distintas alturas: un muro cortina habitado, no una cuadrícula repetida.
        const v = rnd();
        pane(x + 1, y + 1, cw - 2, ch * 0.8, v < 0.3 ? '#8a9cac' : v > 0.8 ? '#6a7f92' : '#7a8ea0', v > 0.8 ? '#263848' : '#2f4356');
        const st = !on && rnd() < 0.4 ? rnd() * 0.7 : 0;
        if (st) {
          c.fillStyle = 'rgba(206,201,189,.5)';
          c.fillRect(x + 2, y + 2, cw - 4, ch * 0.78 * st);
        }
        c.fillStyle = '#3d4853';
        c.fillRect(x, y + ch * 0.8, cw, ch * 0.2);
        RM(x + 1, y + 1, cw - 2, ch * 0.8, 0.06 + v * 0.06, 0.75);
        c.fillStyle = '#b7bec5';
        c.fillRect(x, y, 2, ch);
        c.fillRect(x + cw / 2, y, 1, ch * 0.8);
        c.fillRect(x, y + ch * 0.8, cw, 2);
        if (on) glow(x + 2, y + 2, cw - 4, ch * 0.78, lit, 0.8 + rnd() * 0.2);
      } else if (f === 'office') {
        pane(x, y + ch * 0.12, cw, ch * 0.56, '#4a5866', '#1f2a33');
        RM(x, y + ch * 0.12, cw, ch * 0.56, 0.08, 0.55);
        c.fillStyle = '#8d949b';
        c.fillRect(x, y + ch * 0.12, 2, ch * 0.56);
        c.fillRect(x + cw / 2, y + ch * 0.12, 1, ch * 0.56);
        if (on) glow(x + 1, y + ch * 0.13, cw - 2, ch * 0.54, lit, 0.85);
      } else if (f === 'shop') {
        const col = pick(['#1d3b2f', '#7a1f1f', '#23395b', '#d9c7a3', '#3d3d3d', '#b0582f', '#2d5a5a']);
        c.fillStyle = col;
        c.fillRect(x + 2, y, cw - 4, ch * 0.2);
        const closed = rnd() < 0.18;
        if (closed) {
          c.fillStyle = '#8a8c8e';
          c.fillRect(x + 3, y + ch * 0.22, cw - 6, ch * 0.74);
          c.fillStyle = 'rgba(60,62,64,.6)';
          for (let k = y + ch * 0.22; k < y + ch * 0.96; k += 3) c.fillRect(x + 3, k, cw - 6, 1);
        } else {
          pane(x + 4, y + ch * 0.24, cw - 8, ch * 0.72, '#4b5560', '#1c2228');
          RM(x + 4, y + ch * 0.24, cw - 8, ch * 0.72, 0.08, 0.45);
          c.fillStyle = '#2a2724';
          c.fillRect(x + cw * 0.62, y + ch * 0.24, 2, ch * 0.72);
          glow(x + 5, y + ch * 0.25, cw - 10, ch * 0.7, lit, 0.9);
        }
        if (rnd() < 0.7) {
          const name = pick(SHOPS);
          c.font = `600 ${Math.round(ch * 0.13)}px system-ui, sans-serif`;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillStyle = col === '#d9c7a3' ? '#2a2622' : '#f4efe6';
          c.fillText(name, x + cw / 2, y + ch * 0.1, cw - 8);
          e.font = c.font;
          e.textAlign = 'center';
          e.textBaseline = 'middle';
          e.fillStyle = name === 'FARMACIA' ? '#43d66b' : '#ffe0b0';
          e.fillText(name, x + cw / 2, y + ch * 0.1, cw - 8);
        }
      } else {
        // Huecos de fachada con su profundidad: jamba y dintel en sombra, carpintería clara, vidrio oscuro.
        const door = f !== 'stone' && rnd() < 0.35;
        const ww = f === 'stone' ? 0.3 : f === 'concrete' ? 0.62 : 0.42;
        const wx = x + cw * (0.5 - ww / 2);
        const wy = y + ch * (door ? 0.12 : 0.2);
        const wh = ch * (door ? 0.76 : f === 'stone' ? 0.7 : 0.58);
        const W2 = cw * ww;
        if (f === 'concrete') {
          c.fillStyle = '#3b3a37';
          c.fillRect(wx - 3, wy - 3, W2 + 6, wh + 6);
          pane(wx + 4, wy + 6, W2 - 4, wh - 6, '#4a525a', '#1e2429');
          c.fillStyle = '#b4b0a8';
          c.fillRect(x, y, cw * 0.08, ch);
          c.fillStyle = '#7b7871';
          c.fillRect(x + cw * 0.08, y, 2, ch);
        } else {
          pane(wx, wy, W2, wh, '#3c444b', '#1b2025');
          c.fillStyle = 'rgba(0,0,0,.35)';
          c.fillRect(wx, wy, W2, wh * 0.12);
          c.fillRect(wx, wy, W2 * 0.1, wh);
          c.strokeStyle = f === 'stone' ? '#6b5640' : '#ebe6db';
          c.lineWidth = 2;
          c.strokeRect(wx + 1, wy + 1, W2 - 2, wh - 2);
          c.beginPath();
          c.moveTo(wx + W2 / 2, wy);
          c.lineTo(wx + W2 / 2, wy + wh);
          c.stroke();
          c.fillStyle = f === 'brick' ? '#d9d2c4' : '#f4efe4';
          c.fillRect(wx - 3, wy + wh, W2 + 6, 3);
        }
        RM(wx, wy, W2, wh, 0.1, 0.4);
        // Persianas de lamas a medio bajar y contraventanas verdes (Madrid).
        const blind = (f === 'brick' || f === 'stucco') && rnd() < 0.55 ? 0.15 + rnd() * 0.85 : 0;
        if (blind) {
          c.fillStyle = pick(['#d8cdb4', '#cfc7b8', '#7d8c6a', '#b9ad92']);
          c.fillRect(wx + 2, wy + 2, W2 - 4, (wh - 4) * blind);
          c.fillStyle = 'rgba(0,0,0,.15)';
          for (let k = wy + 2; k < wy + (wh - 4) * blind; k += 3) c.fillRect(wx + 2, k, W2 - 4, 1);
          RM(wx, wy, W2, wh * blind, 0.8, 0);
        }
        if (f === 'stucco') {
          c.fillStyle = '#4f6b4a';
          c.fillRect(wx - W2 * 0.32, wy, W2 * 0.28, wh);
          c.fillRect(wx + W2 * 1.04, wy, W2 * 0.28, wh);
        }
        if (door && (f === 'brick' || f === 'stucco')) {
          c.fillStyle = '#bcb4a6';
          c.fillRect(wx - 6, wy + wh, W2 + 12, 3);
          c.fillStyle = '#26282a';
          for (let k = wx - 5; k < wx + W2 + 6; k += 4) c.fillRect(k, wy + wh * 0.68, 1.2, wh * 0.32);
          c.fillRect(wx - 6, wy + wh * 0.68, W2 + 12, 2);
        }
        if (on && blind < 0.95) glow(wx + 2, wy + 2 + (wh - 4) * blind, W2 - 4, (wh - 4) * (1 - blind), lit, 0.9);
      }
    }
  const T3 = (cv: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(cv);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  };
  const rm = T3(rc, false);
  return new THREE.MeshStandardMaterial({ map: T3(cc, true), emissiveMap: T3(ec, true), emissive: '#ffffff', emissiveIntensity: 0, roughnessMap: rm, metalnessMap: rm, roughness: 1, metalness: 1 });
};

// ---------- Vehículos ----------
export type Kind = 'sedan' | 'suv' | 'van' | 'taxi' | 'moto';
const COLORS = ['#3a3f45', '#d8d4cb', '#2c3e57', '#8a8d91', '#1d1e21', '#7b2a25', '#e9e7e2', '#40513f', '#b7b2a6', '#24324a'];
type Vehicle = { g: T.Group; wheels: T.Mesh[]; len: number; kind: Kind };
const vehicleKit = (k: Kit, merge: (g: T.BufferGeometry[]) => T.BufferGeometry | null) => {
  const { THREE, M } = k;
  const { blk } = tools(k);
  const rubber = new THREE.MeshStandardMaterial({ color: '#18191b', roughness: 0.85 });
  const head = new THREE.MeshStandardMaterial({ color: '#fff4e0', emissive: '#fff1da', emissiveIntensity: 0.3, roughness: 0.3 });
  const tail = new THREE.MeshStandardMaterial({ color: '#7a1620', emissive: '#ff2030', emissiveIntensity: 0.2, roughness: 0.4 });
  const taxiLight = new THREE.MeshStandardMaterial({ color: '#d9ffe0', emissive: '#2bd65a', emissiveIntensity: 1.2 });
  const red = new THREE.MeshStandardMaterial({ color: '#c3202a', roughness: 0.4 });
  // Piezas oscuras y metálicas de cada vehículo, fundidas en una malla con color por vértice (una sola llamada).
  const trimM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.25 });
  const tinted = (g: T.BufferGeometry, col: string) => {
    const c = new THREE.Color(col);
    const n = g.attributes.position.count;
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3));
    g.deleteAttribute('uv');
    return g;
  };
  const bx = (w: number, h: number, d: number, x: number, y: number, z: number, col: string) => tinted(new THREE.BoxGeometry(w, h, d).translate(x, y, z), col);
  const wheelG = (() => {
    const parts = [tinted(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 22).rotateX(Math.PI / 2), '#1b1c1e')];
    for (const s of [-1, 1]) {
      parts.push(tinted(new THREE.CylinderGeometry(0.115, 0.115, 0.004, 22).rotateX(Math.PI / 2).translate(0, 0, s * 0.061), '#3a3c40'));
      parts.push(tinted(new THREE.TorusGeometry(0.113, 0.009, 6, 22).translate(0, 0, s * 0.061), '#b9bcc0'));
      for (let i = 0; i < 5; i++) parts.push(tinted(new THREE.BoxGeometry(0.024, 0.11, 0.008).translate(0, 0.055, s * 0.065).rotateZ((i / 5) * Math.PI * 2), '#c3c6ca'));
    }
    return merge(parts)!;
  })();
  const BODY = { sedan: carBody(THREE, 'sedan'), suv: carBody(THREE, 'suv'), van: carBody(THREE, 'van') };
  const trims = new Map<string, T.BufferGeometry>();
  const trimOf = (kind: 'sedan' | 'suv' | 'van', r: number) => {
    let g = trims.get(kind);
    if (g) return g;
    const { L, W } = BODY[kind];
    const y = kind === 'sedan' ? 0.13 : 0.165;
    const parts = [
      bx(L * 1.86, 0.05, W * 1.8, 0, y, 0, '#17181a'), // bajos
      bx(0.03, 0.1, W * 1.25, L - 0.012, y + 0.11, 0, '#141517'), // calandra
      bx(0.03, 0.06, W * 1.5, -L + 0.012, y + 0.07, 0, '#1b1c1f'), // difusor
      bx(0.012, 0.055, 0.26, L + 0.008, y + 0.05, 0, '#e8e8e4'), // matrículas
      bx(0.012, 0.055, 0.26, -L - 0.006, y + 0.16, 0, '#e8e8e4'),
    ];
    for (const s of [-1, 1]) {
      for (const wx of [-L * 0.62, L * 0.64]) parts.push(tinted(new THREE.CylinderGeometry(0.205 * r, 0.205 * r, 0.02, 24).rotateX(Math.PI / 2).translate(wx, 0.175 * r, s * (W - 0.012)), '#0e0f10'));
      const mx = kind === 'van' ? 0.86 : 0.42;
      parts.push(bx(0.07, 0.07, 0.1, mx, BODY[kind].belt(mx) + 0.07, s * (W + 0.03), '#1d1e21')); // retrovisores
      parts.push(bx(L * 1.1, 0.012, 0.012, -0.05, y + 0.09, s * (W + 0.002), '#1d1e21')); // taloneras
      for (const hx of kind === 'van' ? [0.55] : [-0.42, 0.08]) parts.push(bx(0.1, 0.014, 0.014, hx, BODY[kind].belt(hx) - 0.06, s * (W + 0.002), '#8f9296')); // tiradores
    }
    trims.set(kind, (g = merge(parts)!));
    return g;
  };
  // Los dos faros (o los dos pilotos) son una sola malla compartida por modelo.
  const lamps = new Map<string, T.BufferGeometry>();
  const lightsOf = (kind: 'sedan' | 'suv' | 'van', front: boolean) => {
    const key = kind + front;
    let g = lamps.get(key);
    if (!g) {
      const { L, W, belt } = BODY[kind];
      const one = (s: number) => (front ? new THREE.BoxGeometry(0.09, 0.05, 0.15).translate(L - 0.052, belt(L * 0.9) - 0.035, s * (W - 0.15)) : new THREE.BoxGeometry(0.05, 0.06, 0.16).translate(-L + 0.022, belt(-L) - 0.06, s * (W - 0.15)));
      lamps.set(key, (g = merge([one(-1), one(1)])!));
    }
    return g;
  };
  const paints = new Map<string, T.Material>();
  const paint = (c: string) => paints.get(c) ?? paints.set(c, new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.32, metalness: 0.55, clearcoat: 1, clearcoatRoughness: 0.12 })).get(c)!;
  const make = (kind: Kind, color: string, p: T.Object3D): Vehicle => {
    const g = new THREE.Group();
    p.add(g);
    const wheels: T.Mesh[] = [];
    const wheel = (x: number, z: number, r = 1) => {
      const w = new THREE.Mesh(wheelG, trimM);
      w.castShadow = true;
      w.position.set(x, 0.17 * r, z);
      w.scale.set(r, r, kind === 'moto' ? 0.6 : 1);
      g.add(w);
      wheels.push(w);
    };
    if (kind === 'moto') {
      wheel(-0.55, 0, 1);
      wheel(0.55, 0, 1);
      blk(0.9, 0.16, 0.18, paint(color), 0, 0.28, 0, g);
      blk(0.4, 0.06, 0.2, rubber, -0.18, 0.46, 0, g);
      blk(0.05, 0.4, 0.05, M.graphite, 0.48, 0.3, 0, g).rotation.z = -0.35;
      blk(0.04, 0.04, 0.5, M.graphite, 0.42, 0.68, 0, g);
      blk(0.03, 0.06, 0.12, head, 0.6, 0.56, 0, g, false);
      // Piloto con casco: silueta sencilla, va de paso por la calzada.
      const suit = new THREE.MeshStandardMaterial({ color: pick(['#2b2f36', '#4a3a2c', '#1f2a3a']), roughness: 0.8 });
      blk(0.22, 0.42, 0.3, suit, -0.12, 0.5, 0, g).rotation.z = 0.35;
      blk(0.32, 0.12, 0.12, suit, -0.05, 0.42, 0.12, g);
      blk(0.32, 0.12, 0.12, suit, -0.05, 0.42, -0.12, g);
      const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), paint(pick(['#e9e7e2', '#1d1e21', '#c3202a'])));
      helmet.position.set(0.08, 1.05, 0);
      g.add(helmet);
      return { g, wheels, len: 1.3, kind };
    }
    const shape = kind === 'taxi' ? 'sedan' : kind;
    const { L, W, paint: body, glass: cab } = BODY[shape];
    const r = shape === 'sedan' ? 1 : 1.12;
    for (const [geo, m] of [[body, paint(kind === 'taxi' ? '#f4f3ef' : color)], [cab, M.darkGlass], [trimOf(shape, r), trimM]] as const) {
      const o = new THREE.Mesh(geo, m);
      o.castShadow = o.receiveShadow = true;
      g.add(o);
    }
    for (const [wx, s] of [[-L * 0.62, 1], [L * 0.64, 1], [-L * 0.62, -1], [L * 0.64, -1]]) wheel(wx, s * (W - 0.045), r);
    const yl = BODY[shape].belt(L * 0.9) - 0.06;
    g.add(new THREE.Mesh(lightsOf(shape, true), head), new THREE.Mesh(lightsOf(shape, false), tail));
    if (kind === 'taxi') {
      // Taxi de Madrid: blanco con la franja roja diagonal en las puertas delanteras y el piloto verde de libre.
      for (const s of [-1, 1]) {
        const band = blk(0.42, 0.05, 0.005, red, 0.15, 0.3, s * (W + 0.003), g, false);
        band.rotation.z = 0.45;
      }
      blk(0.3, 0.07, 0.12, new THREE.MeshStandardMaterial({ color: '#f4f3ef', roughness: 0.5 }), -0.28, 0.83, 0, g);
      blk(0.06, 0.05, 0.06, taxiLight, -0.12, 0.835, 0.0, g, false);
    }
    return { g, wheels, len: L * 2 + 0.1, kind };
  };
  return { make, head, tail };
};

// ---------- Calle (síncrona: entra en las colisiones de la exploración y en la fusión estática) ----------
export type Signals = { x: number; ph: number }[];
const CYCLE = 26;
// Estado del semáforo de coches: 0 verde, 1 ámbar, 2 rojo (verde para peatones).
export const signalState = (t: number, ph: number) => {
  const c = (((t + ph) % CYCLE) + CYCLE) % CYCLE;
  return c < 14 ? 0 : c < 17 ? 1 : 2;
};
export const SIGNALS: Signals = [
  { x: -1.6, ph: 0 },
  { x: XC(0), ph: 7 },
  { x: XC(1), ph: 4 },
];
export const LAMPS: [number, number][] = [];

export function buildStreets(k: Kit, scene: T.Object3D) {
  const { THREE, M, anim } = k;
  const { blk } = tools(k);
  const S = (color: string, roughness: number, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const white = S('#e9e6df', 0.7);
  const granite = M.ground('stone', 1, 1);
  const L = 840;
  // Suelo urbano general (calzadas secundarias): las manzanas ponen encima sus aceras.
  // Es la capa más baja: cede siempre en profundidad ante lo que se apoya encima (césped a 1 cm, aceras...).
  const base = M.ground('asphalt', L * 2.4, L * 2.4);
  Object.assign(base, { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4 });
  blk(L * 2.4, 0.2, L * 2.4, base, 0, -0.21, 0, scene, false);
  // Avenida: aceras de baldosa, bordillos de granito, calzada, carril bici en verde con su bordillo.
  const [w0, w1, w2, w3] = AVE.walk;
  blk(L, 0.05, w1 - w0, M.ground('tile', L, w1 - w0), 0, 0, (w0 + w1) / 2, scene, false);
  blk(L, 0.05, w3 - w2, M.ground('tile', L, w3 - w2), 0, 0, (w2 + w3) / 2, scene, false);
  for (const z of [w1 + 0.03, w2 - 0.03]) blk(L, 0.065, 0.12, granite, 0, 0, z, scene);
  blk(L, 0.02, AVE.z1 - AVE.z0, M.ground('asphalt', L, AVE.z1 - AVE.z0), 0, 0, (AVE.z0 + AVE.z1) / 2, scene, false);
  const bikeM = M.ground('asphalt', L, 1.2).clone();
  bikeM.color.set('#5f8a6a');
  blk(L, 0.005, AVE.bike[1] - AVE.bike[0], bikeM, 0, 0.02, (AVE.bike[0] + AVE.bike[1]) / 2, scene, false);
  blk(L, 0.05, 0.08, granite, 0, 0.02, AVE.bike[0] - 0.05, scene, false);
  // Marcas viales (instanciadas): eje discontinuo, línea del carril bici, plazas de aparcamiento, pasos de cebra.
  const marks: [number, number, number, number][] = []; // x, z, largo x, ancho z
  for (let x = -L / 2; x <= L / 2; x += 2.4) marks.push([x, 11.65, 1, 0.07]);
  for (let x = -L / 2; x <= L / 2; x += 1.2) marks.push([x, AVE.bike[0] + 0.07, 0.6, 0.04]);
  marks.push([0, 9.76, L, 0.05]);
  for (let x = -60; x <= 60; x += 2.6) marks.push([x, 9.14, 0.05, 1.18]);
  const zebra = (cx: number, z0: number, z1: number) => {
    for (let z = z0 + 0.2; z < z1 - 0.1; z += 0.46) marks.push([cx, z, 1.7, 0.24]);
  };
  zebra(SIGNALS[0].x, AVE.z0, AVE.z1);
  for (const x of [XC(0), XC(1)]) zebra(x, AVE.z0, AVE.z1);
  const mk = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.004, 1), white, marks.length);
  const m4 = new THREE.Matrix4();
  marks.forEach(([x, z, lx, lz], i) => mk.setMatrixAt(i, m4.compose(new THREE.Vector3(x, 0.022, z), new THREE.Quaternion(), new THREE.Vector3(lx, 1, lz))));
  mk.receiveShadow = true;
  scene.add(mk);
  // Imbornales y tapas de registro.
  const grate = S('#2b2c2e', 0.55, 0.7);
  for (let x = -40; x <= 40; x += 6.5) blk(0.42, 0.01, 0.16, grate, x, 0.02, AVE.z0 + 0.08, scene, false);
  for (const x of [-6.5, 4.2, 15]) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.012, 24), grate);
    m.position.set(x, 0.026, 11);
    scene.add(m);
  }

  // Farolas a ambos lados: fuste de grafito, brazo y luminaria LED lineal (los charcos de luz los pone el distrito).
  const led = new THREE.MeshStandardMaterial({ color: '#fff1dc', emissive: '#ffcf96', emissiveIntensity: 0.9 });
  const lamp = (x: number, z: number, s: number) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.04, 2.5, 12), M.graphite);
    pole.position.set(x, 1.3, z);
    pole.castShadow = true;
    scene.add(pole);
    blk(0.11, 0.05, 0.11, M.graphite, x, 0.05, z, scene);
    blk(0.04, 0.03, 0.5, M.graphite, x, 2.52, z + s * 0.22, scene);
    blk(0.1, 0.035, 0.36, M.graphite, x, 2.5, z + s * 0.4, scene);
    blk(0.07, 0.006, 0.3, led, x, 2.494, z + s * 0.4, scene, false);
    LAMPS.push([x, z + s * 0.9]);
  };
  for (let x = -32; x <= 26; x += 9.7) {
    lamp(x, 8.2, 1);
    lamp(x + 4.8, 15.25, -1);
  }
  // Plátanos de sombra en alcorques con rejilla a lo largo de la avenida.
  for (let x = -30.5; x <= 26; x += 6.5) {
    if (Math.abs(x - SIGNALS[0].x) < 1.6) continue;
    for (const z of [7.72, 16.3]) {
      blk(0.62, 0.012, 0.62, grate, x, 0.05, z, scene, false);
      tree(k, x + (rnd() - 0.5) * 0.3, z, 0.9 + rnd() * 0.18, scene, 0.05, x < -14 || x > 12, 'plane');
    }
  }
  // Papeleras de acero con tapa.
  for (const [x, z] of [[-4.1, 8.15], [4.2, 8.15], [-12, 15.3], [9.5, 15.3]] as const) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.32, 14), M.graphite);
    b.position.set(x, 0.2, z);
    b.castShadow = true;
    scene.add(b);
  }

  // Semáforos (coches y peatones) en el paso frente a la entrada y en los cruces cercanos.
  const lampM = (c: string) => [new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 3 }), new THREE.MeshStandardMaterial({ color: '#1c1d1f', emissive: c, emissiveIntensity: 0.05 })] as const;
  const RED = lampM('#ff3b30');
  const AMB = lampM('#ffb020');
  const GRN = lampM('#3ddc84');
  const heads: { m: T.Mesh[]; ph: number; ped: boolean }[] = [];
  const signal = (x: number, z: number, face: number, ph: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0.05, z);
    g.rotation.y = face;
    scene.add(g);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 1.9, 10), M.graphite);
    pole.position.y = 0.95;
    pole.castShadow = true;
    g.add(pole);
    const box = blk(0.13, 0.4, 0.1, M.graphite, 0, 1.55, 0.06, g);
    box.castShadow = true;
    const ms = [RED, AMB, GRN].map(([on], i) => {
      const m = new THREE.Mesh(new THREE.CircleGeometry(0.04, 14), on);
      m.position.set(0, 1.86 - i * 0.12, 0.115);
      m.userData.dynamic = true;
      g.add(m);
      return m;
    });
    heads.push({ m: ms, ph, ped: false });
    // Semáforo peatonal: muñeco rojo / verde.
    blk(0.1, 0.22, 0.08, M.graphite, 0, 1.0, -0.06, g);
    const pm = [RED, GRN].map(([on], i) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.08), on);
      m.position.set(0, 1.17 - i * 0.1, -0.105);
      m.rotation.y = Math.PI;
      m.userData.dynamic = true;
      g.add(m);
      return m;
    });
    heads.push({ m: pm, ph, ped: true });
  };
  for (const s of SIGNALS) {
    signal(s.x - 1.2, AVE.walk[1] - 0.25, 0, s.ph);
    signal(s.x + 1.2, AVE.walk[2] + 0.25, Math.PI, s.ph);
  }
  anim.push((t) => {
    for (const h of heads) {
      const st = signalState(t, h.ph);
      if (h.ped) {
        h.m[0].material = st === 2 ? RED[1] : RED[0];
        h.m[1].material = st === 2 ? GRN[0] : GRN[1];
      } else h.m.forEach((m, i) => (m.material = [RED, AMB, GRN][i][i === 2 - st ? 0 : 1]));
    }
  });

  // Señales: paso de peatones (azul) y límite de 30 en las dos aceras.
  const signTex = (draw: (c: CanvasRenderingContext2D) => void) => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    draw(cv.getContext('2d', { willReadFrequently: true })!);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.45, metalness: 0.2 });
  };
  const ped = signTex((c) => {
    c.fillStyle = '#1f4fa8';
    c.fillRect(0, 0, 128, 128);
    c.fillStyle = '#fff';
    c.beginPath();
    c.moveTo(64, 14);
    c.lineTo(114, 114);
    c.lineTo(14, 114);
    c.fill();
    c.fillStyle = '#111';
    c.fillRect(44, 92, 40, 6);
    c.beginPath();
    c.arc(64, 52, 7, 0, 6.3);
    c.fill();
    c.fillRect(60, 60, 8, 24);
  });
  const v30 = signTex((c) => {
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(64, 64, 60, 0, 6.3);
    c.fill();
    c.lineWidth = 14;
    c.strokeStyle = '#c3202a';
    c.beginPath();
    c.arc(64, 64, 54, 0, 6.3);
    c.stroke();
    c.fillStyle = '#111';
    c.font = 'bold 52px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('30', 64, 68);
  });
  const post = (x: number, z: number, m: T.Material, face: number) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.5, 8), M.graphite);
    p.position.set(x, 0.8, z);
    scene.add(p);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), m);
    s.position.set(x, 1.45, z + (face ? -0.025 : 0.025));
    s.rotation.y = face;
    scene.add(s);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), M.graphite);
    back.position.set(x, 1.45, z + (face ? -0.02 : 0.02) * -1);
    back.rotation.y = face + Math.PI;
    scene.add(back);
  };
  post(SIGNALS[0].x + 2.4, AVE.walk[1] - 0.2, ped, 0);
  post(-18, AVE.walk[1] - 0.2, v30, Math.PI / 2);
  post(16, AVE.walk[2] + 0.2, v30, -Math.PI / 2);

  // Suelo de los entornos: plazuela de la cafetería. El jardín del edificio de hormigón y el de detrás de la sede son
  // el propio césped del solar (y = 0): dos losas de césped de 4 cm encima duplicaban la superficie y sus cantos,
  // líneas de menos de un píxel a distancia, parpadeaban al girar la cámara.
  blk(17, 0.04, 9.9, M.ground('granite', 17, 9.9), -22.5, 0, 2.05, scene, false);
  const onPlaza = (x: number, z: number) => (x > -31 && x < -14 && z > -2.9 ? 0.04 : 0);
  for (const [x, z, s] of [[-25, -1.5, 0.95], [-18, 4.6, 0.9], [-12.2, -8, 1], [-6, -11.5, 0.9], [4, -12, 1], [13, 2, 1.05], [21, 5, 0.95], [24, -1, 1]] as const) tree(k, x, z, s, scene, onPlaza(x, z), false, x > 10 ? 'pine' : 'plane');
  for (const [x, z] of [[16, 4.5], [-27, 5.5], [-20, -1]] as const) bush(k, x, onPlaza(x, z), z, 1.1, scene);

  // Marquesina de autobús en la acera de enfrente: cubierta, vidrio, banco.
  {
    const x = 12;
    const z = 15.75;
    blk(2.2, 0.05, 0.9, M.graphite, x, 1.5, z, scene);
    for (const s of [-1, 1]) blk(0.05, 1.5, 0.05, M.graphite, x + s * 1.05, 0.05, z + 0.38, scene);
    blk(2.1, 1.2, 0.02, M.rail, x, 0.25, z + 0.42, scene, false);
    blk(1.4, 0.04, 0.3, M.oak(1.4, 0.3), x, 0.45, z + 0.22, scene);
    blk(0.5, 1.2, 0.03, M.sign('BUS', '#f4efe6', 1.2, 0), x - 0.8, 0.3, z + 0.4, scene, false);
  }

  // Bulevar al otro lado de la avenida: paseo de albero, césped, plátanos, bancos, fuente, quiosco con terraza.
  {
    const z0 = AVE.walk[3];
    const z1 = ZC(0) - SW / 2;
    const x0 = XC(0) + SW / 2;
    const x1 = XC(1) - SW / 2;
    blk(x1 - x0, 0.03, z1 - z0, M.ground('grass', x1 - x0, z1 - z0), (x0 + x1) / 2, 0, (z0 + z1) / 2, scene, false);
    blk(x1 - x0, 0.045, 3, M.ground('gravel', x1 - x0, 3), (x0 + x1) / 2, 0, z0 + 3.5, scene, false);
    blk(3, 0.045, z1 - z0 - 6, M.ground('gravel', 3, z1 - z0 - 6), -1.6, 0, (z0 + z1) / 2 + 3, scene, false);
    for (let x = x0 + 3; x < x1 - 2; x += 7) {
      tree(k, x, z0 + 1.4, 0.95 + rnd() * 0.2, scene, 0.03, true, 'plane');
      tree(k, x + 3.5, z0 + 5.6, 0.95 + rnd() * 0.2, scene, 0.03, true, 'plane');
    }
    for (const [x, z] of [[-12, 30], [9, 34], [-22, 40], [18, 25]] as const) tree(k, x, z, 1 + rnd() * 0.2, scene, 0.03, true, 'pine');
    // Pinar al fondo del bulevar.
    for (let i = 0; i < 14; i++) tree(k, x0 + 4 + rnd() * (x1 - x0 - 8), 50 + rnd() * (z1 - 54), 0.9 + rnd() * 0.3, scene, 0.03, true, rnd() < 0.7 ? 'pine' : 'plane');
    // Fuente: vaso circular de granito y lámina de agua.
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.5, 0.35, 40), M.ground('stone', 2, 1));
    basin.position.set(-1.6, 0.18, 28);
    basin.castShadow = basin.receiveShadow = true;
    scene.add(basin);
    const water = new THREE.Mesh(new THREE.CircleGeometry(1.32, 40), new THREE.MeshPhysicalMaterial({ color: '#2d4a55', roughness: 0.05, metalness: 0.1, clearcoat: 1, envMapIntensity: 1.4 }));
    water.rotation.x = -Math.PI / 2;
    water.position.set(-1.6, 0.31, 28);
    scene.add(water);
    // Quiosco-cafetería de vidrio y acero con toldo y terraza de mesas y sombrillas.
    const kx = -18;
    const kz = 23.5;
    blk(3, 0.08, 2.2, M.graphite, kx, 0.03, kz, scene);
    blk(2.8, 1.3, 2, M.rail, kx, 0.1, kz, scene, false);
    blk(3.3, 0.12, 2.5, M.concrete(3.3, 2.5), kx, 1.4, kz, scene);
    blk(1.2, 0.6, 0.5, M.oak(1.2, 0.6), kx - 0.4, 0.1, kz - 0.4, scene);
    blk(1.6, 0.25, 0.04, M.sign('CAFÉ', '#f4efe6', 4, 0.6), kx, 1.55, kz + 1.27, scene, false);
    const linen = S('#e9e3d6', 0.9);
    for (let i = 0; i < 4; i++) {
      const tx = kx - 2.2 + i * 1.6;
      const tz = kz + 2.6;
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.02, 20), M.graphite);
      t.position.set(tx, 0.44, tz);
      scene.add(t);
      blk(0.03, 0.42, 0.03, M.graphite, tx, 0.03, tz, scene);
      for (const s of [-1, 1]) blk(0.2, 0.25, 0.2, M.graphite, tx + s * 0.38, 0.03, tz, scene);
      const um = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.25, 8, 1, true), linen);
      um.position.set(tx, 1.35, tz);
      um.castShadow = true;
      scene.add(um);
      blk(0.025, 1.25, 0.025, M.graphite, tx, 0.03, tz, scene);
    }
    for (const x of [-26, -8, 6, 20]) {
      blk(1.6, 0.05, 0.42, M.oak(1.6, 0.42), x, 0.25, z0 + 2.3, scene);
      for (const s of [-1, 1]) blk(0.08, 0.25, 0.36, M.concrete(0.36, 0.25), x + s * 0.65, 0.03, z0 + 2.3, scene);
    }
  }
}

// ---------- Distrito (progresivo: se completa en varios fotogramas tras el primer render) ----------
export function buildCity(k: Kit, scene: T.Scene, o: { quality: Quality; atm: Atm; crowd: People; merge: (g: T.BufferGeometry[]) => T.BufferGeometry | null }) {
  const { THREE, M } = k;
  const { blk } = tools(k);
  const Q = QUALITY[o.quality].city;
  const R = Q.tex;
  const root = new THREE.Group();
  root.name = 'ciudad';
  scene.add(root);
  const mats = {} as Record<Fac, T.MeshStandardMaterial>;
  const tints: [Fac, string][] = [];
  const winK: Partial<Record<Fac, number>> = { shop: 0.6, glass: 0.4, office: 0.45 };
  const facMat = (f: Fac) => (mats[f] ??= facade(THREE, f, f === 'shop' ? R : R));
  const ochre = () => {
    const m = facMat('stucco').clone();
    m.color.set(pick(['#f3dcb2', '#f6e8d6', '#efd3b0', '#f2e2cf']));
    return m;
  };
  const stuccoVars = [0, 1, 2].map(ochre);
  const roofM = M.macro(M.ground('gravel', 1, 1).clone(), 0.38);
  roofM.color.set('#a39f97');
  const sideM = M.ground('tile', 1 / 1.37, 1 / 1.37);
  const corniceM = M.concrete(1, 1);
  const parkM = M.ground('grass', 1 / 2, 1 / 2);
  const craneM = new THREE.MeshStandardMaterial({ color: '#d9a520', roughness: 0.6, metalness: 0.3 });
  void tints;

  // Lotes: un mesh por (material, anillo, sector) → cada sector se descarta solo cuando sale del encuadre.
  const groups = new Map<string, { b: Bt; m: T.Material; far: boolean }>();
  const B = (m: T.Material, name: string, x: number, z: number, far: boolean) => {
    const sec = Math.floor(((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * 8) % 8;
    const key = `${name}|${far ? 1 : 0}|${sec}`;
    let g = groups.get(key);
    if (!g) groups.set(key, (g = { b: bt(), m, far }));
    return g.b;
  };
  const flush = () => {
    for (const [key, g] of groups) {
      if (!g.b.i.length) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(g.b.p, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(g.b.n, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(g.b.u, 2));
      geo.setIndex(g.b.i);
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, g.m);
      mesh.receiveShadow = true; // fuera del encuadre de sombras no cuesta nada y comparte programa con el resto
      mesh.name = key;
      mesh.matrixAutoUpdate = false;
      root.add(mesh);
    }
    groups.clear();
  };
  // Instancias de cubierta: máquinas de climatización, depósitos, antenas y casetones.
  const props: Record<'ac' | 'tank' | 'antenna' | 'pent' | 'planter', T.Matrix4[]> = { ac: [], tank: [], antenna: [], pent: [], planter: [] };
  const mtx = (x: number, y: number, z: number, sx: number, sy: number, sz: number, ry = 0) =>
    new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(sx, sy, sz));
  const roofProps = (x0: number, z0: number, x1: number, z1: number, y: number, n: number, green: boolean) => {
    for (let i = 0; i < n; i++) {
      const x = x0 + 0.8 + rnd() * Math.max(0.1, x1 - x0 - 1.6);
      const z = z0 + 0.8 + rnd() * Math.max(0.1, z1 - z0 - 1.6);
      const r = rnd();
      if (r < 0.55) props.ac.push(mtx(x, y + 0.2, z, 0.6, 0.4, 0.45, rnd() * 2));
      else if (r < 0.75) props.tank.push(mtx(x, y + 0.4, z, 0.35, 0.8, 0.35));
      else props.antenna.push(mtx(x, y + 1.1, z, 0.03, 2.2, 0.03));
    }
    if (x1 - x0 > 5 && z1 - z0 > 5) props.pent.push(mtx(x0 + (x1 - x0) * (0.3 + rnd() * 0.4), y + 0.75, z0 + (z1 - z0) * (0.3 + rnd() * 0.4), 2.2, 1.5, 1.8));
    if (green) for (let i = 0; i < 3; i++) props.planter.push(mtx(x0 + 1 + i * 1.6, y + 0.25, z1 - 0.8, 1.2, 0.5, 0.5));
  };
  const flushProps = () => {
    const defs: [keyof typeof props, T.BufferGeometry, T.Material][] = [
      ['ac', new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#b9bcbe', roughness: 0.5, metalness: 0.4 })],
      ['tank', new THREE.CylinderGeometry(1, 1, 1, 12), new THREE.MeshStandardMaterial({ color: '#d9d7d0', roughness: 0.6 })],
      ['antenna', new THREE.CylinderGeometry(1, 1, 1, 6), M.graphite],
      ['pent', new THREE.BoxGeometry(1, 1, 1), corniceM],
      ['planter', new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#4f6b3c', roughness: 0.95 })],
    ];
    for (const [key, geo, m] of defs) {
      const list = props[key];
      if (!list.length) continue;
      const im = new THREE.InstancedMesh(geo, m, list.length);
      list.forEach((mm, i) => im.setMatrixAt(i, mm));
      im.computeBoundingSphere();
      root.add(im);
      list.length = 0;
    }
  };

  // Edificio genérico: bajo comercial opcional, cuerpo con su fachada, retranqueo opcional, cornisa y cubierta.
  const building = (f: Fac, x0: number, z0: number, x1: number, z1: number, floors: number, far: boolean, o2: { shop?: boolean; setback?: number; upper?: number; align?: boolean } = {}) => {
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const fa = FAC[f];
    const m = f === 'stucco' ? pick(stuccoVars) : facMat(f);
    const name = f === 'stucco' ? `stucco${stuccoVars.indexOf(m as T.MeshStandardMaterial)}` : f;
    const su = fa.bay * 8;
    const sv = fa.fh * 8;
    const uo = o2.align ? 0 : Math.floor(rnd() * 8) / 8;
    const vo = o2.align ? 0 : Math.floor(rnd() * 8) / 8;
    let y = 0;
    if (o2.shop) {
      const sh = FAC.shop;
      walls(B(facMat('shop'), 'shop', cx, cz, far), x0 - 0.04, 0, z0 - 0.04, x1 + 0.04, sh.fh, z1 + 0.04, sh.bay * 8, sh.fh, Math.floor(rnd() * 8) / 8, 0, 0);
      y = sh.fh;
    }
    const H1 = y + floors * fa.fh;
    walls(B(m, name, cx, cz, far), x0, y, z0, x1, H1, z1, su, sv, uo, vo, y);
    let topY = H1;
    let [rx0, rz0, rx1, rz1] = [x0, z0, x1, z1];
    if (o2.setback && o2.upper) {
      const s = o2.setback;
      [rx0, rz0, rx1, rz1] = [x0 + s, z0 + s, x1 - s, z1 - s];
      top(B(roofM, 'roof', cx, cz, far), x0, z0, x1, z1, H1, 3);
      topY = H1 + o2.upper * fa.fh;
      walls(B(m, name, cx, cz, far), rx0, H1, rz0, rx1, topY, rz1, su, sv, uo + 0.25, vo, y);
    }
    top(B(roofM, 'roof', cx, cz, far), rx0, rz0, rx1, rz1, topY, 3);
    if (f === 'brick' || f === 'stucco' || f === 'stone') {
      // Dos edificios contiguos con las mismas plantas solapaban sus cornisas a la misma cota y parpadeaban de lejos:
      // cada una sube 0–6 cm según su posición (sin consumir rnd, para no cambiar la ciudad).
      const cj = 0.05 + (Math.abs(rx0 * 7.13 + rz0 * 3.71) % 1) * 0.06;
      const c = B(corniceM, 'cornice', cx, cz, far);
      walls(c, rx0 - 0.08, topY - 0.14, rz0 - 0.08, rx1 + 0.08, topY + cj, rz1 + 0.08, 2, 2);
      top(c, rx0 - 0.08, rz0 - 0.08, rx1 + 0.08, rz1 + 0.08, topY + cj, 2);
    } else {
      // Peto de cubierta.
      walls(B(corniceM, 'cornice', cx, cz, far), rx0, topY, rz0, rx1, topY + 0.35, rz1, 2, 2);
    }
    if (!far || rnd() < 0.3) roofProps(rx0, rz0, rx1, rz1, topY, Math.ceil(((rx1 - rx0) * (rz1 - rz0)) / 60), !far && rnd() < 0.25);
    return topY;
  };

  // Manzana cerrada madrileña: edificios entre medianeras alrededor de un patio, con bajos comerciales a la calle.
  const block = (x0: number, z0: number, x1: number, z1: number, far: boolean, park = false) => {
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const sb = B(sideM, 'side', cx, cz, far);
    if (!far) {
      // Acera perimetral con bordillo.
      solid(sb, x0, 0, z0, x1, 0.05, z1, 1);
    } else top(sb, x0, z0, x1, z1, 0.03, 1);
    const ix0 = x0 + 1.4;
    const iz0 = z0 + 1.4;
    const ix1 = x1 - 1.4;
    const iz1 = z1 - 1.4;
    const r = rnd();
    if (park || r < (far ? 0.06 : 0.1)) {
      // Parque de barrio.
      top(B(parkM, 'park', cx, cz, far), ix0, iz0, ix1, iz1, 0.06, 1);
      if (!far) for (let i = 0; i < (park ? 22 : 10); i++) parkTrees.push([ix0 + rnd() * (ix1 - ix0), iz0 + rnd() * (iz1 - iz0), pick(['plane', 'pine'] as const)]);
      return;
    }
    const office = r > (far ? 0.6 : 0.72);
    if (office) {
      // Torres exentas sobre una plaza (tipo AZCA): una o dos, de vidrio u oficinas.
      // 2 cm sobre la acera (antes 5 mm): a 100 m de distancia la profundidad no distingue medio centímetro.
      top(B(sideM, 'side', cx, cz, far), ix0, iz0, ix1, iz1, 0.07, 1);
      const n = rnd() < 0.5 ? 1 : 2;
      for (let i = 0; i < n; i++) {
        const w = 8 + rnd() * 6;
        const d = 8 + rnd() * 6;
        const bx = n === 1 ? cx : cx + (i ? 1 : -1) * (x1 - x0) * 0.22;
        const bz = cz + (rnd() - 0.5) * 6;
        const tall = far && rnd() < 0.35;
        const fl = tall ? 18 + Math.floor(rnd() * 22) : 7 + Math.floor(rnd() * 8);
        const f = pick(['glass', 'glass', 'office', 'stone', 'concrete'] as const);
        building(f, bx - w / 2, bz - d / 2, bx + w / 2, bz + d / 2, fl, far, rnd() < 0.4 ? { setback: 1.2, upper: Math.floor(fl * 0.3) } : {});
        if (tall && rnd() < 0.25) cranes.push([bx + w / 2 + 2, bz, fl * 2 + 12]);
      }
      return;
    }
    // Perímetro: lotes de 8 a 15 u de fachada y 9 u de fondo.
    const depth = 9;
    const lots: [number, number, number, number][] = [];
    const side = (a0: number, a1: number, fn: (a: number, b: number) => [number, number, number, number]) => {
      let a = a0;
      while (a < a1 - 4) {
        const w = Math.min(a1 - a, 8 + rnd() * 7);
        lots.push(fn(a, a + w));
        a += w;
      }
    };
    side(ix0, ix1, (a, b) => [a, iz1 - depth, b, iz1]);
    side(ix0, ix1, (a, b) => [a, iz0, b, iz0 + depth]);
    side(iz0 + depth, iz1 - depth, (a, b) => [ix0, a, ix0 + depth, b]);
    side(iz0 + depth, iz1 - depth, (a, b) => [ix1 - depth, a, ix1, b]);
    const res = pick(['brick', 'stucco', 'brick', 'stucco', 'concrete', 'stone'] as const);
    const base = 5 + Math.floor(rnd() * 3);
    for (const [a0, b0, a1, b1] of lots) {
      if (rnd() > (far ? Q.far : Q.mid)) continue;
      if (!clearOfCamera(a0, b0, a1, b1)) continue;
      const f = rnd() < 0.7 ? res : pick(['brick', 'stucco', 'concrete', 'office'] as const);
      building(f, a0, b0, a1, b1, base + Math.floor(rnd() * 3) - 1, far, { shop: !far && f !== 'office' });
    }
  };
  const parkTrees: [number, number, 'plane' | 'pine'][] = [];
  const cranes: [number, number, number][] = [];

  // Vecinos inmediatos (detallados): ladrillo madrileño al oeste, hormigón visto al este, oficinas de vidrio detrás.
  const neighbors = () => {
    building('brick', -31, -34, -14, -3, 4, false, { shop: true, align: true });
    building('concrete', 11, -33, 24, -3, 3, false, { setback: 1.4, upper: 1, align: true });
    building('glass', -11, -37, 9, -18, 3, false, { align: true });
    // Balcones de forja en la fachada de ladrillo (este y sur) y aleros de las plantas.
    const bal: T.Matrix4[] = [];
    const rail: T.Matrix4[] = [];
    const fl = FAC.brick.fh;
    // Centrados en los vanos de la fachada (la tesela empieza en la esquina de cada cara).
    for (let j = 1; j < 4; j++)
      for (let x = -31 + FAC.brick.bay / 2; x < -14.5; x += FAC.brick.bay) {
        if (rnd() < 0.4) continue;
        const y = FAC.shop.fh + j * fl + fl * 0.08;
        bal.push(mtx(x, y, -2.84, 1.0, 0.06, 0.32));
        rail.push(mtx(x, y + 0.26, -2.69, 1.0, 0.46, 0.02));
      }
    for (let j = 1; j < 4; j++)
      for (let z = -3 - FAC.brick.bay / 2; z > -33.5; z -= FAC.brick.bay) {
        if (rnd() < 0.45) continue;
        const y = FAC.shop.fh + j * fl + fl * 0.08;
        bal.push(mtx(-13.84, y, z, 0.32, 0.06, 1.0));
        rail.push(mtx(-13.69, y + 0.26, z, 0.02, 0.46, 1.0));
      }
    const bm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), corniceM, bal.length);
    bal.forEach((m, i) => bm.setMatrixAt(i, m));
    const railM = new THREE.MeshStandardMaterial({ color: '#25272a', roughness: 0.5, metalness: 0.6, transparent: true, opacity: 0.85 });
    const rm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), railM, rail.length);
    rail.forEach((m, i) => rm.setMatrixAt(i, m));
    bm.castShadow = rm.castShadow = true;
    root.add(bm, rm);
    // Lamas verticales del edificio de hormigón: profundidad real en la fachada a la plaza.
    const fins: T.Matrix4[] = [];
    for (let x = 11.2; x < 24; x += FAC.concrete.bay) fins.push(mtx(x, 3.85, -2.85, 0.12, 7.7, 0.32));
    for (let z = -32.8; z < -3; z += FAC.concrete.bay) fins.push(mtx(10.85, 3.85, z, 0.32, 7.7, 0.12));
    const fm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), corniceM, fins.length);
    fins.forEach((m, i) => fm.setMatrixAt(i, m));
    fm.castShadow = true;
    root.add(fm);
    // Toldos de los bajos y terraza de la cafetería del edificio de ladrillo.
    const awn = new THREE.MeshStandardMaterial({ color: '#2f5d50', roughness: 0.85, side: THREE.DoubleSide });
    for (let x = -30; x < -15; x += 3.2) {
      const a = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.9), awn);
      a.position.set(x + 1.3, 1.75, -2.6);
      a.rotation.x = -1.05;
      root.add(a);
    }
    const linen = new THREE.MeshStandardMaterial({ color: '#ece6da', roughness: 0.9 });
    for (let i = 0; i < 5; i++) {
      const tx = -29 + i * 3;
      const tz = 1.2 + (i % 2) * 1.6;
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.02, 18), M.graphite);
      t.position.set(tx, 0.44, tz);
      root.add(t);
      blk(0.03, 0.42, 0.03, M.graphite, tx, 0.03, tz, root);
      for (const s of [-1, 1]) blk(0.2, 0.25, 0.2, M.graphite, tx + s * 0.38, 0.03, tz, root);
      const um = new THREE.Mesh(new THREE.ConeGeometry(0.8, 0.25, 8, 1, true), linen);
      um.position.set(tx, 1.4, tz);
      root.add(um);
      blk(0.025, 1.3, 0.025, M.graphite, tx, 0.03, tz, root);
    }
  };

  // Barrio y skyline: recorre la rejilla de manzanas por anillos.
  const grid = (ring: 'mid' | 'far') => {
    for (let i = -7; i <= 7; i++)
      for (let j = -7; j <= 7; j++) {
        const xa = XC(i) + SW / 2;
        const xb = XC(i + 1) - SW / 2;
        let za: number;
        let zb: number;
        if (j === -1) [za, zb] = [ZC(-1) + SW / 2, AVE.walk[0]];
        else if (j === 0) [za, zb] = [AVE.walk[3], ZC(0) - SW / 2];
        else if (j < -1) [za, zb] = [ZC(j) + SW / 2, ZC(j + 1) - SW / 2];
        else [za, zb] = [ZC(j - 1) + SW / 2, ZC(j) - SW / 2];
        const cx = (xa + xb) / 2;
        const cz = (za + zb) / 2;
        const d = Math.hypot(cx, cz);
        if (i === 0 && (j === -1 || j === 0)) continue; // la manzana de la sede y el bulevar
        if (ring === 'mid' ? d > 135 : d <= 135 || d > 470) continue;
        if (ring === 'far' && rnd() > Q.far + 0.1) continue;
        if (ring === 'far' && inCluster(cx, cz)) continue;
        block(xa, za, xb, zb, ring === 'far', i === 0 && j === -2); // detrás de la sede, un parque: profundidad y cielo libres
      }
  };
  // Distritos de torres en el horizonte (inspiración: Cuatro Torres, AZCA), lejos y fundidos por la niebla.
  const CL = [
    { x: 110, z: -260, r: 55 },
    { x: -170, z: -170, r: 45 },
  ];
  const inCluster = (x: number, z: number) => CL.some((c) => Math.hypot(x - c.x, z - c.z) < c.r);
  const towers = () => {
    const tw = (f: Fac, x: number, z: number, w: number, d: number, fl: number, crown: 'arch' | 'slant' | 'fins' | 'ring' | null) => {
      const H = building(f, x - w / 2, z - d / 2, x + w / 2, z + d / 2, fl, true, {});
      const c = B(corniceM, 'crown', x, z, true);
      if (crown === 'arch') {
        // Retranqueado 15 cm: a paño con la fachada, sus caras coincidían con las de la cornisa.
        const i = 0.15;
        solid(c, x - w / 2 + i, H, z - d / 2 + i, x - w / 2 + 1.2, H + 14, z + d / 2 - i, 4);
        solid(c, x + w / 2 - 1.2, H, z - d / 2 + i, x + w / 2 - i, H + 14, z + d / 2 - i, 4);
        solid(c, x - w / 2 + i, H + 14, z - d / 2 + i, x + w / 2 - i, H + 17, z + d / 2 - i, 4);
      } else if (crown === 'slant') solid(c, x - w / 2 + 1, H, z - d / 2 + 1, x + w / 2 - 1, H + 6, z + d / 2 - 1, 4);
      else if (crown === 'fins') for (let i = 0; i < 5; i++) solid(c, x - w / 2 + i * (w / 4) - 0.2, H, z - 0.2, x - w / 2 + i * (w / 4) + 0.2, H + 9, z + 0.2, 4);
      else if (crown === 'ring') solid(c, x - w / 2 - 0.5, H + 2, z - d / 2 - 0.5, x + w / 2 + 0.5, H + 3, z + d / 2 + 0.5, 4);
      props.antenna.push(mtx(x, H + 4, z, 0.08, 8, 0.08));
      return H;
    };
    tw('glass', 82, -252, 15, 15, 62, 'arch');
    tw('stone', 104, -268, 14, 14, 58, 'slant');
    tw('glass', 126, -250, 13, 16, 60, 'fins');
    tw('office', 146, -270, 15, 15, 55, 'ring');
    cranes.push([160, -240, 118], [70, -280, 100]);
    tw('glass', -180, -170, 12, 12, 34, 'ring');
    tw('concrete', -160, -190, 14, 10, 28, null);
    tw('stone', -150, -150, 11, 11, 31, 'slant');
    tw('glass', -195, -150, 10, 14, 26, null);
    // Torre de comunicaciones lejana.
    const c = B(corniceM, 'crown', 260, -120, true);
    solid(c, 258.5, 0, -121.5, 261.5, 95, -118.5, 4);
    solid(c, 255, 70, -125, 265, 74, -115, 4);
    props.antenna.push(mtx(260, 112, -120, 0.25, 34, 0.25));
  };
  const buildCranes = () => {
    for (const [x, z, h] of cranes) {
      const c = B(craneM, 'crane', x, z, true);
      solid(c, x - 0.6, 0, z - 0.6, x + 0.6, h, z + 0.6, 2);
      solid(c, x - 14, h, z - 0.45, x + 26, h + 1.2, z + 0.45, 2);
      solid(c, x - 1, h + 1.2, z - 0.4, x + 1, h + 5, z + 0.4, 2);
      solid(c, x - 13, h - 2, z - 1, x - 8, h + 0.1, z + 1, 2); // contrapeso: su cara superior coincidía con alguna cubierta
    }
  };
  // Sierra de Guadarrama al norte (-z): dos crestas, la más lejana más clara; su color sigue al ambiente.
  const mountains = () => {
    const ridge = (Rr: number, amp: number, k2: number) => {
      const n = 220;
      const pos: number[] = [];
      const nrm: number[] = [];
      const idx: number[] = [];
      for (let i = 0; i <= n; i++) {
        const a = -Math.PI * 0.98 + (i / n) * Math.PI * 0.96;
        const u = i / n;
        const peak = Math.exp(-(((u - 0.42) * 4.5) ** 2)) * 1.0 + Math.exp(-(((u - 0.7) * 6) ** 2)) * 0.6;
        const h = amp * (0.32 + peak * 0.75 + Math.sin(u * 37 + k2) * 0.06 + Math.sin(u * 91 + k2 * 2) * 0.03 + Math.sin(u * 13) * 0.1) * (0.4 + Math.sin(u * Math.PI) * 0.6);
        const x = Math.cos(a) * Rr;
        const z = Math.sin(a) * Rr;
        pos.push(x, -8, z, x, h, z);
        // Normales hacia el centro: el pase de oclusión ambiental las necesita (sin ellas la sierra sale negra).
        nrm.push(-Math.cos(a), 0.3, -Math.sin(a), -Math.cos(a), 0.3, -Math.sin(a));
        if (i) idx.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
      g.setIndex(idx);
      const m = new THREE.MeshBasicMaterial({ fog: false, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(g, m);
      mesh.renderOrder = -0.5;
      root.add(mesh);
      return m;
    };
    const far = ridge(860, 58, 1.3);
    const near = ridge(760, 40, 4.1);
    const tmp = new THREE.Color();
    o.atm.on((p) => {
      far.color.copy(tmp.copy(p.mtn).lerp(p.horizon, 0.62));
      near.color.copy(tmp.copy(p.mtn).lerp(p.horizon, 0.42));
    });
  };
  const trees = () => {
    // Arbolado del barrio instanciado: tronco y copa en dos llamadas por especie.
    const groupsT: Record<'plane' | 'pine', T.Matrix4[]> = { plane: [], pine: [] };
    for (const [x, z, sp] of parkTrees) groupsT[sp].push(mtx(x, 0, z, 1, 1, 1, rnd() * 6));
    // Alineaciones en las aceras de las calles del barrio.
    for (let i = -3; i <= 3; i++)
      for (let z = -160; z <= 200; z += 9) {
        const x = XC(i) + SW / 2 + 0.7;
        if (Math.abs(z - 11) < 8 || (i === 0 && z > -40 && z < 50)) continue;
        if (rnd() < Q.mid) groupsT.plane.push(mtx(x, 0, z, 0.8 + rnd() * 0.2, 0.8 + rnd() * 0.2, 0.8 + rnd() * 0.2, rnd() * 6));
      }
    for (const sp of ['plane', 'pine'] as const) {
      const list = groupsT[sp];
      if (!list.length) continue;
      const proto = new THREE.Group();
      tree(k, 0, 0, 1, proto, 0, true, sp);
      proto.updateMatrixWorld(true);
      const byMat = new Map<T.Material, T.BufferGeometry[]>();
      proto.traverse((ob) => {
        const me = ob as T.Mesh;
        if (!me.isMesh) return;
        const g = me.geometry.clone().applyMatrix4(me.matrixWorld);
        const arr = byMat.get(me.material as T.Material) ?? [];
        arr.push(g);
        byMat.set(me.material as T.Material, arr);
      });
      for (const [m, gs] of byMat) {
        const merged = o.merge(gs);
        if (!merged) continue;
        const im = new THREE.InstancedMesh(merged, m, list.length);
        list.forEach((mm, i) => im.setMatrixAt(i, mm));
        im.computeBoundingSphere();
        root.add(im);
      }
    }
  };

  // Charcos de luz bajo las farolas y delante de los coches de noche (sin luces reales: un plano aditivo).
  const poolTex = (() => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const c = cv.getContext('2d', { willReadFrequently: true })!;
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.4, 'rgba(255,255,255,.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(cv);
  })();
  const poolMat = (col: string) => new THREE.MeshBasicMaterial({ map: poolTex, color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, fog: true, polygonOffset: true, polygonOffsetFactor: -2 });
  const poolGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const lampPools = new THREE.InstancedMesh(poolGeo, poolMat('#ffcf96'), LAMPS.length);
  LAMPS.forEach(([x, z], i) => lampPools.setMatrixAt(i, mtx(x, 0.06, z, 4.2, 1, 4.2)));
  root.add(lampPools);

  // ---------- Tráfico ----------
  const VK = vehicleKit(k, o.merge);
  type Car = Vehicle & { lane: number; x: number; v: number; vmax: number };
  const cars: Car[] = [];
  const carPools = new THREE.InstancedMesh(poolGeo, poolMat('#fff2dc'), 40);
  carPools.count = 0;
  carPools.frustumCulled = false;
  root.add(carPools);
  const SPAN = 400;
  const addCars = (n: number) => {
    const kinds: Kind[] = ['sedan', 'sedan', 'suv', 'taxi', 'van', 'sedan', 'taxi', 'moto', 'suv', 'sedan', 'van', 'taxi', 'moto', 'sedan'];
    for (let i = cars.length; i < n; i++) {
      const lane = i % 2;
      const kind = kinds[i % kinds.length];
      const v = VK.make(kind, pick(COLORS), root);
      v.g.position.z = AVE.lanes[lane] + (kind === 'moto' ? (lane ? -0.3 : 0.3) : 0);
      v.g.rotation.y = lane ? Math.PI : 0;
      const vmax = kind === 'moto' ? 5.2 : 4 + rnd() * 0.8;
      cars.push({ ...v, lane, x: -SPAN + ((i * 2 * SPAN) / n + rnd() * 10), v: vmax, vmax });
    }
  };
  // Aparcados en el cordón de la acera de la sede.
  for (const [x, c] of [[-14, '#3a3f45'], [-11, '#d8d4cb'], [6.5, '#2c3e57'], [9.6, '#8a8d91'], [17, '#7b2a25'], [-22, '#40513f']] as const) {
    const v = VK.make(pick(['sedan', 'sedan', 'suv', 'van'] as const), c, root);
    v.g.position.set(x, 0.02, AVE.park);
  }
  const stopX = (s: { x: number }, lane: number) => (lane ? s.x + 1.9 : s.x - 1.9);
  const updateCars = (t: number, dt: number) => {
    for (const lane of [0, 1]) {
      const dir = lane ? -1 : 1;
      const list = cars.filter((c) => c.lane === lane && c.g.visible).sort((a, b) => dir * (b.x - a.x));
      list.forEach((c, i) => {
        let tv = c.vmax;
        // Distancia al de delante (en anillo).
        const ahead = list[(i - 1 + list.length) % list.length];
        if (ahead && ahead !== c) {
          let gap = dir * (ahead.x - c.x);
          if (gap < 0) gap += SPAN * 2;
          gap -= (ahead.len + c.len) / 2;
          tv = Math.min(tv, Math.max(0, (gap - 1.2) * 1.2));
        }
        // Semáforos: frena antes de la línea si está en rojo o en ámbar y puede parar.
        for (const s of SIGNALS) {
          const st = signalState(t, s.ph);
          if (st === 0) continue;
          const dist = dir * (stopX(s, lane) - c.x) - c.len / 2;
          if (dist < -0.2 || dist > 26) continue;
          if (st === 1 && dist < (c.v * c.v) / 8) continue; // ya no le da tiempo: pasa en ámbar
          tv = Math.min(tv, Math.sqrt(Math.max(0, 2 * 3.5 * (dist - 0.2))));
        }
        c.v += Math.max(-6 * dt, Math.min(2.2 * dt, tv - c.v));
        c.v = Math.max(0, c.v);
        c.x += dir * c.v * dt;
        if (c.x > SPAN) c.x -= SPAN * 2;
        if (c.x < -SPAN) c.x += SPAN * 2;
        c.g.position.x = c.x;
        c.g.userData.far = Math.abs(c.x) > 150; // más allá, la niebla ya se lo ha comido
        for (const w of c.wheels) w.rotation.z -= (c.v * dt) / 0.17;
      });
    }
  };

  // ---------- Pájaros y hojas ----------
  const birdGeo = new THREE.BufferGeometry();
  birdGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.12, -0.45, 0.12, -0.05, 0, 0, -0.1, 0, 0, 0.12, 0, 0, -0.1, 0.45, 0.12, -0.05], 3));
  birdGeo.computeVertexNormals();
  const birds = new THREE.InstancedMesh(birdGeo, new THREE.MeshBasicMaterial({ color: '#2a2a2e', side: THREE.DoubleSide }), 9);
  birds.frustumCulled = false;
  root.add(birds);
  const leafTex = (() => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 32;
    const c = cv.getContext('2d', { willReadFrequently: true })!;
    c.fillStyle = '#b07a3a';
    c.beginPath();
    c.ellipse(16, 16, 13, 7, 0.4, 0, 6.3);
    c.fill();
    const tx = new THREE.CanvasTexture(cv);
    tx.colorSpace = THREE.SRGBColorSpace;
    return tx;
  })();
  const leaves = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.12, 0.12), new THREE.MeshStandardMaterial({ map: leafTex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9 }), 16);
  leaves.frustumCulled = false;
  root.add(leaves);
  const leafSt = Array.from({ length: 16 }, () => ({ x: -10 + rnd() * 20, y: rnd() * 1.5, z: 3 + rnd() * 5, s: rnd() * 6, v: 0.6 + rnd() * 0.6 }));
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v3 = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  // Se reescriben en cada fotograma.
  for (const im of [birds, leaves, carPools]) im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const updateLife = (t: number, dt: number) => {
    for (let i = 0; i < 9; i++) {
      const a = t * (0.12 + (i % 3) * 0.02) + i * 0.7;
      const R2 = 28 + (i % 4) * 6;
      v3.set(Math.cos(a) * R2 - 4, 17 + (i % 3) * 3 + Math.sin(t * 0.5 + i) * 1.2, Math.sin(a) * R2 - 18);
      e.set(0, -a, 0);
      const flap = 0.35 + Math.abs(Math.sin(t * 9 + i * 1.3)) * (Math.sin(t * 0.7 + i) > 0.2 ? 1 : 0.15);
      birds.setMatrixAt(i, new THREE.Matrix4().compose(v3, q.setFromEuler(e), new THREE.Vector3(1.4, flap * 1.4, 1.4)));
    }
    birds.instanceMatrix.needsUpdate = true;
    leafSt.forEach((l, i) => {
      l.x += l.v * dt;
      l.y -= 0.12 * dt;
      l.z += Math.sin(t * 0.8 + i) * 0.2 * dt;
      if (l.x > 10 || l.y < 0.03) {
        if (l.y < 0.03 && l.x < 10 && rnd() > 0.01) l.y = 0.03;
        else Object.assign(l, { x: -10, y: 0.8 + rnd() * 1.5, z: 3 + rnd() * 5 });
      }
      const still = l.y <= 0.03;
      e.set(still ? -Math.PI / 2 : t * 3 + l.s, still ? l.s : t * 2.1 + l.s, 0);
      leaves.setMatrixAt(i, new THREE.Matrix4().compose(v3.set(l.x, l.y, l.z), q.setFromEuler(e), one));
    });
    leaves.instanceMatrix.needsUpdate = true;
  };

  // ---------- Vida en la calle con el sistema de personajes ----------
  const { person, stride, sit } = o.crowd;
  type Walker = { p: ReturnType<typeof person>; f: (t: number) => [number, number, number, number] };
  const walkersL: Walker[] = [];
  const dogs: { g: T.Group; legs: T.Mesh[]; tail: T.Mesh; owner: Walker; leash: T.Mesh }[] = [];
  const bikes: { g: T.Group; p: ReturnType<typeof person>; wheels: T.Mesh[]; lane: number; x: number; v: number }[] = [];
  const life = () => {
    // Paseante con perro por la acera de enfrente.
    const L2 = 60;
    const dw: Walker = { p: person(root, 'walker4'), f: (t) => [((t * 0.42) % L2) - L2 / 2, 16.0, Math.PI / 2, t * 5.4] };
    walkersL.push(dw);
    const dogM = new THREE.MeshStandardMaterial({ color: '#8a5a32', roughness: 0.9 });
    const dg = new THREE.Group();
    root.add(dg);
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.3, 4, 10), dogM);
    body.rotation.z = Math.PI / 2;
    body.position.y = 0.3;
    const headD = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), dogM);
    headD.position.set(0.26, 0.42, 0);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.07), dogM);
    snout.position.set(0.34, 0.39, 0);
    const ears = [-1, 1].map((s) => {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.08, 0.05), new THREE.MeshStandardMaterial({ color: '#5a3a20' }));
      ear.position.set(0.24, 0.48, s * 0.06);
      return ear;
    });
    const legs = [[-0.14, -0.06], [-0.14, 0.06], [0.14, -0.06], [0.14, 0.06]].map(([x, z]) => {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.02, 0.24, 6), dogM);
      l.geometry.translate(0, -0.12, 0);
      l.position.set(x, 0.27, z);
      return l;
    });
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.01, 0.16, 6), dogM);
    tail.geometry.translate(0, 0.08, 0);
    tail.position.set(-0.24, 0.36, 0);
    tail.rotation.z = 0.8;
    dg.add(body, headD, snout, ...ears, ...legs, tail);
    dg.traverse((ob) => ((ob as T.Mesh).castShadow = true));
    const leash = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 4), new THREE.MeshStandardMaterial({ color: '#c3202a' }));
    root.add(leash);
    dogs.push({ g: dg, legs, tail, owner: dw, leash });
    // Repartidor con mochila cúbica por la acera de la sede.
    const courier: Walker = { p: person(root, 'courier'), f: (t) => [24 - ((t * 0.55 + 20) % 56), 7.75, -Math.PI / 2, t * 6.2] };
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.3), new THREE.MeshStandardMaterial({ color: '#2f8f7a', roughness: 0.7 }));
    bag.position.set(0, 0.98 * courier.p.s, -0.24 * courier.p.s);
    bag.castShadow = true;
    courier.p.g.add(bag);
    walkersL.push(courier);
    // Peatón que cruza por el paso de cebra cuando los coches tienen rojo y luego sigue por la acera.
    const cross: Walker = {
      p: person(root, 'crosser'),
      f: (t) => {
        const c = (((t + SIGNALS[0].ph) % (CYCLE * 2)) + CYCLE * 2) % (CYCLE * 2);
        const zA = 7.7;
        const zB = 15.9;
        const x0 = SIGNALS[0].x - 0.4;
        if (c < 17) return [x0 - 7 + Math.min(c, 7) * 1, zB, c < 7 ? Math.PI / 2 : 0, c < 7 ? t * 5.6 : -1];
        if (c < 26) return [x0, zB + ((zA - zB) * (c - 17)) / 9, Math.PI, t * 5.6];
        if (c < 43) return [x0 + Math.min(c - 26, 7), zA, c - 26 < 7 ? Math.PI / 2 : Math.PI, c - 26 < 7 ? t * 5.6 : -1];
        return [x0 + 7 - (c - 43) * (7 / 9), zA + ((zB - zA) * (c - 43)) / 9, (c - 43) / 9 < 1 ? -Math.PI * 0.75 : 0, t * 5.6];
      },
    };
    walkersL.push(cross);
    // Sentados en los bancos de la plaza.
    const s1 = person(root, 'sitter1');
    s1.g.position.set(-6.4, 0, 2.95);
    s1.g.rotation.y = Math.PI / 2;
    sit(s1, 0.285, 0.02, 0.05);
    const s2 = person(root, 'sitter2');
    s2.g.position.set(5.6, 0, 2.05);
    s2.g.rotation.y = -Math.PI / 2;
    sit(s2, 0.285, 0.02, -0.05);
    // Ciclistas por el carril bici (uno en cada sentido).
    const bikeM = [new THREE.MeshStandardMaterial({ color: '#2f5d50', roughness: 0.45, metalness: 0.4 }), new THREE.MeshStandardMaterial({ color: '#c9c3b5', roughness: 0.45, metalness: 0.3 })];
    [0, 1].forEach((lane) => {
      const g = new THREE.Group();
      root.add(g);
      const wheel = new THREE.TorusGeometry(0.2, 0.016, 6, 24);
      const wheels = [-0.33, 0.33].map((wx) => {
        const w = new THREE.Mesh(wheel, M.graphite);
        w.position.set(wx, 0.21, 0);
        g.add(w);
        return w;
      });
      const bar = (ax: number, ay: number, bx: number, by: number) => {
        const a = new THREE.Vector3(ax, ay, 0);
        const b = new THREE.Vector3(bx, by, 0);
        const ob = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, a.distanceTo(b), 6), bikeM[lane]);
        ob.position.copy(a).lerp(b, 0.5);
        ob.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
        g.add(ob);
      };
      bar(-0.33, 0.21, -0.05, 0.22);
      bar(-0.05, 0.22, 0.2, 0.42);
      bar(-0.05, 0.22, -0.1, 0.46);
      bar(-0.33, 0.21, -0.1, 0.46);
      bar(-0.1, 0.46, 0.2, 0.42);
      bar(0.2, 0.42, 0.33, 0.21);
      bar(0.2, 0.42, 0.22, 0.56);
      blk(0.02, 0.02, 0.4, M.graphite, 0.22, 0.56, 0, g);
      blk(0.12, 0.025, 0.06, M.graphite, -0.11, 0.48, 0, g);
      g.traverse((ob) => ((ob as T.Mesh).castShadow = true));
      const rider = person(g, lane ? 'cyclist2' : 'cyclist1');
      rider.g.rotation.y = Math.PI / 2;
      rider.g.position.x = -0.12;
      sit(rider, 0.5, 0.22, 0.35);
      o.crowd.reach(rider, 0, 0.22, 0.58, -0.17, 'hold');
      o.crowd.reach(rider, 1, 0.22, 0.58, 0.17, 'hold');
      g.position.z = lane ? AVE.bike[1] - 0.3 : AVE.bike[0] + 0.3;
      g.rotation.y = lane ? Math.PI : 0;
      bikes.push({ g, p: rider, wheels, lane, x: lane ? 30 : -30, v: 2.4 + lane * 0.3 });
    });
  };
  const legBase = new Map<object, number[]>();
  const updatePeople = (t: number, dt: number) => {
    for (const w of walkersL) {
      const [x, z, ry, ph] = w.f(t);
      w.p.g.position.set(x, 0.05, z);
      w.p.g.rotation.y = ry;
      if (ph >= 0) stride(w.p, ph, 0.42);
      else stride(w.p, 0, 0);
    }
    for (const d of dogs) {
      const [x, z, , ph] = d.owner.f(t);
      d.g.position.set(x + 0.55, 0.05, z + 0.45);
      d.legs.forEach((l, i) => (l.rotation.z = Math.sin(ph * 1.6 + (i % 2 ? 0 : Math.PI) + (i > 1 ? Math.PI / 2 : 0)) * 0.5));
      d.tail.rotation.x = Math.sin(t * 9) * 0.5;
      const hand = new THREE.Vector3(x + 0.18, 0.72, z + 0.12);
      const collar = new THREE.Vector3(x + 0.55 + 0.22, 0.45, z + 0.45);
      d.leash.position.copy(hand).lerp(collar, 0.5);
      d.leash.scale.y = hand.distanceTo(collar);
      d.leash.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), collar.sub(hand).normalize());
    }
    for (const b of bikes) {
      const dir = b.lane ? -1 : 1;
      b.x += dir * b.v * dt;
      if (b.x > 60) b.x = -60;
      if (b.x < -60) b.x = 60;
      b.g.position.x = b.x;
      b.wheels.forEach((w) => (w.rotation.z -= (b.v * dt) / 0.2));
      // Pedaleo: muslos y rodillas alternos sobre la pose sentada.
      let base = legBase.get(b.p);
      if (!base) legBase.set(b.p, (base = [b.p.legs[0].rotation.x, b.p.knees[0].rotation.x]));
      const ph = b.x * 2.2;
      b.p.legs.forEach((l, i) => (l.rotation.x = base![0] + Math.sin(ph + i * Math.PI) * 0.35));
      b.p.knees.forEach((kn, i) => (kn.rotation.x = base![1] + Math.max(0, Math.sin(ph + i * Math.PI + 0.6)) * 0.55));
    }
  };

  // Ventanas encendidas, farolas y faros siguen al ambiente.
  const washC = kelvin(THREE, 3000);
  o.atm.on((p) => {
    for (const f of Object.keys(mats) as Fac[]) mats[f].emissiveIntensity = p.win * (winK[f] ?? 0.7) * 1.1;
    stuccoVars.forEach((m) => (m.emissiveIntensity = p.win * 0.77));
    const n = Math.max(0, Math.min(1, (p.lamps - 0.3) / 1.1));
    (lampPools.material as T.MeshBasicMaterial).opacity = n * 0.5;
    M.wash.color.copy(washC).multiplyScalar(n * 4.5);
    (carPools.material as T.MeshBasicMaterial).opacity = n * 0.4;
    VK.head.emissiveIntensity = 0.3 + n * 3.2;
    VK.tail.emissiveIntensity = 0.2 + n * 2;
  });

  // Construcción por etapas (un trozo por fotograma): primero lo cercano, la ciudad se completa sola.
  const stages: (() => void)[] = [
    () => {
      neighbors();
      flush();
      flushProps();
    },
    () => addCars(Q.cars),
    () => Q.extras && life(),
    () => {
      grid('mid');
      flush();
      flushProps();
    },
    () => trees(),
    () => {
      towers();
      grid('far');
      buildCranes();
      flush();
      flushProps();
    },
    () => mountains(),
  ];
  // Se reconstruyen los materiales si ya existían (cambio de ambiente antes de terminar).
  let si = 0;
  const pm = new THREE.Matrix4();
  const poolS = new THREE.Vector3(3.4, 1, 1.6);
  return {
    root,
    step() {
      if (si >= stages.length) return false;
      stages[si++]();
      return true;
    },
    update(t: number, dt: number) {
      updateCars(t, dt);
      cars.forEach((c) => c.g.children.forEach((m) => (m.visible = !c.g.userData.far)));
      updatePeople(t, dt);
      if (Q.extras) updateLife(t, dt);
      // Charcos de luz delante de los coches.
      let n = 0;
      for (const c of cars) {
        if (!c.g.visible || Math.abs(c.x) > 120) continue;
        const dir = c.lane ? -1 : 1;
        carPools.setMatrixAt(n++, pm.compose(v3.set(c.x + dir * (c.len / 2 + 1.6), 0.035, c.g.position.z), q.identity(), poolS));
      }
      carPools.count = n;
      carPools.instanceMatrix.needsUpdate = true;
    },
    // Perfil gráfico en caliente: menos tráfico en equipos modestos.
    setQuality(qq: Quality) {
      const nc = QUALITY[qq].city.cars;
      cars.forEach((c, i) => (c.g.visible = i < nc));
      birds.visible = leaves.visible = QUALITY[qq].city.extras;
    },
    // Posiciones de los coches cercanos (audio de paso).
    near(x: number, z: number, n = 3) {
      return cars
        .filter((c) => c.g.visible)
        .map((c) => ({ x: c.x, z: c.g.position.z, d: Math.hypot(c.x - x, c.g.position.z - z), v: c.v }))
        .sort((a, b) => a.d - b.d)
        .slice(0, n);
    },
  };
}
export type City = ReturnType<typeof buildCity>;
