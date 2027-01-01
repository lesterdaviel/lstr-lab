import type * as T from 'three';
import { CONTACT } from '../../data/contact';
import { FH, SLAB, LOBBY, DOOR, LIFT_Z, LIFT_W, size, tools, tree, type Kit } from './architecture';
import { ACHIEVEMENTS, type Rarity } from '../achievements/catalog';
import { kelvin } from './materials';
import { buildSign, titanium, drawMark } from './brand3d';
import { WORDMARK, MONOGRAM } from '../brand/marks';

// Recepción coleccionable (retrato del fundador, directorio, tarjetas y la vitrina de logros del visitante)
// y la recompensa final: la azotea secreta, el rótulo dorado y la iluminación especial de la fachada.

const canvas = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d', { willReadFrequently: true })!);
  return cv;
};
const font = () => getComputedStyle(document.querySelector('h1') ?? document.body).fontFamily;
// Espera a que estén cargados los pesos que se van a dibujar en un lienzo (las fuentes web se cargan solo al usarse).
export const fontsReady = (specs: string[]) => Promise.all(specs.map((sp) => document.fonts?.load(sp))).catch(() => {});
const mono = () => `${getComputedStyle(document.documentElement).getPropertyValue('--font-plex') || 'monospace'}, ui-monospace, monospace`;
// Serif clásica: solo para el fundador y sus placas (contraste deliberado con la marca).
const SERIF = "'Iowan Old Style', 'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, serif";

// Foto del fundador (la aportó él mismo; cuadrada, 400 × 400).
export const PORTRAIT = '/img/fundador.webp';

// Placa conmemorativa del primer secreto, con la fecha en que este visitante lo descubrió.
const plaqueCanvas = (date: string) =>
  canvas(512, 280, (c) => {
    const g = c.createLinearGradient(0, 0, 512, 280);
    g.addColorStop(0, '#fff1b3');
    g.addColorStop(0.5, '#d99a2b');
    g.addColorStop(1, '#8a5a12');
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 280);
    c.strokeStyle = '#5a3a06';
    c.lineWidth = 6;
    c.strokeRect(14, 14, 484, 252);
    c.fillStyle = '#3a2604';
    c.textAlign = 'center';
    c.font = `600 34px ${SERIF}`;
    c.fillText('EL ORIGEN DEL UNIVERSO', 256, 92);
    c.font = `italic 30px ${SERIF}`;
    c.fillText('Y entonces se hizo la luz.', 256, 150);
    c.font = `22px ${SERIF}`;
    c.fillText(date ? `Descubierto el ${new Date(date).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}` : '', 256, 214);
  });

export const DIRECTORY = [
  ['04', 'Laboratorio'],
  ['03', 'Agentes de IA'],
  ['02', 'Dota 2 Career Sim'],
  ['01', 'LIFE//SIM'],
  ['00', 'Recepción'],
] as const;

export const ROOF_TEXT = 'Si has llegado hasta aquí, probablemente conoces mi portfolio mejor que yo. Gracias por tomarte el tiempo de explorar todo lo que he construido.';

const METAL: Record<Rarity, [face: string, rim: string, metal: number, rough: number]> = {
  common: ['#cfd4da', '#eef0f3', 1, 0.38],
  uncommon: ['#18a464', '#c9ced6', 0.2, 0.2],
  rare: ['#2c6be0', '#dfe8f5', 0.3, 0.12],
  epic: ['#9b6bff', '#c7b6ff', 0.9, 0.25],
  legendary: ['#e3a83a', '#ffe08a', 1, 0.18],
  mythic: ['#151518', '#e3a83a', 0.7, 0.3],
};

