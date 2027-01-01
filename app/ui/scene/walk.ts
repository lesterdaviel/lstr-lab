import type * as T from 'three';
import { FH, SLAB, DOOR, LIFT_Z, LIFT_W, LOBBY, roofY, tools, type Kit } from './architecture';

// Exploración en primera persona: volúmenes de colisión simplificados (cajas alineadas sacadas de la escena antes de
// fusionar geometrías), un controlador de personaje con cápsula, el ascensor funcional y sus puertas.
// Escala del mundo: 1 u = 1,75 m. Todas las plantas comparten coordenadas, así que se camina de verdad entre ellas.
type Three = typeof import('three');
export const U = 1 / 1.75; // unidades por metro
export const FP = {
  eye: 1.65 * U, // altura de ojos
  walk: 1.8 * U, // m/s → u/s
  run: 3.2 * U,
  r: 0.28 * U, // radio de la cápsula
  step: 0.16, // desnivel que se sube sin saltar (~28 cm)
  head: 1.02, // altura de la cápsula
  g: 9.8 * U,
  fov: 70,
  reach: 1.75, // distancia máxima de interacción (~3 m)
};

export type Box = { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number; wall: boolean; roof?: boolean };
const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, wall = true): Box => ({ x0, y0, z0, x1, y1, z1, wall });

const N = 4; // plantas de proyecto
const RY = roofY(N);
// Paradas del ascensor. Recepción (00) y LIFE//SIM (01) están a la misma cota: la cabina abre una puerta u otra.
export const STOPS = [
  { num: '00', name: 'Recepción', view: 4, y: SLAB + 0.005, side: false },
  ...['LIFE//SIM', 'Dota 2 Career Sim', 'Agentes de IA', 'Laboratorio'].map((name, f) => ({ num: `0${f + 1}`, name, view: f, y: f * FH + 0.17, side: true })),
  { num: 'R', name: "Founder's Rooftop", view: 5, y: RY, side: true },
];
// Cabina dentro del núcleo, con una puerta hacia el vestíbulo (z) y otra hacia las plantas (x).
export const CAB = { x0: -4.2, x1: -3.38, z0: -1.47, z1: -0.58, h: 1.45 };
const EX = LOBBY.ex;
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

