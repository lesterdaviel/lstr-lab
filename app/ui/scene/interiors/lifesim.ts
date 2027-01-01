import type * as T from 'three';
import { drawMark } from '../brand3d';
import { WORDMARK } from '../../brand/marks';
import { size } from '../architecture';
import { F, H, BACK, type InteriorKit, type LifesimTable } from './kit';
import type { Person } from '../people';

// PLANTA B · LIFE//SIM: estudio de simulación urbana
export default function build(k: InteriorKit, g: T.Object3D, det: T.Object3D): LifesimTable {
  const { rb, bx, cy, pl, add, flat, grp, S, glow, P, canvas, paper, photo, scribble, chair, sit, stand, deskHands, desk, monitor, pc, keyboard, mouse, tablet, mug, shelf, plant, framed, THREE, M, c } = k;
  const { W, D } = size(0);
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
  const mesa: LifesimTable = { screen, scr, poster, edge, exposure, hit, glass: ag, at: [0.1, F + TOP + 0.002, 0.55], size: [SW, SH] };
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
  return mesa;
}