export function buildReception(k: Kit, scene: T.Object3D) {
  const { THREE, M } = k;
  const { blk, plane } = tools(k);
  const { x0, x1, z0, z1, H } = LOBBY;
  const ceil = H - 0.2;
  const cz = (z0 + z1) / 2; // centro de la pared de nogal: ahí cuelga el retrato
  const tex = (cv: HTMLCanvasElement) => {
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  const brass = new THREE.MeshPhysicalMaterial({ color: '#c9a14a', metalness: 1, roughness: 0.28 });
  const walnut = new THREE.MeshStandardMaterial({ color: '#544236', roughness: 0.55 });

  // Pared de nogal con lamas a lo largo de todo el costado derecho: directorio al fondo, retrato en el centro
  // (sobre un paño liso, sin lamas, como en una galería) y la vitrina junto a la entrada.
  const wx = x1 - 0.012;
  blk(0.02, ceil - SLAB - 0.02, z1 - z0 - 0.06, walnut, wx, SLAB, (z0 + z1 - 0.06) / 2, scene);
  for (let z = z0 + 0.05; z < z1 - 0.08; z += 0.07) if (Math.abs(z - cz) > 0.62) blk(0.012, ceil - SLAB - 0.04, 0.025, M.graphite, wx - 0.016, SLAB + 0.01, z, scene, false);

  // Retrato del fundador: un 15 % mayor, centrado en la pared de nogal y con la zona de espera enfrente para mirarlo.
  const photo = new THREE.TextureLoader().load(PORTRAIT);
  photo.colorSpace = THREE.SRGBColorSpace;
  photo.anisotropy = 4;
  const FR = 0.506; // marco (antes 0,44)
  const fy = SLAB + 0.95; // canto inferior del marco
  blk(0.03, FR, FR, brass, wx - 0.04, fy, cz, scene);
  plane(0.437, 0.437, new THREE.MeshStandardMaterial({ map: photo, roughness: 0.7 }), wx - 0.058, fy + FR / 2, cz, scene, 0, -Math.PI / 2);
  // Foco de museo: lámpara de cuadro de latón sobre el marco y un proyector cálido y estrecho desde el techo.
  blk(0.08, 0.012, 0.02, brass, wx - 0.05, fy + FR + 0.07, cz, scene);
  blk(0.05, 0.025, 0.34, brass, wx - 0.1, fy + FR + 0.05, cz, scene);
  blk(0.03, 0.004, 0.3, new THREE.MeshStandardMaterial({ color: '#fff1d6', emissive: '#ffc27a', emissiveIntensity: 2.2 }), wx - 0.1, fy + FR + 0.046, cz, scene, false);
  const spot = new THREE.SpotLight(kelvin(THREE, 4200), 0.55, 3.4, 0.4, 0.9, 2);
  spot.position.set(x1 - 0.8, ceil - 0.06, cz);
  spot.target.position.set(wx, fy + FR / 2, cz);
  scene.add(spot, spot.target);
  const cap = canvas(640, 112, (c) => {
    c.fillStyle = '#e9e1cf';
    c.fillRect(0, 0, 640, 112);
    c.fillStyle = '#2c2f33';
    c.textAlign = 'center';
    c.font = `600 40px ${SERIF}`;
    c.fillText('Lester Gutiérrez', 320, 54);
    c.font = `italic 26px ${SERIF}`;
    c.fillText('Fundador', 320, 92);
  });
  plane(0.23, 0.04, new THREE.MeshStandardMaterial({ map: tex(cap), roughness: 0.6 }), wx - 0.03, fy - 0.07, cz, scene, 0, -Math.PI / 2);

  // Pared del fondo: LSTR LAB en letras de titanio retroiluminadas, centrado sobre el mostrador y el ascensor, y el descriptor debajo.
  const wall = new THREE.Group();
  wall.position.set((x0 + x1) / 2 - 0.02, SLAB, z0);
  scene.add(wall);
  // Grafito oscuro sobre el hormigón claro (máximo contraste), con halo cálido de retroiluminación.
  const graphiteMetal = new THREE.MeshPhysicalMaterial({ color: '#25272b', metalness: 0.75, roughness: 0.34, clearcoat: 0.3, envMapIntensity: 0.9 });
  const LH = 0.17; // altura de LSTR LAB
  const lw = buildSign(THREE, WORDMARK, { height: LH, depth: 0.024, standoff: 0.028, material: graphiteMetal, glow: '#ffd2a0', glowOpacity: 0.42 });
  lw.position.y = 1.86;
  wall.add(lw);
  // Inscripciones secundarias: texto de alta resolución (fuentes ya cargadas), letras grafito separadas 8 mm del muro
  // y una sombra de contacto desenfocada detrás; sin superficies coplanares (nada de z-fighting).
  const inscription = (text: string, cap: number, y: number, weight: number, track: number) => {
    const fam = getComputedStyle(document.documentElement).getPropertyValue('--font-grotesk').trim() || 'sans-serif';
    const F = 200; // px por em
    const draw = (blur: number) => {
      const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
      probe.font = `${weight} ${F}px ${fam}`;
      (probe as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${track * F}px`;
      const w = Math.ceil(probe.measureText(text).width - track * F) + 40;
      return canvas(w, Math.round(F * 1.1), (c) => {
        c.font = probe.font;
        (c as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${track * F}px`;
        c.filter = blur ? `blur(${blur}px)` : 'none';
        c.fillStyle = '#fff';
        c.fillText(text, 20, F * 0.86);
      });
    };
    const sharp = draw(0);
    const hW = (cap / 0.7) * 1.1; // altura del lienzo en escena: mayúsculas de Space Grotesk ≈ 0,7 em
    const wW = (hW * sharp.width) / sharp.height;
    const t = tex(sharp);
    t.anisotropy = 8;
    const letters = new THREE.Mesh(new THREE.PlaneGeometry(wW, hW), new THREE.MeshStandardMaterial({ color: '#2a2c31', metalness: 0.55, roughness: 0.4, alphaMap: t, transparent: true, alphaTest: 0.35, depthWrite: false }));
    letters.position.set(0, y, 0.008);
    letters.renderOrder = 3;
    const shadowT = tex(draw(6));
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(wW, hW), new THREE.MeshBasicMaterial({ color: '#000000', alphaMap: shadowT, transparent: true, opacity: 0.32, depthWrite: false }));
    shadow.position.set(0.0012, y - 0.0018, 0.003);
    shadow.renderOrder = 2;
    wall.add(shadow, letters);
  };
  const lines = () => {
    inscription('GAME DEVELOPMENT & AI', LH * 0.28, 1.708, 600, 0.16);
    inscription('MADRID — EST. 2026', LH * 0.2, 1.636, 500, 0.24);
  };
  const gk = getComputedStyle(document.documentElement).getPropertyValue('--font-grotesk').trim() || 'sans-serif';
  void fontsReady([`600 40px ${gk}`, `500 40px ${gk}`]).then(lines);
  // Iluminación frontal: bañador lineal en el techo y su abanico de luz cálida sobre el muro (aditivo, sin luces nuevas).
  blk(1.1, 0.03, 0.06, M.graphite, 0, ceil - SLAB - 0.03, 0.22, wall, false);
  blk(1.04, 0.006, 0.03, M.deco, 0, ceil - SLAB - 0.034, 0.22, wall, false);
  const wash = canvas(64, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#ffd9ad');
    g.addColorStop(0.55, '#ffd9ad55');
    g.addColorStop(1, '#ffd9ad00');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 256);
    // Bordes laterales difuminados: abanico de luz sin cantos rectos.
    const h = c.createLinearGradient(0, 0, 64, 0);
    h.addColorStop(0, '#0000');
    h.addColorStop(0.3, '#000f');
    h.addColorStop(0.7, '#000f');
    h.addColorStop(1, '#0000');
    c.globalCompositeOperation = 'destination-in';
    c.fillStyle = h;
    c.fillRect(0, 0, 64, 256);
  });
  const washTop = ceil - SLAB - 0.04;
  const washMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.3, washTop - 1.45), new THREE.MeshBasicMaterial({ map: tex(wash), transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  washMesh.position.set(0, (washTop + 1.45) / 2, 0.0015);
  washMesh.renderOrder = 1;
  wall.add(washMesh);

  // Directorio de plantas al fondo de la pared de nogal, junto al ascensor.
  const dir = canvas(360, 420, (c) => {
    c.fillStyle = '#141414';
    c.fillRect(0, 0, 360, 420);
    drawMark(c, WORDMARK, 28, 34, 26, '#F2F0EA');
    c.fillStyle = '#A6A39C';
    c.font = `500 15px ${mono()}`;
    c.fillText('DIRECTORIO', 28, 92);
    c.fillStyle = '#FF5318';
    c.fillRect(28, 104, 10, 2);
    DIRECTORY.forEach(([n, t], i) => {
      c.fillStyle = '#A6A39C';
      c.font = `500 20px ${mono()}`;
      c.fillText(n, 28, 150 + i * 54);
      c.fillStyle = '#F2F0EA';
      c.font = `500 21px ${font()}`;
      c.fillText(t.toUpperCase(), 82, 150 + i * 54);
      c.fillStyle = '#ffffff1f';
      c.fillRect(28, 166 + i * 54, 304, 1);
    });
  });
  const dz = -0.1;
  blk(0.02, 0.5, 0.42, M.graphite, wx - 0.034, SLAB + 0.86, dz, scene);
  plane(0.36, 0.44, new THREE.MeshStandardMaterial({ map: tex(dir), roughness: 0.5 }), wx - 0.045, SLAB + 1.11, dz, scene, 0, -Math.PI / 2);

  // Tarjetas de visita: cartulina negra mate de alto gramaje (proporción real 85 × 55 mm) en un soporte de plata
  // cepillada. La de arriba se eleva al consultarla (lift); su cara lleva el logotipo en relieve y tipografía blanca.
  const CW = 0.06, CD = CW * (55 / 85), CT = 0.0011;
  const silver = new THREE.MeshPhysicalMaterial({ color: '#c8cbd0', metalness: 1, roughness: 0.32, anisotropy: 0.7 });
  const paper = new THREE.MeshStandardMaterial({ color: '#151517', roughness: 0.92 });
  const cards = new THREE.Group();
  cards.position.set(-4.5, SLAB + 0.65, 0.3);
  cards.rotation.y = 0.12;
  scene.add(cards);
  blk(CW + 0.012, 0.004, CD + 0.012, silver, 0, 0, 0, cards); // base
  blk(CW + 0.012, 0.012, 0.0025, silver, 0, 0.004, -(CD / 2 + 0.0047), cards, false); // tope trasero
  blk(0.0025, 0.007, CD + 0.012, silver, -(CW / 2 + 0.0047), 0.004, 0, cards, false);
  blk(0.0025, 0.007, CD + 0.012, silver, CW / 2 + 0.0047, 0.004, 0, cards, false);
  for (let i = 0; i < 7; i++) {
    const c = blk(CW, CT, CD, paper, 0, 0.004 + i * CT, 0, cards, false);
    c.rotation.y = Math.sin(i * 2.3) * 0.025;
  }
  const drawFace = (c: CanvasRenderingContext2D) => {
    c.fillStyle = '#141416';
    c.fillRect(0, 0, 1024, 662);
    drawMark(c, WORDMARK, 72, 70, 52, '#f2f0ea');
    c.fillStyle = '#b8bcc2';
    c.fillRect(72, 150, 180, 3);
    c.fillStyle = '#f2f0ea';
    c.font = `700 64px ${font()}`;
    c.fillText('Lester Gutiérrez', 72, 500);
    c.fillStyle = '#c9ccd1';
    c.font = `500 30px ${mono()}`;
    c.fillText(CONTACT.role.toUpperCase(), 72, 552, 880);
    c.fillStyle = '#f2f0ea99';
    c.fillText('MADRID, SPAIN', 72, 600);
  };
  const faceCv = canvas(1024, 662, drawFace);
  const bump = canvas(1024, 662, (c) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, 1024, 662);
    drawMark(c, WORDMARK, 72, 70, 52, '#fff');
  });
  const top = new THREE.Group();
  top.position.y = 0.004 + 7 * CT;
  cards.add(top);
  blk(CW, CT, CD, paper, 0, 0, 0, top, false);
  const faceMat = new THREE.MeshStandardMaterial({ map: tex(faceCv), bumpMap: tex(bump), bumpScale: 1.5, roughness: 0.88 });
  plane(CW, CD, faceMat, 0, CT + 0.0002, 0, top, -Math.PI / 2, 0);
  void fontsReady([`700 40px ${font()}`, `500 40px ${mono()}`]).then(() => {
    drawFace(faceCv.getContext('2d', { willReadFrequently: true })!);
    faceMat.map!.needsUpdate = true;
  });
  let liftOn = 0;
  k.anim.push(() => {
    const goal = liftOn;
    const cur = top.userData.l ?? 0;
    const n = cur + (goal - cur) * 0.12;
    top.userData.l = n;
    top.position.y = 0.004 + 7 * CT + n * 0.05;
    top.position.z = n * 0.03;
    top.rotation.x = n * 0.9;
  });

  // Vitrina VISITOR HALL OF FAME junto a la entrada: metal oscuro, vidrio, fondo de nogal y luz cálida; una peana por logro (5 por fila).
  const cab = new THREE.Group();
  cab.position.set(wx - 0.11, SLAB, z1 - 0.6);
  cab.rotation.y = -Math.PI / 2;
  scene.add(cab);
  const W = 0.8;
  blk(W, 0.1, 0.18, M.graphite, 0, 0, 0, cab);
  blk(W + 0.02, 0.04, 0.19, M.graphite, 0, 1.24, 0, cab);
  for (const sx of [-1, 1]) blk(0.025, 1.14, 0.18, M.graphite, sx * (W / 2 - 0.012), 0.1, 0, cab);
  blk(W - 0.05, 1.14, 0.012, walnut, 0, 0.1, -0.08, cab, false);
  const ROWS = [0.94, 0.66, 0.38, 0.1];
  for (const y of ROWS.slice(0, -1)) blk(W - 0.05, 0.008, 0.15, M.rail, 0, y, 0, cab, false);
  blk(W - 0.1, 0.01, 0.02, M.warm, 0, 1.22, 0.03, cab, false);
  const glass = plane(W - 0.05, 1.14, M.rail, 0, 0.67, 0.088, cab);
  glass.renderOrder = 2;
  plane(0.72, 0.072, M.sign('VISITOR HALL OF FAME', '#e9d7b0', 10, 0.4), 0, 1.4, -0.06, cab);

  const medals = new THREE.Group(); // detalle: solo se ve al entrar en recepción
  cab.add(medals);
  const ghostMat = new THREE.MeshStandardMaterial({ color: '#0d0d10', roughness: 0.8, transparent: true, opacity: 0.45 });
  const disc = new THREE.CylinderGeometry(0.048, 0.048, 0.008, 28);
  const ring = new THREE.TorusGeometry(0.048, 0.006, 8, 32);
  const slots = ACHIEVEMENTS.map((a, i) => {
    const col = i % 5;
    const row = Math.floor(i / 5);
    const x = (col - 2) * 0.15;
    const y = ROWS[row];
    blk(0.06, 0.022, 0.05, walnut, x, y + 0.008, 0, medals);
    blk(0.006, 0.05, 0.006, brass, x, y + 0.03, -0.01, medals, false);
    const [face, rim, metalness, roughness] = METAL[a.rarity];
    const mat = new THREE.MeshPhysicalMaterial({ color: face, metalness, roughness, clearcoat: 0.6, iridescence: a.rarity === 'epic' ? 1 : 0 });
    const on = new THREE.Group();
    on.position.set(x, y + 0.13, 0.005);
    on.rotation.x = Math.PI / 2;
    medals.add(on);
    on.add(new THREE.Mesh(disc, mat));
    const r = new THREE.Mesh(ring, new THREE.MeshPhysicalMaterial({ color: rim, metalness: 1, roughness: 0.2 }));
    r.rotation.x = Math.PI / 2;
    on.add(r);
    const off = new THREE.Mesh(disc, ghostMat); // silueta del logro pendiente
    off.position.copy(on.position);
    off.rotation.x = Math.PI / 2;
    off.scale.setScalar(0.92);
    medals.add(off);
    return { id: a.id, on, off };
  });

  // Placa dorada junto al retrato: aparece con EL ORIGEN DEL UNIVERSO.
  const plaqueMat = new THREE.MeshStandardMaterial({ map: tex(plaqueCanvas('')), metalness: 0.6, roughness: 0.3 });
  const plaque = plane(0.22, 0.12, plaqueMat, wx - 0.03, fy + 0.2, cz - 0.45, scene, 0, -Math.PI / 2);
  plaque.visible = false;

  // Zona de impacto para entrar en recepción con un clic desde fuera.
  const hit = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, H, z1 - z0), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
  hit.position.set((x0 + x1) / 2, H / 2, cz);
  hit.userData.floor = 4;
  scene.add(hit);

  return {
    medals,
    hit,
    lift: (on: boolean) => void (liftOn = on ? 1 : 0),
    sync: (u: Record<string, string>) => {
      slots.forEach((s) => ((s.on.visible = !!u[s.id]), (s.off.visible = !u[s.id])));
      if (u.origin && !plaque.visible) {
        plaqueMat.map?.dispose();
        plaqueMat.map = tex(plaqueCanvas(u.origin));
        plaqueMat.needsUpdate = true;
      }
      plaque.visible = !!u.origin;
    },
  };
}