// ---------- mundo de colisiones: rejilla en planta de 1 u ----------
export function makeWorld(THREE: Three) {
  const boxes: Box[] = [];
  const seen: number[] = [];
  const big: number[] = [];
  const grid = new Map<number, number[]>();
  const key = (i: number, k: number) => (i + 512) * 2048 + (k + 512);
  let stamp = 0;
  const add = (b: Box) => {
    const id = boxes.push(b) - 1;
    seen.push(0);
    const [i0, i1, k0, k1] = [Math.floor(b.x0), Math.floor(b.x1), Math.floor(b.z0), Math.floor(b.z1)];
    if ((i1 - i0 + 1) * (k1 - k0 + 1) > 24) return void big.push(id);
    for (let i = i0; i <= i1; i++)
      for (let k = k0; k <= k1; k++) {
        const c = grid.get(key(i, k));
        if (c) c.push(id);
        else grid.set(key(i, k), [id]);
      }
  };
  // Medir miles de piezas tarda: fromScene solo apunta qué mide y dónde está, y las cajas se calculan al usarse (prime).
  const todo: [T.BufferGeometry, T.Matrix4, boolean][] = [];
  const prime = () => {
    const bb = new THREE.Box3();
    for (const [g, m, roof] of todo.splice(0)) {
      if (!g.boundingBox) g.computeBoundingBox();
      bb.copy(g.boundingBox!).applyMatrix4(m);
      const dx = bb.max.x - bb.min.x;
      const dz = bb.max.z - bb.min.z;
      if (Math.max(dx, dz) < 0.035 || bb.min.x >= 30 || bb.max.x <= -30 || bb.min.z >= 30 || bb.max.z <= -30) continue;
      const b = box(bb.min.x, bb.min.y, bb.min.z, bb.max.x, bb.max.y, bb.max.z, Math.min(dx, dz) < 1.6);
      b.roof = roof;
      add(b);
    }
  };
  const query = (x0: number, z0: number, x1: number, z1: number, fn: (b: Box) => void) => {
    if (todo.length) prime();
    stamp++;
    for (const id of big) fn(boxes[id]);
    for (let i = Math.floor(x0); i <= Math.floor(x1); i++)
      for (let k = Math.floor(z0); k <= Math.floor(z1); k++) {
        const c = grid.get(key(i, k));
        if (!c) continue;
        for (const id of c) {
          if (seen[id] === stamp) continue;
          seen[id] = stamp;
          fn(boxes[id]);
        }
      }
  };
  // Una caja por malla visible: lo decorativo diminuto se descarta y lo plano y enorme (forjados, alfombras) solo hace de suelo.
  const fromScene = (root: T.Object3D, skip: Set<T.Object3D>, roofRoot: T.Object3D) => {
    root.updateMatrixWorld(true);
    const visit = (o: T.Object3D, roof: boolean) => {
      if (skip.has(o) || o.userData.dynamic || (!o.visible && !roof)) return;
      const r = roof || o === roofRoot;
      const m = o as T.Mesh;
      if (m.isMesh && !(m as T.InstancedMesh).isInstancedMesh && !(m as T.SkinnedMesh).isSkinnedMesh) {
        const mats = [m.material].flat() as T.Material[];
        if (!mats.some((x) => x.colorWrite === false || (x.transparent && x.opacity === 0))) {
          todo.push([m.geometry, m.matrixWorld.clone(), r]);
        }
      }
      o.children.forEach((c) => visit(c, r));
    };
    visit(root, false);
  };
  // Cruce de un segmento con las cajas sólidas (paredes, vidrio, muebles): para no interactuar a través de ellas.
  // Se ignoran las cajas que contienen el objeto apuntado (su propio volumen o su vitrina).
  const blocked = (a: T.Vector3, b: T.Vector3, ignoreR: number, roofOn: boolean) => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    let hit = false;
    query(Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z), (q) => {
      if (hit || !q.wall || (q.roof && !roofOn)) return;
      const ex = Math.max(q.x0 - b.x, 0, b.x - q.x1);
      const ey = Math.max(q.y0 - b.y, 0, b.y - q.y1);
      const ez = Math.max(q.z0 - b.z, 0, b.z - q.z1);
      if (ex * ex + ey * ey + ez * ez < ignoreR * ignoreR) return;
      let t0 = 0.02;
      let t1 = 0.98;
      for (const [o, d, lo, hi] of [[a.x, dx, q.x0, q.x1], [a.y, dy, q.y0, q.y1], [a.z, dz, q.z0, q.z1]]) {
        if (Math.abs(d) < 1e-9) {
          if (o < lo || o > hi) return;
          continue;
        }
        let u = (lo - o) / d;
        let w = (hi - o) / d;
        if (u > w) [u, w] = [w, u];
        t0 = Math.max(t0, u);
        t1 = Math.min(t1, w);
        if (t0 > t1) return;
      }
      hit = true;
    });
    return hit;
  };
  return { boxes, add, prime, query, fromScene, blocked };
}
export type World = ReturnType<typeof makeWorld>;

