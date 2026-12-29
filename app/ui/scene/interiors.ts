import type * as T from 'three';
import { ARMS } from '../../data/projects';
import { contactShadow } from './materials';
import type { Materials } from './materials';
import { FH, size } from './architecture';
import { drawMark } from './brand3d';
import { WORDMARK } from '../brand/marks';
import { DOTA_STATS } from '../../data/dota-stats';
import type { People, Person } from './people';

type Three = typeof import('three');
type Ctx2D = CanvasRenderingContext2D;
export type InteriorCtx = {
  THREE: Three;
  M: Materials;
  anim: ((t: number) => void)[];
  RBox: new (w: number, h: number, d: number, segments?: number, radius?: number) => T.BufferGeometry;
  screen: (w: number, h: number, draw: (c: Ctx2D, t: number) => void, fps?: number) => { tex: T.CanvasTexture; mat: T.Material };
  people: People;
};

// Mesa digital de la planta LIFE//SIM: lo que Hero necesita para conectar el vídeo, el halo y la cámara.
export type LifesimTable = { screen: T.Mesh; scr: T.MeshBasicMaterial; poster: T.Texture; edge: T.MeshStandardMaterial; exposure: { value: number }; hit: T.Mesh; glass: T.Mesh; at: [number, number, number]; size: [number, number] };

// Escala: 1 unidad = 1,75 m. Cotas interiores de cada planta (coordenadas locales del grupo de la planta).
const F = 0.17; // pavimento terminado
const H = 0.42; // tablero de mesa (0,74 m)
const CEIL = FH - 0.18; // techo
const BACK = -2.065; // justo delante de la cara interior del muro trasero (-2,08)
const ROLES = ['Planner', 'Builder', 'Gameplay QA', 'Checks + e2e', 'Evaluator'];