// THE FOUNDER'S ROOFTOP: terraza sobre la cubierta del ático, solo para quien lo ha explorado todo.
export const ROOF = { x: -1.85, z: -0.78, W: 2.5, D: 3.85 };
export function buildRooftop(k: Kit, scene: T.Object3D, cuts: T.Object3D[], n: number) {
  const { THREE, M, anim } = k;
  const { blk, cyl, plane, planter } = tools(k);
  const g = new THREE.Group();
  scene.add(g);
  const y0 = n * FH;
  const Y = y0 + 0.42; // cota de la tarima
  const { x, z, W, D } = ROOF;
  const gold = new THREE.MeshPhysicalMaterial({ color: '#e8b04a', metalness: 1, roughness: 0.16, emissive: '#5a3a06', emissiveIntensity: 0.4 });
  const teak = M.oak(W, D, true);
  const cushion = new THREE.MeshStandardMaterial({ color: '#ece6da', roughness: 0.95 });
  const bulb = new THREE.MeshStandardMaterial({ color: '#fff1d6', emissive: '#ffb45e', emissiveIntensity: 3 });

  blk(W, 0.18, D, teak, x, y0 + 0.24, z, g);
  for (const [w, d, cx, cz] of [[W, 0.02, x, z + D / 2], [W, 0.02, x, z - D / 2], [0.02, D, x + W / 2, z], [0.02, D * 0.42, x - W / 2, z + D * 0.29]] as const) {
    blk(w, 0.5, d, M.rail, cx, Y, cz, g, false);
    blk(w + (w > 1 ? 0.02 : 0.04), 0.025, d + (d > 1 ? 0.02 : 0.04), M.graphite, cx, Y + 0.5, cz, g);
  }

  // Sofás de exterior en L y chimenea decorativa.
  const sofa = (sx: number, sz: number, ry: number, len: number) => {
    const s = new THREE.Group();
    s.position.set(sx, Y, sz);
    s.rotation.y = ry;
    g.add(s);
    blk(len, 0.1, 0.36, teak, 0, 0, 0, s);
    blk(len - 0.06, 0.08, 0.32, cushion, 0, 0.1, 0.01, s);
    blk(len - 0.06, 0.2, 0.08, cushion, 0, 0.16, -0.13, s);
    for (const e of [-1, 1]) blk(0.05, 0.22, 0.36, teak, e * (len / 2 - 0.025), 0, 0, s);
    for (let i = 0; i < 2; i++) blk(0.16, 0.14, 0.05, new THREE.MeshStandardMaterial({ color: i ? '#c2492b' : '#2a9d8f', roughness: 0.9 }), (i - 0.5) * (len * 0.55), 0.18, -0.08, s).rotation.x = -0.25;
  };
  sofa(x, z - D / 2 + 0.38, 0, 1.1);
  sofa(x - W / 2 + 0.38, z - 0.25, Math.PI / 2, 0.95);
  blk(0.7, 0.16, 0.38, M.concrete(0.7, 0.38), x, Y, z - 0.42, g);
  blk(0.5, 0.02, 0.18, M.graphite, x, Y + 0.16, z - 0.42, g);
  const flames: T.Mesh[] = [];
  const flameMat = new THREE.MeshStandardMaterial({ color: '#ffd29a', emissive: '#ff8a2a', emissiveIntensity: 3.2, transparent: true, opacity: 0.9 });
  for (let i = 0; i < 6; i++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.14, 7), flameMat);
    f.position.set(x - 0.2 + i * 0.08, Y + 0.24, z - 0.42);
    g.add(f);
    flames.push(f);
  }
  anim.push((t) => flames.forEach((f, i) => (f.scale.y = 0.75 + Math.sin(t * 9 + i * 1.7) * 0.18 + Math.sin(t * 15 + i) * 0.08)));
  const fire = new THREE.PointLight('#ff9a4a', 1.6, 3.2, 2);
  fire.position.set(x, Y + 0.45, z - 0.42);
  g.add(fire);

  // Plantas en jardineras y guirnalda de luz cálida.
  for (const [px, pz, s] of [[x - W / 2 + 0.28, z - D / 2 + 0.28, 0.7], [x + W / 2 - 0.26, z - D / 2 + 0.3, 0.6], [x + W / 2 - 0.26, z + D / 2 - 0.3, 0.5]] as const) {
    tree(k, px, pz, s, g, planter(0.34, 0.3, 0.34, M.concrete(0.34, 0.3), px, Y, pz, g, 0.035));
  }
  const posts = [[x - W / 2 + 0.12, z + D / 2 - 0.12], [x + W / 2 - 0.12, z + D / 2 - 0.12]];
  for (const [px, pz] of posts) cyl(0.012, 1.15, M.graphite, px, Y, pz, g);
  for (let i = 1; i < 12; i++) {
    const u = i / 12;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), bulb);
    b.position.set(posts[0][0] + (posts[1][0] - posts[0][0]) * u, Y + 1.12 - Math.sin(u * Math.PI) * 0.16, posts[0][1]);
    g.add(b);
  }

  // Mesa de diseño con dos sillas.
  cyl(0.24, 0.025, new THREE.MeshPhysicalMaterial({ color: '#ece9e2', roughness: 0.2, clearcoat: 1 }), x + 0.75, Y + 0.42, z + 0.75, g);
  cyl(0.025, 0.42, M.graphite, x + 0.75, Y, z + 0.75, g);
  for (const s of [-1, 1]) {
    blk(0.2, 0.03, 0.2, teak, x + 0.75 + s * 0.36, Y + 0.25, z + 0.75, g);
    blk(0.03, 0.22, 0.2, teak, x + 0.75 + s * 0.47, Y + 0.25, z + 0.75, g);
    for (const lx of [-0.08, 0.08]) for (const lz of [-0.08, 0.08]) blk(0.015, 0.25, 0.015, M.graphite, x + 0.75 + s * 0.36 + lx, Y, z + 0.75 + lz, g, false);
  }

  // Telescopio sobre trípode, apuntando a la ciudad.
  const tel = new THREE.Group();
  tel.position.set(x - W / 2 + 0.4, Y, z + D / 2 - 0.45);
  g.add(tel);
  for (let i = 0; i < 3; i++) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.62, 6), M.graphite);
    const a = (i / 3) * Math.PI * 2;
    leg.position.set(Math.cos(a) * 0.09, 0.29, Math.sin(a) * 0.09);
    leg.rotation.set(Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3);
    tel.add(leg);
  }
  const tube = new THREE.Group();
  tube.position.y = 0.6;
  tube.rotation.set(0.5, 0.6, 0);
  tel.add(tube);
  const tb = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.5, 16), new THREE.MeshPhysicalMaterial({ color: '#f4f2ee', roughness: 0.3, clearcoat: 1 }));
  tb.rotation.x = Math.PI / 2;
  tube.add(tb);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.05, 16), gold);
  cap.rotation.x = Math.PI / 2;
  cap.position.z = 0.24;
  tube.add(cap);

  // Escultura del sol dorado sobre peana: gira muy despacio.
  blk(0.22, 0.4, 0.22, M.concrete(0.22, 0.4), x + W / 2 - 0.4, Y, z - 1.15, g);
  const sun = new THREE.Group();
  sun.position.set(x + W / 2 - 0.4, Y + 0.62, z - 1.15);
  g.add(sun);
  sun.add(new THREE.Mesh(new THREE.SphereGeometry(0.1, 24, 16), gold));
  for (let i = 0; i < 12; i++) {
    const ray = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.12, 6), gold);
    const a = (i / 12) * Math.PI * 2;
    ray.position.set(Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0);
    ray.rotation.z = a - Math.PI / 2;
    sun.add(ray);
  }
  anim.push((t) => (sun.rotation.z = t * 0.15));

  // Placa de bienvenida en el núcleo y la puerta del ascensor que ahora llega hasta aquí.
  const roofPlaque = canvas(768, 520, (c) => {
    c.fillStyle = '#121214';
    c.fillRect(0, 0, 768, 520);
    c.strokeStyle = '#e0a637';
    c.lineWidth = 4;
    c.strokeRect(18, 18, 732, 484);
    c.fillStyle = '#e0a637';
    c.font = `600 40px ${SERIF}`;
    c.textAlign = 'center';
    c.fillText("THE FOUNDER'S ROOFTOP", 384, 92);
    c.fillStyle = '#e9e4da';
    c.font = `26px ${SERIF}`;
    const words = ROOF_TEXT.split(' ');
    let line = '';
    let ly = 170;
    for (const w of words) {
      if (c.measureText(`${line}${w} `).width > 640) {
        c.fillText(line.trim(), 384, ly);
        line = '';
        ly += 40;
      }
      line += `${w} `;
    }
    c.fillText(line.trim(), 384, ly);
    c.fillStyle = '#c9a14a';
    c.font = `italic 28px ${SERIF}`;
    c.fillText('Lester Gutiérrez', 384, 410);
    c.font = `20px ${SERIF}`;
    c.fillStyle = '#9aa1ab';
    c.fillText('Founder — LSTR LAB', 384, 446);
  });
  const t = new THREE.CanvasTexture(roofPlaque);
  t.colorSpace = THREE.SRGBColorSpace;
  plane(0.66, 0.45, new THREE.MeshStandardMaterial({ map: t, roughness: 0.4, metalness: 0.2 }), -3.188, Y + 0.78, z + 0.55, g, 0, Math.PI / 2);
  // Marco de la puerta del ascensor (las hojas móviles las monta el módulo de primera persona).
  blk(0.03, 0.06, LIFT_W + 0.12, M.graphite, -3.185, Y + DOOR, LIFT_Z, g);
  for (const s of [-1, 1]) blk(0.03, DOOR, 0.05, M.graphite, -3.185, Y, LIFT_Z + s * (LIFT_W / 2 + 0.035), g);

  // Vistas de Madrid estilizadas: siluetas lejanas que se funden con la niebla.
  // Solo se ven desde la azotea; lejos, para que la niebla las convierta en silueta en cualquier ambiente.
  const skyline = new THREE.Group();
  skyline.scale.setScalar(2.2);
  skyline.position.y = -0.5;
  g.add(skyline);
  const city = new THREE.MeshStandardMaterial({ color: '#8d97aa', roughness: 1 });
  const tower = (bx: number, bz: number, w: number, h: number, ry = 0, tilt = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), city);
    m.position.set(bx, h / 2, bz);
    m.rotation.set(0, ry, tilt);
    skyline.add(m);
    return m;
  };
  tower(-15, -38, 1.7, 10, 0.3, 0.26);
  tower(-11.6, -38, 1.7, 10, 0.3, -0.26);
  [[3, 17], [6.5, 16], [10, 15.5], [13.5, 14]].forEach(([bx, h], i) => {
    tower(bx, -41, 1.9, h);
    if (i === 0) {
      const crown = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.12, 6, 24), city);
      crown.position.set(bx, h + 0.3, -41);
      skyline.add(crown);
    }
  });
  const tv = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, 16, 10), city);
  tv.position.set(23, 8, -33);
  skyline.add(tv);
  const ring2 = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.8, 16), city);
  ring2.position.set(23, 12.5, -33);
  skyline.add(ring2);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(3, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), city);
  dome.position.set(-26, 3.6, -30);
  skyline.add(dome);
  tower(-26, -30, 5.2, 3.6);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 46; i++) {
    const a = -Math.PI * 0.95 + (i / 46) * Math.PI * 0.9 + rnd() * 0.04;
    const r = 30 + rnd() * 12;
    tower(Math.cos(a) * r, -1 + Math.sin(a) * r, 2 + rnd() * 3, 2 + rnd() * 5, rnd());
  }

  // Zona de impacto para subir desde fuera.
  const hit = new THREE.Mesh(new THREE.BoxGeometry(W, 1.4, D), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
  hit.position.set(x, Y + 0.7, z);
  hit.userData.floor = 5;
  g.add(hit);

  // Iluminación especial: filo dorado bajo cada forjado (el rótulo del núcleo se dora aparte, en buildCore).
  const led = new THREE.MeshStandardMaterial({ color: '#ffd58a', emissive: '#ffb84a', emissiveIntensity: 2.8 });
  const facade: T.Mesh[] = cuts.map((c, f) => {
    const s = size(f);
    const ov = f === n - 1 ? 0 : f === 0 ? 0.75 : 0.35;
    const ovR = f === n - 1 ? 0 : f === 0 ? 0.3 : 0.2;
    return blk(s.W + ovR, 0.014, 0.012, led, ovR / 2, FH - 0.2 - 0.05, s.D / 2 + ov + 0.004, c, false);
  });

  return {
    group: g,
    skyline,
    hit,
    set: (on: boolean) => {
      g.visible = on;
      facade.forEach((m) => (m.visible = on));
    },
  };
}