// ---------- controlador del visitante ----------
export type Input = { fx: number; fz: number; run: boolean; lookX: number; lookY: number };
export function makeWalker(world: World, o: { roofOn: () => boolean; dyn: Box[]; dynGround: Box[]; people: () => number[][] }) {
  const R = FP.r;
  const p = { x: 0, y: 0, z: 0 };
  const v = { x: 0, z: 0 };
  const s = { vy: 0, yaw: 0, pitch: 0, eye: 0, bob: 0, stuck: 0, ride: null as number | null, dist: 0, speed: 0 };
  const near: Box[] = [];
  const band = (b: Box, feet: number) => b.wall && b.y1 > feet + FP.step && b.y0 < feet + FP.head && (!b.roof || o.roofOn());
  const gather = () => {
    near.length = 0;
    world.query(p.x - R - 0.05, p.z - R - 0.05, p.x + R + 0.05, p.z + R + 0.05, (b) => band(b, p.y) && near.push(b));
    for (const b of o.dyn) if (band(b, p.y) && b.x1 > p.x - R - 0.05 && b.x0 < p.x + R + 0.05 && b.z1 > p.z - R - 0.05 && b.z0 < p.z + R + 0.05) near.push(b);
  };
  // Suelo: la cara superior más alta bajo la huella (centro y cuatro puntos), sin pasar del escalón máximo.
  const groundAt = (x: number, z: number, feet: number) => {
    let g = -Infinity;
    const lim = feet + FP.step + 1e-4;
    const pts = [[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]];
    const roof = o.roofOn();
    const test = (b: Box) => {
      if (b.y1 > lim || b.y1 <= g || (b.roof && !roof)) return;
      for (const [a, c] of pts) {
        const px = x + a * R;
        const pz = z + c * R;
        if (px >= b.x0 - 1e-4 && px <= b.x1 + 1e-4 && pz >= b.z0 - 1e-4 && pz <= b.z1 + 1e-4) return void (g = b.y1);
      }
    };
    world.query(x - R, z - R, x + R, z + R, test);
    o.dynGround.forEach(test);
    return g;
  };
  // Empuja la cápsula fuera de cada caja (punto más cercano del rectángulo) y quita a la velocidad la componente contra ella:
  // así se desliza junto a paredes y esquinas sin vibrar.
  const resolve = () => {
    let inside = false;
    for (let it = 0; it < 4; it++) {
      gather();
      let any = false;
      for (const b of near) {
        const cx = clamp(p.x, b.x0, b.x1);
        const cz = clamp(p.z, b.z0, b.z1);
        const dx = p.x - cx;
        const dz = p.z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= R * R - 1e-7) continue;
        any = true;
        let nx = 0;
        let nz = 0;
        let pen = 0;
        if (d2 > 1e-10) {
          const d = Math.sqrt(d2);
          nx = dx / d;
          nz = dz / d;
          pen = R - d;
        } else {
          const f = [p.x - b.x0, b.x1 - p.x, p.z - b.z0, b.z1 - p.z];
          const m = Math.min(...f);
          [nx, nz] = m === f[0] ? [-1, 0] : m === f[1] ? [1, 0] : m === f[2] ? [0, -1] : [0, 1];
          pen = m + R;
          inside = it === 3;
        }
        p.x += nx * (pen + 1e-4);
        p.z += nz * (pen + 1e-4);
        const vn = v.x * nx + v.z * nz;
        if (vn < 0) {
          v.x -= vn * nx;
          v.z -= vn * nz;
        }
      }
      for (const q of o.people()) {
        if (Math.abs(q[1] - p.y) > 0.6) continue;
        const dx = p.x - q[0];
        const dz = p.z - q[2];
        const d = Math.hypot(dx, dz);
        const rr = R + 0.11;
        if (d >= rr || d < 1e-6) continue;
        any = true;
        p.x += (dx / d) * (rr - d);
        p.z += (dz / d) * (rr - d);
      }
      if (!any) break;
    }
    return inside;
  };
  // ¿Hay sitio para la cápsula aquí? (puntos de aparición y recuperación)
  const free = (x: number, y: number, z: number) => {
    const g = groundAt(x, z, y + 0.05);
    if (!Number.isFinite(g) || Math.abs(g - y) > 0.2) return false;
    let ok = true;
    world.query(x - R - 0.06, z - R - 0.06, x + R + 0.06, z + R + 0.06, (b) => {
      if (!ok || !band(b, g)) return;
      const dx = x - clamp(x, b.x0, b.x1);
      const dz = z - clamp(z, b.z0, b.z1);
      if (dx * dx + dz * dz < (R + 0.06) ** 2) ok = false;
    });
    return ok && o.people().every((q) => Math.abs(q[1] - g) > 0.6 || Math.hypot(q[0] - x, q[2] - z) > R + 0.2);
  };
  // Busca el punto libre más cercano al preferido, en anillos de 8 cm.
  const findFree = (x: number, y: number, z: number) => {
    for (let r = 0; r < 1.6; r += 0.08)
      for (let k = 0, n = Math.max(1, Math.round((r * 2 * Math.PI) / 0.08)); k < n; k++) {
        const a = (k / n) * Math.PI * 2;
        const px = x + Math.cos(a) * r;
        const pz = z + Math.sin(a) * r;
        if (free(px, y, pz)) return [px, groundAt(px, pz, y + 0.05), pz];
      }
    return [x, y, z];
  };
  const place = (x: number, y: number, z: number, yaw: number) => {
    [p.x, p.y, p.z] = findFree(x, y, z);
    v.x = v.z = s.vy = 0;
    s.yaw = yaw;
    s.pitch = -0.04;
    s.eye = p.y + FP.eye;
    s.stuck = 0;
  };

  const step = (dt: number, inp: Input, sens: number, frozen: boolean) => {
    s.yaw -= inp.lookX * sens;
    s.pitch = clamp(s.pitch - inp.lookY * sens, -1.4835, 1.4835); // ±85°
    // Movimiento relativo a la orientación horizontal, diagonal normalizada, aceleración y frenada suaves.
    let fx = frozen ? 0 : inp.fx;
    let fz = frozen ? 0 : inp.fz;
    const l = Math.hypot(fx, fz);
    if (l > 1) (fx /= l), (fz /= l);
    const sp = inp.run ? FP.run : FP.walk;
    const sin = Math.sin(s.yaw);
    const cos = Math.cos(s.yaw);
    const tx = (fx * cos - fz * sin) * sp;
    const tz = (-fx * sin - fz * cos) * sp;
    const k = 1 - Math.exp(-dt * (l > 0.01 ? 9 : 12));
    v.x += (tx - v.x) * k;
    v.z += (tz - v.z) * k;
    if (Math.hypot(v.x, v.z) < 0.002) v.x = v.z = 0;
    // Subpasos de 4 cm como máximo: aunque caigan los FPS, la cápsula nunca salta una pared.
    const ox = p.x;
    const oz = p.z;
    const n = Math.max(1, Math.ceil((Math.hypot(v.x, v.z) * dt) / 0.04));
    let inside = false;
    for (let i = 0; i < n; i++) {
      const bx = p.x;
      const bz = p.z;
      p.x += (v.x * dt) / n;
      p.z += (v.z * dt) / n;
      inside = resolve();
      // Borde: nunca se camina hacia un desnivel de más de 0,6 u (hueco del ascensor, vacío exterior).
      if (s.ride === null && groundAt(p.x, p.z, p.y) < p.y - 0.6) {
        p.x = bx;
        p.z = bz;
        v.x = v.z = 0;
      }
    }
    if (n === 1 && !Math.hypot(v.x, v.z)) inside = resolve(); // las puertas y las personas también empujan en reposo
    // Gravedad, suelo y escalones.
    const g = groundAt(p.x, p.z, p.y);
    if (s.ride !== null) {
      p.y = s.ride;
      s.vy = 0;
    } else if (g >= p.y - 1e-3) {
      p.y = g;
      s.vy = 0;
    } else {
      s.vy -= FP.g * dt;
      p.y = Math.max(g, p.y + s.vy * dt);
      if (p.y === g) s.vy = 0;
    }
    const moved = Math.hypot(p.x - ox, p.z - oz);
    s.speed = moved / Math.max(dt, 1e-4);
    s.dist += moved;
    // Atascado (dentro de un volumen o sin suelo): se avisa para recolocar en un punto seguro.
    s.stuck = inside || !Number.isFinite(g) ? s.stuck + dt : 0;
    const target = p.y + FP.eye;
    s.eye = s.ride !== null ? target : s.eye + (target - s.eye) * (1 - Math.exp(-dt * 16));
    return moved;
  };
  return { p, v, s, step, place, free, groundAt };
}
export type Walker = ReturnType<typeof makeWalker>;

