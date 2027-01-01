import type * as T from 'three';
import { size } from '../architecture';
import { F, H, CEIL, BACK, type InteriorKit } from './kit';

// PLANTA 2 · AGENTES DE IA: centro de operaciones
export default function build(k: InteriorKit, g: T.Object3D, det: T.Object3D) {
  const { rb, bx, cy, add, flat, ball, grp, S, glow, P, paper, chair, sit, desk, monitor, keyboard, mouse, laptop, plant, rack, cooler, partition, framed, THREE, M, anim, c } = k;
  const { W, D } = size(2);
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