// Interiores de las cuatro plantas. Devuelve, por planta, el grupo de detalle fino (teclados, ratones,
// tabletas, electrónica...) que solo se muestra al entrar: es el nivel de detalle alto.
export function buildInteriors(c: InteriorCtx, floors: T.Group[]) {
  const { THREE, M, anim } = c;
  let lifesim: LifesimTable | undefined;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // Geometrías compartidas (se reutilizan; lo estático se fusiona después por material).
  const cache = new Map<string, T.BufferGeometry>();
  const geo = (k: string, make: () => T.BufferGeometry) => {
    let g = cache.get(k);
    if (!g) cache.set(k, (g = make()));
    return g;
  };
  const rb = (w: number, h: number, d: number, r = 0.012) => geo(`r${w}|${h}|${d}|${r}`, () => new c.RBox(w, h, d, 2, Math.min(r, Math.min(w, h, d) * 0.45)));
  const bx = (w: number, h: number, d: number) => geo(`b${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d));
  const cy = (r0: number, r1: number, h: number, s = 16) => geo(`c${r0}|${r1}|${h}|${s}`, () => new THREE.CylinderGeometry(r0, r1, h, s));
  const pl = (w: number, h: number) => geo(`p${w}|${h}`, () => new THREE.PlaneGeometry(w, h));
  const sp = geo('sphere', () => new THREE.SphereGeometry(1, 16, 12));
  const add = (g: T.BufferGeometry, m: T.Material, p: T.Object3D, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, rz);
    o.castShadow = o.receiveShadow = true;
    p.add(o);
    return o;
  };
  const flat = (w: number, h: number, m: T.Material, p: T.Object3D, x: number, y: number, z: number, ry = 0) => {
    const o = add(pl(w, h), m, p, x, y, z, 0, ry);
    o.castShadow = false;
    return o;
  };
  const ball = (r: number, m: T.Material, p: T.Object3D, x: number, y: number, z: number) => {
    const o = add(sp, m, p, x, y, z);
    o.scale.setScalar(r);
    return o;
  };
  const grp = (p: T.Object3D, x: number, y: number, z: number, ry = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = ry;
    p.add(g);
    return g;
  };

  // Materiales.
  const S = (color: string, roughness: number, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const glows = new Map<string, T.MeshStandardMaterial>();
  const glow = (color: string, i = 2.6) => {
    const k = color + i;
    let m = glows.get(k);
    if (!m) glows.set(k, (m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: i })));
    return m;
  };
  const tint = (m: T.MeshStandardMaterial, color: string) => {
    const n = m.clone();
    n.color.set(color);
    return n;
  };
  const P = {
    black: S('#17181b', 0.5, 0.3), // acero lacado en negro satinado
    plastic: S('#23262c', 0.55),
    bezel: S('#0b0c0e', 0.3, 0.3),
    alu: S('#b9bec4', 0.3, 1),
    white: S('#ecebe7', 0.58),
    fabric: S('#3b3f46', 0.95),
    sand: S('#cfc6b6', 0.95),
    cable: S('#1a1b1f', 0.6),
    keys: S('#4a4f58', 0.6),
    oak: M.oak(1, 1),
    walnut: tint(M.oak(1, 1), '#7b5a43'),
    gold: S('#cda54e', 0.28, 1),
    brass: S('#b8894a', 0.32, 1),
    pot: S('#d9d4cb', 0.7),
  };
  const glassPart = new THREE.MeshPhysicalMaterial({ color: '#9fb3b5', transparent: true, opacity: 0.13, roughness: 0.05, envMapIntensity: 1.4, depthWrite: false, side: THREE.DoubleSide });
  const frit = new THREE.MeshStandardMaterial({ color: '#f2f2ee', transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide });
  const shadeMat = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.6, side: THREE.DoubleSide });
  const bulb = glow('#ffd2a0', 1.7);
  const bookMat = new THREE.MeshStandardMaterial({ roughness: 0.75 });

  const canvas = (w: number, h: number, draw: (x: Ctx2D, cv: HTMLCanvasElement) => void) => {
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    draw(cv.getContext('2d', { willReadFrequently: true })!, cv);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  const paper = (w: number, h: number, draw: (x: Ctx2D) => void) => new THREE.MeshStandardMaterial({ map: canvas(w, h, draw), roughness: 0.85 });
  const photo = (url: string) => {
    const t = new THREE.TextureLoader().load(url);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return M.screen(t);
  };
  const scribble = (x: Ctx2D, x0: number, y0: number, w: number, lines: number, col: string) => {
    x.fillStyle = col;
    for (let i = 0; i < lines; i++) x.fillRect(x0, y0 + i * 9, w * (0.5 + rnd() * 0.5), 3);
  };

  // ---------- Mobiliario ----------
  // Sombra de contacto bajo cada mueble (mancha precalculada, no proyecta ni recibe sombra).
  const contact = (g: T.Object3D, w: number, d: number) => {
    const m = add(geo(`contact${w.toFixed(2)}x${d.toFixed(2)}`, () => new THREE.PlaneGeometry(w, d)), contactShadow(THREE), g, 0, 0.004, 0, -Math.PI / 2);
    m.castShadow = m.receiveShadow = false;
  };
  type Style = 'office' | 'gaming' | 'design';
  const chair = (p: T.Object3D, x: number, z: number, ry: number, style: Style, seat: T.Material, accent: T.Material = seat) => {
    const g = grp(p, x, F, z, ry);
    g.name = 'silla';
    contact(g, 0.62, 0.62);
    if (style === 'design') {
      for (const [lx, lz] of [[-0.11, -0.1], [0.11, -0.1], [-0.11, 0.11], [0.11, 0.11]]) add(cy(0.009, 0.013, 0.25, 8), accent, g, lx, 0.125, lz);
      add(rb(0.27, 0.035, 0.26, 0.012), seat, g, 0, 0.26, 0);
      for (const lx of [-0.11, 0.11]) add(cy(0.008, 0.008, 0.2, 8), accent, g, lx, 0.37, -0.12);
      add(rb(0.27, 0.11, 0.025, 0.01), seat, g, 0, 0.47, -0.125, -0.12);
      return g;
    }
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      add(bx(0.17, 0.018, 0.026), P.black, g, Math.sin(a) * 0.085, 0.045, Math.cos(a) * 0.085, 0, a - Math.PI / 2);
      ball(0.02, P.plastic, g, Math.sin(a) * 0.165, 0.02, Math.cos(a) * 0.165);
    }
    add(cy(0.016, 0.016, 0.17), M.steel, g, 0, 0.13, 0);
    add(rb(0.1, 0.03, 0.12, 0.01), P.black, g, 0, 0.215, 0);
    add(rb(0.28, 0.055, 0.27, 0.022), seat, g, 0, 0.255, 0.01);
    const tall = style === 'gaming';
    const bh = tall ? 0.44 : 0.3;
    add(bx(0.04, 0.14, 0.02), P.black, g, 0, 0.29, -0.14);
    add(rb(tall ? 0.28 : 0.25, bh, tall ? 0.06 : 0.035, 0.03), seat, g, 0, 0.3 + bh / 2, -0.15, -0.1);
    if (tall) {
      for (const s of [-1, 1]) add(bx(0.03, bh - 0.06, 0.064), accent, g, s * 0.1, 0.3 + bh / 2, -0.15, -0.1);
      add(rb(0.15, 0.06, 0.04, 0.02), accent, g, 0, 0.3 + bh - 0.07, -0.105, -0.1);
    }
    for (const s of [-1, 1]) {
      add(bx(0.02, 0.12, 0.025), P.black, g, s * 0.15, 0.33, -0.02);
      add(rb(0.05, 0.022, 0.17, 0.01), P.plastic, g, s * 0.15, 0.4, 0);
    }
    return g;
  };
  // Persona sentada: misma posición y orientación que la silla; la pelvis sobre el asiento (cota local del asiento:
  // 0,2825 en sillas de oficina y competición, 0,2775 en las de diseño, 0,24 en los sofás) y los pies en el suelo.
  const sit = (p: T.Object3D, x: number, z: number, ry: number, id: string, seat = 0.2825, lean = 0) => {
    const q = c.people.person(p, id);
    q.g.position.set(x, 0, z);
    q.g.rotation.y = ry;
    c.people.sit(q, F + seat, F, lean);
    return q;
  };
  const stand = (p: T.Object3D, x: number, z: number, ry: number, id: string) => {
    const q = c.people.person(p, id);
    q.g.position.set(x, 0, z);
    q.g.rotation.y = ry;
    c.people.stand(q, F - 0.003); // las suelas, justo sobre el pavimento
    return q;
  };
  // Manos en el puesto: izquierda en el teclado y derecha en el ratón (o ambas en el teclado); mirada a la pantalla.
  const deskHands = (q: Person, kb: [number, number], ms: [number, number] | null, top = F + H, look?: [number, number, number]) => {
    const ry = q.g.rotation.y;
    const lx = Math.cos(ry), lz = -Math.sin(ry); // eje +x propio (izquierda de la persona) en coordenadas de la planta
    const bx0 = Math.sin(ry) * 0.035, bz0 = Math.cos(ry) * 0.035; // un poco hacia la persona
    const y = top + 0.034;
    c.people.reach(q, 1, kb[0] + lx * 0.045 + bx0, y, kb[1] + lz * 0.045 + bz0, 'key');
    if (ms) c.people.reach(q, 0, ms[0] + bx0 * 0.4, y - 0.004, ms[1] + bz0 * 0.4, 'mouse');
    else c.people.reach(q, 0, kb[0] - lx * 0.045 + bx0, y, kb[1] - lz * 0.045 + bz0, 'key');
    if (look) c.people.lookAt(q, ...look);
  };

  // Mesa: tablero, patas en T, travesaño, faldón y bandeja de cables opcionales. El usuario se sienta en +z.
  const desk = (p: T.Object3D, x: number, z: number, ry: number, w: number, d: number, top: T.Material, frame: T.Material, o: { tray?: boolean; modesty?: T.Material; legs?: number[] } = {}) => {
    const g = grp(p, x, F, z, ry);
    contact(g, w * 0.98, d * 0.95);
    add(rb(w, 0.026, d, 0.008), top, g, 0, H - 0.013, 0);
    for (const lx of [-(w / 2 - 0.08), w / 2 - 0.08, ...(o.legs ?? [])]) {
      add(bx(0.04, H - 0.05, 0.04), frame, g, lx, (H - 0.05) / 2 + 0.012, 0);
      add(bx(0.05, 0.024, d - 0.04), frame, g, lx, 0.012, 0);
      add(bx(0.04, 0.022, d - 0.08), frame, g, lx, H - 0.037, 0);
    }
    add(bx(w - 0.16, 0.03, 0.03), frame, g, 0, H - 0.045, -d / 2 + 0.07);
    if (o.modesty) add(bx(w - 0.2, 0.18, 0.014), o.modesty, g, 0, H - 0.16, -d / 2 + 0.04);
    if (o.tray) {
      add(bx(w - 0.34, 0.022, 0.07), P.black, g, 0, H - 0.085, -d / 2 + 0.1);
      add(cy(0.009, 0.009, w - 0.36, 6), P.cable, g, 0, H - 0.068, -d / 2 + 0.1, 0, 0, Math.PI / 2);
      add(cy(0.013, 0.013, H - 0.1, 8), P.cable, g, -w / 2 + 0.14, (H - 0.1) / 2, -d / 2 + 0.1);
    }
    return g;
  };
  // Monitor: peana, brazo, marco y panel. y es la cota del tablero.
  const monitor = (p: T.Object3D, x: number, y: number, z: number, ry: number, w: number, h: number, scr: T.Material, vertical = false) => {
    const g = grp(p, x, y, z, ry);
    const [a, b] = vertical ? [h, w] : [w, h];
    add(rb(0.12, 0.01, 0.085, 0.004), P.black, g, 0, 0.005, 0);
    const neck = 0.06 + b * 0.3;
    add(bx(0.028, neck, 0.014), P.black, g, 0, neck / 2, -0.03);
    const cyc = 0.05 + b / 2;
    add(rb(a + 0.012, b + 0.012, 0.016, 0.004), P.bezel, g, 0, cyc, -0.014);
    flat(a, b, scr, g, 0, cyc, -0.0055);
    return g;
  };
  // Aspas de ventilador: una malla por ventilador (5 palas en una sola geometría) que gira despacio.
  const fans: T.Mesh[] = [];
  const blades = (r: number) => geo('blades' + r, () => {
    const s = new THREE.Shape();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      s.moveTo(Math.cos(a) * r * 0.25, Math.sin(a) * r * 0.25);
      s.quadraticCurveTo(Math.cos(a + 0.5) * r * 1.05, Math.sin(a + 0.5) * r * 1.05, Math.cos(a + 0.9) * r * 0.85, Math.sin(a + 0.9) * r * 0.85);
      s.lineTo(Math.cos(a + 0.45) * r * 0.25, Math.sin(a + 0.45) * r * 0.25);
    }
    return new THREE.ShapeGeometry(s, 3);
  });
  const fan = (r: number, m: T.Material, p: T.Object3D, x: number, y: number, z: number, ry: number) => {
    const o = add(blades(r), m, p, x, y, z, 0, ry);
    o.castShadow = false;
    fans.push(o);
  };
  anim.push((t) => fans.forEach((f, i) => (f.rotation.z = t * (2.4 + (i % 3) * 0.4))));
  // Torre de PC: rejillas frontales y ventiladores con luz en el lateral acristalado.
  const pc = (p: T.Object3D, x: number, z: number, ry: number, fanColor: string, y = F) => {
    const g = grp(p, x, y, z, ry);
    add(rb(0.11, 0.25, 0.25, 0.008), P.black, g, 0, 0.125, 0);
    add(bx(0.004, 0.2, 0.2), M.darkGlass, g, 0.055, 0.135, -0.005);
    const ring = geo('fan', () => new THREE.TorusGeometry(0.028, 0.005, 6, 20));
    for (const [fy, fz] of [[0.18, 0.06], [0.09, 0.06], [0.18, -0.06]]) {
      add(ring, glow(fanColor), g, 0.059, fy, fz, 0, Math.PI / 2);
      fan(0.024, P.black, g, 0.054, fy, fz, Math.PI / 2);
    }
    add(bx(0.004, 0.018, 0.14), glow(fanColor, 1.6), g, 0.058, 0.07, -0.05);
    for (let i = 0; i < 6; i++) add(bx(0.075, 0.005, 0.004), P.plastic, g, 0, 0.05 + i * 0.03, 0.126);
    return g;
  };
  const keyboard = (p: T.Object3D, x: number, z: number, ry: number, w = 0.24) => {
    const g = grp(p, x, F + H, z, ry);
    add(rb(w, 0.012, 0.08, 0.004), P.plastic, g, 0, 0.006, 0);
    for (let r = 0; r < 4; r++) add(bx(w - 0.02, 0.004, 0.012), P.keys, g, 0, 0.014, -0.027 + r * 0.018);
    return g;
  };
  const mouse = (p: T.Object3D, x: number, z: number) => add(rb(0.032, 0.014, 0.055, 0.012), P.plastic, p, x, F + H + 0.007, z);
  const tablet = (p: T.Object3D, x: number, z: number, ry: number) => {
    const g = grp(p, x, F + H, z, ry);
    add(rb(0.2, 0.008, 0.13, 0.004), P.black, g, 0, 0.004, 0);
    flat(0.15, 0.09, P.keys, g, 0, 0.0085, 0).rotation.x = -Math.PI / 2;
    add(cy(0.004, 0.003, 0.11, 6), P.white, g, 0.06, 0.012, 0.075, 0, 0, Math.PI / 2);
    return g;
  };
  const mug = (p: T.Object3D, x: number, z: number, m: T.Material = P.white) => add(cy(0.02, 0.018, 0.045, 12), m, p, x, F + H + 0.022, z);
  const laptop = (p: T.Object3D, x: number, z: number, ry: number, scr: T.Material) => {
    const g = grp(p, x, F + H, z, ry);
    add(rb(0.2, 0.01, 0.14, 0.004), P.alu, g, 0, 0.005, 0);
    const lid = grp(g, 0, 0.01, -0.07, 0);
    lid.rotation.x = -0.25;
    add(rb(0.2, 0.13, 0.006, 0.003), P.alu, lid, 0, 0.065, 0);
    flat(0.18, 0.11, scr, lid, 0, 0.066, 0.0035);
    return g;
  };

  // Sofá: base, cojines de asiento y respaldo, brazos redondeados y patas.
  const sofa = (p: T.Object3D, x: number, z: number, ry: number, w: number, fab: T.Material, accent: T.Material) => {
    const g = grp(p, x, F, z, ry);
    g.name = 'sofá';
    const d = 0.5;
    contact(g, w + 0.14, d + 0.16);
    add(rb(w, 0.12, d, 0.02), fab, g, 0, 0.1, 0);
    for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(cy(0.012, 0.009, 0.04, 8), P.walnut, g, lx * (w / 2 - 0.05), 0.02, lz * (d / 2 - 0.05));
    const n = w > 1 ? 3 : w > 0.7 ? 2 : 1;
    const cw = (w - 0.18) / n;
    for (let i = 0; i < n; i++) {
      const cx = -w / 2 + 0.09 + cw * (i + 0.5);
      add(rb(cw - 0.01, 0.08, d - 0.12, 0.03), fab, g, cx, 0.2, 0.045);
      add(rb(cw - 0.01, 0.2, 0.09, 0.04), fab, g, cx, 0.33, -d / 2 + 0.1, -0.12);
    }
    for (const s of [-1, 1]) add(rb(0.09, 0.24, d, 0.04), fab, g, s * (w / 2 - 0.045), 0.2, 0);
    add(rb(w, 0.28, 0.06, 0.02), fab, g, 0, 0.3, -d / 2 + 0.03);
    add(rb(0.14, 0.13, 0.05, 0.04), accent, g, -w / 2 + 0.2, 0.31, -d / 2 + 0.16, -0.3, 0.3);
    return g;
  };

  // Estantería con libros instanciados (una sola llamada de dibujo por estantería).
  const shelf = (p: T.Object3D, x: number, z: number, ry: number, w: number, h: number, d: number, rows: number, cols: number, frame: T.Material, board: T.Material, pal: string[]) => {
    const g = grp(p, x, F, z, ry);
    const divs: number[] = [];
    for (let i = 0; i <= cols; i++) {
      const dx = -w / 2 + (i * w) / cols;
      divs.push(dx);
      add(bx(0.025, h, d), frame, g, dx, h / 2, 0);
    }
    const gap = (h - 0.06) / rows;
    for (let r = 0; r <= rows; r++) add(bx(w, 0.022, d), board, g, 0, 0.03 + r * gap, 0);
    flat(w, h, frame, g, 0, h / 2, -d / 2 + 0.004);
    const mats: T.Matrix4[] = [];
    const cols2: string[] = [];
    const q = new THREE.Quaternion();
    for (let r = 0; r < rows; r++) {
      const y0 = 0.041 + r * gap;
      let bp = -w / 2 + 0.025;
      while (bp < w / 2 - 0.04) {
        const t = 0.014 + rnd() * 0.022;
        const next = divs.find((v) => v > bp - 0.001) ?? w / 2;
        if (bp + t > next - 0.015) {
          bp = next + 0.016;
          continue;
        }
        if (rnd() < 0.07) {
          bp += 0.05 + rnd() * 0.05;
          continue;
        }
        const hh = Math.min(gap - 0.03, 0.1 + rnd() * 0.08);
        const dd = d * (0.62 + rnd() * 0.22);
        mats.push(new THREE.Matrix4().compose(new THREE.Vector3(bp + t / 2, y0 + hh / 2, -d / 2 + dd / 2 + 0.012), q, new THREE.Vector3(t, hh, dd)));
        cols2.push(pal[Math.floor(rnd() * pal.length)]);
        bp += t + 0.002;
      }
    }
    const inst = new THREE.InstancedMesh(bx(1, 1, 1), bookMat, mats.length);
    mats.forEach((m, i) => {
      inst.setMatrixAt(i, m);
      inst.setColorAt(i, new THREE.Color(cols2[i]));
    });
    inst.receiveShadow = true;
    g.add(inst);
    return g;
  };
  const plant = (p: T.Object3D, x: number, z: number, s = 1, pot: T.Material = P.pot) => {
    const g = grp(p, x, F, z, rnd() * 6);
    g.name = 'planta';
    g.scale.setScalar(s);
    add(cy(0.1, 0.075, 0.22, 20), pot, g, 0, 0.11, 0);
    add(cy(0.092, 0.092, 0.01, 20), M.soil, g, 0, 0.215, 0);
    add(cy(0.008, 0.012, 0.5, 6), M.bark, g, 0, 0.46, 0);
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4;
      const yy = 0.32 + (i / 16) * 0.46;
      const r = 0.05 + (1 - i / 16) * 0.07;
      const leaf = add(sp, M.leaf[i % 5], g, Math.cos(a) * r, yy, Math.sin(a) * r, 0, -a, 0.45);
      leaf.scale.set(0.075, 0.02, 0.05);
    }
    return g;
  };
  const pendant = (p: T.Object3D, x: number, z: number, y: number, shade: T.Material) => {
    add(cy(0.003, 0.003, CEIL - y - 0.06, 4), P.black, p, x, (CEIL + y + 0.06) / 2, z);
    add(geo('shade', () => new THREE.CylinderGeometry(0.025, 0.12, 0.12, 24, 1, true)), shade, p, x, y, z);
    ball(0.028, bulb, p, x, y - 0.035, z);
  };
  // Lámpara de pie en arco: peana, mástil, arco y pantalla con su bombilla.
  const arcLamp = (p: T.Object3D, x: number, z: number, ry: number) => {
    const g = grp(p, x, F, z, ry);
    add(cy(0.08, 0.085, 0.025, 24), P.white, g, 0, 0.0125, 0);
    add(cy(0.008, 0.008, 1.2, 8), M.steel, g, 0, 0.62, 0);
    add(geo('arc', () => new THREE.TorusGeometry(0.33, 0.008, 6, 32, Math.PI)), M.steel, g, 0.33, 1.22, 0);
    add(geo('dome', () => new THREE.SphereGeometry(0.11, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2)), shadeMat('#1c1d20'), g, 0.66, 1.12, 0);
    ball(0.03, bulb, g, 0.66, 1.1, 0);
    return g;
  };
  const deskLamp = (p: T.Object3D, x: number, z: number, ry: number) => {
    const g = grp(p, x, F + H, z, ry);
    add(cy(0.04, 0.045, 0.012, 16), P.black, g, 0, 0.006, 0);
    add(cy(0.006, 0.006, 0.22, 6), P.black, g, 0.04, 0.11, 0, 0, 0, -0.35);
    add(cy(0.006, 0.006, 0.18, 6), P.black, g, 0.14, 0.24, 0, 0, 0, 1.0);
    add(geo('dlh', () => new THREE.CylinderGeometry(0.018, 0.045, 0.07, 16, 1, true)), shadeMat('#1c1d20'), g, 0.21, 0.25, 0, 0, 0, 0.5);
    ball(0.016, bulb, g, 0.21, 0.235, 0);
    return g;
  };
  // Rack de servidores: armario, unidades con LED, puerta con tirador y salida de cables.
  const rack = (p: T.Object3D, x: number, z: number, ry: number, leds: T.Material) => {
    const g = grp(p, x, F, z, ry);
    add(rb(0.34, 1.15, 0.5, 0.01), P.black, g, 0, 0.575, 0);
    flat(0.28, 1.02, leds, g, 0, 0.6, 0.252);
    for (const yy of [0.07, 1.13]) add(bx(0.32, 0.03, 0.01), P.alu, g, 0, yy, 0.255);
    add(bx(0.012, 0.14, 0.014), P.alu, g, 0.15, 0.62, 0.262);
    for (let i = 0; i < 4; i++) add(bx(0.26, 0.006, 0.03), P.plastic, g, 0, 1.152, -0.15 + i * 0.1);
    return g;
  };
  // Climatizador de precisión: carcasa clara, rejillas y pantalla de control.
  const cooler = (p: T.Object3D, x: number, z: number, ry: number, screenMat: T.Material) => {
    const g = grp(p, x, F, z, ry);
    add(rb(0.42, 1.2, 0.5, 0.012), S('#d5d8dc', 0.5, 0.2), g, 0, 0.6, 0);
    for (let i = 0; i < 9; i++) add(bx(0.34, 0.012, 0.012), P.plastic, g, 0, 0.12 + i * 0.045, 0.252);
    for (let i = 0; i < 2; i++) {
      add(geo('cfan', () => new THREE.TorusGeometry(0.07, 0.01, 6, 24)), P.plastic, g, -0.09 + i * 0.18, 0.88, 0.252);
      fan(0.062, P.plastic, g, -0.09 + i * 0.18, 0.88, 0.249, 0);
    }
    flat(0.12, 0.07, screenMat, g, 0, 1.08, 0.253);
    return g;
  };
  // Mampara de vidrio con perfiles de aluminio y banda serigrafiada a la altura de los ojos.
  const partition = (p: T.Object3D, x0: number, z0: number, x1: number, z1: number, y0 = 0) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const g = grp(p, (x0 + x1) / 2, F + y0, (z0 + z1) / 2, -Math.atan2(z1 - z0, x1 - x0));
    g.name = 'cristal';
    const h = CEIL - F - y0;
    const pane = add(pl(len, h), glassPart, g, 0, h / 2, 0);
    pane.castShadow = false;
    if (!y0) flat(len, 0.05, frit, g, 0, 0.82, 0.001);
    add(bx(len, 0.03, 0.04), P.alu, g, 0, h - 0.015, 0);
    add(bx(len, 0.04, 0.045), P.alu, g, 0, y0 ? 0.015 : 0.02, 0);
    for (const s of [-1, 1]) add(bx(0.03, h, 0.045), P.alu, g, (s * len) / 2, h / 2, 0);
  };
  const framed = (p: T.Object3D, x: number, y: number, z: number, ry: number, w: number, h: number, m: T.Material, frame: T.Material = P.alu) => {
    const g = grp(p, x, y, z, ry);
    add(rb(w + 0.03, h + 0.03, 0.02, 0.006), frame, g, 0, 0, 0);
    flat(w, h, m, g, 0, 0, 0.0105);
    return g;
  };
  const stool = (p: T.Object3D, x: number, z: number) => {
    const g = grp(p, x, F, z);
    contact(g, 0.36, 0.36);
    add(cy(0.11, 0.1, 0.03, 20), P.walnut, g, 0, 0.4, 0);
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      add(cy(0.008, 0.01, 0.4, 6), P.black, g, Math.sin(a) * 0.07, 0.2, Math.cos(a) * 0.07, Math.cos(a) * 0.18, 0, -Math.sin(a) * 0.18);
    }
    add(geo('ring', () => new THREE.TorusGeometry(0.085, 0.006, 6, 24)), P.black, g, 0, 0.15, 0, Math.PI / 2);
    return g;
  };

  const details = floors.map((g) => {
    const d = new THREE.Group();
    g.add(d);
    return d;
  });

  // ====================== PLANTA B · LIFE//SIM: estudio de simulación urbana ======================
  {
    const g = floors[0];
    const det = details[0];
    const { W, D } = size(0);
    add(bx(W - 0.2, 0.03, D - 0.2), M.oak(W - 0.2, D - 0.2, true), g, 0, 0.155, 0);
    const green = S('#3d8a57', 0.55);
    const greenFab = S('#2f4a3a', 0.95);

    // Recepción: mostrador de roble con canto verde y el logotipo en el muro de hormigón.
    add(rb(0.32, 0.58, 1.0, 0.02), P.oak, g, -2.55, F + 0.29, 1.0);
    add(rb(0.36, 0.025, 1.05, 0.008), M.graphite, g, -2.55, F + 0.592, 1.0);
    add(bx(0.006, 0.02, 0.94), glow('#3fbf6f', 2.4), g, -2.388, F + 0.1, 1.0);
    add(rb(0.03, 0.5, 1.7, 0.01), P.oak, g, -W / 2 + 0.135, 1.25, 1.0);
    flat(1.5, 0.375, M.sign('LIFE//SIM', '#3fbf6f', 4, 1.3), g, -W / 2 + 0.152, 1.25, 1.0, Math.PI / 2);
    monitor(g, -2.62, F + 0.605, 0.75, -Math.PI / 2 + 0.3, 0.22, 0.13, photo('/img/lifesim/shot-noche.webp'));
    const recep = stand(g, -2.95, 1.05, Math.PI / 2, 'ls-front');
    c.people.reach(recep, 1, -2.66, F + 0.628, 0.95, 'rest');
    c.people.reach(recep, 0, -2.67, F + 0.628, 1.16, 'rest');
    c.people.lookAt(recep, -2.62, F + 0.68, 0.75);

    // Mesa digital de LIFE//SIM: tablero de aluminio anodizado negro con una pantalla 16:9 que ocupa casi toda la
    // superficie y muestra gameplay real grabado del juego (Hero carga el vídeo al pedirlo; aquí, el póster real).
    const mt = grp(g, 0.1, F, 0.55);
    const TW = 1.86;
    const TD = 1.08;
    const TOP = 0.5; // cota del cristal (0,88 m): mesa de trabajo de pie
    const SW = 1.74;
    const SH = (SW * 9) / 16;
    const ano = S('#151619', 0.38, 0.85);
    add(rb(TW, 0.045, TD, 0.014), ano, mt, 0, TOP - 0.0225, 0); // marco con cantos achaflanados
    add(rb(TW - 0.04, 0.09, TD - 0.06, 0.01), P.black, mt, 0, TOP - 0.09, 0); // cuerpo: electrónica y ventilación
    for (const s of [-1, 1]) add(bx(TW - 0.1, 0.026, 0.018), P.walnut, mt, 0, TOP - 0.06, s * (TD / 2 - 0.035)); // cantos de nogal
    // Estructura: patas de acero en marco cerrado, travesaño bajo y canaleta con el cableado recogido.
    for (const lx of [-(TW / 2 - 0.12), TW / 2 - 0.12]) {
      for (const lz of [-(TD / 2 - 0.1), TD / 2 - 0.1]) add(bx(0.045, TOP - 0.135, 0.045), M.steel, mt, lx, (TOP - 0.135) / 2, lz);
      add(bx(0.05, 0.03, TD - 0.16), M.steel, mt, lx, 0.1, 0);
    }
    add(bx(TW - 0.28, 0.03, 0.04), M.steel, mt, 0, 0.1, 0);
    add(bx(TW - 0.5, 0.02, 0.08), P.black, mt, 0, TOP - 0.15, -0.2); // bandeja de cables
    add(cy(0.012, 0.012, TOP - 0.17, 8), P.cable, mt, -(TW / 2 - 0.15), (TOP - 0.17) / 2, -(TD / 2 - 0.13));
    add(rb(0.09, 0.012, 0.06, 0.004), P.black, mt, -(TW / 2 - 0.15), 0.006, -(TD / 2 - 0.13)); // caja de suelo
    // Frente: rejilla de ventilación, piloto de estado y el logotipo grabado en el canto.
    for (let i = 0; i < 14; i++) add(bx(0.012, 0.03, 0.004), P.bezel, mt, 0.42 + i * 0.024, TOP - 0.09, TD / 2 - 0.028);
    add(bx(0.014, 0.006, 0.004), glow('#3fbf6f', 2.4), mt, TW / 2 - 0.2, TOP - 0.09, TD / 2 - 0.028);
    const engraved = canvas(512, 64, (x) => {
      x.fillStyle = '#121316';
      x.fillRect(0, 0, 512, 64);
      drawMark(x, WORDMARK, 8, 16, 32, '#3a3c41');
    });
    flat(0.48, 0.06, new THREE.MeshStandardMaterial({ map: engraved, roughness: 0.5, metalness: 0.6 }), mt, -0.5, TOP - 0.09, TD / 2 - 0.0295);
    // Pantalla: material sin luces ni tone mapping de la escena (compensa el ACES del postproceso) para que el color
    // del juego no cambie con la luz de la sala. Filtro nearest al ampliar: el pixel art queda nítido.
    const exposure = { value: 1 };
    // Póster y vídeo se suben tal cual (sin espacio de color) y el shader decodifica el sRGB: así los dos se ven
    // igual, sea cual sea la vía de subida del vídeo.
    const tex = (t: T.Texture) => {
      t.colorSpace = THREE.NoColorSpace;
      t.minFilter = THREE.LinearFilter;
      t.magFilter = THREE.NearestFilter;
      t.generateMipmaps = false;
      return t;
    };
    const poster = tex(new THREE.TextureLoader().load('/img/lifesim/gp-poster.webp'));
    const scr = new THREE.MeshBasicMaterial({ map: poster });
    scr.onBeforeCompile = (s) => {
      s.uniforms.uExp = exposure;
      s.fragmentShader = 'uniform float uExp;\n' + s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `{ const mat3 I = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
          const mat3 O = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
          vec3 e = clamp(outgoingLight, 0.0, 1.0);
          e = mix(pow((e + 0.055) / 1.055, vec3(2.4)), e / 12.92, step(e, vec3(0.04045)));
          vec3 c = clamp(inverse(O) * e, 0.0, 0.88);
          vec3 A = 0.983729 * c - 1.0, B = 0.4329510 * c - 0.0245786, C = 0.238081 * c + 0.000090537;
          c = (-B - sqrt(max(B * B - 4.0 * A * C, 0.0))) / (2.0 * A);
          outgoingLight = max(inverse(I) * c, 0.0) * 0.6 / uExp; }
        #include <opaque_fragment>`,
      );
    };
    const screen = add(pl(SW, SH), scr, mt, 0, TOP + 0.0005, 0, -Math.PI / 2);
    screen.castShadow = screen.receiveShadow = false;
    // Cristal antirreflejos: mate, casi invisible; solo matiza el brillo del entorno (se retira al presentar).
    const ag = add(pl(TW - 0.04, TD - 0.04), new THREE.MeshPhysicalMaterial({ color: '#0d0f12', transparent: true, opacity: 0.035, roughness: 0.75, envMapIntensity: 0.2, depthWrite: false }), mt, 0, TOP + 0.002, 0, -Math.PI / 2);
    ag.castShadow = false;
    // Halo del perímetro (hover): apagado hasta que el visitante pasa por encima.
    const edge = new THREE.MeshStandardMaterial({ color: '#0b0c0e', emissive: '#3fbf6f', emissiveIntensity: 0 });
    for (const s of [-1, 1]) {
      add(bx(SW + 0.016, 0.003, 0.006), edge, mt, 0, TOP + 0.0015, s * (SH / 2 + 0.008)).castShadow = false;
      add(bx(0.006, 0.003, SH + 0.022), edge, mt, s * (SW / 2 + 0.008), TOP + 0.0015, 0).castShadow = false;
    }
    // Zona de clic: no se dibuja (tampoco entra en la fusión estática), solo recibe el rayo.
    const hit = add(bx(TW, 0.12, TD), P.black, mt, 0, TOP - 0.05, 0);
    hit.visible = false;
    lifesim = { screen, scr, poster, edge, exposure, hit, glass: ag, at: [0.1, F + TOP + 0.002, 0.55], size: [SW, SH] };
    const viewers = [stand(g, -0.5, 1.45, Math.PI, 'ls-view1'), stand(g, 0.85, -0.32, 0, 'ls-view2')];
    // Dos desarrolladores analizan la simulación: observan, se inclinan, señalan zonas de la mesa y lo comentan.
    const lsY = F + TOP + 0.004;
    c.people.duo(
      { p: viewers[1], gaze: [[0.55, lsY, 0.3], [0.3, lsY, 0.45], [0.75, lsY, 0.7], [0.1, lsY, 0.2], [0.6, lsY, 0.85]], points: [[0.5, lsY, 0.55], [0.75, lsY, 0.75], [0.3, lsY, 0.4], [0.95, lsY, 0.5]] },
      { p: viewers[0], gaze: [[0.0, lsY, 0.75], [-0.3, lsY, 0.6], [0.25, lsY, 0.9], [-0.55, lsY, 0.85], [0.4, lsY, 0.5]], points: [[-0.4, lsY, 0.6], [-0.1, lsY, 0.75], [-0.75, lsY, 0.7], [0.1, lsY, 0.9]] },
    );

    // Puestos de desarrollo: monitores con capturas reales del juego (Vallesco, metro, interiores), torres, tabletas.
    const shots = ['/img/lifesim/shot-vallesco.webp', '/img/lifesim/shot-metro.webp', '/img/lifesim/shot-interior.webp'].map(photo);
    // Las capturas son 16:9 y el monitor 0,5 × 0,21: se recortan arriba y abajo (cover) en vez de achatarse.
    shots.forEach((m) => {
      const t = (m as T.MeshStandardMaterial).emissiveMap!;
      t.repeat.set(1, (0.21 / 0.5) * (16 / 9));
      t.offset.set(0, (1 - t.repeat.y) / 2);
    });
    const devs: Person[] = [];
    [-1.65, -0.45, 0.75].forEach((x, i) => {
      const dg = desk(g, x, -1.8, 0, 1.05, 0.48, P.oak, P.black, { tray: true });
      monitor(dg, 0, H, -0.12, 0, 0.5, 0.21, shots[i]);
      keyboard(det, x - 0.06, -1.7, 0);
      mouse(det, x + 0.14, -1.68);
      tablet(det, x + 0.34, -1.72, -0.2);
      mug(det, x - 0.38, -1.86);
      pc(g, x + 0.6, -1.87, 0, '#3fbf6f');
      chair(g, x, -1.355, Math.PI, 'office', greenFab);
      if (i !== 1) {
        const q = sit(g, x, -1.355, Math.PI, ['ls-dev1', 'ls-dev2'][devs.length], 0.2825, -0.04);
        deskHands(q, [x - 0.06, -1.7], [x + 0.14, -1.68], F + H, [x, F + H + 0.15, -1.92]);
        devs.push(q);
      }
    });
    // Tablero de planificación, bocetos de personajes y plano de la ciudad sobre los puestos.
    const kanban = paper(512, 288, (x) => {
      x.fillStyle = '#f7f6f2';
      x.fillRect(0, 0, 512, 288);
      ['IDEAS', 'EN CURSO', 'HECHO'].forEach((h, i) => {
        x.fillStyle = '#1d2433';
        x.font = 'bold 20px system-ui, sans-serif';
        x.fillText(h, 14 + i * 170, 30);
        if (i) x.fillRect(i * 170, 12, 2, 264);
        for (let k = 0; k < 4 - i; k++) {
          const col = ['#ffd166', '#9ee6a8', '#8ecae6', '#f4a6a6'][(i + k) % 4];
          x.fillStyle = col;
          x.fillRect(16 + i * 170 + (k % 2) * 76, 48 + Math.floor(k / 2) * 82, 68, 68);
          scribble(x, 24 + i * 170 + (k % 2) * 76, 62 + Math.floor(k / 2) * 82, 50, 4, 'rgba(29,36,51,.55)');
        }
      });
    });
    const sketchTex = canvas(512, 288, (x, cv) => {
      const drawAll = (img?: HTMLImageElement) => {
        x.fillStyle = '#b48d5f';
        x.fillRect(0, 0, 512, 288);
        [[20, 22, -0.04], [190, 16, 0.03], [350, 26, -0.02]].forEach(([px, py, r], i) => {
          x.save();
          x.translate(px + 70, py + 120);
          x.rotate(r);
          x.fillStyle = '#fbf8f1';
          x.fillRect(-70, -110, 140, 230);
          if (i === 1 && img) x.drawImage(img, -55, -100, 110, 190);
          else {
            x.strokeStyle = '#4a4a4a';
            x.lineWidth = 2;
            x.beginPath();
            x.arc(0, -60, 18, 0, Math.PI * 2);
            x.moveTo(0, -42);
            x.lineTo(0, 20);
            x.moveTo(-30, -20);
            x.lineTo(30, -24);
            x.moveTo(0, 20);
            x.lineTo(-20, 80);
            x.moveTo(0, 20);
            x.lineTo(22, 80);
            x.stroke();
          }
          x.fillStyle = '#d64545';
          x.beginPath();
          x.arc(0, -104, 5, 0, Math.PI * 2);
          x.fill();
          x.restore();
        });
        if (img) (cv as HTMLCanvasElement & { tex?: T.Texture }).tex!.needsUpdate = true;
      };
      drawAll();
      const img = new Image();
      img.onload = () => drawAll(img);
      img.src = '/lifesim/assets/sara-hd-CoLjlrwR.png';
    });
    (sketchTex.image as HTMLCanvasElement & { tex?: T.Texture }).tex = sketchTex;
    const mapPaper = paper(512, 288, (x) => {
      x.fillStyle = '#efe8d8';
      x.fillRect(0, 0, 512, 288);
      x.strokeStyle = '#9fc0d4';
      x.lineWidth = 16;
      x.beginPath();
      x.moveTo(0, 250);
      x.bezierCurveTo(160, 220, 340, 290, 512, 240);
      x.stroke();
      x.strokeStyle = '#b9b2a2';
      x.lineWidth = 5;
      x.beginPath();
      for (let i = 0; i < 9; i++) {
        x.moveTo(30 + i * 56, 20);
        x.lineTo(20 + i * 58, 230);
      }
      for (let j = 0; j < 5; j++) {
        x.moveTo(0, 30 + j * 46);
        x.lineTo(512, 40 + j * 44);
      }
      x.stroke();
      ['#e76f51', '#2a9d8f'].forEach((col, i) => {
        x.strokeStyle = col;
        x.lineWidth = 6;
        x.beginPath();
        x.moveTo(40, 60 + i * 110);
        x.lineTo(250, 110 + i * 40);
        x.lineTo(470, 70 + i * 120);
        x.stroke();
      });
      x.fillStyle = '#1d2433';
      x.font = 'bold 26px system-ui, sans-serif';
      x.fillText('VALLESCO', 24, 276);
    });
    framed(g, -1.65, 1.3, BACK, 0, 0.9, 0.5, kanban);
    framed(g, -0.45, 1.3, BACK, 0, 0.9, 0.5, new THREE.MeshStandardMaterial({ map: sketchTex, roughness: 0.9 }), M.graphite);
    framed(g, 0.75, 1.3, BACK, 0, 0.9, 0.5, mapPaper);

    // Biblioteca de arquitectura y videojuegos, zona de reuniones creativas y plantas.
    shelf(g, 2.35, -1.92, 0, 1.3, 1.35, 0.3, 4, 2, P.black, P.oak, ['#2f4a3a', '#d9d4c8', '#b5653f', '#1d2433', '#e9c46a', '#8fb3c9', '#6b4a3a']);
    const tc = grp(g, 2.25, F, -0.55);
    add(cy(0.38, 0.38, 0.026, 40), P.oak, tc, 0, H - 0.013, 0);
    add(cy(0.03, 0.03, H - 0.04, 12), P.black, tc, 0, H / 2, 0);
    add(cy(0.17, 0.19, 0.02, 24), P.black, tc, 0, 0.01, 0);
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      chair(g, 2.25 + Math.sin(a) * 0.52, -0.55 + Math.cos(a) * 0.52, a + Math.PI, 'design', green, P.black);
    }
    add(rb(0.21, 0.004, 0.15, 0.002), S('#fbf8f1', 0.9), det, 2.15, F + H + 0.003, -0.5);
    tablet(det, 2.38, -0.66, 0.6);
    // Antes en una tumbona de la terraza, junto al borde de la fachada: ahora revisa la tableta en la mesa redonda
    // (silla del cuadrante (+x, -z), orientada al centro de la mesa).
    const reader = sit(g, 2.25 + Math.SQRT1_2 * 0.52, -0.55 - Math.SQRT1_2 * 0.52, (3 * Math.PI) / 4 + Math.PI, 'lounger', 0.2775, 0.06);
    c.people.reach(reader, 1, 2.505, F + H + 0.022, -0.72, 'rest');
    c.people.reach(reader, 0, 2.42, F + H + 0.022, -0.805, 'rest');
    c.people.lookAt(reader, 2.38, F + H, -0.66);
    plant(g, -2.8, -1.8, 1.35); // el follaje (radio ~0,2 × escala) no entra en los muros
    plant(g, 2.95, 1.2, 1); // entre la torre del tercer puesto y la estantería solo quedan 0,29: pasa a la esquina del ventanal
    plant(g, -1.6, 1.95, 1.1, M.graphite);
    plant(g, 1.4, 1.95, 0.9);

  }

  // ====================== PLANTA 1 · DOTA 2 CAREER SIM: centro de entrenamiento y análisis ======================
  {
    const g = floors[1];
    const det = details[1];
    const { W, D } = size(1);
    add(bx(W - 0.2, 0.03, D - 0.2), M.ground('carpet', W - 0.2, D - 0.2), g, 0, 0.155, 0);
    const crimson = S('#a3162c', 0.55);
    const crimsonFab = S('#7d1626', 0.95);
    const redLed = glow('#ff1f3d', 2.8);

    // Minimapa genérico dibujado (sin recursos del juego original).
    const lane = (l: number, s: number): [number, number] => {
      if (l === 1) return [0.12 + s * 0.76, 0.88 - s * 0.76];
      const a = s < 0.5 ? s * 2 : (s - 0.5) * 2;
      if (l === 0) return s < 0.5 ? [0.12, 0.88 - a * 0.76] : [0.12 + a * 0.76, 0.12];
      return s < 0.5 ? [0.12 + a * 0.76, 0.88] : [0.88, 0.88 - a * 0.76];
    };
    const map = (x: Ctx2D, t: number, x0: number, y0: number, s: number) => {
      const p = (u: number, v: number): [number, number] => [x0 + u * s, y0 + v * s];
      x.fillStyle = '#35502f';
      x.fillRect(x0, y0, s, s);
      x.fillStyle = '#4a3a30';
      x.beginPath();
      x.moveTo(...p(0.2, 0));
      x.lineTo(...p(1, 0));
      x.lineTo(...p(1, 0.8));
      x.fill();
      x.lineCap = 'round';
      x.strokeStyle = '#3d7fc4';
      x.lineWidth = s * 0.06;
      x.beginPath();
      x.moveTo(...p(0.05, 0.1));
      x.lineTo(...p(0.9, 0.95));
      x.stroke();
      x.strokeStyle = '#b8a27a';
      x.lineWidth = s * 0.035;
      for (let l = 0; l < 3; l++) {
        x.beginPath();
        for (const v of [0, 0.5, 1]) x.lineTo(...p(...lane(l, v)));
        x.stroke();
      }
      x.fillStyle = '#5fd16b';
      x.fillRect(...p(0.04, 0.84), s * 0.12, s * 0.12);
      x.fillStyle = '#e0533f';
      x.fillRect(...p(0.84, 0.04), s * 0.12, s * 0.12);
      for (let i = 0; i < 10; i++) {
        const red = i >= 5;
        const [px, py] = p((red ? 0.56 : 0.42) + 0.17 * Math.sin(t * 0.6 + i * 1.3), (red ? 0.42 : 0.58) + 0.14 * Math.cos(t * 0.5 + i * 2));
        x.fillStyle = red ? '#e0533f' : '#5fd16b';
        x.beginPath();
        x.arc(px, py, s * 0.03, 0, Math.PI * 2);
        x.fill();
      }
    };
    const game = c.screen(256, 144, (x, t) => {
      map(x, t, 0, -56, 256);
      x.fillStyle = '#0d0f14';
      x.fillRect(0, 116, 256, 28);
      map(x, t, 4, 100, 40);
      ['#4cc9f0', '#e9c46a', '#d65f8a', '#3ddc84'].forEach((col, i) => {
        x.fillStyle = col;
        x.fillRect(96 + i * 22, 122, 18, 16);
      });
      x.fillStyle = '#3c9d4e';
      x.fillRect(190, 124, 58, 5);
    }, 8);
    // Pantalla panorámica de análisis: minimapa y gráficas de la partida simulada.
    const analysis = c.screen(1024, 410, (x, t) => {
      x.fillStyle = '#0b0d12';
      x.fillRect(0, 0, 1024, 410);
      map(x, t, 16, 16, 378);
      const chart = (x0: number, y0: number, label: string, seedN: number) => {
        x.fillStyle = '#9aa3b2';
        x.font = 'bold 20px system-ui, sans-serif';
        x.fillText(label, x0, y0 - 10);
        x.strokeStyle = '#272c36';
        x.lineWidth = 1;
        for (let i = 0; i <= 4; i++) {
          x.beginPath();
          x.moveTo(x0, y0 + i * 36);
          x.lineTo(x0 + 580, y0 + i * 36);
          x.stroke();
        }
        [['#5fd16b', 0], ['#e0533f', 1.7]].forEach(([col, ph]) => {
          x.strokeStyle = col as string;
          x.lineWidth = 4;
          x.beginPath();
          for (let i = 0; i <= 29; i++) {
            const v = i / 29;
            x.lineTo(x0 + v * 580, y0 + 144 - v * 110 + Math.sin(i * 0.7 + seedN + (ph as number) + t * 0.3) * 12 - (ph ? 0 : v * 14));
          }
          x.stroke();
        });
      };
      chart(420, 50, 'ORO POR MINUTO', 0);
      chart(420, 250, 'EXPERIENCIA', 2);
    }, 4);
    // Monitor de analítica real (itch.io): las cifras salen de app/data/dota-stats.ts. Se redibuja al cargar las fuentes.
    const fam = (v: string, fb: string) => `${getComputedStyle(document.documentElement).getPropertyValue(v).trim() || fb}, ${fb}`;
    const drawStats = (x: Ctx2D) => {
      const sans = fam('--font-grotesk', 'sans-serif');
      const mono = fam('--font-plex', 'monospace');
      const S = DOTA_STATS;
      x.fillStyle = '#16181c';
      x.fillRect(0, 0, 1024, 512);
      x.fillStyle = '#c0283f';
      x.fillRect(0, 0, 1024, 8);
      x.fillStyle = '#eceae4';
      x.font = `700 44px ${sans}`;
      x.fillText(S.title.toUpperCase(), 40, 74);
      x.fillStyle = '#e0435a';
      x.font = `600 30px ${sans}`;
      x.fillText(S.subtitle.toUpperCase(), 40, 114);
      x.textAlign = 'right';
      x.fillStyle = '#ffffff8c';
      x.font = `500 20px ${mono}`;
      x.fillText(`${S.source.toUpperCase()} · ${S.dateShort}`, 984, 74);
      x.textAlign = 'left';
      x.fillStyle = '#ffffff26';
      x.fillRect(40, 140, 944, 2);
      S.metrics.filter((m) => m.primary).forEach((m, i) => {
        const x0 = 40 + i * 322;
        x.fillStyle = '#c0283f';
        x.fillRect(x0, 172, 5, 160);
        x.fillStyle = '#ffffff99';
        x.font = `500 20px ${mono}`;
        x.fillText(m.label.toUpperCase(), x0 + 22, 200);
        x.fillStyle = '#eceae4';
        x.font = `600 104px ${mono}`;
        x.fillText(m.value, x0 + 18, 310);
      });
      x.fillStyle = '#ffffff1f';
      for (let i = 0; i < 944; i += 14) x.fillRect(40 + i, 366, 7, 2);
      S.metrics.filter((m) => !m.primary).forEach((m, i) => {
        const x0 = 40 + i * 322;
        x.fillStyle = '#ffffff80';
        x.font = `500 18px ${mono}`;
        x.fillText(m.label.toUpperCase(), x0, 408);
        x.fillStyle = '#eceae4';
        x.font = `500 40px ${mono}`;
        x.fillText(m.value, x0, 456);
      });
      x.textAlign = 'right';
      x.fillStyle = '#ffffff66';
      x.font = `400 17px ${mono}`;
      x.fillText('INSTANTÁNEA · NO EN TIEMPO REAL', 984, 456);
      x.textAlign = 'left';
    };
    const board = c.screen(1024, 512, drawStats, 1e-6);
    const fl = (v: string) => getComputedStyle(document.documentElement).getPropertyValue(v).trim() || 'sans-serif';
    void Promise.all(['700 40px ' + fl('--font-grotesk'), '600 40px ' + fl('--font-grotesk'), '500 40px ' + fl('--font-plex'), '600 40px ' + fl('--font-plex')].map((sp) => document.fonts?.load(sp))).catch(() => {}).then(() => {
      drawStats((board.tex.image as HTMLCanvasElement).getContext('2d', { willReadFrequently: true })!);
      board.tex.needsUpdate = true;
    });

    // Sala de análisis acristalada.
    partition(g, -1.15, -2.08, -1.15, 0.4);
    partition(g, -2.83, 0.4, -1.75, 0.4);
    partition(g, -1.3, 0.4, -1.15, 0.4);
    partition(g, -1.75, 0.4, -1.3, 0.4, 1.2);
    // Junto a la puerta del ascensor (z local -0,45 ± 0,37): pantalla más estrecha, a su izquierda.
    add(rb(0.03, 0.51, 1.22, 0.01), P.bezel, g, -W / 2 + 0.135, 1.05, -1.47);
    flat(1.16, 0.465, analysis.mat, g, -W / 2 + 0.152, 1.05, -1.47, Math.PI / 2);
    framed(g, -2.05, 1.3, BACK, 0, 0.9, 0.45, board.mat, P.black);
    desk(g, -2.05, -0.9, Math.PI / 2, 1.0, 0.5, P.black, P.black);
    chair(g, -1.605, -1.2, -Math.PI / 2, 'office', P.fabric);
    chair(g, -1.605, -0.6, -Math.PI / 2, 'office', P.fabric);
    const analyst = sit(g, -1.605, -1.2, -Math.PI / 2, 'dt-analyst', 0.2825, 0.04);
    laptop(det, -1.98, -1.2, Math.PI / 2, game.mat);
    deskHands(analyst, [-1.93, -1.2], null, F + H, [-2.06, F + H + 0.09, -1.2]);

    // Sala de entrenamiento: cinco puestos, monitores gaming, torres, sillas de competición, paneles acústicos.
    const dg = desk(g, 1.0, -1.62, 0, 3.6, 0.44, P.black, P.black, { tray: true, legs: [-0.9, 0.9] });
    add(bx(3.5, 0.012, 0.012), redLed, dg, 0, H - 0.03, 0.214);
    add(bx(3.7, 0.02, 0.02), redLed, g, 1.0, CEIL - 0.04, -2.065);
    add(bx(3.7, 0.015, 0.015), redLed, g, 1.0, F + 0.02, -2.07);
    // Acento rojo solo en la pared de los puestos: el resto de la sala lo ilumina la luz neutra del techo.
    const redLight = new THREE.PointLight('#ff2238', 0.45, 1.7, 2);
    redLight.position.set(1.0, 0.5, -1.8);
    g.add(redLight);
    for (let i = 0; i < 12; i++)
      for (let r = 0; r < 3; r++) add(rb(0.28, 0.28, 0.035, 0.012), (i + r) % 3 ? M.graphite : crimsonFab, g, -0.65 + i * 0.3, 0.98 + r * 0.31, -2.06);
    const players: Person[] = [];
    for (let i = 0; i < 5; i++) {
      const x = -0.44 + i * 0.72;
      monitor(g, x, F + H, -1.74, 0, 0.36, 0.2, game.mat);
      keyboard(det, x - 0.04, -1.5, 0, 0.2);
      mouse(det, x + 0.17, -1.49);
      add(rb(0.2, 0.003, 0.17, 0.002), crimsonFab, det, x + 0.17, F + H + 0.002, -1.5);
      pc(g, x + 0.3, -1.7, 0, '#ff2a3d');
      chair(g, x, -1.175, Math.PI, 'gaming', P.black, crimson);
      const q = sit(g, x, -1.175, Math.PI, `dt-p${i}`, 0.2825, 0.1);
      deskHands(q, [x - 0.04, -1.5], [x + 0.17, -1.49], F + H, [x, F + H + 0.14, -1.74]);
      players.push(q);
    }
    // Vitrina de trofeos genéricos.
    const tv = grp(g, -0.99, F, -0.3, Math.PI / 2); // la trasera, a 2 cm de la mampara de vidrio
    add(rb(0.6, 0.38, 0.26, 0.01), P.black, tv, 0, 0.19, 0);
    for (const [px, pz] of [[-0.29, -0.12], [0.29, -0.12], [-0.29, 0.12], [0.29, 0.12]]) add(bx(0.015, 0.82, 0.015), P.alu, tv, px, 0.79, pz);
    add(rb(0.6, 0.03, 0.26, 0.008), P.black, tv, 0, 1.215, 0);
    add(bx(0.56, 0.01, 0.01), glow('#fff4e0', 2.4), tv, 0, 1.195, 0.11);
    for (const [w, x0, z0, ry] of [[0.58, 0, 0.125, 0], [0.24, -0.295, 0, Math.PI / 2], [0.24, 0.295, 0, Math.PI / 2]] as const) {
      const o = add(pl(w, 0.82), glassPart, tv, x0, 0.79, z0, 0, ry);
      o.castShadow = false;
    }
    for (const yy of [0.66, 0.93]) add(bx(0.56, 0.008, 0.22), glassPart, tv, 0, yy, 0);
    const cup = geo('cup', () => new THREE.LatheGeometry([[0, 0], [0.025, 0], [0.025, 0.012], [0.007, 0.02], [0.007, 0.05], [0.03, 0.07], [0.036, 0.11], [0.032, 0.115], [0, 0.08]].map(([a, b]) => new THREE.Vector2(a, b)), 20));
    for (const [yy, n] of [[0.38, 3], [0.664, 2], [0.934, 3]] as const)
      for (let i = 0; i < n; i++) {
        const tx = (i - (n - 1) / 2) * 0.17;
        add(rb(0.06, 0.03, 0.06, 0.005), P.black, tv, tx, yy + 0.015, 0);
        const cp = add(cup, P.gold, tv, tx, yy + 0.03, 0);
        cp.scale.setScalar(0.8 + ((i + n) % 3) * 0.2);
      }
    // Zona de descanso del equipo.
    sofa(g, -2.57, 1.14, Math.PI / 2, 1.2, M.graphite as T.MeshStandardMaterial, crimson);
    const ct = grp(g, -1.95, F, 1.14);
    add(rb(0.4, 0.025, 0.7, 0.008), P.black, ct, 0, 0.22, 0);
    for (const s of [-1, 1]) add(bx(0.36, 0.2, 0.02), P.black, ct, 0, 0.1, s * 0.33);
    const resting = sit(g, -2.5, 0.84, Math.PI / 2, 'dt-rest', 0.24, -0.22);
    const ph = resting.s;
    add(rb(0.035, 0.07, 0.006, 0.003), glow('#8ecae6', 1.2), resting.g, 0.0, 0.645 * ph, 0.2 * ph, -0.6);
    c.people.hold(resting, 0, -0.022 * ph, 0.625 * ph, 0.19 * ph);
    c.people.hold(resting, 1, 0.022 * ph, 0.625 * ph, 0.19 * ph);
    resting.st.pitch = 0.72;
    plant(g, -2.6, 1.97, 1.1, M.graphite);
    plant(g, 2.7, 1.95, 1.0, M.graphite); // la esquina del fondo la ocupan la mesa corrida y la torre del quinto puesto
    add(cy(0.02, 0.018, 0.045, 12), crimson, det, -1.9, F + 0.255, 1.04); // la taza, sobre la mesa baja (no a altura de escritorio)
    const coach = stand(g, 0.4, -0.62, Math.PI / 2, 'dt-coach');
    add(rb(0.12, 0.17, 0.008, 0.004), P.bezel, coach.elbows[0], 0, -0.13 * coach.s, 0.032, 0, 0, 0);
    coach.st.pitch = 0.42;

    anim.push((t) => {
      const cc = Math.cos(t * 0.3);
      coach.g.position.x = 1.0 + Math.sin(t * 0.3) * 1.35;
      coach.g.rotation.y = cc > 0 ? Math.PI / 2 : -Math.PI / 2;
      c.people.stride(coach, t * 6, 0.35 * Math.abs(cc));
      coach.arms[0].rotation.set(-0.4, 0, -0.14);
      coach.elbows[0].rotation.x = -1.25;
    });
  }

  // ====================== PLANTA 2 · AGENTES DE IA: centro de operaciones ======================
  {
    const g = floors[2];
    const det = details[2];
    const { W, D } = size(2);
    const micro = (M.ground('stone', W - 0.2, D - 0.2) as T.MeshStandardMaterial).clone();
    micro.color.set('#d3d1cb');
    micro.roughness = 0.6;
    add(bx(W - 0.2, 0.03, D - 0.2), micro, g, 0, 0.155, 0); // microcemento satinado
    const blue = glow('#2f7bff', 3);
    const coolGrey = S('#8f969e', 0.5, 0.4);

    const leds = c.screen(64, 192, (x, t) => {
      x.fillStyle = '#0d1016';
      x.fillRect(0, 0, 64, 192);
      for (let u = 0; u < 14; u++) {
        x.fillStyle = '#1b2029';
        x.fillRect(4, 4 + u * 13.4, 56, 11);
        for (let i = 0; i < 4; i++) {
          const n = Math.abs((Math.sin((u * 4 + i) * 12.9898 + Math.floor(t * 4) * 78.233) * 43758.5453) % 1);
          x.fillStyle = n > 0.85 ? '#ffb347' : n > 0.35 ? '#3d8bff' : '#13233d';
          x.fillRect(40 + i * 5, 7 + u * 13.4, 3, 4);
        }
      }
    }, 5);
    const pal = ['#7ee787', '#79c0ff', '#ffa657', '#d2a8ff', '#c9d1d9'];
    const code = c.screen(256, 256, (x) => {
      x.fillStyle = '#0f1720';
      x.fillRect(0, 0, 256, 256);
      for (let l = 0; l < 21; l++) {
        let px = 10 + [0, 1, 2, 2, 1, 2, 3, 1][l % 8] * 16;
        for (let w = 0; w < 1 + ((l * 7) % 3); w++) {
          const len = 20 + ((l * 31 + w * 17) % 60);
          x.fillStyle = pal[(l + w * 2) % 5];
          x.fillRect(px, 6 + l * 12, len, 6);
          px += len + 8;
        }
      }
    }, 1e-6);
    code.tex.wrapT = THREE.RepeatWrapping;
    code.tex.repeat.set(1, 0.5);
    anim.push((t) => (code.tex.offset.y = (t * 0.05) % 1));

    // Videowall: el flujo real de trabajo (planificar → ejecutar → evaluar) con las tareas avanzando.
    const colors = ['#e76f51', '#4cc9f0', '#e9c46a', '#2a9d8f', '#8d6cc4', '#d65f8a'];
    const wall = c.screen(1024, 384, (x, t) => {
      x.fillStyle = '#0a0f18';
      x.fillRect(0, 0, 1024, 384);
      const lanes: [string, string[]][] = [['PLANIFICAR', ['Planner']], ['EJECUTAR', ['Builder', 'Gameplay QA', 'Checks + e2e']], ['EVALUAR', ['Evaluator']]];
      lanes.forEach(([h, who], i) => {
        const x0 = i * 341;
        x.fillStyle = '#2f7bff';
        x.font = 'bold 26px system-ui, sans-serif';
        x.fillText(h, x0 + 20, 40);
        x.font = '16px system-ui, sans-serif';
        who.forEach((n, k) => {
          x.fillStyle = '#16233a';
          x.fillRect(x0 + 20 + k * 104, 54, 98, 24);
          x.fillStyle = '#9ec2ff';
          x.fillText(n, x0 + 26 + k * 104, 71);
        });
      });
      colors.forEach((col, i) => {
        const pos = (t * 0.35 + i * 0.5) % 3;
        const lanei = Math.floor(pos);
        const px = lanei * 341 + 20 + (i % 3) * 100;
        const py = 100 + (i % 2) * 120 + ((pos % 1) * 40);
        x.fillStyle = col;
        x.fillRect(px, py, 90, 90);
        x.fillStyle = 'rgba(255,255,255,.75)';
        x.fillRect(px + 10, py + 14, 60, 6);
        x.fillRect(px + 10, py + 28, 40, 6);
      });
      x.fillStyle = '#05070b';
      for (const sx of [341, 682]) x.fillRect(sx - 2, 0, 4, 384);
      x.fillRect(0, 190, 1024, 4);
    }, 6);
    flat(1.98, 0.74, wall.mat, g, 0.55, 1.25, -2.044);
    add(rb(2.02, 0.78, 0.03, 0.008), P.bezel, g, 0.55, 1.25, -2.06);
    // Diagrama de los agentes reales del pipeline, con un pulso que recorre el camino.
    const nodes: [string, number, number][] = [['Ticket', 50, 190], ['Planner', 150, 90], ['Builder', 260, 190], ['Gameplay QA', 370, 90], ['Checks + e2e', 370, 290], ['Evaluator', 470, 190]];
    const edges = [[0, 1], [1, 2], [2, 3], [2, 4], [3, 5], [4, 5]];
    const diagram = c.screen(512, 384, (x, t) => {
      x.fillStyle = '#0a0f18';
      x.fillRect(0, 0, 512, 384);
      x.strokeStyle = '#2b4a7a';
      x.lineWidth = 3;
      edges.forEach(([a, b]) => {
        x.beginPath();
        x.moveTo(nodes[a][1], nodes[a][2]);
        x.lineTo(nodes[b][1], nodes[b][2]);
        x.stroke();
      });
      const e = edges[Math.floor(t * 0.8) % edges.length];
      const f = (t * 0.8) % 1;
      x.fillStyle = '#7fb2ff';
      x.beginPath();
      x.arc(nodes[e[0]][1] + (nodes[e[1]][1] - nodes[e[0]][1]) * f, nodes[e[0]][2] + (nodes[e[1]][2] - nodes[e[0]][2]) * f, 8, 0, Math.PI * 2);
      x.fill();
      x.font = 'bold 15px system-ui, sans-serif';
      x.textAlign = 'center';
      nodes.forEach(([n, nx, ny], i) => {
        x.fillStyle = i ? '#13233d' : '#2a2f3a';
        x.fillRect(nx - 50, ny - 20, 100, 40);
        x.strokeStyle = '#2f7bff';
        x.strokeRect(nx - 50, ny - 20, 100, 40);
        x.fillStyle = '#e6eefc';
        x.fillText(n, nx, ny + 5);
      });
      x.textAlign = 'left';
    }, 6);
    framed(g, -1.25, 1.25, BACK, 0, 0.8, 0.6, diagram.mat, P.bezel);

    // Racks, climatización y bandeja de cables por el techo.
    for (const z of [-1.85, -1.48, -1.11]) {
      rack(g, -2.31, z, Math.PI / 2, leds.mat);
      add(cy(0.025, 0.025, 0.45, 8), S('#1f3a66', 0.6), g, -2.35, F + 1.15 + 0.225, z);
    }
    cooler(g, -2.31, -0.62, Math.PI / 2, glow('#2f7bff', 1.4));
    add(bx(0.24, 0.03, 1.65), P.black, g, -2.35, 1.62, -1.2);
    for (let i = 0; i < 9; i++) add(bx(0.24, 0.012, 0.02), coolGrey, g, -2.35, 1.64, -1.95 + i * 0.19);
    for (const z of [-1.95, -0.45]) add(cy(0.006, 0.006, CEIL - 1.62, 4), coolGrey, g, -2.35, (CEIL + 1.62) / 2, z);
    add(cy(0.02, 0.02, 1.5, 6), S('#1f3a66', 0.6), g, -2.35, 1.66, -1.2, Math.PI / 2);

    // Centro de control: consola curva de tres tramos, monitores dobles y verticales, robots operando.
    const robots: { r: T.Group; head: T.Group; eyes: T.Group; arms: T.Group[] }[] = [];
    const eye = glow('#7df9ff', 2.2);
    const robot = (col: string) => {
      const r = grp(g, 0, F, 0);
      r.scale.setScalar(1.15);
      add(cy(0.1, 0.12, 0.08, 20), M.graphite, r, 0, 0.04, 0);
      add(rb(0.28, 0.3, 0.2, 0.04), S(col, 0.5), r, 0, 0.24, 0);
      add(rb(0.09, 0.09, 0.02, 0.01), glow('#f4f2ee', 0.9), r, 0, 0.27, 0.105);
      const head = grp(r, 0, 0.5, 0);
      add(rb(0.26, 0.19, 0.2, 0.05), P.white, head, 0, 0, 0);
      add(rb(0.21, 0.08, 0.02, 0.01), P.bezel, head, 0, 0.005, 0.1);
      const eyes = grp(head, 0, 0.005, 0.112);
      for (const ex of [-0.05, 0.05]) add(rb(0.04, 0.035, 0.01, 0.004), eye, eyes, ex, 0, 0);
      add(cy(0.008, 0.008, 0.1, 6), M.graphite, head, 0, 0.14, 0);
      ball(0.03, glow(col, 2.4), head, 0, 0.21, 0);
      const arms = [-0.18, 0.18].map((ax) => {
        const pv = grp(r, ax, 0.36, 0);
        add(rb(0.06, 0.2, 0.07, 0.02), M.graphite, pv, 0, -0.1, 0);
        return pv;
      });
      robots.push({ r, head, eyes, arms });
    };
    colors.forEach(robot);
    const seats: [number, number, number][] = [];
    [-0.68, 0, 0.68].forEach((phi, i) => {
      const cx = 0.55 - 1.4 * Math.sin(phi);
      const cz = 0.35 - 1.4 * Math.cos(phi);
      const sg = desk(g, cx, cz, phi, 0.95, 0.46, P.white, P.alu, { tray: true });
      add(bx(0.9, 0.012, 0.012), blue, sg, 0, H - 0.03, 0.235);
      monitor(sg, -0.17, H, -0.11, 0.12, 0.3, 0.17, code.mat);
      monitor(sg, 0.17, H, -0.11, -0.12, 0.3, 0.17, code.mat);
      if (i === 1) monitor(sg, 0.0, H, -0.16, 0, 0.3, 0.17, diagram.mat, true);
      ball(0.012, blue, sg, 0.42, H + 0.012, -0.18);
      const kx = cx + Math.sin(phi) * 0.06;
      const kz = cz + Math.cos(phi) * 0.06;
      keyboard(det, kx, kz, phi);
      mouse(det, kx + Math.cos(phi) * 0.18, kz - Math.sin(phi) * 0.18);
      seats.push([cx + Math.sin(phi) * 0.42, cz + Math.cos(phi) * 0.42, phi + Math.PI]);
    });

    // Sala de reuniones acristalada con la pizarra de arquitectura.
    partition(g, -2.58, 0.6, -0.9, 0.6);
    partition(g, -0.9, 0.6, -0.9, 1.5);
    partition(g, -0.9, 1.5, -0.9, 1.95, 1.2);
    partition(g, -0.9, 1.95, -0.9, 2.15);
    desk(g, -1.75, 1.4, 0, 0.9, 0.5, P.white, P.alu);
    for (const [cx, cz, ry] of [[-2.0, 0.98, 0], [-1.5, 0.98, 0], [-2.0, 1.82, Math.PI], [-1.5, 1.82, Math.PI]] as const) chair(g, cx, cz, ry, 'design', coolGrey, P.alu);
    // Ingenieras e ingenieros de IA revisando una ejecución en la sala de reuniones (sillas existentes).
    const eng = [sit(g, -2.0, 0.98, 0, 'ai-eng1', 0.2775, 0.06), sit(g, -1.5, 1.82, Math.PI, 'ai-eng2', 0.2775, -0.02)];
    // Antes, una mano quedaba suspendida en el aire: ahora conversan y gesticulan por turnos con las manos apoyadas.
    const mY = F + H + 0.022;
    c.people.duo(
      { p: eng[0], gaze: [[-1.75, mY, 1.3], [-1.6, mY, 1.45], [-1.95, mY, 1.35]], rest: [[-2.09, mY, 1.24], [-1.93, mY, 1.25]], talk: [null, [-1.93, F + H + 0.1, 1.31]] },
      { p: eng[1], gaze: [[-1.75, mY, 1.45], [-1.9, mY, 1.3], [-1.55, mY, 1.35]], rest: [[-1.42, mY, 1.56], [-1.6, mY, 1.56]], talk: [null, [-1.6, F + H + 0.1, 1.5]] },
    );
    const arch = paper(512, 288, (x) => {
      x.fillStyle = '#fbfbf9';
      x.fillRect(0, 0, 512, 288);
      x.font = 'bold 15px system-ui, sans-serif';
      x.lineWidth = 2.5;
      const boxes: [string, number, number, string][] = [['repo LIFE//SIM', 20, 30, '#1d2433'], ['Planner', 190, 30, '#2f6fe0'], ['Builder', 190, 120, '#2f6fe0'], ['Gameplay QA', 350, 80, '#2f6fe0'], ['Checks + e2e', 350, 160, '#2f6fe0'], ['Evaluator', 190, 220, '#c0392b']];
      boxes.forEach(([n, bx0, by, col]) => {
        x.strokeStyle = col;
        x.strokeRect(bx0, by, 140, 44);
        x.fillStyle = col;
        x.fillText(n, bx0 + 12, by + 28);
      });
      x.strokeStyle = '#1d2433';
      for (const [a, b, cc, d] of [[160, 52, 190, 52], [260, 74, 260, 120], [330, 142, 350, 102], [330, 142, 350, 182], [420, 204, 330, 236], [190, 242, 90, 74]]) {
        x.beginPath();
        x.moveTo(a, b);
        x.lineTo(cc, d);
        x.stroke();
      }
    });
    framed(g, -2.555, 1.2, 1.4, Math.PI / 2, 1.1, 0.6, arch);
    plant(g, 2.42, -1.84, 1.1, M.graphite);
    plant(g, -2.38, 1.98, 0.9, M.graphite);
    laptop(det, -1.8, 1.38, 0, code.mat);

    const walkers = [1, 2, 5];
    walkers.forEach((k) => {
      add(rb(0.16, 0.11, 0.02, 0.006), P.white, robots[k].r, 0, 0.44, 0.24);
      add(rb(0.16, 0.03, 0.022, 0.006), S(colors[k], 0.5), robots[k].r, 0, 0.52, 0.24);
    });
    anim.push((t) => {
      let s = 0;
      robots.forEach((b, k) => {
        b.eyes.scale.y = Math.sin(t * 1.3 + k * 2) > 0.96 ? 0.15 : 1;
        if (!walkers.includes(k)) {
          const [x, z, ry] = seats[s++];
          b.r.position.set(x, F, z);
          b.r.rotation.y = ry;
          b.arms[0].rotation.x = -1.2 + Math.sin(t * 14 + k) * 0.12;
          b.arms[1].rotation.x = -1.2 + Math.sin(t * 17 + k * 3) * 0.12;
          b.head.rotation.x = Math.sin(t * 2 + k) * 0.06;
        } else {
          const a = t * 0.35 + k * 2.1;
          b.r.position.set(0.75 + Math.cos(a) * 0.95, F + Math.abs(Math.sin(t * 8 + k)) * 0.02, -1.66 + Math.sin(a) * 0.14);
          b.r.rotation.y = Math.atan2(-Math.sin(a) * 0.95, Math.cos(a) * 0.14);
          b.arms.forEach((arm) => (arm.rotation.x = -1.3));
          b.head.rotation.y = Math.sin(t + k) * 0.3;
        }
      });
    });
    void D;
  }

  // ====================== PLANTA 3 · LABORATORIO: estudio privado de Lester ======================
  {
    const g = floors[3];
    const det = details[3];
    const { W, D } = size(3);
    add(bx(W - 0.2, 0.03, D - 0.2), M.concrete(W - 0.2, D - 0.2), g, 0, 0.155, 0);

    // Cortina de lino en la esquina del ventanal: pliegues en la geometría y un vaivén casi imperceptible.
    {
      const h = CEIL - F - 0.06;
      const cg = new THREE.PlaneGeometry(0.6, h, 24, 1);
      const pos = cg.attributes.position;
      for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(pos.getX(i) * 52) * 0.014);
      cg.translate(0, -h / 2, 0);
      cg.computeVertexNormals();
      const rail = grp(g, W / 2 - 0.1, CEIL - 0.02, -D / 2 + 0.5, -Math.PI / 2);
      add(bx(0.66, 0.015, 0.02), P.alu, rail, 0, 0.005, 0);
      const cur = add(cg, new THREE.MeshStandardMaterial({ color: '#ece6da', roughness: 0.95, side: THREE.DoubleSide }), rail, 0, -0.01, 0);
      anim.push((t) => {
        cur.rotation.x = Math.sin(t * 0.55) * 0.025;
        cur.scale.x = 1 + Math.sin(t * 0.37) * 0.02;
      });
    }

    // Biblioteca: inteligencia artificial, videojuegos, moda y negocio.
    const lib = shelf(g, -W / 2 + 0.28, -0.85, Math.PI / 2, 2.3, 1.62, 0.3, 6, 4, P.black, P.walnut, ['#1d2433', '#e9e4da', '#7b5a43', '#a3162c', '#2f6fe0', '#c9a14a', '#3d8a57', '#d65f8a']);
    ['IA', 'VIDEOJUEGOS', 'MODA', 'NEGOCIO'].forEach((n, i) => flat(0.4, 0.06, M.sign(n, '#e9e4da', 6.6), lib, -1.15 + (i + 0.5) * 0.575, 1.66, 0.12));

    // Escritorio principal: nogal, ultrawide y monitor vertical, lámpara, torre y la gráfica real del laboratorio.
    const rows = ARMS.map((a, i) => [a.short, a.time, ['#ff6a2b', '#4cc9f0', '#3ddc84', '#c9d1d9'][i]] as const);
    const chart = c.screen(512, 200, (x, t) => {
      x.fillStyle = '#0d1b2a';
      x.fillRect(0, 0, 512, 200);
      x.fillStyle = '#f4f2ee';
      x.font = 'bold 20px system-ui, sans-serif';
      x.fillText('Tarea T1 · segundos (mediana)', 16, 30);
      const p = Math.min(1, (t % 9) / 2.5);
      const e = 1 - (1 - p) ** 3;
      x.font = '15px system-ui, sans-serif';
      rows.forEach(([label, v, col], i) => {
        const y = 50 + i * 36;
        const w = (v / Math.max(...ARMS.map((a) => a.time))) * 230 * e;
        x.fillStyle = '#9fb0c3';
        x.fillText(label, 16, y + 19);
        x.fillStyle = col;
        x.fillRect(200, y + 4, w, 20);
        x.fillStyle = '#f4f2ee';
        x.fillText(`${Math.round(v * e)} s`, 206 + w, y + 19);
      });
    }, 12);
    const code = c.screen(256, 160, (x, t) => {
      x.fillStyle = '#14161c';
      x.fillRect(0, 0, 256, 160);
      x.fillStyle = '#1f232c';
      x.fillRect(0, 0, 54, 160);
      for (let l = 0; l < 13; l++) {
        x.fillStyle = ['#7ee787', '#79c0ff', '#ffa657', '#d2a8ff'][(l + Math.floor(t)) % 4];
        x.fillRect(64 + (l % 3) * 12, 8 + l * 11.5, 40 + ((l * 37) % 110), 5);
      }
    }, 1);
    desk(g, -0.55, -1.8, 0, 1.3, 0.48, P.walnut, P.black, { modesty: P.walnut, tray: true });
    monitor(g, -0.68, F + H, -1.91, 0, 0.5, 0.21, chart.mat);
    monitor(g, -0.08, F + H, -1.89, -0.35, 0.3, 0.17, code.mat, true);
    deskLamp(g, -1.12, -1.92, 0.4);
    pc(g, 0.2, -1.87, 0, '#ffb067');
    keyboard(det, -0.66, -1.69, 0);
    mouse(det, -0.42, -1.68);
    mug(det, -1.05, -1.69, P.walnut);
    add(rb(0.12, 0.012, 0.17, 0.004), S('#2a2f3a', 0.8), det, -1.0, F + H + 0.006, -1.78, 0, 0.3);
    chair(g, -0.55, -1.355, Math.PI, 'office', S('#3a2a22', 0.55));
    const lester = sit(g, -0.55, -1.355, Math.PI, 'lab-lead', 0.2825, -0.03);
    deskHands(lester, [-0.66, -1.69], [-0.42, -1.68], F + H, [-0.5, F + H + 0.17, -1.92]);
    framed(g, -0.55, 1.5, BACK, 0, 1.05, 0.41, chart.mat, P.bezel);

    // Pizarra de ideas y zona de prototipado: impresora 3D, electrónica y maquetas.
    const ideas = paper(512, 288, (x) => {
      x.fillStyle = '#fbfbf9';
      x.fillRect(0, 0, 512, 288);
      x.font = 'bold 18px system-ui, sans-serif';
      const steps = ['ticket', 'plan', 'código', 'pruebas', 'corrector', 'informe'];
      steps.forEach((s, i) => {
        const px = 18 + i * 82;
        x.strokeStyle = i === 4 ? '#c0392b' : '#2f6fe0';
        x.lineWidth = 2.5;
        x.strokeRect(px, 30, 72, 40);
        x.fillStyle = '#1d2433';
        x.fillText(s, px + 6, 56);
        if (i < 5) {
          x.beginPath();
          x.moveTo(px + 72, 50);
          x.lineTo(px + 82, 50);
          x.stroke();
        }
      });
      for (let k = 0; k < 7; k++) {
        x.fillStyle = ['#ffd166', '#9ee6a8', '#8ecae6', '#f4a6a6'][k % 4];
        const px = 24 + (k % 4) * 120;
        const py = 110 + Math.floor(k / 4) * 86;
        x.fillRect(px, py, 90, 72);
        scribble(x, px + 10, py + 16, 66, 5, 'rgba(29,36,51,.55)');
      }
    });
    framed(g, 1.45, 1.3, BACK, 0, 1.1, 0.6, ideas);
    desk(g, 1.45, -1.8, 0, 1.1, 0.48, P.oak, P.black);
    const pr = grp(g, 1.75, F + H, -1.86);
    for (const [px, pz] of [[-0.1, -0.1], [0.1, -0.1], [-0.1, 0.1], [0.1, 0.1]]) add(bx(0.015, 0.27, 0.015), P.black, pr, px, 0.135, pz);
    for (const pz of [-0.1, 0.1]) add(bx(0.215, 0.015, 0.015), P.black, pr, 0, 0.27, pz);
    add(bx(0.18, 0.008, 0.18), P.alu, pr, 0, 0.05, 0);
    add(geo('print', () => new THREE.ConeGeometry(0.035, 0.07, 6)), S('#ff6a2b', 0.5), pr, 0.02, 0.09, 0.01);
    const gantry = grp(pr, 0, 0.17, 0);
    add(bx(0.2, 0.012, 0.012), M.steel, gantry, 0, 0, 0);
    const head = add(rb(0.04, 0.045, 0.04, 0.006), S('#d64545', 0.5), gantry, 0, -0.01, 0);
    add(geo('spool', () => new THREE.TorusGeometry(0.045, 0.02, 10, 24)), S('#2a9d8f', 0.6), pr, 0.14, 0.2, 0, 0, Math.PI / 2);
    const mq = grp(g, 1.05, F + H, -1.89);
    add(bx(0.2, 0.01, 0.14), P.white, mq, 0, 0.005, 0);
    for (let i = 0; i < 4; i++) add(bx(0.14 - i * 0.02, 0.03, 0.09 - i * 0.01), P.white, mq, i * 0.006, 0.025 + i * 0.03, -i * 0.005); // maqueta de esta misma sede
    const pcb = S('#1f6b3a', 0.5);
    for (let i = 0; i < 3; i++) {
      const bxg = grp(det, 1.3 + i * 0.12, F + H, -1.7 + (i % 2) * 0.05, rnd());
      add(bx(0.1, 0.004, 0.07), pcb, bxg, 0, 0.002, 0);
      for (let k = 0; k < 4; k++) add(bx(0.016, 0.005, 0.016), P.bezel, bxg, -0.03 + (k % 2) * 0.05, 0.006, -0.015 + Math.floor(k / 2) * 0.03);
      ball(0.004, glow(['#ff4d4d', '#3ddc84', '#4cc9f0'][i], 3), bxg, 0.04, 0.008, 0.025);
    }
    stool(g, 1.3, -1.25);

    // Mesa colaborativa con lámparas colgantes de latón.
    desk(g, 0.35, -0.35, 0, 1.2, 0.62, P.walnut, P.black);
    for (const [cx, cz, ry] of [[0.05, -0.83, 0], [0.65, -0.83, 0], [0.05, 0.13, Math.PI], [0.65, 0.13, Math.PI]] as const) chair(g, cx, cz, ry, 'design', S('#2b2d31', 0.6), P.walnut);
    // Investigadora en la mesa de diseño y un investigador de pie junto a ella, revisando bocetos.
    const res1 = sit(g, 0.65, 0.13, Math.PI, 'lab-res1', 0.2775, 0.08);
    c.people.reach(res1, 0, 0.72, F + H + 0.022, -0.12, 'rest');
    c.people.reach(res1, 1, 0.56, F + H + 0.022, -0.1, 'rest');
    c.people.lookAt(res1, 0.55, F + H, -0.35);
    const res2 = stand(g, 1.22, -0.36, -Math.PI / 2, 'lab-res2');
    res2.st.lean = 0.12;
    c.people.reach(res2, 1, 0.98, F + H + 0.022, -0.5, 'rest');
    c.people.lookAt(res2, 0.6, F + H, -0.3);
    for (const px of [0.05, 0.65]) pendant(g, px, -0.35, 1.3, shadeMat('#b8894a'));
    laptop(det, 0.2, -0.4, 0.3, code.mat);
    add(rb(0.21, 0.004, 0.15, 0.002), S('#fbf8f1', 0.9), det, 0.6, F + H + 0.003, -0.3, 0, -0.2);

    // Zona de contemplación frente al ventanal: alfombra, sofá, butaca, mesa baja y lámpara de arco.
    add(rb(1.5, 0.01, 1.05, 0.004), P.sand, g, -1.5, F + 0.005, 1.5);
    // La puerta del ascensor (z local 0,45–1,05) queda libre: sofá separado del muro y lámpara al otro extremo.
    sofa(g, -1.5, 1.15, 0, 1.3, S('#8c8478', 0.95), S('#a3542c', 0.9));
    sofa(g, -0.55, 1.6, -Math.PI / 2, 0.62, S('#8c8478', 0.95), S('#3d8a57', 0.9));
    const lt = grp(g, -1.55, F, 1.78);
    add(cy(0.2, 0.2, 0.02, 32), P.walnut, lt, 0, 0.22, 0);
    add(cy(0.015, 0.015, 0.21, 8), P.black, lt, 0, 0.105, 0);
    add(cy(0.1, 0.11, 0.01, 24), P.black, lt, 0, 0.005, 0);
    arcLamp(g, -2.2, 1.6, 0);
    plant(g, 2.15, -0.9, 1.3);
    plant(g, -2.09, 1.96, 1.1, M.graphite);
    add(cy(0.03, 0.035, 0.06, 12), P.white, det, -1.5, F + 0.26, 1.76);

    anim.push((t) => {
      gantry.position.z = Math.sin(t * 0.9) * 0.06;
      head.position.x = Math.sin(t * 2.3) * 0.07;
    });
    void D;
  }

  return { details, lifesim: lifesim! };
}
