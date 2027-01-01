import type * as T from 'three';
import { ARMS } from '../../../data/projects';
import { size } from '../architecture';
import { F, H, CEIL, BACK, type InteriorKit } from './kit';

// PLANTA 3 · LABORATORIO: estudio privado de Lester
export default function build(k: InteriorKit, g: T.Object3D, det: T.Object3D) {
  const { rnd, geo, rb, bx, cy, add, flat, ball, grp, S, glow, P, shadeMat, paper, scribble, chair, sit, stand, deskHands, desk, monitor, pc, keyboard, mouse, mug, laptop, sofa, shelf, plant, pendant, arcLamp, deskLamp, framed, stool, THREE, M, anim, c } = k;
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