// ---------- ascensor ----------
type Landing = { stop: number; axis: 'x' | 'z'; c: number; leaves: T.Object3D[]; block: Box; open: number; call: T.Vector3 };
export function buildLift(k: Kit, scene: T.Object3D) {
  const { THREE, M } = k;
  const { blk, plane } = tools(k);
  const root = new THREE.Group();
  root.userData.dynamic = true;
  scene.add(root);
  const steel = M.steel;
  const lit = (c: string, e: string, i = 1) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.38, metalness: 0.55, emissive: e, emissiveIntensity: i });
  const wallM = lit('#9a9ea4', '#2d3035', 1);
  const panelM = new THREE.MeshStandardMaterial({ color: '#16181b', roughness: 0.4 });
  const btnM = new THREE.MeshStandardMaterial({ color: '#f2c14e', emissive: '#f2a93b', emissiveIntensity: 1.6 });
  // Indicador digital compartido (dentro y fuera): planta actual y sentido.
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 64;
  const cx = cv.getContext('2d', { willReadFrequently: true })!;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const indM = M.screen(tex);
  let shown = '';
  const draw = (num: string, dir: number) => {
    const t = `${num}${dir > 0 ? ' ▲' : dir < 0 ? ' ▼' : ''}`;
    if (t === shown) return;
    shown = t;
    cx.fillStyle = '#060606';
    cx.fillRect(0, 0, 128, 64);
    cx.fillStyle = '#ffb347';
    cx.font = '700 38px ui-monospace, monospace';
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.fillText(t, 64, 34);
    tex.needsUpdate = true;
  };
  draw('01', 0);

  // Hojas: dos por puerta, de 0,3 u, que se separan 0,3 u cada una (puertas telescópicas de acero).
  const leaf = (axis: 'x' | 'z', x: number, y: number, z: number) => {
    const L = new THREE.Group();
    L.position.set(x, y, z);
    if (axis === 'z') L.rotation.y = Math.PI / 2;
    blk(0.305, DOOR, 0.02, steel, 0, 0, 0, L);
    blk(0.004, DOOR, 0.022, M.graphite, 0.15, 0, 0, L, false);
    root.add(L);
    return L;
  };
  const landings: Landing[] = [];
  const mk = (stop: number, axis: 'x' | 'z', fx: number, y: number, fz: number, call: [number, number, number]) => {
    const c = axis === 'x' ? fx : fz;
    const leaves = [-1, 1].map((sg) => (axis === 'x' ? leaf(axis, fx + sg * 0.1525, y, fz) : leaf(axis, fx, y, fz + sg * 0.1525)));
    const block = axis === 'x' ? box(fx - LIFT_W / 2 - 0.01, y, fz - 0.03, fx + LIFT_W / 2 + 0.01, y + DOOR, fz + 0.03) : box(fx - 0.03, y, fz - LIFT_W / 2 - 0.01, fx + 0.03, y + DOOR, fz + LIFT_W / 2 + 0.01);
    // Botonera de llamada junto a la puerta e indicador sobre el dintel.
    const ry = axis === 'x' ? 0 : Math.PI / 2;
    const bp = new THREE.Group();
    bp.position.set(...call);
    bp.rotation.y = ry;
    scene.add(bp);
    blk(0.07, 0.15, 0.012, M.graphite, 0, -0.075, 0, bp);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.01, 16), btnM);
    b.rotation.x = Math.PI / 2;
    b.position.set(0, 0, 0.009);
    bp.add(b);
    const ind = plane(0.16, 0.08, indM, axis === 'x' ? fx : fx + 0.012, y + DOOR + 0.13, axis === 'x' ? fz + 0.012 : fz, root, 0, ry);
    landings.push({ stop, axis, c, leaves, block, open: 0, call: new THREE.Vector3(...call) });
    return ind;
  };
  // Vestíbulo (00): en la cara frontal del núcleo. Plantas 01–04: en su muro izquierdo. Azotea: en la cara del núcleo.
  mk(0, 'x', EX, SLAB, -0.362, [EX - 0.68, SLAB + 0.86, -0.39]);
  for (let f = 0; f < N; f++) mk(f + 1, 'z', -3.035, f * FH + SLAB, LIFT_Z, [-3.075, f * FH + SLAB + 0.86, LIFT_Z + 0.7]);
  const roofInd = mk(5, 'z', -3.16, RY, LIFT_Z, [-3.175, RY + 0.86, LIFT_Z - 0.7]);

  // Umbrales de acero: el paso entre la planta y la cabina es continuo (sin huecos ni escalones).
  const sills: Box[] = [box(EX - 0.32, 0, -0.62, EX + 0.32, STOPS[0].y - 0.005, -0.36, false)];
  for (let f = 0; f < N; f++) sills.push(box(-3.39, f * FH + 0.1, LIFT_Z - 0.31, -3.02, f * FH + 0.165, LIFT_Z + 0.31, false));
  sills.push(box(-3.39, RY - 0.06, LIFT_Z - 0.31, -3.02, RY - 0.004, LIFT_Z + 0.31, false));
  sills.forEach((s, i) => {
    const m = blk(s.x1 - s.x0, 0.012, s.z1 - s.z0, M.graphite, (s.x0 + s.x1) / 2, s.y1 - 0.012, (s.z0 + s.z1) / 2, i === sills.length - 1 ? root : scene, false);
    if (i === sills.length - 1) m.userData.roofSill = true;
  });
  const roofSill = root.children[root.children.length - 1];

  // Cabina: suelo de piedra oscura, paredes de acero cepillado con luz propia, techo luminoso, pasamanos y botonera.
  const cab = new THREE.Group();
  root.add(cab);
  const { x0, x1, z0, z1, h } = CAB;
  const w = x1 - x0;
  const d = z1 - z0;
  const mx = (x0 + x1) / 2;
  const mz = (z0 + z1) / 2;
  blk(w, 0.052, d, M.graphite, mx, -0.05, mz, cab); // 2 mm sobre el césped: su borde quedaba a la misma cota
  blk(w - 0.04, 0.004, d - 0.04, lit('#3a3631', '#121110', 1), mx, 0, mz, cab, false);
  blk(0.02, h, d, wallM, x0 - 0.01, 0, mz, cab);
  blk(w, h, 0.02, wallM, mx, 0, z0 - 0.01, cab);
  blk(EX - LIFT_W / 2 - x0, h, 0.02, wallM, (x0 + EX - LIFT_W / 2) / 2, 0, z1 + 0.01, cab);
  blk(x1 - (EX + LIFT_W / 2), h, 0.02, wallM, (x1 + EX + LIFT_W / 2) / 2, 0, z1 + 0.01, cab);
  blk(LIFT_W, h - DOOR, 0.02, wallM, EX, DOOR, z1 + 0.01, cab);
  blk(0.02, h, LIFT_Z - LIFT_W / 2 - z0, wallM, x1 + 0.01, 0, (z0 + LIFT_Z - LIFT_W / 2) / 2, cab);
  blk(0.02, h, z1 - (LIFT_Z + LIFT_W / 2), wallM, x1 + 0.01, 0, (z1 + LIFT_Z + LIFT_W / 2) / 2, cab);
  blk(0.02, h - DOOR, LIFT_W, wallM, x1 + 0.01, DOOR, LIFT_Z, cab);
  blk(w, 0.03, d, lit('#ffffff', '#fff3df', 1.4), mx, h, mz, cab);
  blk(0.03, 0.03, d - 0.1, steel, x0 + 0.03, 0.52, mz, cab, false);
  blk(w - 0.1, 0.03, 0.03, steel, mx, 0.52, z0 + 0.03, cab, false);
  // Botonera en el machón entre las dos puertas: seis botones (00–04 y R) y el indicador encima.
  const pz = (z1 + LIFT_Z + LIFT_W / 2) / 2;
  blk(0.012, 0.42, 0.1, panelM, x1 - 0.004, 0.52, pz, cab);
  for (let i = 0; i < 6; i++) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.008, 14), btnM);
    b.rotation.z = Math.PI / 2;
    b.position.set(x1 - 0.012, 0.58 + i * 0.055, pz);
    cab.add(b);
    if (i === 5) b.userData.roofBtn = true;
  }
  const roofBtn = cab.children[cab.children.length - 1];
  plane(0.16, 0.08, indM, EX, DOOR + 0.06, z1 - 0.002, cab, 0, Math.PI);
  plane(0.16, 0.08, indM, x1 - 0.002, DOOR + 0.06, LIFT_Z, cab, 0, -Math.PI / 2);

  // Volúmenes de la cabina (se mueven con ella) y su suelo.
  const cabWalls = (y: number): Box[] => [
    box(x0 - 0.04, y, z0, x0, y + h, z1),
    box(x0, y, z0 - 0.04, x1, y + h, z0),
    box(x0, y, z1, EX - LIFT_W / 2, y + h, z1 + 0.04),
    box(EX + LIFT_W / 2, y, z1, x1, y + h, z1 + 0.04),
    box(x1, y, z0, x1 + 0.04, y + h, LIFT_Z - LIFT_W / 2),
    box(x1, y, LIFT_Z + LIFT_W / 2, x1 + 0.04, y + h, z1),
  ];
  const cabFloor = box(x0, -1, z0, x1, 0, z1, false);

  // Estado: parada actual, destino, puertas (0 cerrada … 1 abierta) y fase.
  const L = { s: 1, y: STOPS[1].y, from: 0, to: 0, t: 0, dur: 0, mode: 'idle' as 'idle' | 'closing' | 'moving' | 'opening' | 'open', door: 0, target: -1, wait: 0, trips: 0 };
  let roof = false;
  const at = (i: number) => STOPS[i];
  const call = (i: number) => {
    if (i === 5 && !roof) return false;
    if (L.mode === 'moving') return false;
    if (i === L.s) {
      if (L.mode !== 'open') L.mode = 'opening';
      L.wait = 0;
      return true;
    }
    L.target = i;
    L.mode = 'closing';
    return true;
  };
  const inCab = (x: number, y: number, z: number) => x > x0 - 0.02 && x < x1 + 0.02 && z > z0 - 0.02 && z < z1 + 0.02 && Math.abs(y - L.y) < 0.5;
  // Zona de paso de la puerta abierta (entre la planta y la cabina): mientras haya alguien no se cierra.
  const inDoor = (x: number, y: number, z: number) => {
    if (Math.abs(y - at(L.s).y) > 0.5) return false;
    return L.s === 0 ? Math.abs(x - EX) < LIFT_W / 2 + 0.1 && z > z1 - 0.25 && z < -0.15 : Math.abs(z - LIFT_Z) < LIFT_W / 2 + 0.1 && x > x1 - 0.25 && x < -2.85;
  };
  const dyn: Box[] = [];
  const dynGround: Box[] = [cabFloor];
  const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
  type Ev = 'open' | 'close' | 'ding' | 'move' | 'arrive';
  const update = (dt: number, pl: { x: number; y: number; z: number } | null, on: (e: Ev, at: T.Vector3) => void) => {
    const here = new THREE.Vector3((x0 + x1) / 2, L.y + 1, (z0 + z1) / 2);
    const inside = !!pl && inCab(pl.x, pl.y, pl.z);
    const doorway = !!pl && inDoor(pl.x, pl.y, pl.z);
    if (L.mode === 'opening') {
      if (L.door === 0) on('open', here);
      L.door = Math.min(1, L.door + dt / 0.85);
      if (L.door === 1) (L.mode = 'open'), (L.wait = 0);
    } else if (L.mode === 'open') {
      L.wait = doorway ? 0 : L.wait + dt;
      if (L.wait > (inside ? 6 : 3.5)) L.mode = 'closing';
    } else if (L.mode === 'closing') {
      if (doorway && L.door > 0) L.mode = 'opening'; // seguridad: alguien en el umbral
      else {
        if (L.door === 1) on('close', here);
        L.door = Math.max(0, L.door - dt / 0.85);
        if (L.door === 0) {
          if (L.target >= 0 && L.target !== L.s) {
            L.mode = 'moving';
            L.from = L.y;
            L.to = at(L.target).y;
            L.t = 0;
            L.dur = Math.max(1.1, Math.abs(L.to - L.from) / 1.2 + 0.9);
            on('move', here);
          } else L.mode = 'idle';
        }
      }
    } else if (L.mode === 'moving') {
      L.t = Math.min(1, L.t + dt / L.dur);
      L.y = L.from + (L.to - L.from) * ease(L.t);
      if (L.t === 1) {
        L.s = L.target;
        L.target = -1;
        L.mode = 'opening';
        if (inside) L.trips++;
        on('ding', here);
        on('arrive', here);
      }
    }
    cab.position.y = L.y;
    // Indicador: la parada más cercana a la cota de la cabina.
    let near = L.s;
    if (L.mode === 'moving') {
      let best = Infinity;
      STOPS.forEach((st, i) => {
        const dd = Math.abs(st.y - L.y);
        if (dd < best - 1e-3 && (i !== 0 || L.target === 0)) (best = dd), (near = i);
      });
    }
    draw(at(near).num, L.mode === 'moving' ? Math.sign(L.to - L.from) : 0);
    // Puertas de rellano: solo la de la parada actual se abre.
    dyn.length = 0;
    for (const ld of landings) {
      ld.open = ld.stop === L.s ? L.door : 0;
      const e = 0.1525 + ld.open * 0.3;
      ld.leaves.forEach((lf, i) => {
        const sg = i ? 1 : -1;
        if (ld.axis === 'x') lf.position.x = ld.c + sg * e;
        else lf.position.z = ld.c + sg * e;
      });
      if (ld.open < 0.88 && (ld.stop !== 5 || roof)) dyn.push(ld.block);
    }
    dyn.push(...cabWalls(L.y));
    cabFloor.y1 = L.y;
    cabFloor.y0 = L.y - 0.4;
    return { inside, riding: inside && L.mode === 'moving' ? L.y : null };
  };
  const setRoof = (on: boolean) => {
    roof = on;
    const rs = sills[sills.length - 1];
    const gi = dynGround.indexOf(rs);
    if (on && gi < 0) dynGround.push(rs);
    if (!on && gi >= 0) dynGround.splice(gi, 1);
    const ld = landings[5];
    ld.leaves.forEach((l) => (l.visible = on));
    roofInd.visible = roofSill.visible = roofBtn.visible = on;
  };
  setRoof(false);
  const panelAt = new THREE.Vector3(x1 - 0.02, 0, pz);
  return { L, call, update, dyn, dynGround, sills, landings, setRoof, inCab, panelAt, cab, stops: STOPS };
}
export type Lift = ReturnType<typeof buildLift>;

