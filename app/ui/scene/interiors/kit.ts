import type * as T from 'three';
import { contactShadow } from '../materials';
import type { Materials } from '../materials';
import { FH } from '../architecture';
import type { People, Person } from '../people';

type Three = typeof import('three');
export type Ctx2D = CanvasRenderingContext2D;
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
export const F = 0.17; // pavimento terminado
export const H = 0.42; // tablero de mesa (0,74 m)
export const CEIL = FH - 0.18; // techo
export const BACK = -2.065; // justo delante de la cara interior del muro trasero (-2,08)
export const ROLES = ['Planner', 'Builder', 'Gameplay QA', 'Checks + e2e', 'Evaluator'];

// Piezas comunes de los interiores (mobiliario, pantallas, personas). Cada planta es un módulo aparte que se descarga al
// pedirla y construye su contenido con su propio kit: `seed` fija la variación de libros y plantas.
export function makeInteriorKit(c: InteriorCtx, seed: number) {
  const { THREE, M, anim } = c;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // Geometrías compartidas (se reutilizan; lo estático se fusiona después por material).
  const cache = new Map<string, T.BufferGeometry>();
  const geo = (k: string, make: () => T.BufferGeometry) => {
    let g = cache.get(k);
    if (!g) cache.set(k, (g = make()));
    return g;
  };
  // UV en unidades de escena: cada cara repite su textura al mismo tamaño real (veta, hilo), sea cual sea la pieza.
  const rb = (w: number, h: number, d: number, r = 0.012) =>
    geo(`r${w}|${h}|${d}|${r}`, () => {
      const g = new c.RBox(w, h, d, 2, Math.min(r, Math.min(w, h, d) * 0.45));
      const uv = g.attributes.uv;
      const side = uv.count / 6;
      for (let i = 0; i < uv.count; i++) {
        const f = Math.floor(i / side);
        uv.setXY(i, uv.getX(i) * (f < 2 ? d : w), uv.getY(i) * (f === 2 || f === 3 ? d : h));
      }
      return g;
    });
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
    fabric: M.cloth('#4a4f58'),
    sand: M.cloth('#cfc6b6'),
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

  return { c, geo, rb, bx, cy, pl, sp, add, flat, ball, grp, S, glow, tint, P, glassPart, frit, shadeMat, bulb, bookMat, canvas, paper, photo, scribble, contact, chair, sit, stand, deskHands, desk, monitor, blades, fan, pc, keyboard, mouse, tablet, mug, laptop, sofa, shelf, plant, pendant, arcLamp, deskLamp, rack, cooler, partition, framed, stool, THREE, M, anim, rnd };
}
export type InteriorKit = ReturnType<typeof makeInteriorKit>;