// Límite del recinto a pie: pilonas de acero en el borde de la acera y seto bajo en los costados y el fondo de la parcela.
// La calzada y el resto del mundo quedan fuera; las pilonas van tan juntas que no se cuela nadie entre ellas.
export const SITE = { x0: -10, x1: 9, z0: -6, z1: 8.3 };
export function buildBounds(k: Kit, scene: T.Object3D) {
  const { THREE, M } = k;
  const { blk } = tools(k);
  const { x0, x1, z0, z1 } = SITE;
  const n = Math.round((x1 - x0) / 0.42);
  const post = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.055, 0.34, 14), M.graphite, n + 1);
  const m = new THREE.Matrix4();
  for (let i = 0; i <= n; i++) post.setMatrixAt(i, m.makeTranslation(x0 + (i * (x1 - x0)) / n, 0.05 + 0.17, z1));
  post.castShadow = post.receiveShadow = true;
  scene.add(post);
  const hedge = M.hedge;
  blk(0.36, 0.5, z1 - z0, hedge, x0, 0, (z0 + z1) / 2, scene);
  blk(0.36, 0.5, z1 - z0, hedge, x1, 0, (z0 + z1) / 2, scene);
  blk(x1 - x0 + 0.36, 0.5, 0.36, hedge, (x0 + x1) / 2, 0, z0, scene);
  return [box(x0 - 0.1, 0, z1 - 0.06, x1 + 0.1, 0.39, z1 + 0.06)]; // la fila de pilonas, como un único volumen
}
